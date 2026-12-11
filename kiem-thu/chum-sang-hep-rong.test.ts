import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { equipmentRepository } from '../src/kho-luu-tru/kho-danh-muc';
import {
  buildNarrowWideBeamKitModel,
  computeBeamKitBoxMoveOffset,
  computeBeamKitPlateMoveOffset,
  disposeNarrowWideBeamKit,
  dragBeamKitPlateAtWorldPoint,
  findBestAvailableOutletSocketForBeamKit,
  finishBeamKitPlateDrag,
  getNarrowWideBeamKitRuntime,
  getNarrowWideBeamKitTelemetry,
  moveBeamKitRayBoxToWorldPoint,
  resetNarrowWideBeamKitPose,
  rotateBeamKitRayBoxToAngle,
  stepNarrowWideBeamKitWorld,
  syncNarrowWideBeamKitFromInstanceState,
} from '../src/phong-lab-3d/chum-sang-hep-rong/bo-chum-sang-3d';
import {
  INITIAL_RAY_BOX_POS,
  PAPER_BOTTOM_Y,
  getBeamObservationNote,
  resolveSlitMode,
} from '../src/phong-lab-3d/chum-sang-hep-rong/du-lieu';
import {
  FLOOR_OUTLET_ID,
  FLOOR_OUTLET_SCENE_INSTANCE,
  type PowerOutletRuntimeData,
  type PowerOutletWorldEntry,
} from '../src/phong-lab-3d/dong-ho-bam-gio-so-3d';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import permanentlyDeletedAssets from '../src/du-lieu/permanentlyDeletedAssets.json';

function createMockFloorOutlet(): {
  socketBlock: THREE.Group;
  outletEntry: PowerOutletWorldEntry;
  highlighted: Array<{ index: number | null; mode: 'ready' | 'snap' }>;
} {
  const socketBlock = new THREE.Group();
  socketBlock.position.set(0.3, 0, 0.28);

  const socketAnchors: THREE.Object3D[] = [];
  for (const sx of [-0.036, 0.036]) {
    const a = new THREE.Object3D();
    a.position.set(sx, 0.034, 0.016);
    socketBlock.add(a);
    socketAnchors.push(a);
  }
  socketBlock.updateMatrixWorld(true);

  const highlighted: Array<{ index: number | null; mode: 'ready' | 'snap' }> = [];
  const outletRt: PowerOutletRuntimeData = {
    assemblyRoot: socketBlock,
    outlet: {
      root: socketBlock,
      stripGroup: socketBlock,
      stripAnchor: socketBlock,
      socketAnchors,
      interactables: [],
      cordMesh: new THREE.Mesh(),
      cordCoilPoints: [],
      setMasterPower: () => {},
      setSocketHighlight: (socketIndex, mode = 'ready') => {
        highlighted.push({ index: socketIndex, mode });
      },
      getSocketWorldTransform: (socketIndex, outPos, outQuat) => {
        const idx = THREE.MathUtils.clamp(socketIndex, 0, socketAnchors.length - 1);
        socketAnchors[idx].getWorldPosition(outPos);
        socketAnchors[idx].getWorldQuaternion(outQuat);
      },
      dispose: () => {},
    },
    masterPowerOn: true,
    lastAppliedMasterPower: true,
    highlightSocketIndex: null,
    highlightMode: 'ready',
    cordHash: '',
    cordConnected: false,
  };
  socketBlock.userData.powerOutletRuntime = outletRt;

  return {
    socketBlock,
    outletEntry: {
      instanceId: FLOOR_OUTLET_ID,
      group: socketBlock,
      instance: FLOOR_OUTLET_SCENE_INSTANCE,
    },
    highlighted,
  };
}

// 1. Kiểm tra danh mục & xóa các thiết bị đã bỏ khỏi kho
const nwbAsset = MOCK_EQUIPMENT_ASSETS.find(
  (a) => a.assetId === 'OL3D-EQP-NWB-0001',
);
assert.ok(nwbAsset, 'Phải có OL3D-EQP-NWB-0001 trong MOCK_EQUIPMENT_ASSETS');
assert.equal(nwbAsset.geometry.proceduralArchetype, 'narrow-wide-beam-kit');

const expectedDeletedFromWarehouse = [
  'OL3D-EQP-HWB-0001',
  'OL3D-EQP-CHM-NA',
  'OL3D-EQP-KNF-0001',
  'OL3D-EQP-SEP-0001',
  'OL3D-EQP-DNA-0001',
  'OL3D-EQP-TON-0001',
];
const visibleCatalog = equipmentRepository.list();
assert.ok(
  visibleCatalog.some((a) => a.assetId === 'OL3D-EQP-NWB-0001'),
  'OL3D-EQP-NWB-0001 phải hiển thị trong kho thiết bị',
);
for (const deletedId of expectedDeletedFromWarehouse) {
  assert.equal(
    Array.isArray(permanentlyDeletedAssets) &&
      permanentlyDeletedAssets.includes(deletedId),
    true,
    `${deletedId} phải nằm trong permanentlyDeletedAssets.json`,
  );
  assert.equal(
    visibleCatalog.some((a) => a.assetId === deletedId),
    false,
    `${deletedId} phải bị xóa khỏi danh sách kho (equipmentRepository.list)`,
  );
}

// 2. Dựng mô hình 3D hoàn chỉnh: có phích cắm 2 chấu AC thật, không thêm ổ điện trắng
const kit = buildNarrowWideBeamKitModel(true);
kit.position.set(0, 0.82, 0);
kit.updateMatrixWorld(true);
const rt = getNarrowWideBeamKitRuntime(kit);
assert.ok(rt, 'Phải lấy được NarrowWideBeamKitRuntime từ mô hình');

const requiredNames = [
  'ObservationPaperA3',
  'RayBoxRoot',
  'RayBoxAcPlug',
  'RayBoxAcPlugHit',
  'SlitStorageTray',
  'SlitPlate_single',
  'SlitPlate_parallel',
  'SlitPlate_fan',
  'LightBeamSystem',
];
for (const name of requiredNames) {
  assert.ok(kit.getObjectByName(name), `Thiếu thành phần ${name} trong mô hình 3D`);
}

let foundWhiteOutlet = false;
kit.traverse((child) => {
  const n = child.name.toLowerCase();
  if (n.includes('powerstrip') || n.includes('odien') || n.includes('whitesocket')) {
    foundWhiteOutlet = true;
  }
});
assert.equal(
  foundWhiteOutlet,
  false,
  'Không được thêm ổ điện trắng vào bộ thí nghiệm',
);

// 3. Kiểm tra tiếp đất sạch sẽ trên mặt bàn / tờ giấy A3
kit.position.set(0, 0, 0);
kit.updateMatrixWorld(true);
const kitBox = new THREE.Box3().setFromObject(kit);
assert.ok(
  kitBox.min.y >= PAPER_BOTTOM_Y - 0.0001,
  `Đáy bộ thiết bị phải nằm trên mặt phẳng >= ${PAPER_BOTTOM_Y}, thực tế = ${kitBox.min.y}`,
);
const rayBoxBounds = new THREE.Box3().setFromObject(rt.rayBox.root);
const trayBounds = new THREE.Box3().setFromObject(rt.slitTray.root);
assert.ok(
  rayBoxBounds.min.y > PAPER_BOTTOM_Y,
  'Đáy hộp đèn phải đặt nổi trên mặt giấy/bàn (không Z-fighting)',
);
assert.ok(
  trayBounds.min.y > PAPER_BOTTOM_Y,
  'Đáy khay đựng khe phải đặt nổi trên mặt bàn',
);

// Đặt lại bộ đèn lên mặt bàn thí nghiệm (y = 0.82 m) để kiểm thử cấp điện với ổ âm sàn
kit.position.set(0, 0.82, 0);
kit.updateMatrixWorld(true);

// 4. Kiểm tra thực tế: công tắc BẬT nhưng CHƯA cắm điện -> đèn không phát sáng
const mockFloor = createMockFloorOutlet();
const mockInst: SceneInstance = {
  instanceId: 'nwb-test-1',
  assetId: 'OL3D-EQP-NWB-0001',
  assetVersion: '1.0.0',
  parentZone: 'bench-main',
  labelVisible: true,
  transform: {
    positionM: [0, 0, 0],
    rotationRad: [0, 0, 0],
    displayScale: [1, 1, 1],
  },
  locked: false,
  visible: true,
  instanceState: {
    beamKitAcPlugged: false,
    beamKitConnectedOutletId: null,
    beamKitSocketIndex: 0,
    beamKitLampOn: true,
    beamKitInstalledPlate: 'single',
    beamKitFanVariant: 'divergent',
    beamKitDarkMode: false,
    beamKitShowRayDiagram: true,
    beamKitBoxAngleDeg: 0,
    beamKitBoxPosX: INITIAL_RAY_BOX_POS.x,
    beamKitBoxPosZ: INITIAL_RAY_BOX_POS.z,
  },
};

syncNarrowWideBeamKitFromInstanceState(kit, mockInst.instanceState);
for (let i = 0; i < 8; i++) {
  stepNarrowWideBeamKitWorld(
    [{ instance: mockInst, object: kit }],
    0.05,
    [mockFloor.outletEntry],
  );
}
assert.equal(rt.powerLevel, 0, 'Chưa cắm phích điện 220V thì công tắc bật cũng không làm bóng sáng');
assert.equal(rt.beamSystem.getPaperVertCount(), 0, 'Chưa có điện 220V thì không có chùm sáng');
assert.equal(rt.beamSystem.getArrowVertCount(), 0, 'Chưa có điện 220V thì không vẽ mũi tên tia sáng');

// 5. Cắm phích vào ổ điện âm sàn đang mở -> có điện 220V & bật đèn mới phát sáng
const socketMatch = findBestAvailableOutletSocketForBeamKit(
  kit,
  [mockFloor.outletEntry],
  new Map(),
  mockInst.instanceId,
);
assert.ok(socketMatch, 'Phải tìm được lỗ cắm 2 chấu trên ổ điện âm sàn trong tầm dây nguồn');
assert.equal(socketMatch.outletId, FLOOR_OUTLET_ID);

mockInst.instanceState.beamKitAcPlugged = true;
mockInst.instanceState.beamKitConnectedOutletId = socketMatch.outletId;
mockInst.instanceState.beamKitSocketIndex = socketMatch.socketIndex;

const stepPowered = () => {
  for (let i = 0; i < 16; i++) {
    stepNarrowWideBeamKitWorld(
      [{ instance: mockInst, object: kit }],
      0.05,
      [mockFloor.outletEntry],
    );
  }
};
stepPowered();
const poweredTel = getNarrowWideBeamKitTelemetry(mockInst.instanceId);
assert.equal(poweredTel?.powered, true, 'Sau khi cắm điện và bật công tắc, trạng thái powered phải là true');
assert.ok(rt.powerLevel > 0.95, 'Có điện và bật công tắc thì bóng đèn sáng tối đa');
assert.ok(rt.beamSystem.getPaperVertCount() > 0, 'Khe hẹp đơn có điện phải tạo vùng sáng trên giấy');
assert.ok(rt.beamSystem.getArrowVertCount() > 0, 'Bật H15.4 khi có điện phải tạo mũi tên tia sáng đỏ');

// Chế độ 3 khe song song
mockInst.instanceState.beamKitInstalledPlate = 'parallel';
stepPowered();
assert.ok(rt.beamSystem.getPaperVertCount() > 0, '3 khe song song phải tạo 3 vệt sáng');
assert.ok(rt.beamSystem.getArrowVertCount() > 0, '3 khe song song phải có 3 tia mũi tên đỏ');

// Chế độ Phân kì (H15.2c)
mockInst.instanceState.beamKitInstalledPlate = 'fan';
mockInst.instanceState.beamKitFanVariant = 'divergent';
stepPowered();
assert.ok(rt.beamSystem.getArrowVertCount() > 0, 'Chế độ phân kì phải có tia sáng đỏ');

// Chế độ Hội tụ
mockInst.instanceState.beamKitFanVariant = 'convergent';
stepPowered();
assert.equal(rt.beamSystem.focusSpot.visible, true, 'Chế độ hội tụ phải hiện điểm sáng hội tụ trên giấy');

// Tắt công tắc trong khi vẫn cắm điện
mockInst.instanceState.beamKitLampOn = false;
stepPowered();
assert.equal(rt.powerLevel, 0, 'Tắt công tắc phải tắt bóng đèn');
assert.equal(rt.beamSystem.getPaperVertCount(), 0, 'Khi tắt công tắc, vùng sáng phải tắt hẳn (0 đỉnh)');

// Bật lại công tắc rồi đóng nắp ổ điện âm sàn (ngắt điện từ ổ) -> tự rút phích & tắt đèn
mockInst.instanceState.beamKitLampOn = true;
stepPowered();
assert.ok(rt.beamSystem.getPaperVertCount() > 0, 'Bật lại công tắc khi còn điện phải sáng lại');

let unplugReason: string | null = null;
for (let i = 0; i < 16; i++) {
  stepNarrowWideBeamKitWorld(
    [{ instance: mockInst, object: kit }],
    0.05,
    [],
    (_id, reason) => {
      unplugReason = reason;
    },
    undefined,
  );
}
assert.equal(unplugReason, 'floor-lid-closed', 'Đóng ổ điện âm sàn phải tự rút phích với lý do floor-lid-closed');
assert.equal(rt.acPlugged, false, 'Mất ổ điện phải rút phích về false');
assert.equal(rt.beamSystem.getPaperVertCount(), 0, 'Mất điện phải tắt chùm sáng');

// 6. Kiểm tra thao tác kéo hộp đèn (tự né khay khe), xoay vòng xanh, bấm & kéo thả tấm chắn khe
mockInst.instanceState.beamKitInstalledPlate = 'single';
syncNarrowWideBeamKitFromInstanceState(kit, mockInst.instanceState);

const boxHitPt = new THREE.Vector3(INITIAL_RAY_BOX_POS.x, 0.82, INITIAL_RAY_BOX_POS.z);
const boxOffset = computeBeamKitBoxMoveOffset(kit, boxHitPt);
const movedIntoTray = moveBeamKitRayBoxToWorldPoint(
  kit,
  new THREE.Vector3(-0.31, 0.82, 0.22),
  boxOffset.offsetX,
  boxOffset.offsetZ,
);
assert.ok(movedIntoTray, 'Kéo hộp đèn phải trả về tọa độ mới hợp lệ');
const tb = rt.slitTray.trayBoundsXZ;
assert.ok(
  !(
    movedIntoTray.x - 0.075 < tb.maxX &&
    movedIntoTray.x + 0.075 > tb.minX &&
    movedIntoTray.z + 0.042 > tb.minZ &&
    movedIntoTray.z - 0.042 < tb.maxZ
  ),
  'Hộp đèn khi kéo phải tự tránh đè lên khay đựng khe',
);

const degAfterRot = rotateBeamKitRayBoxToAngle(kit, THREE.MathUtils.degToRad(25));
assert.equal(degAfterRot, 25, 'Xoay vòng xanh phải cập nhật đúng góc hộp đèn');

resetNarrowWideBeamKitPose(kit);
assert.ok(
  Math.abs(rt.rayBox.root.position.x - INITIAL_RAY_BOX_POS.x) < 0.001 &&
    Math.abs(rt.rayBox.root.rotation.y) < 0.001,
  'Đặt lại vị trí phải đưa hộp đèn về vị trí và góc 0° ban đầu',
);

const pOffset = computeBeamKitPlateMoveOffset(
  kit,
  'parallel',
  rt.slitPlates.parallel.root.position.clone().setY(0.82),
);
dragBeamKitPlateAtWorldPoint(
  kit,
  'parallel',
  rt.slitPlates.parallel.root.position.clone().setY(0.82),
  pOffset.offsetX,
  pOffset.offsetZ,
  false,
);
const quickInstall = finishBeamKitPlateDrag(kit, 'parallel', false);
assert.equal(quickInstall.nextInstalledPlate, 'parallel', 'Bấm nhanh tấm chắn phải lắp khít vào hộp đèn');
assert.equal(quickInstall.snappedToBox, true);

const quickRemove = finishBeamKitPlateDrag(kit, 'parallel', false);
assert.equal(quickRemove.nextInstalledPlate, null, 'Bấm nhanh tấm đang gắn phải tháo về khay');

// 7. Kiểm tra hàm phụ trợ thuyết minh & dọn tài nguyên
assert.equal(resolveSlitMode('fan', 'convergent'), 'convergent');
assert.ok(getBeamObservationNote(true, 'single', false, false).includes('220V'));
assert.ok(getBeamObservationNote(true, 'single', false, true).includes('tia sáng'));
disposeNarrowWideBeamKit(kit);

console.log('✓ Tất cả kiểm thử Bộ đèn tạo chùm sáng hẹp - rộng (cấp điện thực tế & xóa 5 dụng cụ trong kho) đều PASS!');
