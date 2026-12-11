/**
 * Test phản ứng NaOH RẮN + AgNO₃ → Ag₂O↓ nâu đen (R22) cho OpenLab 3D.
 * Chạy bằng: npx tsx kiem-thu/natri-hidroxit-agno3.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * HÓA HỌC (Tran quyết 2026-12-03 23:21: làm luôn, sát thực tế, đúng
 * tính chất hóa học — kiểm chứng trước khi code):
 *  2AgNO₃ + 2NaOH → Ag₂O↓ + 2NaNO₃ + H₂O
 *  qua trung gian AgOH KHÔNG BỀN (2AgOH → Ag₂O↓ + H₂O ngay ở nhiệt độ
 *  phòng). Kết tủa thật là Ag₂O MÀU NÂU ĐEN, KHÔNG phải trắng — điểm
 *  học sinh hay nhầm, app phải thể hiện đúng.
 *  Nguồn: rdsic.edu.vn/blog/hoa/naoh-agno3-hien-tuong-vi-cb.html và
 *  hoahoc24h.com/phuong-trinh-hoa-hoc/agno3-naoh/ (SGK KHTN 9 không
 *  nêu rõ cặp này — đặc tả STOICHIOMETRY-SPEC.md §9(c) trước đây ghi
 *  code cố tình KHÔNG implement; nay Tran quyết làm nên ghi R22).
 *  NaOH dùng dạng RẮN (viên, lọ NaOH rắn đã có): viên tan tỏa nhiệt
 *  25 → 40 °C (theo đặc tả NaOH) rồi mới phản ứng với dung dịch
 *  AgNO₃ 0,1 M. Lượng NaOH rắn nhập bằng ô nhập số tự do của thìa
 *  (nhập số gam rồi nhấn OK — đã có sẵn, không làm thêm UI).
 *
 * Gồm 4 tầng:
 *  A. Engine định lượng chung (stoichiometry.ts, R22): vừa đủ / NaOH
 *     dư / AgNO₃ dư / thiếu chất / quỳ tím.
 *  B. Engine ống nghiệm (reactionSimulator.ts): resolver, spec ống
 *     nghiệm, nhiệt độ hòa tan, ranh giới lỏng–lỏng vẫn 'none'.
 *  C. Adapter thẻ kết quả (vesselStoichFromState + buildStoichCardData).
 *  D. Model 3D: mesh kết tủa Ag₂O nâu đen trong bình.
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

import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import { syncVesselSolidAndReactionFx } from '../src/phong-lab-3d/hoa-chat/chai-3d';
import {
  STOICH_REACTIONS,
  buildStoichCardData,
  computePostReactionPh,
  litmusColorForPh,
  solveStoichiometry,
  vesselStoichFromState,
  type StoichInputAmount,
  type StoichSolution,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import {
  TUBE_REACTIONS,
  reactionTemperatureAt,
  resolveLiquidReaction,
  resolveTubeReaction,
} from '../src/phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';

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
function phDisplayOf(s: StoichSolution, totalMl: number): number {
  return computePostReactionPh(s, totalMl).phDisplay;
}

function fakeVesselInstance(
  state: Record<string, unknown>,
): SceneInstance {
  return {
    instanceId: 'test-vessel',
    instanceState: state,
  } as unknown as SceneInstance;
}

// ---------------------------------------------------------------------------
// A. Engine định lượng chung (R22)
// ---------------------------------------------------------------------------
function testStoichiometry(): void {
  console.log('A. Engine định lượng chung (R22 — 2NaOH + 2AgNO₃ → Ag₂O↓ + 2NaNO₃ + H₂O):');
  const def = STOICH_REACTIONS['naoh-agno3'];
  check(
    'A1. R22 có trong bảng: phương trình đúng, NaOH rắn + AgNO₃ 0,1 M, sản phẩm Ag₂O 232 + NaNO₃ 85',
    def !== undefined &&
      def.equation === '2NaOH + 2AgNO₃ → Ag₂O↓ + 2NaNO₃ + H₂O' &&
      def.reactants[0].id === 'naoh' &&
      def.reactants[0].phase === 'solid' &&
      def.reactants[1].id === 'agno3' &&
      def.products.some((p) => p.id === 'ag2o' && p.molarMass === 232) &&
      def.products.some((p) => p.id === 'nano3' && p.molarMass === 85),
    `eq=${def?.equation}`,
  );

  // Vừa đủ: AgNO₃ 20 mL × 0,1 M = 0,002 mol → NaOH 0,002 mol = 0,08 g.
  const exact = sol('naoh-agno3', [g('naoh', 0.08), ml('agno3', 20, 0.1)]);
  check(
    'A2. Vừa đủ: NaOH 0,08 g + AgNO₃ 20 mL → hai chất cùng hết, Ag₂O 0,23 g, NaNO₃ 0,17 g, pH = 7',
    exact.isExact &&
      exact.limitingId === 'naoh' &&
      G(exact.products['ag2o'].grams, 0.23) &&
      G(exact.products['nano3'].grams, 0.17) &&
      PH(phOf(exact, 20), 7),
    `ag2o=${exact.products['ag2o'].grams.toFixed(2)}g nano3=${exact.products['nano3'].grams.toFixed(2)}g ph=${phOf(exact, 20).toFixed(2)}`,
  );

  // NaOH dư (mẫu 5 g + AgNO₃ 30 mL): AgNO₃ hết, Ag₂O 0,35 g, NaOH dư 4,88 g.
  const naohExcess = sol('naoh-agno3', [g('naoh', 5), ml('agno3', 30, 0.1)]);
  check(
    'A3. NaOH dư: NaOH 5 g + AgNO₃ 30 mL → AgNO₃ hết, Ag₂O 0,35 g, NaOH dư 4,88 g, pH hiển thị 14',
    naohExcess.limitingId === 'agno3' &&
      !naohExcess.isExact &&
      G(naohExcess.products['ag2o'].grams, 0.35) &&
      G(naohExcess.excess['naoh'].grams, 4.88) &&
      phDisplayOf(naohExcess, 30) === 14,
    `ag2o=${naohExcess.products['ag2o'].grams.toFixed(2)}g du=${naohExcess.excess['naoh'].grams.toFixed(2)}g ph=${phDisplayOf(naohExcess, 30)}`,
  );

  // AgNO₃ dư: NaOH 0,04 g (0,001 mol) + AgNO₃ 30 mL (0,003 mol).
  const agExcess = sol('naoh-agno3', [g('naoh', 0.04), ml('agno3', 30, 0.1)]);
  check(
    'A4. AgNO₃ dư: NaOH 0,04 g + AgNO₃ 30 mL → NaOH hết, AgNO₃ dư 0,002 mol, Ag₂O 0,12 g, pH ≈ 5,5 (Ag⁺ thủy phân nhẹ)',
    agExcess.limitingId === 'naoh' &&
      !agExcess.isExact &&
      MOL(agExcess.excess['agno3'].moles, 0.002) &&
      G(agExcess.products['ag2o'].grams, 0.12) &&
      PH(phOf(agExcess, 30), 5.5),
    `du=${agExcess.excess['agno3'].moles.toFixed(4)}mol ag2o=${agExcess.products['ag2o'].grams.toFixed(2)}g ph=${phOf(agExcess, 30).toFixed(2)}`,
  );

  // Thiếu chất: chưa cho NaOH.
  const missing = sol('naoh-agno3', [g('naoh', 0), ml('agno3', 30, 0.1)]);
  check(
    'A5. Thiếu chất: NaOH 0 g + AgNO₃ 30 mL → chưa phản ứng được (insufficient)',
    missing.insufficient && missing.limitingId === null,
    `insufficient=${missing.insufficient}`,
  );

  // Quỳ tím theo pH sau phản ứng.
  check(
    'A6. Quỳ tím: NaOH dư (pH ≈ 14,6) → quỳ xanh giữ xanh, quỳ đỏ hóa xanh; AgNO₃ dư (pH 5,5) → quỳ xanh tím; vừa đủ (pH 7) → tím',
    litmusColorForPh(phOf(naohExcess, 30), 'blue').state === 'blue' &&
      litmusColorForPh(phOf(naohExcess, 30), 'red').state === 'blue' &&
      litmusColorForPh(phOf(agExcess, 30), 'blue').state === 'purple' &&
      litmusColorForPh(phOf(exact, 20), 'blue').state === 'purple',
  );
}

// ---------------------------------------------------------------------------
// B. Engine ống nghiệm
// ---------------------------------------------------------------------------
function testTubeEngine(): void {
  console.log('B. Engine ống nghiệm (reactionSimulator):');
  const rx = resolveTubeReaction('naoh', 'none', 'agno3', 30, false);
  check(
    'B1. Viên NaOH rắn + dung dịch AgNO₃ 30 mL → naoh-agno3',
    rx.reaction === 'naoh-agno3',
    `rx=${rx.reaction}`,
  );
  const spec = TUBE_REACTIONS['naoh-agno3'];
  check(
    'B2. Spec ống nghiệm: phương trình đúng, tỏa nhiệt 25→40 °C (hòa tan NaOH), không khí, 6 s, kết tủa Ag₂O nâu đen',
    spec.equation === '2NaOH + 2AgNO₃ → Ag₂O↓ + 2NaNO₃ + H₂O' &&
      spec.thermal === 'tỏa nhiệt' &&
      spec.tempStartC === 25 &&
      spec.tempEndC === 40 &&
      spec.gas === 'none' &&
      spec.durationSec === 6 &&
      spec.solidEnd === 'ag2o-nau-den' &&
      spec.observations.some((o) => o.includes('nâu đen')) &&
      spec.observations.some((o) => o.includes('AgOH') && o.includes('không bền')),
    `eq=${spec.equation}`,
  );
  check(
    'B3. Nhiệt độ nội suy đúng (0 → 25 °C, 0.5 → 32,5 °C, 1 → 40 °C)',
    approx(reactionTemperatureAt(spec, 0), 25) &&
      approx(reactionTemperatureAt(spec, 0.5), 32.5) &&
      approx(reactionTemperatureAt(spec, 1), 40),
  );
  check(
    'B4. Ranh giới: NaOH DUNG DỊCH 0,1 M + AgNO₃ (lỏng–lỏng) vẫn chưa phản ứng — chỉ NaOH RẮN mới làm R22 (giữ test A20 cũ)',
    resolveLiquidReaction('naoh', 'agno3') === 'none' &&
      resolveLiquidReaction('agno3', 'naoh') === 'none',
  );
  check(
    'B5. Không có dung dịch / không có chất rắn → không phản ứng',
    resolveTubeReaction('naoh', 'none', undefined, 0, false).reaction === 'none' &&
      resolveTubeReaction('none', 'none', 'agno3', 30, false).reaction === 'none',
  );
  check(
    'B6. Hồi quy: NaOH + CuSO₄ → naoh-cuso4, NaOH + nước → naoh-water (không đổi)',
    resolveTubeReaction('naoh', 'none', 'cuso4', 30, false).reaction === 'naoh-cuso4' &&
      resolveTubeReaction('naoh', 'none', 'water', 30, false).reaction === 'naoh-water',
  );
}

// ---------------------------------------------------------------------------
// C. Adapter thẻ kết quả
// ---------------------------------------------------------------------------
function testResultCard(): void {
  console.log('C. Adapter thẻ kết quả (vesselStoichFromState + buildStoichCardData):');
  const st = vesselStoichFromState({
    vesselGasReaction: 'naoh-agno3',
    vesselSolidType: 'naoh',
    vesselReactionStartMassG: 5,
    vesselSolidMassG: 5,
    liquidSubstance: 'agno3',
    baseLiquidLevelMl: 30,
    phAgMmol: 3,
  });
  check(
    'C1. Trạng thái bình NaOH 5 g + AgNO₃ 30 mL → AgNO₃ hết, Ag₂O 0,35 g, pH hiển thị 14',
    st !== null &&
      st.solution.limitingId === 'agno3' &&
      G(st.solution.products['ag2o'].grams, 0.35) &&
      st.ph.phDisplay === 14,
    `ag2o=${st?.solution.products['ag2o'].grams.toFixed(2)}g ph=${st?.ph.phDisplay}`,
  );
  if (st) {
    const card = buildStoichCardData(st);
    check(
      'C2. Thẻ kết quả hiện đủ 4 bước: dòng nhập có NaOH + AgNO₃, bước 2 ghi AgNO₃ hết, bước 3 có Ag₂O 0,35 g, pH ≈ 14',
      card.inputLine.includes('NaOH') &&
        card.inputLine.includes('AgNO₃') &&
        card.step2Line.includes('AgNO₃ hết') &&
        card.step3Lines.some((l) => l.includes('Ag₂O') && l.includes('0,35')) &&
        card.phLine.includes('pH ≈ 14'),
      `step2=${card.step2Line} phLine=${card.phLine}`,
    );
  }
  const stExact = vesselStoichFromState({
    vesselGasReaction: 'naoh-agno3',
    vesselSolidType: 'naoh',
    vesselReactionStartMassG: 0.08,
    vesselSolidMassG: 0.08,
    liquidSubstance: 'agno3',
    baseLiquidLevelMl: 20,
    phAgMmol: 2,
  });
  check(
    'C3. Trạng thái bình vừa đủ (NaOH 0,08 g + AgNO₃ 20 mL) → thẻ hiện pH = 7, không còn chất dư',
    stExact !== null &&
      stExact.solution.isExact &&
      stExact.ph.ph === 7 &&
      buildStoichCardData(stExact).step4Lines.some((l) => l.includes('Không còn chất dư')),
    `ph=${stExact?.ph.ph}`,
  );
}

// ---------------------------------------------------------------------------
// D. Model 3D — kết tủa Ag₂O nâu đen
// ---------------------------------------------------------------------------
function testPrecipitate3D(): void {
  console.log('D. Model 3D — kết tủa Ag₂O nâu đen trong bình:');
  const vessel = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vessel,
    fakeVesselInstance({
      vesselSolidType: 'naoh',
      vesselSolidMassG: 5,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'naoh-agno3',
      vesselPrecipitate: 'ag2o',
      reactionProgress: 0.5,
      liquidLevelMl: 30,
      liquidSubstance: 'agno3',
    }),
    'beaker-bomex-100',
  );
  const ag2o = vessel.getObjectByName('vessel_solid_ag2o');
  const ag2oMat = ag2o instanceof THREE.Mesh
    ? (ag2o.material as THREE.MeshStandardMaterial)
    : undefined;
  const naohMesh = vessel.getObjectByName('vessel_solid_naoh');
  const bubbles = vessel.getObjectByName('chem_vessel_bubbles');
  check(
    'D1. NaOH + AgNO₃: mesh kết tủa Ag₂O hiện ở đáy (progress 0.5)',
    ag2o !== undefined && ag2o.visible === true,
  );
  check(
    'D2. Kết tủa Ag₂O có màu nâu đen (0x5D3A1A) — KHÔNG phải trắng như AgOH/AgCl',
    ag2oMat !== undefined && ag2oMat.color.getHex() === 0x5d3a1a,
    `hex=0x${ag2oMat?.color.getHex().toString(16).toUpperCase()}`,
  );
  check(
    'D3. Viên NaOH hiện và nhỏ dần theo tiến trình (scale ≈ 0.69 ở progress 0.5), không bọt khí',
    naohMesh !== undefined &&
      naohMesh.visible === true &&
      approx(naohMesh.scale.x, 0.69, 0.02) &&
      (bubbles === undefined || bubbles.visible === false),
    `scale.x=${naohMesh?.scale.x.toFixed(2)}`,
  );

  // Chỉ có cờ precipitate (phòng thủ: đường rót chưa kịp gán gasReaction).
  const vessel2 = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vessel2,
    fakeVesselInstance({
      vesselSolidType: 'none',
      vesselSolidMassG: 0,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'none',
      vesselPrecipitate: 'ag2o',
      reactionProgress: 0,
      liquidLevelMl: 30,
      liquidSubstance: 'agno3',
    }),
    'beaker-bomex-100',
  );
  const ag2o2 = vessel2.getObjectByName('vessel_solid_ag2o');
  check(
    'D4. Chỉ có vesselPrecipitate = ag2o (không có gasReaction) → mesh vẫn hiện',
    ag2o2 !== undefined && ag2o2.visible === true,
  );

  // Phản ứng khác → Ag₂O ẩn, Cu(OH)₂ hiện.
  const vessel3 = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vessel3,
    fakeVesselInstance({
      vesselSolidType: 'naoh',
      vesselSolidMassG: 5,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'naoh-cuso4',
      vesselPrecipitate: 'cuoh2',
      reactionProgress: 0.5,
      liquidLevelMl: 30,
      liquidSubstance: 'cuso4',
    }),
    'beaker-bomex-100',
  );
  const ag2o3 = vessel3.getObjectByName('vessel_solid_ag2o');
  const cuoh2 = vessel3.getObjectByName('vessel_solid_cuoh2');
  check(
    'D5. NaOH + CuSO₄: Ag₂O ẩn, Cu(OH)₂ xanh lam hiện (không lẫn kết tủa)',
    ag2o3 !== undefined &&
      ag2o3.visible === false &&
      cuoh2 !== undefined &&
      cuoh2.visible === true,
  );
}

async function main(): Promise<void> {
  testStoichiometry();
  testTubeEngine();
  testResultCard();
  testPrecipitate3D();
  console.log(`\nnaohAgno3: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
