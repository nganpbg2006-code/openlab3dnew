import * as THREE from 'three';
import type { AssetDefinition, SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import type { QualityTier } from './thich-ung-chat-luong';
import type { LazyZoneRamBudget } from './toi-uu-tam-nhin-60fps';

export interface EquipmentSwapBudget {
  /** Số thiết bị 3D tối đa cùng tồn tại trong RAM/VRAM khi luân phiên */
  maxResidentEquipment: number;
  /** Thời gian nằm ngoài tầm nhìn (ms) trước khi giải phóng thiết bị rảnh khỏi RAM */
  evictOutOfViewAfterMs: number;
  /** Số thiết bị nạp tối đa mỗi nhịp đánh giá để tránh khựng khung hình */
  maxLoadsPerTick: number;
  /** Số thiết bị giải phóng tối đa mỗi nhịp */
  maxUnloadsPerTick: number;
}

export interface EquipmentSwapContext {
  pinnedInstanceIds: ReadonlySet<string>;
  hasCustomHtmlModule: (assetId: string) => boolean;
}

export interface AlternatingSwapPlan {
  toMount: SceneInstance[];
  toUnload: string[];
}

export function getLazyZoneRamBudget(
  tier: QualityTier,
  isSoftwareGl: boolean,
): LazyZoneRamBudget {
  if (isSoftwareGl || tier === 'low') {
    return {
      maxLoadedZones: 1,
      unloadAfterOutOfViewMs: 3500,
      maxUnloadsPerTick: 2,
    };
  }
  if (tier === 'medium') {
    return {
      maxLoadedZones: 2,
      unloadAfterOutOfViewMs: 5500,
      maxUnloadsPerTick: 2,
    };
  }
  return {
    maxLoadedZones: 2,
    unloadAfterOutOfViewMs: 7000,
    maxUnloadsPerTick: 2,
  };
}

export function getEquipmentSwapBudget(
  tier: QualityTier,
  isSoftwareGl: boolean,
): EquipmentSwapBudget {
  if (isSoftwareGl || tier === 'low') {
    return {
      maxResidentEquipment: 10,
      evictOutOfViewAfterMs: 4500,
      maxLoadsPerTick: 2,
      maxUnloadsPerTick: 2,
    };
  }
  if (tier === 'medium') {
    return {
      maxResidentEquipment: 18,
      evictOutOfViewAfterMs: 7500,
      maxLoadsPerTick: 2,
      maxUnloadsPerTick: 2,
    };
  }
  return {
    maxResidentEquipment: 26,
    evictOutOfViewAfterMs: 10000,
    maxLoadsPerTick: 3,
    maxUnloadsPerTick: 2,
  };
}

export function getPrototypeCacheBudget(
  tier: QualityTier,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl || tier === 'low') return 4;
  if (tier === 'medium') return 8;
  return 12;
}

/**
 * Các archetype giữ runtime nội bộ phức tạp trên `userData` (vật lí thời gian thực,
 * dây nối mạch, tia laser, đồng hồ đếm, mô-men lực, âm học...) — luôn giữ nguyên
 * trong RAM khi còn hiện trên bàn để không làm mất trạng thái đang chạy.
 */
const STATEFUL_ARCHETYPE_EXACT = new Set<string>([
  'bohr-atomic-model',
  'magnetic-spectrum-bar',
  'bar-magnet-3d',
  'compass-needle-stand',
  'friction-wood-block',
  'rolls-royce-phantom',
  'roberval-balance',
  'roberval-weight-box',
  'roberval-eraser',
  'roberval-chalk-box',
  'roberval-wood-block',
  'roberval-mystery-weight',
  'digital-timer-mc964',
  'ac-power-strip-220v',
  'stopwatch',
  'optical-beam-lamp',
  'narrow-wide-beam-kit',
  'spring-dynamometer-stb-1n',
  'spring-dynamometer-stb-2-5n',
  'spring-dynamometer-stb-5n',
  'spring-dynamometer-stb-stand',
  'moment-torque-stand',
  'moment-hooked-weight-box',
  'induction-coil-led',
  'optical-microscope',
  'pascal-hydraulic-press',
]);

function isStatefulArchetype(archetype: string | undefined): boolean {
  if (!archetype) return false;
  if (STATEFUL_ARCHETYPE_EXACT.has(archetype)) return true;
  return (
    archetype.startsWith('dc-') ||
    archetype.startsWith('acoustic-') ||
    archetype.startsWith('laser-') ||
    archetype.startsWith('optic-') ||
    archetype.startsWith('pendulum-') ||
    archetype.startsWith('photogate-')
  );
}

/**
 * Kiểm tra một thiết bị có an toàn để giải phóng tạm khỏi RAM khi nằm ngoài tầm nhìn
 * và dựng lại tức thì khi quay camera tới hay không.
 */
export function isEquipmentSafelySwappable(
  inst: SceneInstance,
  asset: AssetDefinition | undefined,
  ctx: EquipmentSwapContext,
): boolean {
  if (!asset || !inst.visible) return false;
  if (ctx.pinnedInstanceIds.has(inst.instanceId)) return false;
  if (ctx.hasCustomHtmlModule(asset.assetId)) return false;
  if (isStatefulArchetype(asset.geometry.proceduralArchetype)) return false;

  const st = inst.instanceState;
  if (
    st.isValveOpen ||
    st.isHeating ||
    Boolean(st.reactionStartedAtMs) ||
    Boolean(st.attachedToInstanceId) ||
    Boolean(st.feClReactionRunning) ||
    Boolean(st.naClReactionRunning) ||
    Boolean(st.naH2OReactionRunning)
  ) {
    return false;
  }

  return true;
}

const _eqFrustum = new THREE.Frustum();
const _eqProjScreenMatrix = new THREE.Matrix4();
const _eqSphere = new THREE.Sphere();
const _eqPos = new THREE.Vector3();
const _eqCamForward = new THREE.Vector3();
const _eqToItem = new THREE.Vector3();

/**
 * Bộ điều phối hiển thị thiết bị 3D luân phiên theo tầm nhìn & ngân sách RAM:
 * - Thiết bị đang được chọn, kéo thả, đang phản ứng/chạy mô phỏng luôn ghim sẵn.
 * - Thiết bị tĩnh nằm ngoài tầm nhìn quá hạn hoặc vượt trần ngân sách RAM sẽ được
 *   tự động gỡ khỏi scene và giải phóng bộ nhớ GPU/Canvas; khi camera quay lại sẽ
 *   nạp luân phiên từng nhịp nhỏ (1–3 món/nhịp) để tránh giật khung hình và tràn RAM.
 */
export class AlternatingEquipmentStreamer {
  private lastEvalMs = -Infinity;
  private lastCamPos = new THREE.Vector3();
  private lastCamQuat = new THREE.Quaternion();
  private lastSeenMs = new Map<string, number>();

  noteSeen(instanceId: string, nowMs: number): void {
    this.lastSeenMs.set(instanceId, nowMs);
  }

  pruneTracking(activeIds: ReadonlySet<string>): void {
    for (const id of this.lastSeenMs.keys()) {
      if (!activeIds.has(id)) {
        this.lastSeenMs.delete(id);
      }
    }
  }

  evaluate(
    camera: THREE.Camera,
    nowMs: number,
    benchSurfaceY: number,
    instances: readonly SceneInstance[],
    assetsMap: ReadonlyMap<string, AssetDefinition>,
    mountedIds: ReadonlySet<string>,
    pendingMountIds: ReadonlySet<string>,
    ctx: EquipmentSwapContext,
    budget: EquipmentSwapBudget,
  ): AlternatingSwapPlan {
    if (instances.length === 0) {
      this.lastSeenMs.clear();
      return { toMount: [], toUnload: [] };
    }

    const overBudget = mountedIds.size > budget.maxResidentEquipment;
    const camMovedOrRotated =
      camera.position.distanceToSquared(this.lastCamPos) > 0.025 ||
      Math.abs(camera.quaternion.dot(this.lastCamQuat)) < 0.995;

    if (!overBudget && !camMovedOrRotated && nowMs - this.lastEvalMs < 140) {
      return { toMount: [], toUnload: [] };
    }
    this.lastEvalMs = nowMs;
    this.lastCamPos.copy(camera.position);
    this.lastCamQuat.copy(camera.quaternion);

    camera.updateMatrixWorld();
    _eqProjScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    _eqFrustum.setFromProjectionMatrix(_eqProjScreenMatrix);
    camera.getWorldDirection(_eqCamForward).normalize();

    const mountCandidates: Array<{ inst: SceneInstance; score: number }> = [];
    const unloadCandidates: Array<{ id: string; score: number; stale: boolean }> = [];

    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      if (!inst.visible) continue;
      const asset = assetsMap.get(inst.assetId);
      if (!asset) continue;

      const isMounted = mountedIds.has(inst.instanceId);
      const isPending = pendingMountIds.has(inst.instanceId);
      const swappable = isEquipmentSafelySwappable(inst, asset, ctx);

      const bbox = asset.geometry.boundingBoxM;
      const worldX = inst.transform.positionM[0];
      const worldY = benchSurfaceY + inst.transform.positionM[1] + Math.max(0.08, bbox.height * 0.5);
      const worldZ = inst.transform.positionM[2];
      _eqPos.set(worldX, worldY, worldZ);

      const radius = Math.max(0.28, Math.max(bbox.width, bbox.height, bbox.depth) * 0.65) + 0.35;
      _eqSphere.set(_eqPos, radius);
      const distM = camera.position.distanceTo(_eqPos);
      const inView = distM < 1.65 || _eqFrustum.intersectsSphere(_eqSphere);

      if (!swappable || inView) {
        this.lastSeenMs.set(inst.instanceId, nowMs);
        if (!isMounted && !isPending) {
          _eqToItem.subVectors(_eqPos, camera.position);
          if (_eqToItem.lengthSq() > 1e-6) _eqToItem.normalize();
          const align = _eqCamForward.dot(_eqToItem);
          const score = (swappable ? 0 : -200) + distM - align * 2.5;
          mountCandidates.push({ inst, score });
        }
      } else if (isMounted && swappable) {
        let lastSeen = this.lastSeenMs.get(inst.instanceId);
        if (lastSeen === undefined) {
          lastSeen = nowMs;
          this.lastSeenMs.set(inst.instanceId, nowMs);
        }
        const outAgeMs = nowMs - lastSeen;
        const stale = outAgeMs >= budget.evictOutOfViewAfterMs;
        // Ưu tiên giải phóng vật nằm ngoài tầm nhìn lâu nhất và xa camera nhất
        unloadCandidates.push({
          id: inst.instanceId,
          score: outAgeMs + distM * 800,
          stale,
        });
      }
    }

    const toUnload: string[] = [];
    if (unloadCandidates.length > 0) {
      unloadCandidates.sort((a, b) => b.score - a.score);
      const projectedMounted = mountedIds.size + Math.min(mountCandidates.length, budget.maxLoadsPerTick);
      const excess = Math.max(0, projectedMounted - budget.maxResidentEquipment);
      for (let i = 0; i < unloadCandidates.length && toUnload.length < budget.maxUnloadsPerTick; i++) {
        const cand = unloadCandidates[i];
        if (cand.stale || toUnload.length < excess) {
          toUnload.push(cand.id);
        }
      }
    }

    const toMount: SceneInstance[] = [];
    if (mountCandidates.length > 0) {
      mountCandidates.sort((a, b) => a.score - b.score);
      const effectiveMounted = Math.max(0, mountedIds.size - toUnload.length);
      for (let i = 0; i < mountCandidates.length && toMount.length < budget.maxLoadsPerTick; i++) {
        const cand = mountCandidates[i];
        const isPinned = cand.score < -100;
        if (isPinned || effectiveMounted + toMount.length < budget.maxResidentEquipment) {
          toMount.push(cand.inst);
        }
      }
    }

    return { toMount, toUnload };
  }

  collectEvictableForSingleAsset(
    instances: readonly SceneInstance[],
    assetsMap: ReadonlyMap<string, AssetDefinition>,
    mountedIds: ReadonlySet<string>,
    ctx: EquipmentSwapContext,
  ): string[] {
    const evictable: string[] = [];
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      if (!mountedIds.has(inst.instanceId)) continue;
      const asset = assetsMap.get(inst.assetId);
      if (isEquipmentSafelySwappable(inst, asset, ctx)) {
        evictable.push(inst.instanceId);
      }
    }
    return evictable;
  }
}
