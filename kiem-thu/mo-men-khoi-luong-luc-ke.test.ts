/**
 * Test Hộp quả nặng có móc treo (OL3D-EQP-HWB-0001) tích hợp từ momenluc.git:
 * 1. Picking hit-proxy cho cả 6 quả nặng W1..W6 trong hộp và khi treo trên lực kế.
 * 2. Chuẩn hóa trạng thái & nguyên lý vật lý: treo trên giá đỡ mômen lực và treo trên lực kế loại trừ lẫn nhau.
 * 3. Đánh giá tải trọng / chống quá tải (P = m·g) cho lực kế 1 N, 2,5 N và 5 N.
 * 4. Xếp chồng nối tiếp và bám theo vị trí móc lực kế theo thời gian thực khi bước thế giới 3D.
 *
 * Chạy bằng: npx tsx kiem-thu/mo-men-khoi-luong-luc-ke.test.ts
 */
import * as THREE from 'three';

function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 40 });
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy,
    toDataURL: () => '',
  });
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

import { isPreciselyPickableHit } from '../src/phong-lab-3d/chon-thiet-bi';
import {
  buildMomentTorqueStandModel,
  buildMomentWeightBoxModel,
  findClosestMomentHoleToRay,
  getMomentStandRuntime,
  getMomentTorqueTelemetry,
  getMomentWeightBoxRuntime,
  MomentDragOverlayState,
  MomentDynamometerTarget,
  MomentElectronicBalanceTarget,
  MomentRobervalBalanceTarget,
  stepMomentTorqueWorld,
} from '../src/phong-lab-3d/mo-men-luc/quan-ly';
import {
  computeSystemPhysics,
  normalizeMomentWeights,
} from '../src/phong-lab-3d/mo-men-luc/vat-ly';
import {
  ASSUMED_DEFAULTS,
  createInitialMomentWeights,
  MOMENLUC_WORLD_SCALE,
  MOMENT_WEIGHT_FLAT_REST_OFFSET_M,
  WEIGHT_BOX_LAYOUT,
} from '../src/phong-lab-3d/mo-men-luc/dac-ta';
import {
  computeMomentWeightDynamometerTargetPos,
  computeStandaloneHookStackSpanM,
  evaluateDynamometerHookLoad,
  getDynamometerMaxForceNByArchetype,
  MOMENT_WEIGHT_DYN_HOOK_GAP_M,
  MOMENT_WEIGHT_DYN_STACK_PITCH_M,
  weightForceN,
} from '../src/phong-lab-3d/luc-ke/moc';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, ok: boolean): void {
  if (ok) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  ✗ ${name}`);
  }
}

function makeBaseInstance(
  instanceId: string,
  assetId: string,
  extraState: Partial<SceneInstance['instanceState']> = {},
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    customLabel: instanceId,
    parentZone: 'bench-main',
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: {
      ...extraState,
    },
  };
}

console.log('A. Hit-proxy quả nặng có móc & raycast picking');
{
  const scene = new THREE.Scene();
  const boxObj = buildMomentWeightBoxModel(false);
  scene.add(boxObj);
  scene.updateMatrixWorld(true);

  const boxRt = getMomentWeightBoxRuntime(boxObj);
  check('A1. Runtime hộp quả nặng có đủ 6 quả W1..W6', boxRt?.weightMeshes.size === 6);

  let allHitProxiesValid = true;
  if (!boxRt) {
    allHitProxiesValid = false;
  } else {
    boxRt.weightMeshes.forEach((wGroup) => {
      let foundProxy = false;
      let proxyNonPickable = false;
      wGroup.traverse((child) => {
        if (child instanceof THREE.Mesh && child.userData?.momentWeightHitProxy === true) {
          foundProxy = true;
          if (child.userData?.nonPickable === true) {
            proxyNonPickable = true;
          }
        }
      });
      if (!foundProxy || proxyNonPickable) {
        allHitProxiesValid = false;
      }
    });
  }
  check(
    'A2. Mỗi quả nặng có hit-proxy momentWeightHitProxy=true và không bị nonPickable',
    allHitProxiesValid,
  );

  // Raycast thẳng vào các ngăn trong hộp khi mở nắp
  const cam = new THREE.PerspectiveCamera(45, 1, 0.01, 20);
  cam.position.set(0.08, 0.34, 0.34);
  cam.lookAt(0, 0.04, 0);
  cam.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();

  let pickedAllSlots = true;
  for (let i = 0; i < 6; i++) {
    const slot = WEIGHT_BOX_LAYOUT.slotCoords[i];
    const worldPt = new THREE.Vector3(
      slot.x * MOMENLUC_WORLD_SCALE,
      WEIGHT_BOX_LAYOUT.weightRestPivotY * MOMENLUC_WORLD_SCALE * 0.65,
      slot.z * MOMENLUC_WORLD_SCALE,
    );
    const ndc = worldPt.clone().project(cam);
    raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), cam);
    const hits = raycaster.intersectObjects([boxObj], true).filter(isPreciselyPickableHit);
    const hitWeightId = hits[0]?.object?.userData?.momentWeightId;
    if (hitWeightId !== `W${i + 1}`) {
      pickedAllSlots = false;
    }
  }
  check('A3. Raycast + isPreciselyPickableHit chọn đúng từng quả W1..W6 trong hộp', pickedAllSlots);
}

console.log('B. Chuẩn hóa trạng thái & tách bạch mômen lực vs lực kế');
{
  const initial = createInitialMomentWeights();
  initial[0].isAttached = true;
  initial[0].holeId = 'A';
  initial[0].attachedStandInstanceId = 'stand-1';
  initial[0].attachedDynamometerInstanceId = 'dyn-1'; // xung đột cố ý

  initial[1].isAttached = false;
  initial[1].holeId = null;
  initial[1].attachedDynamometerInstanceId = 'dyn-1';

  initial[2].isAttached = false;
  initial[2].holeId = null;
  initial[2].attachedDynamometerInstanceId = 'dyn-1';

  const normalized = normalizeMomentWeights(initial);
  check(
    'B1. Quả gắn lỗ thanh giá đỡ thì tự xóa attachedDynamometerInstanceId',
    normalized[0].isAttached === true && normalized[0].attachedDynamometerInstanceId === null,
  );
  check(
    'B2. Hai quả treo cùng một lực kế giữ isAttached=false và xếp chỉ số dynStackIndex 0, 1',
    normalized[1].isAttached === false &&
      normalized[1].dynStackIndex === 0 &&
      normalized[2].isAttached === false &&
      normalized[2].dynStackIndex === 1,
  );

  const physics = computeSystemPhysics(normalized, ASSUMED_DEFAULTS.gravityMps2, 0);
  check(
    'B3. computeSystemPhysics chỉ tính mômen cho quả trên giá đỡ (không tính quả đang treo lực kế)',
    physics.calculations.length === 1 && physics.calculations[0].weightId === 'W1',
  );
}

console.log('C. Kiểm tra tải trọng & chống quá tải trên lực kế 1 N / 2,5 N / 5 N');
{
  const max1N = getDynamometerMaxForceNByArchetype('spring-dynamometer-stb-1n');
  const max25N = getDynamometerMaxForceNByArchetype('spring-dynamometer-stb-2-5n');
  const max5N = getDynamometerMaxForceNByArchetype('spring-dynamometer-stb-5n');
  check('C1. Đúng GHĐ 1 N / 2,5 N / 5 N cho 3 lực kế STB', max1N === 1 && max25N === 2.5 && max5N === 5);

  // 1 quả nặng móc 100 g -> 0.981 N <= 1 N
  const oneOn1N = evaluateDynamometerHookLoad({
    maxForceN: max1N!,
    existingMassesG: [],
    candidateMassG: 100,
  });
  check(
    'C2. Lực kế 1 N móc được 1 quả 100 g (0.981 N ≤ 1 N)',
    oneOn1N.allowed && Math.abs(oneOn1N.totalForceN - weightForceN(100)) < 1e-6,
  );

  // 2 quả nặng móc (200 g) -> 1.962 N > 1 N (bị chặn), nhưng <= 2.5 N (cho phép)
  const twoOn1N = evaluateDynamometerHookLoad({
    maxForceN: max1N!,
    existingMassesG: [100],
    candidateMassG: 100,
  });
  const twoOn25N = evaluateDynamometerHookLoad({
    maxForceN: max25N!,
    existingMassesG: [100],
    candidateMassG: 100,
  });
  check(
    'C3. Lực kế 1 N chặn quả 100 g thứ 2 (vượt GHĐ), lực kế 2,5 N cho phép',
    !twoOn1N.allowed && twoOn1N.message.includes('vượt quá giới hạn đo') && twoOn25N.allowed,
  );

  // Phối hợp quả độc lập 50 g + 2 quả hộp 100 g = 250 g (2.4525 N <= 2.5 N)
  const mixedOn25N = evaluateDynamometerHookLoad({
    maxForceN: max25N!,
    existingMassesG: [50, 100],
    candidateMassG: 100,
  });
  check(
    'C4. Móc kết hợp quả cân độc lập 50 g + 2 quả nặng móc 100 g hợp lệ trên lực kế 2,5 N',
    mixedOn25N.allowed && mixedOn25N.totalMassG === 250,
  );
}

console.log('D. Vị trí 3D, đóng/mở nắp và bám móc lực kế theo thời gian thực');
{
  const scene = new THREE.Scene();
  const standObj = buildMomentTorqueStandModel(false);
  const boxObj = buildMomentWeightBoxModel(false);
  scene.add(standObj);
  scene.add(boxObj);

  const standInst = makeBaseInstance('stand-1', 'moment-torque-stand', {
    momentPhysicsMode: 'learning_static',
    momentObserving: true,
    momentGravityMps2: 9.8,
  });

  const weights = createInitialMomentWeights();
  weights[0].isAttached = true;
  weights[0].holeId = 'A';
  weights[0].attachedStandInstanceId = 'stand-1';
  weights[1].attachedDynamometerInstanceId = 'dyn-1';
  weights[2].attachedDynamometerInstanceId = 'dyn-1';

  const boxInst = makeBaseInstance('box-1', 'moment-hooked-weight-box', {
    momentBoxOpen: false,
    momentWeights: weights,
  });

  const hookPos = new THREE.Vector3(0.25, 0.3, 0.05);
  const standaloneSpan = computeStandaloneHookStackSpanM([0.04]);
  const dynTargets = new Map<string, MomentDynamometerTarget>([
    [
      'dyn-1',
      {
        instanceId: 'dyn-1',
        archetype: 'spring-dynamometer-stb-5n',
        hookWorldPos: hookPos.clone(),
        yawRad: 0.25,
        standaloneBottomOffsetM: standaloneSpan,
      },
    ],
  ]);

  const idleDrag: MomentDragOverlayState = {
    active: false,
    boxInstanceId: null,
    weightId: null,
    candidateStandId: null,
    candidateHoleId: null,
    candidateDynamometerId: null,
  };

  for (let i = 0; i < 60; i++) {
    stepMomentTorqueWorld(
      scene,
      [{ instance: standInst, object: standObj }],
      [{ instance: boxInst, object: boxObj }],
      idleDrag,
      1 / 60,
      dynTargets,
    );
  }

  const standRt = getMomentStandRuntime(standObj)!;
  const boxRt = getMomentWeightBoxRuntime(boxObj)!;
  const w1 = boxRt.weightMeshes.get('W1')!;
  const w2 = boxRt.weightMeshes.get('W2')!;
  const w3 = boxRt.weightMeshes.get('W3')!;

  check(
    'D1. Nắp hộp đóng mượt về góc 0 khi momentBoxOpen=false',
    Math.abs(boxRt.lidPivot.rotation.x) < 0.02 && Math.abs(boxRt.latchPivot.rotation.x) < 0.02,
  );
  check(
    'D2. Quả W1 gắn lên giá đỡ mômen lực và nằm dưới modelScaleRoot của giá đỡ',
    w1.parent === standRt.modelScaleRoot,
  );
  check(
    'D3. Quả W2, W3 treo lực kế được gắn trực tiếp vào scene và mang userData.instanceId của hộp',
    w2.parent === scene &&
      w3.parent === scene &&
      w2.userData.instanceId === 'box-1' &&
      w3.userData.instanceId === 'box-1',
  );

  const expectedW2 = computeMomentWeightDynamometerTargetPos(
    hookPos,
    standaloneSpan,
    0,
    new THREE.Vector3(),
  );
  const expectedW3 = computeMomentWeightDynamometerTargetPos(
    hookPos,
    standaloneSpan,
    1,
    new THREE.Vector3(),
  );
  check(
    'D4. Vị trí W2, W3 khớp công thức nối tiếp ngay dưới móc lực kế (chênh nhau đúng pitch)',
    w2.position.distanceTo(expectedW2) < 1e-5 &&
      w3.position.distanceTo(expectedW3) < 1e-5 &&
      Math.abs(w2.position.y - w3.position.y - MOMENT_WEIGHT_DYN_STACK_PITCH_M) < 1e-5 &&
      Math.abs(
        hookPos.y - standaloneSpan - MOMENT_WEIGHT_DYN_HOOK_GAP_M - w2.position.y,
      ) < 1e-5,
  );

  // Mô phỏng lò xo giãn xuống 2 cm ngay trong 1 frame kế tiếp -> W2 bám tức thời không trễ
  const stretchedHook = new THREE.Vector3(0.25, 0.28, 0.05);
  dynTargets.get('dyn-1')!.hookWorldPos.copy(stretchedHook);
  stepMomentTorqueWorld(
    scene,
    [{ instance: standInst, object: standObj }],
    [{ instance: boxInst, object: boxObj }],
    idleDrag,
    1 / 60,
    dynTargets,
  );
  check(
    'D5. Khi lò xo lực kế giãn thêm 2 cm, W2 bám sát móc ngay lập tức (zero-lag)',
    Math.abs(w2.position.y - (expectedW2.y - 0.02)) < 1e-5 && Math.abs(w2.rotation.y - 0.25) < 1e-5,
  );

  const tel = getMomentTorqueTelemetry('stand-1');
  const expectedStandSummary = computeSystemPhysics(
    [weights[0]],
    9.8,
    tel?.beamAngleRad ?? 0,
  );
  check(
    'D6. Telemetry giá đỡ mômen vẫn đúng (chỉ tính W1 tại A, không cộng quả treo lực kế)',
    tel?.attachedWeights.length === 1 &&
      tel.attachedWeights[0]?.id === 'W1' &&
      Math.abs((tel?.summary.ccwTorqueNm ?? 0) - expectedStandSummary.ccwTorqueNm) < 1e-4,
  );
}

console.log('E. Lấy tự do quả nặng ra bàn, đặt lên cân điện tử, cân Roberval và ray-plane bắt lỗ');
{
  const scene = new THREE.Scene();
  const standObj = buildMomentTorqueStandModel(false);
  standObj.position.set(-0.22, 0.82, -0.18); // Khác Z với hộp quả nặng
  const boxObj = buildMomentWeightBoxModel(false);
  boxObj.position.set(0.24, 0.82, 0.14);
  scene.add(standObj);
  scene.add(boxObj);
  scene.updateMatrixWorld(true);

  const standInst = makeBaseInstance('stand-e', 'moment-torque-stand', {
    momentPhysicsMode: 'learning_static',
    momentObserving: true,
    momentGravityMps2: 9.8,
  });

  const weights = createInitialMomentWeights();
  // W1 đặt tự do trên mặt bàn
  weights[0].freeWorldPosition = [0.24, 0.82 + MOMENT_WEIGHT_FLAT_REST_OFFSET_M, 0.28];
  // W2 đặt lên đĩa cân điện tử
  weights[1].attachedBalanceInstanceId = 'bal-1';
  // W3 đặt lên đĩa trái cân Roberval
  weights[2].attachedRobervalBalanceId = 'rob-1';
  weights[2].attachedRobervalPanSide = 'left';
  // W4 xung đột cố ý: gắn lỗ giá đỡ + đặt tự do -> chuẩn hóa phải ưu tiên giá đỡ và xóa freeWorldPosition
  weights[3].isAttached = true;
  weights[3].holeId = 'B';
  weights[3].attachedStandInstanceId = 'stand-e';
  weights[3].freeWorldPosition = [0, 0.9, 0];

  const normalized = normalizeMomentWeights(weights);
  check(
    'E1. Chuẩn hóa giữ độc lập vị trí tự do (W1), cân ĐT (W2), cân Roberval (W3) và xóa xung đột trên W4',
    Array.isArray(normalized[0].freeWorldPosition) &&
      normalized[1].attachedBalanceInstanceId === 'bal-1' &&
      normalized[1].freeWorldPosition === null &&
      normalized[2].attachedRobervalBalanceId === 'rob-1' &&
      normalized[2].attachedRobervalPanSide === 'left' &&
      normalized[3].isAttached === true &&
      normalized[3].freeWorldPosition === null,
  );

  const boxInst = makeBaseInstance('box-e', 'moment-hooked-weight-box', {
    momentBoxOpen: true,
    momentWeights: normalized,
  });

  const elecTargets = new Map<string, MomentElectronicBalanceTarget>([
    [
      'bal-1',
      {
        instanceId: 'bal-1',
        panWorldPos: new THREE.Vector3(-0.4, 0.89, 0.1),
      },
    ],
  ]);

  const robTargets = new Map<string, MomentRobervalBalanceTarget>([
    [
      'rob-1',
      {
        instanceId: 'rob-1',
        leftPanWorldPos: new THREE.Vector3(0.45, 0.94, 0.05),
        rightPanWorldPos: new THREE.Vector3(0.65, 0.94, 0.05),
      },
    ],
  ]);

  const idleDrag: MomentDragOverlayState = {
    active: false,
    boxInstanceId: null,
    weightId: null,
    candidateStandId: null,
    candidateHoleId: null,
    candidateDynamometerId: null,
    candidateBalanceId: null,
    candidateRobervalBalanceId: null,
    candidateRobervalPanSide: null,
  };

  for (let i = 0; i < 45; i++) {
    stepMomentTorqueWorld(
      scene,
      [{ instance: standInst, object: standObj }],
      [{ instance: boxInst, object: boxObj }],
      idleDrag,
      1 / 60,
      undefined,
      elecTargets,
      robTargets,
    );
  }

  const boxRt = getMomentWeightBoxRuntime(boxObj)!;
  const w1 = boxRt.weightMeshes.get('W1')!;
  const w2 = boxRt.weightMeshes.get('W2')!;
  const w3 = boxRt.weightMeshes.get('W3')!;
  const w5 = boxRt.weightMeshes.get('W5')!;

  check(
    'E2. W1 nằm tự do trên mặt bàn (parent=scene, đúng tọa độ bàn, giữ instanceId của hộp để kéo tiếp)',
    w1.parent === scene &&
      w1.userData.instanceId === 'box-e' &&
      Math.abs(w1.position.x - 0.24) < 1e-3 &&
      Math.abs(w1.position.y - (0.82 + MOMENT_WEIGHT_FLAT_REST_OFFSET_M)) < 1e-3 &&
      Math.abs(w1.position.z - 0.28) < 1e-3,
  );
  check(
    'E3. W2 đậu chuẩn lên mặt đĩa cân điện tử (panWorldPos.y + MOMENT_WEIGHT_FLAT_REST_OFFSET_M)',
    w2.parent === scene &&
      Math.abs(w2.position.x - -0.4) < 1e-3 &&
      Math.abs(w2.position.y - (0.89 + MOMENT_WEIGHT_FLAT_REST_OFFSET_M)) < 1e-3,
  );
  check(
    'E4. W3 đậu chuẩn lên đĩa trái cân Roberval và W5 vẫn ở trong hộp (parent=boxModelScaleRoot)',
    w3.parent === scene &&
      Math.abs(w3.position.x - 0.45) < 1e-3 &&
      Math.abs(w3.position.y - (0.94 + MOMENT_WEIGHT_FLAT_REST_OFFSET_M)) < 1e-3 &&
      w5.parent === boxRt.modelScaleRoot,
  );

  // Kiểm tra findClosestMomentHoleToRay bắt chính xác lỗ A của giá đỡ dù đứng ở độ sâu Z khác hộp
  const standRt = getMomentStandRuntime(standObj)!;
  const holeAObj = standRt.holeTargets.get('A')!;
  const holeAWorld = new THREE.Vector3();
  holeAObj.getWorldPosition(holeAWorld);
  const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.05, 20);
  cam.position.set(0.15, 1.35, 0.95);
  cam.lookAt(holeAWorld);
  cam.updateMatrixWorld(true);
  const ray = new THREE.Ray(
    cam.position.clone(),
    holeAWorld.clone().sub(cam.position).normalize(),
  );
  const match = findClosestMomentHoleToRay(
    ray,
    [{ instance: standInst, object: standObj }],
    0.05,
  );
  check(
    'E5. findClosestMomentHoleToRay bắt đúng lỗ A trên giá đỡ ở độ sâu Z khác hộp',
    match?.standInstanceId === 'stand-e' && match?.holeId === 'A',
  );
}

console.log(`\nmomentWeightDynamometer: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  console.log('Failed checks:', failures.join(' | '));
  process.exit(1);
}
