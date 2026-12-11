import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BENCH_SURFACE_Y,
  DEFAULT_LAB_ROOM_CONFIG,
  getPlacementSurfaces,
} from '../src/phong-lab-3d/dong-co-moi-truong-phong-lab';
import {
  SHELF_1_TOP_Y,
  SHELF_2_TOP_Y,
  WALL_SHELF_BACK_Z,
  WALL_SHELF_DEPTH_M,
  WALL_SHELF_MAX_X,
  WALL_SHELF_MIN_X,
  WALL_SHELF_SURFACE_CLEARANCE_M,
  WALL_SHELF_THICKNESS_M,
  buildWallMountedShelves3D,
  computeWallShelfGroundedLocalY,
  raycastWallShelfSnap,
} from '../src/phong-lab-3d/ke-go-treo-tuong-3d';

// 1. Kiểm tra khoảng hở với bảng xanh (X = +2.40 m) và nằm gọn trong vách tường sau
const CHALKBOARD_RIGHT_X = 2.4;
const gapFromBoard = WALL_SHELF_MIN_X - CHALKBOARD_RIGHT_X;
assert.ok(
  gapFromBoard >= 0.15 && gapFromBoard <= 0.2,
  `Khoảng hở với bảng xanh phải trong 15–20 cm, hiện tại = ${(gapFromBoard * 100).toFixed(1)} cm`,
);
assert.ok(
  WALL_SHELF_MAX_X <= DEFAULT_LAB_ROOM_CONFIG.dimensionsM.widthX * 0.5 - 0.5,
  `Mép phải kệ gỗ treo tường (${WALL_SHELF_MAX_X} m) phải nằm gọn trong giới hạn vách tường sau`,
);

// 2. Kiểm tra kích thước ván gỗ & khoảng cách 2 tầng
assert.ok(
  WALL_SHELF_THICKNESS_M >= 0.025 && WALL_SHELF_THICKNESS_M <= 0.03,
  'Độ dày tấm gỗ phải trong 2.5–3 cm',
);
assert.ok(
  WALL_SHELF_DEPTH_M >= 0.25 && WALL_SHELF_DEPTH_M <= 0.3,
  'Chiều sâu kệ phải trong 25–30 cm',
);
const tierGap = SHELF_2_TOP_Y - SHELF_1_TOP_Y;
assert.ok(
  tierGap >= 0.45 && tierGap <= 0.5,
  `Khoảng cách 2 tầng phải trong 45–50 cm, hiện tại = ${(tierGap * 100).toFixed(1)} cm`,
);

// 3. Kiểm tra mô hình 3D áp khít tường Z = -3.75 m, đủ 2 tấm ván & 6 ke sắt chữ L (#1F2937, m=0.7, r=0.4)
const shelvesGroup = buildWallMountedShelves3D();
shelvesGroup.updateMatrixWorld(true);

const plank1 = shelvesGroup.getObjectByName('wall_shelf_plank_1') as THREE.Mesh;
const plank2 = shelvesGroup.getObjectByName('wall_shelf_plank_2') as THREE.Mesh;
assert.ok(plank1 && plank2, 'Phải có đủ 2 tấm ván gỗ tầng 1 & tầng 2');
assert.equal(plank1.castShadow, true);
assert.equal(plank1.receiveShadow, true);
assert.equal(plank2.castShadow, true);
assert.equal(plank2.receiveShadow, true);

const plank1Box = new THREE.Box3().setFromObject(plank1);
const plank2Box = new THREE.Box3().setFromObject(plank2);
assert.ok(
  Math.abs(plank1Box.min.z - WALL_SHELF_BACK_Z) < 0.001,
  `Cạnh sau tầng 1 phải áp khít tường Z=${WALL_SHELF_BACK_Z}, hiện tại=${plank1Box.min.z}`,
);
assert.ok(
  Math.abs(plank1Box.max.y - SHELF_1_TOP_Y) < 0.001,
  `Mặt trên tầng 1 phải bằng SHELF_1_TOP_Y=${SHELF_1_TOP_Y}, hiện tại=${plank1Box.max.y}`,
);
assert.ok(
  Math.abs(plank2Box.max.y - SHELF_2_TOP_Y) < 0.001,
  `Mặt trên tầng 2 phải bằng SHELF_2_TOP_Y=${SHELF_2_TOP_Y}, hiện tại=${plank2Box.max.y}`,
);

let bracketCount = 0;
shelvesGroup.traverse((child) => {
  if (child.name.includes('_bracket_')) {
    bracketCount += 1;
    const bracketMesh = child.children[0] as THREE.Mesh;
    const mat = bracketMesh.material as THREE.MeshStandardMaterial;
    assert.equal(mat.color.getHex(), 0x1f2937);
    assert.equal(mat.metalness, 0.7);
    assert.equal(mat.roughness, 0.4);
    assert.equal(bracketMesh.castShadow, true);
    assert.equal(bracketMesh.receiveShadow, true);
  }
});
assert.equal(bracketCount, 6, 'Phải có 6 ke sắt chữ L (3 ke mỗi tầng)');

// 4. Kiểm tra đăng ký bề mặt trong getPlacementSurfaces
const surfaces = getPlacementSurfaces(DEFAULT_LAB_ROOM_CONFIG);
const wallSurfaces = surfaces.filter((s) => s.surfaceType === 'wall-shelf');
assert.equal(wallSurfaces.length, 2, 'Phải đăng ký đủ 2 tầng kệ vào placement surfaces');
assert.equal(wallSurfaces[0].surfaceY, SHELF_1_TOP_Y);
assert.equal(wallSurfaces[1].surfaceY, SHELF_2_TOP_Y);

// 5. Kiểm tra Smart Snap & căn đáy chính xác bằng Box3().setFromObject() (box.min.y === SHELF_TOP_Y + 0.002)
// Trường hợp A: Vật thể có tâm pivot ở giữa (ví dụ mô hình DNA cao 24 cm)
const centeredDnaModel = new THREE.Mesh(
  new THREE.CylinderGeometry(0.04, 0.04, 0.24, 12),
  new THREE.MeshStandardMaterial(),
);
centeredDnaModel.position.set(0, BENCH_SURFACE_Y, 0);

const rayToTier1 = new THREE.Ray(
  new THREE.Vector3(3.8, 2.2, 1.5),
  new THREE.Vector3(3.8 - 3.8, SHELF_1_TOP_Y + 0.02 - 2.2, -3.6 - 1.5).normalize(),
);
const snap1 = raycastWallShelfSnap(rayToTier1, BENCH_SURFACE_Y, centeredDnaModel);
assert.ok(snap1, 'Tia hướng vào tầng 1 phải bắt dính được kệ tầng 1');
assert.equal(snap1.tier, 1);

centeredDnaModel.position.set(
  snap1.pos[0],
  BENCH_SURFACE_Y + snap1.pos[1],
  snap1.pos[2],
);
centeredDnaModel.updateMatrixWorld(true);
const seatedBox1 = new THREE.Box3().setFromObject(centeredDnaModel);
assert.ok(
  Math.abs(seatedBox1.min.y - (SHELF_1_TOP_Y + WALL_SHELF_SURFACE_CLEARANCE_M)) < 0.0005,
  `Đáy mô hình trên tầng 1 phải đúng SHELF_1_TOP_Y + 0.002 (${SHELF_1_TOP_Y + 0.002}), thực tế=${seatedBox1.min.y}`,
);
assert.ok(
  seatedBox1.min.z > WALL_SHELF_BACK_Z,
  'Vật đặt lên kệ không được xuyên vào mặt tường sau',
);

// Trường hợp B: Vật thể có pivot lệch bất kỳ lên tầng 2
const bottleModel = new THREE.Group();
const bottleBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12),
  new THREE.MeshStandardMaterial(),
);
bottleBody.position.y = 0.06; // Đáy ở localY = -0.02
bottleModel.add(bottleBody);
bottleModel.position.set(0, BENCH_SURFACE_Y, 0);

const localY2 = computeWallShelfGroundedLocalY(
  SHELF_2_TOP_Y,
  bottleModel,
  BENCH_SURFACE_Y,
);
bottleModel.position.set(4.1, BENCH_SURFACE_Y + localY2, -3.6);
bottleModel.updateMatrixWorld(true);
const seatedBox2 = new THREE.Box3().setFromObject(bottleModel);
assert.ok(
  Math.abs(seatedBox2.min.y - (SHELF_2_TOP_Y + WALL_SHELF_SURFACE_CLEARANCE_M)) < 0.0005,
  `Đáy lọ hóa chất trên tầng 2 phải đúng SHELF_2_TOP_Y + 0.002 (${SHELF_2_TOP_Y + 0.002}), thực tế=${seatedBox2.min.y}`,
);

console.log('✓ Tất cả kiểm thử Hệ 2 Kệ Gỗ Treo Tường Dài (ke sắt chữ L + Box3 Snap) đều PASS!');
