/**
 * Kiểm thử đơn vị cho Hệ thống Tương tác Từ 4 Cực & Đường Sức Từ 3D Thời Gian Thực
 * (`bar-magnet-3d` — tuong-tac-nam-cham-3d.ts).
 * Chạy bằng: npx tsx kiem-thu/tuong-tac-nam-cham.test.ts
 */

import * as THREE from 'three';
import {
  BAR_MAGNET_LENGTH_M,
  BarMagnetBodyState,
  buildFieldLineMagnetPoses,
  computeFourPolePairInteraction,
  computeMagnetObbOverlap,
  evaluateSuperposedBarMagnetField3D,
  stepBarMagnetInteractionPhysics,
  traceMagneticStreamlineRK2,
} from '../src/phong-lab-3d/tuong-tac-nam-cham-3d';

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const BOUNDS = { minX: -2.5, maxX: 2.5, minZ: -1.2, maxZ: 1.2 };
const BENCH_Y = 0.82;

function makeBody(
  id: string,
  x: number,
  z: number,
  rotY: number,
  polaritySign: 1 | -1 = 1,
  isDragged = false,
): BarMagnetBodyState {
  return {
    instanceId: id,
    x,
    y: BENCH_Y,
    z,
    rotY,
    northDirX: Math.cos(rotY) * polaritySign,
    northDirZ: -Math.sin(rotY) * polaritySign,
    polaritySign,
    strength: 1.0,
    vx: 0,
    vz: 0,
    omega: 0,
    isDragged,
    physicsActive: false,
    needsPersist: false,
  };
}

console.log('=== Kiểm thử Tương tác Từ 4 Cực & Đường Sức Từ 3D ===');

// 1. Cùng cực đối đầu (N – N): Thanh A đang bị kéo dí sát thanh B → B bị đẩy trượt lùi ra xa & bật VFX `← Đẩy →`
const magADrag = makeBody('A', -0.10, 0, 0, 1, true); // N ở +X (-0.032)
const magBFree = makeBody('B', 0.10, 0, Math.PI, 1, false); // N ở -X (+0.032) → N đối đầu N, khe 6.4 cm
const initForceNN = computeFourPolePairInteraction(magADrag, magBFree);
check(
  'Cùng cực N–N đối đầu: lực đẩy tức thì theo đúng chiều đẩy nhau',
  initForceNN.closestIsRepulsive && initForceNN.fxA < -0.5,
  `fxA=${initForceNN.fxA.toFixed(3)}, closestDist=${initForceNN.closestPoleDistM.toFixed(3)}`,
);

let sawRepulsionVfx = false;
for (let f = 0; f < 90; f++) {
  const sum = stepBarMagnetInteractionPhysics([magADrag, magBFree], 1 / 60, BOUNDS);
  if (sum.repulsionEvents.length > 0) sawRepulsionVfx = true;
}
check(
  'Kéo cực N thanh A dí gần cực N thanh B → thanh B bị đẩy trượt lùi rõ rệt (> 6 cm)',
  magBFree.x - 0.10 > 0.06 && computeMagnetObbOverlap(magADrag, magBFree) === null,
  `deltaX=${(magBFree.x - 0.10).toFixed(3)} m`,
);
check(
  'Phát sinh hiệu ứng lực đẩy `← Đẩy →` tại khe giữa hai cực cùng tên',
  sawRepulsionVfx,
);

// 2. Thả chuột khi dí sát 2 cực S–S → cả 2 tự bật đẩy tách xa nhau, không bao giờ dính sát hay xuyên
const magS1 = makeBody('S1', -0.085, 0, Math.PI, 1, false); // S ở +X (-0.017)
const magS2 = makeBody('S2', 0.085, 0, 0, 1, false); // S ở -X (+0.017) → S đối S sát 3.4 cm
const initDistSS = magS2.x - magS1.x;
for (let f = 0; f < 100; f++) {
  stepBarMagnetInteractionPhysics([magS1, magS2], 1 / 60, BOUNDS);
}
const finalDistSS = magS2.x - magS1.x;
check(
  'Thả 2 cực S–S sát nhau → cả hai bật đẩy tách xa nhau, không dính hay xuyên',
  finalDistSS - initDistSS > 0.10 &&
    magS1.x < -0.13 &&
    magS2.x > 0.13 &&
    computeMagnetObbOverlap(magS1, magS2) === null,
  `initDist=${initDistSS.toFixed(3)} → finalDist=${finalDistSS.toFixed(3)} m`,
);

// 3. Đẩy lệch tâm cùng cực N–N → thanh tự do xoay lệch né đi theo mô-men từ τ_y
const magOffA = makeBody('OA', -0.105, 0, 0, 1, true);
const magOffB = makeBody('OB', 0.105, 0.025, Math.PI, 1, false);
for (let f = 0; f < 60; f++) {
  stepBarMagnetInteractionPhysics([magOffA, magOffB], 1 / 60, BOUNDS);
}
check(
  'Đẩy lệch tâm cùng cực N–N: thanh tự do vừa trượt lùi vừa xoay né khỏi trục đẩy',
  magOffB.x > 0.14 && Math.abs(magOffB.rotY - Math.PI) > 0.06,
  `x=${magOffB.x.toFixed(3)}, dRotY=${Math.abs(magOffB.rotY - Math.PI).toFixed(3)} rad`,
);

// 4. Khác cực (N – S): tự hút trượt lại gần và dính khít đầu cực không đâm xuyên
const magAttrA = makeBody('NA', -0.125, 0, 0, 1, false); // N ở +X
const magAttrB = makeBody('SB', 0.125, 0, 0, 1, false); // S ở -X → N đối S cách nhau ~9 cm
for (let f = 0; f < 140; f++) {
  stepBarMagnetInteractionPhysics([magAttrA, magAttrB], 1 / 60, BOUNDS);
}
const finalDistNS = magAttrB.x - magAttrA.x;
check(
  'Khác cực N–S: hai thanh tự trượt hút dính khít đầu cực, không xuyên lồng vào nhau',
  Math.abs(finalDistNS - BAR_MAGNET_LENGTH_M) < 0.004 &&
    computeMagnetObbOverlap(magAttrA, magAttrB) === null,
  `finalDist=${finalDistNS.toFixed(4)} m (barLen=${BAR_MAGNET_LENGTH_M.toFixed(4)} m)`,
);

// 5. Đường sức từ 3D thời gian thực:
// 5a. Khác cực (N – S): đường sức từ cực N thanh 0 nối thẳng sang cực S thanh 1
const nsPoses = buildFieldLineMagnetPoses([
  {
    instanceId: 'm0',
    worldPos: new THREE.Vector3(-0.12, BENCH_Y, 0),
    worldNorthDir: new THREE.Vector3(1, 0, 0),
    polarity: 'S-N',
    strength: 1.0,
  },
  {
    instanceId: 'm1',
    worldPos: new THREE.Vector3(0.12, BENCH_Y, 0),
    worldNorthDir: new THREE.Vector3(1, 0, 0),
    polarity: 'S-N',
    strength: 1.0,
  },
]);
const bridgeTrace = traceMagneticStreamlineRK2(
  nsPoses[0].pNx + 0.014,
  nsPoses[0].pNy + 0.001,
  nsPoses[0].pNz,
  1,
  nsPoses,
  BENCH_Y + 0.005,
);
check(
  'Đường sức từ 3D khác cực (N–S): nối liền trực tiếp từ cực N thanh 1 sang cực S thanh 2',
  bridgeTrace.terminatedAtMagnetIdx === 1 && bridgeTrace.pointCount >= 4,
  `terminatedAt=${bridgeTrace.terminatedAtMagnetIdx}, pts=${bridgeTrace.pointCount}`,
);

// 5b. Cùng cực (N – N): tại trung điểm có vùng trống trung hòa (B ≈ 0) và đường sức uốn cong dạt né sang hai bên
const nnPoses = buildFieldLineMagnetPoses([
  {
    instanceId: 'm0',
    worldPos: new THREE.Vector3(-0.13, BENCH_Y, 0),
    worldNorthDir: new THREE.Vector3(1, 0, 0),
    polarity: 'S-N',
    strength: 1.0,
  },
  {
    instanceId: 'm1',
    worldPos: new THREE.Vector3(0.13, BENCH_Y, 0),
    worldNorthDir: new THREE.Vector3(-1, 0, 0),
    polarity: 'N-S',
    strength: 1.0,
  },
]);
const midB = { bx: 0, by: 0, bz: 0 };
const midMag = evaluateSuperposedBarMagnetField3D(
  0,
  nnPoses[0].pNy,
  0,
  nnPoses,
  midB,
);
check(
  'Đường sức từ 3D cùng cực (N–N): từ trường triệt tiêu tại trung điểm tạo vùng trống trung hòa',
  midMag < 1e-4,
  `midB=${midMag.toFixed(6)}`,
);

const deflectTrace = traceMagneticStreamlineRK2(
  nnPoses[0].pNx + 0.014,
  nnPoses[0].pNy + 0.001,
  nnPoses[0].pNz + 0.007,
  1,
  nnPoses,
  BENCH_Y + 0.005,
);
let maxSideZ = 0;
let minTraceY = Infinity;
let crossedMidPlane = false;
for (let k = 0; k < deflectTrace.pointCount; k++) {
  const px = deflectTrace.points[k * 3];
  const py = deflectTrace.points[k * 3 + 1];
  const pz = deflectTrace.points[k * 3 + 2];
  if (Math.abs(pz) > maxSideZ) maxSideZ = Math.abs(pz);
  if (py < minTraceY) minTraceY = py;
  if (px > 0.005) crossedMidPlane = true;
}
check(
  'Đường sức từ 3D cùng cực (N–N): đường sức uốn cong dạt né ra hai bên, không xuyên sang thanh đối diện',
  !crossedMidPlane && maxSideZ > 0.045,
  `crossedMid=${crossedMidPlane}, maxSideZ=${maxSideZ.toFixed(3)} m`,
);
check(
  'Đường sức từ 3D luôn nằm trên mặt bàn (không xuyên xuống dưới mặt bàn)',
  minTraceY >= BENCH_Y + 0.0049,
  `minY=${minTraceY.toFixed(4)} m`,
);

console.log(`\nKết quả: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  process.exit(1);
}
