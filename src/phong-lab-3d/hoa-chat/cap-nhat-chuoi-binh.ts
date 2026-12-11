/**
 * cap-nhat-chuoi-binh.ts — Cầu nối giữa trạng thái bình (`SceneInstance['instanceState']`)
 * và engine chuỗi phản ứng nối tiếp (`chuoi-phan-ung.ts`).
 *
 * Module thuần TypeScript (không import React / Three.js trực tiếp ngoại trừ `resolveFeAgNO3Stoichiometry`).
 */

import type {
  CascadeStepRecord,
  SceneInstance,
} from '../../nghiep-vu/kieu-du-lieu';
import {
  BENT_IRON_BASE_MASS_G,
  resolveFeAgNO3Stoichiometry,
} from '../fe-agno3-3d';
import {
  LIQUID_REACTIONS,
  TUBE_REACTIONS,
  type LiquidReactionId,
  type TubeLiquidId,
  type TubeReactionId,
  type TubeSolidId,
} from './bo-mo-phong-phan-ung';
import {
  cascadeResultToLegacyPatch,
  mergeNewReagentsIntoContents,
  runVesselCascade,
  syncVesselContentsFromLegacyState,
  type CascadeGasFx,
} from './chuoi-phan-ung';

type VesselState = SceneInstance['instanceState'];

const SOLID_LABELS_VI: Record<string, string> = {
  zn: 'kẽm (Zn)',
  fe: 'sắt (Fe)',
  cu: 'đồng (Cu)',
  s: 'lưu huỳnh (S)',
  p: 'photpho đỏ (P)',
  caco3: 'đá vôi (CaCO₃)',
  naoh: 'NaOH rắn',
  nacl: 'NaCl',
  fecl3: 'FeCl₃',
  cuo: 'CuO',
  fe3o4: 'Fe₃O₄',
  fe2o3: 'Fe₂O₃',
  zno: 'ZnO',
  cao: 'CaO',
  p2o5: 'P₂O₅',
  ag: 'bạc (Ag)',
  ag2o: 'Ag₂O',
  agcl: 'AgCl',
  agbr: 'AgBr',
  ag2s: 'Ag₂S',
  fes: 'FeS',
  zns: 'ZnS',
  cus: 'CuS',
  cuoh2: 'Cu(OH)₂',
  feoh2: 'Fe(OH)₂',
  feoh3: 'Fe(OH)₃',
  znoh2: 'Zn(OH)₂',
};

const LIQUID_LABELS_VI: Record<string, string> = {
  water: 'nước (H₂O)',
  hcl: 'dung dịch HCl',
  h2so4: 'dung dịch H₂SO₄',
  hno3: 'dung dịch HNO₃',
  hbr: 'dung dịch HBr',
  h3po4: 'dung dịch H₃PO₄',
  naoh: 'dung dịch NaOH',
  cuso4: 'dung dịch CuSO₄',
  br2: 'nước Br₂',
  agno3: 'dung dịch AgNO₃',
  'cu-no3-2': 'dung dịch Cu(NO₃)₂',
  'fe-no3-2': 'dung dịch Fe(NO₃)₂',
  'fe-no3-3': 'dung dịch Fe(NO₃)₃',
  'zn-no3-2': 'dung dịch Zn(NO₃)₂',
};

function solidLabelVi(id: string): string {
  return SOLID_LABELS_VI[id] ?? id;
}

function liquidLabelVi(id: string | undefined): string {
  return (id && LIQUID_LABELS_VI[id]) ?? 'dung dịch';
}

function gasFromTubeReaction(rx: Exclude<TubeReactionId, 'none'>): CascadeGasFx {
  const g = TUBE_REACTIONS[rx]?.gas;
  if (g === 'h2') return 'h2';
  if (g === 'co2') return 'co2';
  if (g === 'so2') return 'so2';
  if (g === 'no2') return 'no2';
  return 'none';
}

function productsFromEquation(equation: string): string {
  const parts = equation.split('→');
  return (parts[1] ?? equation).trim();
}

function stepFromTubeReaction(
  rx: Exclude<TubeReactionId, 'none'>,
  st: VesselState,
  triggerLabel: string,
): CascadeStepRecord {
  if (rx === 'fe-agno3') {
    const stoich = resolveFeAgNO3Stoichiometry({
      ironMassG: st.ironSampleMassG ?? st.vesselSolidMassG ?? BENT_IRON_BASE_MASS_G,
      agNO3Mmol: st.ironAgNO3AgMmol ?? st.phAgMmol,
      ratioMode: st.ironAgNO3RatioMode ?? 'auto',
      molarRatioK: st.ironAgNO3MolarRatioK,
      excessAgNO3: Boolean(st.ironAgNO3Excess),
    });
    return {
      stepNumber: 1,
      reactionId: 'fe-agno3',
      triggerLabel,
      equation: stoich.equationDisplay,
      observation: stoich.phenomenonVi,
      explanation: stoich.explanationVi,
      productsSummary: stoich.productsListVi.join(', '),
      ratioStatus: stoich.statusLabelVi,
      thermal: 'không đổi rõ rệt',
      gas: 'none',
    };
  }
  const spec = TUBE_REACTIONS[rx];
  const delta = Number((spec.tempEndC - spec.tempStartC).toFixed(1));
  return {
    stepNumber: 1,
    reactionId: rx,
    triggerLabel,
    equation: spec.equation,
    observation: spec.observations.join(' '),
    productsSummary: productsFromEquation(spec.equation),
    thermal: spec.thermal,
    gas: gasFromTubeReaction(rx),
    toxicGas: spec.toxicGas,
    tempDeltaC: delta > 0 ? delta : undefined,
  };
}

function stepFromLiquidReaction(
  liqRx: Exclude<LiquidReactionId, 'none'>,
  triggerLabel: string,
): CascadeStepRecord {
  const spec = LIQUID_REACTIONS[liqRx];
  const delta = Number((spec.tempEndC - spec.tempStartC).toFixed(1));
  return {
    stepNumber: 1,
    reactionId: liqRx,
    triggerLabel,
    equation: spec.equation,
    observation: spec.observations.join(' '),
    productsSummary: productsFromEquation(spec.equation),
    thermal: spec.thermal,
    gas: 'none',
    tempDeltaC: delta > 0 ? delta : undefined,
  };
}

export function buildAddedAqueousMap(params: {
  srcSub: TubeLiquidId;
  pourAmountMl: number;
  pouredEq: {
    acid: number;
    base: number;
    cu: number;
    br2: number;
    ag: number;
    hno3: number;
  };
  pouredDissolved?: Record<string, number>;
}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, mmol] of Object.entries(params.pouredDissolved ?? {})) {
    if ((mmol ?? 0) > 0.001) out[id] = (out[id] ?? 0) + mmol;
  }
  const { pouredEq, srcSub } = params;
  if (pouredEq.hno3 > 0.001 && !out['hno3']) {
    out['hno3'] = pouredEq.hno3;
  }
  const nonHno3Acid = Math.max(0, pouredEq.acid - pouredEq.hno3);
  if (nonHno3Acid > 0.001) {
    if (srcSub === 'h2so4' && !out['h2so4']) {
      out['h2so4'] = nonHno3Acid / 2;
    } else if (srcSub === 'hbr' && !out['hbr']) {
      out['hbr'] = nonHno3Acid;
    } else if (srcSub === 'h3po4' && !out['h3po4']) {
      out['h3po4'] = nonHno3Acid;
    } else if (!out['hcl'] && !out['h2so4'] && !out['hbr'] && !out['h3po4']) {
      out['hcl'] = nonHno3Acid;
    }
  }
  if (pouredEq.base > 0.001 && !out['naoh'] && !out['ca-oh-2']) {
    out['naoh'] = pouredEq.base;
  }
  if (
    pouredEq.cu > 0.001 &&
    !out['cuso4'] &&
    !out['cu-no3-2'] &&
    !out['cucl2'] &&
    !out['cubr2']
  ) {
    out[srcSub === 'cu-no3-2' ? 'cu-no3-2' : 'cuso4'] = pouredEq.cu;
  }
  if (pouredEq.br2 > 0.001 && !out['br2']) {
    out['br2'] = pouredEq.br2;
  }
  if (pouredEq.ag > 0.001 && !out['agno3']) {
    out['agno3'] = pouredEq.ag;
  }
  return out;
}

/**
 * Xử lý sau khi thêm chất rắn (muỗng / kẹp) vào bình.
 * - Nếu `nextReaction !== 'none'`: giữ nguyên hiệu ứng phản ứng ống nghiệm (`reactionProgress = 0`),
 *   cập nhật `vesselContents` có chứa chất rắn mới và đánh dấu `vesselReactionStatus = 'reacted'`.
 * - Nếu `nextReaction === 'none'`: chạy ngay `runVesselCascade` (tối đa 4 bước) để giải các phản ứng
 *   nối tiếp (CuO+HCl, FeS+HCl, Zn+Fe3+, ZnO+NaOH, ...) hoặc phát hiện Guardrail / thiếu điều kiện.
 */
export function applyAddedSolidToVesselPatch(
  prevState: VesselState,
  mergedLegacyState: VesselState,
  dropSolidType: TubeSolidId,
  dropMassG: number,
  nextReaction: TubeReactionId,
  nowMs = Date.now(),
): Partial<VesselState> {
  const baseContents = syncVesselContentsFromLegacyState(prevState);
  const updatedContents = mergeNewReagentsIntoContents(baseContents, {
    solidsG: { [dropSolidType]: dropMassG },
  });

  if (nextReaction !== 'none') {
    return {
      vesselContents: updatedContents,
      vesselReactionStatus: 'reacted',
      vesselConditionHint: undefined,
      vesselNoReactionReason: undefined,
    };
  }

  const triggerLabel = `Thêm ${solidLabelVi(dropSolidType)}`;
  const cascade = runVesselCascade(updatedContents, {
    heated: Boolean(mergedLegacyState.vesselHeating),
    triggerLabel,
  });
  const legacyPatch = cascadeResultToLegacyPatch(cascade);

  return {
    ...legacyPatch,
    vesselCascadeGasUntilMs: cascade.gasFx !== 'none' ? nowMs + 4500 : undefined,
    ...(cascade.feoh2CreatedNow ||
    (cascade.precipitate === 'feoh2' && prevState.vesselPrecipitate !== 'feoh2')
      ? { feoh2CreatedAtMs: nowMs }
      : {}),
  };
}

/**
 * Xử lý sau khi rót / nhỏ thêm dung dịch vào bình.
 */
export function applyAddedLiquidToVesselPatch(
  prevState: VesselState,
  mergedLegacyState: VesselState,
  addedInfo: {
    srcSub: TubeLiquidId;
    pourAmountMl: number;
    pouredEq: {
      acid: number;
      base: number;
      cu: number;
      br2: number;
      ag: number;
      hno3: number;
    };
    pouredDissolved?: Record<string, number>;
    h2so4Concentrated?: boolean;
    nextReaction: TubeReactionId;
    nextLiquidReaction: LiquidReactionId;
  },
  nowMs = Date.now(),
): Partial<VesselState> {
  const triggerLabel = `Thêm ${liquidLabelVi(addedInfo.srcSub)}`;
  const baseContents = syncVesselContentsFromLegacyState(prevState);
  const addedAq = buildAddedAqueousMap({
    srcSub: addedInfo.srcSub,
    pourAmountMl: addedInfo.pourAmountMl,
    pouredEq: addedInfo.pouredEq,
    pouredDissolved: addedInfo.pouredDissolved,
  });

  // 1) Phản ứng lỏng-lỏng tức thì đã được publishLiquidReactionProducts xử lý
  if (addedInfo.nextLiquidReaction !== 'none') {
    const step1 = stepFromLiquidReaction(addedInfo.nextLiquidReaction, triggerLabel);
    const postPrimary = syncVesselContentsFromLegacyState({
      ...mergedLegacyState,
      vesselContents: undefined,
    });
    if (baseContents.gasesMmol && Object.keys(baseContents.gasesMmol).length > 0) {
      postPrimary.gasesMmol = { ...baseContents.gasesMmol };
    }
    const followUp = runVesselCascade(postPrimary, {
      heated: Boolean(mergedLegacyState.vesselHeating),
      triggerLabel,
    });
    const combinedSteps: CascadeStepRecord[] = [
      step1,
      ...followUp.steps.slice(0, 3).map((s, idx) => ({
        ...s,
        stepNumber: idx + 2,
      })),
    ];
    const followPatch = cascadeResultToLegacyPatch({
      ...followUp,
      steps: combinedSteps,
      status: 'reacted',
    });
    const feoh2Made =
      followUp.feoh2CreatedNow ||
      followPatch.vesselPrecipitate === 'feoh2' ||
      mergedLegacyState.vesselPrecipitate === 'feoh2';
    return {
      ...followPatch,
      liquidReaction: addedInfo.nextLiquidReaction,
      vesselReactionStatus: 'reacted',
      vesselConditionHint: undefined,
      vesselNoReactionReason: undefined,
      vesselCascadeHistory: combinedSteps,
      vesselCascadeGasUntilMs: followUp.gasFx !== 'none' ? nowMs + 4500 : undefined,
      ...(feoh2Made && !prevState.feoh2CreatedAtMs ? { feoh2CreatedAtMs: nowMs } : {}),
    };
  }

  const mergedContents = mergeNewReagentsIntoContents(baseContents, {
    aqueousMmol: addedAq,
    waterMl: addedInfo.pourAmountMl,
    h2so4Concentrated: addedInfo.h2so4Concentrated,
  });

  // 2) Phản ứng ống nghiệm có hiệu ứng thời gian đang chuẩn bị chạy
  if (addedInfo.nextReaction !== 'none') {
    return {
      vesselContents: mergedContents,
      vesselReactionStatus: 'reacted',
      vesselConditionHint: undefined,
      vesselNoReactionReason: undefined,
    };
  }

  // 3) Không khớp tube/liquid reaction cũ -> chạy Cascade (Axit+Oxit, Axit+FeS, HNO3, Guardrails...)
  const cascade = runVesselCascade(mergedContents, {
    heated: Boolean(mergedLegacyState.vesselHeating),
    triggerLabel,
  });
  const legacyPatch = cascadeResultToLegacyPatch(cascade);
  return {
    ...legacyPatch,
    vesselCascadeGasUntilMs: cascade.gasFx !== 'none' ? nowMs + 4500 : undefined,
    ...(cascade.feoh2CreatedNow ||
    (cascade.precipitate === 'feoh2' && prevState.vesselPrecipitate !== 'feoh2')
      ? { feoh2CreatedAtMs: nowMs }
      : {}),
  };
}

/**
 * Hoàn tất phản ứng ống nghiệm (`reactionProgress === 1` hoặc `fe-agno3` xong):
 * ghi lại Bước 1 + chạy tiếp Cascade (tối đa 3 bước phụ) để bắt mọi phản ứng nối tiếp
 * (ví dụ: P2O5 + H2O, Zn + CuSO4 dư, Fe3+ bị Zn khử tiếp về Fe...).
 */
export function finalizeCascadeAfterTubeReaction(
  publishedState: VesselState,
  rx: Exclude<TubeReactionId, 'none'>,
  prevGasesMmol?: Record<string, number>,
  nowMs = Date.now(),
): Partial<VesselState> {
  const step1 = stepFromTubeReaction(rx, publishedState, 'Phản ứng chính');
  const postPrimary = syncVesselContentsFromLegacyState({
    ...publishedState,
    vesselContents: undefined,
  });
  if (prevGasesMmol && Object.keys(prevGasesMmol).length > 0) {
    postPrimary.gasesMmol = { ...prevGasesMmol };
  }
  const followUp = runVesselCascade(postPrimary, {
    heated: Boolean(publishedState.vesselHeating),
    triggerLabel: 'Phản ứng nối tiếp',
  });
  const combinedSteps: CascadeStepRecord[] = [
    step1,
    ...followUp.steps.slice(0, 3).map((s, idx) => ({
      ...s,
      stepNumber: idx + 2,
    })),
  ];
  const patch = cascadeResultToLegacyPatch({
    ...followUp,
    steps: combinedSteps,
    status: 'reacted',
  });
  const feoh2Made =
    rx === 'naoh-feno32' ||
    followUp.feoh2CreatedNow ||
    patch.vesselPrecipitate === 'feoh2';

  return {
    ...patch,
    // Bảo toàn kết quả publishTubeReactionProducts cho các sản phẩm chính nếu follow-up không thay đổi
    ...(followUp.steps.length === 0
      ? {
          vesselDissolvedMmol: publishedState.vesselDissolvedMmol ?? patch.vesselDissolvedMmol,
          vesselPrecipitate: publishedState.vesselPrecipitate ?? patch.vesselPrecipitate,
          vesselPrecipitateMassG:
            publishedState.vesselPrecipitateMassG ?? patch.vesselPrecipitateMassG,
          vesselSolidType: publishedState.vesselSolidType ?? patch.vesselSolidType,
          vesselSolidMassG: publishedState.vesselSolidMassG ?? patch.vesselSolidMassG,
          vesselSecondSolidType:
            publishedState.vesselSecondSolidType ?? patch.vesselSecondSolidType,
          vesselSecondSolidMassG:
            publishedState.vesselSecondSolidMassG ?? patch.vesselSecondSolidMassG,
        }
      : {}),
    vesselReactionStatus: 'reacted',
    vesselConditionHint: undefined,
    vesselNoReactionReason: undefined,
    vesselCascadeHistory: combinedSteps,
    vesselCascadeGasUntilMs: followUp.gasFx !== 'none' ? nowMs + 4500 : undefined,
    ...(feoh2Made && !publishedState.feoh2CreatedAtMs ? { feoh2CreatedAtMs: nowMs } : {}),
  };
}

/**
 * Chuyển hóa Fe(OH)2 -> Fe(OH)3 khi để ngoài không khí 3–5 giây (Part C §D.1).
 */
export function applyFeoh2AirOxidationPatch(
  st: VesselState,
): { patch: Partial<VesselState>; oxidized: boolean; step?: CascadeStepRecord } {
  const contents = syncVesselContentsFromLegacyState(st);
  if ((contents.solidsG['feoh2'] ?? 0) <= 0.005) {
    return {
      patch: { feoh2CreatedAtMs: undefined },
      oxidized: false,
    };
  }
  const res = runVesselCascade(contents, {
    airOxidation: true,
    triggerLabel: 'Oxi hóa ngoài không khí',
  });
  if (res.steps.length === 0) {
    return { patch: { feoh2CreatedAtMs: undefined }, oxidized: false };
  }
  const prevHistory = st.vesselCascadeHistory ?? [];
  const nextHistory: CascadeStepRecord[] = [
    ...prevHistory,
    ...res.steps.map((s, i) => ({
      ...s,
      stepNumber: prevHistory.length + i + 1,
    })),
  ].slice(-4);
  const legacyPatch = cascadeResultToLegacyPatch({
    ...res,
    steps: nextHistory,
  });
  return {
    oxidized: true,
    step: res.steps[0],
    patch: {
      ...legacyPatch,
      vesselCascadeHistory: nextHistory,
      vesselReactionStatus: 'reacted',
      feoh2CreatedAtMs: undefined,
    },
  };
}

/**
 * Kiểm tra & kích hoạt các phản ứng đun nóng thuộc Part C (nhiệt phân Fe(OH)3, Zn(OH)2,
 * Ag2O, Fe(OH)2, khử oxit bằng H2...) khi bình nằm trên đèn cồn đang cháy.
 */
export function applyThermalCascadePatch(
  st: VesselState,
  nowMs = Date.now(),
): { patch: Partial<VesselState>; reacted: boolean; step?: CascadeStepRecord } {
  const contents = syncVesselContentsFromLegacyState(st);
  const res = runVesselCascade(contents, {
    heated: true,
    triggerLabel: 'Đun nóng',
  });
  if (res.steps.length === 0) {
    return { patch: {}, reacted: false };
  }
  const prevHistory = st.vesselCascadeHistory ?? [];
  const nextHistory: CascadeStepRecord[] = [
    ...prevHistory,
    ...res.steps.map((s, i) => ({
      ...s,
      stepNumber: prevHistory.length + i + 1,
    })),
  ].slice(-4);
  const legacyPatch = cascadeResultToLegacyPatch({
    ...res,
    steps: nextHistory,
  });
  return {
    reacted: true,
    step: res.steps[0],
    patch: {
      ...legacyPatch,
      vesselHeating: false,
      vesselCascadeHistory: nextHistory,
      vesselReactionStatus: 'reacted',
      vesselCascadeGasUntilMs: res.gasFx !== 'none' ? nowMs + 4500 : undefined,
    },
  };
}
