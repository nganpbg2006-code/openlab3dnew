/**
 * Kiểm thử toàn diện Nhóm 3–7:
 *  - Nhóm 3: AgNO₃ (HCl, NaOH, Br₂, H₂SO₄ loãng/đặc)
 *  - Nhóm 4: CuSO₄ (Fe, Zn không màu, NaOH xanh lam đậm #0D47A1 + đun Cu(OH)₂ → CuO)
 *  - Nhóm 5: HCl (Fe, Zn nhanh hơn Fe, CaCO₃, NaOH tỏa nhiệt mạnh)
 *  - Nhóm 6: H₂SO₄ loãng (thụ động hóa CaCO₃ bởi CaSO₄↓) & H₂SO₄ đặc (Cu, Fe thụ động nguội / nóng Fe dư vs H₂SO₄ dư, Zn, S, P)
 *  - Nhóm 7: dd Br₂ (Fe dư FeBr₂ vs Br₂ dư FeBr₃, Zn, Cu, NaOH thường vs đun nóng, bột P)
 *
 * Chạy bằng: npx tsx kiem-thu/phan-ung-nhom-3-7.test.ts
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
  buildStoichCardData,
  solveStoichiometry,
  vesselStoichFromState,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';
import {
  heatCuoh2ToCuo,
  publishLiquidReactionProducts,
  publishTubeReactionProducts,
} from '../src/phong-lab-3d/hoa-chat/san-pham-tai-su-dung';
import { measureSolutionPh } from '../src/phong-lab-3d/giay-ph/dong-co';
import { syncVesselSolidAndReactionFx } from '../src/phong-lab-3d/hoa-chat/chai-3d';
import {
  applyInstanceStateToObject3D,
  buildProceduralEquipmentGroup,
} from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

function makeVessel(patch: Partial<SceneInstance['instanceState']>): SceneInstance {
  return {
    instanceId: 'test-beaker',
    assetId: 'beaker-250',
    visible: true,
    instanceState: {
      liquidLevelMl: 50,
      baseLiquidLevelMl: 50,
      ...patch,
    },
  } as unknown as SceneInstance;
}

function run(): void {
  console.log('\n--- NHÓM 3: AgNO₃ ---');
  check('3.1 HCl + AgNO₃ -> agno3-hcl (AgCl↓ trắng)', resolveLiquidReaction('agno3', 'hcl') === 'agno3-hcl' && LIQUID_REACTIONS['agno3-hcl'].precipitate === 'agcl');
  check('3.2 NaOH + AgNO₃ -> naoh-agno3 (Ag₂O↓ nâu đen)', TUBE_REACTIONS['naoh-agno3'].solidEnd === 'ag2o-nau-den' && resolveTubeReaction('naoh', 'none', 'agno3', 30, false).reaction === 'naoh-agno3');
  check('3.3 dd Br₂ + AgNO₃ -> agno3-br2 (AgBr↓ vàng nhạt)', resolveLiquidReaction('agno3', 'br2') === 'agno3-br2' && resolveLiquidReaction('br2', 'agno3') === 'agno3-br2' && LIQUID_REACTIONS['agno3-br2'].precipitate === 'agbr');
  check('3.4 H₂SO₄ loãng + AgNO₃ -> none; H₂SO₄ đặc + AgNO₃ -> agno3-h2so4-conc (Ag₂SO₄ trắng ít tan)', resolveLiquidReaction('agno3', 'h2so4') === 'none' && resolveLiquidReaction('agno3', 'h2so4', { h2so4Concentrated: true }) === 'agno3-h2so4-conc' && LIQUID_REACTIONS['agno3-h2so4-conc'].precipitate === 'ag2so4');

  const agBrPub = publishLiquidReactionProducts({
    liquidSubstance: 'agno3',
    liquidLevelMl: 40,
    liquidReaction: 'agno3-br2',
    phAgMmol: 4,
    phBr2Mmol: 4,
    phAcidMmol: 0,
    phBaseMmol: 0,
    phCuMmol: 0,
    phHno3Mmol: 0,
  });
  check('3.5 publishLiquidReactionProducts agno3-br2 tạo kết tủa agbr và sản phẩm hbro/hno3', agBrPub?.vesselPrecipitate === 'agbr' && (agBrPub?.vesselPrecipitateMassG ?? 0) > 0 && ((agBrPub?.vesselDissolvedMmol?.hbro ?? 0) > 0 || (agBrPub?.vesselDissolvedMmol?.hno3 ?? 0) > 0));

  console.log('\n--- NHÓM 4: CuSO₄ ---');
  check('4.1 Fe + CuSO₄ chuyển dung dịch sang xanh lục nhạt (#A8D5BA)', TUBE_REACTIONS['fe-cuso4'].liquidToHex === 0xa8d5ba);
  check('4.2 Zn + CuSO₄ chuyển dung dịch sang không màu (0xe8f4fc)', TUBE_REACTIONS['zn-cuso4'].liquidToHex === 0xe8f4fc && TUBE_REACTIONS['zn-cuso4'].equation === 'Zn + CuSO₄ → ZnSO₄ + Cu↓');
  check('4.3 NaOH + CuSO₄ tạo Cu(OH)₂ xanh lam đậm và chuyển CuO khi đun', TUBE_REACTIONS['naoh-cuso4'].equation === '2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄' && heatCuoh2ToCuo(0.98).cuoMassG >= 0.78);

  const beakerAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.geometry.proceduralArchetype === 'beaker-250')!;
  const getBodyHex = (root: THREE.Group): number => {
    let hex = 0;
    root.getObjectByName('liquid_surface')?.traverse((ch) => {
      if (
        ch instanceof THREE.Mesh &&
        ch.material instanceof THREE.MeshPhysicalMaterial &&
        ch.name !== 'surface_cap' &&
        ch.name !== 'meniscus_wall'
      ) {
        hex = ch.material.color.getHex();
      }
    });
    return hex;
  };
  const znCuso4Group = buildProceduralEquipmentGroup(beakerAsset, false);
  applyInstanceStateToObject3D(
    znCuso4Group,
    makeVessel({
      liquidSubstance: 'cuso4',
      liquidLevelMl: 50,
      vesselSolidType: 'zn',
      vesselSolidMassG: 1,
      vesselGasReaction: 'zn-cuso4',
      reactionProgress: 1,
    }),
    beakerAsset,
  );
  const znBodyHex = getBodyHex(znCuso4Group);
  check('4.4 3D Zn + CuSO₄ (progress=1) mất màu xanh thành trong suốt (#e8f4fc)', znBodyHex === 0xe8f4fc, `hex=0x${znBodyHex.toString(16)}`);

  const naohCuso4Group = buildProceduralEquipmentGroup(beakerAsset, false);
  syncVesselSolidAndReactionFx(
    naohCuso4Group,
    makeVessel({
      liquidSubstance: 'cuso4',
      vesselPrecipitate: 'cuoh2',
      vesselPrecipitateMassG: 0.98,
    }),
    'beaker-250',
  );
  const cuoh2Mesh = naohCuso4Group.getObjectByName('vessel_solid_cuoh2') as THREE.Mesh | undefined;
  const cuoh2Mat = cuoh2Mesh?.material as THREE.MeshStandardMaterial | undefined;
  check('4.5 3D kết tủa Cu(OH)₂ có màu xanh lam đậm #0D47A1', cuoh2Mesh?.visible === true && cuoh2Mat?.color.getHex() === 0x0d47a1, `hex=${cuoh2Mat?.color.getHexString()}`);

  console.log('\n--- NHÓM 5: HCl ---');
  check('5.1 Zn + HCl sủi bọt mạnh hơn Fe + HCl', TUBE_REACTIONS['zn-hcl'].bubbleRate > TUBE_REACTIONS['fe-hcl'].bubbleRate && TUBE_REACTIONS['zn-hcl'].tempEndC > TUBE_REACTIONS['fe-hcl'].tempEndC);
  check('5.2 NaOH + HCl tỏa nhiệt mạnh (tempEndC >= 40)', TUBE_REACTIONS['naoh-hcl'].thermal === 'tỏa nhiệt' && TUBE_REACTIONS['naoh-hcl'].tempEndC >= 40);

  console.log('\n--- NHÓM 6: H₂SO₄ loãng & đặc ---');
  check('6.1 CaCO₃ + H₂SO₄ loãng có CaSO₄↓ phủ bề mặt và ngừng phản ứng', TUBE_REACTIONS['caco3-h2so4'].equation === 'CaCO₃ + H₂SO₄ → CaSO₄↓ + CO₂↑ + H₂O' && TUBE_REACTIONS['caco3-h2so4'].solidEnd === 'caso4-trang-duc');
  check('6.2 Cu / Fe / S / P + H₂SO₄ đặc nguội không phản ứng; đun nóng phản ứng giải phóng SO₂', resolveTubeReaction('cu', 'none', 'h2so4', 40, false, { h2so4Concentrated: true }).reaction === 'none' && resolveTubeReaction('cu', 'none', 'h2so4', 40, true, { h2so4Concentrated: true }).reaction === 'cu-h2so4-conc' && resolveTubeReaction('fe', 'none', 'h2so4', 40, false, { h2so4Concentrated: true }).reaction === 'none' && resolveTubeReaction('fe', 'none', 'h2so4', 40, true, { h2so4Concentrated: true }).reaction === 'fe-h2so4-conc' && resolveTubeReaction('s', 'none', 'h2so4', 40, true, { h2so4Concentrated: true }).reaction === 's-h2so4-conc' && resolveTubeReaction('p', 'none', 'h2so4', 40, true, { h2so4Concentrated: true }).reaction === 'p-h2so4-conc');

  const feConcExcessFe = solveStoichiometry('fe-h2so4-conc', [
    { speciesId: 'fe', amount: 0.1, unit: 'mol' },
    { speciesId: 'h2so4', amount: 0.12, unit: 'mol' },
  ]);
  const feConcExcessAcid = solveStoichiometry('fe-h2so4-conc', [
    { speciesId: 'fe', amount: 0.02, unit: 'mol' },
    { speciesId: 'h2so4', amount: 0.1, unit: 'mol' },
  ]);
  check('6.3 Fe + H₂SO₄ đặc nóng: Fe dư tạo FeSO₄; H₂SO₄ dư tạo Fe₂(SO₄)₃', (feConcExcessFe.products.feso4?.moles ?? 0) > 0 && (feConcExcessAcid.products['fe2-so4-3']?.moles ?? 0) > 0 && feConcExcessFe.equation.includes('FeSO₄') && feConcExcessAcid.equation.includes('Fe₂(SO₄)₃'));

  console.log('\n--- NHÓM 7: dd Br₂ ---');
  check('7.1 Cu + Br₂ -> cu-br2; P + Br₂ -> p-br2; NaOH + Br₂ thường vs đun nóng', resolveTubeReaction('cu', 'none', 'br2', 40, false).reaction === 'cu-br2' && resolveTubeReaction('p', 'none', 'br2', 40, false).reaction === 'p-br2' && resolveTubeReaction('naoh', 'none', 'br2', 40, false).reaction === 'naoh-br2' && resolveTubeReaction('naoh', 'none', 'br2', 40, true).reaction === 'naoh-br2-heated');
  const feBr2ExcessFe = solveStoichiometry('fe-br2', [
    { speciesId: 'fe', amount: 0.1, unit: 'mol' },
    { speciesId: 'br2', amount: 0.05, unit: 'mol' },
  ]);
  const feBr2ExcessBr2 = solveStoichiometry('fe-br2', [
    { speciesId: 'fe', amount: 0.02, unit: 'mol' },
    { speciesId: 'br2', amount: 0.1, unit: 'mol' },
  ]);
  check('7.2 Fe + Br₂: Fe dư tạo FeBr₂; Br₂ dư tạo FeBr₃', (feBr2ExcessFe.products.febr2?.moles ?? 0) > 0 && (feBr2ExcessBr2.products.febr3?.moles ?? 0) > 0 && feBr2ExcessFe.equation.includes('FeBr₂') && feBr2ExcessBr2.equation.includes('FeBr₃'));

  const feBr2ExcessFeGroup = buildProceduralEquipmentGroup(beakerAsset, false);
  applyInstanceStateToObject3D(
    feBr2ExcessFeGroup,
    makeVessel({
      liquidSubstance: 'br2',
      liquidLevelMl: 50,
      phBr2Mmol: 10.5,
      vesselSolidType: 'fe',
      vesselSolidMassG: 2.8,
      vesselReactionStartMassG: 2.8,
      vesselGasReaction: 'fe-br2',
      reactionProgress: 1,
    }),
    beakerAsset,
  );
  const feBr2BodyHex = getBodyHex(feBr2ExcessFeGroup);
  check('7.3 3D Fe dư + dd Br₂ (progress=1) chuyển sang xanh lục nhạt FeBr₂ (#A8D5BA)', feBr2BodyHex === 0xa8d5ba, `hex=0x${feBr2BodyHex.toString(16)}`);

  const cuBr2Vessel = vesselStoichFromState({
    liquidSubstance: 'br2',
    liquidLevelMl: 50,
    baseLiquidLevelMl: 50,
    phBr2Mmol: 10.5,
    vesselSolidType: 'cu',
    vesselSolidMassG: 3.2,
    vesselGasReaction: 'cu-br2',
  });
  const cuBr2Card = cuBr2Vessel ? buildStoichCardData(cuBr2Vessel) : null;
  check('7.4 Cu + Br₂ định lượng ra CuBr₂ và pH thủy phân acid nhẹ', (cuBr2Vessel?.solution.products.cubr2?.moles ?? 0) > 0 && (cuBr2Card?.litmusLine.length ?? 0) > 0);

  const pBr2Stoich = solveStoichiometry('p-br2', [
    { speciesId: 'p', amount: 0.02, unit: 'mol' },
    { speciesId: 'br2', amount: 0.05, unit: 'mol' },
  ]);
  check('7.5 P + Br₂ cân bằng 2P + 5Br₂ + 8H₂O → 2H₃PO₄ + 10HBr', (pBr2Stoich.products.hbr?.moles ?? 0) > 0.09 && (pBr2Stoich.products.h3po4?.moles ?? 0) > 0.019);

  const phHbr = measureSolutionPh({ liquid: 'hbr', liquidMl: 40, dissolvedMmol: { hbr: 40 } });
  const phFeBr2 = measureSolutionPh({ liquid: 'febr2', liquidMl: 40, dissolvedMmol: { febr2: 10 } });
  check('7.6 pH HBr mạnh (< 2) và FeBr₂ thủy phân acid nhẹ (~4.5)', phHbr.ph < 2 && phFeBr2.ph > 4 && phFeBr2.ph < 5.5);

  const stoichFromFeBr2 = vesselStoichFromState({
    liquidSubstance: 'br2',
    liquidLevelMl: 50,
    baseLiquidLevelMl: 50,
    phBr2Mmol: 10.5,
    vesselSolidType: 'fe',
    vesselSolidMassG: 2.8,
    vesselGasReaction: 'fe-br2',
  });
  check('7.7 vesselStoichFromState đọc đúng fe-br2', stoichFromFeBr2?.solution.reactionId === 'fe-br2');

  console.log(`\nKết quả: ${passed} PASS, ${failed} FAIL\n`);
  if (failed > 0) process.exit(1);
}

run();
