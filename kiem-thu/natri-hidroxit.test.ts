/**
 * Test lọ hóa chất rắn Sodium hydroxide (NaOH 500 g, AR).
 * Chạy bằng: npx tsx kiem-thu/natri-hidroxit.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 2 tầng:
 *  A. Test thuần logic: hoachatData (spec lọ NaOH rắn) + reactionSimulator
 *     (NaOH + nước/CuSO₄/HCl/H₂SO₄/Br₂, các cặp không phản ứng CaCO₃/S,
 *     trung hòa dung dịch NaOH + H₂SO₄ hồi quy, mẫu thí nghiệm 8–9).
 *  B. Test tích hợp qua model thật: buildHoachatBottleModel +
 *     buildProceduralEquipmentGroup (catalog OL3D-EQP-CHM-NAOH) →
 *     mở nắp vặn (stepHoachatBottleAnimation) + thìa múc viên NaOH
 *     (setSpoonPayloadVisual) + hiệu ứng trong bình
 *     (syncVesselSolidAndReactionFx: viên NaOH nhỏ dần, kết tủa
 *     Cu(OH)₂ xanh lam, không bọt khí khi tan).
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

import { MOCK_EQUIPMENT_ASSETS, MOCK_EQUIPMENT_KITS } from '../src/du-lieu/danh-muc-dung-cu';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  HOACHAT_BY_ARCHETYPE,
  HOACHAT_BY_ID,
} from '../src/phong-lab-3d/hoa-chat/du-lieu';
import {
  buildChemicalSpoonModel,
  buildHoachatBottleModel,
  setSpoonPayloadVisual,
  stepHoachatBottleAnimation,
  syncVesselSolidAndReactionFx,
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
  console.log('A. Dữ liệu lọ NaOH rắn + phản ứng (reactionSimulator):');
  const spec = HOACHAT_BY_ID.naoh;
  check('A1. HOACHAT_BY_ID có lọ naoh (archetype chemical-bottle-naoh-solid, order 8)', spec !== undefined && spec.archetype === 'chemical-bottle-naoh-solid' && spec.order === 8, `archetype=${spec?.archetype}`);
  check('A2. Lọ NaOH: rắn, 500 g, M = 40,00 g/mol, AR ≥ 96%, quỳ tím hóa xanh', spec?.state === 'solid' && spec?.initialCapacity === 500 && spec?.molarMass === '40,00 g/mol' && spec?.amountLabel.includes('AR') && (spec?.physicalProperties.some((c) => c.includes('quỳ tím hóa xanh')) ?? false), `amount=${spec?.amountLabel}`);
  check('A3. Nhãn lọ: "Sodium hydroxide" + "NaOH" + "500 g", kiểu naoh-ar (M.W. 40.00 / CAS 1310-73-2 vẽ trong nhãn quấn quanh)', spec?.labelTitle === 'Sodium hydroxide' && spec?.labelFormula === 'NaOH' && spec?.labelAmount === '500 g' && spec?.labelStyle === 'naoh-ar');
  check('A4. Thẻ thông tin ghi ăn mòn mạnh + không cầm tay trần + dùng thìa inox + đậy kín nắp ngay', (spec?.safetyWarning.includes('ĂN MÒN') ?? false) && (spec?.storageNotes.some((c) => c.includes('thìa inox')) ?? false) && (spec?.storageNotes.some((c) => c.includes('không cầm bằng tay trần')) ?? false) && (spec?.storageNotes.some((c) => c.includes('Đậy kín nắp ngay')) ?? false));
  check('A5. HOACHAT_BY_ARCHETYPE tra được lọ NaOH rắn', HOACHAT_BY_ARCHETYPE['chemical-bottle-naoh-solid']?.id === 'naoh');
  // A6 (viết lại đợt sửa 2026-12-04 việc 3): lọ NaOH lỏng 0,1M
  // (OL3D-EQP-NAOH-0001) ĐÃ XÓA khỏi catalog — học sinh phải TỰ LÀM NaOH
  // bằng cách lấy Na cho phản ứng với nước (2Na + 2H₂O → 2NaOH + H₂↑)
  // rồi dùng dung dịch tự điều chế đó cho các phản ứng khác (xem
  // kiem-thu/lo-natri.test.ts + TAI-SU-DUNG-SAN-PHAM-SPEC.md). Lọ NaOH
  // RẮN vẫn giữ lại (kiểm tra ở B1).
  check('A6. Lọ NaOH lỏng 0,1M (OL3D-EQP-NAOH-0001 / archetype reagent-bottle-naoh-400) ĐÃ XÓA khỏi catalog', !MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-NAOH-0001') && !MOCK_EQUIPMENT_ASSETS.some((a) => (a.geometry.proceduralArchetype as string) === 'reagent-bottle-naoh-400'));
  const r22Kit = MOCK_EQUIPMENT_KITS.find((k) => k.kitId === 'OL3D-KIT-CHEM-CU-AGNO3-NAOH');
  check('A6b. Bộ Cu + AgNO₃ (R22) giờ dùng lọ NaOH RẮN thay lọ NaOH lỏng đã xóa', r22Kit !== undefined && r22Kit.items.some((i) => i.assetId === 'OL3D-EQP-CHM-NAOH') && !r22Kit.items.some((i) => i.assetId === 'OL3D-EQP-NAOH-0001'));

  // 5 phản ứng chính (thả viên NaOH vào ống nghiệm).
  const waterRx = resolveTubeReaction('naoh', 'none', 'water', 30, false);
  check('A7. NaOH + nước → naoh-water', waterRx.reaction === 'naoh-water', `rx=${waterRx.reaction}`);
  const waterSpec = TUBE_REACTIONS['naoh-water'];
  check('A8. NaOH + nước: phương trình NaOH (rắn) → Na⁺ + OH⁻, không khí, tỏa nhiệt 25→40 °C', waterSpec.equation === 'NaOH (rắn) → Na⁺ + OH⁻' && waterSpec.gas === 'none' && waterSpec.thermal === 'tỏa nhiệt' && waterSpec.tempStartC === 25 && waterSpec.tempEndC === 40, `eq=${waterSpec.equation}`);
  check('A9. Nhiệt độ NaOH + nước nội suy đúng (0 → 25 °C, 0.5 → 32,5 °C, 1 → 40 °C)', approx(reactionTemperatureAt(waterSpec, 0), 25) && approx(reactionTemperatureAt(waterSpec, 0.5), 32.5) && approx(reactionTemperatureAt(waterSpec, 1), 40));
  const cuRx = resolveTubeReaction('naoh', 'none', 'cuso4', 30, false);
  check('A10. NaOH + CuSO₄ → naoh-cuso4', cuRx.reaction === 'naoh-cuso4', `rx=${cuRx.reaction}`);
  const cuSpec = TUBE_REACTIONS['naoh-cuso4'];
  check('A11. NaOH + CuSO₄: 2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄, kết tủa keo xanh lam đậm, không khí, tỏa nhiệt nhẹ', cuSpec.equation === '2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄' && cuSpec.gas === 'none' && cuSpec.observations.some((o) => o.includes('kết tủa keo xanh lam')) && cuSpec.tempEndC >= 26, `eq=${cuSpec.equation}`);
  const hclRx = resolveTubeReaction('naoh', 'none', 'hcl', 30, false);
  check('A12. NaOH + HCl → naoh-hcl', hclRx.reaction === 'naoh-hcl', `rx=${hclRx.reaction}`);
  const hclSpec = TUBE_REACTIONS['naoh-hcl'];
  check('A13. NaOH + HCl: NaOH + HCl → NaCl + H₂O, trung hòa, tỏa nhiệt mạnh (≥ 40 °C)', hclSpec.equation === 'NaOH + HCl → NaCl + H₂O' && hclSpec.thermal === 'tỏa nhiệt' && hclSpec.tempEndC >= 40, `eq=${hclSpec.equation}`);
  const h2so4Rx = resolveTubeReaction('naoh', 'none', 'h2so4', 30, false);
  check('A14. NaOH + H₂SO₄ → naoh-h2so4', h2so4Rx.reaction === 'naoh-h2so4', `rx=${h2so4Rx.reaction}`);
  const h2so4Spec = TUBE_REACTIONS['naoh-h2so4'];
  check('A15. NaOH + H₂SO₄: 2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O, trung hòa, tỏa nhiệt rất mạnh (≥ 42 °C)', h2so4Spec.equation === '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O' && h2so4Spec.thermal === 'tỏa nhiệt' && h2so4Spec.tempEndC >= 42, `eq=${h2so4Spec.equation}`);
  const br2Rx = resolveTubeReaction('naoh', 'none', 'br2', 30, false);
  check('A16. NaOH + Br₂ → naoh-br2', br2Rx.reaction === 'naoh-br2', `rx=${br2Rx.reaction}`);
  const br2Spec = TUBE_REACTIONS['naoh-br2'];
  check('A17. NaOH + Br₂: 2NaOH + Br₂ → NaBr + NaBrO + H₂O, mất màu dung dịch bromine, không khí', br2Spec.equation === '2NaOH + Br₂ → NaBr + NaBrO + H₂O' && br2Spec.gas === 'none' && br2Spec.observations.some((o) => o.includes('mất màu')), `eq=${br2Spec.equation}`);

  // Các cặp không phản ứng (trộn khô, không có dung môi).
  check('A18. NaOH + CaCO₃ (khô, không nước): không phản ứng', resolveTubeReaction('naoh', 'caco3', undefined, 0, false).reaction === 'none');
  check('A19. NaOH + S (khô, không nước): không phản ứng', resolveTubeReaction('naoh', 's', undefined, 0, false).reaction === 'none');
  check('A20. NaOH + AgNO₃ (dung dịch): chưa có phản ứng — KHÔNG bịa kết tủa Ag₂O', resolveLiquidReaction('naoh', 'agno3') === 'none' && resolveLiquidReaction('agno3', 'naoh') === 'none');
  check('A21. NaOH rắn trong bình trống (không có dung môi): không phản ứng', resolveTubeReaction('naoh', 'none', undefined, 0, false).reaction === 'none');
  check('A22. NaOH rắn + dung dịch NaOH loãng: tan trong nước (naoh-water)', resolveTubeReaction('naoh', 'none', 'naoh', 30, false).reaction === 'naoh-water');

  // Hồi quy: logic lọ khác không đổi.
  check('A23. Hồi quy: Zn + HCl → zn-hcl, CaCO₃ + H₂SO₄ → caco3-h2so4', resolveTubeReaction('zn', 'none', 'hcl', 30, false).reaction === 'zn-hcl' && resolveTubeReaction('caco3', 'none', 'h2so4', 30, false).reaction === 'caco3-h2so4');
  check('A24. Hồi quy lỏng–lỏng: NaOH (dung dịch) + H₂SO₄ → naoh-h2so4, không kết tủa, 25→28 °C', resolveLiquidReaction('naoh', 'h2so4') === 'naoh-h2so4' && LIQUID_REACTIONS['naoh-h2so4'].tempEndC === 28 && LIQUID_REACTIONS['naoh-h2so4'].precipitate === 'none');
  check('A25. Hồi quy lỏng–lỏng: AgNO₃ + HCl → agno3-hcl, NaOH + HCl → naoh-hcl', resolveLiquidReaction('agno3', 'hcl') === 'agno3-hcl' && resolveLiquidReaction('naoh', 'hcl') === 'naoh-hcl');

  // Thí nghiệm mẫu: 9 mẫu, có 2 mẫu NaOH mới.
  check('A26. SAMPLE_EXPERIMENTS có 9 mẫu (thêm NaOH + CuSO₄ và NaOH + H₂O)', SAMPLE_EXPERIMENTS.length === 9, `n=${SAMPLE_EXPERIMENTS.length}`);
  const s8 = SAMPLE_EXPERIMENTS.find((s) => s.index === 8);
  const s9 = SAMPLE_EXPERIMENTS.find((s) => s.index === 9);
  // Quy ước mẫu: liquid 'none' = nước thường (runSampleOnBench đổi 'none' → 'water').
  check('A27. Mẫu 8/9 dùng đúng chất rắn naoh và đúng phản ứng (mẫu 9: liquid none = nước)', s8?.reaction === 'naoh-cuso4' && s8?.solid === 'naoh' && s8?.liquid === 'cuso4' && s9?.reaction === 'naoh-water' && s9?.solid === 'naoh' && s9?.liquid === 'none');

  // NaOH rắn dùng thìa, không dùng pipette; pipette style 'naoh' vẫn là
  // màu của DUNG DỊCH NaOH (không màu, opacity 0.4 như HCl) — dung dịch
  // giờ là NaOH tự điều chế (Na + H₂O / hòa tan NaOH rắn), lọ NaOH lỏng
  // 0,1M đã xóa (xem A6).
  check('A28. Pipette style naoh vẫn là màu dung dịch NaOH tự điều chế (không màu, opacity 0.4); lọ rắn dùng thìa (xem B9)', PIPETTE_LIQUID_STYLE.naoh?.color === 0xe8f4fc && PIPETTE_LIQUID_STYLE.naoh?.opacity === 0.4);
}

// ---------------------------------------------------------------------------
// B. Tích hợp qua model thật
// ---------------------------------------------------------------------------
function testIntegration(): void {
  console.log('B. Model 3D + catalog + hiệu ứng trong bình:');
  const naohAsset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-CHM-NAOH',
  );
  check('B1. Catalog có lọ NaOH rắn (OL3D-EQP-CHM-NAOH, archetype chemical-bottle-naoh-solid)', naohAsset?.geometry.proceduralArchetype === 'chemical-bottle-naoh-solid', `arch=${naohAsset?.geometry.proceduralArchetype}`);
  check('B2. Catalog có đúng 97 mục (84 thiết bị + 13 mẫu vật)', MOCK_EQUIPMENT_ASSETS.length === 97 && MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 84, `count=${MOCK_EQUIPMENT_ASSETS.length}`);
  check('B3. Lọ H₂SO₄ cũ vẫn còn trong catalog (không bị thay thế)', MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-H2SO4'));

  const bottle = buildHoachatBottleModel('chemical-bottle-naoh-solid');
  check('B4. buildHoachatBottleModel dựng lọ NaOH rắn (root đặt tên theo archetype)', bottle.getObjectByName('chemical-bottle-naoh-solid') !== undefined);
  check('B5. Lọ NaOH có nhãn quấn quanh (bottle_label) + gò viên NaOH (naoh_pellet_fill) trong cổ lọ', bottle.getObjectByName('bottle_label') !== undefined && bottle.getObjectByName('naoh_pellet_fill') !== undefined);
  let runtimeSpecId = '';
  let runtimeCapType = '';
  bottle.traverse((ch) => {
    const rt = (ch.userData as Record<string, unknown>).__hoachatRuntime as
      | { spec?: { id?: string }; capType?: string }
      | undefined;
    if (rt?.spec?.id) runtimeSpecId = rt.spec.id;
    if (rt?.capType) runtimeCapType = rt.capType;
  });
  check('B6. Runtime của lọ NaOH gắn đúng spec naoh, nắp dạng screw (nắp vặn)', runtimeSpecId === 'naoh' && runtimeCapType === 'screw', `spec=${runtimeSpecId} cap=${runtimeCapType}`);

  // Mở nắp: nắp vặn đen di chuyển sang cạnh lọ, đặt gọn trên bàn.
  const bottle2 = buildHoachatBottleModel('chemical-bottle-naoh-solid');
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
  check('B7. Nhấp đúp mở nắp: nắp vặn di chuyển sang cạnh lọ (x ≈ 0.48, y ≈ 0 trên bàn)', capGroup !== undefined && capStart !== undefined && approx(capGroup.position.x, 0.48, 0.02) && approx(capGroup.position.y, 0, 0.05), `pos=(${capGroup?.position.x.toFixed(2)}, ${capGroup?.position.y.toFixed(2)})`);

  // Catalog → buildProceduralEquipmentGroup dựng đúng model lọ NaOH.
  if (naohAsset) {
    const group = buildProceduralEquipmentGroup(naohAsset, false);
    check('B8. Catalog → buildProceduralEquipmentGroup dựng đúng model lọ NaOH rắn', group.getObjectByName('chemical-bottle-naoh-solid') !== undefined);
  }

  // Thìa múc viên NaOH: payload naoh hiện, các payload khác ẩn.
  const spoon = buildChemicalSpoonModel();
  setSpoonPayloadVisual(spoon, 'naoh', 5);
  const naohPayload = spoon.getObjectByName('spoon_payload_naoh');
  const znPayload = spoon.getObjectByName('spoon_payload_zn');
  const caPayload = spoon.getObjectByName('spoon_payload_caco3');
  check('B9. Thìa múc NaOH: payload viên NaOH hiện, payload Zn/CaCO₃ ẩn', naohPayload !== undefined && naohPayload.visible === true && znPayload !== undefined && znPayload.visible === false && caPayload !== undefined && caPayload.visible === false);
  setSpoonPayloadVisual(spoon, 'none', 0);
  check('B10. Thìa trống: payload NaOH ẩn sau khi đổ hết', naohPayload !== undefined && naohPayload.visible === false);

  // Hiệu ứng trong bình: NaOH + CuSO₄ → kết tủa Cu(OH)₂ xanh lam.
  const vessel = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vessel,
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
  const cuoh2 = vessel.getObjectByName('vessel_solid_cuoh2');
  const naohMesh = vessel.getObjectByName('vessel_solid_naoh');
  const bubbles = vessel.getObjectByName('chem_vessel_bubbles');
  check('B11. NaOH + CuSO₄: kết tủa Cu(OH)₂ xanh lam hiện ở đáy (progress 0.5)', cuoh2 !== undefined && cuoh2.visible === true);
  check('B12. NaOH + CuSO₄: viên NaOH hiện và nhỏ dần theo tiến trình (scale ≈ 0.69 ở progress 0.5)', naohMesh !== undefined && naohMesh.visible === true && approx(naohMesh.scale.x, 0.69, 0.02), `scale.x=${naohMesh?.scale.x.toFixed(2)}`);
  check('B13. NaOH + CuSO₄: không có bọt khí (phản ứng kết tủa, không sinh khí — nhóm bọt không được tạo)', bubbles === undefined || bubbles.visible === false);

  // Hiệu ứng trong bình: NaOH + nước (tan, tỏa nhiệt, không khí).
  const vesselWater = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vesselWater,
    fakeVesselInstance({
      vesselSolidType: 'naoh',
      vesselSolidMassG: 5,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'naoh-water',
      vesselPrecipitate: 'none',
      reactionProgress: 0.5,
      liquidLevelMl: 30,
      liquidSubstance: 'water',
    }),
    'beaker-bomex-100',
  );
  const naohWaterMesh = vesselWater.getObjectByName('vessel_solid_naoh');
  const bubblesWater = vesselWater.getObjectByName('chem_vessel_bubbles');
  check('B14. NaOH + nước: viên NaOH nhỏ dần (scale ≈ 0.69 ở progress 0.5), không bọt khí', naohWaterMesh !== undefined && naohWaterMesh.visible === true && approx(naohWaterMesh.scale.x, 0.69, 0.02) && (bubblesWater === undefined || bubblesWater.visible === false), `scale.x=${naohWaterMesh?.scale.x.toFixed(2)}`);

  // Hiệu ứng trong bình: NaOH + Br₂ (mất màu, không khí).
  const vesselBr2 = new THREE.Group();
  syncVesselSolidAndReactionFx(
    vesselBr2,
    fakeVesselInstance({
      vesselSolidType: 'naoh',
      vesselSolidMassG: 5,
      vesselSecondSolidType: 'none',
      vesselSecondSolidMassG: 0,
      vesselGasReaction: 'naoh-br2',
      vesselPrecipitate: 'none',
      reactionProgress: 0.5,
      liquidLevelMl: 30,
      liquidSubstance: 'br2',
    }),
    'beaker-bomex-100',
  );
  const bubblesBr2 = vesselBr2.getObjectByName('chem_vessel_bubbles');
  const naohBr2Mesh = vesselBr2.getObjectByName('vessel_solid_naoh');
  check('B15. NaOH + Br₂: viên NaOH nhỏ dần, không bọt khí (mất màu bromine)', naohBr2Mesh !== undefined && naohBr2Mesh.visible === true && (bubblesBr2 === undefined || bubblesBr2.visible === false));
}

async function main(): Promise<void> {
  testDataAndReactions();
  testIntegration();
  console.log(`\nnaoh: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
