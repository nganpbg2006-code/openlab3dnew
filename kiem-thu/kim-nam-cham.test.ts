/**
 * Kiểm thử đơn vị cho "Kim nam châm trên trục thẳng đứng (La bàn thí nghiệm)"
 * (Hình 19.1 — SGK KHTN 7).
 * Chạy bằng: npx tsx kiem-thu/kim-nam-cham.test.ts
 */

import * as THREE from 'three';
import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  COMPASS_GROUND_CLEARANCE_M,
  EARTH_FIELD_MT,
  computeCompassMagneticFieldMt,
  stepDampedCompassOscillator,
  wrapAngleRad,
} from '../src/phong-lab-3d/kim-nam-cham-3d';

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

console.log('=== Kiểm thử Kim nam châm trên trục thẳng đứng (Hình 19.1 SGK KHTN 7) ===');

// 1. Kiểm tra đăng ký catalog độc lập (chỉ 1 dụng cụ)
const compassAssets = MOCK_EQUIPMENT_ASSETS.filter(
  (a) => a.geometry.proceduralArchetype === 'compass-needle-stand',
);
check(
  'Đăng ký đúng 1 dụng cụ compass-needle-stand trong catalog',
  compassAssets.length === 1 && compassAssets[0].assetId === 'OL3D-EQP-CMP-0001',
  `count=${compassAssets.length}`,
);
check(
  'Khoảng hở chuẩn Box3 trên mặt bàn bằng đúng 0.002 m',
  Math.abs(COMPASS_GROUND_CLEARANCE_M - 0.002) < 1e-9,
);

// 2. Từ trường Trái Đất thuần túy (không có nguồn từ gần)
const earthSample = computeCompassMagneticFieldMt(
  { x: 0, y: 0.89, z: 0 },
  { barMagnets: [], extraDipoles: [], currentSegments: [] },
);
check(
  'Không có nguồn từ: kim chỉ thẳng hướng Bắc địa lí (-Z, yaw = 0)',
  Math.abs(earthSample.targetWorldYawRad) < 1e-6 &&
    Math.abs(earthSample.bz + EARTH_FIELD_MT) < 1e-6 &&
    earthSample.dominantSource === 'earth',
  `yaw=${earthSample.targetWorldYawRad.toFixed(4)}, bz=${earthSample.bz.toFixed(4)}`,
);

// 3. Tương tác với Thanh nam châm thẳng:
// Đặt thanh nam châm nằm ngang dọc trục X tại (0, 0.82, 0), cực S ở -X (-0.068), cực N ở +X (+0.068)
const barMagnet = {
  instanceId: 'mag-1',
  worldPos: new THREE.Vector3(0, 0.82, 0),
  worldNorthDir: new THREE.Vector3(1, 0, 0),
  polarity: 'S-N' as const,
  strength: 1.0,
};

// 3a. Đặt kim nam châm ngay bên trái cực S của thanh nam châm (x = -0.18, z = 0)
// Cực N (đỏ) của kim phải xoay hướng về cực S của thanh nam châm → hướng +X (Đông, azimuth ≈ 90°)
const nearSouthPole = computeCompassMagneticFieldMt(
  { x: -0.18, y: 0.89, z: 0 },
  { barMagnets: [barMagnet] },
);
check(
  'Gần cực S của nam châm: cực N (đỏ) hướng về cực S (+X, Đông)',
  nearSouthPole.bx > 0.3 &&
    nearSouthPole.dominantSource === 'magnet' &&
    Math.abs(nearSouthPole.azimuthDeg - 90) < 12,
  `bx=${nearSouthPole.bx.toFixed(3)}, azimuth=${nearSouthPole.azimuthDeg.toFixed(1)}°`,
);

// 3b. Đặt kim nam châm ngay bên phải cực N của thanh nam châm (x = +0.18, z = 0)
// Đường sức đi RA khỏi cực N theo hướng +X → đầu N (đỏ) chỉ ra xa (+X), đầu S (xanh) hướng về cực N!
const nearNorthPole = computeCompassMagneticFieldMt(
  { x: 0.18, y: 0.89, z: 0 },
  { barMagnets: [barMagnet] },
);
check(
  'Gần cực N của nam châm: cực S (xanh) hút về cực N, cực N (đỏ) hướng ra xa (+X)',
  nearNorthPole.bx > 0.3 &&
    nearNorthPole.dominantSource === 'magnet' &&
    Math.abs(nearNorthPole.azimuthDeg - 90) < 12,
  `bx=${nearNorthPole.bx.toFixed(3)}, azimuth=${nearNorthPole.azimuthDeg.toFixed(1)}°`,
);

// 3c. Đặt kim nam châm bên hông giữa thanh nam châm (x = 0, z = +0.12)
// Bên ngoài nam châm đường sức đi từ N (+X) → S (-X), nên đầu N (đỏ) của kim chỉ về -X (Tây, ≈ 270°)
const broadside = computeCompassMagneticFieldMt(
  { x: 0, y: 0.89, z: 0.12 },
  { barMagnets: [barMagnet] },
);
check(
  'Bên hông nam châm: đầu đỏ N hướng về cực S (-X, Tây)',
  broadside.bx < -0.25 &&
    Math.abs(broadside.azimuthDeg - 270) < 15,
  `bx=${broadside.bx.toFixed(3)}, azimuth=${broadside.azimuthDeg.toFixed(1)}°`,
);

// 4. Thí nghiệm Oersted: Dây dẫn thẳng chạy từ Nam (+Z) → Bắc (-Z) đặt dưới kim nam châm
// Quy tắc nắm bàn tay phải: ngón cái hướng Bắc (-Z), phía TRÊN dây từ trường hướng Đông (+X)!
const wireSouthToNorth = {
  p1: { x: 0, y: 0.83, z: 0.25 },
  p2: { x: 0, y: 0.83, z: -0.25 },
  currentA: 1.2,
};
const aboveLiveWire = computeCompassMagneticFieldMt(
  { x: 0, y: 0.895, z: 0 },
  { barMagnets: [], currentSegments: [wireSouthToNorth] },
);
check(
  'Thí nghiệm Oersted (dòng S→N dưới kim): kim lệch rõ về hướng Đông (+X)',
  aboveLiveWire.bx > 0.05 &&
    aboveLiveWire.dominantSource === 'current' &&
    aboveLiveWire.azimuthDeg > 35 &&
    aboveLiveWire.azimuthDeg < 90,
  `bx=${aboveLiveWire.bx.toFixed(3)}, azimuth=${aboveLiveWire.azimuthDeg.toFixed(1)}°`,
);

// Đảo chiều dòng điện (N→S): kim lệch đối xứng sang Tây (-X)
const wireNorthToSouth = {
  p1: { x: 0, y: 0.83, z: -0.25 },
  p2: { x: 0, y: 0.83, z: 0.25 },
  currentA: 1.2,
};
const aboveReversedWire = computeCompassMagneticFieldMt(
  { x: 0, y: 0.895, z: 0 },
  { barMagnets: [], currentSegments: [wireNorthToSouth] },
);
check(
  'Đảo chiều dòng điện (N→S): kim lệch đối xứng sang hướng Tây (-X)',
  aboveReversedWire.bx < -0.05 &&
    Math.abs(aboveReversedWire.bx + aboveLiveWire.bx) < 1e-6,
  `bx=${aboveReversedWire.bx.toFixed(3)}, azimuth=${aboveReversedWire.azimuthDeg.toFixed(1)}°`,
);

// 5. Dao động tắt dần (Damped Oscillation): 2–3 nhịp lắc rồi dừng êm tại vị trí cân bằng
let yaw = 0;
let vel = 0;
const target = Math.PI * 0.5; // Lệch 90°
let signCrossings = 0;
let prevSign = Math.sign(wrapAngleRad(target - yaw));
let settledAtSec = -1;

for (let frame = 1; frame <= 240; frame++) {
  const res = stepDampedCompassOscillator(yaw, vel, target, EARTH_FIELD_MT, 1 / 60);
  yaw = res.yawRad;
  vel = res.angularVelRadPerSec;
  const err = wrapAngleRad(target - yaw);
  const curSign = Math.abs(err) > 0.008 ? Math.sign(err) : 0;
  if (curSign !== 0 && prevSign !== 0 && curSign !== prevSign) {
    signCrossings += 1;
    prevSign = curSign;
  }
  if (res.isSettled && settledAtSec < 0) {
    settledAtSec = frame / 60;
    break;
  }
}

check(
  'Dao động tắt dần lắc 2–4 nhịp qua vị trí cân bằng rồi dừng êm',
  signCrossings >= 2 && signCrossings <= 5 && settledAtSec > 0.5 && settledAtSec < 4.0,
  `crossings=${signCrossings}, settledAt=${settledAtSec.toFixed(2)}s`,
);
check(
  'Dừng chính xác tại góc cân bằng sau dao động tắt dần',
  Math.abs(wrapAngleRad(target - yaw)) < 0.002 && Math.abs(vel) < 0.005,
  `err=${Math.abs(wrapAngleRad(target - yaw)).toFixed(5)}`,
);

// 6. Kiểm tra thoát điểm cân bằng không bền 180° (đảo cực nam châm tức thời)
let flipYaw = 0;
let flipVel = 0;
for (let frame = 1; frame <= 180; frame++) {
  const res = stepDampedCompassOscillator(flipYaw, flipVel, Math.PI, 0.5, 1 / 60);
  flipYaw = res.yawRad;
  flipVel = res.angularVelRadPerSec;
  if (res.isSettled) break;
}
check(
  'Đảo cực 180°: kim thoát điểm cân bằng không bền và xoay đúng sang 180°',
  Math.abs(wrapAngleRad(Math.PI - flipYaw)) < 0.005,
  `finalYaw=${flipYaw.toFixed(4)}`,
);

console.log(`\nKết quả: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  process.exit(1);
}
