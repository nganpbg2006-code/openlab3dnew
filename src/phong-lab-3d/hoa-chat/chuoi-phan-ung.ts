/**
 * chuoi-phan-ung.ts — Engine Phản Ứng Nối Tiếp (Chained / Secondary Reactions)
 * cho OpenLab 3D (Part B & Part C).
 *
 * Module thuần logic (không import Three.js / React) để chạy kiểm thử trực tiếp
 * bằng Node (`npx tsx`).
 *
 * Thứ tự ưu tiên vòng lặp chuỗi (tối đa 4 bước / thao tác):
 *   1. Trung hòa (Axit – Bazơ) & Thủy hóa oxit/bazơ rắn
 *   2. Tạo kết tủa / Bay hơi (Trao đổi ion, muối sunfua, cacbonat, halogenua)
 *   3. Oxi hóa khử (Kim loại – Muối, H⁺ + NO₃⁻, H₂SO₄ đặc, Br₂, H₂S, Fe²⁺/Fe³⁺)
 *   4. Nhiệt phân / Đốt cháy (khi đun nóng bằng đèn cồn)
 */

import type {
  CascadeStepRecord,
  VesselContentsState,
} from '../../nghiep-vu/kieu-du-lieu';
import { resolveFeAgNO3Stoichiometry } from '../fe-agno3-3d';
import {
  NO_REACTION_MESSAGE,
  resolveLiquidNoReactionInfo,
  resolveTubeReaction,
  type TubeLiquidId,
  type TubeSolidId,
} from './bo-mo-phong-phan-ung';
import {
  DISSOLVED_PRODUCT_INFO,
  solidSpecFor,
  type DissolvedProductId,
  type PrecipitateId,
} from './san-pham-tai-su-dung';

export type CascadeGasFx =
  | 'none'
  | 'h2'
  | 'co2'
  | 'so2'
  | 'h2s'
  | 'no-to-no2'
  | 'no2'
  | 'h2-pop';

export interface CascadeEnvironment {
  heated?: boolean;
  /** True khi có oxy không khí tác dụng trực tiếp (VD: đốt hoặc Fe(OH)2 để ngoài không khí 3–5s) */
  airOxidation?: boolean;
  /** Nhãn thao tác gây kích hoạt (VD: 'Thêm NaOH', 'Thêm HCl', 'Đun nóng', 'Không khí') */
  triggerLabel?: string;
}

export interface CascadeRunResult {
  contents: VesselContentsState;
  steps: CascadeStepRecord[];
  status: 'reacted' | 'no-reaction' | 'needs-condition';
  conditionHint?: string;
  noReactionReason?: string;
  solutionColorHex: number;
  gasFx: CascadeGasFx;
  tempDeltaC: number;
  precipitate: 'none' | PrecipitateId | 'ag2o';
  precipitateMassG: number;
  primarySolid: TubeSolidId;
  primarySolidMassG: number;
  secondarySolid: TubeSolidId;
  secondarySolidMassG: number;
  feoh2CreatedNow: boolean;
}

/* ------------------------------------------------------------------ */
/* Bảng khối lượng mol & phân loại chất                               */
/* ------------------------------------------------------------------ */

const MOLAR_MASS_G: Record<string, number> = {
  zn: 65,
  fe: 56,
  cu: 64,
  ag: 108,
  s: 32,
  's-precip': 32,
  p: 31,
  caco3: 100,
  'caco3-ppt': 100,
  naoh: 40,
  nacl: 58.5,
  fecl3: 162.5,
  cuo: 80,
  fe3o4: 232,
  fe2o3: 160,
  zno: 81,
  cao: 56,
  ag2o: 232,
  p2o5: 142,
  cuoh2: 98,
  feoh2: 90,
  feoh3: 107,
  znoh2: 99,
  fes: 88,
  zns: 97,
  cus: 96,
  ag2s: 248,
  agcl: 143.5,
  agbr: 188,
  ag2so4: 312,
  caso4: 136,
  caso3: 120,
};

const PRECIPITATE_IDS: Set<string> = new Set([
  'agcl',
  'agbr',
  'ag2so4',
  'cuoh2',
  'ag2o',
  'caso4',
  'feoh3',
  'feoh2',
  'znoh2',
  'ag2s',
  'caso3',
  'caco3-ppt',
  's-precip',
  'cus',
  'fes',
  'zns',
]);

const PRECIPITATE_PRIORITY: string[] = [
  'feoh3',
  'feoh2',
  'cuoh2',
  'ag2o',
  'agcl',
  'agbr',
  'ag2s',
  'cus',
  'fes',
  'zns',
  's-precip',
  'znoh2',
  'caco3-ppt',
  'caso3',
  'caso4',
  'ag2so4',
];

const NON_MONO_ACIDS = ['hcl', 'hno3', 'hbr', 'h3po4'];

export function createEmptyVesselContents(): VesselContentsState {
  return {
    aqueousMmol: {},
    solidsG: {},
    gasesMmol: {},
    waterMl: 0,
    h2so4Concentrated: false,
  };
}

export function cloneVesselContents(c: VesselContentsState): VesselContentsState {
  return {
    aqueousMmol: { ...c.aqueousMmol },
    solidsG: { ...c.solidsG },
    gasesMmol: { ...c.gasesMmol },
    waterMl: c.waterMl,
    h2so4Concentrated: !!c.h2so4Concentrated,
  };
}

function cleanZeroes(c: VesselContentsState): VesselContentsState {
  for (const k of Object.keys(c.aqueousMmol)) {
    const v = Number((c.aqueousMmol[k] ?? 0).toFixed(4));
    if (v <= 0.001) delete c.aqueousMmol[k];
    else c.aqueousMmol[k] = v;
  }
  for (const k of Object.keys(c.solidsG)) {
    const v = Number((c.solidsG[k] ?? 0).toFixed(4));
    if (v <= 0.001) delete c.solidsG[k];
    else c.solidsG[k] = v;
  }
  for (const k of Object.keys(c.gasesMmol)) {
    const v = Number((c.gasesMmol[k] ?? 0).toFixed(4));
    if (v <= 0.001) delete c.gasesMmol[k];
    else c.gasesMmol[k] = v;
  }
  c.waterMl = Number(Math.max(0, c.waterMl).toFixed(2));
  return c;
}

function addAq(c: VesselContentsState, id: string, mmol: number): void {
  if (mmol <= 0) return;
  c.aqueousMmol[id] = (c.aqueousMmol[id] ?? 0) + mmol;
}

function subAq(c: VesselContentsState, id: string, mmol: number): void {
  if (mmol <= 0) return;
  const rem = Math.max(0, (c.aqueousMmol[id] ?? 0) - mmol);
  if (rem <= 0.001) delete c.aqueousMmol[id];
  else c.aqueousMmol[id] = rem;
}

function addSolidG(c: VesselContentsState, id: string, grams: number): void {
  if (grams <= 0) return;
  c.solidsG[id] = (c.solidsG[id] ?? 0) + grams;
}

function addSolidMmol(c: VesselContentsState, id: string, mmol: number): void {
  const m = MOLAR_MASS_G[id] ?? 100;
  addSolidG(c, id, (mmol * m) / 1000);
}

function solidMmol(c: VesselContentsState, id: string): number {
  const g = c.solidsG[id] ?? 0;
  const m = MOLAR_MASS_G[id] ?? 100;
  return g > 0.001 ? (g / m) * 1000 : 0;
}

function subSolidMmol(c: VesselContentsState, id: string, mmol: number): void {
  const m = MOLAR_MASS_G[id] ?? 100;
  const grams = (mmol * m) / 1000;
  const rem = Math.max(0, (c.solidsG[id] ?? 0) - grams);
  if (rem <= 0.001) delete c.solidsG[id];
  else c.solidsG[id] = rem;
}

function addGas(c: VesselContentsState, id: string, mmol: number): void {
  if (mmol <= 0) return;
  c.gasesMmol[id] = (c.gasesMmol[id] ?? 0) + mmol;
}

function subGas(c: VesselContentsState, id: string, mmol: number): void {
  if (mmol <= 0) return;
  const rem = Math.max(0, (c.gasesMmol[id] ?? 0) - mmol);
  if (rem <= 0.001) delete c.gasesMmol[id];
  else c.gasesMmol[id] = rem;
}

export interface LegacyVesselStateSubset {
  liquidSubstance?: TubeLiquidId;
  liquidLevelMl?: number;
  baseLiquidLevelMl?: number;
  phAcidMmol?: number;
  phBaseMmol?: number;
  phCuMmol?: number;
  phBr2Mmol?: number;
  phAgMmol?: number;
  phHno3Mmol?: number;
  vesselDissolvedMmol?: Record<string, number>;
  vesselSolidType?: TubeSolidId;
  vesselSolidMassG?: number;
  vesselSecondSolidType?: TubeSolidId;
  vesselSecondSolidMassG?: number;
  vesselPrecipitate?: string;
  vesselPrecipitateMassG?: number;
  h2so4Concentrated?: boolean;
  vesselContents?: VesselContentsState;
}

/**
 * Đồng bộ trạng thái cũ (ph*Mmol + vesselDissolvedMmol + vesselSolid*) thành
 * cấu trúc động `VesselContentsState`. Nếu đã có `st.vesselContents` hợp lệ thì
 * sao chép và đồng bộ cờ H₂SO₄ đặc.
 */
export function syncVesselContentsFromLegacyState(
  st: LegacyVesselStateSubset,
): VesselContentsState {
  if (st.vesselContents) {
    const cloned = cloneVesselContents(st.vesselContents);
    cloned.h2so4Concentrated = Boolean(st.h2so4Concentrated ?? cloned.h2so4Concentrated);
    return cleanZeroes(cloned);
  }
  const c = createEmptyVesselContents();
  const vol = Math.max(0, st.baseLiquidLevelMl ?? st.liquidLevelMl ?? 0);
  c.waterMl = vol;
  c.h2so4Concentrated = !!st.h2so4Concentrated;

  const dissolved = st.vesselDissolvedMmol ?? {};
  for (const [id, mmol] of Object.entries(dissolved)) {
    if ((mmol ?? 0) > 0.001) {
      addAq(c, id, mmol);
    }
  }

  const sub = st.liquidSubstance;
  const hno3Mmol = st.phHno3Mmol ?? (sub === 'hno3' ? st.phAcidMmol ?? 0 : 0);
  if (hno3Mmol > 0.001 && !c.aqueousMmol['hno3']) {
    addAq(c, 'hno3', hno3Mmol);
  }
  const nonHno3Acid = Math.max(0, (st.phAcidMmol ?? 0) - hno3Mmol);
  if (nonHno3Acid > 0.001) {
    if (sub === 'h2so4' && !c.aqueousMmol['h2so4']) {
      addAq(c, 'h2so4', nonHno3Acid / 2);
    } else if (sub === 'hbr' && !c.aqueousMmol['hbr']) {
      addAq(c, 'hbr', nonHno3Acid);
    } else if (sub === 'h3po4' && !c.aqueousMmol['h3po4']) {
      addAq(c, 'h3po4', nonHno3Acid);
    } else if (!c.aqueousMmol['hcl'] && !c.aqueousMmol['h2so4'] && !c.aqueousMmol['hbr']) {
      addAq(c, 'hcl', nonHno3Acid);
    }
  }
  if ((st.phBaseMmol ?? 0) > 0.001 && !c.aqueousMmol['naoh'] && !c.aqueousMmol['ca-oh-2']) {
    addAq(c, 'naoh', st.phBaseMmol ?? 0);
  }
  if ((st.phCuMmol ?? 0) > 0.001 && !c.aqueousMmol['cuso4'] && !c.aqueousMmol['cu-no3-2'] && !c.aqueousMmol['cucl2'] && !c.aqueousMmol['cubr2']) {
    addAq(c, 'cuso4', st.phCuMmol ?? 0);
  }
  if ((st.phBr2Mmol ?? 0) > 0.001 && !c.aqueousMmol['br2']) {
    addAq(c, 'br2', st.phBr2Mmol ?? 0);
  }
  if ((st.phAgMmol ?? 0) > 0.001 && !c.aqueousMmol['agno3']) {
    addAq(c, 'agno3', st.phAgMmol ?? 0);
  }

  // Fallback nếu bình chỉ có liquidSubstance + thể tích (bình mới đặt từ catalog)
  if (vol > 0.3 && sub && sub !== 'water') {
    const hasAnyAq = Object.keys(c.aqueousMmol).length > 0;
    if (!hasAnyAq) {
      const defMolarity: Record<string, number> = {
        hcl: 1.0,
        h2so4: 1.0,
        hno3: 1.0,
        hbr: 1.0,
        h3po4: 1.0,
        cuso4: 0.69,
        br2: 0.21,
        agno3: 0.1,
        naoh: 0.1,
        'cu-no3-2': 0.1,
        'fe-no3-2': 0.1,
        'fe-no3-3': 0.1,
        'zn-no3-2': 0.1,
      };
      addAq(c, sub, vol * (defMolarity[sub] ?? 0.1));
    }
  }

  if (st.vesselSolidType && st.vesselSolidType !== 'none') {
    addSolidG(c, st.vesselSolidType, Math.max(0.1, st.vesselSolidMassG ?? 0));
  }
  if (st.vesselSecondSolidType && st.vesselSecondSolidType !== 'none') {
    addSolidG(c, st.vesselSecondSolidType, Math.max(0.1, st.vesselSecondSolidMassG ?? 0));
  }
  if (st.vesselPrecipitate && st.vesselPrecipitate !== 'none') {
    addSolidG(c, st.vesselPrecipitate, Math.max(0.1, st.vesselPrecipitateMassG ?? 0));
  }

  return cleanZeroes(c);
}

export function mergeNewReagentsIntoContents(
  base: VesselContentsState,
  added: {
    aqueousMmol?: Record<string, number>;
    solidsG?: Record<string, number>;
    gasesMmol?: Record<string, number>;
    waterMl?: number;
    h2so4Concentrated?: boolean;
  },
): VesselContentsState {
  const c = cloneVesselContents(base);
  if (added.aqueousMmol) {
    for (const [id, mmol] of Object.entries(added.aqueousMmol)) {
      addAq(c, id, mmol);
    }
  }
  if (added.solidsG) {
    for (const [id, g] of Object.entries(added.solidsG)) {
      addSolidG(c, id, g);
    }
  }
  if (added.gasesMmol) {
    for (const [id, mmol] of Object.entries(added.gasesMmol)) {
      addGas(c, id, mmol);
    }
  }
  if (added.waterMl) c.waterMl += added.waterMl;
  if (added.h2so4Concentrated !== undefined) c.h2so4Concentrated = added.h2so4Concentrated;
  return cleanZeroes(c);
}

/* ------------------------------------------------------------------ */
/* Tiện ích ion & nhận diện hợp chất trong vesselContents              */
/* ------------------------------------------------------------------ */

const STRONG_MONOBASIC_ACIDS = ['hcl', 'hno3', 'hbr', 'h3po4'];

function totalAcidHEqMmol(c: VesselContentsState): number {
  let h = 0;
  for (const a of STRONG_MONOBASIC_ACIDS) h += c.aqueousMmol[a] ?? 0;
  h += (c.aqueousMmol['h2so4'] ?? 0) * 2;
  return h;
}

function pickMainAcid(c: VesselContentsState): {
  id: 'hcl' | 'h2so4' | 'hno3' | 'hbr' | 'h3po4';
  formula: string;
  mmol: number;
  hEq: number;
} | null {
  const order: Array<{ id: 'hno3' | 'hcl' | 'h2so4' | 'hbr' | 'h3po4'; formula: string; h: number }> = [
    { id: 'hno3', formula: 'HNO₃', h: 1 },
    { id: 'hcl', formula: 'HCl', h: 1 },
    { id: 'h2so4', formula: 'H₂SO₄', h: 2 },
    { id: 'hbr', formula: 'HBr', h: 1 },
    { id: 'h3po4', formula: 'H₃PO₄', h: 1 },
  ];
  for (const o of order) {
    const mmol = c.aqueousMmol[o.id] ?? 0;
    if (mmol > 0.005) {
      return { id: o.id, formula: o.formula, mmol, hEq: mmol * o.h };
    }
  }
  return null;
}

function anionForAcid(acidId: string): 'cl' | 'so4' | 'no3' | 'br' | 'po4' {
  if (acidId === 'h2so4') return 'so4';
  if (acidId === 'hno3') return 'no3';
  if (acidId === 'hbr') return 'br';
  if (acidId === 'h3po4') return 'po4';
  return 'cl';
}

function saltIdForMetalAndAnion(
  metal: 'zn' | 'fe2' | 'fe3' | 'cu' | 'ca' | 'na' | 'ag',
  anion: 'cl' | 'so4' | 'no3' | 'br' | 'po4',
): string {
  if (metal === 'zn') {
    return anion === 'so4' ? 'znso4' : anion === 'no3' ? 'zn-no3-2' : anion === 'br' ? 'znbr2' : 'zncl2';
  }
  if (metal === 'fe2') {
    return anion === 'so4' ? 'feso4' : anion === 'no3' ? 'fe-no3-2' : anion === 'br' ? 'febr2' : 'fecl2';
  }
  if (metal === 'fe3') {
    return anion === 'so4' ? 'fe2-so4-3' : anion === 'no3' ? 'fe-no3-3' : anion === 'br' ? 'febr3' : 'fecl3';
  }
  if (metal === 'cu') {
    return anion === 'so4' ? 'cuso4' : anion === 'no3' ? 'cu-no3-2' : anion === 'br' ? 'cubr2' : 'cucl2';
  }
  if (metal === 'ca') {
    return anion === 'so4' ? 'caso4' : anion === 'no3' ? 'nano3' : 'cacl2';
  }
  if (metal === 'ag') {
    return anion === 'cl' ? 'agcl' : anion === 'br' ? 'agbr' : anion === 'so4' ? 'ag2so4' : 'agno3';
  }
  // na
  return anion === 'so4' ? 'na2so4' : anion === 'no3' ? 'nano3' : anion === 'br' ? 'nabr' : 'nacl';
}

function saltFormula(id: string): string {
  return DISSOLVED_PRODUCT_INFO[id as DissolvedProductId]?.formula ?? id;
}

const NITRATE_SOURCES = ['hno3', 'agno3', 'cu-no3-2', 'fe-no3-2', 'fe-no3-3', 'zn-no3-2', 'nano3'];
const CHLORIDE_SALTS = ['hcl', 'fecl2', 'fecl3', 'zncl2', 'cucl2', 'cacl2', 'nacl'];
const BROMIDE_SALTS = ['hbr', 'febr2', 'febr3', 'znbr2', 'cubr2', 'nabr'];
const FE2_SALTS = ['fe-no3-2', 'fecl2', 'feso4', 'febr2'];
const FE3_SALTS = ['fe-no3-3', 'fecl3', 'febr3', 'fe2-so4-3'];
const CU2_SALTS = ['cuso4', 'cu-no3-2', 'cucl2', 'cubr2'];
const ZN2_SALTS = ['zncl2', 'znso4', 'znbr2', 'zn-no3-2'];

function totalNitrateIonMmol(c: VesselContentsState): number {
  let n = c.aqueousMmol['hno3'] ?? 0;
  n += c.aqueousMmol['agno3'] ?? 0;
  n += c.aqueousMmol['nano3'] ?? 0;
  n += (c.aqueousMmol['cu-no3-2'] ?? 0) * 2;
  n += (c.aqueousMmol['fe-no3-2'] ?? 0) * 2;
  n += (c.aqueousMmol['zn-no3-2'] ?? 0) * 2;
  n += (c.aqueousMmol['fe-no3-3'] ?? 0) * 3;
  return n;
}

function consumeNitrateIon(c: VesselContentsState, needMmol: number): void {
  let left = needMmol;
  const order: Array<{ id: string; mult: number }> = [
    { id: 'hno3', mult: 1 },
    { id: 'nano3', mult: 1 },
    { id: 'agno3', mult: 1 },
    { id: 'cu-no3-2', mult: 2 },
    { id: 'fe-no3-2', mult: 2 },
    { id: 'zn-no3-2', mult: 2 },
    { id: 'fe-no3-3', mult: 3 },
  ];
  for (const o of order) {
    if (left <= 0.001) break;
    const avail = (c.aqueousMmol[o.id] ?? 0) * o.mult;
    if (avail > 0) {
      const take = Math.min(avail, left);
      subAq(c, o.id, take / o.mult);
      left -= take;
    }
  }
}

function consumeAcidHEq(c: VesselContentsState, needHEq: number): void {
  let left = needHEq;
  for (const id of ['hcl', 'hno3', 'hbr', 'h3po4']) {
    if (left <= 0.001) break;
    const avail = c.aqueousMmol[id] ?? 0;
    if (avail > 0) {
      const take = Math.min(avail, left);
      subAq(c, id, take);
      left -= take;
    }
  }
  if (left > 0.001 && (c.aqueousMmol['h2so4'] ?? 0) > 0) {
    const availH = (c.aqueousMmol['h2so4'] ?? 0) * 2;
    const take = Math.min(availH, left);
    subAq(c, 'h2so4', take / 2);
  }
}

function pickFirstPresent(c: VesselContentsState, ids: string[]): { id: string; mmol: number } | null {
  for (const id of ids) {
    const mmol = c.aqueousMmol[id] ?? 0;
    if (mmol > 0.005) return { id, mmol };
  }
  return null;
}

interface SingleStepOutcome {
  step: Omit<CascadeStepRecord, 'stepNumber'>;
  feoh2CreatedNow?: boolean;
}

/* ------------------------------------------------------------------ */
/* Bộ kiểm tra từng bước ưu tiên: Neutralization -> Ppt -> Redox -> Heat*/
/* ------------------------------------------------------------------ */

function runPriorityNeutralization(
  c: VesselContentsState,
  env: CascadeEnvironment,
): SingleStepOutcome | null {
  const trigger = env.triggerLabel ?? 'Thêm chất';
  const hasWater = c.waterMl > 0.3;

  // 1a. NaOH bột gặp bất kỳ dung dịch chứa nước nào -> tự hòa tan thành NaOH_aq, tỏa nhiệt
  if (hasWater && (c.solidsG['naoh'] ?? 0) > 0.005) {
    const nNaoh = solidMmol(c, 'naoh');
    subSolidMmol(c, 'naoh', nNaoh);
    addAq(c, 'naoh', nNaoh);
    return {
      step: {
        reactionId: 'naoh-water',
        triggerLabel: trigger,
        equation: 'NaOH (rắn) → Na⁺ + OH⁻ (tỏa nhiệt)',
        observation: 'Bột NaOH tan rất nhanh trong nước, tỏa nhiệt mạnh tạo dung dịch kiềm không màu.',
        productsSummary: 'Dung dịch NaOH',
        thermal: 'tỏa nhiệt',
        gas: 'none',
        tempDeltaC: 12,
      },
    };
  }

  // 1b. P2O5 + nước -> 2H3PO4 (Part C §B.1)
  if (hasWater && (c.solidsG['p2o5'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'p2o5');
    subSolidMmol(c, 'p2o5', n);
    addAq(c, 'h3po4', 2 * n);
    return {
      step: {
        reactionId: 'p2o5-water',
        triggerLabel: trigger,
        equation: 'P₂O₅ + 3H₂O → 2H₃PO₄',
        observation: 'Khói/bột trắng P₂O₅ tan nhanh trong nước, tỏa nhiệt mạnh tạo môi trường axit H₃PO₄.',
        productsSummary: 'Dung dịch H₃PO₄',
        thermal: 'tỏa nhiệt',
        gas: 'none',
        tempDeltaC: 10,
      },
    };
  }

  // 1c. Acid + Base trung hòa (NaOH / Ca(OH)2 + HCl/H2SO4/HNO3/HBr/H3PO4)
  const acid = pickMainAcid(c);
  const baseId =
    (c.aqueousMmol['naoh'] ?? 0) > 0.005
      ? 'naoh'
      : (c.aqueousMmol['ca-oh-2'] ?? 0) > 0.005
        ? 'ca-oh-2'
        : null;
  if (acid && baseId) {
    const ohEqPerMol = baseId === 'ca-oh-2' ? 2 : 1;
    const baseMmol = c.aqueousMmol[baseId] ?? 0;
    const ohEq = baseMmol * ohEqPerMol;
    const hUsed = Math.min(acid.hEq, ohEq);
    const acidConsumed = acid.id === 'h2so4' ? hUsed / 2 : hUsed;
    const baseConsumed = hUsed / ohEqPerMol;
    if (acid.id === 'h2so4') subAq(c, 'h2so4', acidConsumed);
    else subAq(c, acid.id, acidConsumed);
    subAq(c, baseId, baseConsumed);
    const anion = anionForAcid(acid.id);
    if (baseId === 'ca-oh-2' && anion === 'so4') {
      addSolidMmol(c, 'caso4', acidConsumed);
    } else {
      const salt = saltIdForMetalAndAnion(baseId === 'ca-oh-2' ? 'ca' : 'na', anion);
      const saltMmol = baseId === 'naoh' && anion === 'so4' ? acidConsumed : hUsed / (baseId === 'ca-oh-2' ? 2 : 1);
      addAq(c, salt, saltMmol);
    }
    const baseFormula = baseId === 'ca-oh-2' ? 'Ca(OH)₂' : 'NaOH';
    return {
      step: {
        reactionId: `neutralize-${baseId}-${acid.id}`,
        triggerLabel: trigger,
        equation:
          baseId === 'naoh' && acid.id === 'h2so4'
            ? '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O'
            : `${baseFormula} + ${acid.formula} → Muối + H₂O`,
        observation: 'Phản ứng trung hòa axit – bazơ tỏa nhiệt mạnh, dung dịch trong suốt.',
        productsSummary:
          baseId === 'ca-oh-2' && anion === 'so4'
            ? 'Vẩn trắng CaSO₄↓ + H₂O'
            : `Muối trung hòa (${saltFormula(saltIdForMetalAndAnion(baseId === 'ca-oh-2' ? 'ca' : 'na', anion))})`,
        thermal: 'tỏa nhiệt',
        gas: 'none',
        tempDeltaC: 8,
      },
    };
  }

  // 1d. Na2[Zn(OH)4] + Acid vừa đủ -> Zn(OH)2↓ trắng (Part C §E.2)
  if (acid && (c.aqueousMmol['na2-zn-oh4'] ?? 0) > 0.005) {
    const nComplex = c.aqueousMmol['na2-zn-oh4'] ?? 0;
    const hNeed = 2 * nComplex;
    const hTaken = Math.min(acid.hEq, hNeed);
    const reactedComplex = hTaken / 2;
    consumeAcidHEq(c, hTaken);
    subAq(c, 'na2-zn-oh4', reactedComplex);
    addSolidMmol(c, 'znoh2', reactedComplex);
    const naSalt = saltIdForMetalAndAnion('na', anionForAcid(acid.id));
    addAq(c, naSalt, 2 * reactedComplex);
    return {
      step: {
        reactionId: 'zn-complex-acid-ppt',
        triggerLabel: trigger,
        equation: `Na₂[Zn(OH)₄] + 2${acid.formula} → Zn(OH)₂↓ + muối Na⁺ + 2H₂O`,
        observation: 'Xuất hiện kết tủa keo trắng Zn(OH)₂↓ (nếu axit dư sẽ tiếp tục hòa tan kết tủa thành Zn²⁺).',
        productsSummary: 'Kết tủa trắng Zn(OH)₂↓',
        thermal: 'tỏa nhiệt',
        gas: 'none',
        tempDeltaC: 3,
      },
    };
  }

  // 1e. Các oxit kim loại + Axit (CuO, Fe3O4, Fe2O3, ZnO, CaO, Ag2O — Part C §A.1)
  if (acid) {
    if ((c.solidsG['cao'] ?? 0) > 0.005) {
      const nOx = solidMmol(c, 'cao');
      const hTaken = Math.min(acid.hEq, 2 * nOx);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'cao', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      if (acid.id === 'h2so4') addSolidMmol(c, 'caso4', reacted);
      else addAq(c, saltIdForMetalAndAnion('ca', anionForAcid(acid.id)), reacted);
      return {
        step: {
          reactionId: 'cao-acid',
          triggerLabel: trigger,
          equation:
            acid.id === 'h2so4'
              ? 'CaO + H₂SO₄ → CaSO₄↓ + H₂O'
              : `CaO + 2${acid.formula} → CaCl₂ / muối Ca²⁺ + H₂O`,
          observation:
            acid.id === 'h2so4'
              ? 'CaO phản ứng nhanh, tỏa nhiệt mạnh và bị chậm lại do lớp vẩn trắng CaSO₄↓.'
              : 'Bột CaO tan nhanh trong axit, tỏa nhiệt mạnh, tạo dung dịch không màu.',
          productsSummary: acid.id === 'h2so4' ? 'CaSO₄↓ trắng' : 'Dung dịch muối Ca²⁺',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 14,
        },
      };
    }

    if ((c.solidsG['cuo'] ?? 0) > 0.005) {
      const nOx = solidMmol(c, 'cuo');
      const hTaken = Math.min(acid.hEq, 2 * nOx);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'cuo', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const cuSalt = saltIdForMetalAndAnion('cu', anionForAcid(acid.id));
      addAq(c, cuSalt, reacted);
      return {
        step: {
          reactionId: 'cuo-acid',
          triggerLabel: trigger,
          equation:
            acid.id === 'h2so4'
              ? 'CuO + H₂SO₄ → CuSO₄ + H₂O'
              : `CuO + 2${acid.formula} → ${saltFormula(cuSalt)} + H₂O`,
          observation: 'Bột CuO màu đen tan dần, tạo dung dịch màu xanh lam đặc trưng (Cu²⁺).',
          productsSummary: `Dung dịch ${saltFormula(cuSalt)} (xanh lam)`,
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 4,
        },
      };
    }

    if ((c.solidsG['fe2o3'] ?? 0) > 0.005) {
      const nOx = solidMmol(c, 'fe2o3');
      const hTaken = Math.min(acid.hEq, 6 * nOx);
      const reacted = hTaken / 6;
      subSolidMmol(c, 'fe2o3', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const fe3Salt = saltIdForMetalAndAnion('fe3', anionForAcid(acid.id));
      addAq(c, fe3Salt, acid.id === 'h2so4' ? reacted : 2 * reacted);
      return {
        step: {
          reactionId: 'fe2o3-acid',
          triggerLabel: trigger,
          equation:
            acid.id === 'h2so4'
              ? 'Fe₂O₃ + 3H₂SO₄ → Fe₂(SO₄)₃ + 3H₂O'
              : `Fe₂O₃ + 6${acid.formula} → 2${saltFormula(fe3Salt)} + 3H₂O`,
          observation: 'Bột Fe₂O₃ màu đỏ nâu tan dần, tạo dung dịch màu vàng nâu (ion Fe³⁺).',
          productsSummary: `Dung dịch ${saltFormula(fe3Salt)} (vàng nâu)`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    if ((c.solidsG['fe3o4'] ?? 0) > 0.005) {
      const nOx = solidMmol(c, 'fe3o4');
      const hasNo3 = totalNitrateIonMmol(c) > 0.01;
      if (hasNo3) {
        // 3Fe3O4 + 28H+ + NO3- -> 9Fe3+ + NO↑ + 14H2O
        const hNeed = (28 / 3) * nOx;
        const hTaken = Math.min(acid.hEq, hNeed);
        const reacted = (3 / 28) * hTaken;
        subSolidMmol(c, 'fe3o4', reacted);
        consumeAcidHEq(c, hTaken);
        consumeNitrateIon(c, reacted / 3);
        addAq(c, 'fe-no3-3', 3 * reacted);
        addGas(c, 'no', reacted / 3);
        return {
          step: {
            reactionId: 'fe3o4-hno3',
            triggerLabel: trigger,
            equation: '3Fe₃O₄ + 28HNO₃ → 9Fe(NO₃)₃ + NO↑ + 14H₂O',
            observation: 'Fe₃O₄ tan hết tạo dung dịch vàng nâu Fe(NO₃)₃ và sủi khí không màu NO hóa nâu đỏ ngoài không khí.',
            productsSummary: 'Dung dịch Fe(NO₃)₃ (vàng nâu) + khí NO↑→NO₂',
            thermal: 'tỏa nhiệt',
            gas: 'no-to-no2',
            toxicGas: 'NO/NO2',
            tempDeltaC: 5,
          },
        };
      }
      const hTaken = Math.min(acid.hEq, 8 * nOx);
      const reacted = hTaken / 8;
      subSolidMmol(c, 'fe3o4', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const fe2Salt = saltIdForMetalAndAnion('fe2', anionForAcid(acid.id));
      const fe3Salt = saltIdForMetalAndAnion('fe3', anionForAcid(acid.id));
      addAq(c, fe2Salt, reacted);
      addAq(c, fe3Salt, acid.id === 'h2so4' ? reacted : 2 * reacted);
      return {
        step: {
          reactionId: 'fe3o4-acid',
          triggerLabel: trigger,
          equation:
            acid.id === 'h2so4'
              ? 'Fe₃O₄ + 4H₂SO₄ → FeSO₄ + Fe₂(SO₄)₃ + 4H₂O'
              : `Fe₃O₄ + 8${acid.formula} → ${saltFormula(fe2Salt)} + 2${saltFormula(fe3Salt)} + 4H₂O`,
          observation: 'Oxit sắt từ Fe₃O₄ tan dần, tạo hỗn hợp muối Fe²⁺ và Fe³⁺ màu vàng xanh / vàng nâu.',
          productsSummary: `${saltFormula(fe2Salt)} + ${saltFormula(fe3Salt)}`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    if ((c.solidsG['zno'] ?? 0) > 0.005) {
      const nOx = solidMmol(c, 'zno');
      const hTaken = Math.min(acid.hEq, 2 * nOx);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'zno', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const znSalt = saltIdForMetalAndAnion('zn', anionForAcid(acid.id));
      addAq(c, znSalt, reacted);
      return {
        step: {
          reactionId: 'zno-acid',
          triggerLabel: trigger,
          equation: `ZnO + 2${acid.formula} → ${saltFormula(znSalt)} + H₂O`,
          observation: 'Bột trắng ZnO tan dần thành dung dịch trong suốt không màu (Zn²⁺).',
          productsSummary: `Dung dịch ${saltFormula(znSalt)}`,
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 3,
        },
      };
    }

    if ((c.solidsG['ag2o'] ?? 0) > 0.005) {
      const nOx = solidMmol(c, 'ag2o');
      const hTaken = Math.min(acid.hEq, 2 * nOx);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'ag2o', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      if (acid.id === 'hcl' || acid.id === 'hbr') {
        const ppt = acid.id === 'hcl' ? 'agcl' : 'agbr';
        addSolidMmol(c, ppt, 2 * reacted);
        return {
          step: {
            reactionId: `ag2o-${acid.id}`,
            triggerLabel: trigger,
            equation: `Ag₂O + 2${acid.formula} → 2${ppt === 'agcl' ? 'AgCl↓' : 'AgBr↓'} + H₂O`,
            observation:
              ppt === 'agcl'
                ? 'Kết tủa nâu đen Ag₂O chuyển thành kết tủa trắng AgCl↓.'
                : 'Kết tủa nâu đen Ag₂O chuyển thành kết tủa vàng nhạt AgBr↓.',
            productsSummary: ppt === 'agcl' ? 'Kết tủa trắng AgCl↓' : 'Kết tủa vàng nhạt AgBr↓',
            thermal: 'không đổi rõ rệt',
            gas: 'none',
          },
        };
      }
      addAq(c, 'agno3', 2 * reacted);
      return {
        step: {
          reactionId: 'ag2o-hno3',
          triggerLabel: trigger,
          equation: 'Ag₂O + 2HNO₃ → 2AgNO₃ + H₂O',
          observation: 'Kết tủa nâu đen Ag₂O tan hết tạo dung dịch AgNO₃ trong suốt không màu.',
          productsSummary: 'Dung dịch AgNO₃',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    // 1f. Các kết tủa hidroxit + Axit (Cu(OH)2, Fe(OH)2, Fe(OH)3, Zn(OH)2 — Part C §F.1)
    if ((c.solidsG['cuoh2'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'cuoh2');
      const hTaken = Math.min(acid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'cuoh2', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const cuSalt = saltIdForMetalAndAnion('cu', anionForAcid(acid.id));
      addAq(c, cuSalt, reacted);
      return {
        step: {
          reactionId: 'cuoh2-acid',
          triggerLabel: trigger,
          equation:
            acid.id === 'h2so4'
              ? 'Cu(OH)₂ + H₂SO₄ → CuSO₄ + 2H₂O'
              : `Cu(OH)₂ + 2${acid.formula} → ${saltFormula(cuSalt)} + 2H₂O`,
          observation: 'Kết tủa keo xanh lam Cu(OH)₂ tan lại thành dung dịch xanh lam trong suốt.',
          productsSummary: `Dung dịch ${saltFormula(cuSalt)} (xanh lam)`,
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 3,
        },
      };
    }

    if ((c.solidsG['feoh3'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'feoh3');
      const hTaken = Math.min(acid.hEq, 3 * n);
      const reacted = hTaken / 3;
      subSolidMmol(c, 'feoh3', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const fe3Salt = saltIdForMetalAndAnion('fe3', anionForAcid(acid.id));
      addAq(c, fe3Salt, acid.id === 'h2so4' ? reacted / 2 : reacted);
      return {
        step: {
          reactionId: 'feoh3-acid',
          triggerLabel: trigger,
          equation:
            acid.id === 'h2so4'
              ? '2Fe(OH)₃ + 3H₂SO₄ → Fe₂(SO₄)₃ + 6H₂O'
              : `Fe(OH)₃ + 3${acid.formula} → ${saltFormula(fe3Salt)} + 3H₂O`,
          observation: 'Kết tủa nâu đỏ Fe(OH)₃ tan hết tạo dung dịch màu vàng nâu (Fe³⁺).',
          productsSummary: `Dung dịch ${saltFormula(fe3Salt)} (vàng nâu)`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    if ((c.solidsG['feoh2'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'feoh2');
      const hasNo3 = totalNitrateIonMmol(c) > 0.01;
      if (hasNo3) {
        // 3Fe(OH)2 + 10H+ + NO3- -> 3Fe3+ + NO↑ + 8H2O
        const hTaken = Math.min(acid.hEq, (10 / 3) * n);
        const reacted = (3 / 10) * hTaken;
        subSolidMmol(c, 'feoh2', reacted);
        consumeAcidHEq(c, hTaken);
        consumeNitrateIon(c, reacted / 3);
        addAq(c, 'fe-no3-3', reacted);
        addGas(c, 'no', reacted / 3);
        return {
          step: {
            reactionId: 'feoh2-hno3',
            triggerLabel: trigger,
            equation: '3Fe(OH)₂ + 10HNO₃ → 3Fe(NO₃)₃ + NO↑ + 8H₂O',
            observation: 'Kết tủa trắng xanh Fe(OH)₂ tan hết tạo dung dịch vàng nâu Fe(NO₃)₃ và khí NO hóa nâu đỏ.',
            productsSummary: 'Dung dịch Fe(NO₃)₃ (vàng nâu) + khí NO↑→NO₂',
            thermal: 'tỏa nhiệt',
            gas: 'no-to-no2',
            toxicGas: 'NO/NO2',
            tempDeltaC: 4,
          },
        };
      }
      const hTaken = Math.min(acid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'feoh2', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const fe2Salt = saltIdForMetalAndAnion('fe2', anionForAcid(acid.id));
      addAq(c, fe2Salt, reacted);
      return {
        step: {
          reactionId: 'feoh2-acid',
          triggerLabel: trigger,
          equation: `Fe(OH)₂ + 2${acid.formula} → ${saltFormula(fe2Salt)} + 2H₂O`,
          observation: 'Kết tủa trắng xanh Fe(OH)₂ tan hết tạo dung dịch xanh lục nhạt (Fe²⁺).',
          productsSummary: `Dung dịch ${saltFormula(fe2Salt)} (xanh lục nhạt)`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    if ((c.solidsG['znoh2'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'znoh2');
      const hTaken = Math.min(acid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'znoh2', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const znSalt = saltIdForMetalAndAnion('zn', anionForAcid(acid.id));
      addAq(c, znSalt, reacted);
      return {
        step: {
          reactionId: 'znoh2-acid',
          triggerLabel: trigger,
          equation: `Zn(OH)₂ + 2${acid.formula} → ${saltFormula(znSalt)} + 2H₂O`,
          observation: 'Kết tủa keo trắng Zn(OH)₂ tan lại thành dung dịch trong suốt không màu (Zn²⁺).',
          productsSummary: `Dung dịch ${saltFormula(znSalt)}`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  // 1g. Lưỡng tính ZnO / Zn(OH)2 + Kiềm NaOH / Ca(OH)2 (Part C §A.2 & §E.2)
  if (baseId) {
    const ohEqPerMol = baseId === 'ca-oh-2' ? 2 : 1;
    const ohAvail = (c.aqueousMmol[baseId] ?? 0) * ohEqPerMol;
    if ((c.solidsG['znoh2'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'znoh2');
      const ohTaken = Math.min(ohAvail, 2 * n);
      const reacted = ohTaken / 2;
      subSolidMmol(c, 'znoh2', reacted);
      subAq(c, baseId, ohTaken / ohEqPerMol);
      addAq(c, 'na2-zn-oh4', reacted);
      return {
        step: {
          reactionId: 'znoh2-naoh',
          triggerLabel: trigger,
          equation: 'Zn(OH)₂ + 2NaOH → Na₂[Zn(OH)₄]',
          observation: 'Kết tủa keo trắng Zn(OH)₂ tan dần do tính lưỡng tính, tạo dung dịch trong suốt không màu.',
          productsSummary: 'Dung dịch phức Na₂[Zn(OH)₄]',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['zno'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'zno');
      const ohTaken = Math.min(ohAvail, 2 * n);
      const reacted = ohTaken / 2;
      subSolidMmol(c, 'zno', reacted);
      subAq(c, baseId, ohTaken / ohEqPerMol);
      addAq(c, 'na2-zn-oh4', reacted);
      return {
        step: {
          reactionId: 'zno-naoh',
          triggerLabel: trigger,
          equation: 'ZnO + 2NaOH + H₂O → Na₂[Zn(OH)₄]',
          observation: 'Bột trắng ZnO lưỡng tính tan hết trong dung dịch kiềm, tạo dung dịch trong suốt không màu.',
          productsSummary: 'Dung dịch phức Na₂[Zn(OH)₄]',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  // 1h. CaO + nước (khi không còn axit trong bình)
  if (hasWater && (c.solidsG['cao'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'cao');
    subSolidMmol(c, 'cao', n);
    addAq(c, 'ca-oh-2', n);
    return {
      step: {
        reactionId: 'cao-water',
        triggerLabel: trigger,
        equation: 'CaO + H₂O → Ca(OH)₂',
        observation: 'CaO tác dụng với nước tỏa nhiệt mạnh, tạo dung dịch kiềm Ca(OH)₂ (vẩn trắng nếu CaO nhiều).',
        productsSummary: 'Dung dịch Ca(OH)₂',
        thermal: 'tỏa nhiệt',
        gas: 'none',
        tempDeltaC: 15,
      },
    };
  }

  // 1i. Khí axit CO2 / SO2 / NO2 + Kiềm / Na2[Zn(OH)4] (Part C §B.2, §B.3, §B.6)
  const co2Mmol = c.gasesMmol['co2'] ?? 0;
  if (co2Mmol > 0.005) {
    if ((c.aqueousMmol['ca-oh-2'] ?? 0) > 0.005) {
      const nBase = c.aqueousMmol['ca-oh-2'] ?? 0;
      const take = Math.min(co2Mmol, nBase);
      subGas(c, 'co2', take);
      subAq(c, 'ca-oh-2', take);
      addSolidMmol(c, 'caco3-ppt', take);
      return {
        step: {
          reactionId: 'co2-caoh2',
          triggerLabel: trigger,
          equation: 'CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O',
          observation: 'Khí CO₂ làm vẩn đục nước vôi trong do xuất hiện kết tủa trắng CaCO₃↓.',
          productsSummary: 'Kết tủa trắng CaCO₃↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['caco3-ppt'] ?? 0) > 0.005 && co2Mmol > 0.005 && hasWater) {
      const nPpt = solidMmol(c, 'caco3-ppt');
      const take = Math.min(co2Mmol, nPpt);
      subGas(c, 'co2', take);
      subSolidMmol(c, 'caco3-ppt', take);
      addAq(c, 'ca-hco3-2', take);
      return {
        step: {
          reactionId: 'co2-excess-caco3',
          triggerLabel: trigger,
          equation: 'CaCO₃↓ + CO₂ + H₂O → Ca(HCO₃)₂',
          observation: 'Sục CO₂ dư làm kết tủa trắng CaCO₃ tan dần thành dung dịch trong suốt Ca(HCO₃)₂.',
          productsSummary: 'Dung dịch Ca(HCO₃)₂',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.aqueousMmol['naoh'] ?? 0) > 0.005) {
      const nBase = c.aqueousMmol['naoh'] ?? 0;
      if (nBase >= 2 * co2Mmol) {
        subGas(c, 'co2', co2Mmol);
        subAq(c, 'naoh', 2 * co2Mmol);
        addAq(c, 'na2co3', co2Mmol);
        return {
          step: {
            reactionId: 'co2-naoh-carb',
            triggerLabel: trigger,
            equation: 'CO₂ + 2NaOH → Na₂CO₃ + H₂O',
            observation: 'Khí CO₂ hấp thụ hết vào dung dịch NaOH dư tạo dung dịch Na₂CO₃ không màu.',
            productsSummary: 'Dung dịch Na₂CO₃',
            thermal: 'tỏa nhiệt',
            gas: 'none',
            tempDeltaC: 3,
          },
        };
      }
      const take = Math.min(co2Mmol, nBase);
      subGas(c, 'co2', take);
      subAq(c, 'naoh', take);
      addAq(c, 'nahco3', take);
      return {
        step: {
          reactionId: 'co2-naoh-bicarb',
          triggerLabel: trigger,
          equation: 'CO₂ + NaOH → NaHCO₃',
          observation: 'CO₂ phản ứng với NaOH (dư CO₂) tạo dung dịch NaHCO₃ trong suốt không màu.',
          productsSummary: 'Dung dịch NaHCO₃',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 2,
        },
      };
    }
    if ((c.aqueousMmol['na2-zn-oh4'] ?? 0) > 0.005) {
      const nComp = c.aqueousMmol['na2-zn-oh4'] ?? 0;
      const take = Math.min(nComp, co2Mmol / 2);
      subGas(c, 'co2', 2 * take);
      subAq(c, 'na2-zn-oh4', take);
      addSolidMmol(c, 'znoh2', take);
      addAq(c, 'nahco3', 2 * take);
      return {
        step: {
          reactionId: 'co2-zincate',
          triggerLabel: trigger,
          equation: 'Na₂[Zn(OH)₄] + 2CO₂ → Zn(OH)₂↓ + 2NaHCO₃',
          observation: 'Sục CO₂ vào phức Na₂[Zn(OH)₄] làm xuất hiện kết tủa keo trắng Zn(OH)₂↓.',
          productsSummary: 'Kết tủa trắng Zn(OH)₂↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  const so2Mmol = c.gasesMmol['so2'] ?? 0;
  if (so2Mmol > 0.005) {
    if ((c.aqueousMmol['ca-oh-2'] ?? 0) > 0.005) {
      const take = Math.min(so2Mmol, c.aqueousMmol['ca-oh-2'] ?? 0);
      subGas(c, 'so2', take);
      subAq(c, 'ca-oh-2', take);
      addSolidMmol(c, 'caso3', take);
      return {
        step: {
          reactionId: 'so2-caoh2',
          triggerLabel: trigger,
          equation: 'SO₂ + Ca(OH)₂ → CaSO₃↓ + H₂O',
          observation: 'Khí SO₂ làm đục nước vôi trong do tạo kết tủa trắng CaSO₃↓.',
          productsSummary: 'Kết tủa trắng CaSO₃↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.aqueousMmol['naoh'] ?? 0) > 0.005) {
      const nBase = c.aqueousMmol['naoh'] ?? 0;
      if (nBase >= 2 * so2Mmol) {
        subGas(c, 'so2', so2Mmol);
        subAq(c, 'naoh', 2 * so2Mmol);
        addAq(c, 'na2so3', so2Mmol);
        return {
          step: {
            reactionId: 'so2-naoh',
            triggerLabel: trigger,
            equation: 'SO₂ + 2NaOH → Na₂SO₃ + H₂O',
            observation: 'Khí SO₂ mùi hắc bị hấp thụ vào dung dịch NaOH tạo dung dịch Na₂SO₃ không màu.',
            productsSummary: 'Dung dịch Na₂SO₃',
            thermal: 'tỏa nhiệt',
            gas: 'none',
            tempDeltaC: 4,
          },
        };
      }
      const take = Math.min(so2Mmol, nBase);
      subGas(c, 'so2', take);
      subAq(c, 'naoh', take);
      addAq(c, 'nahso3', take);
      return {
        step: {
          reactionId: 'so2-naoh-acid',
          triggerLabel: trigger,
          equation: 'SO₂ + NaOH → NaHSO₃',
          observation: 'Khí SO₂ hấp thụ vào NaOH tạo dung dịch NaHSO₃ không màu.',
          productsSummary: 'Dung dịch NaHSO₃',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 3,
        },
      };
    }
  }

  const no2Mmol = c.gasesMmol['no2'] ?? 0;
  if (no2Mmol > 0.005 && baseId) {
    const ohEq = baseId === 'ca-oh-2' ? 2 : 1;
    const avail = (c.aqueousMmol[baseId] ?? 0) * ohEq;
    const take = Math.min(no2Mmol, avail);
    subGas(c, 'no2', take);
    subAq(c, baseId, take / ohEq);
    addAq(c, 'nano3', take / 2);
    addAq(c, 'nano2', take / 2);
    return {
      step: {
        reactionId: 'no2-base',
        triggerLabel: trigger,
        equation: `2NO₂ + 2${baseId === 'ca-oh-2' ? 'Ca(OH)₂' : 'NaOH'} → muối nitrat + muối nitrit + H₂O`,
        observation: 'Khí màu nâu đỏ NO₂ mất màu khi bị dung dịch kiềm hấp thụ, tạo dung dịch không màu.',
        productsSummary: 'Muối nitrat + nitrit',
        thermal: 'tỏa nhiệt',
        gas: 'none',
        tempDeltaC: 3,
      },
    };
  }

  return null;
}

function runPriorityPrecipitationGas(
  c: VesselContentsState,
  env: CascadeEnvironment,
): SingleStepOutcome | null {
  const trigger = env.triggerLabel ?? 'Thêm chất';
  const acid = pickMainAcid(c);
  const nonOxAcid =
    acid && acid.id !== 'hno3' && !(acid.id === 'h2so4' && c.h2so4Concentrated)
      ? acid
      : null;

  // 2a. FeS / ZnS / Na2S + axit loãng không có tính oxi hóa -> H2S↑ (Part C §C.1, C.2, C.4)
  if (nonOxAcid) {
    if ((c.solidsG['fes'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'fes');
      const hTaken = Math.min(nonOxAcid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'fes', reacted);
      if (nonOxAcid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, nonOxAcid.id, hTaken);
      const salt = saltIdForMetalAndAnion('fe2', anionForAcid(nonOxAcid.id));
      addAq(c, salt, reacted);
      addGas(c, 'h2s', reacted);
      return {
        step: {
          reactionId: 'fes-acid',
          triggerLabel: trigger,
          equation: `FeS + 2${nonOxAcid.formula} → ${saltFormula(salt)} + H₂S↑`,
          observation: 'Rắn đen FeS tan dần, sủi khí H₂S↑ mùi trứng thối; dung dịch chuyển sang màu xanh lục nhạt (Fe²⁺).',
          productsSummary: `Dung dịch ${saltFormula(salt)} + khí H₂S↑`,
          thermal: 'không đổi rõ rệt',
          gas: 'h2s',
          toxicGas: 'H2S',
        },
      };
    }
    if ((c.solidsG['zns'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'zns');
      const hTaken = Math.min(nonOxAcid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'zns', reacted);
      if (nonOxAcid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, nonOxAcid.id, hTaken);
      const salt = saltIdForMetalAndAnion('zn', anionForAcid(nonOxAcid.id));
      addAq(c, salt, reacted);
      addGas(c, 'h2s', reacted);
      return {
        step: {
          reactionId: 'zns-acid',
          triggerLabel: trigger,
          equation: `ZnS + 2${nonOxAcid.formula} → ${saltFormula(salt)} + H₂S↑`,
          observation: 'Rắn trắng xám ZnS tan dần, sủi khí H₂S↑ mùi trứng thối; dung dịch không màu (Zn²⁺).',
          productsSummary: `Dung dịch ${saltFormula(salt)} + khí H₂S↑`,
          thermal: 'không đổi rõ rệt',
          gas: 'h2s',
          toxicGas: 'H2S',
        },
      };
    }
    if ((c.aqueousMmol['na2s'] ?? 0) > 0.005) {
      const n = c.aqueousMmol['na2s'] ?? 0;
      const hTaken = Math.min(nonOxAcid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subAq(c, 'na2s', reacted);
      if (nonOxAcid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, nonOxAcid.id, hTaken);
      addAq(c, saltIdForMetalAndAnion('na', anionForAcid(nonOxAcid.id)), nonOxAcid.id === 'h2so4' ? reacted : 2 * reacted);
      addGas(c, 'h2s', reacted);
      return {
        step: {
          reactionId: 'na2s-acid',
          triggerLabel: trigger,
          equation: `Na₂S + 2${nonOxAcid.formula} → 2Na⁺ + H₂S↑`,
          observation: 'Dung dịch Na₂S gặp axit sủi bọt khí H₂S↑ mùi trứng thối đặc trưng.',
          productsSummary: 'Khí H₂S↑ mùi trứng thối',
          thermal: 'không đổi rõ rệt',
          gas: 'h2s',
          toxicGas: 'H2S',
        },
      };
    }
  }

  // 2b. Na2S + Cu2+ / Ag+ / Fe2+ / Zn2+ / Fe3+ (Part C §C.4)
  if ((c.aqueousMmol['na2s'] ?? 0) > 0.005) {
    const nNa2s = c.aqueousMmol['na2s'] ?? 0;
    const cu = pickFirstPresent(c, CU2_SALTS);
    if (cu) {
      const take = Math.min(nNa2s, cu.mmol);
      subAq(c, 'na2s', take);
      subAq(c, cu.id, take);
      addSolidMmol(c, 'cus', take);
      return {
        step: {
          reactionId: 'na2s-cu2',
          triggerLabel: trigger,
          equation: `Na₂S + ${saltFormula(cu.id)} → CuS↓ + muối Na⁺`,
          observation: 'Xuất hiện ngay kết tủa đen CuS↓ không tan trong axit loãng.',
          productsSummary: 'Kết tủa đen CuS↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.aqueousMmol['agno3'] ?? 0) > 0.005) {
      const take = Math.min(nNa2s, (c.aqueousMmol['agno3'] ?? 0) / 2);
      subAq(c, 'na2s', take);
      subAq(c, 'agno3', 2 * take);
      addSolidMmol(c, 'ag2s', take);
      addAq(c, 'nano3', 2 * take);
      return {
        step: {
          reactionId: 'na2s-agno3',
          triggerLabel: trigger,
          equation: 'Na₂S + 2AgNO₃ → Ag₂S↓ + 2NaNO₃',
          observation: 'Xuất hiện ngay kết tủa màu đen Ag₂S↓ lắng đáy.',
          productsSummary: 'Kết tủa đen Ag₂S↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    const fe3 = pickFirstPresent(c, FE3_SALTS);
    if (fe3) {
      const takeS = Math.min(nNa2s, (fe3.mmol * 3) / 2);
      const fe3Used = (2 / 3) * takeS;
      subAq(c, 'na2s', takeS);
      subAq(c, fe3.id, fe3Used);
      addSolidMmol(c, 'fes', fe3Used);
      addSolidMmol(c, 's-precip', takeS / 3);
      return {
        step: {
          reactionId: 'na2s-fe3',
          triggerLabel: trigger,
          equation: '3Na₂S + 2Fe³⁺ → 2FeS↓ + S↓ + 6Na⁺',
          observation: 'Xuất hiện hỗn hợp kết tủa đen FeS↓ kèm vẩn vàng lưu huỳnh S↓.',
          productsSummary: 'Kết tủa FeS↓ (đen) + S↓ (vàng)',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    const fe2 = pickFirstPresent(c, FE2_SALTS);
    if (fe2) {
      const take = Math.min(nNa2s, fe2.mmol);
      subAq(c, 'na2s', take);
      subAq(c, fe2.id, take);
      addSolidMmol(c, 'fes', take);
      return {
        step: {
          reactionId: 'na2s-fe2',
          triggerLabel: trigger,
          equation: `Na₂S + ${saltFormula(fe2.id)} → FeS↓ + muối Na⁺`,
          observation: 'Xuất hiện kết tủa đen FeS↓.',
          productsSummary: 'Kết tủa đen FeS↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    const zn2 = pickFirstPresent(c, ZN2_SALTS);
    if (zn2) {
      const take = Math.min(nNa2s, zn2.mmol);
      subAq(c, 'na2s', take);
      subAq(c, zn2.id, take);
      addSolidMmol(c, 'zns', take);
      return {
        step: {
          reactionId: 'na2s-zn2',
          triggerLabel: trigger,
          equation: `Na₂S + ${saltFormula(zn2.id)} → ZnS↓ + muối Na⁺`,
          observation: 'Xuất hiện kết tủa trắng ZnS↓.',
          productsSummary: 'Kết tủa trắng ZnS↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  // 2c. Khí H2S + Cu2+ / Ag+ -> kết tủa đen CuS / Ag2S (Part C §B.4)
  const h2sMmol = c.gasesMmol['h2s'] ?? 0;
  if (h2sMmol > 0.005) {
    const cu = pickFirstPresent(c, CU2_SALTS);
    if (cu) {
      const take = Math.min(h2sMmol, cu.mmol);
      subGas(c, 'h2s', take);
      subAq(c, cu.id, take);
      addSolidMmol(c, 'cus', take);
      addAq(c, 'h2so4', take);
      return {
        step: {
          reactionId: 'h2s-cu2',
          triggerLabel: trigger,
          equation: `H₂S + ${saltFormula(cu.id)} → CuS↓ + axit`,
          observation: 'Khí H₂S tạo ngay kết tủa đen CuS↓ không tan trong axit loãng.',
          productsSummary: 'Kết tủa đen CuS↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.aqueousMmol['agno3'] ?? 0) > 0.005) {
      const take = Math.min(h2sMmol, (c.aqueousMmol['agno3'] ?? 0) / 2);
      subGas(c, 'h2s', take);
      subAq(c, 'agno3', 2 * take);
      addSolidMmol(c, 'ag2s', take);
      addAq(c, 'hno3', 2 * take);
      return {
        step: {
          reactionId: 'h2s-agno3',
          triggerLabel: trigger,
          equation: 'H₂S + 2AgNO₃ → Ag₂S↓ + 2HNO₃',
          observation: 'Khí H₂S tạo ngay kết tủa màu đen Ag₂S↓ trong dung dịch AgNO₃.',
          productsSummary: 'Kết tủa đen Ag₂S↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  // 2d. Ion Cl⁻ / Br⁻ (mọi muối hoặc axit chứa Cl⁻/Br⁻) + AgNO3 -> AgCl↓ / AgBr↓ (Part C §H)
  if ((c.aqueousMmol['agno3'] ?? 0) > 0.005) {
    const nAg = c.aqueousMmol['agno3'] ?? 0;
    const clSrc = pickFirstPresent(c, CHLORIDE_SALTS);
    if (clSrc) {
      const mult = clSrc.id === 'fecl3' ? 3 : clSrc.id === 'hcl' || clSrc.id === 'nacl' ? 1 : 2;
      const clTotal = clSrc.mmol * mult;
      const reactedCl = Math.min(nAg, clTotal);
      subAq(c, 'agno3', reactedCl);
      subAq(c, clSrc.id, reactedCl / mult);
      addSolidMmol(c, 'agcl', reactedCl);
      if (clSrc.id === 'hcl') {
        addAq(c, 'hno3', reactedCl);
      } else {
        const cation =
          clSrc.id === 'fecl3'
            ? 'fe3'
            : clSrc.id === 'fecl2'
              ? 'fe2'
              : clSrc.id === 'cucl2'
                ? 'cu'
                : clSrc.id === 'zncl2'
                  ? 'zn'
                  : 'na';
        addAq(c, saltIdForMetalAndAnion(cation, 'no3'), reactedCl / mult);
      }
      return {
        step: {
          reactionId: `agcl-${clSrc.id}`,
          triggerLabel: trigger,
          equation:
            clSrc.id === 'hcl'
              ? 'HCl + AgNO₃ → AgCl↓ + HNO₃'
              : `Ag⁺ + Cl⁻ (từ ${saltFormula(clSrc.id)}) → AgCl↓`,
          observation: 'Xuất hiện ngay kết tủa trắng AgCl↓ đục đặc, lắng xuống đáy, không tan trong axit.',
          productsSummary: 'Kết tủa trắng AgCl↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    const brSrc = pickFirstPresent(c, BROMIDE_SALTS);
    if (brSrc) {
      const mult = brSrc.id === 'febr3' ? 3 : brSrc.id === 'hbr' || brSrc.id === 'nabr' ? 1 : 2;
      const brTotal = brSrc.mmol * mult;
      const reactedBr = Math.min(nAg, brTotal);
      subAq(c, 'agno3', reactedBr);
      subAq(c, brSrc.id, reactedBr / mult);
      addSolidMmol(c, 'agbr', reactedBr);
      if (brSrc.id === 'hbr') {
        addAq(c, 'hno3', reactedBr);
      } else {
        const cation =
          brSrc.id === 'febr3'
            ? 'fe3'
            : brSrc.id === 'febr2'
              ? 'fe2'
              : brSrc.id === 'cubr2'
                ? 'cu'
                : brSrc.id === 'znbr2'
                  ? 'zn'
                  : 'na';
        addAq(c, saltIdForMetalAndAnion(cation, 'no3'), reactedBr / mult);
      }
      return {
        step: {
          reactionId: `agbr-${brSrc.id}`,
          triggerLabel: trigger,
          equation: `Ag⁺ + Br⁻ (từ ${saltFormula(brSrc.id)}) → AgBr↓`,
          observation: 'Xuất hiện kết tủa màu vàng nhạt AgBr↓ lắng xuống đáy.',
          productsSummary: 'Kết tủa vàng nhạt AgBr↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if (c.h2so4Concentrated && (c.aqueousMmol['h2so4'] ?? 0) > 0.005) {
      const nH2so4 = c.aqueousMmol['h2so4'] ?? 0;
      const takeAg = Math.min(nAg, 2 * nH2so4);
      subAq(c, 'agno3', takeAg);
      subAq(c, 'h2so4', takeAg / 2);
      addSolidMmol(c, 'ag2so4', takeAg / 2);
      addAq(c, 'hno3', takeAg);
      return {
        step: {
          reactionId: 'agno3-h2so4-conc',
          triggerLabel: trigger,
          equation: '2AgNO₃ + H₂SO₄ (đặc) → Ag₂SO₄↓ + 2HNO₃',
          observation: 'Xuất hiện vẩn đục / kết tủa trắng ít tan Ag₂SO₄↓.',
          productsSummary: 'Kết tủa trắng Ag₂SO₄↓',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 4,
        },
      };
    }
  }

  // 2e. Kiềm (NaOH / Ca(OH)2) + Muối (Ag+, Cu2+, Fe3+, Fe2+, Zn2+)
  const baseId =
    (c.aqueousMmol['naoh'] ?? 0) > 0.005
      ? 'naoh'
      : (c.aqueousMmol['ca-oh-2'] ?? 0) > 0.005
        ? 'ca-oh-2'
        : null;
  if (baseId) {
    const ohEqPerMol = baseId === 'ca-oh-2' ? 2 : 1;
    const ohAvail = (c.aqueousMmol[baseId] ?? 0) * ohEqPerMol;
    const baseName = baseId === 'ca-oh-2' ? 'Ca(OH)₂' : 'NaOH';

    if ((c.aqueousMmol['agno3'] ?? 0) > 0.005) {
      const nAg = c.aqueousMmol['agno3'] ?? 0;
      const take = Math.min(nAg, ohAvail);
      subAq(c, 'agno3', take);
      subAq(c, baseId, take / ohEqPerMol);
      addSolidMmol(c, 'ag2o', take / 2);
      addAq(c, 'nano3', take);
      return {
        step: {
          reactionId: 'oh-agno3',
          triggerLabel: trigger,
          equation: `2AgNO₃ + 2${baseName} → Ag₂O↓ + 2NaNO₃ + H₂O`,
          observation: 'Lập tức xuất hiện kết tủa màu nâu đen Ag₂O↓ do AgOH không bền phân hủy ngay.',
          productsSummary: 'Kết tủa nâu đen Ag₂O↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    const cu = pickFirstPresent(c, CU2_SALTS);
    if (cu) {
      const ohNeed = 2 * cu.mmol;
      const ohTaken = Math.min(ohAvail, ohNeed);
      const reacted = ohTaken / 2;
      subAq(c, cu.id, reacted);
      subAq(c, baseId, ohTaken / ohEqPerMol);
      addSolidMmol(c, 'cuoh2', reacted);
      addAq(c, cu.id === 'cuso4' ? 'na2so4' : cu.id === 'cucl2' ? 'nacl' : 'nano3', reacted);
      return {
        step: {
          reactionId: `oh-${cu.id}`,
          triggerLabel: trigger,
          equation: `2${baseName} + ${saltFormula(cu.id)} → Cu(OH)₂↓ + muối`,
          observation: 'Xuất hiện kết tủa keo màu xanh lam đậm Cu(OH)₂↓ (#0D47A1); dung dịch nhạt màu dần.',
          productsSummary: 'Kết tủa keo xanh lam Cu(OH)₂↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    const fe3 = pickFirstPresent(c, FE3_SALTS);
    if (fe3) {
      const fePerMol = fe3.id === 'fe2-so4-3' ? 2 : 1;
      const nFe = fe3.mmol * fePerMol;
      const ohTaken = Math.min(ohAvail, 3 * nFe);
      const reactedFe = ohTaken / 3;
      subAq(c, fe3.id, reactedFe / fePerMol);
      subAq(c, baseId, ohTaken / ohEqPerMol);
      addSolidMmol(c, 'feoh3', reactedFe);
      addAq(c, fe3.id === 'fecl3' ? 'nacl' : fe3.id === 'fe2-so4-3' ? 'na2so4' : 'nano3', reactedFe);
      return {
        step: {
          reactionId: `oh-${fe3.id}`,
          triggerLabel: trigger,
          equation: `3${baseName} + Fe³⁺ → Fe(OH)₃↓`,
          observation: 'Xuất hiện ngay kết tủa keo màu nâu đỏ Fe(OH)₃↓ lắng xuống đáy; dung dịch vàng nâu nhạt dần.',
          productsSummary: 'Kết tủa nâu đỏ Fe(OH)₃↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }

    const fe2 = pickFirstPresent(c, FE2_SALTS);
    if (fe2) {
      const ohTaken = Math.min(ohAvail, 2 * fe2.mmol);
      const reacted = ohTaken / 2;
      subAq(c, fe2.id, reacted);
      subAq(c, baseId, ohTaken / ohEqPerMol);
      addSolidMmol(c, 'feoh2', reacted);
      addAq(c, fe2.id === 'fecl2' ? 'nacl' : fe2.id === 'feso4' ? 'na2so4' : 'nano3', reacted);
      return {
        step: {
          reactionId: `oh-${fe2.id}`,
          triggerLabel: trigger,
          equation: `2${baseName} + ${saltFormula(fe2.id)} → Fe(OH)₂↓ + muối`,
          observation: 'Xuất hiện kết tủa trắng hơi xanh Fe(OH)₂↓; tiếp xúc không khí chuyển dần sang nâu đỏ Fe(OH)₃.',
          productsSummary: 'Kết tủa trắng xanh Fe(OH)₂↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
        feoh2CreatedNow: true,
      };
    }

    const zn2 = pickFirstPresent(c, ZN2_SALTS);
    if (zn2) {
      const ohTaken = Math.min(ohAvail, 2 * zn2.mmol);
      const reacted = ohTaken / 2;
      subAq(c, zn2.id, reacted);
      subAq(c, baseId, ohTaken / ohEqPerMol);
      addSolidMmol(c, 'znoh2', reacted);
      addAq(c, zn2.id === 'zncl2' ? 'nacl' : zn2.id === 'znso4' ? 'na2so4' : 'nano3', reacted);
      return {
        step: {
          reactionId: `oh-${zn2.id}`,
          triggerLabel: trigger,
          equation: `2${baseName} + ${saltFormula(zn2.id)} → Zn(OH)₂↓ + muối`,
          observation: 'Xuất hiện kết tủa keo trắng Zn(OH)₂↓ (nếu kiềm dư, kết tủa sẽ tiếp tục tan lại thành Na₂[Zn(OH)₄]).',
          productsSummary: 'Kết tủa keo trắng Zn(OH)₂↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  // 2f. Na2CO3 + Ca2+ / Fe3+ / Cu2+ / Zn2+ / Ag+ (Part C §H)
  if ((c.aqueousMmol['na2co3'] ?? 0) > 0.005) {
    const nCarb = c.aqueousMmol['na2co3'] ?? 0;
    const caId =
      (c.aqueousMmol['cacl2'] ?? 0) > 0.005
        ? 'cacl2'
        : (c.aqueousMmol['ca-oh-2'] ?? 0) > 0.005
          ? 'ca-oh-2'
          : null;
    if (caId) {
      const take = Math.min(nCarb, c.aqueousMmol[caId] ?? 0);
      subAq(c, 'na2co3', take);
      subAq(c, caId, take);
      addSolidMmol(c, 'caco3-ppt', take);
      addAq(c, caId === 'cacl2' ? 'nacl' : 'naoh', 2 * take);
      return {
        step: {
          reactionId: `na2co3-${caId}`,
          triggerLabel: trigger,
          equation: `Na₂CO₃ + ${caId === 'cacl2' ? 'CaCl₂ → CaCO₃↓ + 2NaCl' : 'Ca(OH)₂ → CaCO₃↓ + 2NaOH'}`,
          observation: 'Xuất hiện kết tủa trắng CaCO₃↓ lắng xuống đáy.',
          productsSummary: 'Kết tủa trắng CaCO₃↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    const fe3 = pickFirstPresent(c, FE3_SALTS);
    if (fe3) {
      const takeCarb = Math.min(nCarb, (3 / 2) * fe3.mmol);
      const takeFe3 = (2 / 3) * takeCarb;
      subAq(c, 'na2co3', takeCarb);
      subAq(c, fe3.id, takeFe3);
      addSolidMmol(c, 'feoh3', takeFe3);
      addGas(c, 'co2', takeCarb);
      return {
        step: {
          reactionId: 'na2co3-fe3',
          triggerLabel: trigger,
          equation: '3Na₂CO₃ + 2Fe³⁺ + 3H₂O → 2Fe(OH)₃↓ + 3CO₂↑ + 6Na⁺',
          observation: 'Xuất hiện kết tủa keo nâu đỏ Fe(OH)₃↓ đồng thời sủi bọt khí không màu CO₂↑.',
          productsSummary: 'Kết tủa nâu đỏ Fe(OH)₃↓ + khí CO₂↑',
          thermal: 'không đổi rõ rệt',
          gas: 'co2',
        },
      };
    }
    const cu2 = pickFirstPresent(c, CU2_SALTS);
    if (cu2) {
      const take = Math.min(nCarb, cu2.mmol);
      subAq(c, 'na2co3', take);
      subAq(c, cu2.id, take);
      addSolidMmol(c, 'cuoh2', take);
      addGas(c, 'co2', take);
      addAq(c, cu2.id === 'cuso4' ? 'na2so4' : 'nacl', take);
      return {
        step: {
          reactionId: `na2co3-${cu2.id}`,
          triggerLabel: trigger,
          equation: `Na₂CO₃ + ${saltFormula(cu2.id)} + H₂O → kết tủa bazơ/cacbonat xanh (Cu(OH)₂↓) + CO₂↑`,
          observation: 'Xuất hiện kết tủa màu xanh lam nhạt và sủi bọt khí không màu CO₂↑.',
          productsSummary: 'Kết tủa Cu(OH)₂↓ + khí CO₂↑',
          thermal: 'không đổi rõ rệt',
          gas: 'co2',
        },
      };
    }
    const zn2 = pickFirstPresent(c, ZN2_SALTS);
    if (zn2) {
      const take = Math.min(nCarb, zn2.mmol);
      subAq(c, 'na2co3', take);
      subAq(c, zn2.id, take);
      addSolidMmol(c, 'znoh2', take);
      addGas(c, 'co2', take);
      addAq(c, zn2.id === 'znso4' ? 'na2so4' : 'nacl', take);
      return {
        step: {
          reactionId: `na2co3-${zn2.id}`,
          triggerLabel: trigger,
          equation: `Na₂CO₃ + ${saltFormula(zn2.id)} + H₂O → kết tủa trắng Zn(OH)₂↓ + CO₂↑`,
          observation: 'Xuất hiện kết tủa trắng và bọt khí CO₂↑.',
          productsSummary: 'Kết tủa trắng Zn(OH)₂↓ + khí CO₂↑',
          thermal: 'không đổi rõ rệt',
          gas: 'co2',
        },
      };
    }
  }

  // 2g. CaCO3 / Na2CO3 / NaHCO3 / Na2SO3 / NaHSO3 + Axit -> khí CO2↑ hoặc SO2↑
  if (acid) {
    const carbSolid = (c.solidsG['caco3'] ?? 0) > 0.005 ? 'caco3' : (c.solidsG['caco3-ppt'] ?? 0) > 0.005 ? 'caco3-ppt' : null;
    if (carbSolid) {
      const nCarb = solidMmol(c, carbSolid);
      const hTaken = Math.min(acid.hEq, 2 * nCarb);
      const reacted = hTaken / 2;
      subSolidMmol(c, carbSolid, reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      addGas(c, 'co2', reacted);
      if (acid.id === 'h2so4') {
        addSolidMmol(c, 'caso4', reacted);
        return {
          step: {
            reactionId: 'caco3-h2so4',
            triggerLabel: trigger,
            equation: 'CaCO₃ + H₂SO₄ → CaSO₄↓ + CO₂↑ + H₂O',
            observation: 'Ban đầu sủi bọt khí CO₂↑, sau đó chậm dần và dừng lại do lớp CaSO₄ ít tan bao bọc bề mặt.',
            productsSummary: 'CaSO₄↓ trắng + khí CO₂↑',
            thermal: 'không đổi rõ rệt',
            gas: 'co2',
          },
        };
      }
      addAq(c, 'cacl2', reacted);
      return {
        step: {
          reactionId: `caco3-${acid.id}`,
          triggerLabel: trigger,
          equation: `CaCO₃ + 2${acid.formula} → Ca²⁺ + CO₂↑ + H₂O`,
          observation: 'Đá vôi CaCO₃ tan dần, sủi bọt khí CO₂↑ rất mạnh, dung dịch không màu.',
          productsSummary: 'Dung dịch muối Ca²⁺ + khí CO₂↑',
          thermal: 'không đổi rõ rệt',
          gas: 'co2',
        },
      };
    }

    if ((c.aqueousMmol['na2co3'] ?? 0) > 0.005) {
      const n = c.aqueousMmol['na2co3'] ?? 0;
      const hTaken = Math.min(acid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subAq(c, 'na2co3', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      addGas(c, 'co2', reacted);
      addAq(c, saltIdForMetalAndAnion('na', anionForAcid(acid.id)), reacted);
      return {
        step: {
          reactionId: `na2co3-${acid.id}`,
          triggerLabel: trigger,
          equation: `Na₂CO₃ + 2${acid.formula} → 2Na⁺ + CO₂↑ + H₂O`,
          observation: 'Dung dịch Na₂CO₃ sủi bọt khí không màu CO₂↑ mạnh.',
          productsSummary: 'Muối Na⁺ + khí CO₂↑',
          thermal: 'không đổi rõ rệt',
          gas: 'co2',
        },
      };
    }
    if ((c.aqueousMmol['nahco3'] ?? 0) > 0.005) {
      const n = c.aqueousMmol['nahco3'] ?? 0;
      const hTaken = Math.min(acid.hEq, n);
      subAq(c, 'nahco3', hTaken);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      addGas(c, 'co2', hTaken);
      addAq(c, saltIdForMetalAndAnion('na', anionForAcid(acid.id)), hTaken);
      return {
        step: {
          reactionId: `nahco3-${acid.id}`,
          triggerLabel: trigger,
          equation: `NaHCO₃ + ${acid.formula} → Na⁺ + CO₂↑ + H₂O`,
          observation: 'Dung dịch NaHCO₃ sủi bọt khí CO₂↑ rất nhanh.',
          productsSummary: 'Muối Na⁺ + khí CO₂↑',
          thermal: 'không đổi rõ rệt',
          gas: 'co2',
        },
      };
    }
    if ((c.aqueousMmol['na2so3'] ?? 0) > 0.005) {
      const n = c.aqueousMmol['na2so3'] ?? 0;
      const hTaken = Math.min(acid.hEq, 2 * n);
      const reacted = hTaken / 2;
      subAq(c, 'na2so3', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      addGas(c, 'so2', reacted);
      addAq(c, saltIdForMetalAndAnion('na', anionForAcid(acid.id)), reacted);
      return {
        step: {
          reactionId: `na2so3-${acid.id}`,
          triggerLabel: trigger,
          equation: `Na₂SO₃ + 2${acid.formula} → 2Na⁺ + SO₂↑ + H₂O`,
          observation: 'Sủi bọt khí không màu mùi hắc (SO₂ — khí độc).',
          productsSummary: 'Muối Na⁺ + khí SO₂↑',
          thermal: 'không đổi rõ rệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
  }

  return null;
}

function runPriorityRedox(
  c: VesselContentsState,
  env: CascadeEnvironment,
  priorStepIds: ReadonlySet<string>,
): SingleStepOutcome | null {
  const trigger = env.triggerLabel ?? 'Thêm chất';
  const heated = !!env.heated;
  const hasWater = c.waterMl > 0.3;

  // 3a. Fe(OH)2 tự chuyển sang Fe(OH)3 ngoài không khí (3–5s) — Part C §D.1
  if (env.airOxidation && (c.solidsG['feoh2'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'feoh2');
    subSolidMmol(c, 'feoh2', n);
    addSolidMmol(c, 'feoh3', n);
    return {
      step: {
        reactionId: 'feoh2-air-oxidation',
        triggerLabel: 'Oxi hóa ngoài không khí',
        equation: '4Fe(OH)₂ + O₂ + 2H₂O → 4Fe(OH)₃↓',
        observation: 'Kết tủa trắng xanh Fe(OH)₂ tiếp xúc với O₂ trong không khí chuyển dần sang màu nâu đỏ Fe(OH)₃.',
        productsSummary: 'Kết tủa nâu đỏ Fe(OH)₃↓',
        thermal: 'không đổi rõ rệt',
        gas: 'none',
      },
    };
  }

  // 3b. Tổ hợp ion H⁺ + NO₃⁻ (từ HNO₃ hoặc HCl/H₂SO₄ cùng muối NO₃⁻) — Part C §D.1 & §G.1
  const hTotal = totalAcidHEqMmol(c);
  const no3Total = totalNitrateIonMmol(c);
  if (hTotal > 0.01 && no3Total > 0.01) {
    // Fe2+ + H+ + NO3- -> Fe3+ + NO↑
    const fe2 = pickFirstPresent(c, FE2_SALTS);
    if (fe2) {
      const nFe2 = fe2.mmol;
      const extent = Math.min(nFe2 / 3, hTotal / 4, no3Total);
      if (extent > 0.002) {
        subAq(c, fe2.id, 3 * extent);
        consumeAcidHEq(c, 4 * extent);
        consumeNitrateIon(c, extent);
        addAq(c, 'fe-no3-3', 3 * extent);
        addGas(c, 'no', extent);
        return {
          step: {
            reactionId: 'fe2-h-no3',
            triggerLabel: trigger,
            equation: '3Fe²⁺ + 4H⁺ + NO₃⁻ → 3Fe³⁺ + NO↑ + 2H₂O',
            observation: 'Dung dịch từ xanh lục nhạt chuyển sang vàng nâu (Fe³⁺), sủi bọt khí không màu NO hóa nâu đỏ (NO₂) ở miệng bình.',
            productsSummary: 'Dung dịch Fe³⁺ (vàng nâu) + khí NO↑→NO₂',
            thermal: 'tỏa nhiệt',
            gas: 'no-to-no2',
            toxicGas: 'NO/NO2',
            tempDeltaC: 4,
          },
        };
      }
    }

    // Cu + H+ + NO3-
    if ((c.solidsG['cu'] ?? 0) > 0.005) {
      const nCu = solidMmol(c, 'cu');
      const extent = Math.min(nCu / 3, hTotal / 8, no3Total / 2);
      if (extent > 0.002) {
        subSolidMmol(c, 'cu', 3 * extent);
        consumeAcidHEq(c, 8 * extent);
        consumeNitrateIon(c, 2 * extent);
        addAq(c, 'cu-no3-2', 3 * extent);
        addGas(c, 'no', 2 * extent);
        return {
          step: {
            reactionId: 'cu-hno3',
            triggerLabel: trigger,
            equation: '3Cu + 8H⁺ + 2NO₃⁻ → 3Cu²⁺ + 2NO↑ + 4H₂O',
            observation: 'Đồng tan dần trong môi trường H⁺ + NO₃⁻, dung dịch chuyển xanh lam, sủi khí NO hóa nâu đỏ NO₂ ngoài không khí.',
            productsSummary: 'Dung dịch Cu²⁺ (xanh lam) + khí NO↑→NO₂',
            thermal: 'tỏa nhiệt',
            gas: 'no-to-no2',
            toxicGas: 'NO/NO2',
            tempDeltaC: 6,
          },
        };
      }
    }

    // Ag + H+ + NO3-
    if ((c.solidsG['ag'] ?? 0) > 0.005) {
      const nAg = solidMmol(c, 'ag');
      const extent = Math.min(nAg / 3, hTotal / 4, no3Total);
      if (extent > 0.002) {
        subSolidMmol(c, 'ag', 3 * extent);
        consumeAcidHEq(c, 4 * extent);
        consumeNitrateIon(c, extent);
        addAq(c, 'agno3', 3 * extent);
        addGas(c, 'no', extent);
        return {
          step: {
            reactionId: 'ag-hno3',
            triggerLabel: trigger,
            equation: '3Ag + 4H⁺ + NO₃⁻ → 3Ag⁺ + NO↑ + 2H₂O',
            observation: 'Bạc tan dần, dung dịch không màu, sủi khí không màu NO hóa nâu đỏ (NO₂) khi gặp không khí.',
            productsSummary: 'Dung dịch AgNO₃ + khí NO↑→NO₂',
            thermal: 'tỏa nhiệt',
            gas: 'no-to-no2',
            toxicGas: 'NO/NO2',
            tempDeltaC: 4,
          },
        };
      }
    }

    // Fe + H+ + NO3- (KHÔNG tạo H2)
    if ((c.solidsG['fe'] ?? 0) > 0.005) {
      const nFe = solidMmol(c, 'fe');
      const extent = Math.min(nFe, hTotal / 4, no3Total);
      if (extent > 0.002) {
        subSolidMmol(c, 'fe', extent);
        consumeAcidHEq(c, 4 * extent);
        consumeNitrateIon(c, extent);
        addAq(c, 'fe-no3-3', extent);
        addGas(c, 'no', extent);
        return {
          step: {
            reactionId: 'fe-hno3',
            triggerLabel: trigger,
            equation: 'Fe + 4H⁺ + NO₃⁻ → Fe³⁺ + NO↑ + 2H₂O',
            observation: 'Sắt tan (KHÔNG tạo H₂), tạo dung dịch vàng nâu Fe³⁺ và khí NO hóa nâu đỏ (nếu Fe dư sẽ khử tiếp về Fe²⁺).',
            productsSummary: 'Dung dịch Fe³⁺ (vàng nâu) + khí NO↑→NO₂',
            thermal: 'tỏa nhiệt',
            gas: 'no-to-no2',
            toxicGas: 'NO/NO2',
            tempDeltaC: 8,
          },
        };
      }
    }

    // Zn + H+ + NO3- (KHÔNG tạo H2)
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const nZn = solidMmol(c, 'zn');
      const extent = Math.min(nZn / 3, hTotal / 8, no3Total / 2);
      if (extent > 0.002) {
        subSolidMmol(c, 'zn', 3 * extent);
        consumeAcidHEq(c, 8 * extent);
        consumeNitrateIon(c, 2 * extent);
        addAq(c, 'zn-no3-2', 3 * extent);
        addGas(c, 'no', 2 * extent);
        return {
          step: {
            reactionId: 'zn-hno3',
            triggerLabel: trigger,
            equation: '3Zn + 8H⁺ + 2NO₃⁻ → 3Zn²⁺ + 2NO↑ + 4H₂O',
            observation: 'Kẽm tan (KHÔNG tạo H₂), tạo dung dịch không màu Zn²⁺ và khí không màu NO hóa nâu đỏ ngoài không khí.',
            productsSummary: 'Dung dịch Zn²⁺ + khí NO↑→NO₂',
            thermal: 'tỏa nhiệt',
            gas: 'no-to-no2',
            toxicGas: 'NO/NO2',
            tempDeltaC: 8,
          },
        };
      }
    }

    // CuS / FeS / ZnS + HNO3 (oxi hóa sunfua)
    for (const sulf of ['cus', 'fes', 'zns'] as const) {
      if ((c.solidsG[sulf] ?? 0) > 0.005) {
        const n = solidMmol(c, sulf);
        const take = Math.min(n, no3Total / 2, hTotal / 4);
        if (take > 0.002) {
          subSolidMmol(c, sulf, take);
          consumeAcidHEq(c, 4 * take);
          consumeNitrateIon(c, 2 * take);
          addAq(c, sulf === 'cus' ? 'cu-no3-2' : sulf === 'fes' ? 'fe-no3-3' : 'zn-no3-2', take);
          addSolidMmol(c, 's-precip', take);
          addGas(c, 'no', take);
          return {
            step: {
              reactionId: `${sulf}-hno3`,
              triggerLabel: trigger,
              equation: `${sulf.toUpperCase()} + HNO₃ → muối nitrat + S↓ + NO↑ + H₂O`,
              observation: 'Muối sunfua bị HNO₃ oxi hóa tan hết, giải phóng khí NO hóa nâu đỏ và tạo dung dịch muối tương ứng.',
              productsSummary: 'Dung dịch muối nitrat + khí NO↑→NO₂',
              thermal: 'tỏa nhiệt',
              gas: 'no-to-no2',
              toxicGas: 'NO/NO2',
              tempDeltaC: 5,
            },
          };
        }
      }
    }
  }

  // 3c. H2SO4 đặc nóng (với Cu, Fe, Zn, S, P, CuS, FeS, ZnS)
  if (c.h2so4Concentrated && (c.aqueousMmol['h2so4'] ?? 0) > 0.005) {
    const nH2so4 = c.aqueousMmol['h2so4'] ?? 0;
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'zn'), nH2so4 / 2);
      subSolidMmol(c, 'zn', take);
      subAq(c, 'h2so4', 2 * take);
      addAq(c, 'znso4', take);
      addGas(c, 'so2', take);
      return {
        step: {
          reactionId: 'zn-h2so4-conc',
          triggerLabel: trigger,
          equation: 'Zn + 2H₂SO₄ (đặc) → ZnSO₄ + SO₂↑ + 2H₂O',
          observation: 'Kẽm tan nhanh trong H₂SO₄ đặc, sủi khí mùi hắc SO₂ (có thể kèm vẩn S/H₂S khi đun), dung dịch không màu.',
          productsSummary: 'Dung dịch ZnSO₄ + khí SO₂↑',
          thermal: 'tỏa nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
          tempDeltaC: 20,
        },
      };
    }
    if (heated && (c.solidsG['cu'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'cu'), nH2so4 / 2);
      subSolidMmol(c, 'cu', take);
      subAq(c, 'h2so4', 2 * take);
      addAq(c, 'cuso4', take);
      addGas(c, 'so2', take);
      return {
        step: {
          reactionId: 'cu-h2so4-conc',
          triggerLabel: trigger,
          equation: 'Cu + 2H₂SO₄ (đặc) —(t°)→ CuSO₄ + SO₂↑ + 2H₂O',
          observation: 'Khi đun nóng, dây đồng tan dần, sủi khí mùi hắc SO₂↑, dung dịch chuyển xanh lam (CuSO₄).',
          productsSummary: 'Dung dịch CuSO₄ (xanh lam) + khí SO₂↑',
          thermal: 'thu nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
    if (heated && (c.solidsG['fe'] ?? 0) > 0.005) {
      const nFe = solidMmol(c, 'fe');
      const takeFe = Math.min(nFe, nH2so4 / 3);
      subSolidMmol(c, 'fe', takeFe);
      subAq(c, 'h2so4', 3 * takeFe);
      addAq(c, 'fe2-so4-3', takeFe / 2);
      addGas(c, 'so2', 1.5 * takeFe);
      return {
        step: {
          reactionId: 'fe-h2so4-conc',
          triggerLabel: trigger,
          equation: '2Fe + 6H₂SO₄ (đặc) —(t°)→ Fe₂(SO₄)₃ + 3SO₂↑ + 6H₂O',
          observation: 'Đun nóng phá màng thụ động của Fe: sủi khí SO₂↑ mùi hắc, tạo dung dịch vàng nâu Fe₂(SO₄)₃.',
          productsSummary: 'Dung dịch Fe₂(SO₄)₃ + khí SO₂↑',
          thermal: 'thu nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
    if (heated && (c.solidsG['s'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 's'), nH2so4 / 2);
      subSolidMmol(c, 's', take);
      subAq(c, 'h2so4', 2 * take);
      addGas(c, 'so2', 3 * take);
      return {
        step: {
          reactionId: 's-h2so4-conc',
          triggerLabel: trigger,
          equation: 'S + 2H₂SO₄ (đặc) —(t°)→ 3SO₂↑ + 2H₂O',
          observation: 'Khi đun nóng với H₂SO₄ đặc, bột S tan dần và sủi nhiều khí SO₂↑ mùi hắc.',
          productsSummary: 'Khí SO₂↑',
          thermal: 'thu nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
    if (heated && (c.solidsG['p'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'p'), (2 / 5) * nH2so4);
      subSolidMmol(c, 'p', take);
      subAq(c, 'h2so4', (5 / 2) * take);
      addAq(c, 'h3po4', take);
      addGas(c, 'so2', (5 / 2) * take);
      return {
        step: {
          reactionId: 'p-h2so4-conc',
          triggerLabel: trigger,
          equation: '2P + 5H₂SO₄ (đặc) —(t°)→ 2H₃PO₄ + 5SO₂↑ + 2H₂O',
          observation: 'Khi đun nóng với H₂SO₄ đặc, bột P đỏ tan dần, tạo dung dịch H₃PO₄ và sủi khí SO₂↑ mùi hắc.',
          productsSummary: 'Dung dịch H₃PO₄ + khí SO₂↑',
          thermal: 'thu nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
    if (heated && (c.solidsG['cus'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'cus'), nH2so4 / 4);
      subSolidMmol(c, 'cus', take);
      subAq(c, 'h2so4', 4 * take);
      addAq(c, 'cuso4', take);
      addGas(c, 'so2', 4 * take);
      return {
        step: {
          reactionId: 'cus-h2so4-conc',
          triggerLabel: trigger,
          equation: 'CuS + 4H₂SO₄ (đặc) —(t°)→ CuSO₄ + 4SO₂↑ + 4H₂O',
          observation: 'Rắn đen CuS tan trong H₂SO₄ đặc nóng, sủi khí SO₂↑ và tạo dung dịch xanh lam CuSO₄.',
          productsSummary: 'Dung dịch CuSO₄ + khí SO₂↑',
          thermal: 'thu nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
    if (heated && (c.solidsG['fes'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'fes'), nH2so4 / 5);
      subSolidMmol(c, 'fes', take);
      subAq(c, 'h2so4', 5 * take);
      addAq(c, 'fe2-so4-3', take / 2);
      addGas(c, 'so2', 4.5 * take);
      return {
        step: {
          reactionId: 'fes-h2so4-conc',
          triggerLabel: trigger,
          equation: '2FeS + 10H₂SO₄ (đặc) —(t°)→ Fe₂(SO₄)₃ + 9SO₂↑ + 10H₂O',
          observation: 'Rắn đen FeS tan hết trong H₂SO₄ đặc nóng, sủi khí SO₂↑ mùi hắc và tạo dung dịch vàng nâu Fe₂(SO₄)₃.',
          productsSummary: 'Dung dịch Fe₂(SO₄)₃ (vàng nâu) + khí SO₂↑',
          thermal: 'thu nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
    if (heated && (c.solidsG['zns'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'zns'), nH2so4 / 4);
      subSolidMmol(c, 'zns', take);
      subAq(c, 'h2so4', 4 * take);
      addAq(c, 'znso4', take);
      addGas(c, 'so2', 4 * take);
      return {
        step: {
          reactionId: 'zns-h2so4-conc',
          triggerLabel: trigger,
          equation: 'ZnS + 4H₂SO₄ (đặc) —(t°)→ ZnSO₄ + 4SO₂↑ + 4H₂O',
          observation: 'Rắn trắng xám ZnS tan trong H₂SO₄ đặc nóng, giải phóng khí mùi hắc SO₂↑.',
          productsSummary: 'Dung dịch ZnSO₄ + khí SO₂↑',
          thermal: 'thu nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
        },
      };
    }
  }

  // 3d. SO2 / H2S + Br2 hoặc H2S + SO2 hoặc H2S + Fe3+ (Part C §B.3, B.4)
  if ((c.aqueousMmol['br2'] ?? 0) > 0.005) {
    const nBr2 = c.aqueousMmol['br2'] ?? 0;
    if ((c.gasesMmol['so2'] ?? 0) > 0.005) {
      const take = Math.min(nBr2, c.gasesMmol['so2'] ?? 0);
      subGas(c, 'so2', take);
      subAq(c, 'br2', take);
      addAq(c, 'h2so4', take);
      addAq(c, 'hbr', 2 * take);
      return {
        step: {
          reactionId: 'so2-br2',
          triggerLabel: trigger,
          equation: 'SO₂ + Br₂ + 2H₂O → H₂SO₄ + 2HBr',
          observation: 'Khí SO₂ làm mất màu nâu đỏ của nước bromine rất nhanh, tạo dung dịch axit không màu.',
          productsSummary: 'Dung dịch H₂SO₄ + HBr',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 4,
        },
      };
    }
    if ((c.gasesMmol['h2s'] ?? 0) > 0.005) {
      const nH2s = c.gasesMmol['h2s'] ?? 0;
      if (nBr2 >= 4 * nH2s) {
        subGas(c, 'h2s', nH2s);
        subAq(c, 'br2', 4 * nH2s);
        addAq(c, 'h2so4', nH2s);
        addAq(c, 'hbr', 8 * nH2s);
        return {
          step: {
            reactionId: 'h2s-br2',
            triggerLabel: trigger,
            equation: 'H₂S + 4Br₂ + 4H₂O → H₂SO₄ + 8HBr',
            observation: 'Khí H₂S làm mất màu nước bromine rất nhanh.',
            productsSummary: 'Dung dịch H₂SO₄ + HBr',
            thermal: 'tỏa nhiệt',
            gas: 'none',
            tempDeltaC: 4,
          },
        };
      }
      const take = Math.min(nBr2, nH2s);
      subGas(c, 'h2s', take);
      subAq(c, 'br2', take);
      addSolidMmol(c, 's-precip', take);
      addAq(c, 'hbr', 2 * take);
      return {
        step: {
          reactionId: 'h2s-br2-s',
          triggerLabel: trigger,
          equation: 'H₂S + Br₂ → S↓ + 2HBr',
          observation: 'Nước bromine mất màu nâu đỏ, xuất hiện vẩn đục vàng lưu huỳnh S↓.',
          productsSummary: 'Kết tủa vàng S↓ + HBr',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 3,
        },
      };
    }
  }

  if ((c.gasesMmol['h2s'] ?? 0) > 0.005 && (c.gasesMmol['so2'] ?? 0) > 0.005) {
    const extent = Math.min((c.gasesMmol['h2s'] ?? 0) / 2, c.gasesMmol['so2'] ?? 0);
    subGas(c, 'h2s', 2 * extent);
    subGas(c, 'so2', extent);
    addSolidMmol(c, 's-precip', 3 * extent);
    return {
      step: {
        reactionId: 'h2s-so2',
        triggerLabel: trigger,
        equation: '2H₂S + SO₂ → 3S↓ + 2H₂O',
        observation: 'Hai khí H₂S và SO₂ gặp nhau tạo lớp bột lưu huỳnh màu vàng bám thành bình.',
        productsSummary: 'Bột vàng S↓',
        thermal: 'tỏa nhiệt',
        gas: 'none',
      },
    };
  }

  // 3e. Fe2+ + Ag+ / Br2 và H2S + Fe3+ (Part C §D.1, §B.4)
  const fe2 = pickFirstPresent(c, FE2_SALTS);
  if (fe2 && (c.aqueousMmol['agno3'] ?? 0) > 0.005) {
    const take = Math.min(fe2.mmol, c.aqueousMmol['agno3'] ?? 0);
    subAq(c, fe2.id, take);
    subAq(c, 'agno3', take);
    addSolidMmol(c, 'ag', take);
    addAq(c, 'fe-no3-3', take);
    return {
      step: {
        reactionId: 'fe2-agno3',
        triggerLabel: trigger,
        equation: 'Fe²⁺ + Ag⁺ → Fe³⁺ + Ag↓',
        observation: 'Xuất hiện kết tủa trắng bạc Ag↓, dung dịch xanh lục nhạt chuyển sang vàng nâu Fe³⁺.',
        productsSummary: 'Kết tủa Ag↓ + dd Fe³⁺ (vàng nâu)',
        thermal: 'không đổi rõ rệt',
        gas: 'none',
      },
    };
  }
  if (fe2 && (c.aqueousMmol['br2'] ?? 0) > 0.005) {
    const takeFe = Math.min(fe2.mmol, (c.aqueousMmol['br2'] ?? 0) * 2);
    subAq(c, fe2.id, takeFe);
    subAq(c, 'br2', takeFe / 2);
    addAq(c, 'febr3', takeFe);
    return {
      step: {
        reactionId: 'fe2-br2',
        triggerLabel: trigger,
        equation: '2Fe²⁺ + Br₂ → 2Fe³⁺ + 2Br⁻',
        observation: 'Nước bromine mất màu nâu đỏ, dung dịch chuyển sang màu vàng nâu đặc trưng của Fe³⁺.',
        productsSummary: 'Dung dịch muối Fe³⁺ (vàng nâu)',
        thermal: 'tỏa nhiệt',
        gas: 'none',
        tempDeltaC: 3,
      },
    };
  }

  const fe3 = pickFirstPresent(c, FE3_SALTS);
  if (fe3) {
    const fePerMol = fe3.id === 'fe2-so4-3' ? 2 : 1;
    const nFe3 = fe3.mmol * fePerMol;
    if ((c.gasesMmol['h2s'] ?? 0) > 0.005) {
      const takeH2s = Math.min(c.gasesMmol['h2s'] ?? 0, nFe3 / 2);
      subGas(c, 'h2s', takeH2s);
      subAq(c, fe3.id, (2 * takeH2s) / fePerMol);
      addAq(c, 'fecl2', 2 * takeH2s);
      addSolidMmol(c, 's-precip', takeH2s);
      addAq(c, 'hcl', 2 * takeH2s);
      return {
        step: {
          reactionId: 'h2s-fe3',
          triggerLabel: trigger,
          equation: 'H₂S + 2Fe³⁺ → 2Fe²⁺ + S↓ + 2H⁺',
          observation: 'Khí H₂S khử dung dịch vàng nâu Fe³⁺ về xanh lục nhạt Fe²⁺ kèm vẩn đục vàng S↓.',
          productsSummary: 'Dung dịch Fe²⁺ (xanh lục nhạt) + S↓ vàng',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['fe'] ?? 0) > 0.005) {
      const nFeMetal = solidMmol(c, 'fe');
      const reactedMetal = Math.min(nFeMetal, nFe3 / 2);
      subSolidMmol(c, 'fe', reactedMetal);
      subAq(c, fe3.id, (2 * reactedMetal) / fePerMol);
      const fe2Id = fe3.id === 'fecl3' ? 'fecl2' : fe3.id === 'febr3' ? 'febr2' : fe3.id === 'fe2-so4-3' ? 'feso4' : 'fe-no3-2';
      addAq(c, fe2Id, 3 * reactedMetal);
      return {
        step: {
          reactionId: 'fe3-fe',
          triggerLabel: trigger,
          equation: '2Fe³⁺ + Fe → 3Fe²⁺',
          observation: 'Sắt tan, khử Fe³⁺ nên dung dịch vàng nâu chuyển về màu xanh lục nhạt (Fe²⁺).',
          productsSummary: `Dung dịch ${saltFormula(fe2Id)} (xanh lục nhạt)`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['cu'] ?? 0) > 0.005) {
      const nCu = solidMmol(c, 'cu');
      const reactedCu = Math.min(nCu, nFe3 / 2);
      subSolidMmol(c, 'cu', reactedCu);
      subAq(c, fe3.id, (2 * reactedCu) / fePerMol);
      const fe2Id = fe3.id === 'fecl3' ? 'fecl2' : fe3.id === 'febr3' ? 'febr2' : fe3.id === 'fe2-so4-3' ? 'feso4' : 'fe-no3-2';
      const cu2Id = fe3.id === 'fecl3' ? 'cucl2' : fe3.id === 'febr3' ? 'cubr2' : fe3.id === 'fe2-so4-3' ? 'cuso4' : 'cu-no3-2';
      addAq(c, fe2Id, 2 * reactedCu);
      addAq(c, cu2Id, reactedCu);
      return {
        step: {
          reactionId: 'fe3-cu',
          triggerLabel: trigger,
          equation: '2Fe³⁺ + Cu → 2Fe²⁺ + Cu²⁺',
          observation: 'Đồng tan, khử Fe³⁺ làm dung dịch vàng nâu chuyển sang màu xanh lục / xanh lam.',
          productsSummary: `${saltFormula(fe2Id)} + ${saltFormula(cu2Id)}`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const nZn = solidMmol(c, 'zn');
      const reactedZn = Math.min(nZn, nFe3 / 2);
      subSolidMmol(c, 'zn', reactedZn);
      subAq(c, fe3.id, (2 * reactedZn) / fePerMol);
      const fe2Id = fe3.id === 'fecl3' ? 'fecl2' : fe3.id === 'febr3' ? 'febr2' : fe3.id === 'fe2-so4-3' ? 'feso4' : 'fe-no3-2';
      const zn2Id = fe3.id === 'fecl3' ? 'zncl2' : fe3.id === 'febr3' ? 'znbr2' : fe3.id === 'fe2-so4-3' ? 'znso4' : 'zn-no3-2';
      addAq(c, fe2Id, 2 * reactedZn);
      addAq(c, zn2Id, reactedZn);
      return {
        step: {
          reactionId: 'fe3-zn-stage1',
          triggerLabel: trigger,
          equation: '2Fe³⁺ + Zn → 2Fe²⁺ + Zn²⁺',
          observation: 'Giai đoạn 1: Kẽm khử Fe³⁺ vàng nâu về Fe²⁺ xanh lục nhạt (nếu Zn dư sẽ đẩy tiếp Fe↓ ở bước sau).',
          productsSummary: `${saltFormula(fe2Id)} + ${saltFormula(zn2Id)}`,
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 3,
        },
      };
    }
  }

  // 3f. Fe + AgNO3 (đủ 3 trường hợp k <= 2, 2 < k < 3, k >= 3 — Part A)
  if ((c.solidsG['fe'] ?? 0) > 0.005 && (c.aqueousMmol['agno3'] ?? 0) > 0.005) {
    const nFe = solidMmol(c, 'fe');
    const nAg = c.aqueousMmol['agno3'] ?? 0;
    const stoich = resolveFeAgNO3Stoichiometry({
      ironMassG: (nFe / 1000) * 56,
      agNO3Mmol: nAg,
      ratioMode: 'auto',
    });
    const reactedFe = Math.min(nFe, stoich.reactedFeMol * 1000);
    const reactedAg = Math.min(nAg, Math.max(0, stoich.nAgNO3Mol - stoich.excessAgNO3Mol) * 1000);
    const fe2Formed = stoich.feNO32Mol * 1000;
    const fe3Formed = stoich.feNO33Mol * 1000;
    const agFormed = stoich.agMol * 1000;
    subSolidMmol(c, 'fe', reactedFe);
    subAq(c, 'agno3', reactedAg);
    if (fe2Formed > 0.001) addAq(c, 'fe-no3-2', fe2Formed);
    if (fe3Formed > 0.001) addAq(c, 'fe-no3-3', fe3Formed);
    addSolidMmol(c, 'ag', agFormed);
    return {
      step: {
        reactionId: 'fe-agno3',
        triggerLabel: trigger,
        equation: stoich.equationDisplay,
        observation: stoich.phenomenonVi,
        explanation: stoich.explanationVi,
        productsSummary: stoich.productsListVi.join(', '),
        ratioStatus: stoich.statusLabelVi,
        thermal: 'không đổi rõ rệt',
        gas: 'none',
      },
    };
  }

  // Cu + AgNO3 / Zn + AgNO3
  if ((c.aqueousMmol['agno3'] ?? 0) > 0.005) {
    const nAg = c.aqueousMmol['agno3'] ?? 0;
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const reactedZn = Math.min(solidMmol(c, 'zn'), nAg / 2);
      subSolidMmol(c, 'zn', reactedZn);
      subAq(c, 'agno3', 2 * reactedZn);
      addAq(c, 'zn-no3-2', reactedZn);
      addSolidMmol(c, 'ag', 2 * reactedZn);
      return {
        step: {
          reactionId: 'zn-agno3',
          triggerLabel: trigger,
          equation: 'Zn + 2AgNO₃ → Zn(NO₃)₂ + 2Ag↓',
          observation: 'Viên kẽm tan dần, lớp bạc trắng ánh kim bám lên kẽm và lắng đáy; dung dịch vẫn không màu.',
          productsSummary: 'Dung dịch Zn(NO₃)₂ + kết tủa Ag↓',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 3,
        },
      };
    }
    if ((c.solidsG['cu'] ?? 0) > 0.005) {
      const reactedCu = Math.min(solidMmol(c, 'cu'), nAg / 2);
      subSolidMmol(c, 'cu', reactedCu);
      subAq(c, 'agno3', 2 * reactedCu);
      addAq(c, 'cu-no3-2', reactedCu);
      addSolidMmol(c, 'ag', 2 * reactedCu);
      return {
        step: {
          reactionId: 'cu-agno3',
          triggerLabel: trigger,
          equation: 'Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓',
          observation: 'Dây đồng tan dần, tinh thể bạc trắng ánh kim bám dày quanh đồng; dung dịch chuyển xanh lam (#1E88E5).',
          productsSummary: 'Dung dịch Cu(NO₃)₂ (xanh lam) + kết tủa Ag↓',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  // 3g. Zn / Fe đẩy Cu2+ -> Cu↓; Zn đẩy Fe2+ -> Fe↓
  const cu2 = pickFirstPresent(c, CU2_SALTS);
  if (cu2) {
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'zn'), cu2.mmol);
      subSolidMmol(c, 'zn', take);
      subAq(c, cu2.id, take);
      const znSalt = cu2.id === 'cuso4' ? 'znso4' : cu2.id === 'cucl2' ? 'zncl2' : cu2.id === 'cubr2' ? 'znbr2' : 'zn-no3-2';
      addAq(c, znSalt, take);
      addSolidMmol(c, 'cu', take);
      return {
        step: {
          reactionId: 'zn-cu2',
          triggerLabel: trigger,
          equation: `Zn + ${saltFormula(cu2.id)} → ${saltFormula(znSalt)} + Cu↓`,
          observation: 'Lớp kim loại đỏ nâu (Cu) bám lên kẽm, dung dịch xanh lam nhạt dần thành không màu.',
          productsSummary: `Dung dịch ${saltFormula(znSalt)} + Cu↓ đỏ nâu`,
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 2,
        },
      };
    }
    if ((c.solidsG['fe'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'fe'), cu2.mmol);
      subSolidMmol(c, 'fe', take);
      subAq(c, cu2.id, take);
      const feSalt = cu2.id === 'cuso4' ? 'feso4' : cu2.id === 'cucl2' ? 'fecl2' : cu2.id === 'cubr2' ? 'febr2' : 'fe-no3-2';
      addAq(c, feSalt, take);
      addSolidMmol(c, 'cu', take);
      return {
        step: {
          reactionId: 'fe-cu2',
          triggerLabel: trigger,
          equation: `Fe + ${saltFormula(cu2.id)} → ${saltFormula(feSalt)} + Cu↓`,
          observation: 'Lớp đồng màu đỏ nâu bám lên thanh sắt, dung dịch xanh lam chuyển sang xanh lục nhạt (Fe²⁺).',
          productsSummary: `Dung dịch ${saltFormula(feSalt)} + Cu↓ đỏ nâu`,
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
  }

  if (fe2 && (c.solidsG['zn'] ?? 0) > 0.005) {
    const take = Math.min(solidMmol(c, 'zn'), fe2.mmol);
    subSolidMmol(c, 'zn', take);
    subAq(c, fe2.id, take);
    const znSalt = fe2.id === 'feso4' ? 'znso4' : fe2.id === 'fecl2' ? 'zncl2' : fe2.id === 'febr2' ? 'znbr2' : 'zn-no3-2';
    addAq(c, znSalt, take);
    addSolidMmol(c, 'fe', take);
    return {
      step: {
        reactionId: 'zn-fe2',
        triggerLabel: trigger,
        equation: `Zn + ${saltFormula(fe2.id)} → ${saltFormula(znSalt)} + Fe↓`,
        observation: 'Kẽm đẩy sắt ra khỏi muối: lớp Fe xám đen bám lên kẽm, dung dịch xanh lục nhạt mất màu thành không màu.',
        productsSummary: `Dung dịch ${saltFormula(znSalt)} + Fe↓ xám đen`,
        thermal: 'không đổi rõ rệt',
        gas: 'none',
      },
    };
  }

  // 3h. Zn + dung dịch NaOH -> Na2[Zn(OH)4] + H2↑ (chỉ khi có nước / NaOH aq)
  if (hasWater && (c.solidsG['zn'] ?? 0) > 0.005 && (c.aqueousMmol['naoh'] ?? 0) > 0.005) {
    const nZn = solidMmol(c, 'zn');
    const nBase = c.aqueousMmol['naoh'] ?? 0;
    const take = Math.min(nZn, nBase / 2);
    subSolidMmol(c, 'zn', take);
    subAq(c, 'naoh', 2 * take);
    addAq(c, 'na2-zn-oh4', take);
    addGas(c, 'h2', take);
    return {
      step: {
        reactionId: 'zn-naoh-aq',
        triggerLabel: trigger,
        equation: 'Zn + 2NaOH + 2H₂O → Na₂[Zn(OH)₄] + H₂↑',
        observation: 'Viên kẽm tan dần và sủi bọt khí không màu H₂↑ (xảy ra nhanh hơn khi đun nóng), dung dịch trong suốt.',
        productsSummary: 'Dung dịch Na₂[Zn(OH)₄] + khí H₂↑',
        thermal: 'tỏa nhiệt',
        gas: 'h2',
        tempDeltaC: heated ? 10 : 5,
      },
    };
  }

  // 3i. Dung dịch Br2 + Fe / Zn / Cu / P / NaOH / S(t°)
  if ((c.aqueousMmol['br2'] ?? 0) > 0.005) {
    const nBr2 = c.aqueousMmol['br2'] ?? 0;
    if ((c.aqueousMmol['naoh'] ?? 0) > 0.005) {
      const nBase = c.aqueousMmol['naoh'] ?? 0;
      if (heated) {
        const takeBr = Math.min(nBr2, nBase / 2);
        subAq(c, 'br2', takeBr);
        subAq(c, 'naoh', 2 * takeBr);
        addAq(c, 'nabr', (5 / 3) * takeBr);
        addAq(c, 'nabro3', takeBr / 3);
        return {
          step: {
            reactionId: 'naoh-br2-heated',
            triggerLabel: trigger,
            equation: '3Br₂ + 6NaOH —(t°)→ 5NaBr + NaBrO₃ + 3H₂O',
            observation: 'Khi đun nóng, dung dịch bromine mất màu nâu đỏ tức thì thành trong suốt không màu.',
            productsSummary: 'Dung dịch NaBr + NaBrO₃',
            thermal: 'tỏa nhiệt',
            gas: 'none',
            tempDeltaC: 6,
          },
        };
      }
      const takeBr = Math.min(nBr2, nBase / 2);
      subAq(c, 'br2', takeBr);
      subAq(c, 'naoh', 2 * takeBr);
      addAq(c, 'nabr', takeBr);
      addAq(c, 'nabro', takeBr);
      return {
        step: {
          reactionId: 'naoh-br2',
          triggerLabel: trigger,
          equation: 'Br₂ + 2NaOH → NaBr + NaBrO + H₂O',
          observation: 'Dung dịch bromine mất màu nâu đỏ rất nhanh thành không màu, tỏa nhiệt.',
          productsSummary: 'Dung dịch NaBr + NaBrO',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 5,
        },
      };
    }
    if ((c.solidsG['fe'] ?? 0) > 0.005) {
      const nFe = solidMmol(c, 'fe');
      const kBr = nFe > 0 ? nBr2 / nFe : 0;
      if (kBr < 1) {
        const take = Math.min(nFe, nBr2);
        subSolidMmol(c, 'fe', take);
        subAq(c, 'br2', take);
        addAq(c, 'febr2', take);
        return {
          step: {
            reactionId: 'fe-br2',
            triggerLabel: trigger,
            equation: 'Fe + Br₂ → FeBr₂',
            observation: 'Fe dư làm mất màu nâu đỏ của nước bromine hoàn toàn, tạo dung dịch xanh lục nhạt FeBr₂.',
            productsSummary: 'Dung dịch FeBr₂ (xanh lục nhạt)',
            ratioStatus: 'Fe dư (n_Br₂ / n_Fe < 1)',
            thermal: 'tỏa nhiệt',
            gas: 'none',
            tempDeltaC: 4,
          },
        };
      }
      const takeFe = Math.min(nFe, (2 / 3) * nBr2);
      subSolidMmol(c, 'fe', takeFe);
      subAq(c, 'br2', 1.5 * takeFe);
      addAq(c, 'febr3', takeFe);
      return {
        step: {
          reactionId: 'fe-br2',
          triggerLabel: trigger,
          equation: '2Fe + 3Br₂ → 2FeBr₃',
          observation: 'Sắt tan, dung dịch chuyển sang màu vàng nâu (FeBr₃; còn ánh nâu đỏ nếu Br₂ dư nhiều).',
          productsSummary: 'Dung dịch FeBr₃ (vàng nâu)',
          ratioStatus: kBr > 1.55 ? 'Br₂ dư (tạo FeBr₃)' : 'Vừa đủ tạo FeBr₃',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 5,
        },
      };
    }
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'zn'), nBr2);
      subSolidMmol(c, 'zn', take);
      subAq(c, 'br2', take);
      addAq(c, 'znbr2', take);
      return {
        step: {
          reactionId: 'zn-br2',
          triggerLabel: trigger,
          equation: 'Zn + Br₂ → ZnBr₂',
          observation: 'Viên kẽm tan dần, dung dịch bromine nâu đỏ nhạt dần thành không màu, tỏa nhiệt nhẹ.',
          productsSummary: 'Dung dịch ZnBr₂',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 4,
        },
      };
    }
    if ((c.solidsG['cu'] ?? 0) > 0.005) {
      const take = Math.min(solidMmol(c, 'cu'), nBr2);
      subSolidMmol(c, 'cu', take);
      subAq(c, 'br2', take);
      addAq(c, 'cubr2', take);
      return {
        step: {
          reactionId: 'cu-br2',
          triggerLabel: trigger,
          equation: 'Cu + Br₂ → CuBr₂',
          observation: 'Dây đồng tan chậm, dung dịch mất màu nâu đỏ chuyển sang màu xanh lục / xanh lam (CuBr₂).',
          productsSummary: 'Dung dịch CuBr₂ (xanh lục / xanh lam)',
          thermal: 'không đổi rõ rệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['p'] ?? 0) > 0.005) {
      const takeP = Math.min(solidMmol(c, 'p'), (2 / 5) * nBr2);
      subSolidMmol(c, 'p', takeP);
      subAq(c, 'br2', 2.5 * takeP);
      addAq(c, 'h3po4', takeP);
      addAq(c, 'hbr', 5 * takeP);
      return {
        step: {
          reactionId: 'p-br2',
          triggerLabel: trigger,
          equation: '2P + 5Br₂ + 8H₂O → 2H₃PO₄ + 10HBr',
          observation: 'Bột P đỏ tan dần, dung dịch bromine nhạt dần rồi mất màu nâu đỏ, tỏa nhiệt nhẹ.',
          productsSummary: 'Dung dịch H₃PO₄ + HBr',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 6,
        },
      };
    }
    if (heated && (c.solidsG['s'] ?? 0) > 0.005) {
      const takeS = Math.min(solidMmol(c, 's'), nBr2 / 3);
      subSolidMmol(c, 's', takeS);
      subAq(c, 'br2', 3 * takeS);
      addAq(c, 'h2so4', takeS);
      addAq(c, 'hbr', 6 * takeS);
      return {
        step: {
          reactionId: 's-br2-heated',
          triggerLabel: trigger,
          equation: 'S + 3Br₂ + 4H₂O —(t°)→ H₂SO₄ + 6HBr',
          observation: 'Đun nóng lâu làm bột S tan chậm, màu nâu đỏ của nước brom nhạt dần.',
          productsSummary: 'Dung dịch H₂SO₄ + HBr',
          thermal: 'thu nhiệt',
          gas: 'none',
        },
      };
    }
  }

  // 3j. Khử oxit kim loại bằng khí H2 khi đun nóng (Part C §A.3) & Đốt H2 (§B.5)
  if (heated && (c.gasesMmol['h2'] ?? 0) > 0.005) {
    const nH2 = c.gasesMmol['h2'] ?? 0;
    if ((c.solidsG['cuo'] ?? 0) > 0.005) {
      const take = Math.min(nH2, solidMmol(c, 'cuo'));
      subGas(c, 'h2', take);
      subSolidMmol(c, 'cuo', take);
      addSolidMmol(c, 'cu', take);
      return {
        step: {
          reactionId: 'cuo-h2',
          triggerLabel: trigger,
          equation: 'CuO + H₂ —(t°)→ Cu + H₂O',
          observation: 'Dẫn khí H₂ qua CuO đen đun nóng: chất rắn chuyển sang màu đỏ đồng (Cu) và có hơi nước ngưng tụ.',
          productsSummary: 'Kim loại Cu (đỏ) + H₂O',
          thermal: 'tỏa nhiệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['fe3o4'] ?? 0) > 0.005) {
      const take = Math.min(nH2 / 4, solidMmol(c, 'fe3o4'));
      subGas(c, 'h2', 4 * take);
      subSolidMmol(c, 'fe3o4', take);
      addSolidMmol(c, 'fe', 3 * take);
      return {
        step: {
          reactionId: 'fe3o4-h2',
          triggerLabel: trigger,
          equation: 'Fe₃O₄ + 4H₂ —(t°)→ 3Fe + 4H₂O',
          observation: 'Fe₃O₄ nâu đen bị khí H₂ khử khi đun nóng thành kim loại Fe xám đen và hơi nước.',
          productsSummary: 'Kim loại Fe + H₂O',
          thermal: 'thu nhiệt',
          gas: 'none',
        },
      };
    }
    if ((c.solidsG['fe2o3'] ?? 0) > 0.005) {
      const take = Math.min(nH2 / 3, solidMmol(c, 'fe2o3'));
      subGas(c, 'h2', 3 * take);
      subSolidMmol(c, 'fe2o3', take);
      addSolidMmol(c, 'fe', 2 * take);
      return {
        step: {
          reactionId: 'fe2o3-h2',
          triggerLabel: trigger,
          equation: 'Fe₂O₃ + 3H₂ —(t°)→ 2Fe + 3H₂O',
          observation: 'Bột Fe₂O₃ đỏ nâu bị khí H₂ khử khi đun nóng thành Fe xám đen và hơi nước.',
          productsSummary: 'Kim loại Fe + H₂O',
          thermal: 'thu nhiệt',
          gas: 'none',
        },
      };
    }
    // Đốt khí H2 + O2 (chỉ khi đốt khí H2, không nổ khi đang khử oxit)
    const reducedThisTurn =
      priorStepIds.has('cuo-h2') ||
      priorStepIds.has('fe3o4-h2') ||
      priorStepIds.has('fe2o3-h2');
    if (!reducedThisTurn && Object.keys(c.solidsG).length === 0) {
      subGas(c, 'h2', nH2);
      return {
        step: {
          reactionId: 'h2-o2-burn',
          triggerLabel: trigger,
          equation: '2H₂ + O₂ —(t°)→ 2H₂O',
          observation: 'Khí H₂ cháy với ngọn lửa xanh nhạt, phát tiếng nổ nhỏ (nguy hiểm nổ mạnh nếu trộn sẵn tỉ lệ 2:1 với không khí).',
          productsSummary: 'Hơi nước H₂O',
          thermal: 'tỏa nhiệt',
          gas: 'h2-pop',
          tempDeltaC: 30,
        },
      };
    }
  }

  // 3k. Kim loại Fe / Zn + Axit thường không có tính oxi hóa (HCl, H2SO4 loãng, HBr, H3PO4) -> H2↑
  const acid = pickMainAcid(c);
  if (acid && acid.id !== 'hno3' && !(acid.id === 'h2so4' && c.h2so4Concentrated)) {
    const anion = anionForAcid(acid.id);
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const nZn = solidMmol(c, 'zn');
      const hTaken = Math.min(acid.hEq, 2 * nZn);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'zn', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const znSalt = saltIdForMetalAndAnion('zn', anion);
      addAq(c, znSalt, reacted);
      addGas(c, 'h2', reacted);
      return {
        step: {
          reactionId: `zn-${acid.id}`,
          triggerLabel: trigger,
          equation: `Zn + ${acid.id === 'h2so4' ? 'H₂SO₄' : `2${acid.formula}`} → ${saltFormula(znSalt)} + H₂↑`,
          observation: 'Viên kẽm tan nhanh, sủi bọt khí không màu H₂↑ rất mạnh, dung dịch không màu.',
          productsSummary: `Dung dịch ${saltFormula(znSalt)} + khí H₂↑`,
          thermal: 'tỏa nhiệt',
          gas: 'h2',
          tempDeltaC: 8,
        },
      };
    }
    if ((c.solidsG['fe'] ?? 0) > 0.005) {
      const nFe = solidMmol(c, 'fe');
      const hTaken = Math.min(acid.hEq, 2 * nFe);
      const reacted = hTaken / 2;
      subSolidMmol(c, 'fe', reacted);
      if (acid.id === 'h2so4') subAq(c, 'h2so4', hTaken / 2);
      else subAq(c, acid.id, hTaken);
      const feSalt = saltIdForMetalAndAnion('fe2', anion);
      addAq(c, feSalt, reacted);
      addGas(c, 'h2', reacted);
      return {
        step: {
          reactionId: `fe-${acid.id}`,
          triggerLabel: trigger,
          equation: `Fe + ${acid.id === 'h2so4' ? 'H₂SO₄' : `2${acid.formula}`} → ${saltFormula(feSalt)} + H₂↑`,
          observation: 'Thanh sắt tan dần, sủi bọt khí H₂↑ đều đặn, dung dịch chuyển sang màu xanh lục nhạt (Fe²⁺).',
          productsSummary: `Dung dịch ${saltFormula(feSalt)} (xanh lục nhạt) + khí H₂↑`,
          thermal: 'tỏa nhiệt',
          gas: 'h2',
          tempDeltaC: 6,
        },
      };
    }
  }

  return null;
}

function runPriorityThermalCombustion(
  c: VesselContentsState,
  env: CascadeEnvironment,
  priorStepIds: ReadonlySet<string>,
): SingleStepOutcome | null {
  if (!env.heated) return null;
  const trigger = env.triggerLabel ?? 'Đun nóng';
  const hasWater = c.waterMl > 0.3;
  const reducedThisTurn =
    priorStepIds.has('cuo-h2') ||
    priorStepIds.has('fe3o4-h2') ||
    priorStepIds.has('fe2o3-h2');

  // 4a. Nhiệt phân hidroxit & Ag2O (Part C §F.3 & §A.3)
  if ((c.solidsG['cuoh2'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'cuoh2');
    subSolidMmol(c, 'cuoh2', n);
    addSolidMmol(c, 'cuo', n);
    return {
      step: {
        reactionId: 'cuoh2-heated',
        triggerLabel: trigger,
        equation: 'Cu(OH)₂ —(t°)→ CuO↓ + H₂O',
        observation: 'Khi đun nóng, kết tủa xanh lam Cu(OH)₂ chuyển dần sang chất rắn màu đen (CuO).',
        productsSummary: 'Chất rắn đen CuO + H₂O',
        thermal: 'thu nhiệt',
        gas: 'none',
      },
    };
  }
  if ((c.solidsG['feoh3'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'feoh3');
    subSolidMmol(c, 'feoh3', n);
    addSolidMmol(c, 'fe2o3', n / 2);
    return {
      step: {
        reactionId: 'feoh3-heated',
        triggerLabel: trigger,
        equation: '2Fe(OH)₃ —(t°)→ Fe₂O₃ + 3H₂O',
        observation: 'Khi đun nóng, kết tủa nâu đỏ Fe(OH)₃ mất nước tạo bột Fe₂O₃ màu đỏ nâu thẫm.',
        productsSummary: 'Chất rắn đỏ nâu thẫm Fe₂O₃',
        thermal: 'thu nhiệt',
        gas: 'none',
      },
    };
  }
  if ((c.solidsG['feoh2'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'feoh2');
    subSolidMmol(c, 'feoh2', n);
    addSolidMmol(c, 'fe2o3', n / 2);
    return {
      step: {
        reactionId: 'feoh2-heated',
        triggerLabel: trigger,
        equation: '4Fe(OH)₂ + O₂ —(t°)→ 2Fe₂O₃ + 4H₂O',
        observation: 'Đun nóng Fe(OH)₂ trong không khí tạo bột Fe₂O₃ màu đỏ nâu thẫm.',
        productsSummary: 'Chất rắn đỏ nâu Fe₂O₃',
        thermal: 'thu nhiệt',
        gas: 'none',
      },
    };
  }
  if ((c.solidsG['znoh2'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'znoh2');
    subSolidMmol(c, 'znoh2', n);
    addSolidMmol(c, 'zno', n);
    return {
      step: {
        reactionId: 'znoh2-heated',
        triggerLabel: trigger,
        equation: 'Zn(OH)₂ —(t°)→ ZnO + H₂O',
        observation: 'Kết tủa trắng Zn(OH)₂ nhiệt phân tạo bột trắng ZnO.',
        productsSummary: 'Chất rắn trắng ZnO',
        thermal: 'thu nhiệt',
        gas: 'none',
      },
    };
  }
  if ((c.solidsG['ag2o'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'ag2o');
    subSolidMmol(c, 'ag2o', n);
    addSolidMmol(c, 'ag', 2 * n);
    return {
      step: {
        reactionId: 'ag2o-heated',
        triggerLabel: trigger,
        equation: '2Ag₂O —(t°)→ 4Ag + O₂↑',
        observation: 'Chất rắn nâu đen Ag₂O bị nhiệt phân chuyển sang bạc kim loại màu xám bạc (Ag) và giải phóng khí O₂.',
        productsSummary: 'Kim loại Ag (trắng bạc) + O₂↑',
        thermal: 'thu nhiệt',
        gas: 'none',
      },
    };
  }

  // 4b. Bột S + NaOH(aq) + Đun nóng -> 2Na2S + Na2SO3 + 3H2O (vàng cam)
  if (hasWater && (c.solidsG['s'] ?? 0) > 0.005 && (c.aqueousMmol['naoh'] ?? 0) > 0.005) {
    const nS = solidMmol(c, 's');
    const nBase = c.aqueousMmol['naoh'] ?? 0;
    const takeS = Math.min(nS, nBase / 2);
    subSolidMmol(c, 's', takeS);
    subAq(c, 'naoh', 2 * takeS);
    addAq(c, 'na2s', (2 / 3) * takeS);
    addAq(c, 'na2so3', takeS / 3);
    return {
      step: {
        reactionId: 's-naoh-heated',
        triggerLabel: trigger,
        equation: '3S + 6NaOH —(t°)→ 2Na₂S + Na₂SO₃ + 3H₂O',
        observation: 'Khi đun sôi, bột lưu huỳnh tan dần trong dung dịch NaOH tạo dung dịch màu vàng cam.',
        productsSummary: 'Dung dịch vàng cam Na₂S + Na₂SO₃',
        thermal: 'thu nhiệt',
        gas: 'none',
      },
    };
  }

  // 4c. Nhiệt phân CaCO3 & AgNO3 (khô / cô cạn)
  if (!hasWater && (c.solidsG['caco3'] ?? 0) > 0.005) {
    const n = solidMmol(c, 'caco3');
    subSolidMmol(c, 'caco3', n);
    addSolidMmol(c, 'cao', n);
    addGas(c, 'co2', n);
    return {
      step: {
        reactionId: 'caco3-heated',
        triggerLabel: trigger,
        equation: 'CaCO₃ —(t° cao)→ CaO + CO₂↑',
        observation: 'CaCO₃ phân hủy chậm tạo vôi sống CaO trắng xốp và khí CO₂↑ (cần ~900 °C).',
        productsSummary: 'Rắn CaO + khí CO₂↑',
        thermal: 'thu nhiệt',
        gas: 'co2',
      },
    };
  }
  if ((c.aqueousMmol['agno3'] ?? 0) > 0.005 && Object.keys(c.solidsG).length === 0) {
    const nAg = c.aqueousMmol['agno3'] ?? 0;
    subAq(c, 'agno3', nAg);
    c.waterMl = 0;
    addSolidMmol(c, 'ag', nAg);
    addGas(c, 'no2', nAg);
    return {
      step: {
        reactionId: 'agno3-heated',
        triggerLabel: trigger,
        equation: '2AgNO₃ —(t°)→ 2Ag + 2NO₂↑ + O₂↑',
        observation: 'Cô cạn rồi nung mạnh: xuất hiện khí nâu đỏ độc hại NO₂↑ và để lại bạc xám Ag.',
        productsSummary: 'Kim loại Ag + khí nâu đỏ NO₂↑ + O₂↑',
        thermal: 'thu nhiệt',
        gas: 'no2',
        toxicGas: 'NO2',
      },
    };
  }

  // 4d. Phản ứng rắn + rắn (Fe/Zn/Cu + S) và đốt đơn chất ngoài không khí
  if (!hasWater && (c.solidsG['s'] ?? 0) > 0.005) {
    const nS = solidMmol(c, 's');
    for (const [m, prod, eq, obs] of [
      ['fe', 'fes', 'Fe + S —(t°)→ FeS', 'Hỗn hợp nóng chảy, tỏa nhiệt phát sáng đỏ rực tạo FeS màu đen xám.'],
      ['zn', 'zns', 'Zn + S —(t°)→ ZnS', 'Phản ứng mạnh, bùng sáng, tạo chất rắn ZnS màu trắng xám.'],
      ['cu', 'cus', 'Cu + S —(t°)→ CuS', 'Lưu huỳnh nóng chảy phản ứng với đồng phủ lớp CuS màu đen.'],
    ] as const) {
      if ((c.solidsG[m] ?? 0) > 0.005) {
        const take = Math.min(nS, solidMmol(c, m));
        subSolidMmol(c, m, take);
        subSolidMmol(c, 's', take);
        addSolidMmol(c, prod, take);
        return {
          step: {
            reactionId: `${m}-s-heated`,
            triggerLabel: trigger,
            equation: eq,
            observation: obs,
            productsSummary: `Chất rắn ${prod.toUpperCase()}`,
            thermal: 'tỏa nhiệt',
            gas: 'none',
            tempDeltaC: 250,
          },
        };
      }
    }
  }

  if (!hasWater && !reducedThisTurn && Object.keys(c.solidsG).length === 1) {
    if ((c.solidsG['s'] ?? 0) > 0.005) {
      const n = solidMmol(c, 's');
      subSolidMmol(c, 's', n);
      addGas(c, 'so2', n);
      return {
        step: {
          reactionId: 's-o2',
          triggerLabel: trigger,
          equation: 'S + O₂ —(t°)→ SO₂↑',
          observation: 'Lưu huỳnh cháy với ngọn lửa xanh nhạt, sinh khí SO₂ mùi hắc (khí độc).',
          productsSummary: 'Khí SO₂↑',
          thermal: 'tỏa nhiệt',
          gas: 'so2',
          toxicGas: 'SO2',
          tempDeltaC: 200,
        },
      };
    }
    if ((c.solidsG['p'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'p');
      subSolidMmol(c, 'p', n);
      addSolidMmol(c, 'p2o5', n / 2);
      return {
        step: {
          reactionId: 'p-o2-air',
          triggerLabel: trigger,
          equation: '4P + 5O₂ —(t°)→ 2P₂O₅',
          observation: 'Phosphorus cháy sáng rực, tạo khói trắng dày đặc P₂O₅ bám thành bình.',
          productsSummary: 'Bột/khói trắng P₂O₅',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 280,
        },
      };
    }
    if ((c.solidsG['cu'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'cu');
      subSolidMmol(c, 'cu', n);
      addSolidMmol(c, 'cuo', n);
      return {
        step: {
          reactionId: 'cu-o2',
          triggerLabel: trigger,
          equation: '2Cu + O₂ —(t°)→ 2CuO',
          observation: 'Dây đồng nóng đỏ, bề mặt phủ dần lớp oxit CuO màu đen.',
          productsSummary: 'Chất rắn đen CuO',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 180,
        },
      };
    }
    if ((c.solidsG['fe'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'fe');
      subSolidMmol(c, 'fe', n);
      addSolidMmol(c, 'fe3o4', n / 3);
      return {
        step: {
          reactionId: 'fe-o2',
          triggerLabel: trigger,
          equation: '3Fe + 2O₂ —(t°)→ Fe₃O₄',
          observation: 'Thanh sắt nóng đỏ rực, bề mặt xỉn sang màu nâu đen Fe₃O₄.',
          productsSummary: 'Oxit nâu đen Fe₃O₄',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 220,
        },
      };
    }
    if ((c.solidsG['zn'] ?? 0) > 0.005) {
      const n = solidMmol(c, 'zn');
      subSolidMmol(c, 'zn', n);
      addSolidMmol(c, 'zno', n);
      return {
        step: {
          reactionId: 'zn-o2',
          triggerLabel: trigger,
          equation: '2Zn + O₂ —(t°)→ 2ZnO',
          observation: 'Kẽm nóng chảy, cháy sáng nhẹ phủ lớp bột trắng ZnO.',
          productsSummary: 'Bột trắng ZnO',
          thermal: 'tỏa nhiệt',
          gas: 'none',
          tempDeltaC: 200,
        },
      };
    }
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Guardrails 1–7 (Part C §3) & Kiểm tra điều kiện còn thiếu (Part B) */
/* ------------------------------------------------------------------ */

export function evaluateNoReactionOrCondition(
  c: VesselContentsState,
  env: CascadeEnvironment,
): { status: 'no-reaction' | 'needs-condition'; reason: string; conditionHint?: string } {
  const solids = Object.keys(c.solidsG).filter((k) => (c.solidsG[k] ?? 0) > 0.005);
  const aq = Object.keys(c.aqueousMmol).filter((k) => (c.aqueousMmol[k] ?? 0) > 0.005);
  const hasWater = c.waterMl > 0.3;
  const heated = !!env.heated;
  const hasAcid = totalAcidHEqMmol(c) > 0.005;
  const hasBase = (c.aqueousMmol['naoh'] ?? 0) > 0.005 || (c.aqueousMmol['ca-oh-2'] ?? 0) > 0.005;

  // Check conditions needed first (Part B)
  if (!hasWater && solids.includes('zn') && solids.includes('naoh')) {
    return {
      status: 'needs-condition',
      conditionHint: 'Nước',
      reason: 'Trộn viên Zn khô + bột NaOH khô ở nhiệt độ thường KHÔNG phản ứng; cần thêm nước để hòa tan NaOH thành dung dịch kiềm.',
    };
  }
  if (!heated && hasWater && solids.includes('s') && (c.aqueousMmol['naoh'] ?? 0) > 0.005) {
    return {
      status: 'needs-condition',
      conditionHint: 'Đun nóng',
      reason: 'Ở nhiệt độ thường, bột S không phản ứng với dung dịch NaOH; hãy đun sôi bằng đèn cồn để tạo dung dịch màu vàng cam (Na₂S + Na₂SO₃).',
    };
  }
  if (!heated && solids.includes('s') && (c.aqueousMmol['br2'] ?? 0) > 0.005) {
    return {
      status: 'needs-condition',
      conditionHint: 'Đun nóng',
      reason: 'Ở nhiệt độ thường bột S hầu như không tác dụng với nước bromine; cần đun nóng lâu để phản ứng chậm (S + 3Br₂ + 4H₂O → H₂SO₄ + 6HBr).',
    };
  }
  if (!hasWater && !heated && solids.includes('s') && (solids.includes('fe') || solids.includes('zn') || solids.includes('cu'))) {
    return {
      status: 'needs-condition',
      conditionHint: 'Đun nóng',
      reason: 'Hỗn hợp chất rắn khô cần được đun nóng trên đèn cồn đang cháy mới xảy ra phản ứng hóa học.',
    };
  }
  if (!heated && c.h2so4Concentrated && (c.aqueousMmol['h2so4'] ?? 0) > 0.005) {
    if (solids.includes('fe')) {
      return {
        status: 'needs-condition',
        conditionHint: 'Đun nóng',
        reason: 'Sắt bị thụ động hóa trong H₂SO₄ đặc nguội; cần đun nóng trên đèn cồn mới phản ứng giải phóng SO₂↑.',
      };
    }
    if (
      solids.includes('cu') ||
      solids.includes('s') ||
      solids.includes('p') ||
      solids.includes('cus') ||
      solids.includes('fes') ||
      solids.includes('zns')
    ) {
      return {
        status: 'needs-condition',
        conditionHint: 'Đun nóng',
        reason: 'Chất rắn này cần đun nóng khi tác dụng với H₂SO₄ đặc.',
      };
    }
  }

  // Guardrail 1: AgCl / AgBr + Axit (HCl, H2SO4, HNO3) hoặc NaOH -> KHÔNG tan, không phản ứng
  if ((solids.includes('agcl') || solids.includes('agbr')) && (hasAcid || hasBase)) {
    const pptLabel = solids.includes('agcl') ? 'AgCl (trắng)' : 'AgBr (vàng nhạt)';
    return {
      status: 'no-reaction',
      reason: `Không xảy ra phản ứng: Kết tủa ${pptLabel} rất bền, KHÔNG tan trong axit (HCl, H₂SO₄, HNO₃) hay dung dịch kiềm NaOH.`,
    };
  }

  // Guardrail 2: CuS + HCl / H2SO4 loãng / NaOH -> KHÔNG tan, không sủi khí H2S
  if (solids.includes('cus') && ((hasAcid && !aq.includes('hno3') && !c.h2so4Concentrated) || hasBase)) {
    return {
      status: 'no-reaction',
      reason: 'Không xảy ra phản ứng: CuS là muối sunfua bền, KHÔNG tan và không sủi khí H₂S trong HCl, H₂SO₄ loãng hay dung dịch NaOH.',
    };
  }

  // Guardrail 3: Ag + HCl / H2SO4 loãng / NaOH / CuSO4 / Fe2+ / Fe3+ / Zn2+ -> KHÔNG phản ứng
  if (
    solids.includes('ag') &&
    ((hasAcid && !aq.includes('hno3')) ||
      hasBase ||
      CU2_SALTS.some((id) => aq.includes(id)) ||
      FE2_SALTS.some((id) => aq.includes(id)) ||
      FE3_SALTS.some((id) => aq.includes(id)) ||
      ZN2_SALTS.some((id) => aq.includes(id)))
  ) {
    return {
      status: 'no-reaction',
      reason: 'Không xảy ra phản ứng: Kim loại bạc (Ag) rất kém hoạt động, đứng sau H nên không phản ứng với HCl, H₂SO₄ loãng, NaOH, CuSO₄ hay muối Fe²⁺/Fe³⁺/Zn²⁺.',
    };
  }

  // Guardrail 4: Kim loại yếu + Muối của kim loại mạnh hơn
  if (
    solids.includes('cu') &&
    (FE2_SALTS.some((id) => aq.includes(id)) ||
      ZN2_SALTS.some((id) => aq.includes(id)) ||
      aq.includes('cacl2') ||
      aq.includes('ca-oh-2'))
  ) {
    return {
      status: 'no-reaction',
      reason: 'Không xảy ra phản ứng: Đồng hoạt động yếu hơn Fe, Zn, Ca nên không đẩy được kim loại ra khỏi muối Fe²⁺ / Zn²⁺ / Ca²⁺.',
    };
  }
  if (
    solids.includes('fe') &&
    (ZN2_SALTS.some((id) => aq.includes(id)) || aq.includes('cacl2') || aq.includes('ca-oh-2'))
  ) {
    return {
      status: 'no-reaction',
      reason: 'Không xảy ra phản ứng: Sắt hoạt động yếu hơn kẽm và canxi nên không đẩy được Zn²⁺ / Ca²⁺ ra khỏi dung dịch muối.',
    };
  }

  // Guardrail 5: Oxit & Hidroxit không lưỡng tính + NaOH -> KHÔNG tan, không phản ứng
  const nonAmphoteric = ['cuo', 'fe3o4', 'fe2o3', 'cao', 'ag2o', 'cuoh2', 'feoh2', 'feoh3'];
  const hitNonAmph = nonAmphoteric.find((id) => solids.includes(id));
  if (hitNonAmph && hasBase) {
    const label = solidSpecFor(hitNonAmph)?.formula ?? hitNonAmph;
    return {
      status: 'no-reaction',
      reason: `Không xảy ra phản ứng: ${label} không có tính lưỡng tính nên KHÔNG tan trong dung dịch kiềm NaOH.`,
    };
  }

  // Guardrail 7: CaSO4 + axit loãng hoặc NaOH
  if (solids.includes('caso4') && (hasAcid || hasBase)) {
    return {
      status: 'no-reaction',
      reason: 'Không xảy ra phản ứng: Vẩn trắng CaSO₄ rất bền và ít tan, không phản ứng thêm với axit loãng hay NaOH.',
    };
  }

  // Guardrail 6: Muối trung hòa trơ (NaNO3 không có H++kim loại; NaCl/Na2SO4/CaCl2/NaBr với axit loãng/kiềm/Cu/Fe/Zn/S/P)
  const inertSalts = ['nano3', 'nacl', 'na2so4', 'cacl2', 'nabr'];
  const hitInert = inertSalts.find((id) => aq.includes(id));
  if (hitInert && (solids.length >= 1 || aq.length >= 2)) {
    return {
      status: 'no-reaction',
      reason:
        hitInert === 'nano3'
          ? 'Không xảy ra phản ứng: Muối trung hòa NaNO₃ chỉ tham gia oxi hóa kim loại khi có mặt ĐỒNG THỜI môi trường axit mạnh H⁺.'
          : `Không xảy ra phản ứng: Muối trung hòa ${saltFormula(hitInert)} không phản ứng với axit loãng, NaOH, kim loại hay phi kim ở điều kiện thường.`,
    };
  }

  // Check Part B standard tube/liquid no-reaction explanations
  if (solids.length === 1 && aq.length <= 1) {
    const res = resolveTubeReaction(
      solids[0] as TubeSolidId,
      'none',
      (aq[0] ?? (hasWater ? 'water' : undefined)) as TubeLiquidId,
      Math.max(1, c.waterMl),
      heated,
      { h2so4Concentrated: c.h2so4Concentrated },
    );
    if (res.noReaction) {
      return {
        status: res.noReaction.statusType ?? 'no-reaction',
        conditionHint: res.noReaction.conditionNeeded,
        reason: res.noReaction.note ?? res.noReaction.reason,
      };
    }
  }
  if (solids.length >= 2 && !hasWater && aq.length === 0) {
    const res = resolveTubeReaction(
      solids[0] as TubeSolidId,
      solids[1] as TubeSolidId,
      undefined,
      0,
      heated,
      { h2so4Concentrated: c.h2so4Concentrated },
    );
    if (res.noReaction) {
      return {
        status: res.noReaction.statusType ?? 'no-reaction',
        conditionHint: res.noReaction.conditionNeeded,
        reason: res.noReaction.note ?? res.noReaction.reason,
      };
    }
  }
  if (aq.length >= 2 && solids.length === 0) {
    const info = resolveLiquidNoReactionInfo(
      aq[0] as TubeLiquidId,
      aq[1] as TubeLiquidId,
      { h2so4Concentrated: c.h2so4Concentrated },
    );
    if (info) {
      return {
        status: info.statusType ?? 'no-reaction',
        conditionHint: info.conditionNeeded,
        reason: info.note ?? info.reason,
      };
    }
  }

  return {
    status: 'no-reaction',
    reason: NO_REACTION_MESSAGE,
  };
}

/* ------------------------------------------------------------------ */
/* Màu dung dịch & phân loại chất rắn sau chuỗi                       */
/* ------------------------------------------------------------------ */

function lerpColorHex(hexA: number, hexB: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const rA = (hexA >> 16) & 0xff;
  const gA = (hexA >> 8) & 0xff;
  const bA = hexA & 0xff;
  const rB = (hexB >> 16) & 0xff;
  const gB = (hexB >> 8) & 0xff;
  const bB = hexB & 0xff;
  const r = Math.round(rA + (rB - rA) * k);
  const g = Math.round(gA + (gB - gA) * k);
  const b = Math.round(bA + (bB - bA) * k);
  return (r << 16) | (g << 8) | b;
}

export function computeVesselSolutionColorHex(c: VesselContentsState): number {
  if (c.waterMl <= 0.3 && Object.keys(c.aqueousMmol).length === 0) {
    return 0xe8f4fc;
  }
  const br2 = c.aqueousMmol['br2'] ?? 0;
  if (br2 > 0.05) return 0xb7410e;

  let fe3 = 0;
  for (const id of FE3_SALTS) fe3 += c.aqueousMmol[id] ?? 0;
  let fe2 = 0;
  for (const id of FE2_SALTS) fe2 += c.aqueousMmol[id] ?? 0;
  let cu2 = 0;
  for (const id of CU2_SALTS) cu2 += c.aqueousMmol[id] ?? 0;
  const na2s = c.aqueousMmol['na2s'] ?? 0;

  if (na2s > 0.02 && (c.aqueousMmol['na2so3'] ?? 0) > 0.005) {
    return 0xf59e0b; // Vàng cam từ S + NaOH nóng
  }
  if (fe3 > 0.005 && fe2 > 0.005) {
    return lerpColorHex(0xa8d5ba, 0xc88a2b, fe3 / (fe3 + fe2));
  }
  if (fe3 > 0.005 && cu2 > 0.005) {
    return lerpColorHex(0x1e88e5, 0xc88a2b, fe3 / (fe3 + cu2));
  }
  if (fe3 > 0.005) return 0xc88a2b; // Vàng nâu Fe3+
  if (fe2 > 0.005 && cu2 > 0.005) {
    return lerpColorHex(0xa8d5ba, 0x1e88e5, cu2 / (fe2 + cu2));
  }
  if (cu2 > 0.005) {
    return (c.aqueousMmol['cubr2'] ?? 0) > cu2 * 0.5 ? 0x0d9488 : 0x1e88e5;
  }
  if (fe2 > 0.005) return 0xa8d5ba; // Xanh lục nhạt Fe2+
  return 0xe8f4fc;
}

/* ------------------------------------------------------------------ */
/* Vòng lặp Cascade chính (tối đa 4 bước / thao tác)                  */
/* ------------------------------------------------------------------ */

export const MAX_CASCADE_STEPS = 4;

export function runVesselCascade(
  initialContents: VesselContentsState,
  env: CascadeEnvironment = {},
): CascadeRunResult {
  const contents = cloneVesselContents(initialContents);
  const steps: CascadeStepRecord[] = [];
  let gasFx: CascadeGasFx = 'none';
  let tempDeltaC = 0;
  let feoh2CreatedNow = false;

  const priorStepIds = new Set<string>();
  for (let i = 0; i < MAX_CASCADE_STEPS; i++) {
    const outcome =
      runPriorityNeutralization(contents, env) ??
      runPriorityPrecipitationGas(contents, env) ??
      runPriorityRedox(contents, env, priorStepIds) ??
      runPriorityThermalCombustion(contents, env, priorStepIds);

    if (!outcome) break;
    priorStepIds.add(outcome.step.reactionId);
    cleanZeroes(contents);
    steps.push({
      stepNumber: i + 1,
      ...outcome.step,
    });
    if (outcome.step.gas && outcome.step.gas !== 'none') {
      gasFx = outcome.step.gas;
    }
    if (outcome.step.tempDeltaC) {
      tempDeltaC += outcome.step.tempDeltaC;
    }
    if (outcome.feoh2CreatedNow) {
      feoh2CreatedNow = true;
    }
  }

  // Classify solids vs precipitates for 3D rendering
  let precipitate: 'none' | PrecipitateId | 'ag2o' = 'none';
  let precipitateMassG = 0;
  for (const pptId of PRECIPITATE_PRIORITY) {
    const g = contents.solidsG[pptId] ?? 0;
    if (g > 0.001 && PRECIPITATE_IDS.has(pptId)) {
      precipitate = pptId as PrecipitateId | 'ag2o';
      precipitateMassG = Number(g.toFixed(3));
      break;
    }
  }

  const nonPptSolids = Object.entries(contents.solidsG)
    .filter(([id, g]) => (g ?? 0) > 0.001 && id !== precipitate)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));

  const primarySolid = (nonPptSolids[0]?.[0] ?? 'none') as TubeSolidId;
  const primarySolidMassG = Number((nonPptSolids[0]?.[1] ?? 0).toFixed(3));
  const secondarySolid = (nonPptSolids[1]?.[0] ?? 'none') as TubeSolidId;
  const secondarySolidMassG = Number((nonPptSolids[1]?.[1] ?? 0).toFixed(3));

  const solutionColorHex = computeVesselSolutionColorHex(contents);

  if (steps.length > 0) {
    return {
      contents,
      steps,
      status: 'reacted',
      solutionColorHex,
      gasFx,
      tempDeltaC,
      precipitate,
      precipitateMassG,
      primarySolid,
      primarySolidMassG,
      secondarySolid,
      secondarySolidMassG,
      feoh2CreatedNow,
    };
  }

  const evalNoRx = evaluateNoReactionOrCondition(contents, env);
  return {
    contents,
    steps: [],
    status: evalNoRx.status,
    conditionHint: evalNoRx.conditionHint,
    noReactionReason: evalNoRx.reason,
    solutionColorHex,
    gasFx: 'none',
    tempDeltaC: 0,
    precipitate,
    precipitateMassG,
    primarySolid,
    primarySolidMassG,
    secondarySolid,
    secondarySolidMassG,
    feoh2CreatedNow: false,
  };
}

/**
 * Suy ra bản vá `instanceState` đồng bộ ngược với hệ thống cũ (`ph*Mmol`,
 * `vesselDissolvedMmol`, `vesselPrecipitate`, `vesselSolidType`...) từ kết quả
 * `runVesselCascade`.
 */
export function cascadeResultToLegacyPatch(
  res: CascadeRunResult,
): {
  vesselContents: VesselContentsState;
  vesselCascadeHistory: CascadeStepRecord[];
  vesselReactionStatus?: 'reacted' | 'no-reaction' | 'needs-condition';
  vesselConditionHint?: string;
  vesselNoReactionReason?: string;
  vesselCascadeColorHex: number | null;
  vesselCascadeGasFx: CascadeGasFx;
  vesselPrecipitate: 'none' | PrecipitateId | 'ag2o';
  vesselPrecipitateMassG: number;
  vesselSolidType: TubeSolidId;
  vesselSolidMassG: number;
  vesselSecondSolidType: TubeSolidId;
  vesselSecondSolidMassG: number;
  vesselDissolvedMmol: Record<string, number>;
  phAcidMmol: number;
  phBaseMmol: number;
  phCuMmol: number;
  phBr2Mmol: number;
  phAgMmol: number;
  phHno3Mmol: number;
  liquidSubstance: TubeLiquidId;
} {
  const c = res.contents;
  const hno3Mmol = Number((c.aqueousMmol['hno3'] ?? 0).toFixed(3));
  const phAcidMmol = Number(totalAcidHEqMmol(c).toFixed(3));
  const phBaseMmol = Number(
    ((c.aqueousMmol['naoh'] ?? 0) + (c.aqueousMmol['ca-oh-2'] ?? 0) * 2).toFixed(3),
  );
  const phCuMmol = Number(
    CU2_SALTS.reduce((sum, id) => sum + (c.aqueousMmol[id] ?? 0), 0).toFixed(3),
  );
  const phBr2Mmol = Number((c.aqueousMmol['br2'] ?? 0).toFixed(3));
  const phAgMmol = Number((c.aqueousMmol['agno3'] ?? 0).toFixed(3));

  const vesselDissolvedMmol: Record<string, number> = {};
  for (const [id, mmol] of Object.entries(c.aqueousMmol)) {
    if (mmol > 0.005) vesselDissolvedMmol[id] = Number(mmol.toFixed(3));
  }

  // Dominant liquidSubstance for UI/3D fallback compatibility
  const dominantAq = Object.entries(c.aqueousMmol)
    .filter(([, mmol]) => mmol > 0.005)
    .sort((a, b) => b[1] - a[1])[0]?.[0];
  const liquidSubstance = (dominantAq ?? 'water') as TubeLiquidId;

  const solidsCount = Object.keys(c.solidsG).filter((k) => (c.solidsG[k] ?? 0) > 0.005).length;
  const aqCount = Object.keys(c.aqueousMmol).filter((k) => (c.aqueousMmol[k] ?? 0) > 0.005).length;
  const gasesCount = Object.keys(c.gasesMmol).filter((k) => (c.gasesMmol[k] ?? 0) > 0.005).length;
  const isIdleSingleReagent =
    res.steps.length === 0 &&
    !res.conditionHint &&
    solidsCount === 0 &&
    aqCount <= 1 &&
    gasesCount === 0;

  return {
    vesselContents: c,
    vesselCascadeHistory: res.steps,
    vesselReactionStatus: isIdleSingleReagent ? undefined : res.status,
    vesselConditionHint: res.conditionHint,
    vesselNoReactionReason: isIdleSingleReagent ? undefined : res.noReactionReason,
    vesselCascadeColorHex:
      c.waterMl > 0.3 && Object.keys(c.aqueousMmol).length > 0 ? res.solutionColorHex : null,
    vesselCascadeGasFx: res.gasFx,
    vesselPrecipitate: res.precipitate,
    vesselPrecipitateMassG: res.precipitateMassG,
    vesselSolidType: res.primarySolid,
    vesselSolidMassG: res.primarySolidMassG,
    vesselSecondSolidType: res.secondarySolid,
    vesselSecondSolidMassG: res.secondarySolidMassG,
    vesselDissolvedMmol,
    phAcidMmol,
    phBaseMmol,
    phCuMmol,
    phBr2Mmol,
    phAgMmol,
    phHno3Mmol: hno3Mmol,
    liquidSubstance,
  };
}
