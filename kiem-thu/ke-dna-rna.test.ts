import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  SHELF_2_TOP_Y,
  WALL_SHELF_BACK_Z,
  WALL_SHELF_FRONT_Z,
  WALL_SHELF_MAX_X,
  WALL_SHELF_MIN_X,
  WALL_SHELF_SURFACE_CLEARANCE_M,
} from '../src/phong-lab-3d/ke-go-treo-tuong-3d';
import {
  CODON_TABLE_64,
  DNA_SEQUENCE_LEFT,
  PART_DETAILS,
  RNA_CODONS,
  RNA_SEQUENCE,
  RNA_THREE_TYPES,
  RNA_VS_DNA_COMPARISON,
  SHELF_MOLECULAR_MAP,
  SHELF_MOLECULAR_ORDER,
} from '../src/phong-lab-3d/ke-dna-rna/du-lieu-dna-rna-ke';
import {
  buildShelfDnaRnaGallery3D,
  type ShelfMolecularHitUserData,
} from '../src/phong-lab-3d/ke-dna-rna/mo-hinh-dna-rna-ke-3d';

// 1. Kiểm tra dữ liệu DNA & RNA đầy đủ nguyên lý hoạt động và kiến thức chuẩn từ DNA_RNA.git
assert.deepEqual(SHELF_MOLECULAR_ORDER, ['dna', 'rna']);
assert.equal(DNA_SEQUENCE_LEFT.length, 14);
assert.equal(RNA_SEQUENCE.length, 15);
assert.equal(RNA_CODONS.length, 5);
assert.equal(RNA_THREE_TYPES.length, 3);
assert.equal(RNA_VS_DNA_COMPARISON.length, 4);
assert.equal(CODON_TABLE_64.length, 64);

for (const kind of SHELF_MOLECULAR_ORDER) {
  const m = SHELF_MOLECULAR_MAP[kind];
  assert.equal(m.tier, 2, `${kind} phải đặt ở kệ trên (Tầng 2)`);
  assert.equal(m.shelfTopY, SHELF_2_TOP_Y);
  assert.ok(
    m.operatingPrinciple.trim().length >= 80,
    `Thiếu nguyên lý hoạt động chi tiết cho ${kind}`,
  );
  assert.ok(
    m.principleSteps.length >= 3,
    `Thiếu các bước nguyên lý hoạt động cho ${kind}`,
  );
  assert.equal(m.quickParts.length, 6);
  for (const pid of m.quickParts) {
    assert.ok(PART_DETAILS[pid], `Thiếu thông tin thành phần ${pid}`);
  }
}

// 2. Dựng mô hình 3D và kiểm tra đặt khít mặt kệ trên (Tầng 2, Y = 2.30 m), không chạm tường/nhô mép
const gallery = buildShelfDnaRnaGallery3D(4, false);
gallery.group.updateMatrixWorld(true);

assert.equal(gallery.standHitProxies.length, 2, 'Phải có 2 hitProxy cho DNA và RNA');
const hitKinds = new Set(
  gallery.standHitProxies.map(
    (m) => (m.userData as ShelfMolecularHitUserData).shelfMolecularKind,
  ),
);
assert.deepEqual(hitKinds, new Set(['dna', 'rna']));

const partHitsWithId = gallery.partInteractiveMeshes.filter(
  (m) => Boolean((m.userData as ShelfMolecularHitUserData).partId),
);
assert.ok(
  partHitsWithId.length >= 40,
  'Phải có các mesh thành phần nucleotide/sugar/phosphate tương tác trực tiếp',
);

const expectedMinY = SHELF_2_TOP_Y + WALL_SHELF_SURFACE_CLEARANCE_M;
const boxes: Record<'dna' | 'rna', THREE.Box3> = {
  dna: new THREE.Box3(),
  rna: new THREE.Box3(),
};

for (const kind of SHELF_MOLECULAR_ORDER) {
  const root = gallery.stationRoots[kind];
  assert.ok(root, `Thiếu stationRoot ${kind}`);
  const hitProxy = root.getObjectByName(`shelf_mol_hit_${kind}`);
  assert.ok(hitProxy, `Thiếu hitProxy ${kind}`);

  hitProxy.visible = false;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== hitProxy) {
      boxes[kind].expandByObject(obj);
    }
  });
  hitProxy.visible = true;

  const box = boxes[kind];
  assert.ok(
    Math.abs(box.min.y - expectedMinY) < 0.001,
    `Đáy ${kind} phải nằm khít trên tầng 2 (${expectedMinY}), thực tế=${box.min.y}`,
  );
  assert.ok(
    box.min.x >= WALL_SHELF_MIN_X + 0.05 && box.max.x <= WALL_SHELF_MAX_X - 0.05,
    `${kind} phải nằm gọn theo chiều dài kệ trên X=[${WALL_SHELF_MIN_X}, ${WALL_SHELF_MAX_X}]`,
  );
  assert.ok(
    box.min.z > WALL_SHELF_BACK_Z + 0.01,
    `${kind} không được chạm/xuyên tường sau (minZ=${box.min.z}, wall=${WALL_SHELF_BACK_Z})`,
  );
  assert.ok(
    box.max.z < WALL_SHELF_FRONT_Z - 0.01,
    `${kind} không được nhô mép trước kệ (maxZ=${box.max.z}, front=${WALL_SHELF_FRONT_Z})`,
  );

  const center = new THREE.Vector3();
  assert.equal(gallery.getStationWorldCenter(kind, center), true);
  assert.ok(center.y > SHELF_2_TOP_Y);
}

// DNA và RNA phải tách biệt ngang rõ ràng trên kệ trên
assert.ok(
  boxes.dna.max.x < boxes.rna.min.x - 0.15,
  `DNA (maxX=${boxes.dna.max.x.toFixed(3)}) và RNA (minX=${boxes.rna.min.x.toFixed(3)}) không được chạm/chồng nhau`,
);

// 3. Kiểm tra xoay rotor 360°, bật codon, highlight part và dispose không lỗi
gallery.update(0.016, {
  selectedKind: 'rna',
  hoveredKind: 'dna',
  selectedPart: 'uracil',
  hoveredPart: 'adenine',
  selectedCodonIndex: 0,
  showCodons: true,
  autoRotate: true,
});
gallery.dispose();

console.log(
  '✓ Tất cả kiểm thử mô hình DNA & RNA (kèm NLHĐ, đặt khít kệ trên Tầng 2) đều PASS!',
);
