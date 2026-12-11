/**
 * Test lọ dung dịch Sulfuric acid loãng (H₂SO₄ 1 M, 250 mL).
 * Chạy bằng: npx tsx kiem-thu/axit-sunfuric.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 2 tầng:
 *  A. Test thuần logic: hoachatData (spec lọ H₂SO₄) + reactionSimulator
 *     (Zn + H₂SO₄, CaCO₃ + H₂SO₄, các cặp không phản ứng, trung hòa
 *     NaOH + H₂SO₄, AgNO₃ + H₂SO₄ không bịa kết tủa, ghi chú Cu/quỳ).
 *  B. Test tích hợp qua model thật: buildHoachatBottleModel +
 *     buildProceduralEquipmentGroup (catalog OL3D-EQP-CHM-H2SO4) →
 *     rót cạn/mở nắp (updateHoachatBottlePourVolume /
 *     stepHoachatBottleAnimation) + hiệu ứng trong bình
 *     (syncVesselSolidAndReactionFx: Zn nhỏ dần, CaSO₄ trắng lắng đáy,
 *     bọt khí CO₂/H₂, bột S nổi trên mặt thoáng).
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
  HOACHAT_BY_ARCHETYPE,
  HOACHAT_BY_ID,
} from '../src/phong-lab-3d/hoa-chat/du-lieu';
import {
  buildHoachatBottleModel,
  stepHoachatBottleAnimation,
  syncVesselSolidAndReactionFx,
  updateHoachatBottlePourVolume,
} from '../src/phong-lab-3d/hoa-chat/chai-3d';
import { PIPETTE_LIQUID_STYLE } from '../src/phong-lab-3d/hoa-chat/pipet-3d';
import {
  LIQUID_REACTIONS,
  SAMPLE_EXPERIMENTS,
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

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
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
// A. Logic thuần: dữ liệu lọ + phản ứng
// ---------------------------------------------------------------------------
function testDataAndReactions(): void {
  console.log('A. Dữ liệu lọ H₂SO₄ + phản ứng (reactionSimulator):');
  const spec = HOACHAT_BY_ID.h2so4;
  check('A1. HOACHAT_BY_ID có lọ h2so4 (archetype chemical-bottle-h2so4, order 7)', spec !== undefined && spec.archetype === 'chemical-bottle-h2so4' && spec.order === 7, `archetype=${spec?.archetype}`);
  check('A2. Lọ H₂SO₄: lỏng, 250 mL, 1 M, pH ≈ 0, M = 98 g/mol', spec?.state === 'liquid' && spec?.initialCapacity === 250 && spec?.molarMass === '98 g/mol' && spec?.amountLabel.includes('1 M'), `amount=${spec?.amountLabel}`);
  check('A3. Nhãn lọ: "Sulfuric Acid" + "H₂SO₄ 1 M (Loãng)" + "250 mL", kiểu hcl-ghs', spec?.labelTitle === 'Sulfuric Acid' && spec?.labelFormula === 'H₂SO₄ 1 M (Loãng)' && spec?.labelAmount === '250 mL' && spec?.labelStyle === 'hcl-ghs');
  check('A4. Thẻ thông tin ghi quỳ tím chuyển đỏ + cảnh báo ăn mòn + pha loãng rót acid vào nước', (spec?.chemicalProperties.some((c) => c.includes('quỳ tím')) ?? false) && spec?.safetyWarning.includes('ĂN MÒN') && (spec?.storageNotes.some((c) => c.includes('rót từ từ acid vào nước')) ?? false));
  check('A5. Ghi chú dạy học: Cu KHÔNG tác dụng với H₂SO₄ loãng', spec?.chemicalProperties.some((c) => c.includes('KHÔNG tác dụng với H₂SO₄ loãng')) ?? false);
  check('A6. Nhãn HCl không đổi sau khi tổng quát hóa nhánh hcl-ghs (HCl 1 M / 250 mL)', HOACHAT_BY_ID.hcl.labelFormula === 'HCl 1 M' && HOACHAT_BY_ID.hcl.labelAmount === '250 mL');
  check('A7. HOACHAT_BY_ARCHETYPE tra được lọ H₂SO₄', HOACHAT_BY_ARCHETYPE['chemical-bottle-h2so4']?.id === 'h2so4');

  // 2 phản ứng chính.
  const znRx = resolveTubeReaction('zn', 'none', 'h2so4', 30, false);
  check('A8. Zn + H₂SO₄ → zn-h2so4', znRx.reaction === 'zn-h2so4', `rx=${znRx.reaction}`);
  const znSpec = TUBE_REACTIONS['zn-h2so4'];
  check('A9. Zn + H₂SO₄: phương trình Zn + H₂SO₄ → ZnSO₄ + H₂↑, khí H₂, tỏa nhiệt 25→35 °C', znSpec.equation === 'Zn + H₂SO₄ → ZnSO₄ + H₂↑' && znSpec.gas === 'h2' && znSpec.thermal === 'tỏa nhiệt' && znSpec.tempStartC === 25 && znSpec.tempEndC === 35, `eq=${znSpec.equation}`);
  check('A10. Nhiệt độ Zn + H₂SO₄ nội suy đúng (0 → 25 °C, 0.5 → 30 °C, 1 → 35 °C)', approx(reactionTemperatureAt(znSpec, 0), 25) && approx(reactionTemperatureAt(znSpec, 0.5), 30) && approx(reactionTemperatureAt(znSpec, 1), 35));
  const caRx = resolveTubeReaction('caco3', 'none', 'h2so4', 30, false);
  check('A11. CaCO₃ + H₂SO₄ → caco3-h2so4', caRx.reaction === 'caco3-h2so4', `rx=${caRx.reaction}`);
  const caSpec = TUBE_REACTIONS['caco3-h2so4'];
  check('A12. CaCO₃ + H₂SO₄ loãng: phương trình CaCO₃ + H₂SO₄ → CaSO₄↓ + CO₂↑ + H₂O, khí CO₂, có lớp CaSO₄ trắng ít tan bám bề mặt làm chậm và dừng phản ứng', caSpec.equation === 'CaCO₃ + H₂SO₄ → CaSO₄↓ + CO₂↑ + H₂O' && caSpec.gas === 'co2' && caSpec.solidEnd === 'caso4-trang-duc' && caSpec.observations.some((o) => o.includes('CaSO₄')), `eq=${caSpec.equation}`);

  // Các cặp không phản ứng.
  const sRx = resolveTubeReaction('s', 'none', 'h2so4', 30, false);
  check('A13. S + H₂SO₄: không phản ứng, ghi chú bột S nổi trên mặt thoáng', sRx.reaction === 'none' && (sRx.noReaction?.note?.includes('nổi') ?? false), `rx=${sRx.reaction}`);
  check('A14. H₂SO₄ + CuSO₄ (rót trộn): không phản ứng', resolveLiquidReaction('cuso4', 'h2so4') === 'none');
  check('A15. H₂SO₄ + Br₂ (rót trộn): không phản ứng', resolveLiquidReaction('br2', 'h2so4') === 'none');
  check('A16. H₂SO₄ + HCl (rót trộn 2 acid): không phản ứng mới', resolveLiquidReaction('hcl', 'h2so4') === 'none');
  check('A17. H₂SO₄ rót vào bình trống (không có chất rắn): không phản ứng', resolveTubeReaction('none', 'none', 'h2so4', 30, false).reaction === 'none');

  // Phản ứng bổ sung: trung hòa NaOH.
  check('A18. NaOH + H₂SO₄ → naoh-h2so4 (cả 2 chiều rót)', resolveLiquidReaction('naoh', 'h2so4') === 'naoh-h2so4' && resolveLiquidReaction('h2so4', 'naoh') === 'naoh-h2so4');
  const naohSpec = LIQUID_REACTIONS['naoh-h2so4'];
  check('A19. Trung hòa: 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O, không kết tủa, tỏa nhiệt nhẹ 25→28 °C', naohSpec.equation === '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O' && naohSpec.precipitate === 'none' && naohSpec.thermal === 'tỏa nhiệt' && naohSpec.tempEndC === 28, `eq=${naohSpec.equation}`);

  // AgNO₃: loãng không kết tủa rõ rệt; đặc xuất hiện vẩn đục/kết tủa trắng ít tan Ag₂SO₄.
  check('A20. AgNO₃ + H₂SO₄ loãng: KHÔNG có phản ứng lỏng–lỏng; đặc: agno3-h2so4-conc', resolveLiquidReaction('agno3', 'h2so4') === 'none' && resolveLiquidReaction('h2so4', 'agno3') === 'none' && resolveLiquidReaction('agno3', 'h2so4', { h2so4Concentrated: true }) === 'agno3-h2so4-conc');

  // Hồi quy HCl: không đụng logic lọ khác.
  check('A21. Hồi quy: Zn + HCl → zn-hcl, CaCO₃ + HCl → caco3-hcl', resolveTubeReaction('zn', 'none', 'hcl', 30, false).reaction === 'zn-hcl' && resolveTubeReaction('caco3', 'none', 'hcl', 30, false).reaction === 'caco3-hcl');
  check('A22. Hồi quy lỏng–lỏng: NaOH + HCl → naoh-hcl, AgNO₃ + HCl → agno3-hcl', resolveLiquidReaction('naoh', 'hcl') === 'naoh-hcl' && resolveLiquidReaction('agno3', 'hcl') === 'agno3-hcl');

  // Thí nghiệm mẫu: 7 mẫu, có 2 mẫu H₂SO₄ mới.
  check('A23. SAMPLE_EXPERIMENTS có 9 mẫu (7 cũ + 2 mẫu NaOH rắn mới)', SAMPLE_EXPERIMENTS.length === 9, `n=${SAMPLE_EXPERIMENTS.length}`);
  const s6 = SAMPLE_EXPERIMENTS.find((s) => s.index === 6);
  const s7 = SAMPLE_EXPERIMENTS.find((s) => s.index === 7);
  check('A24. Mẫu 6/7 dùng đúng dung dịch h2so4 và đúng phản ứng', s6?.reaction === 'zn-h2so4' && s6?.liquid === 'h2so4' && s7?.reaction === 'caco3-h2so4' && s7?.liquid === 'h2so4');

  // Pipette: cột dung dịch H₂SO₄ không màu như HCl.
  check('A25. Pipette có màu cột dung dịch h2so4 (không màu, opacity 0.4 như HCl)', PIPETTE_LIQUID_STYLE.h2so4?.color === 0xe8f4fc && PIPETTE_LIQUID_STYLE.h2so4?.opacity === 0.4);
}

// ---------------------------------------------------------------------------
// B. Tích hợp qua model thật
// ---------------------------------------------------------------------------
function testIntegration(): void {
  console.log('B. Model 3D + catalog + hiệu ứng trong bình:');
  const h2so4Asset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-CHM-H2SO4',
  );
  check('B1. Catalog có lọ H₂SO₄ (OL3D-EQP-CHM-H2SO4, archetype chemical-bottle-h2so4)', h2so4Asset?.geometry.proceduralArchetype === 'chemical-bottle-h2so4', `arch=${h2so4Asset?.geometry.proceduralArchetype}`);
  check('B2. Catalog có đúng 97 mục (84 thiết bị + 13 mẫu vật)', MOCK_EQUIPMENT_ASSETS.length === 97 && MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 84, `count=${MOCK_EQUIPMENT_ASSETS.length}`);
  check('B3. Lọ HCl cũ vẫn còn trong catalog (không bị thay thế)', MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-HCL'));

  const bottle = buildHoachatBottleModel('chemical-bottle-h2so4');
  check('B4. buildHoachatBottleModel dựng lọ H₂SO₄ (root đặt tên theo archetype)', bottle.getObjectByName('chemical-bottle-h2so4') !== undefined);
  check('B5. Lọ H₂SO₄ có miệng rót (pouring_lip) + mặt thoáng dung dịch (liquid_surface)', bottle.getObjectByName('pouring_lip') !== undefined && bottle.getObjectByName('liquid_surface') !== undefined);
  let runtimeSpecId = '';
  bottle.traverse((ch) => {
    const rt = (ch.userData as Record<string, unknown>).__hoachatRuntime as
      | { spec?: { id?: string } }
      | undefined;
    if (rt?.spec?.id) runtimeSpecId = rt.spec.id;
  });
  check('B6. Runtime của lọ H₂SO₄ gắn đúng spec h2so4', runtimeSpecId === 'h2so4', `spec=${runtimeSpecId}`);

  // Mực dung dịch theo mL rót.
  updateHoachatBottlePourVolume(bottle, 125);
  const liqCol = bottle.getObjectByName('bottle_liquid_cylinder');
  check('B7. Rót còn 125/250 mL → cột dung dịch cao một nửa (scale.y ≈ 0.5)', liqCol !== undefined && approx(liqCol.scale.y, 0.5, 0.01), `scale.y=${liqCol?.scale.y}`);
  updateHoachatBottlePourVolume(bottle, 0);
  check('B8. Rót hết 0 mL → dung dịch ẩn', liqCol !== undefined && liqCol.visible === false);
  updateHoachatBottlePourVolume(bottle, 250);

  // Mở nắp: nút mài đầu nấm nhấc lên và đặt sang cạnh lọ.
  const bottle2 = buildHoachatBottleModel('chemical-bottle-h2so4');
  let capGroup: THREE.Object3D | undefined;
  bottle2.traverse((ch) => {
    const rt = (ch.userData as Record<string, unknown>).__hoachatRuntime as
      | { capGroup?: THREE.Object3D }
      | undefined;
    if (rt?.capGroup && !capGroup) capGroup = rt.capGroup;
  });
  const capStart = capGroup?.position.clone();
  const openInst = fakeVesselInstance({ capOpen: true });
  for (let i = 0; i < 120; i++) {
    stepHoachatBottleAnimation(bottle2, openInst, 0.016, i * 0.016, false);
  }
  check('B9. Nhấp đúp mở nắp: nút mài di chuyển sang cạnh lọ (x ≈ 0.49, y ≈ 0.15)', capGroup !== undefined && capStart !== undefined && approx(capGroup.position.x, 0.49, 0.02) && capGroup.position.y < 0.5 && capGroup.position.y < capStart.y, `pos=(${capGroup?.position.x.toFixed(2)}, ${capGroup?.position.y.toFixed(2)})`);

  // Catalog → buildProceduralEquipmentGroup dựng đúng model lọ H₂SO₄.
  if (h2so4Asset) {
    const group = buildProceduralEquipmentGroup(h2so4Asset, false);
    check('B10. Catalog → buildProceduralEquipmentGroup dựng đúng model lọ H₂SO₄', group.getObjectByName('chemical-bottle-h2so4') !== undefined);
  }

  // Hiệu ứng trong bình: CaCO₃ + H₂SO₄.
  const vessel = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vessel,
    fakeVesselInstance({
      vesselSolidType: 'caco3',
      vesselSolidMassG: 5,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'caco3-h2so4',
      vesselPrecipitate: 'none',
      reactionProgress: 0.5,
      liquidLevelMl: 30,
      liquidSubstance: 'h2so4',
    }),
    'beaker-bomex-100',
  );
  const caso4 = vessel.getObjectByName('vessel_solid_caso4');
  const bubbles = vessel.getObjectByName('chem_vessel_bubbles');
  const caMesh = vessel.getObjectByName('vessel_solid_caco3');
  check('B11. CaCO₃ + H₂SO₄: lớp kết tủa trắng CaSO₄ bám lên bề mặt đá vôi khi progress = 0.5', caso4 !== undefined && caso4.visible === true);
  check('B12. CaCO₃ + H₂SO₄: bọt khí CO₂ hiện trong bình ở progress = 0.5', bubbles !== undefined && bubbles.visible === true);
  check('B13. CaCO₃ + H₂SO₄: đá vôi chỉ mòn nhẹ rồi dừng do lớp CaSO₄ bọc kín (progress 0.5 → scale ≈ 0,80)', caMesh !== undefined && caMesh.scale.x >= 0.74 && caMesh.scale.x <= 0.88, `scale.x=${caMesh?.scale.x.toFixed(2)}`);

  // Cuối phản ứng (progress = 1): đá vôi dư vẫn còn được lớp CaSO₄ trắng bọc kín và bọt khí đã ngừng.
  const vesselDone = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vesselDone,
    fakeVesselInstance({
      vesselSolidType: 'caco3',
      vesselSolidMassG: 3.9,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'caco3-h2so4',
      vesselPrecipitate: 'caso4',
      reactionProgress: 1,
      liquidLevelMl: 30,
      liquidSubstance: 'h2so4',
    }),
    'beaker-bomex-100',
  );
  const solidGroupDone = vesselDone.getObjectByName('chem_vessel_solid_group');
  const bubblesDone = vesselDone.getObjectByName('chem_vessel_bubbles');
  const caso4Done = vesselDone.getObjectByName('vessel_solid_caso4');
  check('B14. CaCO₃ + H₂SO₄: cuối phản ứng còn đá vôi bọc CaSO₄ và bọt khí ngừng sủi', solidGroupDone !== undefined && solidGroupDone.visible === true && caso4Done !== undefined && caso4Done.visible === true && (bubblesDone === undefined || bubblesDone.visible === false));

  // Hiệu ứng trong bình: Zn + H₂SO₄.
  const vesselZn = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vesselZn,
    fakeVesselInstance({
      vesselSolidType: 'zn',
      vesselSolidMassG: 5,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'zn-h2so4',
      vesselPrecipitate: 'none',
      reactionProgress: 0.5,
      liquidLevelMl: 30,
      liquidSubstance: 'h2so4',
    }),
    'beaker-bomex-100',
  );
  const znGrp = vesselZn.getObjectByName('vessel_solid_zn');
  const bubblesZn = vesselZn.getObjectByName('chem_vessel_bubbles');
  check('B14. Zn + H₂SO₄: viên kẽm nhỏ dần (scale ≈ 0.69 ở progress 0.5)', znGrp !== undefined && approx(znGrp.scale.x, 0.69, 0.02), `scale.x=${znGrp?.scale.x.toFixed(2)}`);
  check('B15. Zn + H₂SO₄: bọt khí H₂ hiện trong bình', bubblesZn !== undefined && bubblesZn.visible === true);

  // Bột S nổi trên mặt thoáng khi rót H₂SO₄ mà không phản ứng.
  const vesselS = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vesselS,
    fakeVesselInstance({
      vesselSolidType: 's',
      vesselSolidMassG: 5,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'none',
      vesselPrecipitate: 'none',
      reactionProgress: 0,
      liquidLevelMl: 30,
      liquidSubstance: 'h2so4',
    }),
    'beaker-bomex-100',
  );
  const solidGrpS = vesselS.getObjectByName('chem_vessel_solid_group');
  check('B16. S + H₂SO₄: bột S nổi lơ lửng trên mặt thoáng (nhóm chất rắn nâng cao)', solidGrpS !== undefined && solidGrpS.position.y > 0.02, `y=${solidGrpS?.position.y.toFixed(3)}`);
}

async function main(): Promise<void> {
  testDataAndReactions();
  testIntegration();
  console.log(`\nh2so4: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
