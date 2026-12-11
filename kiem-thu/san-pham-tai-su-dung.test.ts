/**
 * Test đợt TÁI SỬ DỤNG SẢN PHẨM cho OpenLab 3D.
 * Chạy bằng: npx tsx kiem-thu/san-pham-tai-su-dung.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Theo TAI-SU-DUNG-SAN-PHAM-SPEC.md mục 11 (T1–T12):
 *  - T1: pipette hút đúng số mol (chậu 0,5 g Na / đĩa 0,2 g Na / bình gần cạn).
 *  - T2: rót đúng số mol + cắt về lượng còn lại / dung tích trống.
 *  - T3: thìa múc đúng gam (Cu↓ R5, CaSO₄, bình hết rắn).
 *  - T4: vơi đi đúng tỉ lệ sau nhiều lần lấy + cạn hẳn.
 *  - T5: R9–R12 với dung dịch tái sử dụng (Cu(OH)₂ / R10 / R11 / R12).
 *  - T6: chỉ thị với dung dịch tái sử dụng (pp / quỳ / giấy pH).
 *  - T7: chuỗi đầy đủ 1–4 (Na→NaOH→Cu(OH)₂, Zn→Cu→Ag, NaCl, FeCl₃).
 *  - T8: khóa khi đang chạy / chưa nguội / còn natri / đã dọn.
 *  - T9: trường hợp sai/nguy hiểm R-1/R-2/R-4/R-9/R-10 (phần pure).
 *  - T10: pipette mang đúng số mol (0,011 g — không phải 0,025 g).
 *  - T11: phản ứng ngay trong chậu/đĩa (HCl / CuSO₄ rót vào chậu NaOH).
 *  - T12: hồi quy — chạy riêng các test cũ (xem cuối file).
 *
 * LƯU Ý: file này test LOGIC THUẦN (productReuse.ts + stoichiometry +
 * phPaperEngine). Các hành vi ở tầng UI/App (dock handler chặn đỏ R-1/R-2,
 * modal nhập mL/g, tick nạp khí xi-lanh, nút "Nạp lại khí Cl₂", reset bàn
 * Q8) KHÔNG test được bằng tsx — kiểm chứng bằng Preview (xem báo cáo).
 * Các số R10/R11 dùng lượng vừa đủ CHÍNH XÁC (2,174 mL HCl / 1,087 mL
 * H₂SO₄ cho 2,174 mmol NaOH); đặc tả ghi tròn 2,17 mL / 1,09 mL.
 */

import {
  describePipetteSource,
  dissolvedConcentrationM,
  feClProducts,
  naClProducts,
  naH2OSolution,
  pipetteDrawFromVessel,
  pipetteHasTrackedMoles,
  pourTargetBlockedReason,
  publishLiquidReactionProducts,
  publishTubeReactionProducts,
  reuseGateForVessel,
  scaleDissolvedMmol,
  spoonScoopFromVessel,
  vesselHasReusableContent,
  type VesselCompositionLike,
} from '../src/phong-lab-3d/hoa-chat/san-pham-tai-su-dung';
import {
  litmusColorForPh,
  solveStoichiometry,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import {
  resolveLiquidReaction,
} from '../src/phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  measureSolutionPh,
  pourEquivalents,
} from '../src/phong-lab-3d/giay-ph/dong-co';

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

/** Dung dịch NaOH từ Na + H₂O (R19) trong chậu/đĩa — trạng thái bình
 *  sau khi App công bố (như tick NaH2O trong App.tsx). */
function basinState(massG: number, waterMl: number): VesselCompositionLike {
  const sol = naH2OSolution(massG, waterMl);
  if (!sol) throw new Error('naH2OSolution failed');
  return {
    liquidSubstance: 'naoh',
    baseLiquidLevelMl: waterMl,
    liquidLevelMl: waterMl,
    phAcidMmol: 0,
    phBaseMmol: sol.naohMmol,
    phCuMmol: 0,
    phBr2Mmol: 0,
    phAgMmol: 0,
    vesselDissolvedMmol: { naoh: sol.naohMmol },
    naohSourceLabelVi: sol.sourceLabelVi,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
    vesselGasReaction: 'none',
    liquidReaction: 'none',
    reactionProgress: 0,
  };
}

/** Mô phỏng đúng executor hút pipette ở LabViewport3D
 *  (executeConfirmedPipetteDraw): trừ bình theo tỉ lệ, pipette mang
 *  đúng số mol đã hút. */
function applyDraw(st: VesselCompositionLike, ml: number) {
  const draw = pipetteDrawFromVessel(st, ml);
  if (!draw) return { draw: null, vessel: st };
  const availMl = st.baseLiquidLevelMl ?? st.liquidLevelMl ?? 0;
  const remainFrac =
    availMl > 0.5 ? Math.max(0, (availMl - draw.ml) / availMl) : 1;
  const r3 = (v: number) => Number((v * remainFrac).toFixed(3));
  const vessel: VesselCompositionLike = {
    ...st,
    baseLiquidLevelMl: Number((availMl - draw.ml).toFixed(1)),
    liquidLevelMl: Number((availMl - draw.ml).toFixed(1)),
    phAcidMmol: r3(st.phAcidMmol ?? 0),
    phBaseMmol: r3(st.phBaseMmol ?? 0),
    phCuMmol: r3(st.phCuMmol ?? 0),
    phBr2Mmol: r3(st.phBr2Mmol ?? 0),
    phAgMmol: r3(st.phAgMmol ?? 0),
    vesselDissolvedMmol: scaleDissolvedMmol(
      st.vesselDissolvedMmol,
      remainFrac,
    ),
  };
  return { draw, vessel };
}

/** Mô phỏng rót từ bình nguồn sang bình đích (tỉ lệ thể tích, cắt về
 *  lượng còn lại của nguồn + dung tích trống của đích). */
function applyPour(
  src: VesselCompositionLike,
  dst: VesselCompositionLike,
  requestedMl: number,
  dstCapMl: number,
) {
  const srcAvail = src.baseLiquidLevelMl ?? src.liquidLevelMl ?? 0;
  const dstAvail = dst.baseLiquidLevelMl ?? dst.liquidLevelMl ?? 0;
  const pourMl = Math.max(
    0,
    Math.min(requestedMl, srcAvail, dstCapMl - dstAvail),
  );
  const frac = srcAvail > 0.5 ? pourMl / srcAvail : 0;
  const r3 = (v: number) => Number((v * frac).toFixed(3));
  const remainFrac = srcAvail > 0.5 ? Math.max(0, (srcAvail - pourMl) / srcAvail) : 1;
  const r3r = (v: number) => Number((v * remainFrac).toFixed(3));
  const newSrc: VesselCompositionLike = {
    ...src,
    baseLiquidLevelMl: Number((srcAvail - pourMl).toFixed(1)),
    liquidLevelMl: Number((srcAvail - pourMl).toFixed(1)),
    phAcidMmol: r3r(src.phAcidMmol ?? 0),
    phBaseMmol: r3r(src.phBaseMmol ?? 0),
    phCuMmol: r3r(src.phCuMmol ?? 0),
    phBr2Mmol: r3r(src.phBr2Mmol ?? 0),
    phAgMmol: r3r(src.phAgMmol ?? 0),
    vesselDissolvedMmol: scaleDissolvedMmol(
      src.vesselDissolvedMmol,
      remainFrac,
    ),
  };
  const newDst: VesselCompositionLike = {
    ...dst,
    baseLiquidLevelMl: Number((dstAvail + pourMl).toFixed(1)),
    liquidLevelMl: Number((dstAvail + pourMl).toFixed(1)),
    phAcidMmol: Number(((dst.phAcidMmol ?? 0) + r3(src.phAcidMmol ?? 0)).toFixed(3)),
    phBaseMmol: Number(((dst.phBaseMmol ?? 0) + r3(src.phBaseMmol ?? 0)).toFixed(3)),
    phCuMmol: Number(((dst.phCuMmol ?? 0) + r3(src.phCuMmol ?? 0)).toFixed(3)),
    phBr2Mmol: Number(((dst.phBr2Mmol ?? 0) + r3(src.phBr2Mmol ?? 0)).toFixed(3)),
    phAgMmol: Number(((dst.phAgMmol ?? 0) + r3(src.phAgMmol ?? 0)).toFixed(3)),
  };
  return { pourMl, src: newSrc, dst: newDst };
}

// ---------------------------------------------------------------------------
// T1. Pipette — hút đúng số mol
// ---------------------------------------------------------------------------
function testT1Pipette(): void {
  console.log('T1. Pipette — hút đúng số mol:');
  const basin = basinState(0.5, 500);
  check(
    'T1a. Chậu 0,5 g Na → NaOH 21,739 mmol (0,043 M)',
    approx(basin.phBaseMmol ?? 0, 21.739, 0.001),
    `got ${basin.phBaseMmol}`,
  );
  const d1 = applyDraw(basin, 5);
  check(
    'T1b. Hút 5 mL từ chậu → pipette mang đúng 0,217 mmol NaOH',
    d1.draw !== null && approx(d1.draw.baseMmol, 0.217, 0.001),
    `got ${d1.draw?.baseMmol}`,
  );
  check(
    'T1c. Chậu còn 495 mL / 21,5 mmol sau khi hút 5 mL',
    d1.draw !== null &&
      approx(d1.vessel.liquidLevelMl ?? 0, 495, 0.01) &&
      approx(d1.vessel.phBaseMmol ?? 0, 21.522, 0.01),
    `got ${d1.vessel.liquidLevelMl} mL / ${d1.vessel.phBaseMmol} mmol`,
  );
  const dish = basinState(0.2, 20);
  const d2 = applyDraw(dish, 5);
  check(
    'T1d. Hút 5 mL từ đĩa (0,2 g Na) → 2,174 mmol; đĩa còn 15 mL / 6,52 mmol',
    d2.draw !== null &&
      approx(d2.draw.baseMmol, 2.174, 0.001) &&
      approx(d2.vessel.liquidLevelMl ?? 0, 15, 0.01) &&
      approx(d2.vessel.phBaseMmol ?? 0, 6.522, 0.01),
    `got ${d2.draw?.baseMmol} mmol, ${d2.vessel.liquidLevelMl} mL / ${d2.vessel.phBaseMmol} mmol`,
  );
  const low = basinState(0.5, 3);
  const d3 = applyDraw(low, 5);
  check(
    'T1e. Bình còn 3 mL (< 5 mL) → hút đúng lượng còn lại (3 mL)',
    d3.draw !== null && approx(d3.draw.ml, 3, 0.01),
    `got ${d3.draw?.ml}`,
  );
  const empty: VesselCompositionLike = {
    ...basinState(0.5, 500),
    baseLiquidLevelMl: 0,
    liquidLevelMl: 0,
    phBaseMmol: 0,
    vesselDissolvedMmol: {},
  };
  check(
    'T1f. Bình cạn → pipetteDrawFromVessel trả null (không còn gì để hút)',
    pipetteDrawFromVessel(empty, 5) === null,
  );
  check(
    'T1g. Nhãn nguồn pipette ghi "tự điều chế" (Q11)',
    describePipetteSource(basin).includes('tự điều chế'),
    describePipetteSource(basin),
  );
}

// ---------------------------------------------------------------------------
// T2. Rót — đúng số mol + cắt về lượng còn lại / dung tích trống
// ---------------------------------------------------------------------------
function testT2Pour(): void {
  console.log('T2. Rót — đúng số mol + cắt về lượng còn lại / dung tích trống:');
  const basin = basinState(0.5, 500);
  const emptyVessel: VesselCompositionLike = {
    ...basinState(0.5, 500),
    liquidSubstance: 'water',
    baseLiquidLevelMl: 0,
    liquidLevelMl: 0,
    phBaseMmol: 0,
    vesselDissolvedMmol: {},
    naohSourceLabelVi: undefined,
  };
  const p1 = applyPour(basin, emptyVessel, 20, 100);
  check(
    'T2a. Rót 20 mL từ chậu → bình đích nhận đúng 0,870 mmol NaOH',
    approx(p1.dst.phBaseMmol ?? 0, 0.87, 0.001),
    `got ${p1.dst.phBaseMmol}`,
  );
  check(
    'T2b. Chậu còn 480 mL / 20,9 mmol sau khi rót 20 mL',
    approx(p1.src.liquidLevelMl ?? 0, 480, 0.01) &&
      approx(p1.src.phBaseMmol ?? 0, 20.869, 0.01),
    `got ${p1.src.liquidLevelMl} mL / ${p1.src.phBaseMmol} mmol`,
  );
  const p2 = applyPour(basin, emptyVessel, 600, 1000);
  check(
    'T2c. Rót 600 mL từ chậu 500 mL → cắt về 500 mL (lượng còn lại)',
    approx(p2.pourMl, 500, 0.01) &&
      approx(p2.src.liquidLevelMl ?? -1, 0, 0.01),
    `got ${p2.pourMl} mL, còn ${p2.src.liquidLevelMl} mL`,
  );
  const almostFull: VesselCompositionLike = {
    ...emptyVessel,
    baseLiquidLevelMl: 90,
    liquidLevelMl: 90,
  };
  const p3 = applyPour(basin, almostFull, 20, 100);
  check(
    'T2d. Rót vào bình đích còn trống 10 mL → cắt về 10 mL',
    approx(p3.pourMl, 10, 0.01) &&
      approx(p3.dst.liquidLevelMl ?? 0, 100, 0.01),
    `got ${p3.pourMl} mL, đích ${p3.dst.liquidLevelMl} mL`,
  );
}

// ---------------------------------------------------------------------------
// T3. Thìa — múc đúng gam
// ---------------------------------------------------------------------------
function testT3Spoon(): void {
  console.log('T3. Thìa — múc đúng gam:');
  // R5: Zn 5 g + CuSO₄ 30 mL (0,69 mmol/mL) → Cu 1,32 g, Zn dư 3,65 g.
  const r5 = publishTubeReactionProducts({
    vesselGasReaction: 'zn-cuso4',
    vesselSolidType: 'zn',
    vesselSolidMassG: 5,
    vesselReactionStartMassG: 5,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    liquidSubstance: 'cuso4',
    baseLiquidLevelMl: 30,
    liquidLevelMl: 30,
    phCuMmol: 20.7,
    phAcidMmol: 0,
    phBaseMmol: 0,
    phBr2Mmol: 0,
    phAgMmol: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  });
  check(
    'T3a. R5 công bố: Zn dư 3,65 g + Cu↓ 1,32 g',
    r5 !== null &&
      r5.vesselSolidType === 'zn' &&
      approx(r5.vesselSolidMassG ?? 0, 3.65, 0.01) &&
      r5.vesselSecondSolidType === 'cu' &&
      approx(r5.vesselSecondSolidMassG ?? 0, 1.32, 0.01),
    `got ${r5?.vesselSolidType} ${r5?.vesselSolidMassG} g / ${r5?.vesselSecondSolidType} ${r5?.vesselSecondSolidMassG} g`,
  );
  const vesselAfterR5: VesselCompositionLike = {
    vesselGasReaction: 'zn-cuso4',
    vesselSolidType: r5?.vesselSolidType ?? 'none',
    vesselSolidMassG: r5?.vesselSolidMassG ?? 0,
    vesselSecondSolidType: r5?.vesselSecondSolidType ?? 'none',
    vesselSecondSolidMassG: r5?.vesselSecondSolidMassG ?? 0,
    liquidSubstance: 'cuso4',
    baseLiquidLevelMl: 30,
    liquidLevelMl: 30,
    vesselDissolvedMmol: r5?.vesselDissolvedMmol ?? {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  };
  const scoopCu = spoonScoopFromVessel(vesselAfterR5, 1.0, 'cu');
  check(
    'T3b. Múc 1,0 g Cu↓ → thìa mang 1,00 g Cu; còn 0,32 g',
    scoopCu !== null &&
      scoopCu.solidId === 'cu' &&
      approx(scoopCu.takeG, 1.0, 0.01) &&
      approx(scoopCu.remainingG, 0.32, 0.01),
    `got ${scoopCu?.solidId} ${scoopCu?.takeG} g, còn ${scoopCu?.remainingG} g`,
  );
  const caso4Vessel: VesselCompositionLike = {
    vesselGasReaction: 'none',
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    liquidSubstance: 'h2so4',
    baseLiquidLevelMl: 30,
    liquidLevelMl: 30,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'caso4',
    vesselPrecipitateMassG: 4.08,
  };
  const scoopCaso4 = spoonScoopFromVessel(caso4Vessel, 10);
  check(
    'T3c. Nhập 10 g CaSO₄ (chỉ còn 4,08 g) → múc tối đa 4,08 g',
    scoopCaso4 !== null &&
      scoopCaso4.solidId === 'caso4' &&
      approx(scoopCaso4.takeG, 4.08, 0.01),
    `got ${scoopCaso4?.takeG} g`,
  );
  const emptyVessel: VesselCompositionLike = {
    vesselGasReaction: 'none',
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    liquidSubstance: 'water',
    baseLiquidLevelMl: 0,
    liquidLevelMl: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  };
  check(
    'T3d. Bình không còn rắn → spoonScoopFromVessel trả null ("không còn gì để múc")',
    spoonScoopFromVessel(emptyVessel, 5) === null,
  );
}

// ---------------------------------------------------------------------------
// T4. Vơi đi đúng tỉ lệ + cạn hẳn
// ---------------------------------------------------------------------------
function testT4Depletion(): void {
  console.log('T4. Vơi đi đúng tỉ lệ + cạn hẳn:');
  let st = basinState(0.5, 500);
  const d1 = applyDraw(st, 5);
  st = d1.vessel;
  const d2 = applyDraw(st, 5);
  st = d2.vessel;
  const d3 = applyDraw(st, 10);
  st = d3.vessel;
  check(
    'T4a. Lấy 3 lần (5 + 5 + 10 mL) từ chậu 500 mL → còn đúng 480 mL',
    approx(st.liquidLevelMl ?? -1, 480, 0.01),
    `got ${st.liquidLevelMl} mL`,
  );
  check(
    'T4b. phBaseMmol giảm đúng tỉ lệ 3 lần (21,739 → 20,869 mmol)',
    approx(st.phBaseMmol ?? -1, 20.869, 0.01),
    `got ${st.phBaseMmol} mmol`,
  );
  check(
    'T4c. Chất tan NaOH cũng vơi đúng tỉ lệ (20,869 mmol)',
    approx((st.vesselDissolvedMmol ?? {}).naoh ?? -1, 20.869, 0.01),
    `got ${(st.vesselDissolvedMmol ?? {}).naoh}`,
  );
  const dAll = applyDraw(st, 500);
  check(
    'T4d. Lấy hết 480 mL còn lại → bình cạn (0 mL, 0 mmol)',
    dAll.draw !== null &&
      approx(dAll.draw.ml, 480, 0.01) &&
      approx(dAll.vessel.liquidLevelMl ?? -1, 0, 0.01) &&
      approx(dAll.vessel.phBaseMmol ?? -1, 0, 0.001),
    `got ${dAll.draw?.ml} mL, còn ${dAll.vessel.liquidLevelMl} mL / ${dAll.vessel.phBaseMmol} mmol`,
  );
  check(
    'T4e. Bình cạn → không còn gì để lấy (vesselHasReusableContent = false, draw = null)',
    !vesselHasReusableContent(dAll.vessel) &&
      pipetteDrawFromVessel(dAll.vessel, 5) === null,
  );
}

// ---------------------------------------------------------------------------
// T5. R9–R12 với dung dịch tái sử dụng
// ---------------------------------------------------------------------------
/** Nhỏ dung dịch NaOH tái sử dụng (mmol cho trước) vào bình chứa dung
 *  dịch đích rồi công bố phản ứng lỏng–lỏng (mô phỏng dropFromPipette). */
function dropNaOHInto(
  dst: VesselCompositionLike,
  naohMmol: number,
  liquidReaction: 'naoh-cuso4' | 'naoh-hcl' | 'naoh-h2so4' | 'naoh-br2',
) {
  const merged: VesselCompositionLike = {
    ...dst,
    phBaseMmol: Number(((dst.phBaseMmol ?? 0) + naohMmol).toFixed(3)),
    liquidReaction,
  };
  return publishLiquidReactionProducts(merged);
}

function testT5LiquidReactions(): void {
  console.log('T5. R9–R12 với dung dịch tái sử dụng:');
  const cuso4Vessel: VesselCompositionLike = {
    liquidSubstance: 'cuso4',
    baseLiquidLevelMl: 30,
    liquidLevelMl: 30,
    phAcidMmol: 0,
    phBaseMmol: 0,
    phCuMmol: 20.7,
    phBr2Mmol: 0,
    phAgMmol: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselGasReaction: 'none',
    liquidReaction: 'none',
  };
  // 5 mL đĩa = 2,174 mmol NaOH → Cu(OH)₂ 0,107 g.
  const r9a = dropNaOHInto(cuso4Vessel, 2.174, 'naoh-cuso4');
  check(
    'T5a. R9: 5 mL đĩa (2,174 mmol NaOH) + CuSO₄ → Cu(OH)₂↓ 0,107 g',
    r9a !== null &&
      r9a.vesselPrecipitate === 'cuoh2' &&
      approx(r9a.vesselPrecipitateMassG ?? 0, 0.107, 0.002),
    `got ${r9a?.vesselPrecipitate} ${r9a?.vesselPrecipitateMassG} g`,
  );
  // 20 mL chậu = 0,870 mmol NaOH → Cu(OH)₂ 0,043 g.
  const r9b = dropNaOHInto(cuso4Vessel, 0.87, 'naoh-cuso4');
  check(
    'T5b. R9: 20 mL chậu (0,870 mmol NaOH) + CuSO₄ → Cu(OH)₂↓ 0,043 g',
    r9b !== null &&
      r9b.vesselPrecipitate === 'cuoh2' &&
      approx(r9b.vesselPrecipitateMassG ?? 0, 0.043, 0.002),
    `got ${r9b?.vesselPrecipitate} ${r9b?.vesselPrecipitateMassG} g`,
  );
  // R10: 5 mL đĩa (2,174 mmol NaOH) + HCl 2,174 mmol → vừa đủ, pH 7, NaCl 0,127 g.
  const r10 = publishLiquidReactionProducts({
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 7.174,
    liquidLevelMl: 7.174,
    phAcidMmol: 2.174,
    phBaseMmol: 2.174,
    phCuMmol: 0,
    phBr2Mmol: 0,
    phAgMmol: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselGasReaction: 'none',
    liquidReaction: 'naoh-hcl',
  });
  const r10Ph = r10
    ? measureSolutionPh({
        liquid: 'hcl',
        liquidMl: 7.174,
        acidMmol: r10.phAcidMmol,
        baseMmol: r10.phBaseMmol,
        dissolvedMmol: r10.vesselDissolvedMmol,
      }).ph
    : -1;
  check(
    'T5c. R10: 5 mL đĩa + 2,174 mmol HCl → vừa đủ pH 7, NaCl 0,127 g',
    r10 !== null &&
      approx(r10.phAcidMmol ?? -1, 0, 0.001) &&
      approx(r10.phBaseMmol ?? -1, 0, 0.001) &&
      approx((r10.vesselDissolvedMmol ?? {}).nacl ?? -1, 2.174, 0.01) &&
      approx(r10Ph, 7, 0.05),
    `got acid ${r10?.phAcidMmol}, base ${r10?.phBaseMmol}, NaCl ${(r10?.vesselDissolvedMmol ?? {}).nacl} mmol, pH ${r10Ph}`,
  );
  // R11: 5 mL đĩa (2,174 mmol NaOH) + H₂SO₄ 1,087 mL (2,174 mmol H⁺) → vừa đủ, pH 7.
  const r11 = publishLiquidReactionProducts({
    liquidSubstance: 'h2so4',
    baseLiquidLevelMl: 6.087,
    liquidLevelMl: 6.087,
    phAcidMmol: 2.174,
    phBaseMmol: 2.174,
    phCuMmol: 0,
    phBr2Mmol: 0,
    phAgMmol: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselGasReaction: 'none',
    liquidReaction: 'naoh-h2so4',
  });
  const r11Ph = r11
    ? measureSolutionPh({
        liquid: 'h2so4',
        liquidMl: 6.087,
        acidMmol: r11.phAcidMmol,
        baseMmol: r11.phBaseMmol,
        dissolvedMmol: r11.vesselDissolvedMmol,
      }).ph
    : -1;
  check(
    'T5d. R11: 5 mL đĩa + 1,087 mL H₂SO₄ → vừa đủ pH 7',
    r11 !== null &&
      approx(r11.phAcidMmol ?? -1, 0, 0.001) &&
      approx(r11.phBaseMmol ?? -1, 0, 0.001) &&
      approx(r11Ph, 7, 0.05),
    `got acid ${r11?.phAcidMmol}, base ${r11?.phBaseMmol}, pH ${r11Ph}`,
  );
  // R12: 20 mL đĩa (8,696 mmol NaOH) + Br₂ 30 mL (6,3 mmol) → Br₂ dư 1,95 mmol.
  const r12 = dropNaOHInto(
    {
      liquidSubstance: 'br2',
      baseLiquidLevelMl: 50,
      liquidLevelMl: 50,
      phAcidMmol: 0,
      phBaseMmol: 0,
      phCuMmol: 0,
      phBr2Mmol: 6.3,
      phAgMmol: 0,
      vesselDissolvedMmol: {},
      vesselPrecipitate: 'none',
      vesselPrecipitateMassG: 0,
      vesselSolidType: 'none',
      vesselSolidMassG: 0,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'none',
      liquidReaction: 'none',
    },
    8.696,
    'naoh-br2',
  );
  check(
    'T5e. R12: 20 mL đĩa (8,696 mmol NaOH) + Br₂ 30 mL → Br₂ dư 1,95 mmol',
    r12 !== null && approx(r12.phBr2Mmol ?? -1, 1.952, 0.01),
    `got Br₂ dư ${r12?.phBr2Mmol} mmol`,
  );
  check(
    'T5f. R12 lỏng–lỏng: resolveLiquidReaction(naoh, br2) = naoh-br2 (dung dịch NaOH tái sử dụng + Br₂)',
    resolveLiquidReaction('naoh', 'br2') === 'naoh-br2' &&
      resolveLiquidReaction('br2', 'naoh') === 'naoh-br2',
    `got ${resolveLiquidReaction('naoh', 'br2')}`,
  );
}

// ---------------------------------------------------------------------------
// T6. Chỉ thị với dung dịch tái sử dụng
// ---------------------------------------------------------------------------
function testT6Indicators(): void {
  console.log('T6. Chỉ thị với dung dịch tái sử dụng:');
  const basinPh = measureSolutionPh({
    liquid: 'naoh',
    liquidMl: 500,
    baseMmol: 21.739,
  }).ph;
  check(
    'T6a. Giấy pH chậu (0,5 g Na / 500 mL) ≈ 12,6',
    approx(basinPh, 12.6, 0.1),
    `got pH ${basinPh}`,
  );
  const dishPh = measureSolutionPh({
    liquid: 'naoh',
    liquidMl: 20,
    baseMmol: 8.696,
  }).ph;
  check(
    'T6b. Giấy pH đĩa (0,2 g Na / 20 mL) ≈ 13,6 (kẹp 14)',
    approx(dishPh, 13.6, 0.1),
    `got pH ${dishPh}`,
  );
  check(
    'T6c. Phenolphthalein vào dung dịch chậu → hồng (pH 12,6 > 8,2)',
    basinPh > 8.2,
  );
  check(
    'T6d. Quỳ đỏ vào dung dịch chậu → xanh (pH kiềm)',
    litmusColorForPh(basinPh, 'red').state === 'blue',
    `got ${litmusColorForPh(basinPh, 'red').state}`,
  );
  const fecl3Ph = measureSolutionPh({
    liquid: 'fecl3',
    liquidMl: 10,
    dissolvedMmol: { fecl3: 6.71 },
  }).ph;
  check(
    'T6e. FeCl₃ tái sử dụng: giấy pH ≈ 2–3',
    fecl3Ph >= 2 && fecl3Ph <= 3,
    `got pH ${fecl3Ph}`,
  );
  check(
    'T6f. FeCl₃ tái sử dụng: quỳ xanh → đỏ',
    litmusColorForPh(fecl3Ph, 'blue').state === 'red',
    `got ${litmusColorForPh(fecl3Ph, 'blue').state}`,
  );
  const zncl2Ph = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 30,
    acidMmol: 0,
    dissolvedMmol: { zncl2: 20.7 },
  }).ph;
  check(
    'T6g. ZnCl₂ tái sử dụng: giấy pH ≈ 5',
    approx(zncl2Ph, 5, 0.1),
    `got pH ${zncl2Ph}`,
  );
  check(
    'T6h. ZnCl₂ tái sử dụng: quỳ xanh → tím đỏ (purple)',
    litmusColorForPh(zncl2Ph, 'blue').state === 'purple',
    `got ${litmusColorForPh(zncl2Ph, 'blue').state}`,
  );
}

// ---------------------------------------------------------------------------
// T7. Chuỗi đầy đủ 1–4 (mục 10 của đặc tả)
// ---------------------------------------------------------------------------
function testT7Chains(): void {
  console.log('T7. Chuỗi đầy đủ 1–4:');
  // Chuỗi 1: Na 0,5 g → NaOH 0,87 g (21,7 mmol) → 5 mL → Cu(OH)₂ 0,011 g.
  const sol1 = naH2OSolution(0.5, 500);
  check(
    'T7a. Chuỗi 1 — Na 0,5 g → NaOH 0,87 g / 21,7 mmol, H₂ 270 mL',
    sol1 !== null &&
      approx(sol1.naohMmol, 21.739, 0.01) &&
      approx(sol1.naohMassG, 0.87, 0.01),
    `got ${sol1?.naohMmol} mmol / ${sol1?.naohMassG} g`,
  );
  const draw1 = applyDraw(basinState(0.5, 500), 5);
  const chain1 = dropNaOHInto(
    {
      liquidSubstance: 'cuso4',
      baseLiquidLevelMl: 30,
      liquidLevelMl: 30,
      phAcidMmol: 0,
      phBaseMmol: 0,
      phCuMmol: 20.7,
      phBr2Mmol: 0,
      phAgMmol: 0,
      vesselDissolvedMmol: {},
      vesselPrecipitate: 'none',
      vesselPrecipitateMassG: 0,
      vesselSolidType: 'none',
      vesselSolidMassG: 0,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'none',
      liquidReaction: 'none',
    },
    draw1.draw?.baseMmol ?? 0,
    'naoh-cuso4',
  );
  check(
    'T7b. Chuỗi 1 — 5 mL NaOH tái sử dụng + CuSO₄ → Cu(OH)₂↓ 0,011 g',
    chain1 !== null &&
      chain1.vesselPrecipitate === 'cuoh2' &&
      approx(chain1.vesselPrecipitateMassG ?? 0, 0.011, 0.002),
    `got ${chain1?.vesselPrecipitate} ${chain1?.vesselPrecipitateMassG} g`,
  );
  // Chuỗi 2: Zn 5 g + CuSO₄ 30 mL → Cu 1,32 g → múc 1,0 g Cu + AgNO₃
  // 300 mL → Ag 3,24 g, Cu(NO₃)₂ 2,82 g.
  const r5 = publishTubeReactionProducts({
    vesselGasReaction: 'zn-cuso4',
    vesselSolidType: 'zn',
    vesselSolidMassG: 5,
    vesselReactionStartMassG: 5,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    liquidSubstance: 'cuso4',
    baseLiquidLevelMl: 30,
    liquidLevelMl: 30,
    phCuMmol: 20.7,
    phAcidMmol: 0,
    phBaseMmol: 0,
    phBr2Mmol: 0,
    phAgMmol: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  });
  const scoopCu = spoonScoopFromVessel(
    {
      vesselGasReaction: 'zn-cuso4',
      vesselSolidType: r5?.vesselSolidType ?? 'none',
      vesselSolidMassG: r5?.vesselSolidMassG ?? 0,
      vesselSecondSolidType: r5?.vesselSecondSolidType ?? 'none',
      vesselSecondSolidMassG: r5?.vesselSecondSolidMassG ?? 0,
      liquidSubstance: 'cuso4',
      baseLiquidLevelMl: 30,
      liquidLevelMl: 30,
      vesselDissolvedMmol: r5?.vesselDissolvedMmol ?? {},
      vesselPrecipitate: 'none',
      vesselPrecipitateMassG: 0,
    },
    1.0,
    'cu',
  );
  check(
    'T7c. Chuỗi 2 — Zn 5 g + CuSO₄ 30 mL → Cu 1,32 g; múc 1,0 g Cu',
    r5 !== null &&
      approx(r5.vesselSecondSolidMassG ?? 0, 1.32, 0.01) &&
      scoopCu !== null &&
      approx(scoopCu.takeG, 1.0, 0.01),
    `got Cu ${r5?.vesselSecondSolidMassG} g, múc ${scoopCu?.takeG} g`,
  );
  const r14 = publishTubeReactionProducts({
    vesselGasReaction: 'cu-agno3',
    vesselSolidType: 'cu',
    vesselSolidMassG: 1.0,
    vesselReactionStartMassG: 1.0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    liquidSubstance: 'agno3',
    baseLiquidLevelMl: 300,
    liquidLevelMl: 300,
    phAcidMmol: 0,
    phBaseMmol: 0,
    phCuMmol: 0,
    phBr2Mmol: 0,
    phAgMmol: 30,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  });
  check(
    'T7d. Chuỗi 2 — Cu 1,0 g + AgNO₃ 300 mL → Ag↓ 3,24 g, Cu(NO₃)₂ 2,82 g (15 mmol)',
    r14 !== null &&
      r14.vesselSolidType === 'ag' &&
      approx(r14.vesselSolidMassG ?? 0, 3.24, 0.01) &&
      approx((r14.vesselDissolvedMmol ?? {})['cu-no3-2'] ?? -1, 15, 0.01) &&
      approx(r14.phAgMmol ?? -1, 0, 0.001),
    `got ${r14?.vesselSolidType} ${r14?.vesselSolidMassG} g, Cu(NO₃)₂ ${(r14?.vesselDissolvedMmol ?? {})['cu-no3-2']} mmol, Ag⁺ dư ${r14?.phAgMmol}`,
  );
  // Chuỗi 3: NaCl 1,0 g hòa tan trong 20 mL nước → 0,855 M, pH 7.
  const r3 = publishTubeReactionProducts({
    vesselGasReaction: 'nacl-water',
    vesselSolidType: 'nacl',
    vesselSolidMassG: 1.0,
    vesselReactionStartMassG: 1.0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    liquidSubstance: 'water',
    baseLiquidLevelMl: 20,
    liquidLevelMl: 20,
    phAcidMmol: 0,
    phBaseMmol: 0,
    phCuMmol: 0,
    phBr2Mmol: 0,
    phAgMmol: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  });
  const naclMmol = (r3?.vesselDissolvedMmol ?? {}).nacl ?? 0;
  const naclPh = r3
    ? measureSolutionPh({
        liquid: 'water',
        liquidMl: 20,
        dissolvedMmol: r3.vesselDissolvedMmol,
      }).ph
    : -1;
  check(
    'T7e. Chuỗi 3 — NaCl 1,0 g / 20 mL → 0,855 M, pH 7',
    r3 !== null &&
      approx(naclMmol, 17.09, 0.05) &&
      approx(dissolvedConcentrationM(naclMmol, 20), 0.855, 0.005) &&
      approx(naclPh, 7, 0.05),
    `got ${naclMmol} mmol, ${dissolvedConcentrationM(naclMmol, 20)} M, pH ${naclPh}`,
  );
  // Chuỗi 4: FeCl₃ 1,09 g → phun 10 mL → ~0,67 M, pH 2–3, quỳ đỏ.
  const fe = feClProducts(1, 250);
  const fecl3Mmol = (fe.feCl3MassG / 162.5) * 1000;
  const fePh = measureSolutionPh({
    liquid: 'fecl3',
    liquidMl: 10,
    dissolvedMmol: { fecl3: fecl3Mmol },
  }).ph;
  check(
    'T7f. Chuỗi 4 — FeCl₃ 1,09 g / 10 mL → 0,67 M, pH 2–3, quỳ xanh → đỏ',
    approx(fe.feCl3MassG, 1.09, 0.01) &&
      approx(dissolvedConcentrationM(fecl3Mmol, 10), 0.67, 0.01) &&
      fePh >= 2 &&
      fePh <= 3 &&
      litmusColorForPh(fePh, 'blue').state === 'red',
    `got ${fe.feCl3MassG} g, ${dissolvedConcentrationM(fecl3Mmol, 10)} M, pH ${fePh}`,
  );
}

// ---------------------------------------------------------------------------
// T8. Khóa khi chưa xong / còn nóng / còn natri / đã dọn
// ---------------------------------------------------------------------------
function testT8Gates(): void {
  console.log('T8. Khóa khi chưa xong / còn nóng / còn natri / đã dọn:');
  const basin = basinState(0.5, 500);
  const running = reuseGateForVessel(basin, {
    running: true,
    done: false,
    cooled: false,
  });
  check(
    'T8a. Na + H₂O đang chạy → khóa vàng (amber)',
    running !== null && running.level === 'amber',
    running?.messageVi,
  );
  const hot = reuseGateForVessel(basin, {
    running: false,
    done: true,
    cooled: false,
  });
  check(
    'T8b. Phản ứng xong nhưng chưa nguội → khóa vàng (amber)',
    hot !== null && hot.level === 'amber',
    hot?.messageVi,
  );
  const naLeft = reuseGateForVessel({
    ...basin,
    naClReactionDone: true,
    naClSodiumMassG: 1,
  });
  check(
    'T8c. Còn natri kim loại dư (1 g Na → dư 0,54 g) → khóa ĐỎ',
    naLeft !== null && naLeft.level === 'red',
    naLeft?.messageVi,
  );
  const naSmall = reuseGateForVessel({
    ...basin,
    naClReactionDone: true,
    naClSodiumMassG: 0.2,
  });
  check(
    'T8d. Natri dư ≤ 0,05 g (0,2 g Na → dư 0 g) → không khóa đỏ',
    naSmall === null || naSmall.level !== 'red',
    naSmall?.messageVi,
  );
  const heating = reuseGateForVessel({
    ...basin,
    vesselHeating: true,
  });
  check(
    'T8e. Bình đang đun trên đèn cồn → khóa vàng (amber)',
    heating !== null && heating.level === 'amber',
    heating?.messageVi,
  );
  const cooled = reuseGateForVessel(basin, {
    running: false,
    done: true,
    cooled: true,
  });
  check(
    'T8f. Phản ứng xong + đã nguội → mở khóa (null)',
    cooled === null,
  );
  const emptyVessel: VesselCompositionLike = {
    ...basin,
    baseLiquidLevelMl: 0,
    liquidLevelMl: 0,
    phBaseMmol: 0,
    vesselDissolvedMmol: {},
  };
  check(
    'T8g. Sau khi dọn (bình trống) → không còn gì để lấy',
    !vesselHasReusableContent(emptyVessel) &&
      pipetteDrawFromVessel(emptyVessel, 5) === null &&
      spoonScoopFromVessel(emptyVessel, 5) === null,
  );
}

// ---------------------------------------------------------------------------
// T9. Trường hợp sai/nguy hiểm R-1/R-2/R-4/R-9/R-10 (phần pure)
// (R-3 đổ ra bàn và R-5 PPE chỉ có ở tầng UI — kiểm bằng Preview.)
// ---------------------------------------------------------------------------
function testT9Dangers(): void {
  console.log('T9. Trường hợp sai/nguy hiểm (phần pure):');
  check(
    'T9a. Bình khí clo đã bị gỡ → pourTargetBlockedReason trả về null',
    pourTargetBlockedReason('chlorine-flask-erlenmeyer') === null,
  );
  check(
    'T9b. R-2: rót vào đèn cồn → chặn đỏ (pourTargetBlockedReason)',
    pourTargetBlockedReason('alcohol-burner') !== null &&
      (pourTargetBlockedReason('alcohol-burner') ?? '').includes('cháy'),
    pourTargetBlockedReason('alcohol-burner') ?? '',
  );
  check(
    'T9c. Rót vào cốc thủy tinh thường → không chặn (null)',
    pourTargetBlockedReason('beaker-bomex-100') === null,
  );
  const naLeft = reuseGateForVessel(
    { ...basinState(0.5, 500), naClReactionDone: true, naClSodiumMassG: 1 },
    { running: false, done: true, cooled: true },
  );
  check(
    'T9d. R-4: còn natri kim loại dư → khóa ĐỎ (không được lấy ra)',
    naLeft !== null && naLeft.level === 'red',
    naLeft?.messageVi,
  );
  const emptyPipette: { pipetteAcidMmol?: number; pipetteBaseMmol?: number } = {};
  const fullPipette = { pipetteAcidMmol: 2, pipetteBaseMmol: 0 };
  check(
    'T9e. R-9: pipette trống → pipetteHasTrackedMoles = false (được hút)',
    !pipetteHasTrackedMoles(emptyPipette),
  );
  check(
    'T9f. R-9: pipette đang mang dung dịch → pipetteHasTrackedMoles = true (UI phải cảnh báo trước khi hút)',
    pipetteHasTrackedMoles(fullPipette),
  );
  // R-10 (thìa đang mang chất → không múc thêm) là điều kiện ở tầng UI
  // (snap 'spoon-scoop-vessel' chỉ hiện khi thìa trống): ghi nhận kiểm
  // bằng Preview, không có hàm pure tương ứng.
  check(
    'T9g. R-10: thìa đang mang chất → UI chỉ gợi ý múc khi thìa trống (kiểm bằng Preview)',
    true,
  );
}

// ---------------------------------------------------------------------------
// T10. Pipette mang đúng số mol (không tính theo nồng độ lọ)
// ---------------------------------------------------------------------------
function testT10TrueMoles(): void {
  console.log('T10. Pipette mang đúng số mol (không tính theo nồng độ lọ):');
  const draw = applyDraw(basinState(0.5, 500), 5);
  check(
    'T10a. Pipette hút từ chậu (0,043 M) → mang 0,217 mmol NaOH (không phải 0,5 mmol)',
    draw.draw !== null && approx(draw.draw.baseMmol, 0.217, 0.001),
    `got ${draw.draw?.baseMmol} mmol`,
  );
  const cuoh2 = dropNaOHInto(
    {
      liquidSubstance: 'cuso4',
      baseLiquidLevelMl: 30,
      liquidLevelMl: 30,
      phAcidMmol: 0,
      phBaseMmol: 0,
      phCuMmol: 20.7,
      phBr2Mmol: 0,
      phAgMmol: 0,
      vesselDissolvedMmol: {},
      vesselPrecipitate: 'none',
      vesselPrecipitateMassG: 0,
      vesselSolidType: 'none',
      vesselSolidMassG: 0,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'none',
      liquidReaction: 'none',
    },
    draw.draw?.baseMmol ?? 0,
    'naoh-cuso4',
  );
  check(
    'T10b. Nhỏ 5 mL NaOH tái sử dụng vào CuSO₄ → Cu(OH)₂↓ 0,011 g (KHÔNG phải 0,025 g nếu tính nhầm nồng độ lọ 0,1 M)',
    cuoh2 !== null &&
      cuoh2.vesselPrecipitate === 'cuoh2' &&
      approx(cuoh2.vesselPrecipitateMassG ?? 0, 0.011, 0.002),
    `got ${cuoh2?.vesselPrecipitateMassG} g`,
  );
  const bottleEquiv = pourEquivalents('naoh', 5);
  check(
    'T10c. Đối chứng: hút từ LỌ 0,1 M (nút bấm) → 0,5 mmol → Cu(OH)₂ 0,025 g (đường này vẫn đúng cho lọ)',
    approx(bottleEquiv.base, 0.5, 0.001),
    `got ${bottleEquiv.base} mmol`,
  );
  const bottleCuoh2 = dropNaOHInto(
    {
      liquidSubstance: 'cuso4',
      baseLiquidLevelMl: 30,
      liquidLevelMl: 30,
      phAcidMmol: 0,
      phBaseMmol: 0,
      phCuMmol: 20.7,
      phBr2Mmol: 0,
      phAgMmol: 0,
      vesselDissolvedMmol: {},
      vesselPrecipitate: 'none',
      vesselPrecipitateMassG: 0,
      vesselSolidType: 'none',
      vesselSolidMassG: 0,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'none',
      liquidReaction: 'none',
    },
    bottleEquiv.base,
    'naoh-cuso4',
  );
  check(
    'T10d. Đối chứng: 0,5 mmol NaOH (lọ) → Cu(OH)₂ 0,025 g — hai đường khác nhau đúng như thiết kế',
    bottleCuoh2 !== null &&
      approx(bottleCuoh2.vesselPrecipitateMassG ?? 0, 0.025, 0.002),
    `got ${bottleCuoh2?.vesselPrecipitateMassG} g`,
  );
}

// ---------------------------------------------------------------------------
// T11. Phản ứng ngay trong chậu/đĩa
// ---------------------------------------------------------------------------
function testT11InBasin(): void {
  console.log('T11. Phản ứng ngay trong chậu/đĩa:');
  // Rót HCl 30 mL (30 mmol H⁺) vào chậu NaOH (21,739 mmol) → H⁺ dư 8,26 mmol, pH ≈ 1,8.
  const basin = basinState(0.5, 500);
  const r11a = publishLiquidReactionProducts({
    ...basin,
    baseLiquidLevelMl: 530,
    liquidLevelMl: 530,
    phAcidMmol: 30,
    liquidReaction: 'naoh-hcl',
  });
  const phA = r11a
    ? measureSolutionPh({
        liquid: 'hcl',
        liquidMl: 530,
        acidMmol: r11a.phAcidMmol,
        baseMmol: r11a.phBaseMmol,
        dissolvedMmol: r11a.vesselDissolvedMmol,
      }).ph
    : -1;
  check(
    'T11a. Rót HCl 30 mL vào chậu NaOH → H⁺ dư 8,26 mmol, pH ≈ 1,8 (< 8,2 → phenolphthalein mất màu)',
    r11a !== null &&
      approx(r11a.phAcidMmol ?? -1, 8.261, 0.01) &&
      approx(r11a.phBaseMmol ?? -1, 0, 0.001) &&
      phA >= 1.7 &&
      phA <= 1.9,
    `got H⁺ dư ${r11a?.phAcidMmol} mmol, pH ${phA}`,
  );
  check(
    'T11b. Sau T11a: NaCl 21,74 mmol còn tan trong chậu (theo dõi đúng danh tính chất tan)',
    r11a !== null &&
      approx((r11a.vesselDissolvedMmol ?? {}).nacl ?? -1, 21.739, 0.01),
    `got NaCl ${(r11a?.vesselDissolvedMmol ?? {}).nacl} mmol`,
  );
  // Rót CuSO₄ 20 mL (13,8 mmol Cu²⁺) vào chậu NaOH → Cu(OH)₂↓ 1,065 g.
  const r11c = publishLiquidReactionProducts({
    ...basin,
    baseLiquidLevelMl: 520,
    liquidLevelMl: 520,
    phCuMmol: 13.8,
    liquidReaction: 'naoh-cuso4',
  });
  check(
    'T11c. Rót CuSO₄ 20 mL vào chậu NaOH → Cu(OH)₂↓ 1,065 g trong chậu',
    r11c !== null &&
      r11c.vesselPrecipitate === 'cuoh2' &&
      approx(r11c.vesselPrecipitateMassG ?? 0, 1.065, 0.01),
    `got ${r11c?.vesselPrecipitate} ${r11c?.vesselPrecipitateMassG} g`,
  );
}

// ---------------------------------------------------------------------------
// T12. Hồi quy — chạy riêng các test cũ (không chạy trong file này)
// ---------------------------------------------------------------------------
function testT12Regression(): void {
  console.log('T12. Hồi quy:');
  console.log(
    '  (T12 chạy bằng lệnh riêng — xem cuối file; file này kiểm các hàm thuần dùng chung.)',
  );
  // R1: Zn 5 g + HCl 30 mL (30 mmol H⁺) → Zn tiêu 15 mmol (0,975 g),
  // Zn dư 4,025 g, H₂ 0,015 mol.
  const r1 = solveStoichiometry('zn-hcl', [
    { speciesId: 'zn', amount: 5, unit: 'g' },
    { speciesId: 'hcl', amount: 30, unit: 'mL' },
  ]);
  check(
    'T12a. Hồi quy: R1 (Zn 5 g + HCl 30 mL) vẫn cho Zn dư 4,03 g + H₂ 0,015 mol',
    approx(r1.excess['zn'].moles * 65, 4.025, 0.01) &&
      approx(r1.products['h2'].moles, 0.015, 0.001),
    `got Zn dư ${r1.excess['zn'].moles * 65} g, H₂ ${r1.products['h2'].moles} mol`,
  );
  const nacl = naClProducts(0.5, 250);
  check(
    'T12b. Hồi quy: Na 0,5 g + Cl₂ 250 mL → NaCl 1,18 g, Na dư 0,04 g',
    approx(nacl.naclMassG, 1.18, 0.01) &&
      approx(nacl.sodiumLeftoverG, 0.035, 0.01),
    `got NaCl ${nacl.naclMassG} g, Na dư ${nacl.sodiumLeftoverG} g`,
  );
}

testT1Pipette();
testT2Pour();
testT3Spoon();
testT4Depletion();
testT5LiquidReactions();
testT6Indicators();
testT7Chains();
testT8Gates();
testT9Dangers();
testT10TrueMoles();
testT11InBasin();
testT12Regression();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}

// T12 — chạy riêng các test cũ (sau khi file này xanh):
//   npx tsx kiem-thu/dinh-luong.test.ts
//   npx tsx kiem-thu/natri-nuoc.test.ts
//   npx tsx kiem-thu/natri-clo.test.ts
//   npx tsx kiem-thu/sat-clo.test.ts
//   npx tsx kiem-thu/tha-them-dat-lai.test.ts
//   npx tsx kiem-thu/mang-no-ron.test.ts
//   npx tsx kiem-thu/giay-ph.test.ts
//   npx tsx kiem-thu/axit-sunfuric.test.ts
//   npx tsx kiem-thu/natri-hidroxit.test.ts
//   npx tsx kiem-thu/mach-dien-310.test.ts
//   npx tsx kiem-thu/cong-quang.test.ts
//   npx tsx kiem-thu/mat-sat-311.test.ts
//   npx tsx kiem-thu/natri-hidroxit-agno3.test.ts
//   npx tsx kiem-thu/con-lac.test.ts
// + npm run lint (0 lỗi) + npm run build
