import * as THREE from 'three';

export type SceneMode = 'hydrangea' | 'cabbage';
export type SoilAmendmentType = 'sulfur' | 'lime';
export type CabbageBeakerId = 'acid' | 'neutral' | 'base';

export interface CabbageTestedState {
  acid: boolean;
  neutral: boolean;
  base: boolean;
}

export interface CabbageExperimentState {
  extracted: boolean;
  extracting: boolean;
  activeBeaker: CabbageBeakerId | null;
  tested: CabbageTestedState;
}

export interface PhColorStop {
  ph: number;
  hex: string;
}

/**
 * Real-world soil pH color curve for Hydrangea macrophylla (Hoa cẩm tú cầu)
 * Acidic soil (4.0 - 5.5): Vibrant Cobalt / Azure Blue (Al3+ soluble & absorbed)
 * Neutral soil (6.0 - 6.8): Violet / Blue-violet mixed with pink
 * Alkaline / Basic soil (7.0 - 8.5): Bright Rose Pink (Al3+ precipitates as Al(OH)3)
 */
const HYDRANGEA_STOPS: PhColorStop[] = [
  { ph: 4.0, hex: '#1d4ed8' },
  { ph: 4.8, hex: '#2563eb' },
  { ph: 5.5, hex: '#3b82f6' },
  { ph: 6.0, hex: '#7c5ce8' },
  { ph: 6.5, hex: '#9b4dca' },
  { ph: 6.8, hex: '#c048a8' },
  { ph: 7.2, hex: '#e24a94' },
  { ph: 7.8, hex: '#f43f8e' },
  { ph: 8.5, hex: '#fb4d92' },
];

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();

function sampleColorStops(stops: PhColorStop[], ph: number, target: THREE.Color): THREE.Color {
  if (ph <= stops[0].ph) {
    return target.set(stops[0].hex);
  }
  const last = stops[stops.length - 1];
  if (ph >= last.ph) {
    return target.set(last.hex);
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (ph >= a.ph && ph <= b.ph) {
      const t = (ph - a.ph) / (b.ph - a.ph);
      _c1.set(a.hex);
      _c2.set(b.hex);
      return target.copy(_c1).lerp(_c2, t);
    }
  }
  return target.set(last.hex);
}

export function getHydrangeaColor(ph: number, target = new THREE.Color()): THREE.Color {
  return sampleColorStops(HYDRANGEA_STOPS, ph, target);
}

export function getHydrangeaHexColor(ph: number): string {
  const c = new THREE.Color();
  getHydrangeaColor(ph, c);
  return '#' + c.getHexString();
}

/**
 * Returns 0..1 mobility of Al3+ ions in soil.
 * Acidic (<= 5.2): ~1.0 (freely dissolved, travels up roots to flowers)
 * Neutral (~6.3): ~0.42 (partial mobility)
 * Basic (>= 7.1): ~0.0 (precipitates in soil as Al(OH)3)
 */
export function getAl3Mobility(ph: number): number {
  if (ph <= 5.2) return 1.0;
  if (ph >= 7.1) return 0.0;
  return THREE.MathUtils.smoothstep(7.1 - ph, 0, 1.9);
}

export const HYDRANGEA_SLIDER_GRADIENT =
  'linear-gradient(90deg, #1d4ed8 0%, #2563eb 20%, #3b82f6 34%, #7c5ce8 46%, #9b4dca 56%, #c048a8 64%, #e24a94 74%, #f43f8e 88%, #fb4d92 100%)';

export interface PhEducationalInfo {
  environmentLabel: string;
  environmentType: 'acid' | 'neutral' | 'base';
  colorName: string;
  headline: string;
  mechanism: string;
  anthocyaninNote: string;
  distinctionNote: string;
  accentHex: string;
}

export const ANTHOCYANIN_NOTE =
  'Anthocyanin là sắc tố tự nhiên đổi màu theo độ pH, có nhiều trong bắp cải tím, rau lang, hoa phong lữ, quả việt quất và cánh hoa cẩm tú cầu.';

export const DISTINCTION_NOTE =
  'Khác với anthocyanin tự do (bắp cải tím hóa đỏ trong acid), hoa cẩm tú cầu chuyển XANH trong đất acid vì anthocyanin tạo phức với ion Al³⁺ hòa tan.';

export function getHydrangeaEducationalInfo(ph: number): PhEducationalInfo {
  const accentHex = getHydrangeaHexColor(ph);

  if (ph < 5.7) {
    return {
      environmentLabel: 'Đất có tính Acid',
      environmentType: 'acid',
      colorName: 'Xanh dương rực rỡ',
      headline: 'Ion Al³⁺ hòa tan mạnh → Hoa xanh dương',
      mechanism:
        'Trong đất chua (pH 4,0 – 5,5), ion nhôm Al³⁺ dễ tan trong nước, được bộ rễ hấp thụ đưa lên đài hoa và liên kết với sắc tố Anthocyanin tạo màu xanh lam rực rỡ.',
      anthocyaninNote: ANTHOCYANIN_NOTE,
      distinctionNote: DISTINCTION_NOTE,
      accentHex,
    };
  }
  if (ph < 6.9) {
    return {
      environmentLabel: 'Đất Trung tính',
      environmentType: 'neutral',
      colorName: 'Tím / Xanh tím pha hồng',
      headline: 'Hấp thụ Al³⁺ một phần → Hoa tím pha hồng',
      mechanism:
        'Ở vùng pH 6,0 – 6,8, chỉ một phần nhỏ ion Al³⁺ còn ở dạng hòa tan nên sắc tố Anthocyanin vừa tạo phức xanh vừa giữ dạng hồng, cho ra sắc tím hòa quyện.',
      anthocyaninNote: ANTHOCYANIN_NOTE,
      distinctionNote: DISTINCTION_NOTE,
      accentHex,
    };
  }
  return {
    environmentLabel: 'Đất có tính Base (Kiềm)',
    environmentType: 'base',
    colorName: 'Hồng tươi',
    headline: 'Ion Al³⁺ bị kết tủa → Hoa hồng tươi',
    mechanism:
      'Trong đất kiềm (pH 7,0 – 8,5), ion Al³⁺ kết hợp với OH⁻ tạo kết tủa Al(OH)₃ giữ chặt trong đất. Không có Al³⁺ đưa lên cánh hoa nên hoa mang sắc hồng tươi tự nhiên.',
    anthocyaninNote: ANTHOCYANIN_NOTE,
    distinctionNote: DISTINCTION_NOTE,
    accentHex,
  };
}
