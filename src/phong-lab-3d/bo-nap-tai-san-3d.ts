import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AssetDefinition } from '../nghiep-vu/kieu-du-lieu';
import { htmlEquipmentModuleRegistry } from './so-dang-ky-mo-dun-dung-cu';
import { isLaserOrOpticArchetype } from './quang-hoc-laser-3d';
import { isLabSupportToolArchetype } from './dung-cu-ho-tro-phong-lab-3d';
import { isHoachatBottleArchetype } from './hoa-chat/du-lieu';
import { buildProceduralEquipmentGroup } from './mo-hinh-dung-cu-3d';

export interface AssetLoadResult {
  assetId: string;
  assetVersion: string;
  root: THREE.Group;
  sourceMode: 'glb-loaded' | 'procedural-pbr';
  warnings: string[];
}

export interface AssetValidationReport {
  isValid: boolean;
  hasValidAnchor: boolean;
  hasValidScale: boolean;
  namedNodesFound: string[];
  warnings: string[];
}

/**
 * OPENLAB 3D — ASSET LOADER & PROTOTYPE CACHE
 * Đảm bảo mỗi phiên bản tài sản (`assetId@assetVersion`) chỉ được khởi tạo/tải một lần
 * và tạo bản sao độc lập (instance clone) cho từng đối tượng trong cảnh 3D.
 */
export class OpenLabAssetLoader {
  private prototypeCache = new Map<string, AssetLoadResult>();
  private gltfLoader = new GLTFLoader();
  private isSoftwareGl = false;
  private maxIdlePrototypes = 10;

  setSoftwareGlMode(isSoftwareGl: boolean): void {
    this.isSoftwareGl = isSoftwareGl;
  }

  setMemoryBudget(maxIdlePrototypes: number): void {
    this.maxIdlePrototypes = Math.max(2, Math.floor(maxIdlePrototypes));
  }

  getCachedPrototypeCount(): number {
    return this.prototypeCache.size;
  }

  private getCacheKey(assetId: string, assetVersion: string): string {
    return `${assetId}@${assetVersion}`;
  }

  async loadInstanceMesh(asset: AssetDefinition): Promise<AssetLoadResult> {
    const customHtmlMod = htmlEquipmentModuleRegistry.getModule(asset.assetId);
    if (
      (customHtmlMod && customHtmlMod.buildEquipmentGroup) ||
      asset.geometry.proceduralArchetype === 'bohr-atomic-model' ||
      asset.geometry.proceduralArchetype === 'magnetic-spectrum-bar' ||
      asset.geometry.proceduralArchetype === 'bar-magnet-3d' ||
      asset.geometry.proceduralArchetype === 'compass-needle-stand' ||
      asset.geometry.proceduralArchetype === 'acoustic-fork-rack' ||
      asset.geometry.proceduralArchetype === 'acoustic-resonance-box' ||
      asset.geometry.proceduralArchetype === 'acoustic-rubber-mallet' ||
      asset.geometry.proceduralArchetype === 'acoustic-microphone' ||
      asset.geometry.proceduralArchetype === 'acoustic-mic-stand' ||
      asset.geometry.proceduralArchetype === 'acoustic-oscilloscope' ||
      asset.geometry.proceduralArchetype === 'acoustic-bnc-cable' ||
      asset.geometry.proceduralArchetype === 'friction-wood-block' ||
      asset.geometry.proceduralArchetype === 'rolls-royce-phantom' ||
      asset.geometry.proceduralArchetype === 'roberval-balance' ||
      asset.geometry.proceduralArchetype === 'roberval-weight-box' ||
      asset.geometry.proceduralArchetype === 'roberval-eraser' ||
      asset.geometry.proceduralArchetype === 'roberval-chalk-box' ||
      asset.geometry.proceduralArchetype === 'roberval-wood-block' ||
      asset.geometry.proceduralArchetype === 'roberval-mystery-weight' ||
      asset.geometry.proceduralArchetype === 'digital-timer-mc964' ||
      asset.geometry.proceduralArchetype === 'ac-power-strip-220v' ||
      asset.geometry.proceduralArchetype === 'stopwatch' ||
      asset.geometry.proceduralArchetype === 'optical-beam-lamp' ||
      asset.geometry.proceduralArchetype === 'narrow-wide-beam-kit' ||
      asset.geometry.proceduralArchetype === 'spring-dynamometer-stb-1n' ||
      asset.geometry.proceduralArchetype === 'spring-dynamometer-stb-2-5n' ||
      asset.geometry.proceduralArchetype === 'spring-dynamometer-stb-5n' ||
      asset.geometry.proceduralArchetype === 'spring-dynamometer-stb-stand' ||
      isLaserOrOpticArchetype(asset.geometry.proceduralArchetype) ||
      isLabSupportToolArchetype(asset.geometry.proceduralArchetype) ||
      isHoachatBottleArchetype(asset.geometry.proceduralArchetype) ||
      asset.geometry.proceduralArchetype === 'chemical-lab-spoon' ||
      asset.geometry.proceduralArchetype === 'moment-torque-stand' ||
      asset.geometry.proceduralArchetype === 'moment-hooked-weight-box' ||
      asset.geometry.proceduralArchetype === 'red-phosphorus-bottle' ||
      asset.geometry.proceduralArchetype === 'reagent-bottle-agno3-400' ||
      asset.geometry.proceduralArchetype === 'copper-wire-ring-3g'
    ) {
      // Với dụng cụ tùy chỉnh / AI hoặc hệ quang học có Canvas màn hứng quang phổ & rig động trong userData,
      // khởi tạo trực tiếp từng phiên bản để bảo toàn nguyên vẹn HTMLCanvasElement & THREE.CanvasTexture.
      const freshRoot = buildProceduralEquipmentGroup(asset, this.isSoftwareGl);
      return {
        assetId: asset.assetId,
        assetVersion: asset.assetVersion,
        root: freshRoot,
        sourceMode: 'procedural-pbr',
        warnings: [],
      };
    }

    const key = this.getCacheKey(asset.assetId, asset.assetVersion);
    let cached = this.prototypeCache.get(key);
    if (cached) {
      // Làm mới vị trí LRU khi được dùng lại
      this.prototypeCache.delete(key);
      this.prototypeCache.set(key, cached);
    }

    if (!cached) {
      const warnings: string[] = [];
      let prototypeGroup: THREE.Group;
      let sourceMode: 'glb-loaded' | 'procedural-pbr' = 'procedural-pbr';

      // Nếu URL bắt đầu bằng http/https hoặc blob: (tệp GLB thực tế), thử tải qua GLTFLoader
      if (
        asset.geometry.modelUri.startsWith('http://') ||
        asset.geometry.modelUri.startsWith('https://') ||
        asset.geometry.modelUri.startsWith('blob:')
      ) {
        try {
          const gltf = await this.gltfLoader.loadAsync(asset.geometry.modelUri);
          prototypeGroup = gltf.scene;
          sourceMode = 'glb-loaded';
        } catch {
          warnings.push(
            `Không thể tải tệp GLB từ "${asset.geometry.modelUri}". Đã chuyển sang mô hình PBR đa thành phần chuẩn hóa.`,
          );
          prototypeGroup = buildProceduralEquipmentGroup(asset, this.isSoftwareGl);
        }
      } else {
        // Trong giai đoạn Prototype, dựng trực tiếp mô hình 3D PBR đa thành phần theo quy ước không gian mét (m)
        prototypeGroup = buildProceduralEquipmentGroup(asset, this.isSoftwareGl);
      }

      cached = {
        assetId: asset.assetId,
        assetVersion: asset.assetVersion,
        root: prototypeGroup,
        sourceMode,
        warnings,
      };
      this.prototypeCache.set(key, cached);
    }

    // Sao chép (clone) Material độc lập cho từng SceneInstance và dùng chung BufferGeometry đã đánh dấu `__sharedCache`
    // để tiết kiệm bộ nhớ GPU / tránh tạo trùng VAO cho các vật dụng tĩnh giống nhau trên bàn.
    cached.root.traverse((protoChild) => {
      if (
        (protoChild instanceof THREE.Mesh ||
          protoChild instanceof THREE.LineSegments ||
          protoChild instanceof THREE.Line ||
          protoChild instanceof THREE.Points) &&
        protoChild.geometry
      ) {
        if (!protoChild.geometry.userData) {
          protoChild.geometry.userData = {};
        }
        protoChild.geometry.userData.__sharedCache = true;
      }
    });
    const clonedRoot = cached.root.clone(true);
    const clonedMaterialMap = new Map<THREE.Material, THREE.Material>();
    clonedRoot.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        if (Array.isArray(child.material)) {
          child.material = child.material.map((origMat: THREE.Material) => {
            const cachedMat = clonedMaterialMap.get(origMat);
            if (cachedMat) return cachedMat;
            const freshMat = origMat.clone();
            clonedMaterialMap.set(origMat, freshMat);
            return freshMat;
          });
        } else if (child.material) {
          const origMat = child.material as THREE.Material;
          let nextMat = clonedMaterialMap.get(origMat);
          if (!nextMat) {
            nextMat = origMat.clone();
            clonedMaterialMap.set(origMat, nextMat);
          }
          child.material = nextMat;
        }
      }
    });

    return {
      assetId: cached.assetId,
      assetVersion: cached.assetVersion,
      root: clonedRoot,
      sourceMode: cached.sourceMode,
      warnings: [...cached.warnings],
    };
  }

  validateAssetGeometry(asset: AssetDefinition, group: THREE.Object3D): AssetValidationReport {
    const namedNodesFound: string[] = [];
    group.traverse((obj) => {
      if (obj.name) {
        namedNodesFound.push(obj.name);
      }
    });

    const warnings: string[] = [];
    if (asset.geometry.scaleValidation === 'not-verified') {
      warnings.push('Tỷ lệ kích thước chưa được đối chiếu thực nghiệm.');
    }

    return {
      isValid: true,
      hasValidAnchor: asset.geometry.anchor === 'base-center',
      hasValidScale: asset.geometry.upAxis === 'Y',
      namedNodesFound,
      warnings,
    };
  }

  /**
   * Các khe texture trên vật liệu Three.js. GPU chỉ giải phóng texture khi
   * gọi dispose() tường minh — JS GC KHÔNG tự giải phóng bộ nhớ GPU
   * (WebGLTextures giữ WeakMap, texture bị GC mà không dispose thì GPU
   * texture rò rỉ vĩnh viễn cho tới khi mất context). Vì vậy dọn mọi khe,
   * không chỉ `map`: nhiều vật liệu dùng chung một CanvasTexture cho cả
   * `map` + `emissiveMap` (mặt đồng hồ cân, bảng dãy hoạt động, màn LED),
   * và gỗ dùng `roughnessMap`/`normalMap` riêng.
   */
  private static readonly TEXTURE_SLOTS = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'aoMap',
    'alphaMap',
    'bumpMap',
    'displacementMap',
    'envMap',
    'lightMap',
  ] as const;

  private static releaseCanvasElement(image: unknown): void {
    if (!image || typeof image !== 'object') return;
    const isHtmlCanvas =
      typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement;
    const isOffscreenCanvas =
      typeof OffscreenCanvas !== 'undefined' && image instanceof OffscreenCanvas;
    const candidate = image as {
      width?: unknown;
      height?: unknown;
      getContext?: unknown;
    };
    const isCanvasLike =
      isHtmlCanvas ||
      isOffscreenCanvas ||
      (typeof candidate.getContext === 'function' &&
        typeof candidate.width === 'number' &&
        typeof candidate.height === 'number');
    if (isCanvasLike && ((candidate.width as number) > 0 || (candidate.height as number) > 0)) {
      candidate.width = 0;
      candidate.height = 0;
    }
  }

  private static disposeMaterialWithTextures(
    mat: THREE.Material,
    forceShared = false,
  ): void {
    const seen = new Set<THREE.Texture>();
    for (const slot of OpenLabAssetLoader.TEXTURE_SLOTS) {
      const tex = (mat as unknown as Record<string, unknown>)[slot];
      if (tex instanceof THREE.Texture && !seen.has(tex)) {
        seen.add(tex);
        const uData = tex.userData as Record<string, unknown> | undefined;
        if (forceShared || uData?.__sharedCache !== true) {
          tex.dispose();
          if (uData?.__keepCanvas !== true) {
            OpenLabAssetLoader.releaseCanvasElement(tex.image);
          }
        }
      }
    }
    if (
      forceShared ||
      (mat.userData as Record<string, unknown> | undefined)?.__sharedCache !== true
    ) {
      mat.dispose();
    }
  }

  /**
   * Thu hồi ngay bộ đệm bitmap 2D của các HTMLCanvasElement gắn trên CanvasTexture
   * trước khi dispose cụm 3D lớn (tường/kệ), giúp trình duyệt trả RAM tức thì.
   */
  static releaseCanvasBackings(object: THREE.Object3D): void {
    const seen = new Set<THREE.Texture>();
    object.traverse((child) => {
      const matField = (child as THREE.Object3D & { material?: THREE.Material | THREE.Material[] }).material;
      if (!matField) return;
      const mats = Array.isArray(matField) ? matField : [matField];
      for (const mat of mats) {
        if (!mat) continue;
        for (const slot of OpenLabAssetLoader.TEXTURE_SLOTS) {
          const tex = (mat as unknown as Record<string, unknown>)[slot];
          if (tex instanceof THREE.Texture && !seen.has(tex)) {
            seen.add(tex);
            const uData = tex.userData as Record<string, unknown> | undefined;
            if (uData?.__sharedCache !== true && uData?.__keepCanvas !== true) {
              OpenLabAssetLoader.releaseCanvasElement(tex.image);
            }
          }
        }
      }
    });
  }

  private static disposeObject3DInternal(
    object: THREE.Object3D,
    forceShared: boolean,
  ): void {
    object.traverse((child) => {
      if (
        child instanceof THREE.Mesh ||
        child instanceof THREE.LineSegments ||
        child instanceof THREE.Line ||
        // Tia lửa phản ứng (vd tia lửa trắng khi bột nhôm cháy) là
        // THREE.Points — trước đây traverse bỏ qua nên mỗi lần dọn món
        // khỏi bàn là rò một BufferGeometry + PointsMaterial.
        child instanceof THREE.Points
      ) {
        if (
          child.geometry &&
          (forceShared ||
            (child.geometry.userData as Record<string, unknown> | undefined)
              ?.__sharedCache !== true)
        ) {
          child.geometry.dispose();
        }
        const mats = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const m of mats) {
          if (m) OpenLabAssetLoader.disposeMaterialWithTextures(m, forceShared);
        }
      } else if (child instanceof THREE.Sprite) {
        const smat = child.material;
        if (smat) {
          OpenLabAssetLoader.disposeMaterialWithTextures(smat, forceShared);
        }
      }
    });
  }

  static disposeObject3D(object: THREE.Object3D): void {
    OpenLabAssetLoader.disposeObject3DInternal(object, false);
  }

  invalidateAssetCache(assetId: string): void {
    for (const [key, entry] of this.prototypeCache.entries()) {
      if (entry.assetId === assetId || key.startsWith(`${assetId}@`)) {
        OpenLabAssetLoader.disposeObject3DInternal(entry.root, true);
        this.prototypeCache.delete(key);
      }
    }
  }

  /**
   * Tự động giải phóng các prototype nhàn rỗi (không còn thiết bị nào trên cảnh dùng chung)
   * vượt quá giới hạn `maxIdlePrototypes` theo thứ tự LRU để chống tràn RAM/VRAM.
   */
  pruneUnusedPrototypes(activeAssetKeys: ReadonlySet<string>): number {
    let idleCount = 0;
    for (const key of this.prototypeCache.keys()) {
      if (!activeAssetKeys.has(key)) idleCount += 1;
    }
    let evicted = 0;
    if (idleCount <= this.maxIdlePrototypes) return 0;

    for (const [key, entry] of this.prototypeCache.entries()) {
      if (idleCount <= this.maxIdlePrototypes) break;
      if (activeAssetKeys.has(key)) continue;
      OpenLabAssetLoader.disposeObject3DInternal(entry.root, true);
      this.prototypeCache.delete(key);
      idleCount -= 1;
      evicted += 1;
    }
    return evicted;
  }

  clearAllCache(): void {
    this.disposeAll();
  }

  disposeAll(): void {
    for (const entry of this.prototypeCache.values()) {
      OpenLabAssetLoader.disposeObject3DInternal(entry.root, true);
    }
    this.prototypeCache.clear();
  }
}

export const openLabAssetLoader = new OpenLabAssetLoader();

htmlEquipmentModuleRegistry.registerAssetLoaderHooks({
  disposeObject3D: (obj) => OpenLabAssetLoader.disposeObject3D(obj),
  invalidateAssetCache: (assetId) => openLabAssetLoader.invalidateAssetCache(assetId),
});
