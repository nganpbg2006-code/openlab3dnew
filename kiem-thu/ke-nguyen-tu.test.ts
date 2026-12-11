import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  SHELF_1_TOP_Y,
  SHELF_2_TOP_Y,
  WALL_SHELF_BACK_Z,
  WALL_SHELF_FRONT_Z,
  WALL_SHELF_MAX_X,
  WALL_SHELF_MIN_X,
  WALL_SHELF_SURFACE_CLEARANCE_M,
  WALL_SHELF_THICKNESS_M,
} from '../src/phong-lab-3d/ke-go-treo-tuong-3d';
import {
  SHELF_ATOMIC_MAP,
  SHELF_ATOMIC_MILESTONES,
  type ShelfAtomicModelId,
} from '../src/phong-lab-3d/ke-nguyen-tu/du-lieu-nguyen-tu-ke';
import {
  buildShelfAtomicGallery3D,
  type ShelfAtomicHitUserData,
} from '../src/phong-lab-3d/ke-nguyen-tu/mo-hinh-nguyen-tu-ke-3d';

// 1. Kiểm tra dữ liệu đầy đủ nguyên lý hoạt động và thông tin khoa học cho 4 mô hình trên cùng 1 kệ (Tầng 1)
assert.equal(SHELF_ATOMIC_MILESTONES.length, 4, 'Phải có đủ 4 mô hình nguyên tử trên kệ');

const expectedOrder: ShelfAtomicModelId[] = ['dalton', 'thomson', 'rutherford', 'bohr'];

for (const id of expectedOrder) {
  const m = SHELF_ATOMIC_MAP[id];
  assert.ok(m, `Thiếu dữ liệu mô hình ${id}`);
  assert.equal(m.tier, 1, `Mô hình ${id} phải đặt trên 1 kệ (Tầng 1)`);
  assert.equal(m.shelfTopY, SHELF_1_TOP_Y);
  assert.ok(m.operatingPrinciple.trim().length >= 60, `Thiếu nguyên lý hoạt động cho ${id}`);
  assert.ok(m.achievementDetail.trim().length >= 30, `Thiếu thông tin thành tựu cho ${id}`);
  assert.ok(m.structurePoints.length >= 3, `Thiếu đặc điểm cấu tạo cho ${id}`);
  assert.ok(m.callouts.length >= 1, `Thiếu callout 3D cho ${id}`);
}
assert.equal(SHELF_ATOMIC_MAP.thomson.modelName, 'Mẫu nguyên tử Thomson');

// 2. Dựng mô hình 3D và kiểm tra không có bảng chú thích kệ (plaque), 4 mô hình đặt vừa khít trên 1 kệ
const gallery = buildShelfAtomicGallery3D(4, false);
gallery.group.updateMatrixWorld(true);

let plaqueCount = 0;
gallery.group.traverse((obj) => {
  if (obj.name.includes('plaque')) plaqueCount += 1;
});
assert.equal(plaqueCount, 0, 'Không được gắn bảng chú thích ở mép kệ');

assert.equal(gallery.hitProxies.length, 4, 'Phải có 4 hitProxy tương tác cho 4 mô hình');
const hitIds = new Set(
  gallery.hitProxies.map((mesh) => (mesh.userData as ShelfAtomicHitUserData).shelfAtomicModelId),
);
assert.deepEqual(hitIds, new Set(['dalton', 'thomson', 'rutherford', 'bohr']));

const tier2BottomY = SHELF_2_TOP_Y - WALL_SHELF_THICKNESS_M;
const tmpPos = new THREE.Vector3();
let prevMaxX = -Infinity;

for (const m of SHELF_ATOMIC_MILESTONES) {
  const stationRoot = gallery.stationRoots[m.id];
  assert.ok(stationRoot, `Thiếu stationRoot ${m.id}`);

  const chassis = stationRoot.getObjectByName(`ProjectorChassis_${m.id}`);
  assert.ok(chassis, `Thiếu ProjectorChassis_${m.id}`);

  const chassisBox = new THREE.Box3().setFromObject(chassis);
  const expectedMinY = SHELF_1_TOP_Y + WALL_SHELF_SURFACE_CLEARANCE_M;
  assert.ok(
    Math.abs(chassisBox.min.y - expectedMinY) < 0.0008,
    `Đáy bệ ${m.id} phải bằng ${expectedMinY}, thực tế = ${chassisBox.min.y}`,
  );

  // Không đè chồng ngang nhau trên cùng 1 kệ
  assert.ok(
    chassisBox.min.x > prevMaxX + 0.1,
    `Mô hình ${m.id} (minX=${chassisBox.min.x.toFixed(3)}) phải tách biệt rõ với mô hình trước (prevMaxX=${prevMaxX.toFixed(3)})`,
  );
  prevMaxX = chassisBox.max.x;

  // Đo chiều ngang & chiều sâu không chạm tường sau và không nhô mép trước
  assert.ok(
    chassisBox.min.x >= WALL_SHELF_MIN_X + 0.05 && chassisBox.max.x <= WALL_SHELF_MAX_X - 0.05,
    `Mô hình ${m.id} phải nằm gọn trong chiều dài kệ X=[${WALL_SHELF_MIN_X}, ${WALL_SHELF_MAX_X}]`,
  );
  assert.ok(
    chassisBox.min.z > WALL_SHELF_BACK_Z + 0.005,
    `Mô hình ${m.id} không được xuyên tường sau (min.z=${chassisBox.min.z}, wall=${WALL_SHELF_BACK_Z})`,
  );
  assert.ok(
    chassisBox.max.z < WALL_SHELF_FRONT_Z - 0.005,
    `Mô hình ${m.id} không được nhô ra ngoài mép trước kệ (max.z=${chassisBox.max.z}, front=${WALL_SHELF_FRONT_Z})`,
  );

  const fullBox = new THREE.Box3();
  stationRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.name.startsWith('shelf_atom_hit_')) {
      fullBox.expandByObject(obj);
    }
  });
  assert.ok(
    fullBox.max.y < tier2BottomY - 0.05,
    `Hologram (${m.id}, maxY=${fullBox.max.y.toFixed(3)}) phải thấp hơn đáy tầng trên (${tier2BottomY.toFixed(3)})`,
  );

  assert.equal(gallery.getStationWorldCenter(m.id, tmpPos), true);
  for (const c of m.callouts) {
    assert.equal(
      gallery.getAnchorWorldPosition(c.anchorKey, tmpPos),
      true,
      `Thiếu anchor 3D ${c.anchorKey} cho ${m.id}`,
    );
  }
}

// 3. Kiểm tra hoạt động animation, hover, select và dispose không phát sinh lỗi
gallery.setHoveredId('thomson');
gallery.setSelectedId('bohr');
gallery.update(1.25, 0.016, 'bohr', 'thomson');
gallery.dispose();

console.log('✓ Tất cả kiểm thử 4 mô hình nguyên tử trên 1 kệ (không bảng chú thích mép kệ) đều PASS!');
