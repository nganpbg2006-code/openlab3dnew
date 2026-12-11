/**
 * Test tổng hợp hệ thống mô phỏng phản ứng 12 hóa chất + Nguồn nhiệt (Đèn cồn / Không khí)
 * Chạy bằng: npx tsx kiem-thu/he-thong-phan-ung-12-hoa-chat.test.ts
 */

import * as THREE from 'three';

function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
        if (prop === 'createRadialGradient') {
          return () => ({ addColorStop: () => undefined });
        }
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy,
    toDataURL: () => '',
  });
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
import {
  LIQUID_REACTIONS,
  TUBE_REACTIONS,
  resolveLiquidReaction,
  resolveTubeReaction,
} from '../src/phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  STOICH_REACTIONS,
  solveStoichiometry,
  vesselStoichFromState,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import {
  publishTubeReactionProducts,
  solidSpecFor,
} from '../src/phong-lab-3d/hoa-chat/san-pham-tai-su-dung';
import {
  stepTubeReactionFx,
  syncVesselSolidAndReactionFx,
} from '../src/phong-lab-3d/hoa-chat/chai-3d';
import {
  FLUID_PROFILES,
  applyInstanceStateToObject3D,
  buildProceduralEquipmentGroup,
} from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  applyBentIronRodStateToObject3D,
  buildBentIronRodModel,
  resolveFeAgNO3Stoichiometry,
} from '../src/phong-lab-3d/fe-agno3-3d';
import {
  buildCombustionSpoonModel,
  stepCombustionSpoonVisuals,
} from '../src/phong-lab-3d/natri-clo-3d';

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

function fakeInstance(state: Record<string, unknown>, id = 'test-inst'): SceneInstance {
  return {
    instanceId: id,
    instanceState: state,
  } as unknown as SceneInstance;
}

// ---------------------------------------------------------------------------
// NHÓM 1: Đốt / Đun nóng đơn chất & hợp chất
// ---------------------------------------------------------------------------
function testGroup1CombustionAndHeating(): void {
  console.log('1. Nhóm 1 — Đốt / Đun nóng (Đèn cồn + Không khí):');

  // Nguội -> không cháy
  check('1.1a. S nguội không tự cháy', resolveTubeReaction('s', 'none', undefined, 0, false).reaction === 'none');
  check('1.1b. P nguội không tự cháy', resolveTubeReaction('p', 'none', undefined, 0, false).reaction === 'none');
  check('1.1c. Cu nguội không oxi hóa', resolveTubeReaction('cu', 'none', undefined, 0, false).reaction === 'none');
  check('1.1d. Fe nguội không oxi hóa', resolveTubeReaction('fe', 'none', undefined, 0, false).reaction === 'none');
  check('1.1e. Zn nguội không cháy', resolveTubeReaction('zn', 'none', undefined, 0, false).reaction === 'none');
  check('1.1f. CaCO₃ nguội không nhiệt phân', resolveTubeReaction('caco3', 'none', undefined, 0, false).reaction === 'none');

  // S + O2
  const sBurn = resolveTubeReaction('s', 'none', undefined, 0, true);
  check(
    '1.2. S + đốt → s-o2, ngọn lửa xanh nhạt + cảnh báo khí độc SO₂',
    sBurn.reaction === 's-o2' &&
      TUBE_REACTIONS['s-o2'].gas === 'so2' &&
      TUBE_REACTIONS['s-o2'].toxicGas === 'SO2' &&
      TUBE_REACTIONS['s-o2'].flameColorHex === 0x60a5fa,
    `rx=${sBurn.reaction}`,
  );

  // P + O2
  const pBurn = resolveTubeReaction('p', 'none', undefined, 0, true);
  check(
    '1.3. P + đốt → p-o2-air, cháy sáng rực + khói trắng dày P₂O₅',
    pBurn.reaction === 'p-o2-air' &&
      TUBE_REACTIONS['p-o2-air'].flash &&
      TUBE_REACTIONS['p-o2-air'].smoke &&
      TUBE_REACTIONS['p-o2-air'].solidEnd === 'p2o5-trang',
    `rx=${pBurn.reaction}`,
  );

  // Cu + O2
  const cuBurn = resolveTubeReaction('cu', 'none', undefined, 0, true);
  check(
    '1.4. Cu + đốt → cu-o2, chuyển lớp oxit đen CuO',
    cuBurn.reaction === 'cu-o2' && TUBE_REACTIONS['cu-o2'].solidEnd === 'cuo-den',
    `rx=${cuBurn.reaction}`,
  );

  // Fe + O2
  const feBurn = resolveTubeReaction('fe', 'none', undefined, 0, true);
  check(
    '1.5. Fe + đốt → fe-o2, nâu đen Fe₃O₄ + tia lửa',
    feBurn.reaction === 'fe-o2' &&
      TUBE_REACTIONS['fe-o2'].flash &&
      TUBE_REACTIONS['fe-o2'].solidEnd === 'fe3o4-nau-den',
    `rx=${feBurn.reaction}`,
  );

  // Zn + O2
  const znBurn = resolveTubeReaction('zn', 'none', undefined, 0, true);
  check(
    '1.6. Zn + đốt → zn-o2, lớp bột trắng ZnO',
    znBurn.reaction === 'zn-o2' && TUBE_REACTIONS['zn-o2'].solidEnd === 'zno-trang',
    `rx=${znBurn.reaction}`,
  );

  // CaCO3 + t°
  const caHeat = resolveTubeReaction('caco3', 'none', undefined, 0, true);
  check(
    '1.7. CaCO₃ + đun nóng → caco3-heated, có ghi chú ~900 °C',
    caHeat.reaction === 'caco3-heated' &&
      TUBE_REACTIONS['caco3-heated'].gas === 'co2' &&
      (TUBE_REACTIONS['caco3-heated'].note?.includes('900') ?? false),
    `rx=${caHeat.reaction}`,
  );

  // AgNO3 + đun cạn & nung mạnh
  const agHeat = resolveTubeReaction('none', 'none', 'agno3', 20, true);
  check(
    '1.8. AgNO₃ + đun nóng → agno3-heated, khí nâu đỏ NO₂ + chất rắn Ag',
    agHeat.reaction === 'agno3-heated' &&
      TUBE_REACTIONS['agno3-heated'].gas === 'no2' &&
      TUBE_REACTIONS['agno3-heated'].toxicGas === 'NO2' &&
      TUBE_REACTIONS['agno3-heated'].solidEnd === 'bac-trang-bam-day',
    `rx=${agHeat.reaction}`,
  );
}

// ---------------------------------------------------------------------------
// NHÓM 2: Rắn + Rắn khi đun nóng
// ---------------------------------------------------------------------------
function testGroup2SolidSolid(): void {
  console.log('2. Nhóm 2 — Rắn + Rắn khi đun nóng (không đun không phản ứng):');

  const feSCold = resolveTubeReaction('fe', 's', undefined, 0, false);
  const feSHot = resolveTubeReaction('fe', 's', undefined, 0, true);
  check(
    '2.1. Fe + S: nguội không phản ứng; đun nóng → fe-s-heated (tỏa nhiệt duy trì phát sáng)',
    feSCold.reaction === 'none' &&
      (feSCold.noReaction?.note?.includes('đun nóng') ?? false) &&
      feSHot.reaction === 'fe-s-heated' &&
      TUBE_REACTIONS['fe-s-heated'].exothermicGlow === true,
    `cold=${feSCold.reaction}, hot=${feSHot.reaction}`,
  );

  const znSCold = resolveTubeReaction('zn', 's', undefined, 0, false);
  const znSHot = resolveTubeReaction('s', 'zn', undefined, 0, true);
  check(
    '2.2. Zn + S: nguội không phản ứng; đun nóng (cả 2 thứ tự) → zn-s-heated',
    znSCold.reaction === 'none' &&
      znSHot.reaction === 'zn-s-heated' &&
      TUBE_REACTIONS['zn-s-heated'].solidEnd === 'zns-trang-xam',
    `cold=${znSCold.reaction}, hot=${znSHot.reaction}`,
  );

  const cuSCold = resolveTubeReaction('cu', 's', undefined, 0, false);
  const cuSHot = resolveTubeReaction('s', 'cu', undefined, 0, true);
  check(
    '2.3. Cu + S: nguội không phản ứng; đun nóng (cả 2 thứ tự) → cu-s-heated (CuS đen)',
    cuSCold.reaction === 'none' &&
      cuSHot.reaction === 'cu-s-heated' &&
      TUBE_REACTIONS['cu-s-heated'].solidEnd === 'cus-den',
    `cold=${cuSCold.reaction}, hot=${cuSHot.reaction}`,
  );
}

// ---------------------------------------------------------------------------
// NHÓM 3: Phản ứng với AgNO3 (tỉ lệ mol k, Cu, Zn, NaOH, HCl)
// ---------------------------------------------------------------------------
function testGroup3AgNO3(): void {
  console.log('3. Nhóm 3 — Phản ứng với dung dịch AgNO₃:');

  const k1 = resolveFeAgNO3Stoichiometry({ ironMassG: 1, agNO3Mmol: 20 });
  const k25 = resolveFeAgNO3Stoichiometry({ ironMassG: 0.56, agNO3Mmol: 25 });
  const k4 = resolveFeAgNO3Stoichiometry({ ironMassG: 0.56, agNO3Mmol: 40 });
  check(
    '3.1. Fe + AgNO₃ chia đúng 3 miền tỉ lệ mol k <= 2, 2 < k < 3, k >= 3',
    k1.caseNumber === 1 && k25.caseNumber === 2 && k4.caseNumber === 3,
    `cases=${k1.caseNumber},${k25.caseNumber},${k4.caseNumber}`,
  );

  check(
    '3.2. Fe + AgNO₃, Cu + AgNO₃, Zn + AgNO₃, NaOH + AgNO₃ trong ống nghiệm',
    resolveTubeReaction('fe', 'none', 'agno3', 30, false).reaction === 'fe-agno3' &&
      resolveTubeReaction('cu', 'none', 'agno3', 30, false).reaction === 'cu-agno3' &&
      resolveTubeReaction('zn', 'none', 'agno3', 30, false).reaction === 'zn-agno3' &&
      resolveTubeReaction('naoh', 'none', 'agno3', 30, false).reaction === 'naoh-agno3',
  );

  check(
    '3.3. AgNO₃ + HCl lỏng–lỏng → agno3-hcl (AgCl↓ trắng)',
    resolveLiquidReaction('agno3', 'hcl') === 'agno3-hcl' &&
      LIQUID_REACTIONS['agno3-hcl'].precipitate === 'agcl',
  );
}

// ---------------------------------------------------------------------------
// NHÓM 4: Axit (loãng/đặc), CuSO4, Br2, NaOH rắn tự hòa tan & các phản ứng khác
// ---------------------------------------------------------------------------
function testGroup4AcidsSaltsAlkalis(): void {
  console.log('4. Nhóm 4 — H₂SO₄ loãng/đặc, CuSO₄, Br₂, NaOH rắn:');

  // Fe với HCl, H2SO4 loãng, CuSO4, Br2
  check(
    '4.1. Fe với HCl / H₂SO₄ loãng / CuSO₄ / Br₂',
    resolveTubeReaction('fe', 'none', 'hcl', 30, false).reaction === 'fe-hcl' &&
      resolveTubeReaction('fe', 'none', 'h2so4', 30, false, { h2so4Concentrated: false }).reaction === 'fe-h2so4' &&
      resolveTubeReaction('fe', 'none', 'cuso4', 30, false).reaction === 'fe-cuso4' &&
      resolveTubeReaction('fe', 'none', 'br2', 30, false).reaction === 'fe-br2',
  );

  // H2SO4 loãng vs đặc
  check(
    '4.2. Cu không tác dụng H₂SO₄ loãng (kể cả đun), phản ứng với H₂SO₄ đặc nóng sinh SO₂',
    resolveTubeReaction('cu', 'none', 'h2so4', 30, true, { h2so4Concentrated: false }).reaction === 'none' &&
      resolveTubeReaction('cu', 'none', 'h2so4', 30, false, { h2so4Concentrated: true }).reaction === 'none' &&
      resolveTubeReaction('cu', 'none', 'h2so4', 30, true, { h2so4Concentrated: true }).reaction === 'cu-h2so4-conc' &&
      TUBE_REACTIONS['cu-h2so4-conc'].toxicGas === 'SO2',
  );

  const fePassive = resolveTubeReaction('fe', 'none', 'h2so4', 30, false, { h2so4Concentrated: true });
  const feHotConc = resolveTubeReaction('fe', 'none', 'h2so4', 30, true, { h2so4Concentrated: true });
  check(
    '4.3. Fe thụ động trong H₂SO₄ đặc nguội; phản ứng khi đun nóng → fe-h2so4-conc',
    fePassive.reaction === 'none' &&
      (fePassive.noReaction?.note?.includes('thụ động') ?? false) &&
      feHotConc.reaction === 'fe-h2so4-conc' &&
      TUBE_REACTIONS['fe-h2so4-conc'].toxicGas === 'SO2',
  );

  check(
    '4.4. Zn, S, P với H₂SO₄ đặc',
    resolveTubeReaction('zn', 'none', 'h2so4', 30, false, { h2so4Concentrated: true }).reaction === 'zn-h2so4-conc' &&
      resolveTubeReaction('s', 'none', 'h2so4', 30, false, { h2so4Concentrated: true }).reaction === 'none' &&
      resolveTubeReaction('s', 'none', 'h2so4', 30, true, { h2so4Concentrated: true }).reaction === 's-h2so4-conc' &&
      resolveTubeReaction('p', 'none', 'h2so4', 30, false, { h2so4Concentrated: true }).reaction === 'none' &&
      resolveTubeReaction('p', 'none', 'h2so4', 30, true, { h2so4Concentrated: true }).reaction === 'p-h2so4-conc',
  );

  // NaOH rắn tự hòa tan & phản ứng với mọi dung dịch nước
  check(
    '4.5. NaOH rắn phản ứng với H₂O, HCl, H₂SO₄, CuSO₄, Br₂, AgNO₃, HNO₃, FeCl₃, Cu(NO₃)₂, Fe(NO₃)₂, Fe(NO₃)₃, Zn(NO₃)₂',
    resolveTubeReaction('naoh', 'none', 'water', 30, false).reaction === 'naoh-water' &&
      resolveTubeReaction('naoh', 'none', 'hcl', 30, false).reaction === 'naoh-hcl' &&
      resolveTubeReaction('naoh', 'none', 'h2so4', 30, false).reaction === 'naoh-h2so4' &&
      resolveTubeReaction('naoh', 'none', 'cuso4', 30, false).reaction === 'naoh-cuso4' &&
      resolveTubeReaction('naoh', 'none', 'br2', 30, false).reaction === 'naoh-br2' &&
      resolveTubeReaction('naoh', 'none', 'agno3', 30, false).reaction === 'naoh-agno3' &&
      resolveTubeReaction('naoh', 'none', 'hno3', 30, false).reaction === 'naoh-hno3' &&
      resolveTubeReaction('naoh', 'none', 'fecl3', 30, false).reaction === 'naoh-fecl3' &&
      resolveTubeReaction('naoh', 'none', 'cu-no3-2', 30, false).reaction === 'naoh-cuno32' &&
      resolveTubeReaction('naoh', 'none', 'fe-no3-2', 30, false).reaction === 'naoh-feno32' &&
      resolveTubeReaction('naoh', 'none', 'fe-no3-3', 30, false).reaction === 'naoh-feno33' &&
      resolveTubeReaction('naoh', 'none', 'zn-no3-2', 30, false).reaction === 'naoh-znno32',
  );
}

// ---------------------------------------------------------------------------
// 5. Định lượng & Tái sử dụng sản phẩm
// ---------------------------------------------------------------------------
function testStoichAndReuse(): void {
  console.log('5. Định lượng & Tái sử dụng sản phẩm:');

  const airStoich = vesselStoichFromState({
    vesselGasReaction: 's-o2',
    vesselSolidType: 's',
    vesselSolidMassG: 3.2,
    vesselReactionStartMassG: 3.2,
    liquidLevelMl: 0,
    baseLiquidLevelMl: 0,
  });
  check(
    '5.1. Đốt S (3,2 g = 0,1 mol) ngoài không khí tính đúng 0,1 mol SO₂ (2479 mL)',
    airStoich !== null &&
      Math.abs(airStoich.solution.extentMoles - 0.1) < 1e-4 &&
      Math.abs((airStoich.solution.products['so2']?.ml ?? 0) - 2479) < 2,
    `ext=${airStoich?.solution.extentMoles}`,
  );

  const concStoich = vesselStoichFromState({
    vesselGasReaction: 'cu-h2so4-conc',
    vesselSolidType: 'cu',
    vesselSolidMassG: 6.4,
    vesselReactionStartMassG: 6.4,
    liquidSubstance: 'h2so4',
    h2so4Concentrated: true,
    baseLiquidLevelMl: 20,
  });
  check(
    '5.2. H₂SO₄ đặc dùng nồng độ 18 M (Cu 6,4 g + 20 mL H₂SO₄ đặc 18 M → Cu hết, tạo 0,1 mol SO₂)',
    STOICH_REACTIONS['cu-h2so4-conc'] !== undefined &&
      concStoich !== null &&
      concStoich.solution.limitingId === 'cu' &&
      Math.abs(concStoich.solution.extentMoles - 0.1) < 1e-4,
    `lim=${concStoich?.solution.limitingId}`,
  );

  const agHeatPub = publishTubeReactionProducts({
    vesselGasReaction: 'agno3-heated',
    liquidSubstance: 'agno3',
    baseLiquidLevelMl: 20,
    liquidLevelMl: 20,
    phAgMmol: 2,
  });
  check(
    '5.3. AgNO₃ nhiệt phân cạn nước: publishTubeReactionProducts đặt mực nước về 0 và tạo bột Ag',
    agHeatPub !== null &&
      agHeatPub.liquidLevelMl === 0 &&
      agHeatPub.vesselSolidType === 'ag' &&
      (agHeatPub.vesselSolidMassG ?? 0) > 0.1,
    `solid=${agHeatPub?.vesselSolidType}:${agHeatPub?.vesselSolidMassG}`,
  );

  // Kiểm tra danh mục chất rắn thu hồi mới
  check(
    '5.4. solidSpecFor tra cứu được toàn bộ sản phẩm mới (FeS, CuS, Fe₃O₄, ZnO, CaO, P₂O₅, Fe(OH)₂, Zn(OH)₂)',
    ['fes', 'cus', 'fe3o4', 'zno', 'cao', 'p2o5', 'feoh2', 'znoh2'].every(
      (id) => solidSpecFor(id) !== null,
    ),
  );
  // Định lượng s-o2 không NaN
  const cuS = solveStoichiometry('cu-s-heated', [
    { speciesId: 'cu', amount: 3.2, unit: 'g' },
    { speciesId: 's', amount: 3.2, unit: 'g' },
  ]);
  check(
    '5.5. Cu + S đun nóng: 3,2 g Cu (0,05 mol) + 3,2 g S (0,1 mol) → Cu hết, S dư 1,6 g',
    cuS.limitingId === 'cu' && Math.abs(cuS.excess['s'].grams - 1.6) < 0.05,
  );
}

// ---------------------------------------------------------------------------
// 6. Hiệu ứng 3D & Bảo toàn khóa hồi quy
// ---------------------------------------------------------------------------
function test3DVisuals(): void {
  console.log('6. Hiệu ứng 3D (màu dung dịch, khói/lửa, lớp phủ kim loại, muỗng đốt):');

  // Bảo toàn khóa hồi quy mau-nuoc.test.ts
  check(
    '6.1. Bảo toàn khóa FLUID_PROFILES["copper-sulfate"] === 0x0369a1',
    FLUID_PROFILES['copper-sulfate'].baseColor === 0x0369a1,
  );

  // Màu CuSO4 (#1E88E5) và Br2 (#B7410E) + hơi Br2 trong bình chứa
  const beakerAsset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.geometry.proceduralArchetype === 'beaker-bomex-100',
  )!;
  const beakerCu = buildProceduralEquipmentGroup(beakerAsset, false);
  applyInstanceStateToObject3D(
    beakerCu,
    fakeInstance({ liquidSubstance: 'cuso4', liquidLevelMl: 40 }),
    beakerAsset,
  );
  let cuBodyHex = 0;
  beakerCu.getObjectByName('liquid_surface')?.traverse((ch) => {
    if (
      ch instanceof THREE.Mesh &&
      ch.material instanceof THREE.MeshPhysicalMaterial &&
      ch.name !== 'surface_cap' &&
      ch.name !== 'meniscus_wall'
    ) {
      cuBodyHex = ch.material.color.getHex();
    }
  });
  check('6.2. CuSO₄ trong bình hiển thị màu xanh lam #1E88E5', cuBodyHex === 0x1e88e5, `hex=0x${cuBodyHex.toString(16)}`);

  const beakerBr = buildProceduralEquipmentGroup(beakerAsset, false);
  applyInstanceStateToObject3D(
    beakerBr,
    fakeInstance({ liquidSubstance: 'br2', liquidLevelMl: 40, capOpen: true }),
    beakerAsset,
  );
  let brBodyHex = 0;
  beakerBr.getObjectByName('liquid_surface')?.traverse((ch) => {
    if (
      ch instanceof THREE.Mesh &&
      ch.material instanceof THREE.MeshPhysicalMaterial &&
      ch.name !== 'surface_cap' &&
      ch.name !== 'meniscus_wall'
    ) {
      brBodyHex = ch.material.color.getHex();
    }
  });
  const brVapor = beakerBr.getObjectByName('br2_vessel_vapor');
  check(
    '6.3. Br₂ trong bình hiển thị màu nâu đỏ #B7410E + hơi nâu nhẹ (br2_vessel_vapor)',
    brBodyHex === 0xb7410e && brVapor !== undefined && brVapor.visible === true,
    `hex=0x${brBodyHex.toString(16)}, vapor=${brVapor?.visible}`,
  );

  // Bột S nổi trên nước
  const beakerS = new THREE.Group();
  syncVesselSolidAndReactionFx(
    beakerS,
    fakeInstance({
      vesselSolidType: 's',
      vesselSolidMassG: 3,
      liquidSubstance: 'water',
      liquidLevelMl: 40,
      vesselGasReaction: 'none',
    }),
    'beaker-bomex-100',
  );
  const sGrp = beakerS.getObjectByName('chem_vessel_solid_group');
  check(
    '6.4. Bột S không tan và nổi một phần trên mặt nước thường',
    sGrp !== undefined && sGrp.position.y > 0.02,
    `y=${sGrp?.position.y.toFixed(3)}`,
  );

  // Fe + S đun nóng phát sáng đỏ rực tỏa nhiệt duy trì sau khi tắt đèn cồn
  const beakerFeS = new THREE.Group();
  const feSInst = fakeInstance({
    vesselSolidType: 'fe',
    vesselSolidMassG: 3,
    vesselSecondSolidType: 's',
    vesselSecondSolidMassG: 2,
    vesselGasReaction: 'fe-s-heated',
    vesselHeating: false, // đã tắt đèn cồn
    exothermicGlowUntilMs: Date.now() + 5000,
    reactionProgress: 0.55,
    liquidLevelMl: 0,
  });
  syncVesselSolidAndReactionFx(beakerFeS, feSInst, 'beaker-bomex-100');
  const fxActive = stepTubeReactionFx(beakerFeS, feSInst, 0.016, 1.0);
  const fesMesh = beakerFeS.getObjectByName('vessel_solid_fes') as THREE.Mesh | undefined;
  const fesEmissive = (fesMesh?.material as THREE.MeshStandardMaterial | undefined)?.emissiveIntensity ?? 0;
  check(
    '6.5. Fe + S phát sáng đỏ rực duy trì dù đã tắt đèn cồn (exothermicGlowUntilMs)',
    fxActive && fesMesh !== undefined && fesMesh.visible && fesEmissive > 0.4,
    `fxActive=${fxActive}, emissive=${fesEmissive.toFixed(2)}`,
  );

  // Thanh sắt đốt ngoài không khí: phủ Fe3O4 nâu đen (#271c19)
  const ironRod = buildBentIronRodModel();
  applyBentIronRodStateToObject3D(
    ironRod,
    fakeInstance({ chemicalReactionMode: 'o2', reactionProgress: 1.0, vesselHeating: false }),
  );
  const rodMesh = ironRod.getObjectByName('iron_rod_mesh') as THREE.Mesh | undefined;
  const rodHex = (rodMesh?.material as THREE.MeshPhysicalMaterial | undefined)?.color.getHex() ?? 0;
  check('6.6. Thanh sắt đốt ngoài không khí chuyển màu nâu đen Fe₃O₄ (0x271c19)', rodHex === 0x271c19, `hex=0x${rodHex.toString(16)}`);

  // Muỗng đốt với S (ngọn lửa xanh) & P (khói trắng)
  const spoon = buildCombustionSpoonModel();
  const spoonS = fakeInstance({ spoonSolidType: 's', spoonSolidMassG: 2, vesselHeating: true });
  stepCombustionSpoonVisuals(spoon, spoonS, 0.5);
  const spoonFlame = spoon.getObjectByName('spoon_combustion_flame') as THREE.Mesh | undefined;
  const flameHex = (spoonFlame?.material as THREE.MeshBasicMaterial | undefined)?.color.getHex() ?? 0;
  check(
    '6.7. Muỗng đốt S trên đèn cồn: hiện ngọn lửa xanh nhạt (0x60a5fa)',
    spoonFlame?.visible === true && flameHex === 0x60a5fa,
    `visible=${spoonFlame?.visible}, hex=0x${flameHex.toString(16)}`,
  );

  const spoonP = fakeInstance({ spoonSolidType: 'p', spoonSolidMassG: 2, vesselHeating: true });
  stepCombustionSpoonVisuals(spoon, spoonP, 0.5);
  const spoonSmoke = spoon.getObjectByName('spoon_combustion_smoke');
  check('6.8. Muỗng đốt P trên đèn cồn: hiện khói trắng P₂O₅', spoonSmoke?.visible === true);
}

async function main(): Promise<void> {
  testGroup1CombustionAndHeating();
  testGroup2SolidSolid();
  testGroup3AgNO3();
  testGroup4AcidsSaltsAlkalis();
  testStoichAndReuse();
  test3DVisuals();
  console.log(`\nhe-thong-phan-ung-12-hoa-chat: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
