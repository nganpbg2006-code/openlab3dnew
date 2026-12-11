import * as THREE from 'three';

export type DistanceLodTier = 'near' | 'medium' | 'far';

export interface CullableSceneTarget {
  id: string;
  object: THREE.Object3D;
  radiusM?: number;
  selected?: boolean;
  /** Bật true cho các cụm bảng/kệ lớn nhiều lưới để ẩn toàn bộ group khi quay lưng ra ngoài tầm nhìn */
  cullWholeGroupWhenOutOfView?: boolean;
  onLazyUpgrade?: () => void;
}

export interface LazyStreamZone {
  id: string;
  worldPos: THREE.Vector3;
  radiusM: number;
  maxLoadDistanceM?: number;
  forceLoad?: boolean;
  isLoaded: () => boolean;
  onLoad: () => void;
  /** Tùy chọn: gỡ khỏi scene & giải phóng GPU/Canvas RAM khi khu vực nằm ngoài tầm nhìn */
  onUnload?: () => void;
  /** Tùy chọn: trả về true để giữ khu vực trong RAM (vd đang mở bảng chi tiết hoặc đang chọn) */
  keepLoaded?: () => boolean;
}

export interface LazyZoneRamBudget {
  /** Số cụm bảng/kệ nặng tối đa cùng giữ trong RAM (vd: 1 trên máy yếu, 2 trên máy thường) */
  maxLoadedZones: number;
  /** Tự động giải phóng cụm đã quay lưng ngoài tầm nhìn sau khoảng thời gian này (ms) */
  unloadAfterOutOfViewMs: number;
  /** Số cụm giải phóng tối đa mỗi nhịp */
  maxUnloadsPerTick?: number;
}

const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _worldCenter = new THREE.Vector3();
const _sphere = new THREE.Sphere();
const _camForward = new THREE.Vector3();
const _toZone = new THREE.Vector3();

/**
 * Phân cấp chi tiết theo khoảng cách tới camera:
 * - near (< 2.5m): đầy đủ chi tiết & nhãn trực tiếp
 * - medium (2.5m – 6.0m): ẩn chi tiết siêu nhỏ (lodMicroDetail), tạm dừng hạt phụ
 * - far (> 6.0m): ẩn chi tiết phụ (lodDetailOnly) & nhãn không được chọn
 */
export function classifyDistanceTier(distanceM: number): DistanceLodTier {
  if (distanceM < 2.5) return 'near';
  if (distanceM <= 6.0) return 'medium';
  return 'far';
}

export function enforceSceneFrustumCulled(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj.userData?.isFirstPersonHand || obj.userData?.keepUnculled) return;
    const meshLike = obj as THREE.Object3D & { isMesh?: boolean };
    if (meshLike.isMesh && !obj.frustumCulled) {
      obj.frustumCulled = true;
    }
  });
}

export function isObjectCulledOutOfView(obj: THREE.Object3D | null | undefined): boolean {
  return Boolean(obj?.userData?.__isCulledOutOfView);
}

export function shouldPauseSecondaryVisuals(obj: THREE.Object3D | null | undefined): boolean {
  if (!obj) return false;
  return Boolean(
    obj.userData?.__isCulledOutOfView || obj.userData?.__distanceTier === 'far',
  );
}

export function shouldPauseCanvasTextureRedraw(obj: THREE.Object3D | null | undefined): boolean {
  if (!obj) return false;
  return Boolean(obj.userData?.__isCulledOutOfView);
}

/**
 * Động cơ tối ưu hiệu năng "Nhìn tới đâu hiện và tải tới đó — quay đi tự giải phóng RAM" (60 FPS):
 * - Tải dữ liệu luân phiên theo hướng nhìn (gaze-driven lazy zone streaming + LRU RAM eviction):
 *   các bảng/kệ nặng chỉ nạp khi lọt vào tầm nhìn camera (tối đa 1 cụm/nhịp) và tự động gỡ/dispose
 *   khi quay lưng ra ngoài tầm nhìn hoặc vượt ngân sách RAM.
 * - Bật frustumCulled = true + ẩn toàn bộ cụm bảng/kệ nặng khi quay lưng ngoài tầm nhìn, khôi phục tức thì khi quay lại.
 * - Mỗi ~100ms đánh giá Frustum + khoảng cách (với bypass tức thì khi xoay/dịch camera nhanh).
 * - Tạm tắt castShadow & chi tiết phụ ngoài tầm nhìn hoặc ở khoảng cách xa.
 */
export class SceneViewPerformanceEngine {
  private lastEvalMs = -Infinity;
  private lastCamPos = new THREE.Vector3();
  private lastCamQuat = new THREE.Quaternion();
  private lastZoneEvalMs = -Infinity;
  private lastZoneCamPos = new THREE.Vector3();
  private lastZoneCamQuat = new THREE.Quaternion();
  private zoneLastSeenMs = new Map<string, number>();
  private upgradedIds = new Set<string>();

  /**
   * Kiểm tra hướng nhìn của camera/nhân vật:
   * - Chỉ tải dữ liệu các khu vực chưa nạp khi thực sự lọt vào frustum tầm nhìn (hoặc được forceLoad).
   * - Khi truyền `ramBudget`, tự động giải phóng luân phiên các cụm ngoài tầm nhìn để chống tràn RAM.
   */
  evaluateLazyZones(
    camera: THREE.Camera,
    nowMs: number,
    zones: readonly LazyStreamZone[],
    maxBuildsPerTick = 1,
    minIntervalMs = 80,
    ramBudget?: LazyZoneRamBudget,
  ): string[] {
    if (zones.length === 0) return [];

    let hasUnloaded = false;
    let hasUnloadableLoaded = false;
    let loadedCount = 0;
    for (let i = 0; i < zones.length; i++) {
      if (zones[i].isLoaded()) {
        loadedCount += 1;
        if (ramBudget && zones[i].onUnload) {
          hasUnloadableLoaded = true;
        }
      } else {
        hasUnloaded = true;
      }
    }
    if (!hasUnloaded && !hasUnloadableLoaded) return [];

    const camMovedOrRotated =
      camera.position.distanceToSquared(this.lastZoneCamPos) > 0.02 ||
      Math.abs(camera.quaternion.dot(this.lastZoneCamQuat)) < 0.996;

    if ((!camMovedOrRotated && nowMs - this.lastZoneEvalMs < minIntervalMs) || (minIntervalMs > 80 && nowMs - this.lastZoneEvalMs < minIntervalMs)) {
      return [];
    }
    this.lastZoneEvalMs = nowMs;
    this.lastZoneCamPos.copy(camera.position);
    this.lastZoneCamQuat.copy(camera.quaternion);

    camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    _frustum.setFromProjectionMatrix(_projScreenMatrix);
    camera.getWorldDirection(_camForward).normalize();

    const loadCandidates: Array<{ zone: LazyStreamZone; score: number }> = [];
    const unloadCandidates: Array<{ zone: LazyStreamZone; outAgeMs: number; distM: number }> = [];

    for (let i = 0; i < zones.length; i++) {
      const zone = zones[i];
      const loaded = zone.isLoaded();
      const distM = camera.position.distanceTo(zone.worldPos);
      const maxDist = zone.maxLoadDistanceM ?? 15.0;
      const radius = Math.max(0.4, zone.radiusM);
      _sphere.set(zone.worldPos, radius + 0.55);

      const inGazeFrustum =
        Boolean(zone.forceLoad) ||
        (distM <= maxDist && _frustum.intersectsSphere(_sphere));

      if (inGazeFrustum) {
        this.zoneLastSeenMs.set(zone.id, nowMs);
        if (!loaded) {
          _toZone.subVectors(zone.worldPos, camera.position);
          if (_toZone.lengthSq() > 1e-6) {
            _toZone.normalize();
          }
          const alignment = _camForward.dot(_toZone);
          // Ưu tiên đối tượng đang nhìn thẳng vào tâm ngắm và ở gần hơn
          const score = (zone.forceLoad ? -100 : 0) + distM - alignment * 3.0;
          loadCandidates.push({ zone, score });
        }
      } else if (loaded && ramBudget && zone.onUnload && !zone.keepLoaded?.()) {
        const prevSeen = this.zoneLastSeenMs.get(zone.id);
        if (prevSeen === undefined) {
          this.zoneLastSeenMs.set(zone.id, nowMs);
        } else {
          unloadCandidates.push({
            zone,
            outAgeMs: nowMs - prevSeen,
            distM,
          });
        }
      }
    }

    // Luân phiên giải phóng trước cụm ngoài tầm nhìn lâu nhất nếu vượt ngân sách RAM hoặc đã cũ
    if (ramBudget && unloadCandidates.length > 0) {
      unloadCandidates.sort((a, b) => (b.outAgeMs + b.distM * 400) - (a.outAgeMs + a.distM * 400));
      const plannedLoads = Math.min(Math.max(1, maxBuildsPerTick), loadCandidates.length);
      const excess = Math.max(0, loadedCount + plannedLoads - Math.max(1, ramBudget.maxLoadedZones));
      const maxUnloads = Math.max(1, ramBudget.maxUnloadsPerTick ?? 2);
      let unloadedCount = 0;
      for (let i = 0; i < unloadCandidates.length && unloadedCount < maxUnloads; i++) {
        const cand = unloadCandidates[i];
        if (unloadedCount < excess || cand.outAgeMs >= ramBudget.unloadAfterOutOfViewMs) {
          cand.zone.onUnload?.();
          this.zoneLastSeenMs.delete(cand.zone.id);
          this.upgradedIds.delete(cand.zone.id);
          unloadedCount += 1;
          loadedCount = Math.max(0, loadedCount - 1);
        }
      }
    }

    if (loadCandidates.length === 0) return [];
    loadCandidates.sort((a, b) => a.score - b.score);

    const budget = Math.max(1, maxBuildsPerTick);
    const loadedIds: string[] = [];
    for (let i = 0; i < loadCandidates.length && loadedIds.length < budget; i++) {
      const target = loadCandidates[i].zone;
      if (!target.isLoaded()) {
        target.onLoad();
        this.zoneLastSeenMs.set(target.id, nowMs);
        loadedIds.push(target.id);
      }
    }
    return loadedIds;
  }

  unloadNonPinnedZones(zones: readonly LazyStreamZone[]): string[] {
    const unloadedIds: string[] = [];
    for (let i = 0; i < zones.length; i++) {
      const zone = zones[i];
      if (!zone.isLoaded() || !zone.onUnload || zone.keepLoaded?.()) continue;
      zone.onUnload();
      this.zoneLastSeenMs.delete(zone.id);
      this.upgradedIds.delete(zone.id);
      unloadedIds.push(zone.id);
    }
    return unloadedIds;
  }

  ensureZoneLoaded(zoneId: string, zones: readonly LazyStreamZone[]): boolean {
    for (let i = 0; i < zones.length; i++) {
      const zone = zones[i];
      if (zone.id !== zoneId) continue;
      if (zone.isLoaded()) return true;
      zone.onLoad();
      this.zoneLastSeenMs.set(zone.id, typeof performance !== 'undefined' ? performance.now() : Date.now());
      return true;
    }
    return false;
  }

  evaluate(
    camera: THREE.Camera,
    nowMs: number,
    targets: readonly CullableSceneTarget[],
  ): void {
    const camMovedFast =
      camera.position.distanceToSquared(this.lastCamPos) > 0.04 ||
      Math.abs(camera.quaternion.dot(this.lastCamQuat)) < 0.994;

    if (!camMovedFast && nowMs - this.lastEvalMs < 100) {
      return;
    }
    this.lastEvalMs = nowMs;
    this.lastCamPos.copy(camera.position);
    this.lastCamQuat.copy(camera.quaternion);

    camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      const obj = target.object;
      const culledWholeGroup = Boolean(obj.userData.__isGroupCulledOut);
      if (!obj.visible && !culledWholeGroup) continue;

      obj.getWorldPosition(_worldCenter);
      const baseRadius = Math.max(0.25, target.radiusM ?? 0.5);
      const effectiveRadius = target.cullWholeGroupWhenOutOfView
        ? baseRadius * 1.15 + 0.6
        : baseRadius;
      _sphere.set(_worldCenter, effectiveRadius);

      const distM = camera.position.distanceTo(_worldCenter);
      const inView =
        Boolean(target.selected) ||
        (Boolean(target.cullWholeGroupWhenOutOfView) && distM < 2.2) ||
        _frustum.intersectsSphere(_sphere);
      const tier = classifyDistanceTier(distM);

      obj.userData.__isCulledOutOfView = !inView;
      obj.userData.__distanceTier = tier;

      if (target.cullWholeGroupWhenOutOfView) {
        obj.visible = inView;
        obj.userData.__isGroupCulledOut = !inView;
      }

      if (inView && (distM < 3.5 || target.selected)) {
        if (!this.upgradedIds.has(target.id)) {
          this.upgradedIds.add(target.id);
          target.onLazyUpgrade?.();
        }
      }

      if (obj.visible) {
        this.applyMeshLodAndShadows(obj, inView, tier);
      }
    }
  }

  private applyMeshLodAndShadows(
    root: THREE.Object3D,
    inView: boolean,
    tier: DistanceLodTier,
  ): void {
    const childCount = root.children.length;
    if (
      root.userData.__lodAppliedInView === inView &&
      root.userData.__lodAppliedTier === tier &&
      root.userData.__lodAppliedChildCount === childCount
    ) {
      return;
    }
    root.userData.__lodAppliedInView = inView;
    root.userData.__lodAppliedTier = tier;
    root.userData.__lodAppliedChildCount = childCount;

    root.traverse((child) => {
      if (child.userData?.lodDetailOnly) {
        child.visible = inView && tier !== 'far';
      }
      if (child.userData?.lodMicroDetail) {
        child.visible = inView && tier === 'near';
      }
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!mesh.frustumCulled && !child.userData?.keepUnculled) {
        mesh.frustumCulled = true;
      }

      if (child.userData.__origCastShadow === undefined) {
        child.userData.__origCastShadow = mesh.castShadow;
      }
      const origCast = Boolean(child.userData.__origCastShadow);
      if (!inView || tier === 'far') {
        if (mesh.castShadow) mesh.castShadow = false;
      } else if (mesh.castShadow !== origCast) {
        mesh.castShadow = origCast;
      }
    });
  }
}
