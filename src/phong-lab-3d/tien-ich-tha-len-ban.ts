/**
 * Helper thuần cho luồng đưa dụng cụ lên bàn thí nghiệm bằng kéo-thả
 * (sidebar → drop trên viewport 3D → handleAddAssetToScene) + tiện ích
 * đặt lại bàn trống + ẩn món khỏi danh sách dụng cụ.
 *
 * Tách ra file riêng để test được bằng `npx tsx` mà không cần render App.
 *
 * BỐI CẢNH (lỗi người dùng báo 2026-12-03): kéo 5 món (cổng quang điện,
 * thanh chắn sáng, chậu thủy tinh lớn, đĩa Petri, lọ phenolphthalein)
 * từ thanh dụng cụ vào màn hình 3D nhưng KHÔNG có gì xảy ra — và mọi
 * bước thất bại đều IM LẶNG (không toast, không lỗi). Truy vết cho thấy
 * đường kéo-thả đúng về cấu trúc nhưng mong manh ở 4 điểm, file này
 * khóa chặt 3 trong 4 điểm đó ở tầng logic thuần:
 *  1. `onDragStart` ghi dữ liệu SAU khi gọi âm thanh/ẩn panel → nếu
 *     2 lời gọi đó ném lỗi thì drag không mang assetId, drop bỏ qua
 *     im lặng. (Sửa ở sidebar/explorer: ghi dữ liệu TRƯỚC, try/catch
 *     phần còn lại; hàm `readDroppedAssetId` dưới đây đọc cả 2 kênh.)
 *  2. Chỉ dùng 1 MIME type tùy biến → thêm kênh dự phòng `text/plain`.
 *  3. `handleAddAssetToScene` return im lặng khi không tìm thấy asset
 *     → sửa ở App.tsx: báo toast lỗi (dùng `readDroppedAssetId` + kiểm
 *     tra ở đó).
 *  4. Instance trùng rơi đúng chỗ instance cũ đang đứng (đặc biệt khi
 *     raycast trượt → rơi về [0, 0, 0.08] giữa bàn đông) nên nhìn như
 *     "không thêm được" → `resolveSpawnPosition` đẩy nhẹ ra chỗ trống.
 */

import * as THREE from 'three';

/** MIME type chính của thao tác kéo dụng cụ. */
export const DROP_ASSET_MIME = 'application/openlab-asset-id';

/** Tiền tố mã dụng cụ — dùng để nhận biết text/plain có phải assetId không. */
export const ASSET_ID_PREFIX = 'OL3D-';

/** Giới hạn bàn trong handleAddAssetToScene (App.tsx) — dùng để kẹp vị trí sinh. */
export const SPAWN_LIMIT_X_M = 1.95;
export const SPAWN_LIMIT_Z_M = 0.72;

/** Khoảng cách tối thiểu (m) giữa 2 instance cùng loại để nhìn thấy được nhau. */
export const SAME_ASSET_MIN_GAP_M = 0.05;

/** Khoảng cách tối thiểu (m) giữa các dụng cụ khi bấm đặt nhanh ra bàn. */
export const BENCH_SPAWN_MIN_GAP_M = 0.11;

/** Trạng thái dùng chung cho item đang kéo — dự phòng khi trình duyệt/cảm ứng trả về DataTransfer rỗng. */
let activeDraggedAssetId: string | null = null;

export function setActiveDraggedAssetId(assetId: string | null): void {
  activeDraggedAssetId =
    typeof assetId === 'string' && assetId.trim() !== '' ? assetId.trim() : null;
}

export function getActiveDraggedAssetId(): string | null {
  return activeDraggedAssetId;
}

export function clearActiveDraggedAssetId(): void {
  activeDraggedAssetId = null;
}

/**
 * Đọc assetId từ DataTransfer của sự kiện drop.
 * Ưu tiên MIME chính, dự phòng `text/plain` (chỉ nhận khi giống mã
 * dụng cụ OL3D-... để tránh nhận nhầm chữ kéo từ chỗ khác).
 * Không bao giờ ném lỗi — trả null khi không đọc được gì.
 */
export function readDroppedAssetId(
  getData: (type: string) => string | null | undefined,
): string | null {
  try {
    const primary = getData(DROP_ASSET_MIME);
    if (typeof primary === 'string' && primary.trim() !== '') {
      return primary.trim();
    }
    const plain = getData('text/plain');
    if (typeof plain === 'string') {
      const trimmed = plain.trim();
      if (trimmed.startsWith(ASSET_ID_PREFIX)) return trimmed;
    }
  } catch {
    // DataTransfer có thể không cho đọc ngoài sự kiện drop — coi như không có.
  }
  return null;
}

/**
 * Đọc assetId khi thả dụng cụ: ưu tiên DataTransfer (`readDroppedAssetId`),
 * nếu trình duyệt trả rỗng thì dùng fallback `activeDraggedAssetId` đã lưu lúc dragstart.
 */
export function resolveDropAssetId(
  getData: (type: string) => string | null | undefined,
): string | null {
  return readDroppedAssetId(getData) ?? activeDraggedAssetId;
}

export type SpawnPosition = [number, number, number];

function clampSpawn(value: number, limit: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.max(-limit, Math.min(limit, safe));
}

function isOccupiedWithin(
  x: number,
  z: number,
  occupied: ReadonlyArray<SpawnPosition>,
  minGapM: number,
): boolean {
  const minGapSq = minGapM * minGapM;
  return occupied.some((o) => {
    const dx = o[0] - x;
    const dz = o[2] - z;
    return dx * dx + dz * dz < minGapSq;
  });
}

function isOccupied(
  x: number,
  z: number,
  occupied: ReadonlyArray<SpawnPosition>,
): boolean {
  return isOccupiedWithin(x, z, occupied, SAME_ASSET_MIN_GAP_M);
}

/**
 * Tính vị trí sinh instance khi thả dụng cụ xuống bàn.
 * Giữ đúng vị trí thả khi còn trống; nếu đã có instance cùng loại đang
 * đứng trong vòng 5 cm (đặc biệt khi raycast trượt → rơi về tâm bàn)
 * thì đẩy nhẹ sang chỗ trống gần nhất (8 hướng, 3 vòng bán kính) để
 * món mới không chui hẳn dưới món cũ khiến người dùng tưởng "không
 * thêm được". Luôn kẹp trong giới hạn bàn.
 */
export function resolveSpawnPosition(
  requested: SpawnPosition,
  occupiedSameAsset: ReadonlyArray<SpawnPosition>,
): SpawnPosition {
  const x0 = clampSpawn(requested[0], SPAWN_LIMIT_X_M);
  const z0 = clampSpawn(requested[2], SPAWN_LIMIT_Z_M);
  if (!isOccupied(x0, z0, occupiedSameAsset)) {
    return [x0, requested[1], z0];
  }
  const directions: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (const radius of [0.08, 0.16, 0.24]) {
    for (const [dx, dz] of directions) {
      const x = clampSpawn(x0 + dx * radius, SPAWN_LIMIT_X_M);
      const z = clampSpawn(z0 + dz * radius, SPAWN_LIMIT_Z_M);
      if (!isOccupied(x, z, occupiedSameAsset)) {
        return [x, requested[1], z];
      }
    }
  }
  // Bàn quá chật: giữ vị trí yêu cầu (món vẫn được thêm, chỉ chồng nhau).
  return [x0, requested[1], z0];
}

/**
 * Tìm vị trí trống quanh tâm mặt bàn theo đường xoắn ốc khi bấm chọn (click-to-spawn)
 * để nhiều dụng cụ thêm liên tiếp không bị xếp chồng lên nhau.
 */
export function resolveBenchSpawnPosition(
  requested: SpawnPosition,
  occupiedAllBench: ReadonlyArray<SpawnPosition>,
  minGapM = BENCH_SPAWN_MIN_GAP_M,
): SpawnPosition {
  const x0 = clampSpawn(requested[0], SPAWN_LIMIT_X_M - 0.12);
  const z0 = clampSpawn(requested[2], SPAWN_LIMIT_Z_M - 0.08);
  if (!isOccupiedWithin(x0, z0, occupiedAllBench, minGapM)) {
    return [Number(x0.toFixed(3)), requested[1], Number(z0.toFixed(3))];
  }
  const stepAngle = Math.PI / 4;
  for (const radius of [0.12, 0.22, 0.34, 0.46, 0.6, 0.76]) {
    for (let k = 0; k < 8; k++) {
      const a = k * stepAngle;
      const candX = clampSpawn(x0 + Math.cos(a) * radius, SPAWN_LIMIT_X_M - 0.1);
      const candZ = clampSpawn(z0 + Math.sin(a) * radius * 0.72, SPAWN_LIMIT_Z_M - 0.06);
      if (!isOccupiedWithin(candX, candZ, occupiedAllBench, minGapM)) {
        return [Number(candX.toFixed(3)), requested[1], Number(candZ.toFixed(3))];
      }
    }
  }
  return resolveSpawnPosition([x0, requested[1], z0], occupiedAllBench);
}

const _floorMeshBox = new THREE.Box3();
const _floorTotalBox = new THREE.Box3();

function isPhysicalGroundingIgnoredMesh(mesh: THREE.Object3D): boolean {
  const name = mesh.name;
  if (
    name === 'contact_shadow' ||
    name === 'battery_hit_proxy' ||
    name === 'power_plug_group' ||
    name === 'power_cable_mesh' ||
    name.startsWith('plug_')
  ) {
    return true;
  }
  const ud = mesh.userData;
  if (
    ud?.isVisualEffect === true ||
    ud?.isHitProxy === true ||
    ud?.isHelper === true ||
    ud?.supportToolHitProxy === true ||
    ud?.batteryHitProxy === true
  ) {
    return true;
  }
  const maybeMesh = mesh as THREE.Mesh;
  if (maybeMesh.isMesh) {
    const mats = Array.isArray(maybeMesh.material) ? maybeMesh.material : [maybeMesh.material];
    const allInvisible = mats.every((m) => {
      if (!m) return true;
      if (m.visible === false || m.colorWrite === false) return true;
      if (m.transparent && typeof m.opacity === 'number' && m.opacity <= 0.01) return true;
      return false;
    });
    if (allInvisible) return true;
  }
  return false;
}

/**
 * Tính Box3 vật lý thực tế của thiết bị 3D trong world space (bỏ qua bóng tiếp xúc,
 * hitbox vô hình, dây nguồn rũ và hiệu ứng hạt) để căn đáy khít mặt bàn BENCH_SURFACE_Y.
 */
export function computePhysicalFloorBox(
  root: THREE.Object3D,
  out: THREE.Box3 = new THREE.Box3(),
): THREE.Box3 {
  root.updateMatrixWorld(true);
  _floorTotalBox.makeEmpty();
  const visit = (node: THREE.Object3D): void => {
    if (!node.visible) return;
    if (isPhysicalGroundingIgnoredMesh(node)) return;
    const maybeMesh = node as THREE.Mesh;
    if (maybeMesh.isMesh && maybeMesh.geometry) {
      if (!maybeMesh.geometry.boundingBox) {
        maybeMesh.geometry.computeBoundingBox();
      }
      if (maybeMesh.geometry.boundingBox && !maybeMesh.geometry.boundingBox.isEmpty()) {
        _floorMeshBox.copy(maybeMesh.geometry.boundingBox);
        _floorMeshBox.applyMatrix4(node.matrixWorld);
        if (
          Number.isFinite(_floorMeshBox.min.x) &&
          Number.isFinite(_floorMeshBox.min.y) &&
          Number.isFinite(_floorMeshBox.min.z) &&
          Number.isFinite(_floorMeshBox.max.x) &&
          Number.isFinite(_floorMeshBox.max.y) &&
          Number.isFinite(_floorMeshBox.max.z)
        ) {
          _floorTotalBox.union(_floorMeshBox);
        }
      }
    }
    for (let i = 0; i < node.children.length; i++) {
      visit(node.children[i]);
    }
  };
  visit(root);
  out.copy(_floorTotalBox);
  return out;
}

/**
 * Món có được liệt kê cho người dùng chọn trong danh sách dụng cụ không.
 * Món `hiddenFromCatalog` (VD: mẩu giấy pH) chỉ sinh ra nội bộ (xé từ
 * tập giấy) nên không hiện ở thanh dụng cụ / tìm kiếm / AssetExplorer —
 * nhưng entry trong catalog vẫn tồn tại để logic sinh instance chạy được.
 */
export function isListableCatalogAsset(asset: {
  hiddenFromCatalog?: boolean;
}): boolean {
  return !asset.hiddenFromCatalog;
}

/**
 * Trả về bản sao của scene với bàn TRỐNG (dùng cho nút
 * "Đặt lại bàn thí nghiệm" — quyết định của người dùng: đặt lại thì
 * bàn phải trống, không khôi phục món demo của INITIAL_DEMO_SCENE).
 * Giữ nguyên mọi thuộc tính khác của scene (môi trường, tên, camera...),
 * chỉ tăng sceneRevision để viewport đồng bộ lại.
 */
export function emptyBenchScene<T extends { instances: Array<{ parentZone?: string }>; sceneRevision: number }>(
  scene: T,
): T {
  return {
    ...scene,
    sceneRevision: scene.sceneRevision + 1,
    instances: [],
  };
}
