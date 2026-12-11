/**
 * Test HCl + AgNO₃ → AgCl↓ + HNO₃, tỉ lệ mol 1:1:1:1 (đợt 2026-12-04,
 * việc 8 — Tran 16:02 +07). Chạy bằng: npx tsx kiem-thu/bac-nitrat-hcl.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Kiểm tra đầu–cuối: trộn bằng cách rót (lọ → bình, bình → bình) hoặc
 * bằng pipette (hút rồi nhỏ/rót vào bình) → phản ứng kích hoạt; kết tủa
 * trắng AgCl hiện và lắng đáy; thẻ kết quả hiện đúng số mol theo tỉ lệ
 * 1:1:1:1 (chất hết trước / chất dư, AgCl = n × 143,5 g, HNO₃ tạo thành,
 * pH từ HNO₃ + acid dư); thử cả 2 chiều dư (HCl dư và AgNO₃ dư).
 * Số liệu theo yêu cầu: AgNO₃ 0,1 M × 20 mL + HCl 1 M × 5 mL.
 *
 * Mục E (lỗi biên 2026-12-04): sau phản ứng vừa đủ (chỉ còn HNO₃),
 * rót thêm HCl rồi rót thêm AgNO₃ — HNO₃ cũ KHÔNG được tính lại
 * thành HCl (trước sửa: thêm 1 mmol HCl + 2 mmol AgNO₃ → app tính
 * 2 mmol AgCl thay vì 1 mmol đúng). Sửa bằng cách theo dõi HNO₃
 * riêng (phHno3Mmol) khỏi HCl trong trạng thái mol của bình.
 */

import { resolveLiquidReaction } from '../src/phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  buildStoichCardData,
  computePostReactionPh,
  solveStoichiometry,
  vesselStoichFromState,
  type StoichInputAmount,
  type StoichSolution,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import {
  pipetteDrawFromVessel,
  publishLiquidReactionProducts,
} from '../src/phong-lab-3d/hoa-chat/san-pham-tai-su-dung';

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

function approx(a: number, b: number, eps = 0.01): boolean {
  return Math.abs(a - b) <= eps;
}

/** gam ±0,02 g, mol ±0,0005 mol, pH ±0,1. */
const G = (a: number, b: number) => approx(a, b, 0.02);
const MOL = (a: number, b: number) => approx(a, b, 0.0005);
const PH = (a: number, b: number) => approx(a, b, 0.1);

function ml(id: string, mlAmount: number, c?: number): StoichInputAmount {
  return { speciesId: id, amount: mlAmount, unit: 'mL', concentrationM: c };
}
function sol(reactionId: string, inputs: StoichInputAmount[]): StoichSolution {
  return solveStoichiometry(reactionId, inputs);
}
function phOf(s: StoichSolution, totalMl: number): number {
  return computePostReactionPh(s, totalMl).ph;
}


// ---------------------------------------------------------------------------
// A. Kích hoạt: trộn 2 chiều đều ra AgCl↓
// ---------------------------------------------------------------------------
function testTrigger(): void {
  console.log('A. Trộn HCl + AgNO₃ kích hoạt phản ứng (cả 2 chiều rót):');
  check(
    'A1. Rót HCl vào AgNO₃ → agno3-hcl',
    resolveLiquidReaction('agno3', 'hcl') === 'agno3-hcl',
  );
  check(
    'A2. Rót AgNO₃ vào HCl → agno3-hcl (đảo chiều vẫn kích hoạt)',
    resolveLiquidReaction('hcl', 'agno3') === 'agno3-hcl',
  );
  check(
    'A3. AgNO₃ + H₂SO₄ → không phản ứng (không bịa kết tủa)',
    resolveLiquidReaction('agno3', 'h2so4') === 'none',
  );
  check(
    'A4. AgNO₃ + nước → không phản ứng',
    resolveLiquidReaction('agno3', 'water') === 'none',
  );
}

// ---------------------------------------------------------------------------
// B. Tỉ lệ mol 1:1:1:1 — số liệu Tran yêu cầu (20 mL AgNO₃ 0,1 M + 5 mL HCl 1 M)
// ---------------------------------------------------------------------------
function testMolarRatio(): void {
  console.log('B. Tỉ lệ mol 1:1:1:1 (AgNO₃ 0,1 M × 20 mL + HCl 1 M × 5 mL):');
  // AgNO₃: 0,002 mol; HCl: 0,005 mol → AgNO₃ hết, HCl dư 0,003 mol.
  const s = sol('agno3-hcl', [ml('agno3', 20, 0.1), ml('hcl', 5, 1)]);
  check('B1. Chất hết trước là AgNO₃ (0,002 < 0,005 mol)', s.limitingId === 'agno3');
  check(
    'B2. Tỉ lệ phản ứng đúng 1:1:1:1 (AgNO₃ = HCl phản ứng = AgCl = HNO₃ = 0,002 mol)',
    MOL(s.reactedMoles['agno3'] ?? 0, 0.002) &&
      MOL(s.reactedMoles['hcl'] ?? 0, 0.002) &&
      MOL(s.products['agcl'].moles, 0.002) &&
      MOL(s.products['hno3'].moles, 0.002),
    `agcl=${s.products['agcl'].moles} hno3=${s.products['hno3'].moles}`,
  );
  check(
    'B3. AgCl tạo thành = 0,002 × 143,5 = 0,287 g',
    G(s.products['agcl'].grams, 0.287),
    `m=${s.products['agcl'].grams.toFixed(3)} g`,
  );
  check(
    'B4. HCl dư đúng 0,003 mol (0,005 − 0,002)',
    MOL(s.excess['hcl'].moles, 0.003),
    `dư=${s.excess['hcl'].moles}`,
  );
  check(
    'B5. HNO₃ tạo thành 0,002 mol (0,126 g)',
    MOL(s.products['hno3'].moles, 0.002) && G(s.products['hno3'].grams, 0.126),
  );
  // H⁺ tổng = HCl dư 0,003 + HNO₃ 0,002 = 0,005 mol / 25 mL = 0,2 M → pH ≈ 0,70.
  check('B6. pH ≈ 0,70 (H⁺ 0,2 M — tính cả HCl dư + HNO₃)', PH(phOf(s, 25), 0.7), `pH=${phOf(s, 25).toFixed(2)}`);
  check(
    'B7. Đảo thứ tự cho vào (HCl trước, AgNO₃ sau) → kết quả như nhau',
    (() => {
      const r = sol('agno3-hcl', [ml('hcl', 5, 1), ml('agno3', 20, 0.1)]);
      return (
        r.limitingId === 'agno3' &&
        G(r.products['agcl'].grams, 0.287) &&
        MOL(r.excess['hcl'].moles, 0.003)
      );
    })(),
  );
  // Chiều dư ngược: AgNO₃ dư (20 mL AgNO₃ + 1 mL HCl).
  const s2 = sol('agno3-hcl', [ml('agno3', 20, 0.1), ml('hcl', 1, 1)]);
  check(
    'B8. Chiều dư ngược (1 mL HCl): HCl hết, AgNO₃ dư 0,001 mol, AgCl 0,144 g, pH ≈ 1,32',
    s2.limitingId === 'hcl' &&
      MOL(s2.excess['agno3'].moles, 0.001) &&
      G(s2.products['agcl'].grams, 0.144) &&
      PH(phOf(s2, 21), 1.32),
    `pH=${phOf(s2, 21).toFixed(2)}`,
  );
  // Vừa đủ: 20 mL AgNO₃ + 2 mL HCl.
  const s3 = sol('agno3-hcl', [ml('agno3', 20, 0.1), ml('hcl', 2, 1)]);
  check(
    'B9. Vừa đủ (2 mL HCl): isExact, AgCl 0,287 g, pH ≈ 1,04 (HNO₃ là acid mạnh)',
    s3.isExact && G(s3.products['agcl'].grams, 0.287) && PH(phOf(s3, 22), 1.04),
    `pH=${phOf(s3, 22).toFixed(2)}`,
  );
}

// ---------------------------------------------------------------------------
// C. Adapter từ trạng thái bình + công bố sản phẩm (kết tủa, thẻ kết quả)
// ---------------------------------------------------------------------------
function testPublishAndCard(): void {
  console.log('C. Trạng thái bình → kết tủa AgCl + thẻ kết quả:');
  // Bình sau khi rót: 20 mL AgNO₃ + 5 mL HCl (tổng 25 mL).
  const adapted = vesselStoichFromState({
    liquidReaction: 'agno3-hcl',
    baseLiquidLevelMl: 25,
    phAcidMmol: 5,
    phAgMmol: 2,
  });
  check(
    'C1. Adapter suy đúng từ số mol đã theo dõi (AgNO₃ hết, AgCl 0,287 g, pH ≈ 0,70)',
    adapted !== null &&
      adapted.solution.limitingId === 'agno3' &&
      G(adapted.solution.products['agcl'].grams, 0.287) &&
      PH(adapted.ph.ph, 0.7),
    adapted ? `lim=${adapted.solution.limitingId} pH=${adapted.ph.ph.toFixed(2)}` : 'adapter=null',
  );
  const published = publishLiquidReactionProducts({
    liquidReaction: 'agno3-hcl',
    baseLiquidLevelMl: 25,
    phAcidMmol: 5,
    phAgMmol: 2,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  });
  check(
    'C2. Công bố kết tủa trắng AgCl đúng 0,287 g, lắng đáy',
    published !== null &&
      published.vesselPrecipitate === 'agcl' &&
      G(published.vesselPrecipitateMassG ?? 0, 0.287),
    `ppt=${published?.vesselPrecipitate} m=${published?.vesselPrecipitateMassG}`,
  );
  check(
    'C3. Sau phản ứng: Ag⁺ hết (phAgMmol = 0), acid còn 5 mmol (HCl dư 3 + HNO₃ 2)',
    published !== null &&
      (published.phAgMmol ?? -1) === 0 &&
      Math.abs((published.phAcidMmol ?? 0) - 5) < 0.001,
    `ag=${published?.phAgMmol} acid=${published?.phAcidMmol}`,
  );
  check(
    'C4. HCl dư → dung dịch vẫn là HCl (chưa đổi sang HNO₃)',
    published !== null && published.liquidSubstance === undefined,
  );
  check(
    'C5. Thẻ kết quả ghi đúng phản ứng + số mol gốc để học sinh đối chiếu',
    published !== null &&
      published.vesselLastReactionId === 'agno3-hcl' &&
      published.reactionProductsPublished === true &&
      (published.vesselLastReactionInputs?.length ?? 0) === 2,
  );
  if (adapted) {
    const card = buildStoichCardData(adapted);
    check(
      'C6. Thẻ kết quả hiện đúng sản phẩm: m(AgCl) = 0,0020 × 143,5 = 0,29 g; m(HNO₃) = 0,13 g; HCl dư',
      card.step3Lines.some((l) => l.includes('m(AgCl)') && l.includes('0,29 g')) &&
        card.step3Lines.some((l) => l.includes('m(HNO₃)')) &&
        card.step4Lines.some((l) => l.includes('HCl') && l.includes('dư')),
      `step3=${card.step3Lines.join(' | ')}`,
    );
  }
  // Vừa đủ: HCl hết hẳn → dung dịch đổi sang HNO₃ (để lần rót NaOH sau ra R20).
  const exactPublished = publishLiquidReactionProducts({
    liquidReaction: 'agno3-hcl',
    baseLiquidLevelMl: 22,
    phAcidMmol: 2,
    phAgMmol: 2,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  });
  check(
    'C7. Vừa đủ: HCl hết → dung dịch đổi danh tính sang HNO₃, AgCl vẫn 0,287 g',
    exactPublished !== null &&
      exactPublished.liquidSubstance === 'hno3' &&
      G(exactPublished.vesselPrecipitateMassG ?? 0, 0.287),
    `liquid=${exactPublished?.liquidSubstance}`,
  );
}

// ---------------------------------------------------------------------------
// D. Pipette: hút đúng số mol rồi nhỏ/rót vào bình trộn được
// ---------------------------------------------------------------------------
function testPipetteMix(): void {
  console.log('D. Trộn bằng pipette (hút → rót vào bình có HCl):');
  const drawnAg = pipetteDrawFromVessel(
    {
      baseLiquidLevelMl: 20,
      liquidLevelMl: 20,
      liquidSubstance: 'agno3',
      phAcidMmol: 0,
      phBaseMmol: 0,
      phCuMmol: 0,
      phBr2Mmol: 0,
      phAgMmol: 2,
    },
    5,
  );
  check(
    'D1. Hút 5 mL AgNO₃ 0,1 M từ bình → pipette mang đúng 0,5 mmol Ag⁺',
    drawnAg !== null && Math.abs((drawnAg.agMmol ?? 0) - 0.5) < 0.001,
    `ag=${drawnAg?.agMmol}`,
  );
  const drawnHcl = pipetteDrawFromVessel(
    {
      baseLiquidLevelMl: 5,
      liquidLevelMl: 5,
      liquidSubstance: 'hcl',
      phAcidMmol: 5,
      phBaseMmol: 0,
      phCuMmol: 0,
      phBr2Mmol: 0,
      phAgMmol: 0,
    },
    5,
  );
  check(
    'D2. Hút 5 mL HCl 1 M → pipette mang đúng 5 mmol H⁺',
    drawnHcl !== null && Math.abs((drawnHcl.acidMmol ?? 0) - 5) < 0.001,
    `acid=${drawnHcl?.acidMmol}`,
  );
  check(
    'D3. Rót pipette AgNO₃ vào bình HCl → kích hoạt agno3-hcl',
    resolveLiquidReaction('hcl', drawnAg?.liquidSubstance ?? 'water') === 'agno3-hcl',
  );
}

async function main(): Promise<void> {
  testTrigger();
  testMolarRatio();
  testPublishAndCard();
  testPipetteMix();
  testEdgeSequentialAdditions();
  testHno3SplitReuse();
  console.log(`\nagno3hcl: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

// ---------------------------------------------------------------------------
// E. Lỗi biên: rót thêm sau khi vừa đủ — HNO₃ cũ không tính lại thành HCl
// ---------------------------------------------------------------------------
/** Trạng thái bình sau khi công bố vừa đủ (20 mL AgNO₃ + 2 mL HCl). */
function exactPublishedState() {
  return publishLiquidReactionProducts({
    liquidReaction: 'agno3-hcl',
    liquidSubstance: 'agno3',
    baseLiquidLevelMl: 22,
    phAcidMmol: 2,
    phAgMmol: 2,
    phBaseMmol: 0,
    phCuMmol: 0,
    phBr2Mmol: 0,
    vesselDissolvedMmol: {},
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselGasReaction: 'none',
  });
}

function testEdgeSequentialAdditions(): void {
  console.log('E. Rót thêm sau khi vừa đủ (HNO₃ cũ ≠ HCl mới):');
  const exact = exactPublishedState();
  check(
    'E1. Vừa đủ: công bố ghi HNO₃ riêng 2 mmol (phHno3Mmol = 2), acid tổng 2 mmol, dung dịch HNO₃, AgCl 0,287 g',
    exact !== null &&
      (exact.phHno3Mmol ?? -1) === 2 &&
      (exact.phAcidMmol ?? -1) === 2 &&
      exact.liquidSubstance === 'hno3' &&
      G(exact.vesselPrecipitateMassG ?? 0, 0.287),
    `hno3=${exact?.phHno3Mmol} acid=${exact?.phAcidMmol} liquid=${exact?.liquidSubstance}`,
  );
  // Chỉ rót thêm HCl 1 mL (chưa có AgNO₃ mới) → chưa đủ chất để giải lại.
  const hclOnly = vesselStoichFromState({
    liquidReaction: 'agno3-hcl',
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 23,
    phAcidMmol: 3,
    phHno3Mmol: 2,
    phAgMmol: 0,
  });
  check(
    'E2. Chỉ thêm HCl (chưa có AgNO₃) → adapter null (chưa phản ứng thêm)',
    hclOnly === null,
  );
  // Rót thêm AgNO₃ 2 mmol (20 mL 0,1 M) → chỉ 1 mmol HCl thật phản ứng.
  // Thể tích tổng 43 mL; H⁺ tổng sau = 3 mmol → pH ≈ 1,16.
  const secondMix = vesselStoichFromState({
    liquidReaction: 'agno3-hcl',
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 43,
    phAcidMmol: 3,
    phHno3Mmol: 2,
    phAgMmol: 2,
  });
  check(
    'E3. Thêm 1 mmol HCl + 2 mmol AgNO₃ → AgCl TĂNG ĐÚNG 1 mmol (0,144 g), KHÔNG phải 2 mmol (0,287 g)',
    secondMix !== null &&
      secondMix.solution.limitingId === 'hcl' &&
      G(secondMix.solution.products['agcl'].grams, 0.144) &&
      !G(secondMix.solution.products['agcl'].grams, 0.287),
    secondMix
      ? `agcl=${secondMix.solution.products['agcl'].grams.toFixed(3)} g lim=${secondMix.solution.limitingId}`
      : 'adapter=null',
  );
  check(
    'E4. pH sau lần rót thêm ≈ 1,16 (tính cả HNO₃ cũ 2 mmol + HNO₃ mới 1 mmol / 43 mL)',
    secondMix !== null && PH(secondMix.ph.ph, 1.16),
    secondMix ? `pH=${secondMix.ph.ph.toFixed(2)}` : 'adapter=null',
  );
  const secondPublished = publishLiquidReactionProducts({
    liquidReaction: 'agno3-hcl',
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 43,
    phAcidMmol: 3,
    phHno3Mmol: 2,
    phAgMmol: 2,
    phBaseMmol: 0,
    phCuMmol: 0,
    phBr2Mmol: 0,
    vesselDissolvedMmol: { hno3: 2 },
    vesselPrecipitate: 'agcl',
    vesselPrecipitateMassG: 0.287,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselGasReaction: 'none',
  });
  check(
    'E5. Công bố lần 2: acid tổng 3 mmol, HNO₃ riêng 3 mmol, Ag⁺ dư 1 mmol, kết tủa CỘNG DỒN 0,431 g, HNO₃ tan 3 mmol',
    secondPublished !== null &&
      (secondPublished.phAcidMmol ?? -1) === 3 &&
      (secondPublished.phHno3Mmol ?? -1) === 3 &&
      (secondPublished.phAgMmol ?? -1) === 1 &&
      G(secondPublished.vesselPrecipitateMassG ?? 0, 0.431) &&
      Math.abs(((secondPublished.vesselDissolvedMmol ?? {}).hno3 ?? -1) - 3) < 0.001 &&
      secondPublished.liquidSubstance === 'hno3',
    `acid=${secondPublished?.phAcidMmol} hno3=${secondPublished?.phHno3Mmol} ag=${secondPublished?.phAgMmol} ppt=${secondPublished?.vesselPrecipitateMassG}`,
  );
  // Vòng 3: thêm HCl 1 mL + AgNO₃ 1 mmol (10 mL) → vẫn đúng.
  // Thể tích tổng 54 mL; H⁺ tổng sau = 4 mmol → pH ≈ 1,13.
  const thirdMix = vesselStoichFromState({
    liquidReaction: 'agno3-hcl',
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 54,
    phAcidMmol: 4,
    phHno3Mmol: 3,
    phAgMmol: 2,
  });
  check(
    'E6. Vòng 3 (thêm 1 mmol HCl + 1 mmol AgNO₃) → AgCl tăng đúng 1 mmol (0,144 g), pH ≈ 1,13',
    thirdMix !== null &&
      G(thirdMix.solution.products['agcl'].grams, 0.144) &&
      PH(thirdMix.ph.ph, 1.13),
    thirdMix
      ? `agcl=${thirdMix.solution.products['agcl'].grams.toFixed(3)} g pH=${thirdMix.ph.ph.toFixed(2)}`
      : 'adapter=null',
  );
  const thirdPublished = publishLiquidReactionProducts({
    liquidReaction: 'agno3-hcl',
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 54,
    phAcidMmol: 4,
    phHno3Mmol: 3,
    phAgMmol: 2,
    phBaseMmol: 0,
    phCuMmol: 0,
    phBr2Mmol: 0,
    vesselDissolvedMmol: { hno3: 3 },
    vesselPrecipitate: 'agcl',
    vesselPrecipitateMassG: 0.431,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselGasReaction: 'none',
  });
  check(
    'E7. Công bố lần 3: acid tổng 4 mmol, HNO₃ riêng 4 mmol, Ag⁺ dư 1 mmol, kết tủa 0,575 g',
    thirdPublished !== null &&
      (thirdPublished.phAcidMmol ?? -1) === 4 &&
      (thirdPublished.phHno3Mmol ?? -1) === 4 &&
      (thirdPublished.phAgMmol ?? -1) === 1 &&
      G(thirdPublished.vesselPrecipitateMassG ?? 0, 0.575),
    `acid=${thirdPublished?.phAcidMmol} hno3=${thirdPublished?.phHno3Mmol} ppt=${thirdPublished?.vesselPrecipitateMassG}`,
  );
}

// ---------------------------------------------------------------------------
// F. HNO₃ riêng dùng tiếp: R20 trung hòa + pipette hút HNO₃
// ---------------------------------------------------------------------------
function testHno3SplitReuse(): void {
  console.log('F. HNO₃ riêng dùng tiếp (R20 + pipette):');
  const r20 = vesselStoichFromState({
    liquidReaction: 'hno3-naoh',
    liquidSubstance: 'hno3',
    baseLiquidLevelMl: 42,
    phAcidMmol: 2,
    phHno3Mmol: 2,
    phBaseMmol: 2,
  });
  check(
    'F1. R20: HNO₃ 2 mmol + NaOH 2 mmol → vừa đủ, pH = 7',
    r20 !== null && r20.solution.isExact && PH(r20.ph.ph, 7),
    r20 ? `exact=${r20.solution.isExact} pH=${r20.ph.ph.toFixed(2)}` : 'adapter=null',
  );
  // Đã rót thêm HCl 1 mL vào bình HNO₃ (acid tổng 3, HNO₃ riêng vẫn 2):
  // R20 vẫn chỉ lấy 2 mmol HNO₃ (vừa đủ với 2 mmol NaOH), nhưng 1 mmol
  // HCl còn lại làm dung dịch vẫn acid: pH ≈ 1,63 (1 mmol H⁺ / 43 mL)
  // — đúng hóa học, vì NaOH chỉ trung hòa được 2 trong 3 mmol H⁺.
  const r20Mixed = vesselStoichFromState({
    liquidReaction: 'hno3-naoh',
    liquidSubstance: 'hno3',
    baseLiquidLevelMl: 43,
    phAcidMmol: 3,
    phHno3Mmol: 2,
    phBaseMmol: 2,
  });
  check(
    'F2. R20 khi acid tổng 3 mmol (gồm 1 mmol HCl) → vẫn lấy đúng 2 mmol HNO₃ (vừa đủ), pH ≈ 1,63 do HCl còn dư 1 mmol',
    r20Mixed !== null && r20Mixed.solution.isExact && PH(r20Mixed.ph.ph, 1.63),
    r20Mixed
      ? `exact=${r20Mixed.solution.isExact} pH=${r20Mixed.ph.ph.toFixed(2)}`
      : 'adapter=null',
  );
  const drawnHno3 = pipetteDrawFromVessel(
    {
      baseLiquidLevelMl: 22,
      liquidLevelMl: 22,
      liquidSubstance: 'hno3',
      phAcidMmol: 2,
      phHno3Mmol: 2,
      phBaseMmol: 0,
      phCuMmol: 0,
      phBr2Mmol: 0,
      phAgMmol: 0,
    },
    5,
  );
  check(
    'F3. Hút 5 mL dung dịch HNO₃ sau R13 vừa đủ → pipette mang đúng 0,455 mmol HNO₃ (5/22 × 2 mmol)',
    drawnHno3 !== null &&
      Math.abs((drawnHno3.hno3Mmol ?? 0) - 0.455) < 0.001 &&
      Math.abs((drawnHno3.acidMmol ?? 0) - 0.455) < 0.001,
    `hno3=${drawnHno3?.hno3Mmol} acid=${drawnHno3?.acidMmol}`,
  );
  // Tương thích ngược: trạng thái cũ chưa có phHno3Mmol → công bố vẫn
  // tính đúng HNO₃ từ sản phẩm phản ứng.
  const legacy = publishLiquidReactionProducts({
    liquidReaction: 'agno3-hcl',
    baseLiquidLevelMl: 25,
    phAcidMmol: 5,
    phAgMmol: 2,
    vesselSolidType: 'none',
    vesselSolidMassG: 0,
    vesselSecondSolidType: 'none',
    vesselSecondSolidMassG: 0,
    vesselPrecipitate: 'none',
    vesselPrecipitateMassG: 0,
  });
  check(
    'F4. Trạng thái cũ (không có phHno3Mmol): công bố vẫn ghi HNO₃ riêng 2 mmol, acid tổng 5 mmol',
    legacy !== null &&
      (legacy.phHno3Mmol ?? -1) === 2 &&
      (legacy.phAcidMmol ?? -1) === 5,
    `hno3=${legacy?.phHno3Mmol} acid=${legacy?.phAcidMmol}`,
  );
}

void main();
