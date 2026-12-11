/**
 * Test đợt 3.11 — Viết lại logic mạt sắt từ phổ (BANG-TONG-HOP Phần D2).
 * Chạy bằng: npx tsx kiem-thu/mat-sat-311.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 4 tầng:
 *  A. Engine từ trường: mô hình lưỡng cực 2 cực N–S khớp toán học gốc
 *     (so với bản cài độc lập chép từ code cũ), giảm theo khoảng cách,
 *     tỉ lệ với độ mạnh, đảo cực đảo chiều B, xoay đúng theo nam châm.
 *  B. 3 vùng hành vi: bám cực / xoay tại chỗ / đứng yên; ngưỡng mở rộng
 *     khi tăng độ mạnh; trượt chỉ về cực gần nhất, không teleport.
 *  C. Bộ theo dõi "đặt yên" (Quy tắc 3): đang kéo/nâng cao/chưa dừng thì
 *     không kích hoạt; đặt yên đủ lâu thì kích hoạt; hết cửa sổ thì đóng
 *     băng; lấy nam châm đi thì giữ nguyên từ phổ (Quy tắc 4).
 *  D. 5 kiểm tra bắt buộc (a–e) qua mô phỏng đầy đủ + tích hợp qua model
 *     thật buildMagneticSpectrumModel (không còn điểm đích sắp xếp sẵn).
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => {
    const canvas: Record<string, unknown> = {
      width: 256,
      height: 256,
      getContext: () => ctxProxy,
      toDataURL: () => '',
    };
    return canvas;
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  MAGNETIC_WORLD_SCALE,
  MAGNET_CENTER_Y,
  MAGNET_LENGTH,
  MAGNET_REST_BOTTOM_Y,
  SHEET_DEPTH,
  SHEET_TOP_Y,
  SHEET_WIDTH,
  buildMagneticSpectrumModel,
  getMagneticSpectrumRuntime,
  stepMagneticSpectrumAnimation,
  triggerMagneticSprinkleFilings,
  triggerMagneticTap,
} from '../src/phong-lab-3d/quang-pho-tu-3d';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  F311_B_CLING,
  F311_B_INFLUENCE,
  F311_POLE_OFFSET,
  F311_SETTLE_DELAY_S,
  F311_SETTLE_WINDOW_S,
  computeFilingField,
  createMagnetSettleTracker,
  filingPolePositions,
  filingZoneAt,
  randomFilingParams,
  stepFiling311,
  updateMagnetSettleTracker,
} from '../src/phong-lab-3d/mat-sat-tu-311/dong-co';
import type {
  FilingMagnetPose,
  FilingParams,
  FilingState,
  MagnetPoseInput,
} from '../src/phong-lab-3d/mat-sat-tu-311/dong-co';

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

function mulberry32(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapPi(a: number): number {
  let v = a % Math.PI;
  if (v > Math.PI * 0.5) v -= Math.PI;
  if (v < -Math.PI * 0.5) v += Math.PI;
  return v;
}

const DT = 1 / 60;
const POLE_X = F311_POLE_OFFSET;

function magnetAt(
  cx: number,
  cz: number,
  northAngle = 0,
  strength = 1,
): FilingMagnetPose {
  return { cx, cz, centerY: MAGNET_CENTER_Y, northAngle, strength };
}

/**
 * Bản cài ĐỘC LẬP của toán học từ trường gốc (chép logic từ
 * computeBField3DAtMagnetPos trước đợt 3.11): lưới cực 3×3, làm mềm 0.36,
 * tỉ lệ 18.0. Dùng để đối chiếu engine không bị lệch mô hình.
 */
function referenceBField(
  x: number,
  y: number,
  z: number,
  magX: number,
  magZ: number,
  polarity: 'S-N' | 'N-S',
  strength: number,
): { bx: number; by: number; bz: number; mag: number } {
  const offsets: Array<[number, number]> = [
    [-0.36, -0.48], [-0.36, 0.0], [-0.36, 0.48],
    [0.0, -0.48], [0.0, 0.0], [0.0, 0.48],
    [0.36, -0.48], [0.36, 0.0], [0.36, 0.48],
  ];
  const sign = polarity === 'S-N' ? 1 : -1;
  const poleX = MAGNET_LENGTH * 0.44;
  const northX = magX + sign * poleX;
  const southX = magX - sign * poleX;
  let bx = 0;
  let by = 0;
  let bz = 0;
  for (const [oy, oz] of offsets) {
    const py = MAGNET_CENTER_Y + oy;
    const pz = magZ + oz;
    const dxN = x - northX;
    const dyN = y - py;
    const dzN = z - pz;
    const rSqN = dxN * dxN + dyN * dyN + dzN * dzN + 0.36;
    const invR3N = 1.0 / (rSqN * Math.sqrt(rSqN));
    bx += dxN * invR3N;
    by += dyN * invR3N;
    bz += dzN * invR3N;
    const dxS = x - southX;
    const dyS = y - py;
    const dzS = z - pz;
    const rSqS = dxS * dxS + dyS * dyS + dzS * dzS + 0.36;
    const invR3S = 1.0 / (rSqS * Math.sqrt(rSqS));
    bx -= dxS * invR3S;
    by -= dyS * invR3S;
    bz -= dzS * invR3S;
  }
  const s = 18.0 * strength;
  return { bx: bx * s, by: by * s, bz: bz * s, mag: Math.hypot(bx * s, by * s, bz * s) };
}

// ============================================================================
// A. Engine từ trường
// ============================================================================
function testFieldEngine(): void {
  console.log('\nA. Engine từ trường (lưỡng cực N–S thật)');

  // A1. Gần cực N: B hướng ra xa cực N (bx > 0 phía ngoài cực N).
  const nearN = computeFilingField(POLE_X + 1.0, SHEET_TOP_Y, 0, magnetAt(0, 0));
  check('A1. Gần cực N: B hướng ra xa cực N (bx > 0)', nearN.bx > 0, `bx=${nearN.bx.toFixed(2)}`);
  // Ngoài cực S: B hướng VỀ cực S (từ x < −poleX nhìn về S là +X).
  const outsideS = computeFilingField(-POLE_X - 1.0, SHEET_TOP_Y, 0, magnetAt(0, 0));
  check('A2a. Ngoài cực S: B hướng về cực S (bx > 0)', outsideS.bx > 0, `bx=${outsideS.bx.toFixed(2)}`);
  // Giữa 2 cực gần S: dòng từ chạy N→S nên B hướng −X.
  const betweenNearS = computeFilingField(-3.0, SHEET_TOP_Y, 0, magnetAt(0, 0));
  check('A2b. Giữa 2 cực gần S: B chạy N→S (bx < 0)', betweenNearS.bx < 0, `bx=${betweenNearS.bx.toFixed(2)}`);

  // A3. |B| giảm đơn điệu theo khoảng cách từ cực.
  let mono = true;
  let prev = Infinity;
  for (const d of [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8]) {
    const m = computeFilingField(POLE_X + d, SHEET_TOP_Y, 0, magnetAt(0, 0)).mag;
    if (m >= prev) mono = false;
    prev = m;
  }
  check('A3. |B| giảm đơn điệu theo khoảng cách tới cực', mono);

  // A4. |B| tỉ lệ tuyến tính với độ mạnh nam châm.
  const b1 = computeFilingField(7, SHEET_TOP_Y, 1, magnetAt(0, 0, 0, 1)).mag;
  const b15 = computeFilingField(7, SHEET_TOP_Y, 1, magnetAt(0, 0, 0, 1.5)).mag;
  check('A4. |B| tỉ lệ với độ mạnh (1.5× → |B| ×1.5)', Math.abs(b15 / b1 - 1.5) < 1e-9, `tỉ số=${(b15 / b1).toFixed(4)}`);

  // A5. Đảo cực (northAngle + π) đảo chiều B.
  const fN = computeFilingField(7, SHEET_TOP_Y, 1, magnetAt(0, 0, 0, 1));
  const fS = computeFilingField(7, SHEET_TOP_Y, 1, magnetAt(0, 0, Math.PI, 1));
  check(
    'A5. Đảo cực đảo chiều B (B → −B)',
    Math.abs(fS.bx + fN.bx) < 1e-6 && Math.abs(fS.bz + fN.bz) < 1e-6,
    `B+ =(${fN.bx.toFixed(2)}, ${fN.bz.toFixed(2)}) B- =(${fS.bx.toFixed(2)}, ${fS.bz.toFixed(2)})`,
  );

  // A6. Giữa 2 cực: B dọc trục nam châm, hướng N→S (góc ≈ 180°).
  const mid = computeFilingField(0, SHEET_TOP_Y, 0, magnetAt(0, 0));
  check('A6. Giữa 2 cực: B dọc trục, hướng N→S (góc ≈ 180°)', Math.abs(Math.abs(mid.angle) - Math.PI) < 0.05, `góc=${(mid.angle * 180 / Math.PI).toFixed(1)}°`);

  // A7. Xoay nam châm 90° thì trường xoay theo 90°: điểm (1, 6) quay theo
  // phép (x, z) → (−z, x) thành (−6, 1); vector B quay cùng phép đó.
  const f0 = computeFilingField(1, SHEET_TOP_Y, 6, magnetAt(0, 0, 0, 1));
  const f90 = computeFilingField(-6, SHEET_TOP_Y, 1, magnetAt(0, 0, Math.PI / 2, 1));
  check(
    'A7. Xoay nam châm 90°: trường xoay theo (đổi vai trò x/z)',
    Math.abs(f90.mag - f0.mag) < 1e-6 && Math.abs(f90.bx + f0.bz) < 1e-6 && Math.abs(f90.bz - f0.bx) < 1e-6,
    `|B|0=${f0.mag.toFixed(2)} |B|90=${f90.mag.toFixed(2)}`,
  );

  // A8. Engine khớp toán học gốc tại các điểm ngẫu nhiên (cả 2 cực tính).
  const rand = mulberry32(311);
  let maxErr = 0;
  for (let k = 0; k < 200; k++) {
    const x = (rand() * 2 - 1) * 9.5;
    const z = (rand() * 2 - 1) * 7.2;
    const pol = rand() > 0.5 ? 'S-N' : ('N-S' as const);
    const strength = 0.5 + rand();
    const ref = referenceBField(x, SHEET_TOP_Y, z, 0, 0, pol, strength);
    const eng = computeFilingField(
      x,
      SHEET_TOP_Y,
      z,
      magnetAt(0, 0, pol === 'S-N' ? 0 : Math.PI, strength),
    );
    const err = Math.max(Math.abs(ref.bx - eng.bx), Math.abs(ref.by - eng.by), Math.abs(ref.bz - eng.bz));
    if (err > maxErr) maxErr = err;
  }
  check('A8. Engine khớp toán học gốc (sai số < 1e-6 tại 200 điểm ngẫu nhiên)', maxErr < 1e-6, `sai số lớn nhất=${maxErr.toExponential(2)}`);

  // A9. Ngưỡng vùng khớp số đo thực tế: cực ≈ 105, d=1.5 ≈ 44 (> 40),
  // d=5 ≈ 5.4 (nằm giữa 4 và 40).
  const atPole = computeFilingField(POLE_X, SHEET_TOP_Y, 0, magnetAt(0, 0)).mag;
  const at15 = computeFilingField(POLE_X + 1.5, SHEET_TOP_Y, 0, magnetAt(0, 0)).mag;
  const at5 = computeFilingField(POLE_X + 5, SHEET_TOP_Y, 0, magnetAt(0, 0)).mag;
  check(
    'A9. Ngưỡng vùng đúng số đo: cực≈105, d1.5≈44 (>40), d5≈5.4 (4–40)',
    atPole > 100 && at15 > F311_B_CLING && at5 > F311_B_INFLUENCE && at5 < F311_B_CLING,
    `cực=${atPole.toFixed(1)} d1.5=${at15.toFixed(1)} d5=${at5.toFixed(1)}`,
  );
}

// ============================================================================
// B. 3 vùng hành vi
// ============================================================================
function testZones(): void {
  console.log('\nB. 3 vùng hành vi theo |B|');
  const mag = magnetAt(0, 0);

  check('B1. Rất gần cực (d=1.0) → vùng bám (cling)', filingZoneAt(computeFilingField(POLE_X + 1.0, SHEET_TOP_Y, 0, mag).mag) === 'cling');
  check('B2. Gần vừa (d=3.0) → vùng xoay tại chỗ (rotate)', filingZoneAt(computeFilingField(POLE_X + 3.0, SHEET_TOP_Y, 0, mag).mag) === 'rotate');
  check('B3. Xa (d=8.0) → vùng đứng yên (still)', filingZoneAt(computeFilingField(POLE_X + 8.0, SHEET_TOP_Y, 0, mag).mag) === 'still');
  check('B4. Góc tấm xa nam châm → đứng yên', filingZoneAt(computeFilingField(9.2, SHEET_TOP_Y, 6.75, mag).mag) === 'still');
  check('B5. Giữa 2 cực (0,0) → xoay tại chỗ, không trượt', filingZoneAt(computeFilingField(0, SHEET_TOP_Y, 0, mag).mag) === 'rotate');

  // B6. Tăng độ mạnh mở rộng vùng; giảm độ mạnh thu hẹp vùng.
  const weak = magnetAt(0, 0, 0, 0.5);
  const strong = magnetAt(0, 0, 0, 1.5);
  const zAt2Weak = filingZoneAt(computeFilingField(POLE_X + 2.0, SHEET_TOP_Y, 0, weak).mag);
  const zAt2Strong = filingZoneAt(computeFilingField(POLE_X + 2.0, SHEET_TOP_Y, 0, strong).mag);
  check('B6a. Cùng vị trí d=2: yếu 0.5× thì xoay, mạnh 1.5× thì bám', zAt2Weak === 'rotate' && zAt2Strong === 'cling', `yếu=${zAt2Weak} mạnh=${zAt2Strong}`);
  const zAt6Weak = filingZoneAt(computeFilingField(POLE_X + 6.0, SHEET_TOP_Y, 0, weak).mag);
  const zAt6Strong = filingZoneAt(computeFilingField(POLE_X + 6.0, SHEET_TOP_Y, 0, strong).mag);
  check('B6b. Cùng vị trí d=6: yếu 0.5× thì đứng yên, mạnh 1.5× thì xoay', zAt6Weak === 'still' && zAt6Strong === 'rotate', `yếu=${zAt6Weak} mạnh=${zAt6Strong}`);

  // B7. Vị trí 2 cực theo hướng nam châm.
  const poles0 = filingPolePositions(magnetAt(2, -1, 0));
  check('B7a. Cực N/S ở ±4.66 dọc trục (northAngle=0)', Math.abs(poles0.north.x - (2 + POLE_X)) < 1e-9 && Math.abs(poles0.south.x - (2 - POLE_X)) < 1e-9 && Math.abs(poles0.north.z + 1) < 1e-9);
  const poles90 = filingPolePositions(magnetAt(0, 0, Math.PI / 2));
  check('B7b. Xoay 90°: cực N/S đổi sang trục z', Math.abs(poles90.north.z - POLE_X) < 1e-9 && Math.abs(poles90.south.z + POLE_X) < 1e-9);
}

// ============================================================================
// C. Chuyển động từng hạt
// ============================================================================
function makeParams(seed: number): FilingParams {
  return randomFilingParams(mulberry32(seed));
}

function testFilingMotion(): void {
  console.log('\nC. Chuyển động từng hạt (trượt / xoay / đứng yên)');
  const mag = magnetAt(0, 0);

  // C1. Vùng bám: trượt về cực, khoảng cách tới cực gần nhất giảm đơn điệu,
  // tới bán kính bám thì dừng hẳn; mỗi bước ≤ tốc độ tối đa (không teleport).
  {
    const params = makeParams(101);
    let s: FilingState = { x: POLE_X + 1.4, z: 0.3, angle: 0.7, pitch: 0 };
    let prevDist = Math.hypot(s.x - POLE_X, s.z - 0);
    let mono = true;
    let maxStep = 0;
    let stopped = false;
    for (let k = 0; k < 240; k++) {
      const ns = stepFiling311(s, params, mag, k * DT, DT);
      const step = Math.hypot(ns.x - s.x, ns.z - s.z);
      if (step > maxStep) maxStep = step;
      const d = Math.hypot(ns.x - POLE_X, ns.z - 0);
      if (d > prevDist + 1e-9) mono = false;
      prevDist = d;
      s = ns;
      if (k > 120 && step < 1e-9) stopped = true;
    }
    check('C1a. Vùng bám: khoảng cách tới cực chỉ giảm, không tăng', mono, `d cuối=${prevDist.toFixed(3)}`);
    check('C1b. Vùng bám: tới bán kính bám thì dừng hẳn', stopped && prevDist <= params.captureRadius + 1e-9, `d cuối=${prevDist.toFixed(3)} bán kính bám=${params.captureRadius.toFixed(3)}`);
    check('C1c. Vùng bám: không teleport (bước/khung ≤ 3.5/60 + sai số)', maxStep <= (3.5 / 60) * 1.05, `bước lớn nhất=${maxStep.toFixed(4)}`);
  }

  // C2. Bất biến toàn cục: mô phỏng 300 hạt, không hạt nào xa cực hơn lúc đầu.
  {
    const rand = mulberry32(202);
    let violated = 0;
    for (let i = 0; i < 300; i++) {
      const params = randomFilingParams(rand);
      const x0 = (rand() * 2 - 1) * 9;
      const z0 = (rand() * 2 - 1) * 6.5;
      let s: FilingState = { x: x0, z: z0, angle: rand() * Math.PI * 2, pitch: 0 };
      const poles = filingPolePositions(mag);
      const d0 = Math.min(
        Math.hypot(x0 - poles.north.x, z0 - poles.north.z),
        Math.hypot(x0 - poles.south.x, z0 - poles.south.z),
      );
      for (let k = 0; k < 240; k++) {
        s = stepFiling311(s, params, mag, k * DT, DT);
      }
      const d1 = Math.min(
        Math.hypot(s.x - poles.north.x, s.z - poles.north.z),
        Math.hypot(s.x - poles.south.x, s.z - poles.south.z),
      );
      if (d1 > d0 + 1e-9) violated += 1;
    }
    check('C2. Không hạt nào trượt RA XA cực (300 hạt, sau 4 s)', violated === 0, `${violated} hạt vi phạm`);
  }

  // C3. Vùng xoay: vị trí KHÔNG đổi, góc hội tụ về hướng B (mod π).
  {
    const params = makeParams(303);
    let s: FilingState = { x: POLE_X + 3.0, z: 0.5, angle: 0.2, pitch: 0 };
    const field = computeFilingField(s.x, SHEET_TOP_Y, s.z, mag);
    for (let k = 0; k < 180; k++) {
      s = stepFiling311(s, params, mag, k * DT, DT);
    }
    const err = Math.abs(wrapPi(s.angle - field.angle));
    check('C3a. Vùng xoay: vị trí không đổi chính xác', s.x === POLE_X + 3.0 && s.z === 0.5);
    check('C3b. Vùng xoay: góc hội tụ về hướng B (sai số < 0.12 rad sau 3 s)', err < 0.12, `sai số=${err.toFixed(3)} rad`);
  }

  // C4. Xoay không đều: 20 hạt cùng vị trí, khác tham số xoay, sau 0.3 s
  // góc khác nhau rõ. Góc ban đầu đặt lệch 1.2 rad so với hướng B để
  // độ chênh tốc độ xoay thể hiện rõ.
  {
    const field = computeFilingField(POLE_X + 3.0, SHEET_TOP_Y, 0.5, mag);
    const speeds: number[] = [];
    for (let i = 0; i < 20; i++) {
      const params = randomFilingParams(mulberry32(400 + i));
      let s: FilingState = { x: POLE_X + 3.0, z: 0.5, angle: field.angle - 1.2, pitch: 0 };
      for (let k = 0; k < 18; k++) {
        s = stepFiling311(s, params, mag, k * DT, DT);
      }
      speeds.push(s.angle);
    }
    const min = Math.min(...speeds);
    const max = Math.max(...speeds);
    check('C4. Xoay không đều giữa các hạt (góc sau 0.3 s khác nhau rõ)', max - min > 0.15, `góc min=${min.toFixed(3)} max=${max.toFixed(3)}`);
  }

  // C5. Vùng xa: vị trí + góc không đổi chính xác.
  {
    const params = makeParams(505);
    let s: FilingState = { x: 9.0, z: 6.5, angle: 1.1, pitch: 0 };
    for (let k = 0; k < 120; k++) {
      s = stepFiling311(s, params, mag, k * DT, DT);
    }
    check('C5. Vùng xa: vị trí + góc không đổi chính xác sau 2 s', s.x === 9.0 && s.z === 6.5 && s.angle === 1.1);
  }

  // C6. Không đối xứng hoàn hảo: góc cuối của hạt vùng xoay có phương sai.
  {
    const rand = mulberry32(606);
    const finalAngles: number[] = [];
    for (let i = 0; i < 120; i++) {
      const params = randomFilingParams(rand);
      const x0 = (rand() * 2 - 1) * 8;
      const z0 = (rand() * 2 - 1) * 6;
      let s: FilingState = { x: x0, z: z0, angle: rand() * Math.PI * 2, pitch: 0 };
      const zone = filingZoneAt(computeFilingField(x0, SHEET_TOP_Y, z0, mag).mag);
      if (zone !== 'rotate') continue;
      for (let k = 0; k < 180; k++) {
        s = stepFiling311(s, params, mag, k * DT, DT);
      }
      finalAngles.push(s.angle);
    }
    const mean = finalAngles.reduce((a, b) => a + b, 0) / finalAngles.length;
    const variance =
      finalAngles.reduce((a, b) => a + (b - mean) * (b - mean), 0) / finalAngles.length;
    check('C6. Không đối xứng hoàn hảo: góc cuối hạt vùng xoay có phương sai rõ', variance > 0.05, `phương sai=${variance.toFixed(3)} (n=${finalAngles.length})`);
  }

  // C7. Không có nam châm: đóng băng (chỉ pitch hạ về 0).
  {
    const params = makeParams(707);
    const s0: FilingState = { x: 2, z: 1, angle: 0.9, pitch: 0.4 };
    const s1 = stepFiling311(s0, params, null, 0, DT);
    check('C7. Không nam châm: vị trí + góc giữ nguyên, pitch hạ dần', s1.x === 2 && s1.z === 1 && s1.angle === 0.9 && s1.pitch < 0.4);
  }

  // C8. Hết cửa sổ 3 s: đóng băng dù nam châm vẫn còn.
  {
    const params = makeParams(808);
    const s0: FilingState = { x: POLE_X + 3.0, z: 0.5, angle: 0.2, pitch: 0 };
    const s1 = stepFiling311(s0, params, mag, F311_SETTLE_WINDOW_S + 0.5, DT);
    check('C8. Hết cửa sổ phản ứng (≥ 3 s): hạt đóng băng', s1.x === s0.x && s1.z === s0.z && s1.angle === s0.angle);
  }
}

// ============================================================================
// D. Bộ theo dõi "đặt yên"
// ============================================================================
function poseInput(
  x: number,
  z: number,
  lift: number,
  rotY = 0,
  strength = 1,
  polarity: 'S-N' | 'N-S' = 'S-N',
  inRange = true,
): MagnetPoseInput {
  return { x, z, lift, rotY, strength, polarity, inRange };
}

function testSettleTracker(): void {
  console.log('\nD. Bộ theo dõi "đặt yên" (Quy tắc 3)');

  // D1. Không có tư thế → không kích hoạt.
  {
    const t = createMagnetSettleTracker();
    const r = updateMagnetSettleTracker(t, null, DT);
    check('D1. Không có nam châm → không kích hoạt', r.active === false);
  }

  // D2. Tư thế thay đổi liên tục → không bao giờ kích hoạt.
  {
    const t = createMagnetSettleTracker();
    let everActive = false;
    for (let k = 0; k < 120; k++) {
      const r = updateMagnetSettleTracker(t, poseInput(0.1 * k, 0, 0), DT);
      if (r.active) everActive = true;
    }
    check('D2. Nam châm đang di chuyển → không kích hoạt (2 s)', everActive === false);
  }

  // D3. Đứng yên 0.2 s chưa kích hoạt; 0.4 s thì kích hoạt.
  {
    const t = createMagnetSettleTracker();
    let activeAt02 = false;
    let activeAt04 = false;
    for (let k = 0; k < 30; k++) {
      const r = updateMagnetSettleTracker(t, poseInput(0, 0, 0), DT);
      if (k === 11) activeAt02 = r.active; // ~0.2 s
      if (k === 23) activeAt04 = r.active; // ~0.4 s
    }
    check('D3a. Đặt yên 0.2 s: chưa kích hoạt', activeAt02 === false);
    check('D3b. Đặt yên 0.4 s: đã kích hoạt', activeAt04 === true);
  }

  // D4. Nhấc cao → không kích hoạt; đặt thấp → kích hoạt.
  {
    const tHigh = createMagnetSettleTracker();
    let everActive = false;
    for (let k = 0; k < 60; k++) {
      const r = updateMagnetSettleTracker(tHigh, poseInput(0, 0, 3.0), DT);
      if (r.active) everActive = true;
    }
    check('D4a. Nhấc cao (lift=3.0) → không kích hoạt', everActive === false);
    const tLow = createMagnetSettleTracker();
    let active = false;
    for (let k = 0; k < 60; k++) {
      const r = updateMagnetSettleTracker(tLow, poseInput(0, 0, 0.1), DT);
      if (r.active) active = true;
    }
    check('D4b. Đặt thấp (lift=0.1) → kích hoạt', active === true);
  }

  // D5. Ngoài tấm → không kích hoạt.
  {
    const t = createMagnetSettleTracker();
    let everActive = false;
    for (let k = 0; k < 60; k++) {
      const r = updateMagnetSettleTracker(t, poseInput(0, 0, 0, 0, 1, 'S-N', false), DT);
      if (r.active) everActive = true;
    }
    check('D5. Nam châm ngoài tấm → không kích hoạt', everActive === false);
  }

  // D6. Đang kích hoạt rồi di chuyển → tắt và reset.
  {
    const t = createMagnetSettleTracker();
    for (let k = 0; k < 30; k++) updateMagnetSettleTracker(t, poseInput(0, 0, 0), DT);
    const wasActive = t.active;
    const r = updateMagnetSettleTracker(t, poseInput(1.0, 0, 0), DT);
    check('D6. Đang kích hoạt rồi di chuyển → tắt ngay, activeTime reset', wasActive === true && r.active === false && t.activeTime === 0);
  }

  // D7. Hết cửa sổ 3 s → tự tắt.
  {
    const t = createMagnetSettleTracker();
    let active = false;
    let activeAfterWindow = true;
    for (let k = 0; k < 240; k++) {
      const r = updateMagnetSettleTracker(t, poseInput(0, 0, 0), DT);
      if (k === 60) active = r.active;
      if (k === 239) activeAfterWindow = r.active;
    }
    check('D7. Kích hoạt ~1 s, hết cửa sổ 3 s thì tự tắt', active === true && activeAfterWindow === false);
  }

  // D8. Đảo cực → reset, phải đặt yên lại mới kích hoạt.
  {
    const t = createMagnetSettleTracker();
    for (let k = 0; k < 30; k++) updateMagnetSettleTracker(t, poseInput(0, 0, 0), DT);
    const wasActive = t.active;
    const r = updateMagnetSettleTracker(t, poseInput(0, 0, 0, 0, 1, 'N-S'), DT);
    check('D8. Đảo cực → reset, chưa kích hoạt lại ngay', wasActive === true && r.active === false && t.stillTime === 0);
  }

  // D9. Đổi độ mạnh > 0.05 → reset.
  {
    const t = createMagnetSettleTracker();
    for (let k = 0; k < 30; k++) updateMagnetSettleTracker(t, poseInput(0, 0, 0), DT);
    const r = updateMagnetSettleTracker(t, poseInput(0, 0, 0, 0, 1.5), DT);
    check('D9. Đổi độ mạnh 1.0 → 1.5 → reset', r.active === false && t.stillTime === 0);
  }
}

// ============================================================================
// E. 5 kiểm tra bắt buộc (a–e) — mô phỏng đầy đủ qua engine + tracker
// ============================================================================
interface SimFiling {
  s: FilingState;
  p: FilingParams;
}

function scatterPile(seed: number, count: number): SimFiling[] {
  const rand = mulberry32(seed);
  const out: SimFiling[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      s: {
        x: (rand() * 2 - 1) * 9.2,
        z: (rand() * 2 - 1) * 6.7,
        angle: rand() * Math.PI * 2,
        pitch: 0,
      },
      p: randomFilingParams(rand),
    });
  }
  return out;
}

function runSim(
  filings: SimFiling[],
  poseFn: (t: number) => MagnetPoseInput | null,
  magnetFn: (t: number) => FilingMagnetPose | null,
  seconds: number,
): void {
  const tracker = createMagnetSettleTracker();
  const steps = Math.round(seconds / DT);
  for (let k = 0; k < steps; k++) {
    const t = k * DT;
    const settle = updateMagnetSettleTracker(tracker, poseFn(t), DT);
    const mag = settle.active ? magnetFn(t) : null;
    for (const f of filings) {
      f.s = stepFiling311(f.s, f.p, mag, settle.activeTime, DT);
    }
  }
}

function testMandatoryChecks(): void {
  console.log('\nE. 5 kiểm tra bắt buộc (a–e)');

  // (a) Nam châm ở xa đám mạt → hầu hết mạt đứng yên.
  {
    const filings = scatterPile(1001, 300);
    const before = filings.map((f) => ({ ...f.s }));
    runSim(
      filings,
      () => poseInput(30, 0, 0, 0, 1, 'S-N', false),
      () => magnetAt(30, 0),
      2,
    );
    let moved = 0;
    for (let i = 0; i < filings.length; i++) {
      if (
        Math.hypot(filings[i].s.x - before[i].x, filings[i].s.z - before[i].z) > 1e-9 ||
        filings[i].s.angle !== before[i].angle
      ) {
        moved += 1;
      }
    }
    check('(a) Nam châm ở xa → mạt đứng yên (0/300 hạt đổi)', moved === 0, `${moved}/300 hạt đổi`);
  }

  // (b) Nam châm ngay cạnh đám mạt → chỉ hạt gần cực dính/xoay, hạt xa đứng yên.
  {
    const filings = scatterPile(1002, 300);
    const before = filings.map((f) => ({ ...f.s }));
    const mag = magnetAt(0, 0);
    runSim(
      filings,
      () => poseInput(0, 0, 0),
      () => mag,
      3.5,
    );
    const poles = filingPolePositions(mag);
    let farMoved = 0;
    let nearReacted = 0;
    let nearTotal = 0;
    let farTotal = 0;
    // Phân tập theo |B| tại vị trí ban đầu (đúng tiêu chí vùng của engine):
    // "xa" = |B| < ngưỡng ảnh hưởng → vùng đứng yên; "gần cực" = |B| ≥
    // ngưỡng bám. Lưu ý: khoảng cách tới cực gần nhất KHÔNG đủ để xác
    // định "xa" — giữa 2 cực, 2 đóng góp cộng lại nên |B| vẫn ≥ 4 dù
    // cách mỗi cực > 6.5 (các hạt ở (0, ±5) vẫn xoay tại chỗ, đúng vật lý).
    for (let i = 0; i < filings.length; i++) {
      const b0 = computeFilingField(before[i].x, SHEET_TOP_Y, before[i].z, mag).mag;
      const movedPos = Math.hypot(filings[i].s.x - before[i].x, filings[i].s.z - before[i].z);
      if (b0 < F311_B_INFLUENCE) {
        farTotal += 1;
        if (movedPos > 1e-9 || filings[i].s.angle !== before[i].angle) farMoved += 1;
      }
      if (b0 >= F311_B_CLING) {
        nearTotal += 1;
        const d1 = Math.min(
          Math.hypot(filings[i].s.x - poles.north.x, filings[i].s.z - poles.north.z),
          Math.hypot(filings[i].s.x - poles.south.x, filings[i].s.z - poles.south.z),
        );
        if (d1 <= 1.15 + 1e-9) nearReacted += 1;
      }
    }
    check('(b1) Hạt xa (|B| < ngưỡng ảnh hưởng) đứng yên hoàn toàn', farMoved === 0, `${farMoved}/${farTotal} hạt xa đổi`);
    check('(b2) Hạt rất gần cực (|B| ≥ ngưỡng bám) dính/chụm ở đầu cực', nearTotal > 0 && nearReacted === nearTotal, `${nearReacted}/${nearTotal} hạt gần đã dính`);
  }

  // (c) Kéo nam châm qua lại nhanh trên không → mạt không chạy theo.
  {
    const filings = scatterPile(1003, 300);
    const before = filings.map((f) => ({ ...f.s }));
    runSim(
      filings,
      (t) => poseInput(-12 + 48 * (t / 0.5), 0, 3.0),
      (t) => magnetAt(-12 + 48 * (t / 0.5), 0),
      0.5,
    );
    let moved = 0;
    for (let i = 0; i < filings.length; i++) {
      if (
        Math.hypot(filings[i].s.x - before[i].x, filings[i].s.z - before[i].z) > 1e-9 ||
        filings[i].s.angle !== before[i].angle
      ) {
        moved += 1;
      }
    }
    check('(c) Kéo nam châm nhanh trên không → mạt không chạy theo (0/300)', moved === 0, `${moved}/300 hạt đổi`);
  }

  // (d) Nhấc nam châm lên cao → mạt không bị hút lên, không đổi.
  {
    const filings = scatterPile(1004, 300);
    const before = filings.map((f) => ({ ...f.s }));
    runSim(
      filings,
      () => poseInput(0, 0, 3.0),
      () => magnetAt(0, 0),
      2,
    );
    let moved = 0;
    for (let i = 0; i < filings.length; i++) {
      if (
        Math.hypot(filings[i].s.x - before[i].x, filings[i].s.z - before[i].z) > 1e-9 ||
        filings[i].s.angle !== before[i].angle
      ) {
        moved += 1;
      }
    }
    check('(d) Nhấc nam châm lên cao → mạt không đổi (0/300)', moved === 0, `${moved}/300 hạt đổi`);
  }

  // (e) Lấy nam châm đi hẳn sau khi tạo từ phổ → hình từ phổ giữ nguyên.
  {
    const filings = scatterPile(1005, 300);
    const before = filings.map((f) => ({ ...f.s }));
    const mag = magnetAt(0, 0);
    runSim(
      filings,
      () => poseInput(0, 0, 0),
      () => mag,
      3.5,
    );
    const pattern = filings.map((f) => ({ ...f.s }));
    runSim(
      filings,
      () => null,
      () => null,
      1.5,
    );
    let changed = 0;
    for (let i = 0; i < filings.length; i++) {
      if (
        Math.hypot(filings[i].s.x - pattern[i].x, filings[i].s.z - pattern[i].z) > 1e-9 ||
        filings[i].s.angle !== pattern[i].angle
      ) {
        changed += 1;
      }
    }
    // Phải có từ phổ thật sự hình thành trước khi lấy nam châm đi: so
    // pattern với vị trí rắc ban đầu — có hạt đã trượt/xoay rõ rệt.
    let formed = 0;
    for (let i = 0; i < filings.length; i++) {
      if (
        Math.hypot(pattern[i].x - before[i].x, pattern[i].z - before[i].z) > 0.05 ||
        Math.abs(wrapPi(pattern[i].angle - before[i].angle)) > 0.1
      ) {
        formed += 1;
      }
    }
    check('(e1) Từ phổ đã hình thành trước khi lấy nam châm đi', formed > 50, `${formed}/300 hạt đã phản ứng`);
    check('(e2) Lấy nam châm đi hẳn → từ phổ giữ nguyên (0/300 đổi)', changed === 0, `${changed}/300 hạt đổi`);
  }
}

// ============================================================================
// F. Tích hợp qua model thật
// ============================================================================
function testIntegration(): void {
  console.log('\nF. Tích hợp qua model thật (MagneticSpectrum3D)');

  const group = buildMagneticSpectrumModel(false, 4);
  const rt = getMagneticSpectrumRuntime(group);
  check('F1. buildMagneticSpectrumModel dựng được runtime', rt !== null);
  if (!rt) return;

  // F2. Dataset mới KHÔNG còn điểm đích sắp xếp sẵn.
  const ds = rt.dataset as unknown as Record<string, unknown>;
  check(
    'F2a. Dataset không còn relTarget*/clingFactor/moveSpeed/fieldStrengthNorm',
    !('relTargetX' in ds) && !('relTargetY' in ds) && !('clingFactor' in ds) &&
      !('moveSpeed' in ds) && !('fieldStrengthNorm' in ds),
  );
  check(
    'F2b. Dataset có tham số riêng từng hạt (rotRateNorm/wobblePhase/captureRadius/slideSpeed)',
    'rotRateNorm' in ds && 'wobblePhase' in ds && 'captureRadius' in ds && 'slideSpeed' in ds,
  );

  // F3. Mạt rắc đều ngẫu nhiên, không tụ sẵn quanh cực (diện tích 2 đĩa r=1
  // chỉ ~2% tấm; dataset cũ có tới 92% hạt nằm trên đường sức vẽ sẵn).
  {
    let nearPole = 0;
    const n = rt.filingCount;
    const currX = ds.currX as Float32Array;
    const currZ = ds.currZ as Float32Array;
    for (let i = 0; i < n; i++) {
      const dN = Math.hypot(currX[i] - POLE_X, currZ[i]);
      const dS = Math.hypot(currX[i] + POLE_X, currZ[i]);
      if (Math.min(dN, dS) < 1.0) nearPole += 1;
    }
    check('F3. Mạt ban đầu rắc đều: < 10% hạt nằm sẵn trong 1.0 quanh cực', nearPole / n < 0.1, `${((nearPole / n) * 100).toFixed(1)}% hạt gần cực`);
  }

  // F4. Đặt nam châm yên lên tấm → hạt gần cực trượt về cực, hạt xa đứng yên.
  {
    group.updateMatrixWorld(true);
    const magnetInput = {
      instanceId: 'test-magnet',
      worldPos: new THREE.Vector3(0, MAGNET_REST_BOTTOM_Y * MAGNETIC_WORLD_SCALE, 0),
      worldNorthDir: new THREE.Vector3(1, 0, 0),
      polarity: 'S-N' as const,
      strength: 1.0,
    };
    const beforeX = Float32Array.from(rt.dataset.currX.slice(0, rt.filingCount));
    const beforeZ = Float32Array.from(rt.dataset.currZ.slice(0, rt.filingCount));
    const beforeA = Float32Array.from(rt.dataset.currAngle.slice(0, rt.filingCount));
    let nowSec = 0;
    for (let k = 0; k < 240; k++) {
      nowSec += DT;
      stepMagneticSpectrumAnimation(group, undefined, DT, nowSec, [magnetInput]);
    }
    let nearMoved = 0;
    let nearTotal = 0;
    let farMoved = 0;
    let farTotal = 0;
    for (let i = 0; i < rt.filingCount; i++) {
      // Phân tập theo |B| tại vị trí ban đầu (đúng tiêu chí vùng của
      // engine) — xem ghi chú ở kiểm tra (b): giữa 2 cực |B| vẫn ≥ 4
      // dù cách mỗi cực > 6.5, nên "xa" phải định nghĩa bằng |B|.
      const b0 = computeFilingField(beforeX[i], SHEET_TOP_Y, beforeZ[i], {
        cx: 0,
        cz: 0,
        centerY: MAGNET_CENTER_Y,
        northAngle: 0,
        strength: 1,
      }).mag;
      const moved = Math.hypot(rt.dataset.currX[i] - beforeX[i], rt.dataset.currZ[i] - beforeZ[i]);
      if (b0 >= F311_B_CLING) {
        nearTotal += 1;
        const d1 = Math.min(
          Math.hypot(rt.dataset.currX[i] - POLE_X, rt.dataset.currZ[i]),
          Math.hypot(rt.dataset.currX[i] + POLE_X, rt.dataset.currZ[i]),
        );
        if (d1 <= 1.15 + 1e-6) nearMoved += 1;
      }
      if (b0 < F311_B_INFLUENCE) {
        farTotal += 1;
        if (moved > 1e-9 || rt.dataset.currAngle[i] !== beforeA[i]) farMoved += 1;
      }
    }
    check('F4a. Model thật: hạt gần cực (|B| ≥ ngưỡng bám) dính/chụm ở đầu cực sau khi đặt yên', nearTotal > 0 && nearMoved === nearTotal, `${nearMoved}/${nearTotal} hạt gần đã dính`);
    check('F4b. Model thật: hạt xa (|B| < ngưỡng ảnh hưởng) đứng yên hoàn toàn', farMoved === 0, `${farMoved}/${farTotal} hạt xa đổi`);
  }

  // F5. Không có nam châm → mạt đóng băng trong model thật.
  {
    const beforeX = Float32Array.from(rt.dataset.currX.slice(0, rt.filingCount));
    const beforeZ = Float32Array.from(rt.dataset.currZ.slice(0, rt.filingCount));
    const beforeA = Float32Array.from(rt.dataset.currAngle.slice(0, rt.filingCount));
    let nowSec = 100;
    for (let k = 0; k < 60; k++) {
      nowSec += DT;
      stepMagneticSpectrumAnimation(group, undefined, DT, nowSec, []);
    }
    let changed = 0;
    for (let i = 0; i < rt.filingCount; i++) {
      if (
        Math.hypot(rt.dataset.currX[i] - beforeX[i], rt.dataset.currZ[i] - beforeZ[i]) > 1e-9 ||
        rt.dataset.currAngle[i] !== beforeA[i]
      ) {
        changed += 1;
      }
    }
    check('F5. Model thật: lấy nam châm đi → từ phổ giữ nguyên (0 hạt đổi)', changed === 0, `${changed} hạt đổi`);
  }

  // F6. Kéo nam châm nhanh trên không trong model thật → mạt không chạy theo.
  {
    triggerMagneticSprinkleFilings(rt, false);
    const beforeX = Float32Array.from(rt.dataset.currX.slice(0, rt.filingCount));
    const beforeZ = Float32Array.from(rt.dataset.currZ.slice(0, rt.filingCount));
    const beforeA = Float32Array.from(rt.dataset.currAngle.slice(0, rt.filingCount));
    let nowSec = 200;
    for (let k = 0; k < 30; k++) {
      nowSec += DT;
      const xLocal = -12 + (24 * k) / 29;
      stepMagneticSpectrumAnimation(group, undefined, DT, nowSec, [
        {
          instanceId: 'test-magnet',
          worldPos: new THREE.Vector3(
            xLocal * MAGNETIC_WORLD_SCALE,
            (MAGNET_REST_BOTTOM_Y + 3.0) * MAGNETIC_WORLD_SCALE,
            0,
          ),
          worldNorthDir: new THREE.Vector3(1, 0, 0),
          polarity: 'S-N' as const,
          strength: 1.0,
        },
      ]);
    }
    let changed = 0;
    for (let i = 0; i < rt.filingCount; i++) {
      if (
        Math.hypot(rt.dataset.currX[i] - beforeX[i], rt.dataset.currZ[i] - beforeZ[i]) > 1e-9 ||
        rt.dataset.currAngle[i] !== beforeA[i]
      ) {
        changed += 1;
      }
    }
    check('F6. Model thật: kéo nhanh trên không → mạt không chạy theo (0 hạt đổi)', changed === 0, `${changed} hạt đổi`);
  }

  // F7. Gõ nhẹ (tap) thật sự rung/xáo trộn mạt tại chỗ: hạt gần điểm gõ
  // rung mạnh hơn hạt xa (suy giảm theo khoảng cách), và không hạt nào
  // bị văng xa (không teleport).
  {
    triggerMagneticSprinkleFilings(rt, false);
    const beforeX = Float32Array.from(rt.dataset.currX.slice(0, rt.filingCount));
    const beforeZ = Float32Array.from(rt.dataset.currZ.slice(0, rt.filingCount));
    const beforeA = Float32Array.from(rt.dataset.currAngle.slice(0, rt.filingCount));
    triggerMagneticTap(rt, 0, 0);
    let maxDisp = 0;
    let maxAng = 0;
    let nearSum = 0;
    let nearN = 0;
    let farSum = 0;
    let farN = 0;
    for (let i = 0; i < rt.filingCount; i++) {
      const disp = Math.hypot(rt.dataset.currX[i] - beforeX[i], rt.dataset.currZ[i] - beforeZ[i]);
      const ang = Math.abs(rt.dataset.currAngle[i] - beforeA[i]);
      if (disp > maxDisp) maxDisp = disp;
      if (ang > maxAng) maxAng = ang;
      const dImpact = Math.hypot(beforeX[i], beforeZ[i]);
      if (dImpact < 2.0) {
        nearSum += disp;
        nearN += 1;
      } else if (dImpact > 6.0) {
        farSum += disp;
        farN += 1;
      }
    }
    check('F7a. Gõ nhẹ: không hạt nào văng xa (lệch tối đa ≤ 0.13)', maxDisp <= 0.13, `lệch lớn nhất=${maxDisp.toFixed(4)}`);
    check('F7b. Gõ nhẹ: góc rung tối đa ≤ 0.26 rad', maxAng <= 0.26, `góc lớn nhất=${maxAng.toFixed(3)}`);
    check(
      'F7c. Gõ nhẹ: hạt gần điểm gõ rung mạnh hơn hạt xa (suy giảm theo khoảng cách)',
      nearN > 0 && farN > 0 && nearSum / nearN > farSum / farN,
      `gần=${(nearSum / Math.max(1, nearN)).toFixed(4)} xa=${(farSum / Math.max(1, farN)).toFixed(4)}`,
    );
  }

  // F8. Catalog → buildProceduralEquipmentGroup dựng đúng tấm từ phổ + nam châm.
  {
    const spectrumAsset = MOCK_EQUIPMENT_ASSETS.find(
      (a) => a.geometry?.proceduralArchetype === 'magnetic-spectrum-bar',
    );
    const magnetAsset = MOCK_EQUIPMENT_ASSETS.find(
      (a) => a.geometry?.proceduralArchetype === 'bar-magnet-3d',
    );
    if (spectrumAsset) {
      const g = buildProceduralEquipmentGroup(spectrumAsset, false);
      check('F8a. Catalog → buildProceduralEquipmentGroup dựng đúng tấm từ phổ', g.getObjectByName('magnetic_spectrum_outer_root') !== undefined);
    } else {
      check('F8a. Catalog có tấm từ phổ', false);
    }
    if (magnetAsset) {
      const g = buildProceduralEquipmentGroup(magnetAsset, false);
      check('F8b. Catalog → buildProceduralEquipmentGroup dựng đúng nam châm thẳng', g.getObjectByName('standalone_bar_magnet_outer_root') !== undefined);
    } else {
      check('F8b. Catalog có nam châm thẳng', false);
    }
  }
}

testFieldEngine();
testZones();
testFilingMotion();
testSettleTracker();
testMandatoryChecks();
testIntegration();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
