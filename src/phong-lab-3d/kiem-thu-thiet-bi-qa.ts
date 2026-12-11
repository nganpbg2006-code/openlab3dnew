import * as THREE from 'three';
import type { AssetDefinition } from '../nghiep-vu/kieu-du-lieu';
import { buildProceduralEquipmentGroup } from './mo-hinh-dung-cu-3d';
import { OpenLabAssetLoader } from './bo-nap-tai-san-3d';
import { computePhysicalFloorBox } from './tien-ich-tha-len-ban';
import { BENCH_SURFACE_Y } from './dong-co-moi-truong-phong-lab';

export interface EquipmentQaItemResult {
  assetId: string;
  nameVi: string;
  passed: boolean;
  errorReasonVi?: string;
  dimensionsM?: {
    width: number;
    height: number;
    depth: number;
  };
  floorDeltaMm?: number;
}

export interface EquipmentSelfTestReport {
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  summaryVi: string;
  items: EquipmentQaItemResult[];
}

export interface RunEquipmentSelfTestOptions {
  isSoftwareGl?: boolean;
  yieldEvery?: number;
  onProgress?: (completed: number, total: number, currentAssetId: string) => void;
}

function validateGeometryVertices(root: THREE.Object3D): string | null {
  let invalidReason: string | null = null;
  root.traverse((node) => {
    if (invalidReason) return;
    const obj = node as THREE.Mesh | THREE.Line | THREE.Points;
    const geom = (obj as THREE.Mesh).geometry;
    if (!geom) return;
    const pos = geom.getAttribute('position');
    if (!pos) return;
    const arr = pos.array;
    for (let i = 0; i < arr.length; i++) {
      if (!Number.isFinite(arr[i])) {
        invalidReason = `Đỉnh hình học chứa giá trị không hợp lệ (${String(arr[i])}) ở "${node.name || 'mesh'}"`;
        return;
      }
    }
  });
  return invalidReason;
}

export function testSingleEquipmentAsset(
  asset: AssetDefinition,
  isSoftwareGl = false,
): EquipmentQaItemResult {
  let group: THREE.Group | null = null;
  const labelVi = asset.name?.vi?.trim() || asset.assetId;

  try {
    // 1. Kiểm tra metadata tương tác bắt buộc
    if (!asset.assetId || !asset.name?.vi?.trim()) {
      return {
        assetId: asset.assetId || '(thiếu ID)',
        nameVi: labelVi,
        passed: false,
        errorReasonVi: 'Thiếu mã định danh hoặc tên hiển thị tiếng Việt',
      };
    }
    if (
      asset.geometry?.upAxis !== 'Y' ||
      asset.geometry?.anchor !== 'base-center' ||
      !asset.geometry?.proceduralArchetype
    ) {
      return {
        assetId: asset.assetId,
        nameVi: labelVi,
        passed: false,
        errorReasonVi: 'Sai chuẩn hình học (upAxis/anchor/proceduralArchetype)',
      };
    }
    if (!Array.isArray(asset.capabilities)) {
      return {
        assetId: asset.assetId,
        nameVi: labelVi,
        passed: false,
        errorReasonVi: 'Thiếu danh sách khả năng tương tác (capabilities)',
      };
    }

    // 2. Khởi tạo mô hình 3D độc lập (không gắn vào bàn thực hành chính)
    group = buildProceduralEquipmentGroup(asset, isSoftwareGl);
    if (!group || !(group instanceof THREE.Object3D) || group.children.length === 0) {
      return {
        assetId: asset.assetId,
        nameVi: labelVi,
        passed: false,
        errorReasonVi: 'Khởi tạo mô hình 3D rỗng hoặc thất bại',
      };
    }

    // 3. Kiểm tra đỉnh NaN/Infinity trong toàn bộ BufferGeometry
    const vertexErr = validateGeometryVertices(group);
    if (vertexErr) {
      return {
        assetId: asset.assetId,
        nameVi: labelVi,
        passed: false,
        errorReasonVi: vertexErr,
      };
    }

    // 4. Kiểm tra tiếp đất & Bounding Box tại cao độ mặt bàn BENCH_SURFACE_Y
    group.position.set(0, BENCH_SURFACE_Y, 0);
    group.rotation.set(0, 0, 0);
    group.scale.set(1, 1, 1);
    group.updateMatrixWorld(true);

    const floorBox = computePhysicalFloorBox(group, new THREE.Box3());
    if (floorBox.isEmpty()) {
      return {
        assetId: asset.assetId,
        nameVi: labelVi,
        passed: false,
        errorReasonVi: 'Bounding box vật lý bị rỗng',
      };
    }

    const size = new THREE.Vector3();
    floorBox.getSize(size);
    const hasFiniteSize =
      Number.isFinite(size.x) &&
      Number.isFinite(size.y) &&
      Number.isFinite(size.z) &&
      size.x > 0 &&
      size.y > 0 &&
      size.z > 0 &&
      size.x < 5 &&
      size.y < 5 &&
      size.z < 5;

    if (!hasFiniteSize) {
      return {
        assetId: asset.assetId,
        nameVi: labelVi,
        passed: false,
        errorReasonVi: `Kích thước bất thường (${size.x.toFixed(3)} × ${size.y.toFixed(3)} × ${size.z.toFixed(3)} m)`,
      };
    }

    const floorDeltaM = floorBox.min.y - BENCH_SURFACE_Y;
    const floorDeltaMm = Number((floorDeltaM * 1000).toFixed(1));
    if (!Number.isFinite(floorDeltaM) || Math.abs(floorDeltaM) > 0.025) {
      return {
        assetId: asset.assetId,
        nameVi: labelVi,
        passed: false,
        errorReasonVi: `Lệch tiếp đất mặt bàn (${floorDeltaMm} mm)`,
        dimensionsM: {
          width: Number(size.x.toFixed(4)),
          height: Number(size.y.toFixed(4)),
          depth: Number(size.z.toFixed(4)),
        },
        floorDeltaMm,
      };
    }

    // 5. Dọn dẹp bộ nhớ sạch sẽ
    group.removeFromParent();
    OpenLabAssetLoader.disposeObject3D(group);
    group = null;

    return {
      assetId: asset.assetId,
      nameVi: labelVi,
      passed: true,
      dimensionsM: {
        width: Number(size.x.toFixed(4)),
        height: Number(size.y.toFixed(4)),
        depth: Number(size.z.toFixed(4)),
      },
      floorDeltaMm,
    };
  } catch (err) {
    return {
      assetId: asset.assetId,
      nameVi: labelVi,
      passed: false,
      errorReasonVi:
        err instanceof Error ? err.message : 'Lỗi ngoại lệ khi kiểm thử thiết bị',
    };
  } finally {
    if (group) {
      try {
        group.removeFromParent();
        OpenLabAssetLoader.disposeObject3D(group);
      } catch {
        // Bỏ qua lỗi giải phóng phụ
      }
    }
  }
}

export async function runCatalogEquipmentSelfTest(
  assets: readonly AssetDefinition[],
  options: RunEquipmentSelfTestOptions = {},
): Promise<EquipmentSelfTestReport> {
  const startedAt =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  const yieldEvery = options.yieldEvery ?? 8;
  const total = assets.length;
  const items: EquipmentQaItemResult[] = [];
  let passed = 0;

  for (let i = 0; i < total; i++) {
    const asset = assets[i];
    const res = testSingleEquipmentAsset(asset, Boolean(options.isSoftwareGl));
    items.push(res);
    if (res.passed) passed += 1;
    options.onProgress?.(i + 1, total, asset.assetId);

    if (
      yieldEvery > 0 &&
      (i + 1) % yieldEvery === 0 &&
      typeof window !== 'undefined'
    ) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    }
  }

  const finishedAt =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  const failed = total - passed;

  return {
    total,
    passed,
    failed,
    durationMs: Math.max(0, Math.round(finishedAt - startedAt)),
    summaryVi: `Đạt: ${passed}/${total} thiết bị`,
    items,
  };
}
