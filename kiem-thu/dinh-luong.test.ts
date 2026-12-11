/**
 * Test đợt ĐỊNH LƯỢNG (Stoichiometry) cho OpenLab 3D.
 * Chạy bằng: npx tsx kiem-thu/dinh-luong.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Theo STOICHIOMETRY-SPEC.md mục 8:
 *  - T1–T3: công thức đổi đơn vị (n = m/M, n = V/24,79, n = C_M × V).
 *  - R1–R16: mỗi phản ứng 3 test (A dư / B dư / vừa đủ) = 48 test,
 *    dùng đúng số liệu mục 4 của đặc tả (M làm tròn SGK, V_m = 24,79).
 *  - B1–B8: trường hợp biên (lượng = 0, rất nhỏ, dư gấp nhiều lần,
 *    bằng nhau theo gam/thể tích, vượt dung tích bình, pha loãng,
 *    rót 2 lần liên tiếp).
 *  - Q1–Q6: quỳ tím + pH sau phản ứng + không hồi quy.
 *
 * LƯU Ý — SỐ LIỆU ĐẶC TẢ CÓ 1 CHỖ SAI (đã sửa trong engine, ghi rõ ở
 * test R13a): hàng "HCl dư" của R13 trong đặc tả ghi pH 1,30 với
 * [H⁺] = 0,05 M — con số này chỉ tính H⁺ của HNO₃ tạo thành mà QUÊN
 * H⁺ của HCl còn dư (0,018 mol). Tính đúng: H⁺ tổng = 0,018 + 0,002 =
 * 0,020 mol / 40 mL = 0,50 M → pH = 0,30 (hiển thị ≈ 1). Hàng "NaOH dư
 * (lỏng–lỏng)" của R10 trong cùng đặc tả tính đúng cách này (0,018 mol
 * / 40 mL = 0,45 M → pH 0,35), nên R13a theo cách tính đúng.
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
  LITMUS_STRIP_COUNT,
  applyLitmusBookletState,
  buildLitmusBookletModel,
  buildLitmusStripModel,
  stepLitmusStripAnimation,
} from '../src/phong-lab-3d/giay-quy-3d';
import { solveFeClStoich } from '../src/phong-lab-3d/sat-clo/luong-chat';
import {
  DISSOLVED_PRODUCT_PH,
  STOICH_REACTIONS,
  buildStoichCardData,
  checkVesselCapacity,
  computePostReactionPh,
  effectScale,
  inputToMoles,
  litmusColorForPh,
  litmusTestable,
  solveStoichiometry,
  stoichToPhInput,
  vesselStoichFromState,
  type StoichInputAmount,
  type StoichSolution,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import { measureSolutionPh } from '../src/phong-lab-3d/giay-ph/dong-co';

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

/** gam ±0,02 g, mol ±0,0005 mol, mL ±3 mL, pH ±0,1. */
const G = (a: number, b: number) => approx(a, b, 0.02);
const MOL = (a: number, b: number) => approx(a, b, 0.0005);
const ML = (a: number, b: number) => approx(a, b, 3);
const PH = (a: number, b: number) => approx(a, b, 0.1);

function g(id: string, grams: number): StoichInputAmount {
  return { speciesId: id, amount: grams, unit: 'g' };
}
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
// T1–T3. Công thức đổi đơn vị
// ---------------------------------------------------------------------------
function testUnitConversions(): void {
  console.log('T. Công thức đổi đơn vị (mục 2, bước 2):');
  const def = STOICH_REACTIONS['zn-hcl'];
  check(
    'T1a. n = m/M: Zn 5 g → 0,0769 mol; NaOH 5 g → 0,125 mol; Fe 1 g → 0,0179 mol',
    MOL(inputToMoles(def, g('zn', 5)), 0.0769) &&
      MOL(inputToMoles(STOICH_REACTIONS['naoh-hcl'], g('naoh', 5)), 0.125) &&
      MOL(inputToMoles(STOICH_REACTIONS['fe-cl'], g('fe', 1)), 0.0179),
    `zn=${inputToMoles(def, g('zn', 5)).toFixed(4)}`,
  );
  check(
    'T1b. n = m/M: CaCO₃ 5 g → 0,0500 mol; S 5 g → 0,1563 mol; Cu 3,00 g → 0,0469 mol',
    MOL(inputToMoles(STOICH_REACTIONS['caco3-hcl'], g('caco3', 5)), 0.05) &&
      MOL(inputToMoles(STOICH_REACTIONS['zn-s-heated'], g('s', 5)), 0.1563) &&
      MOL(inputToMoles(STOICH_REACTIONS['cu-agno3'], g('cu', 3)), 0.0469),
  );
  check(
    'T2a. n = V/24,79: Cl₂ 250 mL → 0,0101 mol; H₂ 372 mL → 0,0150 mol; CO₂ 744 mL → 0,0300 mol',
    MOL(inputToMoles(STOICH_REACTIONS['na-cl'], ml('cl2', 250)), 0.0101) &&
      MOL(inputToMoles(STOICH_REACTIONS['zn-hcl'], ml('h2', 372)), 0.015) &&
      MOL(inputToMoles(STOICH_REACTIONS['caco3-hcl'], ml('co2', 744)), 0.03),
    `cl2=${inputToMoles(STOICH_REACTIONS['na-cl'], ml('cl2', 250)).toFixed(4)}`,
  );
  check(
    'T2b. Quy ước 24,79 bị khóa: 250 mL / 22,4 = 0,0112 mol (KHÁC 0,0101) — app KHÔNG dùng 22,4',
    MOL(0.25 / 22.4, 0.0112) &&
      !MOL(inputToMoles(STOICH_REACTIONS['na-cl'], ml('cl2', 250)), 0.0112),
  );
  check(
    'T3a. n = C_M × V: HCl 1 M × 30 mL → 0,030 mol; H₂SO₄ 1 M × 30 mL → 0,030 mol (2 H⁺ = 0,060 mol)',
    MOL(inputToMoles(def, ml('hcl', 30, 1)), 0.03) &&
      MOL(inputToMoles(STOICH_REACTIONS['zn-h2so4'], ml('h2so4', 30, 1)), 0.03),
  );
  check(
    'T3b. CuSO₄ 0,69 M × 30 mL → 0,0207 mol; Br₂ 0,21 M × 30 mL → 0,0063 mol (KHÔNG dùng nhãn 1 M)',
    MOL(inputToMoles(STOICH_REACTIONS['zn-cuso4'], ml('cuso4', 30, 0.69)), 0.0207) &&
      MOL(inputToMoles(STOICH_REACTIONS['zn-br2'], ml('br2', 30, 0.21)), 0.0063) &&
      !MOL(inputToMoles(STOICH_REACTIONS['zn-br2'], ml('br2', 30, 1)), 0.0063),
  );
  check(
    'T3c. AgNO₃ 0,1 M × 20 mL → 0,002 mol; NaOH 0,1 M × 20 mL → 0,002 mol',
    MOL(inputToMoles(STOICH_REACTIONS['agno3-hcl'], ml('agno3', 20, 0.1)), 0.002) &&
      MOL(inputToMoles(STOICH_REACTIONS['naoh-hcl'], ml('naoh', 20, 0.1)), 0.002),
  );
}

// ---------------------------------------------------------------------------
// R1–R16. Mỗi phản ứng 3 test (A dư / B dư / vừa đủ) = 48 test
// ---------------------------------------------------------------------------
function testReactions(): void {
  console.log('R. Từng phản ứng (mục 4 — A dư / B dư / vừa đủ):');

  // R1 — Zn + 2HCl → ZnCl₂ + H₂↑
  const r1a = sol('zn-hcl', [g('zn', 5), ml('hcl', 30, 1)]);
  check(
    'R1a. Zn dư (mẫu 5 g + 30 mL): HCl hết, Zn dư 4,03 g, H₂ 372 mL, ZnCl₂ 2,04 g, pH ≈ 5',
    r1a.limitingId === 'hcl' &&
      G(r1a.excess['zn'].grams, 4.03) &&
      ML(r1a.products['h2'].ml ?? 0, 372) &&
      G(r1a.products['zncl2'].grams, 2.04) &&
      PH(phOf(r1a, 30), 5),
    `lim=${r1a.limitingId} znDu=${r1a.excess['zn'].grams.toFixed(2)} h2=${(r1a.products['h2'].ml ?? 0).toFixed(0)} ph=${phOf(r1a, 30).toFixed(2)}`,
  );
  const r1b = sol('zn-hcl', [g('zn', 0.1), ml('hcl', 30, 1)]);
  check(
    'R1b. HCl dư (0,1 g Zn + 30 mL): Zn hết, HCl dư 0,027 mol, H₂ 38 mL, ZnCl₂ 0,21 g, pH ≈ 1',
    r1b.limitingId === 'zn' &&
      MOL(r1b.excess['hcl'].moles, 0.027) &&
      ML(r1b.products['h2'].ml ?? 0, 38) &&
      G(r1b.products['zncl2'].grams, 0.21) &&
      PH(phOf(r1b, 30), 0.05) &&
      computePostReactionPh(r1b, 30).phDisplay === 1,
    `lim=${r1b.limitingId} hclDu=${r1b.excess['hcl'].moles.toFixed(4)} ph=${phOf(r1b, 30).toFixed(2)}`,
  );
  const r1c = sol('zn-hcl', [g('zn', 0.97), ml('hcl', 30, 1)]);
  check(
    'R1c. Vừa đủ (0,97 g Zn + 30 mL): isExact, không dư đáng kể, pH ≈ 5',
    r1c.isExact &&
      r1c.excess['zn'].moles < 0.001 &&
      r1c.excess['hcl'].moles < 0.001 &&
      PH(phOf(r1c, 30), 5),
    `exact=${r1c.isExact} znDu=${r1c.excess['zn'].moles.toFixed(4)} hclDu=${r1c.excess['hcl'].moles.toFixed(4)}`,
  );

  // R2 — Zn + H₂SO₄ → ZnSO₄ + H₂↑
  const r2a = sol('zn-h2so4', [g('zn', 5), ml('h2so4', 30, 1)]);
  check(
    'R2a. Zn dư (mẫu): H₂SO₄ hết, Zn dư 3,05 g, H₂ 744 mL, ZnSO₄ 4,83 g, pH ≈ 5',
    r2a.limitingId === 'h2so4' &&
      G(r2a.excess['zn'].grams, 3.05) &&
      ML(r2a.products['h2'].ml ?? 0, 744) &&
      G(r2a.products['znso4'].grams, 4.83) &&
      PH(phOf(r2a, 30), 5),
    `lim=${r2a.limitingId} znDu=${r2a.excess['zn'].grams.toFixed(2)}`,
  );
  const r2b = sol('zn-h2so4', [g('zn', 0.1), ml('h2so4', 30, 1)]);
  check(
    'R2b. H₂SO₄ dư (0,1 g Zn): Zn hết, H₂SO₄ dư 0,028 mol, H₂ 38 mL, ZnSO₄ 0,25 g, pH ≈ −0,28 → ≈ 1',
    r2b.limitingId === 'zn' &&
      MOL(r2b.excess['h2so4'].moles, 0.028) &&
      ML(r2b.products['h2'].ml ?? 0, 38) &&
      G(r2b.products['znso4'].grams, 0.25) &&
      PH(phOf(r2b, 30), -0.28) &&
      computePostReactionPh(r2b, 30).phDisplay === 1,
    `ph=${phOf(r2b, 30).toFixed(2)}`,
  );
  const r2c = sol('zn-h2so4', [g('zn', 1.95), ml('h2so4', 30, 1)]);
  check(
    'R2c. Vừa đủ (1,95 g Zn + 30 mL): isExact, H₂ 744 mL, ZnSO₄ 4,83 g, pH ≈ 5',
    r2c.isExact && ML(r2c.products['h2'].ml ?? 0, 744) && G(r2c.products['znso4'].grams, 4.83) && PH(phOf(r2c, 30), 5),
    `exact=${r2c.isExact}`,
  );

  // R3 — CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑
  const r3a = sol('caco3-hcl', [g('caco3', 5), ml('hcl', 30, 1)]);
  check(
    'R3a. CaCO₃ dư (mẫu): HCl hết, CaCO₃ dư 3,50 g, CO₂ 372 mL, CaCl₂ 1,67 g, pH = 7',
    r3a.limitingId === 'hcl' &&
      G(r3a.excess['caco3'].grams, 3.5) &&
      ML(r3a.products['co2'].ml ?? 0, 372) &&
      G(r3a.products['cacl2'].grams, 1.67) &&
      G(r3a.products['h2o'].grams, 0.27) &&
      PH(phOf(r3a, 30), 7),
    `lim=${r3a.limitingId} caco3Du=${r3a.excess['caco3'].grams.toFixed(2)}`,
  );
  const r3b = sol('caco3-hcl', [g('caco3', 0.1), ml('hcl', 30, 1)]);
  check(
    'R3b. HCl dư (0,1 g CaCO₃): CaCO₃ hết, HCl dư 0,028 mol, CO₂ 25 mL, CaCl₂ 0,11 g, pH ≈ 1',
    r3b.limitingId === 'caco3' &&
      MOL(r3b.excess['hcl'].moles, 0.028) &&
      ML(r3b.products['co2'].ml ?? 0, 25) &&
      G(r3b.products['cacl2'].grams, 0.11) &&
      PH(phOf(r3b, 30), 0.03),
    `ph=${phOf(r3b, 30).toFixed(2)}`,
  );
  const r3c = sol('caco3-hcl', [g('caco3', 1.5), ml('hcl', 30, 1)]);
  check(
    'R3c. Vừa đủ (1,50 g CaCO₃ + 30 mL): isExact, CO₂ 372 mL, CaCl₂ 1,67 g, pH = 7',
    r3c.isExact && ML(r3c.products['co2'].ml ?? 0, 372) && G(r3c.products['cacl2'].grams, 1.67) && PH(phOf(r3c, 30), 7),
    `exact=${r3c.isExact}`,
  );

  // R4 — CaCO₃ + H₂SO₄ → CaSO₄↓ + H₂O + CO₂↑
  const r4a = sol('caco3-h2so4', [g('caco3', 5), ml('h2so4', 30, 1)]);
  check(
    'R4a. CaCO₃ dư (mẫu): H₂SO₄ hết, CaCO₃ dư 2,00 g, CO₂ 744 mL, CaSO₄ 4,08 g, pH = 7',
    r4a.limitingId === 'h2so4' &&
      G(r4a.excess['caco3'].grams, 2.0) &&
      ML(r4a.products['co2'].ml ?? 0, 744) &&
      G(r4a.products['caso4'].grams, 4.08) &&
      PH(phOf(r4a, 30), 7),
    `lim=${r4a.limitingId} caco3Du=${r4a.excess['caco3'].grams.toFixed(2)}`,
  );
  const r4b = sol('caco3-h2so4', [g('caco3', 0.1), ml('h2so4', 30, 1)]);
  check(
    'R4b. H₂SO₄ dư (0,1 g CaCO₃): CaCO₃ hết, H₂SO₄ dư 0,029 mol, CO₂ 25 mL, CaSO₄ 0,14 g, pH ≈ −0,29 → ≈ 1',
    r4b.limitingId === 'caco3' &&
      MOL(r4b.excess['h2so4'].moles, 0.029) &&
      ML(r4b.products['co2'].ml ?? 0, 25) &&
      G(r4b.products['caso4'].grams, 0.14) &&
      PH(phOf(r4b, 30), -0.29),
    `ph=${phOf(r4b, 30).toFixed(2)}`,
  );
  const r4c = sol('caco3-h2so4', [g('caco3', 3.0), ml('h2so4', 30, 1)]);
  check(
    'R4c. Vừa đủ (3,00 g CaCO₃ + 30 mL): isExact, CO₂ 744 mL, CaSO₄ 4,08 g, pH = 7',
    r4c.isExact && ML(r4c.products['co2'].ml ?? 0, 744) && G(r4c.products['caso4'].grams, 4.08) && PH(phOf(r4c, 30), 7),
    `exact=${r4c.isExact}`,
  );

  // R5 — Zn + CuSO₄ → ZnSO₄ + Cu↓
  const r5a = sol('zn-cuso4', [g('zn', 5), ml('cuso4', 30, 0.69)]);
  check(
    'R5a. Zn dư (mẫu): CuSO₄ hết, Zn dư 3,65 g, Cu 1,32 g, ZnSO₄ 3,33 g, pH ≈ 5',
    r5a.limitingId === 'cuso4' &&
      G(r5a.excess['zn'].grams, 3.65) &&
      G(r5a.products['cu'].grams, 1.32) &&
      G(r5a.products['znso4'].grams, 3.33) &&
      PH(phOf(r5a, 30), 5),
    `lim=${r5a.limitingId} znDu=${r5a.excess['zn'].grams.toFixed(2)}`,
  );
  const r5b = sol('zn-cuso4', [g('zn', 0.1), ml('cuso4', 30, 0.69)]);
  check(
    'R5b. CuSO₄ dư (0,1 g Zn): Zn hết, Cu²⁺ dư 0,0192 mol, Cu 0,10 g, ZnSO₄ 0,25 g, pH ≈ 4,5',
    r5b.limitingId === 'zn' &&
      MOL(r5b.excess['cuso4'].moles, 0.0192) &&
      G(r5b.products['cu'].grams, 0.1) &&
      G(r5b.products['znso4'].grams, 0.25) &&
      PH(phOf(r5b, 30), 4.5),
    `ph=${phOf(r5b, 30).toFixed(2)}`,
  );
  const r5c = sol('zn-cuso4', [g('zn', 1.35), ml('cuso4', 30, 0.69)]);
  check(
    'R5c. Vừa đủ (1,35 g Zn + 30 mL): isExact, Cu 1,32 g, ZnSO₄ 3,33 g, pH ≈ 5',
    r5c.isExact && G(r5c.products['cu'].grams, 1.32) && G(r5c.products['znso4'].grams, 3.33) && PH(phOf(r5c, 30), 5),
    `exact=${r5c.isExact}`,
  );

  // R6 — Zn + Br₂ → ZnBr₂
  const r6a = sol('zn-br2', [g('zn', 5), ml('br2', 30, 0.21)]);
  check(
    'R6a. Zn dư (mẫu): Br₂ hết, Zn dư 4,59 g, ZnBr₂ 1,42 g, pH ≈ 5, không tẩy màu',
    r6a.limitingId === 'br2' &&
      G(r6a.excess['zn'].grams, 4.59) &&
      G(r6a.products['znbr2'].grams, 1.42) &&
      PH(phOf(r6a, 30), 5) &&
      !computePostReactionPh(r6a, 30).bleaching,
    `lim=${r6a.limitingId} znDu=${r6a.excess['zn'].grams.toFixed(2)}`,
  );
  const r6b = sol('zn-br2', [g('zn', 0.2), ml('br2', 30, 0.21)]);
  check(
    'R6b. Br₂ dư (0,2 g Zn): Zn hết, Br₂ dư 0,0032 mol, ZnBr₂ 0,69 g, pH ≈ 3,5 + tẩy màu',
    r6b.limitingId === 'zn' &&
      MOL(r6b.excess['br2'].moles, 0.0032) &&
      G(r6b.products['znbr2'].grams, 0.69) &&
      PH(phOf(r6b, 30), 3.5) &&
      computePostReactionPh(r6b, 30).bleaching,
    `ph=${phOf(r6b, 30).toFixed(2)}`,
  );
  const r6c = sol('zn-br2', [g('zn', 0.41), ml('br2', 30, 0.21)]);
  check(
    'R6c. Vừa đủ (0,41 g Zn + 30 mL): isExact, ZnBr₂ 1,42 g, pH ≈ 5',
    r6c.isExact && G(r6c.products['znbr2'].grams, 1.42) && PH(phOf(r6c, 30), 5),
    `exact=${r6c.isExact}`,
  );

  // R7 — Zn + S —(t°)→ ZnS (phản ứng khô)
  const r7a = sol('zn-s-heated', [g('zn', 5), g('s', 5)]);
  check(
    'R7a. S dư (mẫu 5 g + 5 g): Zn hết, S dư 2,54 g, ZnS 7,46 g — "bằng nhau theo gam ≠ vừa đủ"',
    r7a.limitingId === 'zn' &&
      !r7a.isExact &&
      G(r7a.excess['s'].grams, 2.54) &&
      G(r7a.products['zns'].grams, 7.46) &&
      !computePostReactionPh(r7a, 0).testable,
    `lim=${r7a.limitingId} sDu=${r7a.excess['s'].grams.toFixed(2)}`,
  );
  const r7b = sol('zn-s-heated', [g('zn', 5), g('s', 2)]);
  check(
    'R7b. Zn dư (5 g Zn + 2 g S): S hết, Zn dư 0,94 g, ZnS 6,06 g',
    r7b.limitingId === 's' &&
      G(r7b.excess['zn'].grams, 0.94) &&
      G(r7b.products['zns'].grams, 6.06),
    `lim=${r7b.limitingId} znDu=${r7b.excess['zn'].grams.toFixed(2)}`,
  );
  const r7c = sol('zn-s-heated', [g('zn', 5), g('s', 2.46)]);
  check(
    'R7c. Vừa đủ (5 g Zn + 2,46 g S): isExact, ZnS 7,46 g',
    r7c.isExact && G(r7c.products['zns'].grams, 7.46),
    `exact=${r7c.isExact}`,
  );

  // R8 — NaOH rắn + H₂O (hòa tan)
  const r8a = sol('naoh-water', [g('naoh', 5)]);
  check(
    'R8a. NaOH 5 g / 30 mL nước → [OH⁻] = 4,17 M, pH ≈ 14,62 → ≈ 14',
    PH(phOf(r8a, 30), 14.62) && computePostReactionPh(r8a, 30).phDisplay === 14,
    `ph=${phOf(r8a, 30).toFixed(2)}`,
  );
  const r8b = sol('naoh-water', [g('naoh', 0.1)]);
  check(
    'R8b. NaOH 0,1 g / 30 mL → pH 12,92',
    PH(phOf(r8b, 30), 12.92),
    `ph=${phOf(r8b, 30).toFixed(2)}`,
  );
  const r8c = sol('naoh-water', [g('naoh', 5)]);
  check(
    'R8c. NaOH 5 g / 100 mL → pH 14,10 (pha loãng vẫn ≈ 14) — hòa tan không có "vừa đủ"',
    PH(phOf(r8c, 100), 14.1) && !r8c.isExact,
    `ph=${phOf(r8c, 100).toFixed(2)}`,
  );

  // R9 — 2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄
  const r9a = sol('naoh-cuso4', [g('naoh', 5), ml('cuso4', 30, 0.69)]);
  check(
    'R9a. NaOH dư (mẫu rắn): CuSO₄ hết, NaOH dư 3,34 g, Cu(OH)₂ 2,03 g, Na₂SO₄ 2,94 g, pH ≈ 14',
    r9a.limitingId === 'cuso4' &&
      G(r9a.excess['naoh'].grams, 3.34) &&
      G(r9a.products['cuoh2'].grams, 2.03) &&
      G(r9a.products['na2so4'].grams, 2.94) &&
      PH(phOf(r9a, 30), 14.45),
    `lim=${r9a.limitingId} naohDu=${r9a.excess['naoh'].grams.toFixed(2)} ph=${phOf(r9a, 30).toFixed(2)}`,
  );
  const r9b = sol('naoh-cuso4', [g('naoh', 1), ml('cuso4', 30, 0.69)]);
  check(
    'R9b. CuSO₄ dư (1 g NaOH): NaOH hết, Cu²⁺ dư 0,0082 mol, Cu(OH)₂ 1,23 g, pH ≈ 4,5',
    r9b.limitingId === 'naoh' &&
      MOL(r9b.excess['cuso4'].moles, 0.0082) &&
      G(r9b.products['cuoh2'].grams, 1.23) &&
      G(r9b.products['na2so4'].grams, 1.78) &&
      PH(phOf(r9b, 30), 4.5),
    `ph=${phOf(r9b, 30).toFixed(2)}`,
  );
  const r9c = sol('naoh-cuso4', [g('naoh', 1.66), ml('cuso4', 30, 0.69)]);
  check(
    'R9c. Vừa đủ (1,66 g NaOH + 30 mL): isExact, Cu(OH)₂ 2,03 g, pH = 7',
    r9c.isExact && G(r9c.products['cuoh2'].grams, 2.03) && PH(phOf(r9c, 30), 7),
    `exact=${r9c.isExact}`,
  );

  // R10 — NaOH + HCl → NaCl + H₂O
  const r10a = sol('naoh-hcl', [g('naoh', 5), ml('hcl', 30, 1)]);
  check(
    'R10a. NaOH dư (mẫu rắn): HCl hết, NaOH dư 3,80 g, NaCl 1,75 g, pH ≈ 14,50 → ≈ 14',
    r10a.limitingId === 'hcl' &&
      G(r10a.excess['naoh'].grams, 3.8) &&
      G(r10a.products['nacl'].grams, 1.75) &&
      G(r10a.products['h2o'].grams, 0.54) &&
      PH(phOf(r10a, 30), 14.5),
    `lim=${r10a.limitingId} naohDu=${r10a.excess['naoh'].grams.toFixed(2)} ph=${phOf(r10a, 30).toFixed(2)}`,
  );
  const r10b = sol('naoh-hcl', [g('naoh', 1), ml('hcl', 30, 1)]);
  check(
    'R10b. HCl dư (1 g NaOH): NaOH hết, HCl dư 0,005 mol, NaCl 1,46 g, pH 0,78 → ≈ 1',
    r10b.limitingId === 'naoh' &&
      MOL(r10b.excess['hcl'].moles, 0.005) &&
      G(r10b.products['nacl'].grams, 1.46) &&
      PH(phOf(r10b, 30), 0.78),
    `ph=${phOf(r10b, 30).toFixed(2)}`,
  );
  const r10c = sol('naoh-hcl', [g('naoh', 1.2), ml('hcl', 30, 1)]);
  check(
    'R10c. Vừa đủ (1,20 g NaOH + 30 mL): isExact, NaCl 1,75 g, pH = 7',
    r10c.isExact && G(r10c.products['nacl'].grams, 1.75) && PH(phOf(r10c, 30), 7),
    `exact=${r10c.isExact}`,
  );

  // R11 — 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O
  const r11a = sol('naoh-h2so4', [g('naoh', 5), ml('h2so4', 30, 1)]);
  check(
    'R11a. NaOH dư (mẫu rắn): H₂SO₄ hết, NaOH dư 2,60 g, Na₂SO₄ 4,26 g, pH ≈ 14,34 → ≈ 14',
    r11a.limitingId === 'h2so4' &&
      G(r11a.excess['naoh'].grams, 2.6) &&
      G(r11a.products['na2so4'].grams, 4.26) &&
      G(r11a.products['h2o'].grams, 1.08) &&
      PH(phOf(r11a, 30), 14.34),
    `lim=${r11a.limitingId} naohDu=${r11a.excess['naoh'].grams.toFixed(2)} ph=${phOf(r11a, 30).toFixed(2)}`,
  );
  const r11b = sol('naoh-h2so4', [g('naoh', 1), ml('h2so4', 30, 1)]);
  check(
    'R11b. H₂SO₄ dư (1 g NaOH): NaOH hết, H₂SO₄ dư 0,0175 mol, Na₂SO₄ 1,78 g, pH ≈ −0,07 → ≈ 1',
    r11b.limitingId === 'naoh' &&
      MOL(r11b.excess['h2so4'].moles, 0.0175) &&
      G(r11b.products['na2so4'].grams, 1.78) &&
      PH(phOf(r11b, 30), -0.07),
    `ph=${phOf(r11b, 30).toFixed(2)}`,
  );
  const r11c = sol('naoh-h2so4', [g('naoh', 2.4), ml('h2so4', 30, 1)]);
  check(
    'R11c. Vừa đủ (2,40 g NaOH + 30 mL): isExact, Na₂SO₄ 4,26 g, pH = 7 (tỉ lệ 2 : 1)',
    r11c.isExact && G(r11c.products['na2so4'].grams, 4.26) && PH(phOf(r11c, 30), 7),
    `exact=${r11c.isExact}`,
  );

  // R12 — 2NaOH + Br₂ → NaBr + NaBrO + H₂O
  const r12a = sol('naoh-br2', [g('naoh', 5), ml('br2', 30, 0.21)]);
  check(
    'R12a. NaOH dư (mẫu): Br₂ hết, NaOH dư 4,50 g, NaBr 0,65 g, NaBrO 0,75 g, pH ≈ 14',
    r12a.limitingId === 'br2' &&
      G(r12a.excess['naoh'].grams, 4.5) &&
      G(r12a.products['nabr'].grams, 0.65) &&
      G(r12a.products['nabro'].grams, 0.75) &&
      computePostReactionPh(r12a, 30).phDisplay === 14,
    `lim=${r12a.limitingId} naohDu=${r12a.excess['naoh'].grams.toFixed(2)}`,
  );
  const r12b = sol('naoh-br2', [g('naoh', 0.2), ml('br2', 30, 0.21)]);
  check(
    'R12b. Br₂ dư (0,2 g NaOH): NaOH hết, Br₂ dư 0,0038 mol, NaBr 0,26 g, NaBrO 0,30 g, tẩy màu',
    r12b.limitingId === 'naoh' &&
      MOL(r12b.excess['br2'].moles, 0.0038) &&
      G(r12b.products['nabr'].grams, 0.26) &&
      G(r12b.products['nabro'].grams, 0.3) &&
      computePostReactionPh(r12b, 30).bleaching,
    `lim=${r12b.limitingId}`,
  );
  const r12c = sol('naoh-br2', [g('naoh', 0.5), ml('br2', 30, 0.21)]);
  check(
    'R12c. Vừa đủ (0,50 g NaOH + 30 mL): isExact, pH ≈ 10–11 (NaBrO thủy phân — vừa đủ ≠ trung tính)',
    r12c.isExact && PH(phOf(r12c, 30), 10.5),
    `exact=${r12c.isExact} ph=${phOf(r12c, 30).toFixed(2)}`,
  );

  // R13 — AgNO₃ + HCl → AgCl↓ + HNO₃
  const r13a = sol('agno3-hcl', [ml('agno3', 20, 0.1), ml('hcl', 20, 1)]);
  check(
    'R13a. HCl dư (20 mL AgNO₃ + 20 mL HCl): AgNO₃ hết, HCl dư 0,018 mol, AgCl 0,29 g, pH ≈ 0,30 → ≈ 1 (SỬA đặc tả: đặc tả ghi 1,30 là sai vì quên H⁺ của HCl dư)',
    r13a.limitingId === 'agno3' &&
      MOL(r13a.excess['hcl'].moles, 0.018) &&
      G(r13a.products['agcl'].grams, 0.29) &&
      PH(phOf(r13a, 40), 0.3) &&
      computePostReactionPh(r13a, 40).phDisplay === 1,
    `lim=${r13a.limitingId} ph=${phOf(r13a, 40).toFixed(2)}`,
  );
  const r13b = sol('agno3-hcl', [ml('agno3', 20, 0.1), ml('hcl', 1, 1)]);
  check(
    'R13b. AgNO₃ dư (20 mL + 1 mL HCl): HCl hết, AgNO₃ dư 0,001 mol, AgCl 0,14 g, pH 1,32',
    r13b.limitingId === 'hcl' &&
      MOL(r13b.excess['agno3'].moles, 0.001) &&
      G(r13b.products['agcl'].grams, 0.14) &&
      PH(phOf(r13b, 21), 1.32),
    `ph=${phOf(r13b, 21).toFixed(2)}`,
  );
  const r13c = sol('agno3-hcl', [ml('agno3', 20, 0.1), ml('hcl', 2, 1)]);
  check(
    'R13c. Vừa đủ (20 mL + 2 mL HCl): isExact, AgCl 0,29 g, pH 1,04 (HNO₃ là acid mạnh)',
    r13c.isExact && G(r13c.products['agcl'].grams, 0.29) && PH(phOf(r13c, 22), 1.04),
    `exact=${r13c.isExact} ph=${phOf(r13c, 22).toFixed(2)}`,
  );

  // R14 — Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓
  const r14a = sol('cu-agno3', [g('cu', 3), ml('agno3', 300, 0.1)]);
  check(
    'R14a. Cu dư (mặc định 3,00 g + 300 mL): AgNO₃ hết, Cu dư 2,04 g, Ag 3,24 g, Cu(NO₃)₂ 2,82 g, pH ≈ 4',
    r14a.limitingId === 'agno3' &&
      G(r14a.excess['cu'].grams, 2.04) &&
      G(r14a.products['ag'].grams, 3.24) &&
      G(r14a.products['cu-no3-2'].grams, 2.82) &&
      PH(phOf(r14a, 300), 4),
    `lim=${r14a.limitingId} cuDu=${r14a.excess['cu'].grams.toFixed(2)}`,
  );
  const r14b = sol('cu-agno3', [g('cu', 0.5), ml('agno3', 300, 0.1)]);
  check(
    'R14b. AgNO₃ dư (0,5 g Cu): Cu hết, AgNO₃ dư 0,0144 mol, Ag 1,69 g, Cu(NO₃)₂ 1,47 g, pH ≈ 5,5',
    r14b.limitingId === 'cu' &&
      MOL(r14b.excess['agno3'].moles, 0.0144) &&
      G(r14b.products['ag'].grams, 1.69) &&
      G(r14b.products['cu-no3-2'].grams, 1.47) &&
      PH(phOf(r14b, 300), 5.5),
    `ph=${phOf(r14b, 300).toFixed(2)}`,
  );
  const r14c = sol('cu-agno3', [g('cu', 0.96), ml('agno3', 300, 0.1)]);
  check(
    'R14c. Vừa đủ (0,96 g Cu + 300 mL): isExact, Ag 3,24 g, pH ≈ 4',
    r14c.isExact && G(r14c.products['ag'].grams, 3.24) && PH(phOf(r14c, 300), 4),
    `exact=${r14c.isExact}`,
  );

  // R15 — 2Na + Cl₂ → 2NaCl (bình 250 mL)
  const r15a = sol('na-cl', [g('na', 0.5), ml('cl2', 250)]);
  check(
    'R15a. Mẩu chuẩn 0,5 g: Cl₂ hết, Na dư 0,04 g, NaCl 1,18 g — KHÔNG làm tròn thành "vừa đủ"',
    r15a.limitingId === 'cl2' &&
      !r15a.isExact &&
      G(r15a.excess['na'].grams, 0.04) &&
      G(r15a.products['nacl'].grams, 1.18) &&
      !computePostReactionPh(r15a, 0).testable,
    `lim=${r15a.limitingId} naDu=${r15a.excess['na'].grams.toFixed(3)}`,
  );
  const r15b = sol('na-cl', [g('na', 0.2), ml('cl2', 250)]);
  check(
    'R15b. Na hết (0,2 g): Na hết, Cl₂ dư 142 mL, NaCl 0,51 g',
    r15b.limitingId === 'na' &&
      ML(r15b.excess['cl2'].ml ?? 0, 142) &&
      G(r15b.products['nacl'].grams, 0.51),
    `lim=${r15b.limitingId} cl2Du=${(r15b.excess['cl2'].ml ?? 0).toFixed(0)} mL`,
  );
  const r15c = sol('na-cl', [g('na', 0.46), ml('cl2', 250)]);
  check(
    'R15c. Vừa đủ (0,46 g Na): isExact, NaCl 1,18 g',
    r15c.isExact && G(r15c.products['nacl'].grams, 1.18),
    `exact=${r15c.isExact}`,
  );
  const r15d = sol('na-cl', [g('na', 1), ml('cl2', 250)]);
  check(
    'R15d. Cho thêm natri không làm thêm muối: 1 g Na vẫn chỉ tạo 1,18 g NaCl (Cl₂ đã hết)',
    r15d.limitingId === 'cl2' &&
      G(r15d.products['nacl'].grams, 1.18) &&
      G(r15d.excess['na'].grams, 0.54),
    `nacl=${r15d.products['nacl'].grams.toFixed(2)} naDu=${r15d.excess['na'].grams.toFixed(2)}`,
  );

  // R16 — 2Fe + 3Cl₂ → 2FeCl₃ (bình 250 mL) — kiểm chứng chéo với feClStoich.ts
  const r16a = sol('fe-cl', [g('fe', 1), ml('cl2', 250)]);
  const fe1 = solveFeClStoich(1);
  check(
    'R16a. Dây chuẩn 1 g: Cl₂ hết, Fe dư 0,62 g, FeCl₃ 1,09 g — khớp feClStoich.ts',
    r16a.limitingId === 'cl2' &&
      G(r16a.excess['fe'].grams, 0.62) &&
      G(r16a.products['fecl3'].grams, 1.09) &&
      G(r16a.excess['fe'].grams, fe1.feRemainingG) &&
      G(r16a.products['fecl3'].grams, fe1.feCl3MassG),
    `lim=${r16a.limitingId} feDu=${r16a.excess['fe'].grams.toFixed(2)} feCl3=${r16a.products['fecl3'].grams.toFixed(2)}`,
  );
  const r16b = sol('fe-cl', [g('fe', 0.2), ml('cl2', 250)]);
  const fe02 = solveFeClStoich(0.2);
  check(
    'R16b. Fe hết (0,2 g): Fe hết, Cl₂ dư 117 mL, FeCl₃ 0,58 g — khớp feClStoich.ts',
    r16b.limitingId === 'fe' &&
      ML(r16b.excess['cl2'].ml ?? 0, 117) &&
      G(r16b.products['fecl3'].grams, 0.58) &&
      ML(r16b.excess['cl2'].ml ?? 0, fe02.cl2RemainingMl) &&
      G(r16b.products['fecl3'].grams, fe02.feCl3MassG),
    `lim=${r16b.limitingId} cl2Du=${(r16b.excess['cl2'].ml ?? 0).toFixed(0)} mL`,
  );
  const r16c = sol('fe-cl', [g('fe', 0.38), ml('cl2', 250)]);
  check(
    'R16c. Vừa đủ (0,38 g Fe — tính bằng 24,79, KHÔNG phải 0,42 g của 22,4): isExact, FeCl₃ 1,09 g',
    r16c.isExact && G(r16c.products['fecl3'].grams, 1.09),
    `exact=${r16c.isExact}`,
  );
}

// ---------------------------------------------------------------------------
// B1–B8. Trường hợp biên (G2–G4)
// ---------------------------------------------------------------------------
function testEdgeCases(): void {
  console.log('B. Trường hợp biên (nguyên tắc G2–G4):');

  const b1a = sol('zn-hcl', [g('zn', 0), ml('hcl', 30, 1)]);
  const b1b = sol('zn-hcl', [g('zn', 5), ml('hcl', 0, 1)]);
  const b1c = sol('zn-hcl', [g('zn', 0), ml('hcl', 0, 1)]);
  check(
    'B1a. Lượng = 0 (0 g Zn + 30 mL HCl): limitingId = null, extent = 0, không crash, không chia cho 0',
    b1a.insufficient && b1a.limitingId === null && b1a.extentMoles === 0,
    `insufficient=${b1a.insufficient} extent=${b1a.extentMoles}`,
  );
  check(
    'B1b. Lượng = 0 (5 g Zn + 0 mL HCl): chưa đủ chất để phản ứng',
    b1b.insufficient && b1b.limitingId === null && b1b.extentMoles === 0,
  );
  check(
    'B1c. Cả hai = 0: chưa đủ chất, không crash',
    b1c.insufficient && b1c.extentMoles === 0,
  );

  const b2 = sol('zn-hcl', [g('zn', 5), ml('hcl', 1, 1)]);
  check(
    'B2. Lượng rất nhỏ (1 mL HCl + 5 g Zn): Zn phản ứng 0,03 g, H₂ 12 mL, Zn dư 4,97 g, pH ≈ 5',
    b2.limitingId === 'hcl' &&
      G(b2.reactedMoles['zn'] * 65, 0.03) &&
      ML(b2.products['h2'].ml ?? 0, 12) &&
      G(b2.excess['zn'].grams, 4.97) &&
      PH(phOf(b2, 1), 5),
    `h2=${(b2.products['h2'].ml ?? 0).toFixed(0)} mL znDu=${b2.excess['zn'].grams.toFixed(2)}`,
  );

  const b3a = sol('zn-hcl', [g('zn', 20), ml('hcl', 30, 1)]);
  const b3b = sol('naoh-hcl', [g('naoh', 20), ml('hcl', 30, 1)]);
  check(
    'B3a. Dư gấp nhiều lần (20 g Zn + 30 mL HCl): sản phẩm GIỐNG HỆT mẫu 5 g (H₂ 372 mL, ZnCl₂ 2,04 g), chỉ Zn dư tăng 19,02 g',
    ML(b3a.products['h2'].ml ?? 0, 372) &&
      G(b3a.products['zncl2'].grams, 2.04) &&
      G(b3a.excess['zn'].grams, 19.02),
    `h2=${(b3a.products['h2'].ml ?? 0).toFixed(0)} znDu=${b3a.excess['zn'].grams.toFixed(2)}`,
  );
  check(
    'B3b. Dư gấp nhiều lần (20 g NaOH + 30 mL HCl): NaCl vẫn 1,75 g, NaOH dư 18,80 g',
    G(b3b.products['nacl'].grams, 1.75) && G(b3b.excess['naoh'].grams, 18.8),
    `nacl=${b3b.products['nacl'].grams.toFixed(2)}`,
  );

  // B4 — bằng nhau theo gam (qua adapter thẻ kết quả + engine).
  const b4 = sol('zn-s-heated', [g('zn', 5), g('s', 5)]);
  const b4card = buildStoichCardData({
    reactionId: 'zn-s-heated',
    solution: b4,
    ph: computePostReactionPh(b4, 0),
    totalVolumeMl: 0,
  });
  check(
    'B4. Bằng nhau theo gam (5 g Zn + 5 g S): KHÔNG vừa đủ — Zn hết, S dư 2,54 g; thẻ hiện cảnh báo "chưa phải vừa đủ"',
    !b4.isExact &&
      b4.limitingId === 'zn' &&
      G(b4.excess['s'].grams, 2.54) &&
      b4card.hints.some((h) => h.includes('chưa phải vừa đủ')),
    `hints=${b4card.hints.join(' | ')}`,
  );

  const b5 = sol('naoh-hcl', [ml('naoh', 20, 0.1), ml('hcl', 20, 1)]);
  check(
    'B5. Bằng nhau theo thể tích (20 mL HCl 1 M + 20 mL NaOH 0,1 M): NaOH hết, HCl dư 0,018 mol, pH 0,35 — KHÔNG phải vừa đủ',
    b5.limitingId === 'naoh' &&
      MOL(b5.excess['hcl'].moles, 0.018) &&
      PH(phOf(b5, 40), 0.35),
    `lim=${b5.limitingId} ph=${phOf(b5, 40).toFixed(2)}`,
  );

  const b6a = checkVesselCapacity(220, 100);
  const b6b = checkVesselCapacity(55, 100);
  check(
    'B6. Vượt dung tích bình (220 mL > bình 100 mL): báo "bình không đủ chỗ"; 55 mL thì đủ chỗ',
    !b6a.ok &&
      (b6a.messageVi ?? '').includes('không đủ chỗ') &&
      b6b.ok &&
      b6b.messageVi === null,
    `msg=${b6a.messageVi ?? ''}`,
  );

  const b7a = sol('naoh-hcl', [g('naoh', 5), ml('hcl', 30, 1)]);
  check(
    'B7. Rót thêm nước loãng ra: dd NaOH dư pH 14,50 (30 mL) → rót thêm 70 mL nước (V = 100 mL) → pH 13,98 (tính trên V thực tế, G6)',
    PH(phOf(b7a, 30), 14.5) && PH(phOf(b7a, 100), 13.98),
    `ph30=${phOf(b7a, 30).toFixed(2)} ph100=${phOf(b7a, 100).toFixed(2)}`,
  );

  // B8 — hai lần rót liên tiếp (qua adapter: số mol cộng dồn trong bình).
  const b8 = vesselStoichFromState({
    vesselGasReaction: 'zn-hcl',
    vesselSolidType: 'zn',
    vesselReactionStartMassG: 5,
    vesselSolidMassG: 5,
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 40,
    phAcidMmol: 40, // 20 mL + 20 mL HCl 1 M
  });
  check(
    'B8. Hai lần rót liên tiếp (20 + 20 mL HCl vào 5 g Zn): tính trên TỔNG lượng — HCl hết, Zn phản ứng 1,30 g, H₂ 496 mL, Zn dư 3,70 g',
    b8 !== null &&
      b8.solution.limitingId === 'hcl' &&
      G(b8.solution.reactedMoles['zn'] * 65, 1.3) &&
      ML(b8.solution.products['h2'].ml ?? 0, 496) &&
      G(b8.solution.excess['zn'].grams, 3.7),
    b8 ? `h2=${(b8.solution.products['h2'].ml ?? 0).toFixed(0)}` : 'adapter=null',
  );
}

// ---------------------------------------------------------------------------
// Q1–Q6. Quỳ tím + pH sau phản ứng
// ---------------------------------------------------------------------------
function testLitmusAndPh(): void {
  console.log('Q. Quỳ tím + pH sau phản ứng (mục 6 + 8.4):');

  const q1a = litmusColorForPh(1, 'blue');
  const q1b = litmusColorForPh(1, 'red');
  const q1c = litmusColorForPh(7, 'blue');
  const q1d = litmusColorForPh(7, 'red');
  const q1e = litmusColorForPh(13, 'blue');
  const q1f = litmusColorForPh(13, 'red');
  const q1g = litmusColorForPh(5, 'blue');
  check(
    'Q1a. pH ≤ 4,5: quỳ xanh → ĐỎ, quỳ đỏ giữ đỏ',
    q1a.state === 'red' && q1b.state === 'red' && q1a.redFraction === 1,
    `blue=${q1a.state} red=${q1b.state}`,
  );
  check(
    'Q1b. pH = 7: cả hai quỳ → TÍM (màu tím gốc, t ≈ 0,34)',
    q1c.state === 'purple' && q1d.state === 'purple' && approx(q1c.redFraction, 0.34, 0.02),
    `t=${q1c.redFraction.toFixed(2)}`,
  );
  check(
    'Q1c. pH ≥ 8,3: quỳ đỏ → XANH, quỳ xanh giữ xanh',
    q1e.state === 'blue' && q1f.state === 'blue' && q1f.redFraction === 0,
    `blue=${q1e.state} red=${q1f.state}`,
  );
  check(
    'Q1d. pH = 5 (giữa khoảng): cả hai quỳ tím đỏ (nội suy đúng t ≈ 0,87)',
    q1g.state === 'purple' && approx(q1g.redFraction, 0.87, 0.02),
    `t=${q1g.redFraction.toFixed(2)}`,
  );

  const q2a = litmusColorForPh(3.5, 'blue', true);
  const q2b = litmusColorForPh(3.5, 'red', true);
  const r6b = sol('zn-br2', [g('zn', 0.2), ml('br2', 30, 0.21)]);
  check(
    'Q2. Br₂ dư → tẩy màu: cả hai quỳ nhạt dần → trắng ngà #F5F0DC, cờ bleaching = true',
    q2a.state === 'bleached' &&
      q2a.colorHex === '#F5F0DC' &&
      q2b.state === 'bleached' &&
      computePostReactionPh(r6b, 30).bleaching,
    `blue=${q2a.colorHex}`,
  );

  check(
    'Q3. Không có dung dịch (Zn+S khô, Na+Cl₂ khí, Fe+Cl₂ khí): quỳ tím trả về "không thử được"',
    !litmusTestable('zn-s-heated') &&
      !litmusTestable('na-cl') &&
      !litmusTestable('fe-cl') &&
      litmusTestable('zn-hcl') &&
      DISSOLVED_PRODUCT_PH['fe-cl'] === 2.5 &&
      litmusColorForPh(DISSOLVED_PRODUCT_PH['fe-cl'], 'blue').state === 'red',
    `feCl3 pH=2,5 → quỳ xanh đỏ`,
  );

  // Q4 — pH sau trung hòa 3 trường hợp (R10, R11) qua adapter phPaperEngine.
  const q4cases: { name: string; s: StoichSolution; v: number; expectDisplay: number }[] = [
    { name: 'R10 NaOH dư', s: sol('naoh-hcl', [g('naoh', 5), ml('hcl', 30, 1)]), v: 30, expectDisplay: 14 },
    { name: 'R10 HCl dư', s: sol('naoh-hcl', [g('naoh', 1), ml('hcl', 30, 1)]), v: 30, expectDisplay: 1 },
    { name: 'R10 vừa đủ', s: sol('naoh-hcl', [g('naoh', 1.2), ml('hcl', 30, 1)]), v: 30, expectDisplay: 7 },
    { name: 'R11 NaOH dư', s: sol('naoh-h2so4', [g('naoh', 5), ml('h2so4', 30, 1)]), v: 30, expectDisplay: 14 },
    { name: 'R11 H₂SO₄ dư', s: sol('naoh-h2so4', [g('naoh', 1), ml('h2so4', 30, 1)]), v: 30, expectDisplay: 1 },
    { name: 'R11 vừa đủ', s: sol('naoh-h2so4', [g('naoh', 2.4), ml('h2so4', 30, 1)]), v: 30, expectDisplay: 7 },
  ];
  for (const c of q4cases) {
    const enginePh = computePostReactionPh(c.s, c.v).phDisplay;
    const viaPaper = measureSolutionPh(stoichToPhInput(c.s, c.v)).ph;
    check(
      `Q4. ${c.name} → pH hiển thị ${c.expectDisplay} (engine ${enginePh} = giấy vạn năng ${viaPaper})`,
      enginePh === c.expectDisplay && viaPaper === c.expectDisplay,
      `engine=${enginePh} paper=${viaPaper}`,
    );
  }

  const r12c = sol('naoh-br2', [g('naoh', 0.5), ml('br2', 30, 0.21)]);
  const r13c = sol('agno3-hcl', [ml('agno3', 20, 0.1), ml('hcl', 2, 1)]);
  check(
    'Q5a. Vừa đủ nhưng KHÔNG trung tính: R12 → pH ≈ 10,5 (NaBrO thủy phân)',
    PH(phOf(r12c, 30), 10.5),
    `ph=${phOf(r12c, 30).toFixed(2)}`,
  );
  check(
    'Q5b. Vừa đủ nhưng KHÔNG trung tính: R13 → pH 1,04 (HNO₃ là acid mạnh)',
    PH(phOf(r13c, 22), 1.04),
    `ph=${phOf(r13c, 22).toFixed(2)}`,
  );

  // Q6 — engine nhất quán với các engine đã có + bảng phản ứng đủ 23
  // (R1–R16 + R19 Na + H₂O + R20 HNO₃+NaOH + R21 FeCl₃+NaOH
  // + R22 NaOH rắn + AgNO₃ + R17 Al + O₂ + 2 phản ứng hòa tan tái sử dụng
  // nacl-water / fecl3-water). GHI CHÚ: số 23 gồm cả 4 phản ứng của
  // agent tái sử dụng đang chạy song song — nếu đợt đó thêm phản ứng
  // (VD: đun Cu(OH)₂ → CuO, Q6) thì cập nhật lại số này lúc gộp.
  const r15a = sol('na-cl', [g('na', 0.5), ml('cl2', 250)]);
  check(
    'Q6a. Engine có đủ 24 phản ứng nền R1–R16 + R17 + R18 + R19 + R20 + R21 + R22 + hòa tan tái sử dụng (và hỗ trợ thêm phản ứng 12 hóa chất)',
    Object.keys(STOICH_REACTIONS).length >= 24 &&
      ['zn-hcl', 'zn-h2so4', 'caco3-hcl', 'caco3-h2so4', 'zn-cuso4', 'zn-br2', 'zn-s-heated', 'naoh-water', 'naoh-cuso4', 'naoh-hcl', 'naoh-h2so4', 'naoh-br2', 'naoh-agno3', 'agno3-hcl', 'cu-agno3', 'na-cl', 'fe-cl', 'al-o2', 'p-o2', 'hno3-naoh', 'fecl3-naoh', 'nacl-water', 'fecl3-water', 'na-h2o'].every(
        (id) => STOICH_REACTIONS[id] !== undefined,
      ),
    `count=${Object.keys(STOICH_REACTIONS).length}`,
  );
  check(
    'Q6b. R15 nhất quán với naClEngine: 0,5 g Na → NaCl 1,18 g, Na dư 0,04 g (không làm tròn thành vừa đủ)',
    G(r15a.products['nacl'].grams, 1.18) && G(r15a.excess['na'].grams, 0.04) && !r15a.isExact,
  );
  check(
    'Q6c. extentMoles trả về để đợt sau tính nhiệt lượng (R1 mẫu: 0,0150 mol; R8: 0,125 mol)',
    MOL(sol('zn-hcl', [g('zn', 5), ml('hcl', 30, 1)]).extentMoles, 0.015) &&
      MOL(sol('naoh-water', [g('naoh', 5)]).extentMoles, 0.125),
  );
  check(
    'Q6d. Tỉ lệ hiệu ứng 3D: mẫu = 1,0; một nửa lượng = 0,5; gấp đôi = 1,5 (kẹp); 0 mol = 0,15 (kẹp dưới)',
    approx(effectScale(0.015, 0.015), 1) &&
      approx(effectScale(0.0075, 0.015), 0.5) &&
      approx(effectScale(0.03, 0.015), 1.5) &&
      approx(effectScale(0, 0.015), 0.15),
  );
}

// ---------------------------------------------------------------------------
// Thẻ kết quả — 4 bước tính (mục 7)
// ---------------------------------------------------------------------------
function testResultCardData(): void {
  console.log('S. Thẻ kết quả — 4 bước tính (mục 7):');
  const r1a = vesselStoichFromState({
    vesselGasReaction: 'zn-hcl',
    vesselSolidType: 'zn',
    vesselReactionStartMassG: 5,
    vesselSolidMassG: 5,
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 30,
    phAcidMmol: 30,
  });
  check(
    'S1. Adapter từ trạng thái bình: Zn 5 g + HCl 30 mL → HCl hết, H₂ 372 mL',
    r1a !== null &&
      r1a.solution.limitingId === 'hcl' &&
      ML(r1a.solution.products['h2'].ml ?? 0, 372),
    r1a ? `lim=${r1a.solution.limitingId}` : 'adapter=null',
  );
  if (r1a) {
    const card = buildStoichCardData(r1a);
    check(
      'S2. Thẻ hiện đúng số đã nhập: "Zn 5,00 g · HCl 1 M × 30 mL"',
      card.inputLine.includes('5,00 g') && card.inputLine.includes('30 mL'),
      `inputLine=${card.inputLine}`,
    );
    check(
      'S3. Bước 1–2: n(Zn) = 0,0769 mol, n(HCl) = 0,030 mol; "HCl hết, Zn dư"',
      card.step1Lines.some((l) => l.includes('0,0769')) &&
        card.step1Lines.some((l) => l.includes('0,0300')) &&
        card.step2Line.includes('HCl hết'),
      `step2=${card.step2Line}`,
    );
    check(
      'S4. Bước 3–4: H₂ 372 mL, ZnCl₂ 2,04 g; Zn dư 4,03 g; gợi ý "không làm thêm được sản phẩm"',
      card.step3Lines.some((l) => l.includes('372 mL')) &&
        card.step3Lines.some((l) => l.includes('2,04 g')) &&
        card.step4Lines.some((l) => l.includes('4,03 g')) &&
        card.hints.some((h) => h.includes('không làm thêm được sản phẩm')),
      `hints=${card.hints.join(' | ')}`,
    );
    check(
      'S5. Dòng pH + quỳ tím: "pH ≈ 5" và "quỳ xanh → tím"',
      card.phLine.includes('pH ≈ 5') && card.litmusLine.includes('quỳ xanh'),
      `phLine=${card.phLine}`,
    );
  }
  const empty = vesselStoichFromState({
    vesselGasReaction: 'zn-hcl',
    vesselSolidType: 'zn',
    vesselSolidMassG: 0,
    liquidSubstance: 'hcl',
    baseLiquidLevelMl: 30,
    phAcidMmol: 30,
  });
  check(
    'S6. Chưa đủ chất (0 g Zn): adapter vẫn trả kết quả + thẻ hiện "Chưa đủ chất để phản ứng"',
    empty !== null &&
      empty.solution.insufficient &&
      buildStoichCardData(empty).insufficientNote !== null,
    empty ? `insufficient=${empty.solution.insufficient}` : 'adapter=null',
  );
  const liq = vesselStoichFromState({
    liquidReaction: 'naoh-hcl',
    baseLiquidLevelMl: 40,
    phAcidMmol: 20,
    phBaseMmol: 2,
  });
  check(
    'S7. Phản ứng lỏng–lỏng qua adapter: 20 mL HCl + 20 mL NaOH 0,1 M → NaOH hết, HCl dư 0,018 mol',
    liq !== null &&
      liq.solution.limitingId === 'naoh' &&
      MOL(liq.solution.excess['hcl'].moles, 0.018),
    liq ? `lim=${liq.solution.limitingId}` : 'adapter=null',
  );
  const none = vesselStoichFromState({
    vesselGasReaction: 'none',
    liquidReaction: 'none',
  });
  check('S8. Bình trống: adapter trả về null (thẻ không hiện mục định lượng)', none === null);
}

testUnitConversions();
testReactions();
testEdgeCases();
testLitmusAndPh();
testResultCardData();

// ---------------------------------------------------------------------------
// I. Tích hợp: catalog quỳ tím + model 3D + phAgMmol
// ---------------------------------------------------------------------------
function fakeInstance(state: Record<string, unknown>): SceneInstance {
  return {
    instanceId: 'test-litmus',
    instanceState: state,
  } as unknown as SceneInstance;
}

function litmusTipHex(strip: THREE.Group): string {
  const tip = strip.getObjectByName('litmus_strip_tip') as THREE.Mesh;
  return `#${(tip.material as THREE.MeshStandardMaterial).color
    .getHexString()
    .toUpperCase()}`;
}

const LITMUS_CATALOG = [
  { assetId: 'OL3D-EQP-LTM-0001', archetype: 'litmus-paper-booklet-blue', rootName: 'litmus-paper-booklet-blue' },
  { assetId: 'OL3D-EQP-LTM-0002', archetype: 'litmus-paper-booklet-red', rootName: 'litmus-paper-booklet-red' },
];

function testIntegration(): void {
  console.log('I. Tích hợp: catalog quỳ tím + model 3D + phAgMmol:');
  check(
    'I1. Catalog có đúng 97 mục (84 thiết bị + 13 mẫu vật) và đã xóa 2 mẩu quỳ tím rời',
    MOCK_EQUIPMENT_ASSETS.length === 97 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 84 &&
      MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen').length === 13 &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-LTM-0003') &&
      !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-LTM-0004'),
    `count=${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  for (const item of LITMUS_CATALOG) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    check(
      `I2. Catalog có ${item.assetId} (archetype ${item.archetype})`,
      asset?.geometry.proceduralArchetype === item.archetype,
      `arch=${asset?.geometry.proceduralArchetype}`,
    );
  }
  for (const item of LITMUS_CATALOG) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    if (!asset) continue;
    const group = buildProceduralEquipmentGroup(asset, false);
    check(
      `I3. Catalog → buildProceduralEquipmentGroup dựng đúng ${item.assetId}`,
      group.getObjectByName(item.rootName) !== undefined,
    );
  }

  // Tập quỳ xanh: 6 mẩu + dải băng; đồng bộ số mẩu còn lại.
  const booklet = buildLitmusBookletModel('blue');
  const strips = Array.from({ length: LITMUS_STRIP_COUNT }, (_, i) =>
    booklet.getObjectByName(`litmus_booklet_strip_${i}`),
  );
  check(
    'I4. Tập quỳ xanh: đủ 6 mẩu quỳ + dải băng giữ + nhãn QUỲ XANH',
    strips.every((s) => s !== undefined) &&
      booklet.getObjectByName('litmus_booklet_band') !== undefined &&
      booklet.getObjectByName('litmus_booklet_label') !== undefined,
    `strips=${strips.filter((s) => s !== undefined).length}`,
  );
  applyLitmusBookletState(
    booklet,
    fakeInstance({ litmusStripsLeft: 2 }),
  );
  check(
    'I5. applyLitmusBookletState: litmusStripsLeft = 2 → chỉ 2 mẩu quỳ hiện',
    strips.filter((s) => s?.visible).length === 2,
    `visible=${strips.filter((s) => s?.visible).length}`,
  );

  // Mẩu quỳ xanh: đầu nhúng loang sang đỏ khi đo acid (0,8 s).
  const strip = buildLitmusStripModel('blue');
  check(
    'I6. Mẩu quỳ xanh chưa đo: đầu nhúng màu xanh gốc #2563EB',
    litmusTipHex(strip) === '#2563EB',
    `tip=${litmusTipHex(strip)}`,
  );
  const measuredInst = fakeInstance({
    litmusStripColor: 'blue',
    litmusStripState: 'measured',
    litmusMeasuredPh: 1,
    litmusMeasuredColorHex: '#DC2626',
    litmusMeasuredAtSec: 10,
    litmusBleaching: false,
  });
  stepLitmusStripAnimation(strip, measuredInst, 10.9);
  check(
    'I7. Quỳ xanh nhúng HCl (pH ≈ 1): sau 0,9 s đầu quỳ hóa đỏ #DC2626',
    litmusTipHex(strip) === '#DC2626',
    `tip=${litmusTipHex(strip)}`,
  );
  // Br₂ dư: nhạt dần sang trắng ngà sau ~3 s.
  const bleachInst = fakeInstance({
    litmusStripColor: 'blue',
    litmusStripState: 'measured',
    litmusMeasuredPh: 3.5,
    litmusMeasuredColorHex: '#E07840',
    litmusMeasuredAtSec: 10,
    litmusBleaching: true,
  });
  stepLitmusStripAnimation(strip, bleachInst, 13.1);
  check(
    'I8. Br₂ dư: sau 3,1 s đầu quỳ nhạt sang trắng ngà #F5F0DC',
    litmusTipHex(strip) === '#F5F0DC',
    `tip=${litmusTipHex(strip)}`,
  );

  // phAgMmol: adapter suy ra R13 từ trạng thái bình (AgNO₃ 2 mmol + HCl 20 mmol).
  const ag = vesselStoichFromState({
    liquidReaction: 'agno3-hcl',
    baseLiquidLevelMl: 40,
    phAcidMmol: 20,
    phAgMmol: 2,
  });
  check(
    'I9. phAgMmol nối đúng adapter: 20 mL HCl + 20 mL AgNO₃ 0,1 M → AgNO₃ hết, AgCl 0,29 g, pH ≈ 0,30',
    ag !== null &&
      ag.solution.limitingId === 'agno3' &&
      G(ag.solution.products['agcl'].grams, 0.29) &&
      PH(ag.ph.ph, 0.3),
    ag ? `lim=${ag.solution.limitingId} ph=${ag.ph.ph.toFixed(2)}` : 'adapter=null',
  );
}

testIntegration();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
