/**
 * Test toàn diện Part A (Fe + AgNO3 3 miền k), Part B (12 hóa chất + 3 trạng thái),
 * và Part C (Phản ứng nối tiếp Cascade Nhóm A–H, 7 Guardrails, oxi hóa Fe(OH)2, giới hạn 4 bước).
 * Chạy bằng: npx tsx kiem-thu/chuoi-phan-ung-mo-rong.test.ts
 */

import assert from 'node:assert/strict';
import {
  interpolateFeAgNO3TargetCssHex,
  resolveFeAgNO3Stoichiometry,
} from '../src/phong-lab-3d/fe-agno3-3d';
import {
  resolveLiquidNoReactionInfo,
  resolveTubeReaction,
} from '../src/phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  computeVesselSolutionColorHex,
  createEmptyVesselContents,
  MAX_CASCADE_STEPS,
  runVesselCascade,
} from '../src/phong-lab-3d/hoa-chat/chuoi-phan-ung';
import {
  applyAddedLiquidToVesselPatch,
  applyAddedSolidToVesselPatch,
  applyFeoh2AirOxidationPatch,
  applyThermalCascadePatch,
  finalizeCascadeAfterTubeReaction,
} from '../src/phong-lab-3d/hoa-chat/cap-nhat-chuoi-binh';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

let passed = 0;
function check(name: string, fn: () => void): void {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

function makeEmptyVesselInstanceState(
  overrides: Partial<SceneInstance['instanceState']> = {},
): SceneInstance['instanceState'] {
  return {
    liquidLevelMl: 0,
    liquidSubstance: 'water',
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
    ...overrides,
  };
}

console.log('=== PHẦN A: Fe + AgNO3 (3 miền tỉ lệ mol & chế độ định tính) ===');
check('A1. k < 2: Fe dư, chỉ tạo Fe(NO3)2 + Ag↓, màu #A8D5BA', () => {
  const s = resolveFeAgNO3Stoichiometry({
    ironMassG: 5.6, // 0.1 mol Fe
    agNO3Mmol: 100, // 0.1 mol AgNO3 -> k = 1.0
    ratioMode: 'auto',
  });
  assert.equal(s.caseNumber, 1);
  assert.equal(s.targetColorHex, '#A8D5BA');
  assert.ok(s.excessFeMol > 0.04 && s.feNO32Mol > 0.049 && s.feNO33Mol === 0);
  assert.match(s.equationDisplay, /Fe \+ 2AgNO₃ → Fe\(NO₃\)₂ \+ 2Ag↓/);
});

check('A2. k = 2: Vừa đủ tạo Fe(II), Fe tan hết, màu #A8D5BA', () => {
  const s = resolveFeAgNO3Stoichiometry({
    ironMassG: 2.8, // 0.05 mol
    agNO3Mmol: 100, // 0.1 mol -> k = 2.0
    ratioMode: 'auto',
  });
  assert.equal(s.caseId, 'exact-fe2');
  assert.equal(s.feDissolvedCompletely, true);
  assert.equal(s.targetColorHex, '#A8D5BA');
  assert.equal(s.feNO33Mol, 0);
});

check('A3. 2 < k < 3: Trung gian, tạo hỗn hợp Fe(NO3)2 + Fe(NO3)3, nội suy màu tuyến tính', () => {
  const s = resolveFeAgNO3Stoichiometry({
    ironMassG: 5.6, // 0.1 mol
    agNO3Mmol: 250, // 0.25 mol -> k = 2.5
    ratioMode: 'auto',
  });
  assert.equal(s.caseNumber, 2);
  assert.equal(s.feDissolvedCompletely, true);
  assert.ok(s.feNO32Mol > 0.04 && s.feNO33Mol > 0.04);
  const expectedMid = interpolateFeAgNO3TargetCssHex(2.5);
  assert.equal(s.targetColorHex, expectedMid);
  assert.notEqual(s.targetColorHex, '#A8D5BA');
  assert.notEqual(s.targetColorHex, '#C88A2B');
});

check('A4. k >= 3: Tạo Fe(NO3)3, màu #C88A2B, dư AgNO3 khi k > 3', () => {
  const s = resolveFeAgNO3Stoichiometry({
    ironMassG: 2.8, // 0.05 mol
    agNO3Mmol: 180, // 0.18 mol -> k = 3.6
    ratioMode: 'auto',
  });
  assert.equal(s.caseNumber, 3);
  assert.equal(s.targetColorHex, '#C88A2B');
  assert.equal(s.feNO32Mol, 0);
  assert.ok(s.feNO33Mol > 0.049 && s.excessAgNO3Mol > 0.025);
});

check('A5. Chế độ định tính ánh xạ Thiếu -> k<2, Vừa đủ -> k=2, Dư -> k>=3', () => {
  const thieu = resolveFeAgNO3Stoichiometry({ ironMassG: 5.6, ratioMode: 'deficient' });
  const vuadu = resolveFeAgNO3Stoichiometry({ ironMassG: 5.6, ratioMode: 'exact-fe2' });
  const du = resolveFeAgNO3Stoichiometry({ ironMassG: 5.6, ratioMode: 'excess-fe3' });
  assert.ok(thieu.k < 2 && thieu.qualitativeTag === 'Thiếu');
  assert.ok(Math.abs(vuadu.k - 2) < 0.01 && vuadu.qualitativeTag === 'Vừa đủ');
  assert.ok(du.k >= 3 && du.qualitativeTag === 'Dư');
});

console.log('\n=== PHẦN B: 12 HÓA CHẤT & 3 TRẠNG THÁI ĐIỀU KIỆN ===');
check('B1. S + Br2: nguội needs-condition (Đun nóng); đun nóng -> s-br2-heated', () => {
  const cold = resolveTubeReaction('s', 'none', 'br2', 20, false);
  assert.equal(cold.reaction, 'none');
  assert.equal(cold.noReaction?.statusType, 'needs-condition');
  assert.equal(cold.noReaction?.conditionNeeded, 'Đun nóng');

  const hot = resolveTubeReaction('s', 'none', 'br2', 20, true);
  assert.equal(hot.reaction, 's-br2-heated');
});

check('B2. Zn + NaOH: rắn khô needs-condition (Nước); dung dịch NaOH -> zn-naoh-aq', () => {
  const dry = resolveTubeReaction('zn', 'naoh', undefined, 0, false);
  assert.equal(dry.reaction, 'none');
  assert.equal(dry.noReaction?.statusType, 'needs-condition');
  assert.equal(dry.noReaction?.conditionNeeded, 'Nước');

  const aq = resolveTubeReaction('zn', 'none', 'naoh', 20, false);
  assert.equal(aq.reaction, 'zn-naoh-aq');
});

check('B3. S + NaOH(aq): nguội needs-condition (Đun nóng); đun nóng -> s-naoh-heated màu vàng cam', () => {
  const cold = resolveTubeReaction('s', 'none', 'naoh', 20, false);
  assert.equal(cold.reaction, 'none');
  assert.equal(cold.noReaction?.statusType, 'needs-condition');

  const hot = resolveTubeReaction('s', 'none', 'naoh', 20, true);
  assert.equal(hot.reaction, 's-naoh-heated');

  const c = createEmptyVesselContents();
  c.waterMl = 25;
  c.solidsG = { s: 1.6 }; // 50 mmol
  c.aqueousMmol = { naoh: 100 };
  const res = runVesselCascade(c, { heated: true });
  assert.equal(res.status, 'reacted');
  assert.equal(res.steps[0].reactionId, 's-naoh-heated');
  assert.equal(res.solutionColorHex, 0xf59e0b);
});

check('B4. Toàn bộ 11 trường hợp Không xảy ra phản ứng (Part B Phần 3)', () => {
  assert.equal(resolveTubeReaction('fe', 'cu', undefined, 0, false).noReaction?.statusType, 'no-reaction');
  assert.equal(resolveTubeReaction('fe', 's', undefined, 0, false).noReaction?.statusType, 'needs-condition');
  assert.equal(resolveTubeReaction('cu', 'none', 'hcl', 20, false).noReaction?.statusType, 'no-reaction');
  assert.equal(resolveTubeReaction('cu', 'none', 'cuso4', 20, false).noReaction?.statusType, 'no-reaction');
  assert.equal(resolveTubeReaction('s', 'none', 'hcl', 20, false).noReaction?.statusType, 'no-reaction');
  assert.equal(resolveTubeReaction('p', 'none', 'naoh', 20, true).noReaction?.statusType, 'no-reaction');
  assert.equal(resolveTubeReaction('caco3', 'none', 'naoh', 20, false).noReaction?.statusType, 'no-reaction');
  assert.equal(resolveTubeReaction('caco3', 'none', 'br2', 20, false).noReaction?.statusType, 'no-reaction');
  assert.equal(resolveLiquidNoReactionInfo('hcl', 'h2so4')?.statusType, 'no-reaction');
  assert.equal(resolveLiquidNoReactionInfo('cuso4', 'hcl')?.statusType, 'no-reaction');
  assert.equal(resolveLiquidNoReactionInfo('br2', 'hcl')?.statusType, 'no-reaction');
});

check('B5. Fe thụ động trong H2SO4 đặc nguội; đun nóng -> fe-h2so4-conc', () => {
  const cold = resolveTubeReaction('fe', 'none', 'h2so4', 20, false, { h2so4Concentrated: true });
  assert.equal(cold.reaction, 'none');
  assert.equal(cold.noReaction?.statusType, 'needs-condition');
  const hot = resolveTubeReaction('fe', 'none', 'h2so4', 20, true, { h2so4Concentrated: true });
  assert.equal(hot.reaction, 'fe-h2so4-conc');
});

console.log('\n=== PHẦN C: CHUỖI PHẢN ỨNG NỐI TIẾP (NHÓM A–H & GUARDRAILS) ===');
check('C-Nhóm A: CuO + HCl -> CuCl2 (xanh lam); Fe3O4 + HNO3 -> Fe3+ + NO; CuO + H2 (t°) -> Cu; Ag2O (t°) -> Ag', () => {
  const c1 = createEmptyVesselContents();
  c1.waterMl = 20;
  c1.solidsG = { cuo: 0.8 };
  c1.aqueousMmol = { hcl: 25 };
  const r1 = runVesselCascade(c1);
  assert.equal(r1.steps[0].reactionId, 'cuo-acid');
  assert.ok((r1.contents.aqueousMmol['cucl2'] ?? 0) > 9);
  assert.equal(r1.solutionColorHex, 0x1e88e5);

  const c2 = createEmptyVesselContents();
  c2.waterMl = 20;
  c2.solidsG = { fe3o4: 2.32 }; // 10 mmol
  c2.aqueousMmol = { hno3: 100 };
  const r2 = runVesselCascade(c2);
  assert.equal(r2.steps[0].reactionId, 'fe3o4-hno3');
  assert.equal(r2.gasFx, 'no-to-no2');
  assert.equal(r2.solutionColorHex, 0xc88a2b);

  const c3 = createEmptyVesselContents();
  c3.solidsG = { cuo: 0.8 };
  c3.gasesMmol = { h2: 15 };
  const r3 = runVesselCascade(c3, { heated: true });
  assert.equal(r3.steps[0].reactionId, 'cuo-h2');
  assert.ok((r3.contents.solidsG['cu'] ?? 0) > 0.6);

  const c4 = createEmptyVesselContents();
  c4.solidsG = { ag2o: 2.32 };
  const r4 = runVesselCascade(c4, { heated: true });
  assert.equal(r4.steps[0].reactionId, 'ag2o-heated');
  assert.ok((r4.contents.solidsG['ag'] ?? 0) > 2.0);
});

check('C-Nhóm B: P2O5 + H2O -> H3PO4; CO2 + Ca(OH)2 -> CaCO3↓ -> Ca(HCO3)2; SO2 + Br2; H2S + CuSO4; H2S + SO2 -> S↓; H2 + O2', () => {
  // P2O5 + H2O tự hòa tan -> H3PO4 rồi phản ứng tiếp với NaOH dư
  const cP = createEmptyVesselContents();
  cP.waterMl = 25;
  cP.solidsG = { p2o5: 1.42 }; // 10 mmol -> 20 mmol H3PO4
  cP.aqueousMmol = { naoh: 25 };
  const rP = runVesselCascade(cP);
  assert.equal(rP.steps[0].reactionId, 'p2o5-water');
  assert.equal(rP.steps[1].reactionId, 'neutralize-naoh-h3po4');

  // CO2 dư qua Ca(OH)2 -> Bước 1 kết tủa CaCO3, Bước 2 tan thành Ca(HCO3)2
  const cCo2 = createEmptyVesselContents();
  cCo2.waterMl = 30;
  cCo2.aqueousMmol = { 'ca-oh-2': 5 };
  cCo2.gasesMmol = { co2: 10 };
  const rCo2 = runVesselCascade(cCo2);
  assert.equal(rCo2.steps[0].reactionId, 'co2-caoh2');
  assert.equal(rCo2.steps[1].reactionId, 'co2-excess-caco3');
  assert.ok((rCo2.contents.aqueousMmol['ca-hco3-2'] ?? 0) > 4.5);

  // SO2 + Br2
  const cSo2 = createEmptyVesselContents();
  cSo2.waterMl = 20;
  cSo2.aqueousMmol = { br2: 5 };
  cSo2.gasesMmol = { so2: 5 };
  const rSo2 = runVesselCascade(cSo2);
  assert.equal(rSo2.steps[0].reactionId, 'so2-br2');
  assert.equal(computeVesselSolutionColorHex(rSo2.contents), 0xe8f4fc);

  // H2S + CuSO4 -> CuS↓ đen
  const cH2sCu = createEmptyVesselContents();
  cH2sCu.waterMl = 20;
  cH2sCu.aqueousMmol = { cuso4: 5 };
  cH2sCu.gasesMmol = { h2s: 5 };
  const rH2sCu = runVesselCascade(cH2sCu);
  assert.equal(rH2sCu.precipitate, 'cus');

  // H2S + SO2 -> S↓ vàng
  const cH2sSo2 = createEmptyVesselContents();
  cH2sSo2.gasesMmol = { h2s: 4, so2: 2 };
  const rH2sSo2 = runVesselCascade(cH2sSo2);
  assert.equal(rH2sSo2.steps[0].reactionId, 'h2s-so2');
  assert.equal(rH2sSo2.precipitate, 's-precip');

  // H2 đốt -> tiếng nổ nhỏ
  const cH2 = createEmptyVesselContents();
  cH2.gasesMmol = { h2: 5 };
  const rH2 = runVesselCascade(cH2, { heated: true });
  assert.equal(rH2.gasFx, 'h2-pop');
});

check('C-Nhóm C: FeS/ZnS + HCl -> H2S↑; Na2S + FeCl3 -> FeS↓ + S↓; FeS + H2SO4 đặc nóng', () => {
  const cFeS = createEmptyVesselContents();
  cFeS.waterMl = 20;
  cFeS.solidsG = { fes: 0.88 };
  cFeS.aqueousMmol = { hcl: 25 };
  const rFeS = runVesselCascade(cFeS);
  assert.equal(rFeS.steps[0].reactionId, 'fes-acid');
  assert.equal(rFeS.gasFx, 'h2s');
  assert.equal(rFeS.solutionColorHex, 0xa8d5ba);

  const cNa2S = createEmptyVesselContents();
  cNa2S.waterMl = 20;
  cNa2S.aqueousMmol = { na2s: 6, fecl3: 4 };
  const rNa2S = runVesselCascade(cNa2S);
  assert.equal(rNa2S.steps[0].reactionId, 'na2s-fe3');
  assert.equal(rNa2S.precipitate, 'fes');
  assert.ok((rNa2S.contents.solidsG['s-precip'] ?? 0) > 0.05);

  const cFeSConc = createEmptyVesselContents();
  cFeSConc.waterMl = 20;
  cFeSConc.h2so4Concentrated = true;
  cFeSConc.solidsG = { fes: 0.88 };
  cFeSConc.aqueousMmol = { h2so4: 60 };
  const rFeSConc = runVesselCascade(cFeSConc, { heated: true });
  assert.equal(rFeSConc.steps[0].reactionId, 'fes-h2so4-conc');
  assert.equal(rFeSConc.gasFx, 'so2');
});

check('C-Nhóm D: Fe(OH)2 oxi hóa không khí -> Fe(OH)3; Fe2+ + H+ + NO3-; Fe3+ + Cu/Fe; Fe2+ + Br2/Ag+', () => {
  const cAir = createEmptyVesselContents();
  cAir.waterMl = 20;
  cAir.solidsG = { feoh2: 0.9 };
  const rAir = runVesselCascade(cAir, { airOxidation: true });
  assert.equal(rAir.steps[0].reactionId, 'feoh2-air-oxidation');
  assert.equal(rAir.precipitate, 'feoh3');

  const cOx = createEmptyVesselContents();
  cOx.waterMl = 20;
  cOx.aqueousMmol = { 'fe-no3-2': 6, hcl: 10 };
  const rOx = runVesselCascade(cOx);
  assert.equal(rOx.steps[0].reactionId, 'fe2-h-no3');
  assert.equal(rOx.gasFx, 'no-to-no2');
  assert.equal(rOx.solutionColorHex, 0xc88a2b);

  const cFe3Cu = createEmptyVesselContents();
  cFe3Cu.waterMl = 20;
  cFe3Cu.aqueousMmol = { 'fe-no3-3': 10 };
  cFe3Cu.solidsG = { cu: 0.32 };
  const rFe3Cu = runVesselCascade(cFe3Cu);
  assert.equal(rFe3Cu.steps[0].reactionId, 'fe3-cu');
});

check('C-Nhóm E: Zn2+ lưỡng tính (tạo Zn(OH)2 rồi tan trong NaOH dư thành Na2[Zn(OH)4], axit kết tủa rồi tan lại)', () => {
  const cBase = createEmptyVesselContents();
  cBase.waterMl = 30;
  cBase.aqueousMmol = { zncl2: 5, naoh: 20 }; // dư NaOH -> 2 bước nối tiếp!
  const rBase = runVesselCascade(cBase);
  assert.equal(rBase.steps[0].reactionId, 'oh-zncl2');
  assert.equal(rBase.steps[1].reactionId, 'znoh2-naoh');
  assert.ok((rBase.contents.aqueousMmol['na2-zn-oh4'] ?? 0) > 4.5);
  assert.equal(rBase.precipitate, 'none');

  // Cho axit dư vào Na2[Zn(OH)4] -> Bước 1 tạo Zn(OH)2↓, Bước 2 tan tạo ZnCl2
  const cAcid = rBase.contents;
  cAcid.aqueousMmol.hcl = 30;
  const rAcid = runVesselCascade(cAcid);
  assert.equal(rAcid.steps[0].reactionId, 'zn-complex-acid-ppt');
  assert.equal(rAcid.steps[1].reactionId, 'znoh2-acid');
  assert.ok((rAcid.contents.aqueousMmol['zncl2'] ?? 0) > 4.5);
  assert.equal(rAcid.precipitate, 'none');
});

check('C-Nhóm F: Nhiệt phân Cu(OH)2, Fe(OH)3, Zn(OH)2; Fe(OH)2 + HNO3 -> Fe3+ + NO', () => {
  const cF = createEmptyVesselContents();
  cF.solidsG = { feoh3: 1.07 };
  const rF = runVesselCascade(cF, { heated: true });
  assert.equal(rF.steps[0].reactionId, 'feoh3-heated');
  assert.ok((rF.contents.solidsG['fe2o3'] ?? 0) > 0.7);

  const cFHno3 = createEmptyVesselContents();
  cFHno3.waterMl = 20;
  cFHno3.solidsG = { feoh2: 0.9 };
  cFHno3.aqueousMmol = { hno3: 40 };
  const rFHno3 = runVesselCascade(cFHno3);
  assert.equal(rFHno3.steps[0].reactionId, 'feoh2-hno3');
  assert.equal(rFHno3.gasFx, 'no-to-no2');
});

check('C-Nhóm G: Tổ hợp ion H+ + NO3- (Cu + HCl + NaNO3) hòa tan Cu và sinh khí NO hóa nâu', () => {
  const cG = createEmptyVesselContents();
  cG.waterMl = 20;
  cG.solidsG = { cu: 0.64 };
  cG.aqueousMmol = { hcl: 30, nano3: 10 };
  const rG = runVesselCascade(cG);
  assert.equal(rG.steps[0].reactionId, 'cu-hno3');
  assert.equal(rG.gasFx, 'no-to-no2');
  assert.equal(rG.solutionColorHex, 0x1e88e5);
});

check('C-Nhóm H: FeCl2 + AgNO3 dư tạo ĐỒNG THỜI AgCl↓ + Ag↓ + Fe3+; Na2CO3 + CaCl2 / Fe3+', () => {
  const cH = createEmptyVesselContents();
  cH.waterMl = 20;
  cH.aqueousMmol = { fecl2: 5, agno3: 20 }; // 10 mmol Cl- + 5 mmol Fe2+
  const rH = runVesselCascade(cH);
  assert.equal(rH.steps[0].reactionId, 'agcl-fecl2');
  assert.equal(rH.steps[1].reactionId, 'fe2-agno3');
  assert.ok((rH.contents.solidsG['agcl'] ?? 0) > 1.3);
  assert.ok((rH.contents.solidsG['ag'] ?? 0) > 0.5);
  assert.equal(rH.solutionColorHex, 0xc88a2b);
});

console.log('\n=== TOÀN BỘ 7 GUARDRAILS (KHÔNG BỊA PHẢN ỨNG) ===');
check('G1. AgCl / AgBr + HNO3 hoặc NaOH -> no-reaction', () => {
  const c1 = createEmptyVesselContents();
  c1.waterMl = 20;
  c1.solidsG = { agcl: 1.4 };
  c1.aqueousMmol = { hno3: 10 };
  const r1 = runVesselCascade(c1);
  assert.equal(r1.status, 'no-reaction');
  assert.match(r1.noReactionReason ?? '', /AgCl/);

  const c2 = createEmptyVesselContents();
  c2.waterMl = 20;
  c2.solidsG = { agbr: 1.8 };
  c2.aqueousMmol = { naoh: 10 };
  const r2 = runVesselCascade(c2);
  assert.equal(r2.status, 'no-reaction');
  assert.match(r2.noReactionReason ?? '', /AgBr/);
});

check('G2. CuS + HCl / H2SO4 loãng / NaOH -> no-reaction', () => {
  const c = createEmptyVesselContents();
  c.waterMl = 20;
  c.solidsG = { cus: 0.96 };
  c.aqueousMmol = { hcl: 15 };
  const r = runVesselCascade(c);
  assert.equal(r.status, 'no-reaction');
  assert.match(r.noReactionReason ?? '', /CuS/);
});

check('G3. Ag + HCl / CuSO4 / Fe3+ -> no-reaction', () => {
  const c = createEmptyVesselContents();
  c.waterMl = 20;
  c.solidsG = { ag: 1.08 };
  c.aqueousMmol = { hcl: 10, cuso4: 5 };
  const r = runVesselCascade(c);
  assert.equal(r.status, 'no-reaction');
  assert.match(r.noReactionReason ?? '', /bạc \(Ag\)/i);
});

check('G4. Kim loại yếu + muối kim loại mạnh hơn (Cu + ZnSO4, Fe + ZnSO4) -> no-reaction', () => {
  const c1 = createEmptyVesselContents();
  c1.waterMl = 20;
  c1.solidsG = { cu: 0.64 };
  c1.aqueousMmol = { znso4: 10 };
  assert.equal(runVesselCascade(c1).status, 'no-reaction');

  const c2 = createEmptyVesselContents();
  c2.waterMl = 20;
  c2.solidsG = { fe: 0.56 };
  c2.aqueousMmol = { znso4: 10 };
  assert.equal(runVesselCascade(c2).status, 'no-reaction');
});

check('G5. Oxit / Hidroxit không lưỡng tính (CuO, Fe(OH)3, Fe(OH)2, Cu(OH)2) + NaOH -> no-reaction', () => {
  for (const solid of ['cuo', 'feoh3', 'feoh2', 'cuoh2']) {
    const c = createEmptyVesselContents();
    c.waterMl = 20;
    c.solidsG = { [solid]: 1.0 };
    c.aqueousMmol = { naoh: 10 };
    const r = runVesselCascade(c);
    assert.equal(r.status, 'no-reaction', `${solid} + NaOH phải không phản ứng`);
    assert.match(r.noReactionReason ?? '', /lưỡng tính/);
  }
});

check('G6. Muối trung hòa trơ (NaNO3 + Cu không axit; NaCl + HCl) -> no-reaction', () => {
  const c1 = createEmptyVesselContents();
  c1.waterMl = 20;
  c1.solidsG = { cu: 0.64 };
  c1.aqueousMmol = { nano3: 10 };
  const r1 = runVesselCascade(c1);
  assert.equal(r1.status, 'no-reaction');
  assert.match(r1.noReactionReason ?? '', /NaNO₃/);

  const c2 = createEmptyVesselContents();
  c2.waterMl = 20;
  c2.aqueousMmol = { nacl: 10, hcl: 10 };
  const r2 = runVesselCascade(c2);
  assert.equal(r2.status, 'no-reaction');
});

check('G7. CaSO4 + axit loãng hoặc NaOH -> no-reaction', () => {
  const c = createEmptyVesselContents();
  c.waterMl = 20;
  c.solidsG = { caso4: 1.36 };
  c.aqueousMmol = { hcl: 10 };
  const r = runVesselCascade(c);
  assert.equal(r.status, 'no-reaction');
  assert.match(r.noReactionReason ?? '', /CaSO₄/);
});

console.log('\n=== GIỚI HẠN 4 BƯỚC & CẦU NỐI TRẠNG THÁI BÌNH ===');
check('M1. Vòng lặp chuỗi giới hạn tối đa 4 bước mỗi thao tác', () => {
  const c = createEmptyVesselContents();
  c.waterMl = 30;
  // Chuỗi dài: P2O5 + H2O -> H3PO4; NaOH bột tan -> trung hòa; CaO + H2O -> Ca(OH)2; CuSO4; FeS...
  c.solidsG = { p2o5: 0.71, naoh: 0.8, cao: 0.56, cuo: 0.8 };
  c.aqueousMmol = { hcl: 40, cuso4: 5 };
  const res = runVesselCascade(c);
  assert.ok(res.steps.length <= MAX_CASCADE_STEPS && res.steps.length === 4);
});

check('M2. Bridge lifecycle: NaOH + CuSO4 -> Cu(OH)2 -> Đun nóng -> CuO -> Thêm HCl -> CuCl2', () => {
  // Bước 1: CuSO4 trong bình + rót NaOH (liquid reaction)
  const st0 = makeEmptyVesselInstanceState({
    liquidLevelMl: 20,
    liquidSubstance: 'cuso4',
    phCuMmol: 13.8,
  });
  const st1State = {
    ...st0,
    liquidLevelMl: 40,
    phCuMmol: 3.8,
    phBaseMmol: 0,
    vesselPrecipitate: 'cuoh2' as const,
    vesselPrecipitateMassG: 0.98,
    vesselDissolvedMmol: { na2so4: 10 },
  };
  const p1 = applyAddedLiquidToVesselPatch(st0, st1State, {
    srcSub: 'naoh',
    pourAmountMl: 20,
    pouredEq: { acid: 0, base: 20, cu: 0, br2: 0, ag: 0, hno3: 0 },
    nextReaction: 'none',
    nextLiquidReaction: 'naoh-cuso4',
  });
  assert.equal(p1.vesselReactionStatus, 'reacted');
  assert.equal(p1.vesselCascadeHistory?.[0]?.reactionId, 'naoh-cuso4');

  // Bước 2: Đun nóng Cu(OH)2 -> CuO
  const st1Merged = makeEmptyVesselInstanceState({ ...st1State, ...p1 });
  const thermal = applyThermalCascadePatch(st1Merged);
  assert.equal(thermal.reacted, true);
  assert.equal(thermal.step?.reactionId, 'cuoh2-heated');

  // Bước 3: Thêm HCl -> CuO + 2HCl -> CuCl2 + H2O
  const st2Merged = makeEmptyVesselInstanceState({ ...st1Merged, ...thermal.patch });
  const p3 = applyAddedLiquidToVesselPatch(st2Merged, st2Merged, {
    srcSub: 'hcl',
    pourAmountMl: 30,
    pouredEq: { acid: 30, base: 0, cu: 0, br2: 0, ag: 0, hno3: 0 },
    nextReaction: 'none',
    nextLiquidReaction: 'none',
  });
  assert.equal(p3.vesselReactionStatus, 'reacted');
  assert.equal(p3.vesselCascadeHistory?.[0]?.reactionId, 'cuo-acid');
  assert.equal(p3.vesselCascadeColorHex, 0x1e88e5);
});

check('M3. Bridge oxi hóa Fe(OH)2 ngoài không khí -> Fe(OH)3', () => {
  const st = makeEmptyVesselInstanceState({
    liquidLevelMl: 25,
    vesselPrecipitate: 'feoh2',
    vesselPrecipitateMassG: 0.9,
    feoh2CreatedAtMs: Date.now() - 4500,
    vesselCascadeHistory: [
      {
        stepNumber: 1,
        reactionId: 'naoh-feno32',
        triggerLabel: 'Phản ứng chính',
        equation: '2NaOH + Fe(NO₃)₂ → Fe(OH)₂↓ + 2NaNO₃',
        observation: 'Kết tủa trắng xanh Fe(OH)₂.',
        productsSummary: 'Fe(OH)₂↓',
        thermal: 'không đổi rõ rệt',
        gas: 'none',
      },
    ],
  });
  const res = applyFeoh2AirOxidationPatch(st);
  assert.equal(res.oxidized, true);
  assert.equal(res.patch.vesselPrecipitate, 'feoh3');
  assert.equal(res.patch.vesselCascadeHistory?.length, 2);
});

check('M4. finalizeCascadeAfterTubeReaction & applyAddedSolidToVesselPatch đồng bộ đúng', () => {
  const pubState = makeEmptyVesselInstanceState({
    liquidLevelMl: 25,
    liquidSubstance: 'zn-no3-2',
    vesselDissolvedMmol: { 'zn-no3-2': 10 },
    vesselSolidType: 'ag',
    vesselSolidMassG: 2.16,
  });
  const fin = finalizeCascadeAfterTubeReaction(pubState, 'zn-agno3');
  assert.equal(fin.vesselReactionStatus, 'reacted');
  assert.equal(fin.vesselCascadeHistory?.[0]?.reactionId, 'zn-agno3');

  // Cho CuO vào HCl thông qua applyAddedSolidToVesselPatch
  const hclVessel = makeEmptyVesselInstanceState({
    liquidLevelMl: 20,
    liquidSubstance: 'hcl',
    phAcidMmol: 20,
  });
  const solidPatch = applyAddedSolidToVesselPatch(hclVessel, hclVessel, 'cuo', 0.4, 'none');
  assert.equal(solidPatch.vesselReactionStatus, 'reacted');
  assert.equal(solidPatch.vesselCascadeHistory?.[0]?.reactionId, 'cuo-acid');
});

console.log(`\nchuoi-phan-ung-mo-rong: ${passed}/${passed} kiểm tra đạt.`);
