/**
 * Test thí nghiệm Thanh sắt uốn cong (Fe) + Dung dịch AgNO₃ (SGK KHTN 9).
 * Chạy bằng: npx tsx kiem-thu/sat-bac-nitrat.test.ts
 */

import * as THREE from 'three';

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
  const fakeCanvas = () => ({
    width: 256,
    height: 256,
    getContext: () => ctxProxy,
    toDataURL: () => '',
  });
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => (tag === 'canvas' ? fakeCanvas() : {}),
  };
}
installDomShim();

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import {
  BENT_IRON_BASE_MASS_G,
  FE_AGNO3_FE2_HEX,
  FE_AGNO3_FE3_HEX,
  applyBentIronRodStateToObject3D,
  buildBentIronRodModel,
  computeBentIronReactionInfo,
  computeFeAgNO3SolutionColors,
  interpolateFeAgNO3TargetCssHex,
  mapQualitativeModeToK,
  resolveFeAgNO3Stoichiometry,
  stepBentIronRodAnimation,
} from '../src/phong-lab-3d/fe-agno3-3d';
import {
  buildProceduralEquipmentGroup,
  applyInstanceStateToObject3D,
} from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  TUBE_REACTIONS,
  resolveTubeReaction,
} from '../src/phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  STOICH_REACTIONS,
  solveStoichiometry,
} from '../src/phong-lab-3d/hoa-chat/dinh-luong';

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    throw new Error(`ASSERT FAIL: ${msg}`);
  }
}

function makeInstance(
  instanceId: string,
  assetId: string,
  patch: Partial<SceneInstance['instanceState']> = {},
): SceneInstance {
  return {
    instanceId,
    assetId,
    assetVersion: '1.0.0',
    customLabel: instanceId,
    parentZone: 'bench-main',
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: {
      chemicalReactionMode: 'pure',
      reactionProgress: 0,
      ...patch,
    },
  };
}

// 1. Catalog & Archetype verification
const feRodAsset = MOCK_EQUIPMENT_ASSETS.find(
  (a) => a.geometry.proceduralArchetype === 'bent-iron-rod',
);
assert(Boolean(feRodAsset), 'Catalog must include bent-iron-rod');
assert(
  feRodAsset!.assetId === 'OL3D-EQP-FE-ROD-0001',
  'bent-iron-rod assetId must be OL3D-EQP-FE-ROD-0001',
);
assert(
  feRodAsset!.scientificProperties.referenceMass?.value === BENT_IRON_BASE_MASS_G,
  'bent-iron-rod base mass must match 8.5 g',
);

// 2. Chemical reaction & stoichiometry verification across all 3 cases
const resolved = resolveTubeReaction('fe', 'none', 'agno3', 50, false);
assert(
  resolved.reaction === 'fe-agno3',
  'resolveTubeReaction(fe, none, agno3, 50, false) must return fe-agno3',
);
const spec = TUBE_REACTIONS['fe-agno3'];
assert(
  spec.equation.includes('Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓'),
  'TUBE_REACTIONS[fe-agno3] must have SGK equation',
);
assert(
  Boolean(STOICH_REACTIONS['fe-agno3']),
  'STOICH_REACTIONS must include fe-agno3',
);

// Case 1a: k < 2 (deficient AgNO3)
const stoichCase1Def = solveStoichiometry('fe-agno3', [
  { speciesId: 'fe', amount: 0.56, unit: 'g' }, // 0.01 mol Fe
  { speciesId: 'agno3', amount: 100, unit: 'mL', concentrationM: 0.1 }, // 0.01 mol AgNO3 (k = 1)
]);
assert(
  Math.abs((stoichCase1Def.products['ag']?.moles ?? 0) - 0.01) < 1e-4,
  '100 mL 0.1M AgNO3 (0.01 mol) + excess Fe must yield 0.01 mol Ag',
);
assert(
  Math.abs((stoichCase1Def.products['fe-no3-2']?.moles ?? 0) - 0.005) < 1e-4,
  '100 mL 0.1M AgNO3 + excess Fe must yield 0.005 mol Fe(NO3)2',
);
assert(
  Math.abs((stoichCase1Def.excess['fe']?.moles ?? 0) - 0.005) < 1e-4,
  'k = 1 must leave 0.005 mol excess solid Fe',
);

// Case 1b: k = 2 (stoichiometric to Fe(II))
const stoichCase1Exact = solveStoichiometry('fe-agno3', [
  { speciesId: 'fe', amount: 0.56, unit: 'g' }, // 0.01 mol Fe
  { speciesId: 'agno3', amount: 200, unit: 'mL', concentrationM: 0.1 }, // 0.02 mol AgNO3 (k = 2)
]);
assert(stoichCase1Exact.isExact, 'k = 2 must be exact stoichiometric Fe(II)');
assert(
  Math.abs((stoichCase1Exact.products['fe-no3-2']?.moles ?? 0) - 0.01) < 1e-4 &&
    (stoichCase1Exact.excess['fe']?.moles ?? 1) === 0,
  'k = 2 must yield 0.01 mol Fe(NO3)2 and 0 excess Fe',
);

// Case 2: 2 < k < 3 (intermediate mixture of Fe(NO3)2 and Fe(NO3)3)
const stoichCase2 = solveStoichiometry('fe-agno3', [
  { speciesId: 'fe', amount: 0.56, unit: 'g' }, // 0.01 mol Fe
  { speciesId: 'agno3', amount: 250, unit: 'mL', concentrationM: 0.1 }, // 0.025 mol AgNO3 (k = 2.5)
]);
assert(
  Math.abs((stoichCase2.products['fe-no3-2']?.moles ?? 0) - 0.005) < 1e-4 &&
    Math.abs((stoichCase2.products['fe-no3-3']?.moles ?? 0) - 0.005) < 1e-4 &&
    Math.abs((stoichCase2.products['ag']?.moles ?? 0) - 0.025) < 1e-4 &&
    (stoichCase2.excess['fe']?.moles ?? 1) === 0 &&
    (stoichCase2.excess['agno3']?.moles ?? 1) === 0,
  'k = 2.5 must completely dissolve Fe and yield equimolar Fe(NO3)2 + Fe(NO3)3 + 0.025 mol Ag',
);

// Case 3: k >= 3 (stoichiometric / excess to Fe(III))
const stoichCase3Exact = solveStoichiometry('fe-agno3', [
  { speciesId: 'fe', amount: 0.56, unit: 'g' }, // 0.01 mol Fe
  { speciesId: 'agno3', amount: 300, unit: 'mL', concentrationM: 0.1 }, // 0.03 mol AgNO3 (k = 3)
]);
assert(
  stoichCase3Exact.isExact &&
    Math.abs((stoichCase3Exact.products['fe-no3-3']?.moles ?? 0) - 0.01) < 1e-4 &&
    Math.abs((stoichCase3Exact.products['ag']?.moles ?? 0) - 0.03) < 1e-4,
  'k = 3 must yield 0.01 mol Fe(NO3)3 and 0.03 mol Ag',
);
const stoichCase3Excess = solveStoichiometry('fe-agno3', [
  { speciesId: 'fe', amount: 0.56, unit: 'g' }, // 0.01 mol Fe
  { speciesId: 'agno3', amount: 400, unit: 'mL', concentrationM: 0.1 }, // 0.04 mol AgNO3 (k = 4)
]);
assert(
  Math.abs((stoichCase3Excess.products['fe-no3-3']?.moles ?? 0) - 0.01) < 1e-4 &&
    Math.abs((stoichCase3Excess.excess['agno3']?.moles ?? 0) - 0.01) < 1e-4,
  'k = 4 must yield 0.01 mol Fe(NO3)3 and leave 0.01 mol excess AgNO3',
);

// Qualitative mode mapping & stoichiometry summary
assert(mapQualitativeModeToK('deficient', 0) < 2, 'Thiếu must map to k < 2');
assert(mapQualitativeModeToK('exact-fe2', 0) === 2, 'Vừa đủ must map to k = 2');
assert(
  mapQualitativeModeToK('intermediate', 0) > 2 &&
    mapQualitativeModeToK('intermediate', 0) < 3,
  'Trung gian must map to 2 < k < 3',
);
assert(mapQualitativeModeToK('excess-fe3', 0) >= 3, 'Dư must map to k >= 3');

const summaryCase1 = resolveFeAgNO3Stoichiometry({ ratioMode: 'exact-fe2' });
assert(
  summaryCase1.caseNumber === 1 &&
    summaryCase1.feDissolvedCompletely &&
    summaryCase1.targetColorHex === FE_AGNO3_FE2_HEX,
  'Case 1 exact k=2 summary must dissolve Fe completely and target #A8D5BA',
);
const summaryCase2 = resolveFeAgNO3Stoichiometry({
  ratioMode: 'intermediate',
  molarRatioK: 2.5,
});
assert(
  summaryCase2.caseNumber === 2 &&
    summaryCase2.feNO32Mol > 0 &&
    summaryCase2.feNO33Mol > 0 &&
    summaryCase2.targetColorHex === interpolateFeAgNO3TargetCssHex(2.5),
  'Case 2 intermediate summary must form both salts and interpolate target color',
);
const summaryCase3 = resolveFeAgNO3Stoichiometry({ ratioMode: 'excess-fe3' });
assert(
  summaryCase3.caseNumber === 3 &&
    summaryCase3.equationPrimary.includes('Fe + 3AgNO₃ → Fe(NO₃)₃ + 3Ag↓') &&
    summaryCase3.targetColorHex === FE_AGNO3_FE3_HEX,
  'Case 3 excess summary must show Fe + 3AgNO3 -> Fe(NO3)3 + 3Ag↓ and target #C88A2B',
);

// 3. 3D Geometry containment & strictly submerged silver crystals + pull-out preservation + dissolution
const rodModel = buildBentIronRodModel();
const rodBox = new THREE.Box3().setFromObject(rodModel);
assert(
  rodBox.min.y >= -0.0005,
  `bent-iron-rod min.y must be >= 0 (got ${rodBox.min.y})`,
);
const maxHalfSpan = Math.max(
  Math.abs(rodBox.min.x),
  Math.abs(rodBox.max.x),
  Math.abs(rodBox.min.z),
  Math.abs(rodBox.max.z),
);
assert(
  maxHalfSpan < 0.015,
  `bent-iron-rod radial extent (${maxHalfSpan.toFixed(4)}m) must fit cleanly through AgNO3 bottle & beaker neck (< 0.023m)`,
);

// Pure state: silver coating, mound & flecks hidden
const pureInst = makeInstance('fe-1', 'OL3D-EQP-FE-ROD-0001', {
  chemicalReactionMode: 'pure',
  reactionProgress: 0,
});
applyBentIronRodStateToObject3D(rodModel, pureInst);
const sheathMesh = rodModel.getObjectByName(
  'silver_sheath_instanced',
) as THREE.InstancedMesh;
const crystalMesh = rodModel.getObjectByName(
  'silver_crystal_instanced',
) as THREE.InstancedMesh;
const moundMesh = rodModel.getObjectByName(
  'silver_precipitate_mound',
) as THREE.InstancedMesh;
const flecksMesh = rodModel.getObjectByName(
  'silver_flecks_instanced',
) as THREE.InstancedMesh;
assert(
  Boolean(sheathMesh && crystalMesh && moundMesh && flecksMesh),
  'Silver instanced meshes (sheath, crystal, mound, flecks) must exist',
);
assert(
  !sheathMesh.visible && !crystalMesh.visible && !moundMesh.visible,
  'Pure rod must hide silver coating and precipitate mound',
);

// Reacting dipped state (Case 1 k < 2) with cutoff 0.055m: only crystals <= cutoff have non-zero scale
const dippedInst = makeInstance('fe-1', 'OL3D-EQP-FE-ROD-0001', {
  chemicalReactionMode: 'fe-agno3',
  reactionProgress: 1.0,
  ironDipSubmergedHeightM: 0.055,
  attachedToInstanceId: 'bottle-1',
  attachmentSlot: 'inside-vessel',
});
applyBentIronRodStateToObject3D(rodModel, dippedInst);
assert(
  sheathMesh.visible && crystalMesh.visible && moundMesh.visible,
  'Reacted rod must show silver sheath, crystals, and bottom precipitate mound',
);

const crystalSlots = crystalMesh.userData.slots as Array<{ localY: number }>;
const m4 = new THREE.Matrix4();
let visibleBelow = 0;
let visibleAbove = 0;
for (let i = 0; i < crystalSlots.length; i++) {
  crystalMesh.getMatrixAt(i, m4);
  const col0LenSq =
    m4.elements[0] * m4.elements[0] +
    m4.elements[1] * m4.elements[1] +
    m4.elements[2] * m4.elements[2];
  const nonZero = col0LenSq > 1e-6;
  if (crystalSlots[i].localY <= 0.055 && nonZero) visibleBelow++;
  if (crystalSlots[i].localY > 0.055 && nonZero) visibleAbove++;
}
assert(visibleBelow > 15, `Expected >15 silver crystals below meniscus (got ${visibleBelow})`);
assert(visibleAbove === 0, `Expected 0 silver crystals above meniscus (got ${visibleAbove})`);

// Step animation when dipped -> flecks visible
stepBentIronRodAnimation(rodModel, dippedInst, 0.016, 1.5);
assert(flecksMesh.visible, 'Settling silver flecks must be visible while dipped & reacting');

// Pull-out state: silver coating stays preserved, flecks & loose mound hidden
const pulledOutInst = makeInstance('fe-1', 'OL3D-EQP-FE-ROD-0001', {
  chemicalReactionMode: 'fe-agno3',
  reactionProgress: 1.0,
  ironDipSubmergedHeightM: 0.055,
  attachedToInstanceId: null,
  attachmentSlot: 'bench',
});
applyBentIronRodStateToObject3D(rodModel, pulledOutInst);
stepBentIronRodAnimation(rodModel, pulledOutInst, 0.016, 2.0);
assert(
  sheathMesh.visible && crystalMesh.visible,
  'Silver coating must stay visible after pulling rod out when Fe remains',
);
assert(!flecksMesh.visible, 'Falling flecks must hide once pulled out onto bench');

// Complete iron dissolution in Case 3 (k >= 3): bottom mound grows large, submerged rod dissolves
const fullDissolveInst = makeInstance('fe-1', 'OL3D-EQP-FE-ROD-0001', {
  chemicalReactionMode: 'fe-agno3',
  reactionProgress: 1.0,
  ironDipSubmergedHeightM: 0.055,
  ironAgNO3RatioMode: 'excess-fe3',
  ironAgNO3MolarRatioK: 3.5,
  ironAgNO3Excess: true,
  attachedToInstanceId: 'bottle-1',
  attachmentSlot: 'inside-vessel',
});
applyBentIronRodStateToObject3D(rodModel, fullDissolveInst);
assert(
  moundMesh.visible,
  'Abundant silver precipitate mound must remain visible at bottom when k >= 3 dissolves Fe completely',
);

// 4. Solution color transition verification (colorless -> #A8D5BA -> lerp -> #C88A2B)
const bodyC = new THREE.Color();
const emC = new THREE.Color();
const capC = new THREE.Color();
const menC = new THREE.Color();

computeFeAgNO3SolutionColors(0.0, false, bodyC, emC, capC, menC);
assert(bodyC.r > 0.9 && bodyC.g > 0.9 && bodyC.b > 0.9, 'Initial AgNO3 must be near colorless');

const styleCase1 = computeFeAgNO3SolutionColors(1.0, false, bodyC, emC, capC, menC);
assert(
  bodyC.g > bodyC.r && bodyC.g > bodyC.b && styleCase1.opacity <= 0.45,
  `Case 1 Fe(NO3)2 must turn pale green #A8D5BA with high transparency (got r=${bodyC.r.toFixed(2)}, g=${bodyC.g.toFixed(2)}, b=${bodyC.b.toFixed(2)}, op=${styleCase1.opacity.toFixed(2)})`,
);
const expectedFe2 = new THREE.Color(FE_AGNO3_FE2_HEX);
assert(
  Math.abs(bodyC.r - expectedFe2.r) < 0.01 &&
    Math.abs(bodyC.g - expectedFe2.g) < 0.01 &&
    Math.abs(bodyC.b - expectedFe2.b) < 0.01,
  'Case 1 final color must match #A8D5BA',
);

// Case 2 (k = 2.5): midway linear interpolation between #A8D5BA and #C88A2B
computeFeAgNO3SolutionColors(1.0, false, bodyC, emC, capC, menC, 2.5);
const expectedMid = new THREE.Color(FE_AGNO3_FE2_HEX).lerp(
  new THREE.Color(FE_AGNO3_FE3_HEX),
  0.5,
);
assert(
  Math.abs(bodyC.r - expectedMid.r) < 0.01 &&
    Math.abs(bodyC.g - expectedMid.g) < 0.01 &&
    Math.abs(bodyC.b - expectedMid.b) < 0.01,
  'Case 2 (k=2.5) final color must match linear interpolation between #A8D5BA and #C88A2B',
);

// Case 3 (k >= 3): 2-beat transition (brief pale green at progress=0.35 -> #C88A2B at progress=1.0)
computeFeAgNO3SolutionColors(0.35, true, bodyC, emC, capC, menC, 3.5);
assert(
  bodyC.g > bodyC.r && bodyC.g > bodyC.b,
  'Case 3 early stage (p=0.35) must briefly pass through pale green Fe(NO3)2',
);
computeFeAgNO3SolutionColors(1.0, true, bodyC, emC, capC, menC, 3.5);
const expectedFe3 = new THREE.Color(FE_AGNO3_FE3_HEX);
assert(
  bodyC.r > bodyC.b &&
    bodyC.g > bodyC.b &&
    Math.abs(bodyC.r - expectedFe3.r) < 0.01 &&
    Math.abs(bodyC.g - expectedFe3.g) < 0.01,
  `Case 3 Fe(NO3)3 must reach #C88A2B (got r=${bodyC.r.toFixed(2)}, g=${bodyC.g.toFixed(2)}, b=${bodyC.b.toFixed(2)})`,
);

// 5. Integration with buildProceduralEquipmentGroup & applyInstanceStateToObject3D
const beakerAsset = MOCK_EQUIPMENT_ASSETS.find(
  (a) => a.geometry.proceduralArchetype === 'beaker-bomex-100',
);
assert(Boolean(beakerAsset), 'beaker-bomex-100 asset must exist');
const builtBeaker = buildProceduralEquipmentGroup(beakerAsset!, false);
const beakerInst = makeInstance('beaker-1', beakerAsset!.assetId, {
  liquidSubstance: 'fe-no3-2',
  liquidLevelMl: 60,
  baseLiquidLevelMl: 60,
  vesselGasReaction: 'fe-agno3',
  solutionReactionProgress: 0.9,
  ironAgNO3Excess: false,
});
applyInstanceStateToObject3D(builtBeaker, beakerInst, beakerAsset!);

const infoDone = computeBentIronReactionInfo('fe-agno3', 1.0, false);
assert(infoDone.depositedAgG > 0.5, 'Deposited silver mass readout must be > 0');
assert(infoDone.currentMassG > BENT_IRON_BASE_MASS_G, 'Rod mass increases as Ag deposits');

console.log('ALL sat-bac-nitrat TESTS PASSED!');
