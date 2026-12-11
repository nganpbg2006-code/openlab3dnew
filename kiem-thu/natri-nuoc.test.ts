/**
 * Test thí nghiệm Natri + Nước (2Na + 2H₂O → 2NaOH + H₂↑).
 * Chạy bằng: npx tsx kiem-thu/natri-nuoc.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 7 tầng:
 *  A. Test thuần logic định lượng R19: chậu 500 mL (4 cỡ mẩu — H₂, NaOH,
 *     pH ≈ 12,2 / 12,6 / 12,9 / 13,2), đĩa Petri ~20 mL (pH ≈ 13,3 / 13,6),
 *     3 trường hợp chất hết/chất dư (nước dư / vừa đủ / natri dư), nước
 *     phản ứng hết thì không hiển thị pH dung dịch.
 *  B. Test luồng cắt + cân (Tran quyết 19:24 +07): vị trí cắt quyết định
 *     khối lượng mẩu (nhấn giữ + kéo), cân hiển thị đúng khối lượng đã cắt
 *     (cân điện tử 500 g / 0,01 g), KHÔNG có bảng nhập số gam / nút chọn cỡ
 *     có sẵn, thỏi natri ngắn dần sau mỗi lần cắt.
 *  C. Test quy trình 8 bước bắt buộc đúng thứ tự (sai thứ tự thì không
 *     chạy + gợi ý đúng), tiến trình phản ứng theo mức định tính + nguội 10 s.
 *  D. Test 12 trường hợp sai/nguy hiểm (mục 3 spec): đúng mức đỏ/vàng,
 *     đúng id cảnh báo, đúng khóa, tắt khi sửa lại đúng.
 *  E. Test chung sống với Na + Cl₂ (§2b): thả natri vào nước khi Na + Cl₂
 *     đang mở thì nổ đỏ (kèm dòng liên kết chéo); khi Na + H₂O đang mở thì
 *     phản ứng chạy; khi không mở thí nghiệm nào thì thẻ gợi ý, không nổ.
 *  F. Test chuyển chế độ chậu ↔ đĩa Petri, làm mẩu tiếp theo, reset thí
 *     nghiệm (trạng thái cảnh báo + dung dịch + mẩu natri reset sạch, không
 *     rò sang chế độ kia; nhật ký sự kiện vẫn lưu).
 *  G. Test tích hợp qua model thật: NaH2O3D (chậu, đĩa Petri, lọ
 *     phenolphthalein) + catalog 124 mục + buildProceduralEquipmentGroup +
 *     mapping instanceState + danger store.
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
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  computePostReactionPh,
  formatPhApprox,
  solveStoichiometry,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import {
  NA_CL_DANGERS,
  activeRedDanger as activeNaClRedDanger,
  initialNaClState,
  naClReduce,
} from '../src/phong-lab-3d/natri-clo/dong-co';
import {
  applyNaH2OBasinState,
  applyNaH2ODishState,
  buildGlassBasinModel,
  buildPetriDishModel,
  buildPhenolphthaleinBottleModel,
  stepNaH2OAnimation,
} from '../src/phong-lab-3d/natri-nuoc-3d';
import {
  NA_H2O_BLOCK_LENGTH_MM,
  NA_H2O_BASIN_WATER_ML,
  NA_H2O_COOL_TARGET_SEC,
  NA_H2O_DISH_WATER_ML,
  activeAmberWarning,
  activeRedDanger,
  computeNaH2OStepIndex,
  cutMassG,
  cutPositionForMassG,
  initialNaH2OState,
  massDangerLevel,
  naH2OInstancePatchFromState,
  naH2OReduce,
  naH2OStateFromInstance,
  needsLargePieceConfirm,
  resolveNaH2ODangers,
  routeSodiumDrop,
  selectedWeighedMassG,
  visualLevelForMass,
  type NaH2OAction,
  type NaH2OState,
} from '../src/phong-lab-3d/natri-nuoc/dong-co';
import {
  clearNaH2OAlerts,
  getNaH2ODangerSnapshot,
  setNaH2OAlerts,
} from '../src/phong-lab-3d/natri-nuoc/nguy-hiem-kho';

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

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

function fakeInstance(state: Record<string, unknown>): SceneInstance {
  return {
    instanceId: 'test-na-h2o',
    instanceState: state,
  } as unknown as SceneInstance;
}

function run(s: NaH2OState, action: NaH2OAction): NaH2OState {
  return naH2OReduce(s, action).state;
}

function runR(s: NaH2OState, action: NaH2OAction) {
  return naH2OReduce(s, action);
}

/** Bật kính bảo hộ + găng tay (bước 1). */
function ppeOn(s: NaH2OState): NaH2OState {
  s = run(s, { type: 'toggle-goggles' });
  s = run(s, { type: 'toggle-gloves' });
  return s;
}

/** Chuẩn bị nước chậu 500 mL (bước 2, chế độ A). */
function waterBasin(s: NaH2OState): NaH2OState {
  return run(s, { type: 'add-water-basin', basinReady: true });
}

/** Chuẩn bị nước đĩa Petri ~20 mL + 2 giọt phenolphthalein (bước 2, chế độ B). */
function waterDish(s: NaH2OState): NaH2OState {
  s = run(s, { type: 'set-mode', mode: 'dish' });
  s = run(s, {
    type: 'add-water-dish',
    dishReady: true,
    washBottleReady: true,
  });
  s = run(s, { type: 'add-phenolphthalein', ppBottleReady: true });
  s = run(s, { type: 'add-phenolphthalein', ppBottleReady: true });
  return s;
}

/** Lấy khối natri ra đặt lên đĩa Petri nhỏ (đầu bước 3). */
function blockOnDish(s: NaH2OState): NaH2OState {
  s = run(s, { type: 'open-sodium-cap' });
  s = run(s, {
    type: 'place-block-on-dish',
    dishReady: true,
    toolsReady: true,
  });
  return s;
}

/** Đưa máy trạng thái tới lúc vừa cân xong một mẩu (bước 3 xong). */
function stateWeighed(cutMm: number, mode: 'basin' | 'dish' = 'basin'): NaH2OState {
  let s = initialNaH2OState();
  s = ppeOn(s);
  s = mode === 'basin' ? waterBasin(s) : waterDish(s);
  s = blockOnDish(s);
  s = run(s, { type: 'cut-sodium', cutPositionMm: cutMm });
  s = run(s, { type: 'blot-oil', toolsReady: true });
  s = run(s, { type: 'weigh-sodium', balanceReady: true });
  return s;
}

/** Đưa máy trạng thái tới lúc vừa thả natri (đang phản ứng). */
function stateReacting(
  cutMm: number,
  opts: { blot?: boolean; lampLit?: boolean; mode?: 'basin' | 'dish' } = {},
): NaH2OState {
  const mode = opts.mode ?? 'basin';
  let s = initialNaH2OState();
  s = ppeOn(s);
  s = mode === 'basin' ? waterBasin(s) : waterDish(s);
  s = blockOnDish(s);
  s = run(s, { type: 'cut-sodium', cutPositionMm: cutMm });
  if (opts.blot !== false) s = run(s, { type: 'blot-oil', toolsReady: true });
  s = run(s, { type: 'weigh-sodium', balanceReady: true });
  const r = runR(s, {
    type: 'drop-sodium',
    target: mode,
    lampLit: opts.lampLit ?? false,
  });
  return r.state;
}

/** Chạy tick cho tới khi phản ứng xong (tối đa 60 s mô phỏng). */
function tickToDone(s: NaH2OState): NaH2OState {
  for (let i = 0; i < 480 && !s.reactionDone; i++) {
    s = run(s, { type: 'tick', dtSec: 0.125 });
  }
  return s;
}

/** Chạy tick cho tới khi dung dịch nguội hẳn. */
function tickToCooled(s: NaH2OState): NaH2OState {
  s = tickToDone(s);
  for (let i = 0; i < 480 && !s.cooled; i++) {
    s = run(s, { type: 'tick', dtSec: 0.125 });
  }
  return s;
}

/** R19 qua engine chung: mẩu natri (g) + nước (mL). */
function r19(naG: number, waterMl: number) {
  const sol = solveStoichiometry('na-h2o', [
    { speciesId: 'na', amount: naG, unit: 'g' },
    { speciesId: 'h2o', amount: waterMl, unit: 'mL' },
  ]);
  const ph = computePostReactionPh(sol, waterMl);
  return { sol, ph };
}

// ---------------------------------------------------------------------------
// A. Định lượng R19 (mục 4 spec — bảng 1, 2, 3; V_m = 24,79 L/mol)
// ---------------------------------------------------------------------------
function testStoichiometry(): void {
  console.log('A. Định lượng R19: 2Na + 2H₂O → 2NaOH + H₂↑ (V_m = 24,79 L/mol):');

  // Bảng 1 — chậu 500 mL, 4 cỡ mẩu.
  const basinCases: Array<{
    g: number;
    h2Ml: number;
    naohG: number;
    ph: number;
  }> = [
    { g: 0.2, h2Ml: 108, naohG: 0.35, ph: 12.2 },
    { g: 0.5, h2Ml: 270, naohG: 0.87, ph: 12.6 },
    { g: 1.0, h2Ml: 539, naohG: 1.74, ph: 12.9 },
    { g: 2.0, h2Ml: 1078, naohG: 3.48, ph: 13.2 },
  ];
  for (const c of basinCases) {
    const { sol, ph } = r19(c.g, NA_H2O_BASIN_WATER_ML);
    check(
      `A1. Chậu 500 mL, mẩu ${c.g} g → H₂ ${c.h2Ml} mL, NaOH ${c.naohG} g, pH ≈ ${c.ph}`,
      approx(sol.products['h2'].ml ?? 0, c.h2Ml, 2) &&
        approx(sol.products['naoh'].grams, c.naohG, 0.02) &&
        approx(ph.phDisplay, c.ph, 0.05) &&
        sol.limitingId === 'na',
      `H₂=${sol.products['h2'].ml}, NaOH=${sol.products['naoh'].grams}, pH=${formatPhApprox(ph.phDisplay)}, limiting=${sol.limitingId}`,
    );
  }

  // Bảng 2 — đĩa Petri ~20 mL.
  const dishCases: Array<{ g: number; h2Ml: number; naohG: number; ph: number }> = [
    { g: 0.1, h2Ml: 54, naohG: 0.17, ph: 13.3 },
    { g: 0.2, h2Ml: 108, naohG: 0.35, ph: 13.6 },
  ];
  for (const c of dishCases) {
    const { sol, ph } = r19(c.g, NA_H2O_DISH_WATER_ML);
    check(
      `A2. Đĩa Petri 20 mL, mẩu ${c.g} g → H₂ ${c.h2Ml} mL, NaOH ${c.naohG} g, pH ≈ ${c.ph}`,
      approx(sol.products['h2'].ml ?? 0, c.h2Ml, 2) &&
        approx(sol.products['naoh'].grams, c.naohG, 0.02) &&
        approx(ph.phDisplay, c.ph, 0.05),
      `H₂=${sol.products['h2'].ml}, NaOH=${sol.products['naoh'].grams}, pH=${formatPhApprox(ph.phDisplay)}`,
    );
  }

  // Bảng 3 — ba trường hợp chất hết/chất dư (0,5 g Na).
  const waterExcess = r19(0.5, 500);
  check(
    'A3. Nước dư (chậu): 0,5 g Na → Na hết, nước dư 499,6 mL, H₂ 270 mL, NaOH 0,87 g, pH ≈ 12,6',
    waterExcess.sol.limitingId === 'na' &&
      approx((waterExcess.sol.excess['h2o']?.moles ?? 0) * 18, 499.6, 0.5) &&
      approx(waterExcess.sol.products['h2'].ml ?? 0, 270, 2),
    `limiting=${waterExcess.sol.limitingId}, nước dư=${((waterExcess.sol.excess['h2o']?.moles ?? 0) * 18).toFixed(1)} mL`,
  );
  const exact = r19(0.5, 0.39);
  check(
    'A4. Vừa đủ (lý thuyết): 0,5 g Na + 0,39 mL nước → không dư gì, H₂ 270 mL, NaOH 0,87 g',
    exact.sol.isExact &&
      approx(exact.sol.products['h2'].ml ?? 0, 270, 2) &&
      approx(exact.sol.products['naoh'].grams, 0.87, 0.02),
    `isExact=${exact.sol.isExact}`,
  );
  const naExcess = r19(0.5, 0.3);
  check(
    'A5. Na dư (giấy lọc thấm nước): 0,5 g Na + 0,3 mL nước → nước hết, Na dư 0,12 g, H₂ 207 mL, NaOH 0,67 g',
    naExcess.sol.limitingId === 'h2o' &&
      approx(naExcess.sol.excess['na']?.grams ?? 0, 0.12, 0.01) &&
      approx(naExcess.sol.products['h2'].ml ?? 0, 207, 2) &&
      approx(naExcess.sol.products['naoh'].grams, 0.67, 0.02),
    `limiting=${naExcess.sol.limitingId}, Na dư=${naExcess.sol.excess['na']?.grams}`,
  );

  // Nước phản ứng hết thì không hiển thị pH dung dịch (tránh kẹp pH về 14).
  const waterLeftMl = (naExcess.sol.excess['h2o']?.moles ?? 0) * 18;
  check(
    'A6. Nước hết hoàn toàn (0,3 mL): không còn nước để đo pH — engine tính pH bị kẹp về 14 nên thẻ kết quả phải ẩn pH',
    waterLeftMl <= 0.01 && naExcess.ph.phDisplay === 14,
    `nước còn=${waterLeftMl} mL, phDisplay=${naExcess.ph.phDisplay}`,
  );
  const basinWaterLeftMl = (waterExcess.sol.excess['h2o']?.moles ?? 0) * 18;
  check(
    'A7. Chậu 500 mL: nước còn ~499,6 mL sau phản ứng — thẻ kết quả HIỂN thị pH ước tính',
    basinWaterLeftMl > 400 && waterExcess.ph.testable,
    `nước còn=${basinWaterLeftMl.toFixed(1)} mL`,
  );

  // pH là ước tính 1 chữ số thập phân, theo baseProduct (OH⁻ từ sản phẩm NaOH).
  check(
    'A8. baseProduct: OH⁻ tính từ NaOH tạo thành (không phải chất dư) — 0,5 g Na / 500 mL → [OH⁻] = 0,043 M',
    approx(waterExcess.ph.ph, 12.6, 0.05),
    `pH=${formatPhApprox(waterExcess.ph.ph)}`,
  );
}

// ---------------------------------------------------------------------------
// B. Luồng cắt + cân (Tran quyết 19:24 +07) — KHÔNG có bảng nhập số gam
// ---------------------------------------------------------------------------
function testCutAndWeigh(): void {
  console.log('B. Cắt bằng dao (nhấn giữ + kéo) rồi cân trên cân điện tử:');

  check(
    'B1. Vị trí cắt quyết định khối lượng: 3,2 mm → 0,2 g; 8 mm → 0,5 g; 16 mm → 1,0 g; 32 mm → 2,0 g',
    approx(cutMassG(3.2), 0.2) &&
      approx(cutMassG(8), 0.5) &&
      approx(cutMassG(16), 1.0) &&
      approx(cutMassG(32), 2.0),
    `3,2mm=${cutMassG(3.2)}, 8mm=${cutMassG(8)}, 16mm=${cutMassG(16)}, 32mm=${cutMassG(32)}`,
  );
  check(
    'B2. Vị trí cắt ngược lại từ khối lượng mong muốn: 0,5 g ↔ 8 mm (cỡ hạt đậu)',
    approx(cutPositionForMassG(0.5), 8) && approx(cutPositionForMassG(2), 32),
  );

  // Cắt ở vị trí khác nhau cho khối lượng khác nhau.
  const sSmall = stateWeighed(3.2);
  const sStd = stateWeighed(8);
  const sBig = stateWeighed(16);
  check(
    'B3. Cắt ở 3,2 / 8 / 16 mm cho mẩu cân được 0,20 / 0,50 / 1,00 g',
    approx(selectedWeighedMassG(sSmall) ?? 0, 0.2) &&
      approx(selectedWeighedMassG(sStd) ?? 0, 0.5) &&
      approx(selectedWeighedMassG(sBig) ?? 0, 1.0),
    `nhỏ=${selectedWeighedMassG(sSmall)}, chuẩn=${selectedWeighedMassG(sStd)}, to=${selectedWeighedMassG(sBig)}`,
  );

  // Cân hiển thị đúng khối lượng đã cắt (cân 0,01 g — làm tròn 2 chữ số).
  const sOdd = stateWeighed(5.3);
  check(
    'B4. Cân hiển thị đúng khối lượng đã cắt: cắt 5,3 mm → 0,33 g (không làm tròn về cỡ chuẩn)',
    approx(selectedWeighedMassG(sOdd) ?? 0, 0.33, 0.005) &&
      sOdd.sodiumOnBalance,
    `cân=${selectedWeighedMassG(sOdd)}`,
  );

  // Thỏi natri ngắn dần sau mỗi lần cắt; cắt quá phần còn lại thì bị chặn.
  let s = initialNaH2OState();
  s = ppeOn(s);
  s = waterBasin(s);
  s = blockOnDish(s);
  s = run(s, { type: 'cut-sodium', cutPositionMm: 8 });
  check(
    'B5. Cắt 8 mm xong: thỏi còn 32 mm, đã cắt bỏ lớp oxit (mặt cắt mới trắng bạc)',
    approx(s.blockRemainingMm, 32) && s.oxideRemoved && s.cutPieces.length === 1,
    `còn=${s.blockRemainingMm} mm, pieces=${s.cutPieces.length}`,
  );
  s = run(s, { type: 'cut-sodium', cutPositionMm: 16 });
  check(
    'B6. Cắt thêm 16 mm: thỏi còn 16 mm, có 2 mẩu trên đĩa Petri để chọn',
    approx(s.blockRemainingMm, 16) && s.cutPieces.length === 2,
    `còn=${s.blockRemainingMm} mm, pieces=${s.cutPieces.length}`,
  );
  const overCut = runR(s, { type: 'cut-sodium', cutPositionMm: 20 });
  check(
    'B7. Cắt 20 mm khi thỏi chỉ còn 16 mm → bị chặn + gợi ý đúng, thỏi không đổi',
    !overCut.ok &&
      overCut.state.blockRemainingMm === 16 &&
      overCut.state.cutPieces.length === 2,
    overCut.hint,
  );

  // Chọn mẩu nào mình đã cắt (bấm chọn mẩu trên đĩa Petri).
  const pickSecond = runR(s, { type: 'select-piece', pieceId: 'piece-2' });
  check(
    'B8. Bấm chọn mẩu thứ 2 (~1,00 g) để dùng — mẩu đang chọn đổi theo',
    pickSecond.ok && pickSecond.state.selectedPieceId === 'piece-2',
    `selected=${pickSecond.state.selectedPieceId}`,
  );
  const pickMissing = runR(s, { type: 'select-piece', pieceId: 'piece-99' });
  check(
    'B9. Chọn mẩu không có trên đĩa → bị chặn + gợi ý cắt mẩu mới',
    !pickMissing.ok,
    pickMissing.hint,
  );

  // Cân khi chưa chọn mẩu / chưa cắt thì bị chặn.
  const noPiece = runR(ppeOn(initialNaH2OState()), {
    type: 'weigh-sodium',
    balanceReady: true,
  });
  check('B10. Cân khi chưa cắt mẩu nào → bị chặn + gợi ý cắt trước', !noPiece.ok);
  const noBalance = runR(stateWeighed(8), { type: 'weigh-sodium', balanceReady: false });
  check(
    'B11. Cân khi chưa đặt cân điện tử lên bàn → bị chặn (cần cân 500 g / 0,01 g)',
    !noBalance.ok,
    noBalance.hint,
  );

  // Ngưỡng khối lượng dùng chung với Na + Cl₂: > 1 g vàng, ≥ 2 g đỏ.
  check(
    'B12. Ngưỡng khối lượng: 0,5 g ok; 1,0 g ok; 1,25 g vàng; 2,0 g đỏ (cần xác nhận thẻ toàn màn hình)',
    massDangerLevel(0.5) === 'ok' &&
      massDangerLevel(1.0) === 'ok' &&
      massDangerLevel(1.25) === 'amber' &&
      massDangerLevel(2.0) === 'red',
  );
  const sAmber = stateWeighed(20);
  check(
    'B13. Mẩu 1,25 g đã cân → cảnh báo vàng "mẩu hơi nhiều" đang kích hoạt',
    activeAmberWarning(sAmber)?.id === 'na-too-much-amber',
    `warning=${activeAmberWarning(sAmber)?.id}`,
  );
  const sRed = stateWeighed(32);
  check(
    'B14. Mẩu 2,00 g đã cân → cần xác nhận thẻ cảnh báo toàn màn hình trước khi chạy',
    needsLargePieceConfirm(sRed) && massDangerLevel(selectedWeighedMassG(sRed)) === 'red',
  );
}

// ---------------------------------------------------------------------------
// C. Quy trình 8 bước đúng thứ tự + tiến trình phản ứng / nguội
// ---------------------------------------------------------------------------
function testStepOrder(): void {
  console.log('C. Quy trình 8 bước đúng thứ tự:');

  // Sai thứ tự thì không chạy + gợi ý đúng.
  const noPpe = runR(initialNaH2OState(), {
    type: 'add-water-basin',
    basinReady: true,
  });
  check('C1. Đổ nước khi chưa bật kính + găng → bị chặn', !noPpe.ok, noPpe.hint);
  const noWater = runR(ppeOn(initialNaH2OState()), {
    type: 'cut-sodium',
    cutPositionMm: 8,
  });
  check('C2. Cắt natri khi chưa lấy khối ra đĩa → bị chặn', !noWater.ok);
  const noCut = runR(ppeOn(initialNaH2OState()), {
    type: 'drop-sodium',
    target: 'basin',
    lampLit: false,
  });
  check('C3. Thả natri khi chưa cắt + cân → bị chặn', !noCut.ok, noCut.hint);

  // Đúng thứ tự thì bước tăng dần 0 → 8.
  let s = initialNaH2OState();
  check('C4. Bước đầu = 0 (chuẩn bị an toàn)', s.stepIndex === 0);
  s = ppeOn(s);
  check('C5. Bật kính + găng xong → bước 1 (chuẩn bị nước)', s.stepIndex === 1);
  s = waterBasin(s);
  check('C6. Đổ nước vào chậu xong → bước 2 (cắt + cân natri)', s.stepIndex === 2);
  s = blockOnDish(s);
  s = run(s, { type: 'cut-sodium', cutPositionMm: 8 });
  s = run(s, { type: 'blot-oil', toolsReady: true });
  s = run(s, { type: 'weigh-sodium', balanceReady: true });
  check('C7. Cắt + thấm dầu + cân xong → bước 3 (thả natri)', s.stepIndex === 3);
  s = run(s, { type: 'drop-sodium', target: 'basin', lampLit: false });
  check(
    'C8. Thả mẩu 0,5 g xong → bước 4 (quan sát), phản ứng chạy 10 s (mức vừa)',
    s.stepIndex === 4 && s.reactionRunning && s.reactionDurationSec === 10,
    `duration=${s.reactionDurationSec}s`,
  );

  // Tiến trình phản ứng theo tick; mẩu nhỏ 6 s, mẩu rất to 18 s.
  const small = stateReacting(3.2);
  check(
    'C9. Mẩu nhỏ 0,2 g → phản ứng 6 s (mức nhỏ: êm, không lửa)',
    small.reactionDurationSec === 6,
  );
  const veryLarge = stateWeighed(32);
  check(
    'C10. Mẩu 2,0 g chưa xác nhận thẻ cảnh báo → chưa thả được (cần xác nhận trước)',
    needsLargePieceConfirm(veryLarge) && !veryLarge.sodiumDropped,
  );
  let sVl = stateWeighed(32);
  const confirmVl = runR(sVl, { type: 'confirm-large-piece' });
  check('C10a. Xác nhận thẻ cảnh báo cho mẩu 2,0 g → được phép thả', confirmVl.ok);
  sVl = run(confirmVl.state, { type: 'drop-sodium', target: 'basin', lampLit: false });
  check(
    'C10b. Mẩu rất to 2,0 g → phản ứng 18 s (mức rất to)',
    sVl.reactionRunning && sVl.reactionDurationSec === 18,
    `duration=${sVl.reactionDurationSec}s`,
  );

  // Phản ứng xong → thử dung dịch → nguội → dọn dẹp.
  s = tickToDone(s);
  check(
    'C11. Hết 10 s → phản ứng xong (natri tan hết), bước 5 (thử dung dịch)',
    s.reactionDone && !s.reactionRunning && s.stepIndex === 5,
  );
  s = run(s, { type: 'add-phenolphthalein-after', ppBottleReady: true });
  check(
    'C12. Nhỏ phenolphthalein vào chậu sau phản ứng → nước hồng, bước 6 (để nguội)',
    s.ppAddedAfter && s.solutionTested && s.stepIndex === 6,
  );
  s = tickToCooled(s);
  check(
    `C13. Nguội sau ${NA_H2O_COOL_TARGET_SEC} s → bước 7 (dọn dẹp)`,
    s.cooled && s.stepIndex === 7,
    `coolSec=${s.coolSec}`,
  );
  s = run(s, { type: 'dispose-solution', destination: 'waste-container' });
  s = run(s, { type: 'close-sodium-cap' });
  s = run(s, { type: 'cleanup' });
  check(
    'C14. Thu dung dịch đúng chỗ + đậy nắp lọ + dọn dẹp → bước 8, thí nghiệm hoàn thành',
    s.cleanedUp && s.stepIndex === 8,
  );

  // Chế độ B: đĩa Petri + phenolphthalein (chuẩn SGK).
  let d = initialNaH2OState();
  d = ppeOn(d);
  d = waterDish(d);
  check(
    'C15. Chế độ B: thêm 20 mL nước + 2 giọt phenolphthalein → nước vẫn không màu, bước 2 xong',
    d.dishWaterMl === NA_H2O_DISH_WATER_ML && d.ppDrops === 2 && d.stepIndex === 2,
    `ppDrops=${d.ppDrops}`,
  );
  d = blockOnDish(d);
  d = run(d, { type: 'cut-sodium', cutPositionMm: 3.2 });
  d = run(d, { type: 'blot-oil', toolsReady: true });
  d = run(d, { type: 'weigh-sodium', balanceReady: true });
  d = run(d, { type: 'drop-sodium', target: 'dish', lampLit: false });
  check(
    'C16. Chế độ B: thả mẩu 0,2 g vào đĩa Petri → phản ứng chạy trong đĩa',
    d.reactionRunning && d.sodiumInVessel === 'dish',
  );
  d = tickToDone(d);
  check(
    'C17. Chế độ B: phản ứng xong → bước 6 (để nguội) vì thử dung dịch là tùy chọn ở chế độ B',
    d.reactionDone && d.stepIndex === 6,
    `step=${d.stepIndex}`,
  );
}

// ---------------------------------------------------------------------------
// D. 12 trường hợp sai/nguy hiểm (mục 3 spec)
// ---------------------------------------------------------------------------
function testDangers(): void {
  console.log('D. 12 trường hợp sai/nguy hiểm (7 đỏ + 5 vàng):');

  // #1 — mẩu ≥ 2 g chưa xác nhận (đỏ).
  const s2g = stateWeighed(32);
  const dropNoConfirm = runR(s2g, {
    type: 'drop-sodium',
    target: 'basin',
    lampLit: false,
  });
  check(
    'D1. #1 mẩu 2,0 g chưa xác nhận → thả bị chặn, gợi ý xác nhận thẻ cảnh báo toàn màn hình',
    !dropNoConfirm.ok && !dropNoConfirm.state.sodiumDropped,
    dropNoConfirm.hint,
  );
  let s2gRun = run(runR(s2g, { type: 'confirm-large-piece' }).state, {
    type: 'drop-sodium',
    target: 'basin',
    lampLit: false,
  });
  check(
    'D1a. #1 sau khi xác nhận → thả được, banner đỏ Ở LẠI trong lúc phản ứng dữ dội',
    s2gRun.reactionRunning &&
      activeRedDanger(s2gRun)?.id === 'na-too-much-red',
    `danger=${activeRedDanger(s2gRun)?.id}`,
  );
  s2gRun = tickToDone(s2gRun);
  check(
    'D1b. #1 phản ứng xong → banner đỏ tắt (mẩu đã tan hết)',
    activeRedDanger(s2gRun) === null,
  );

  // #2 — cầm trực tiếp natri bằng con trỏ chuột (đỏ).
  const bare = runR(initialNaH2OState(), { type: 'grab-sodium-bare-cursor' });
  check(
    'D2. #2 cầm trực tiếp natri → banner đỏ "Không được cầm trực tiếp natri"',
    activeRedDanger(bare.state)?.id === 'na-grab-bare-cursor',
  );
  const bareFixed = (() => {
    let s = bare.state;
    s = ppeOn(s);
    s = waterBasin(s);
    s = blockOnDish(s);
    s = run(s, { type: 'cut-sodium', cutPositionMm: 8 });
    s = run(s, { type: 'weigh-sodium', balanceReady: true });
    return s;
  })();
  check(
    'D2a. #2 dùng dao/kẹp đúng (cắt + cân mẩu) thì cảnh báo cầm trực tiếp tắt',
    activeRedDanger(bareFixed) === null,
    `danger=${activeRedDanger(bareFixed)?.id ?? 'null'}`,
  );

  // #3 — thả natri vào dụng cụ đậy kín (đỏ).
  const closed = runR(stateWeighed(8), {
    type: 'drop-sodium',
    target: 'closed',
    lampLit: false,
  });
  check(
    'D3. #3 thả vào dụng cụ đậy kín → bị chặn + banner đỏ "KHÔNG thả natri vào dụng cụ đậy kín"',
    !closed.ok && activeRedDanger(closed.state)?.id === 'closed-vessel',
  );
  const closedFixed = run(closed.state, { type: 'acknowledge-fix' });
  check(
    'D3a. #3 bấm "Tôi đã hiểu — sửa lại đúng" → cảnh báo tắt, thả vào chậu được',
    activeRedDanger(closedFixed) === null &&
      run(closedFixed, { type: 'drop-sodium', target: 'basin', lampLit: false })
        .reactionRunning,
  );

  // #4 — natri rơi ra ngoài chậu (đỏ, khóa thí nghiệm).
  const fellOut = runR(stateWeighed(8), { type: 'drop-sodium-outside' });
  check(
    'D4. #4 natri rơi ra ngoài → banner đỏ "DỪNG thí nghiệm, GỌI GIÁO VIÊN", thí nghiệm khóa',
    activeRedDanger(fellOut.state)?.id === 'na-fell-out' &&
      fellOut.state.sodiumFellOut,
  );
  const locked = runR(fellOut.state, { type: 'toggle-goggles' });
  check('D4a. #4 đang khóa → mọi thao tác khác đều bị chặn', !locked.ok, locked.hint);
  const reported = runR(fellOut.state, { type: 'report-teacher' });
  check(
    'D4b. #4 bấm "Đã báo giáo viên" → thí nghiệm làm lại từ đầu, hết khóa',
    !reported.state.sodiumFellOut &&
      reported.state.stepIndex === 0 &&
      reported.state.eventLog.some((e) => e.includes('Đã báo giáo viên')),
  );

  // #5 — bấm "Xem gần" khi mẩu to đang cháy (đỏ).
  const bigBurning = stateReacting(16);
  const zoomBig = runR(bigBurning, { type: 'zoom-close' });
  check(
    'D5. #5 bấm "Xem gần" khi mẩu 1,0 g đang cháy → bị chặn + banner đỏ "Đứng xa ra"',
    !zoomBig.ok && activeRedDanger(zoomBig.state)?.id === 'zoom-close-while-burning',
  );
  const smallBurning = stateReacting(8);
  const zoomSmall = runR(smallBurning, { type: 'zoom-close' });
  check(
    'D5a. #5 mẩu vừa 0,5 g đang phản ứng → "Xem gần" vẫn được (chỉ khóa khi mẩu to)',
    zoomSmall.ok,
    zoomSmall.hint,
  );

  // #6 — thả natri khi đèn cồn đang cháy ngay cạnh chậu (đỏ).
  const lampLit = runR(stateWeighed(8), {
    type: 'drop-sodium',
    target: 'basin',
    lampLit: true,
  });
  check(
    'D6. #6 đèn cồn đang cháy cạnh chậu → thả bị chặn + banner đỏ "Tắt đèn cồn / dời đèn ra xa"',
    !lampLit.ok && activeRedDanger(lampLit.state)?.id === 'lamp-lit-near',
  );
  const lampFixed = runR(lampLit.state, { type: 'acknowledge-fix' });
  check(
    'D6a. #6 dời đèn cồn ra xa (xác nhận sửa đúng) → cảnh báo tắt',
    activeRedDanger(lampFixed.state) === null,
  );

  // #7 — đổ dung dịch NaOH bừa bãi (đỏ).
  let disposed = tickToCooled(stateReacting(8));
  const wrongBench = runR(disposed, {
    type: 'dispose-solution',
    destination: 'bench',
  });
  check(
    'D7. #7 đổ dung dịch NaOH ra bàn → bị chặn + banner đỏ "Dung dịch NaOH ăn mòn"',
    !wrongBench.ok &&
      activeRedDanger(wrongBench.state)?.id === 'naoh-disposed-wrong',
  );
  const wrongSink = runR(disposed, {
    type: 'dispose-solution',
    destination: 'sink',
  });
  check('D7a. #7 đổ vào bồn rửa cũng bị chặn (mức đỏ)', !wrongSink.ok);
  disposed = run(disposed, {
    type: 'dispose-solution',
    destination: 'waste-container',
  });
  check(
    'D7b. #7 thu vào bình chứa chất thải → được, cảnh báo đỏ tắt',
    disposed.solutionDisposed && activeRedDanger(disposed) === null,
  );

  // #8 — tắt kính bảo hộ giữa chừng (vàng + tạm dừng).
  let midRun = stateReacting(8);
  midRun = run(midRun, { type: 'toggle-goggles' });
  check(
    'D8. #8 tắt kính giữa chừng → mô phỏng TẠM DỪNG + cảnh báo vàng',
    midRun.paused && activeAmberWarning(midRun)?.id === 'ppe-off-mid-run',
  );
  const progressPaused = midRun.reactionProgress;
  midRun = run(midRun, { type: 'tick', dtSec: 2 });
  check(
    'D8a. #8 đang tạm dừng → tick không làm tiến trình phản ứng tăng',
    midRun.reactionProgress === progressPaused,
    `progress=${midRun.reactionProgress}`,
  );
  midRun = run(midRun, { type: 'toggle-goggles' });
  check(
    'D8b. #8 bật lại kính → mô phỏng tiếp tục, cảnh báo vàng tắt',
    !midRun.paused && activeAmberWarning(midRun) === null,
  );

  // #9 — không thấm sạch dầu (vàng, phản ứng chạy yếu/không đều).
  const noBlot = stateReacting(8, { blot: false });
  check(
    'D9. #9 thả khi chưa thấm dầu → phản ứng vẫn chạy nhưng cảnh báo vàng "Chưa thấm sạch dầu"',
    noBlot.reactionRunning &&
      activeAmberWarning(noBlot)?.id === 'oil-not-blotted',
  );

  // #10 — lọ natri để mở nắp lâu (vàng).
  let capOpen = stateWeighed(8);
  capOpen = { ...capOpen, sodiumCapOpenSec: 25 };
  check(
    'D10. #10 lọ natri mở nắp 25 giây → cảnh báo vàng "Đậy kín lọ natri ngay"',
    resolveNaH2ODangers(capOpen).some((d) => d.id === 'na-jar-open-long'),
  );
  capOpen = run(capOpen, { type: 'close-sodium-cap' });
  check(
    'D10a. #10 đậy kín nắp lọ → cảnh báo tắt',
    !resolveNaH2ODangers(capOpen).some((d) => d.id === 'na-jar-open-long'),
  );

  // #11 — mẩu natri còn lớp oxit xỉn, không cắt bỏ (vàng).
  const uncut = runR(ppeOn(initialNaH2OState()), {
    type: 'select-piece',
    pieceId: 'block',
  });
  check(
    'D11. #11 thử dùng thỏi natri chưa cắt lớp oxit → bị chặn + gợi ý cắt bỏ lớp oxit',
    !uncut.ok && activeAmberWarning(uncut.state)?.id === 'oxide-not-removed',
    uncut.hint,
  );
  let cutFixed = uncut.state;
  cutFixed = waterBasin(cutFixed);
  cutFixed = blockOnDish(cutFixed);
  cutFixed = run(cutFixed, { type: 'cut-sodium', cutPositionMm: 8 });
  check(
    'D11a. #11 cắt bỏ lớp oxit (mặt cắt mới trắng bạc) → gợi ý tắt',
    !resolveNaH2ODangers(cutFixed).some((d) => d.id === 'oxide-not-removed'),
  );

  // #12 — hít khói trắng khi mẩu to đang phản ứng (vàng, không còn tủ hút).
  const smoky = stateReacting(16);
  check(
    'D12. #12 mẩu to (≥ 1 g) đang phản ứng → nhắc "Đứng lùi ra" (vàng, khói thoát ra phòng)',
    activeAmberWarning(smoky)?.id === 'smoke-inhale',
  );
  const smokyDone = tickToDone(smoky);
  check(
    'D12a. #12 phản ứng xong → cảnh báo khói tắt',
    activeAmberWarning(smokyDone)?.id !== 'smoke-inhale',
  );
  const smallSmoke = stateReacting(8);
  check(
    'D12b. #12 mẩu vừa 0,5 g → không có cảnh báo khói (chỉ nhắc khi chạy mẩu to)',
    activeAmberWarning(smallSmoke)?.id !== 'smoke-inhale',
  );

  // Đỏ ưu tiên hơn vàng khi cả hai cùng kích hoạt.
  const both = runR(stateWeighed(32), { type: 'grab-sodium-bare-cursor' });
  check(
    'D13. Mức đỏ ưu tiên hơn mức vàng khi cùng kích hoạt (cầm trực tiếp + mẩu 2 g)',
    activeRedDanger(both.state)?.level === 'red' &&
      activeRedDanger(both.state)?.id === 'na-grab-bare-cursor',
  );
}

// ---------------------------------------------------------------------------
// E. Chung sống với Na + Cl₂ (§2b)
// ---------------------------------------------------------------------------
function testCoexistence(): void {
  console.log('E. Chung sống với thí nghiệm Natri + Clo (§2b):');

  check(
    'E1. Định tuyến thả natri vào nước: Na + Cl₂ → nổ; Na + H₂O → phản ứng chạy; tự do → thẻ gợi ý',
    routeSodiumDrop('na-cl') === 'explode' &&
      routeSodiumDrop('na-h2o') === 'react' &&
      routeSodiumDrop('free') === 'suggest',
  );

  // Na + Cl₂ đang mở: thả natri vào nước → nổ đỏ (giữ nguyên, không sửa).
  const boom = naClReduce(initialNaClState(), { type: 'drop-sodium-in-water' });
  check(
    'E2. Na + Cl₂ đang mở: thả natri vào nước → NỔ đỏ (exploded = true, danger na-in-water)',
    boom.state.exploded &&
      activeNaClRedDanger(boom.state)?.id === 'na-in-water',
  );
  check(
    'E3. Liên kết chéo: gợi ý của trường hợp đỏ na-in-water có dòng "Mở thí nghiệm Natri + Nước"',
    NA_CL_DANGERS['na-in-water'].fix.includes('mở thí nghiệm Natri + Nước'),
    NA_CL_DANGERS['na-in-water'].fix,
  );

  // Na + H₂O đang mở: thả natri vào nước là bước ĐÚNG → phản ứng chạy.
  const reacting = stateReacting(8);
  check(
    'E4. Na + H₂O đang mở: thả natri vào nước → phản ứng chạy, KHÔNG nổ',
    reacting.reactionRunning && !reacting.sodiumFellOut,
  );

  // Hai thí nghiệm dùng chung ngưỡng khối lượng nhưng xử lý khác nhau.
  check(
    'E5. Ngưỡng dùng chung: mẩu 2 g ở Na + Cl₂ bị chặn không cho gắp; ở Na + H₂O được chạy sau xác nhận',
    (() => {
      let nc = initialNaClState();
      nc = naClReduce(nc, { type: 'toggle-ppe' }).state;
      nc = naClReduce(nc, { type: 'open-sodium-cap' }).state;
      nc = naClReduce(nc, { type: 'choose-mass', massG: 2 }).state;
      const take = naClReduce(nc, { type: 'take-sodium', toolsReady: true });
      const naH2O = runR(stateWeighed(32), { type: 'confirm-large-piece' });
      return (
        !take.ok && naH2O.ok && needsLargePieceConfirm(naH2O.state) === false
      );
    })(),
  );
}

// ---------------------------------------------------------------------------
// F. Chuyển chế độ chậu ↔ đĩa Petri, làm mẩu tiếp theo, reset thí nghiệm
// ---------------------------------------------------------------------------
function testModesAndReset(): void {
  console.log('F. Chuyển chế độ, làm mẩu tiếp theo, reset:');

  // Chuyển chế độ trước khi thả thì được, sau khi thả thì khóa.
  let s = initialNaH2OState();
  s = ppeOn(s);
  s = run(s, { type: 'set-mode', mode: 'dish' });
  check(
    'F1. Chuyển sang chế độ B (đĩa Petri) trước khi thả → được',
    s.mode === 'dish',
  );
  s = run(s, { type: 'set-mode', mode: 'basin' });
  check('F1a. Chuyển lại chế độ A (chậu nước) → được', s.mode === 'basin');
  const reacting = stateReacting(8);
  const lockedMode = runR(reacting, { type: 'set-mode', mode: 'dish' });
  check(
    'F2. Đã thả natri rồi thì không đổi chế độ nữa',
    !lockedMode.ok && lockedMode.state.mode === 'basin',
    lockedMode.hint,
  );

  // Đổi chế độ không làm mất nước đã chuẩn bị của chế độ kia.
  let m = initialNaH2OState();
  m = ppeOn(m);
  m = waterBasin(m);
  m = run(m, { type: 'set-mode', mode: 'dish' });
  m = run(m, {
    type: 'add-water-dish',
    dishReady: true,
    washBottleReady: true,
  });
  check(
    'F3. Chuyển chế độ giữ nguyên nước đã chuẩn bị: chậu 500 mL + đĩa 20 mL đều còn',
    m.basinWaterMl === NA_H2O_BASIN_WATER_ML &&
      m.dishWaterMl === NA_H2O_DISH_WATER_ML,
  );

  // Làm mẩu tiếp theo (so sánh 3 cỡ): thay nước mới, giữ mẩu đã cắt + bảo hộ.
  let multi = stateReacting(3.2);
  multi = tickToDone(multi);
  // Cắt thêm 2 mẩu nữa trước khi làm mẩu tiếp theo (để so sánh 3 cỡ).
  multi = run(multi, { type: 'cut-sodium', cutPositionMm: 8 });
  multi = run(multi, { type: 'cut-sodium', cutPositionMm: 16 });
  const next = runR(multi, { type: 'next-piece' });
  check(
    'F4. Làm mẩu tiếp theo: phản ứng reset sạch, nước chậu thay mới 500 mL',
    next.ok &&
      !next.state.reactionDone &&
      !next.state.sodiumDropped &&
      next.state.basinWaterMl === NA_H2O_BASIN_WATER_ML &&
      next.state.droppedMassG === null,
  );
  check(
    'F4a. Làm mẩu tiếp theo: giữ lại bảo hộ + 2 mẩu đã cắt còn lại để so sánh',
    next.state.gogglesOn &&
      next.state.glovesOn &&
      next.state.cutPieces.length === 2,
    `pieces=${next.state.cutPieces.length}`,
  );
  const second = run(next.state, { type: 'select-piece', pieceId: 'piece-2' });
  const secondWeighed = run(second, { type: 'weigh-sodium', balanceReady: true });
  const secondDropped = run(secondWeighed, {
    type: 'drop-sodium',
    target: 'basin',
    lampLit: false,
  });
  check(
    'F4b. Mẩu thứ 2 (0,50 g) thả được sau khi thay nước — so sánh 3 cỡ mẩu',
    secondDropped.reactionRunning && secondDropped.droppedMassG === 0.5,
    `mass=${secondDropped.droppedMassG}`,
  );

  // Reset: cảnh báo + dung dịch + mẩu natri reset sạch, không rò sang chế độ kia.
  let done = tickToCooled(stateReacting(16));
  done = run(done, { type: 'dispose-solution', destination: 'waste-container' });
  const reset = runR(done, { type: 'reset' });
  check(
    'F5. Reset: bước về 0, nước chậu/đĩa về 0, mẩu natri + mẩu đã thả đều sạch',
    reset.state.stepIndex === 0 &&
      reset.state.basinWaterMl === 0 &&
      reset.state.dishWaterMl === 0 &&
      reset.state.cutPieces.length === 0 &&
      reset.state.droppedMassG === null &&
      !reset.state.reactionDone &&
      !reset.state.cleanedUp,
  );
  check(
    'F5a. Reset: không còn cảnh báo đỏ/vàng nào đang kích hoạt',
    activeRedDanger(reset.state) === null &&
      activeAmberWarning(reset.state) === null,
  );
  check(
    'F5b. Reset: nhật ký sự kiện VẪN LƯU (để học tập / xem lại sau) + có mốc làm lại',
    reset.state.eventLog.length > 0 &&
      reset.state.eventLog.some((e) => e.includes('Làm lại thí nghiệm')),
    `log=${reset.state.eventLog.length} mục`,
  );
  // Sau reset, chuyển sang chế độ B thì đĩa sạch (không rò nước chậu cũ).
  let afterReset = run(reset.state, { type: 'set-mode', mode: 'dish' });
  check(
    'F6. Sau reset chuyển sang chế độ B: đĩa Petri chưa có nước, chưa nhỏ phenolphthalein',
    afterReset.dishWaterMl === 0 && afterReset.ppDrops === 0,
  );

  // F8. Đổi chế độ A→B sau khi cắt + cân: GIỮ tiến độ (lỗi Preview
  // 03/12 — đổi sang B thấy bước lùi về 2 mà không biết mẩu đã cắt/cân
  // vẫn còn). Quyết định: set-mode chỉ đổi s.mode, không reset gì;
  // chỉ nước của chế độ mới là chưa chuẩn bị — học sinh chỉ cần chuẩn
  // bị nước đĩa, không cắt/cân lại.
  let kept = stateWeighed(8); // chế độ A: nước chậu 500 mL + mẩu 0,5 g đã cân
  const keptPieceId = kept.cutPieces[0]?.id ?? '';
  kept = run(kept, { type: 'set-mode', mode: 'dish' });
  check(
    'F8. Đổi A→B sau khi cắt + cân: mẩu đã cắt + cân và nước chậu vẫn còn',
    kept.mode === 'dish' &&
      kept.sodiumWeighed &&
      kept.cutPieces.length === 1 &&
      kept.cutPieces[0].id === keptPieceId &&
      kept.basinWaterMl === NA_H2O_BASIN_WATER_ML &&
      kept.dishWaterMl === 0,
    `pieces=${kept.cutPieces.length} basin=${kept.basinWaterMl} dish=${kept.dishWaterMl}`,
  );
  check(
    'F8a. Đổi A→B: bước hiện về bước chuẩn bị nước đĩa (chỉ nước đĩa là chưa xong)',
    computeNaH2OStepIndex(kept) === 1,
    `step=${computeNaH2OStepIndex(kept)}`,
  );
  kept = run(kept, {
    type: 'add-water-dish',
    dishReady: true,
    washBottleReady: true,
  });
  kept = run(kept, { type: 'add-phenolphthalein', ppBottleReady: true });
  kept = run(kept, { type: 'add-phenolphthalein', ppBottleReady: true });
  check(
    'F8b. Chuẩn bị xong nước đĩa + phenolphthalein: tới thẳng bước thả mẩu, KHÔNG cần cắt/cân lại',
    computeNaH2OStepIndex(kept) === 3 &&
      kept.sodiumWeighed &&
      kept.cutPieces[0].id === keptPieceId,
    `step=${computeNaH2OStepIndex(kept)}`,
  );
  const keptDropped = run(kept, {
    type: 'drop-sodium',
    target: 'dish',
    lampLit: false,
  });
  check(
    'F8c. Mẩu đã cân ở chế độ A thả được ngay ở chế độ B (0,5 g)',
    keptDropped.reactionRunning && keptDropped.droppedMassG === 0.5,
    `mass=${keptDropped.droppedMassG}`,
  );
  // Chiều ngược B→A cũng giữ nguyên.
  let keptBack = stateWeighed(8, 'dish');
  const keptBackPieceId = keptBack.cutPieces[0]?.id ?? '';
  keptBack = run(keptBack, { type: 'set-mode', mode: 'basin' });
  check(
    'F8d. Đổi B→A sau khi cắt + cân: mẩu đã cắt + cân và nước đĩa vẫn còn',
    keptBack.mode === 'basin' &&
      keptBack.sodiumWeighed &&
      keptBack.cutPieces.length === 1 &&
      keptBack.cutPieces[0].id === keptBackPieceId &&
      keptBack.dishWaterMl === NA_H2O_DISH_WATER_ML &&
      keptBack.basinWaterMl === 0,
    `pieces=${keptBack.cutPieces.length} basin=${keptBack.basinWaterMl} dish=${keptBack.dishWaterMl}`,
  );

  // Mapping instanceState đi-về (đĩa Petri lưu/tải dự án).
  const st = stateWeighed(8);
  const patch = naH2OInstancePatchFromState(st);
  const back = naH2OStateFromInstance(patch, 0);
  check(
    'F7. instanceState đi-về: bước, chế độ, mẩu đã cân, thỏi còn lại đều khớp',
    back.stepIndex === st.stepIndex &&
      back.mode === st.mode &&
      approx(selectedWeighedMassG(back) ?? 0, 0.5) &&
      approx(back.blockRemainingMm, st.blockRemainingMm) &&
      back.cutPieces.length === st.cutPieces.length,
    `step=${back.stepIndex}, mass=${selectedWeighedMassG(back)}, còn=${back.blockRemainingMm}mm`,
  );
}

// ---------------------------------------------------------------------------
// G. Model 3D + catalog + danger store
// ---------------------------------------------------------------------------
function testIntegration(): void {
  console.log('G. Model 3D + catalog + animation + danger store:');

  check(
    'G1. Catalog có đúng 119 mục (106 thiết bị + 13 mẫu vật)',
    MOCK_EQUIPMENT_ASSETS.length === 119 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 106 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen').length === 13,
    `count=${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  const NEW_ITEMS = [
    { assetId: 'OL3D-EQP-GBS-0001', archetype: 'glass-basin', slug: 'chau-thuy-tinh-lon-500ml' },
    { assetId: 'OL3D-EQP-PD-0001', archetype: 'petri-dish', slug: 'dia-petri-thuy-tinh' },
    { assetId: 'OL3D-EQP-PP-0001', archetype: 'phenolphthalein-bottle', slug: 'lo-phenolphthalein-30ml' },
  ] as const;
  for (const item of NEW_ITEMS) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    check(
      `G2. Catalog có ${item.assetId} (archetype ${item.archetype}, slug ${item.slug})`,
      asset?.geometry.proceduralArchetype === item.archetype &&
        asset?.slug === item.slug,
      `arch=${asset?.geometry.proceduralArchetype}, slug=${asset?.slug}`,
    );
  }
  check(
    'G3. Dùng chung đồ cũ: lọ natri, dao cắt natri, kẹp gắp dài, cân điện tử vẫn còn (bình tia đã gỡ)',
    MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-NA') &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-KNF-0001') &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-TON-0001') &&
      MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-BAL-0001') &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-WSB-0001'),
  );
  check(
    'G4. Giấy thấm / khay nhựa KHÔNG phải món catalog riêng (chỉ là mặt phẳng trực quan)',
    !MOCK_EQUIPMENT_ASSETS.some((a) => a.slug.includes('giay-tham')) &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.slug.includes('khay-nhua')),
  );

  // Từng model dựng được qua buildProceduralEquipmentGroup (đường đi thật của app).
  for (const item of NEW_ITEMS) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    if (!asset) continue;
    const group = buildProceduralEquipmentGroup(asset, false);
    check(
      `G5. Catalog → buildProceduralEquipmentGroup dựng đúng ${item.assetId}`,
      group.getObjectByName(item.archetype) !== undefined,
    );
  }

  // Chậu thủy tinh: mặt nước, viên natri, lửa, khói, lớp nước đục.
  const basin = buildGlassBasinModel();
  check(
    'G6. Chậu thủy tinh: basin_wall + basin_water + sodium_ball + flame + smoke_0 + basin_water_milky',
    basin.getObjectByName('basin_wall') !== undefined &&
      basin.getObjectByName('basin_water') !== undefined &&
      basin.getObjectByName('sodium_ball') !== undefined &&
      basin.getObjectByName('flame') !== undefined &&
      basin.getObjectByName('smoke_0') !== undefined &&
      basin.getObjectByName('basin_water_milky') !== undefined,
  );
  const basinReacting = stateReacting(16);
  applyNaH2OBasinState(basin, basinReacting);
  check(
    'G7. Chậu khi mẩu to đang phản ứng: nước + viên natri + lửa + khói + nước đục đều hiện',
    (basin.getObjectByName('basin_water')?.visible ?? false) &&
      (basin.getObjectByName('sodium_ball')?.visible ?? false) &&
      (basin.getObjectByName('flame')?.visible ?? false) &&
      (basin.getObjectByName('smoke_0')?.visible ?? false) &&
      (basin.getObjectByName('basin_water_milky')?.visible ?? false),
  );
  const basinSmall = stateReacting(3.2);
  applyNaH2OBasinState(basin, basinSmall);
  check(
    'G8. Chậu khi mẩu nhỏ đang phản ứng: viên natri hiện, KHÔNG lửa, KHÔNG khói, KHÔNG nước đục',
    (basin.getObjectByName('sodium_ball')?.visible ?? false) &&
      !(basin.getObjectByName('flame')?.visible ?? true) &&
      !(basin.getObjectByName('smoke_0')?.visible ?? true) &&
      !(basin.getObjectByName('basin_water_milky')?.visible ?? true),
  );

  // Đĩa Petri: đĩa lớn + đĩa nhỏ + khối natri + mẩu đã cắt + vệt hồng.
  const dish = buildPetriDishModel();
  check(
    'G9. Đĩa Petri: dish_wall + dish_water + pink_trail + sodium_block + cut_piece_0 + small_dish_group',
    dish.getObjectByName('dish_wall') !== undefined &&
      dish.getObjectByName('dish_water') !== undefined &&
      dish.getObjectByName('pink_trail') !== undefined &&
      dish.getObjectByName('sodium_block') !== undefined &&
      dish.getObjectByName('cut_piece_0') !== undefined &&
      dish.getObjectByName('small_dish_group') !== undefined,
  );
  const dishCut = stateWeighed(8, 'dish');
  applyNaH2ODishState(dish, dishCut);
  check(
    'G10. Đĩa khi đã cắt + cân: khối natri ngắn còn 32/40 mm, mẩu đã cắt hiện trên đĩa nhỏ',
    (dish.getObjectByName('sodium_block')?.visible ?? false) &&
      (dish.getObjectByName('cut_piece_0')?.visible ?? false),
  );
  const dishReacting = stateReacting(3.2, { mode: 'dish' });
  applyNaH2ODishState(dish, dishReacting);
  check(
    'G11. Đĩa khi đang phản ứng (chế độ B): vệt hồng phenolphthalein hiện và nở dần',
    (dish.getObjectByName('pink_trail')?.visible ?? false) &&
      (dish.getObjectByName('dish_water')?.visible ?? false),
  );

  // Lọ phenolphthalein: thân lọ + dung dịch + ống nhỏ giọt + nhãn CÓ CHỮ
  // (label/band đều có CanvasTexture, mặt trước hướng +Z).
  const pp = buildPhenolphthaleinBottleModel();
  const ppLabel = pp.getObjectByName('label') as THREE.Mesh | undefined;
  const ppBand = pp.getObjectByName('flammable_band') as THREE.Mesh | undefined;
  check(
    'G12. Lọ phenolphthalein: pp_body + pp_liquid + dropper + nhãn có chữ (label/band có map, mặt trước hướng +Z)',
    pp.getObjectByName('pp_body') !== undefined &&
      pp.getObjectByName('pp_liquid') !== undefined &&
      pp.getObjectByName('dropper') !== undefined &&
      ppLabel !== undefined &&
      ((ppLabel.material as THREE.MeshStandardMaterial).map ?? null) !== null &&
      ppLabel.rotation.y === Math.PI &&
      ppBand !== undefined &&
      ((ppBand.material as THREE.MeshStandardMaterial).map ?? null) !== null &&
      ppBand.rotation.y === Math.PI,
  );

  // Hoạt hình: viên natri chạy trên mặt nước, lửa nhấp nháy, khói bốc lên.
  const animBasin = buildGlassBasinModel();
  applyNaH2OBasinState(animBasin, basinReacting);
  const stepped = stepNaH2OAnimation(animBasin, basinReacting, 0.016, 1.5);
  const ball = animBasin.getObjectByName('sodium_ball');
  check(
    'G13. stepNaH2OAnimation khi đang phản ứng: trả true + viên natri di chuyển trên mặt nước',
    stepped && ball !== undefined && (ball.position.x !== 0 || ball.position.z !== 0),
    `ball=(${ball?.position.x.toFixed(3)}, ${ball?.position.z.toFixed(3)})`,
  );
  const idle = stepNaH2OAnimation(animBasin, initialNaH2OState(), 0.016, 1.5);
  check('G14. stepNaH2OAnimation khi không phản ứng: trả false (không cần vẽ thêm)', !idle);

  // Mức hiển thị định tính (không dùng effectScale tuyến tính).
  check(
    'G15. Mức hiển thị cố định theo cỡ mẩu: 0,2 g nhỏ; 0,5 g vừa; 1,0 g to; 2,0 g rất to',
    visualLevelForMass(0.2) === 'small' &&
      visualLevelForMass(0.5) === 'medium' &&
      visualLevelForMass(1.0) === 'large' &&
      visualLevelForMass(2.0) === 'very-large',
  );

  // Danger store riêng (tách khỏi naClDangerStore).
  check(
    'G16. Danger store ban đầu: không cảnh báo đỏ/vàng',
    getNaH2ODangerSnapshot().danger === null &&
      getNaH2ODangerSnapshot().warning === null,
  );
  const red = activeRedDanger(run(initialNaH2OState(), { type: 'grab-sodium-bare-cursor' }));
  const amber = activeAmberWarning(stateWeighed(20));
  setNaH2OAlerts(red, amber);
  check(
    'G17. setNaH2OAlerts: store giữ đúng cảnh báo đỏ + vàng',
    getNaH2ODangerSnapshot().danger?.id === 'na-grab-bare-cursor' &&
      getNaH2ODangerSnapshot().warning?.id === 'na-too-much-amber',
  );
  clearNaH2OAlerts();
  check(
    'G18. clearNaH2OAlerts: store sạch',
    getNaH2ODangerSnapshot().danger === null &&
      getNaH2ODangerSnapshot().warning === null,
  );

  // Instance giả cho apply (đường đi qua instanceState như viewport).
  const inst = fakeInstance({
    naH2OBasinWaterMl: 500,
    naH2OReactionRunning: true,
    naH2OReactionProgress: 0.5,
    naH2ODroppedMassG: 1.0,
    naH2OSodiumInVessel: 'basin',
  });
  const fromInst = naH2OStateFromInstance(inst.instanceState, 0);
  check(
    'G19. naH2OStateFromInstance đọc đúng trạng thái từ instanceState của đĩa Petri',
    fromInst.basinWaterMl === 500 &&
      fromInst.reactionRunning &&
      fromInst.droppedMassG === 1.0,
  );
}

testStoichiometry();
testCutAndWeigh();
testStepOrder();
testDangers();
testCoexistence();
testModesAndReset();
testIntegration();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
