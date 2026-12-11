/**
 * phPaperEngine.ts — Tính pH của dung dịch trong ống nghiệm / bình chứa
 * cho bộ Giấy chỉ thị pH vạn năng (pH 1–14) của OpenLab 3D.
 *
 * Module thuần logic (không import three.js): tính pH từ THÀNH PHẦN thật
 * của dung dịch đang chứa trong bình — KHÔNG hard-code pH theo từng lọ.
 * Nguồn mol được theo dõi trong instanceState của bình (phAcidMmol,
 * phBaseMmol, phCuMmol, phBr2Mmol — cập nhật khi rót / múc / rửa bình);
 * nếu bình chưa có số mol (bình đặt mẫu cũ, bình chứa sẵn) thì suy ra từ
 * dung dịch chính + thể tích.
 *
 * CƠ SỞ HÓA HỌC (SGK, mức PTN trường học):
 *  - HCl 1 M: acid mạnh, [H⁺] = 1 M → pH ≈ 0 (thang giấy bắt đầu từ 1
 *    nên giấy hiện màu đỏ nhất, đọc pH ≈ 1).
 *  - H₂SO₄ 1 M: nấc phân li thứ nhất hoàn toàn; khi trung hòa tính 2
 *    đương lượng H⁺ / phân tử (2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O).
 *  - CuSO₄ 10% (~0,69 M Cu²⁺): ion Cu²⁺ thủy phân → pH ≈ 4–5. Cu²⁺ là
 *    "bẫy" kiềm: 2 OH⁻ kết tủa 1 Cu²⁺ thành Cu(OH)₂↓ trước khi pH tăng.
 *  - Nước bromine (Br₂ ~0,21 M bão hòa): pH ≈ 3–4 và TẨY MÀU mạnh —
 *    giấy chuyển cam nhẹ rồi nhạt dần sang trắng ngà. NaOH khử Br₂ theo
 *    2NaOH + Br₂ → NaBr + NaBrO + H₂O (2 OH⁻ / 1 Br₂).
 *  - NaOH dung dịch 0,1 M (lọ thuốc thử): pH = 13. NaOH rắn hòa tan
 *    (5 g / 30 mL ≈ 4,2 M): pH ≈ 14 (kẹp ở đầu thang).
 *  - AgNO₃ 0,1 M: thủy phân rất nhẹ → pH ≈ 5,5. Cu(NO₃)₂: pH ≈ 4.
 *  - Trung hòa: pH tính từ số mol acid/base CÒN DƯ sau khi trừ nhau
 *    (pH = −log[H⁺] hoặc 14 + log[OH⁻]); dư = 0 → pH = 7.
 *  - Zn / CaCO₃ đang phản ứng với acid sẽ tiêu thụ H⁺: 2 H⁺ / 1 Zn
 *    (Zn + 2H⁺ → Zn²⁺ + H₂) và 2 H⁺ / 1 CaCO₃.
 *
 * GIẤY QUỲ TÍM (cơ chế azolitmin — dùng trong thẻ giải thích):
 *  quỳ tím chiết từ địa y, chất chỉ thị là acid yếu azolitmin HIn ⇌
 *  In⁻ + H⁺. Môi trường acid (dư H⁺) đẩy cân bằng về HIn → màu ĐỎ;
 *  môi trường base (OH⁻ lấy H⁺) đẩy về In⁻ → màu XANH; trung tính →
 *  màu TÍM. Đổi màu THUẬN NGHỊCH và diễn ra trong KHOẢNG pH 4,5–8,3
 *  (không đổi đột ngột đúng tại pH 7). Giấy chỉ thị VẠN NĂNG khác giấy
 *  quỳ: nó cho số pH gần đúng (1–14) qua so màu với bảng chuẩn.
 */

import type {
  LiquidReactionId,
  TubeLiquidId,
  TubeReactionId,
  TubeSolidId,
} from '../hoa-chat/bo-mo-phong-phan-ung';

/* ------------------------------------------------------------------ */
/* Bảng màu chuẩn pH 1–14 (đúng ảnh mẫu Tran gửi)                      */
/* ------------------------------------------------------------------ */

/** 14 ô màu của bảng chuẩn: hàng lẻ 1,3,5,7,9,11,13 và hàng chẵn 2,4,6,8,10,12,14. */
export const PH_CHART_CELLS: { ph: number; hex: string; label: string }[] = [
  { ph: 1, hex: '#D9531E', label: 'pH 1 — Acid mạnh' },
  { ph: 2, hex: '#D95B1E', label: 'pH 2 — Acid mạnh' },
  { ph: 3, hex: '#E67E22', label: 'pH 3 — Acid' },
  { ph: 4, hex: '#EB8C1E', label: 'pH 4 — Acid yếu' },
  { ph: 5, hex: '#F5B041', label: 'pH 5 — Acid yếu' },
  { ph: 6, hex: '#F4D01E', label: 'pH 6 — Acid rất yếu' },
  { ph: 7, hex: '#C4A819', label: 'pH 7 — Trung tính' },
  { ph: 8, hex: '#9E941A', label: 'pH 8 — Base rất yếu' },
  { ph: 9, hex: '#787A1E', label: 'pH 9 — Base yếu' },
  { ph: 10, hex: '#565E1B', label: 'pH 10 — Base yếu' },
  { ph: 11, hex: '#3A243B', label: 'pH 11 — Base' },
  { ph: 12, hex: '#4B2B5C', label: 'pH 12 — Base' },
  { ph: 13, hex: '#542959', label: 'pH 13 — Base mạnh' },
  { ph: 14, hex: '#331B36', label: 'pH 14 — Base mạnh' },
];

export const PH_STRIP_YELLOW_HEX = '#FACC15';
/** Màu trắng ngà sau khi bromine tẩy màu giấy. */
export const PH_BLEACHED_HEX = '#F5F0DC';

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(
    ar + (br - ar) * k,
    ag + (bg - ag) * k,
    ab + (bb - ab) * k,
  );
}

/** Màu giấy ứng với một giá trị pH (nội suy mượt giữa 2 ô kề nhau). */
export function phToChartColor(ph: number): string {
  const p = Math.max(1, Math.min(14, ph));
  const lo = Math.floor(p);
  const hi = Math.ceil(p);
  if (lo === hi) return PH_CHART_CELLS[lo - 1].hex;
  return lerpHex(
    PH_CHART_CELLS[lo - 1].hex,
    PH_CHART_CELLS[hi - 1].hex,
    p - lo,
  );
}

/** Ô bảng chuẩn gần nhất với một giá trị pH (1–14). */
export function phToNearestCell(ph: number): number {
  return Math.max(1, Math.min(14, Math.round(ph)));
}

export type PhEnvironment = 'acid' | 'neutral' | 'base';

export function classifyPh(ph: number): {
  env: PhEnvironment;
  labelVi: string;
  shortVi: string;
} {
  if (ph < 7) {
    return {
      env: 'acid',
      labelVi: 'Môi trường Acid (pH < 7)',
      shortVi: 'Acid',
    };
  }
  if (ph > 7) {
    return {
      env: 'base',
      labelVi: 'Môi trường Base / Kiềm (pH > 7)',
      shortVi: 'Base / Kiềm',
    };
  }
  return {
    env: 'neutral',
    labelVi: 'Trung tính (pH = 7)',
    shortVi: 'Trung tính',
  };
}

/* ------------------------------------------------------------------ */
/* Đương lượng mol của từng dung dịch khi rót (mmol / mL) — SGK PTN    */
/* ------------------------------------------------------------------ */

export const PH_EQUIVALENTS_PER_ML: Record<
  string,
  { acid: number; base: number; cu: number; br2: number }
> = {
  hcl: { acid: 1.0, base: 0, cu: 0, br2: 0 },
  h2so4: { acid: 2.0, base: 0, cu: 0, br2: 0 },
  hno3: { acid: 1.0, base: 0, cu: 0, br2: 0 },
  naoh: { acid: 0, base: 0.1, cu: 0, br2: 0 },
  cuso4: { acid: 0, base: 0, cu: 0.69, br2: 0 },
  br2: { acid: 0, base: 0, cu: 0, br2: 0.21 },
  agno3: { acid: 0, base: 0, cu: 0, br2: 0 },
  'cu-no3-2': { acid: 0, base: 0, cu: 0.1, br2: 0 },
  'fe-no3-2': { acid: 0, base: 0, cu: 0, br2: 0 },
  'fe-no3-3': { acid: 0, base: 0, cu: 0, br2: 0 },
  'zn-no3-2': { acid: 0, base: 0, cu: 0, br2: 0 },
  feso4: { acid: 0, base: 0, cu: 0, br2: 0 },
  fecl2: { acid: 0, base: 0, cu: 0, br2: 0 },
  febr2: { acid: 0, base: 0, cu: 0, br2: 0 },
  febr3: { acid: 0, base: 0, cu: 0, br2: 0 },
  'fe2-so4-3': { acid: 0, base: 0, cu: 0, br2: 0 },
  cubr2: { acid: 0, base: 0, cu: 0, br2: 0 },
  hbr: { acid: 1.0, base: 0, cu: 0, br2: 0 },
  h3po4: { acid: 1.0, base: 0, cu: 0, br2: 0 },
  hbro: { acid: 0, base: 0, cu: 0, br2: 0 },
  nabro3: { acid: 0, base: 0, cu: 0, br2: 0 },
  fecl3: { acid: 0, base: 0, cu: 0, br2: 0 },
  cucl2: { acid: 0, base: 0, cu: 0.1, br2: 0 },
  'ca-oh-2': { acid: 0, base: 0.04, cu: 0, br2: 0 },
  nacl: { acid: 0, base: 0, cu: 0, br2: 0 },
  water: { acid: 0, base: 0, cu: 0, br2: 0 },
};

/** pH thủy phân tra cứu theo chất tan (ước tính PTN) — tái sử dụng:
 *  dùng khi dung dịch không còn acid/base mạnh tự do. Thứ tự ưu tiên
 *  khi nhiều chất tan cùng có mặt: FeCl₃ / Fe(NO₃)₃ > muối kẽm > Cu(NO₃)₂ >
 *  NaBrO > AgNO₃ > muối trung tính. */
export const DISSOLVED_HYDROLYSIS_PH: Record<string, number> = {
  h3po4: 1.5,
  fecl3: 2.5,
  'fe-no3-3': 2.5,
  febr3: 2.5,
  'fe2-so4-3': 2.5,
  zncl2: 5,
  znso4: 5,
  znbr2: 5,
  'zn-no3-2': 5,
  'cu-no3-2': 4,
  cucl2: 4.5,
  cubr2: 4.5,
  'fe-no3-2': 4.5,
  feso4: 4.5,
  fecl2: 4.5,
  febr2: 4.5,
  hbro: 4.5,
  nahso3: 5,
  'ca-oh-2': 12.4,
  na2s: 11.5,
  na2co3: 11,
  'na2-zn-oh4': 10.5,
  nabro: 10.5,
  na2so3: 9.5,
  nahco3: 8.3,
  'ca-hco3-2': 7.5,
  nano2: 7.5,
  agno3: 5.5,
  cacl2: 7,
  na2so4: 7,
  nano3: 7,
  nacl: 7,
  nabr: 7,
  nabro3: 7,
};

export const DISSOLVED_HYDROLYSIS_PRIORITY: string[] = [
  'h3po4',
  'fecl3',
  'fe-no3-3',
  'febr3',
  'fe2-so4-3',
  'ca-oh-2',
  'zncl2',
  'znso4',
  'znbr2',
  'zn-no3-2',
  'cu-no3-2',
  'cucl2',
  'cubr2',
  'fe-no3-2',
  'feso4',
  'fecl2',
  'febr2',
  'hbro',
  'na2s',
  'na2co3',
  'na2-zn-oh4',
  'nabro',
  'na2so3',
  'nahco3',
  'nahso3',
  'ca-hco3-2',
  'nano2',
  'agno3',
  'cacl2',
  'na2so4',
  'nano3',
  'nacl',
  'nabr',
  'nabro3',
];

/** Đương lượng (mmol) của một lượng dung dịch rót vào bình. */
export function pourEquivalents(
  liquid: TubeLiquidId,
  ml: number,
): { acid: number; base: number; cu: number; br2: number } {
  const e = PH_EQUIVALENTS_PER_ML[liquid ?? 'water'] ?? PH_EQUIVALENTS_PER_ML.water;
  const v = Math.max(0, ml);
  return { acid: e.acid * v, base: e.base * v, cu: e.cu * v, br2: e.br2 * v };
}

/** pH riêng của từng dung dịch tinh khiết (khi chưa có số mol theo dõi). */
export function intrinsicPhOfLiquid(liquid: TubeLiquidId): {
  ph: number;
  bleaching: boolean;
} {
  switch (liquid) {
    case 'hcl':
    case 'h2so4':
    case 'hno3':
    case 'hbr':
      return { ph: 1, bleaching: false };
    case 'h3po4':
      return { ph: 1.5, bleaching: false };
    case 'fecl3':
    case 'febr3':
    case 'fe2-so4-3':
      return { ph: 2.5, bleaching: false };
    case 'cuso4':
    case 'cubr2':
      return { ph: 4.5, bleaching: false };
    case 'br2':
      return { ph: 3.5, bleaching: true };
    case 'naoh':
      return { ph: 13, bleaching: false };
    case 'agno3':
      return { ph: 5.5, bleaching: false };
    case 'cu-no3-2':
      return { ph: 4, bleaching: false };
    case 'zn-no3-2':
      return { ph: 5, bleaching: false };
    case 'fe-no3-2':
    case 'feso4':
    case 'fecl2':
    case 'febr2':
    case 'hbro':
      return { ph: 4.5, bleaching: false };
    case 'fe-no3-3':
      return { ph: 2.5, bleaching: false };
    case 'nabro3':
    case 'water':
    case undefined:
    default:
      return { ph: 7, bleaching: false };
  }
}

/* ------------------------------------------------------------------ */
/* Tính pH từ thành phần dung dịch                                     */
/* ------------------------------------------------------------------ */

export interface PhSolutionInput {
  /** Dung dịch chính trong bình (chất lỏng chiếm ưu thế). */
  liquid: TubeLiquidId;
  /** Tổng thể tích dung dịch trong bình (mL). */
  liquidMl: number;
  /** Số mol đương lượng acid mạnh (H⁺) đã cho vào (mmol). Không có →
   * suy ra từ dung dịch chính + thể tích. */
  acidMmol?: number;
  /** Số mol HNO₃ trong acidMmol (mmol) — phần acid là HNO₃ (sản phẩm
   *  R13), để tách khỏi HCl khi giải lại phản ứng. Không có → coi như
   *  toàn bộ acidMmol là acid gốc (tương thích trạng thái cũ). */
  hno3Mmol?: number;
  /** Số mol đương lượng base (OH⁻) đã cho vào (mmol). */
  baseMmol?: number;
  /** Số mol Cu²⁺ trong bình (mmol) — bẫy kiềm (tạo Cu(OH)₂↓). */
  cuMmol?: number;
  /** Số mol Br₂ trong bình (mmol) — bẫy kiềm + tẩy màu giấy. */
  br2Mmol?: number;
  /** Số mol Ag⁺ trong bình (mmol) — AgNO₃ dư (R13/R14), thủy phân nhẹ
   *  cho pH ≈ 5,5 khi không còn acid/base mạnh. */
  agMmol?: number;
  /** Các chất đã hòa tan trong dung dịch (id → mmol) — tái sử dụng:
   *  để suy pH thủy phân của muối chủ đạo (VD: FeCl₃ → pH ≈ 2–3;
   *  ZnCl₂ → pH ≈ 5) khi không còn acid/base mạnh tự do. */
  dissolvedMmol?: Record<string, number>;
  /** Phản ứng rắn + lỏng đang diễn ra trong bình (nếu có). */
  gasReaction?: TubeReactionId;
  /** Tiến trình phản ứng rắn + lỏng (0..1). */
  reactionProgress?: number;
  /** Khối lượng chất rắn đã phản ứng / hòa tan (g) — để trừ H⁺ đã
   * tiêu thụ (Zn, CaCO₃) hoặc cộng OH⁻ đã giải phóng. */
  solidReactedG?: number;
  /** Chất rắn đang phản ứng (để biết hệ số tiêu thụ H⁺). */
  solidType?: TubeSolidId;
  /** Phản ứng lỏng – lỏng đã xảy ra (trung hòa, kết tủa...). */
  liquidReaction?: LiquidReactionId;
}

export interface PhMeasurement {
  /** pH đọc trên thang giấy 1–14 (đã kẹp). */
  ph: number;
  /** pH lý thuyết chưa kẹp (VD: acid 1 M ≈ 0) — để giải thích. */
  phTheoretical: number;
  /** Nhãn hiển thị: 'pH ≈ 1' | 'pH = 7' | 'pH ≈ 14' ... */
  phLabel: string;
  env: PhEnvironment;
  envLabelVi: string;
  /** Màu giấy ứng với pH đo được (hex). */
  colorHex: string;
  /** Ô bảng chuẩn gần nhất (1–14) để khoanh sáng khi so màu. */
  nearestCell: number;
  /** Giấy có bị tẩy màu (Br₂ còn dư) — sau ~1 s sẽ nhạt sang trắng ngà. */
  bleaching: boolean;
  /** Nhãn dung dịch đã đo (tiếng Việt) để hiện trên thẻ kết quả. */
  sourceLabelVi: string;
  /** Giải thích ngắn gọn vì sao pH ra như vậy (SGK). */
  explanation: string;
}

const MOLAR_MASS: Record<string, number> = {
  zn: 65.38,
  caco3: 100.09,
  naoh: 40.0,
  s: 32.06,
  fe: 55.85,
  cu: 63.55,
  p: 30.97,
};

function liquidLabelVi(liquid: TubeLiquidId): string {
  switch (liquid) {
    case 'hno3':
      return 'Dung dịch HNO₃ (từ AgNO₃ + HCl)';
    case 'fecl3':
      return 'Dung dịch FeCl₃';
    case 'h3po4':
      return 'Dung dịch H₃PO₄ (từ P₂O₅ + H₂O)';
    case 'hcl':
      return 'Dung dịch HCl 1 M';
    case 'h2so4':
      return 'Dung dịch H₂SO₄ 1 M';
    case 'cuso4':
      return 'Dung dịch CuSO₄ 10%';
    case 'br2':
      return 'Dung dịch Br₂ 1 M';
    case 'naoh':
      return 'Dung dịch NaOH';
    case 'agno3':
      return 'Dung dịch AgNO₃ 0,1 M';
    case 'cu-no3-2':
      return 'Dung dịch Cu(NO₃)₂';
    case 'fe-no3-2':
      return 'Dung dịch Fe(NO₃)₂';
    case 'fe-no3-3':
      return 'Dung dịch Fe(NO₃)₃';
    case 'zn-no3-2':
      return 'Dung dịch Zn(NO₃)₂';
    case 'feso4':
      return 'Dung dịch FeSO₄';
    case 'fecl2':
      return 'Dung dịch FeCl₂';
    case 'febr3':
      return 'Dung dịch FeBr₃';
    case 'febr2':
      return 'Dung dịch FeBr₂';
    case 'cubr2':
      return 'Dung dịch CuBr₂';
    case 'hbr':
      return 'Dung dịch HBr';
    case 'hbro':
      return 'Dung dịch HBrO';
    case 'nabro3':
      return 'Dung dịch NaBrO₃';
    case 'fe2-so4-3':
      return 'Dung dịch Fe₂(SO₄)₃';
    case 'water':
      return 'Nước cất (H₂O)';
    case undefined:
    default:
      return 'Dung dịch trong bình';
  }
}

export function measureSolutionPh(input: PhSolutionInput): PhMeasurement {
  const rawMl = input.liquidMl ?? 0;
  const totalMl = Math.max(1, Number.isFinite(rawMl) ? rawMl : 0);
  const hasMoleTracking =
    input.acidMmol !== undefined ||
    input.baseMmol !== undefined ||
    input.cuMmol !== undefined ||
    input.br2Mmol !== undefined ||
    input.agMmol !== undefined ||
    input.dissolvedMmol !== undefined;

  // --- 1. Số mol khởi điểm: từ theo dõi, hoặc suy ra từ dung dịch tinh khiết.
  let acid = 0;
  let base = 0;
  let cu = 0;
  let br2 = 0;
  let ag = 0;
  if (hasMoleTracking) {
    acid = input.acidMmol ?? 0;
    base = input.baseMmol ?? 0;
    cu = input.cuMmol ?? 0;
    br2 = input.br2Mmol ?? 0;
    ag = input.agMmol ?? 0;
  } else {
    const eq = pourEquivalents(input.liquid, totalMl);
    acid = eq.acid;
    base = eq.base;
    cu = eq.cu;
    br2 = eq.br2;
  }

  // --- 2. Acid bị tiêu thụ bởi chất rắn đang phản ứng (Zn, CaCO₃).
  // NaOH rắn đã được cộng vào baseMmol lúc múc thả nên KHÔNG cộng lại.
  const reactedG = Math.max(0, input.solidReactedG ?? 0);
  const rx = input.gasReaction ?? 'none';
  if (reactedG > 0 && (rx === 'zn-hcl' || rx === 'zn-h2so4')) {
    acid = Math.max(0, acid - 2 * ((reactedG / MOLAR_MASS.zn) * 1000));
  } else if (reactedG > 0 && (rx === 'fe-hcl' || rx === 'fe-h2so4')) {
    acid = Math.max(0, acid - 2 * ((reactedG / MOLAR_MASS.fe) * 1000));
  } else if (reactedG > 0 && (rx === 'caco3-hcl' || rx === 'caco3-h2so4')) {
    acid = Math.max(0, acid - 2 * ((reactedG / MOLAR_MASS.caco3) * 1000));
  }

  // --- 3. OH⁻ bị "bẫy" bởi Cu²⁺ (kết tủa Cu(OH)₂) rồi bởi Br₂
  // (2NaOH + Br₂ → NaBr + NaBrO + H₂O) trước khi làm tăng pH.
  const baseAfterCu = Math.max(0, base - 2 * cu);
  const cuRemaining = Math.max(0, cu - base / 2);
  const baseAfterBr = Math.max(0, baseAfterCu - 2 * br2);
  const br2Remaining = Math.max(0, br2 - baseAfterCu / 2);
  const bleaching = br2Remaining > 0.02;

  // --- 3b. Chất tan chủ đạo (tái sử dụng): khi không còn acid/base
  // mạnh tự do, pH theo thủy phân của muối hòa tan. Ưu tiên chất có
  // tính thủy phân mạnh nhất còn lại với lượng đáng kể (> 0,02 mmol).
  let dominantDissolvedPh: number | null = null;
  let dominantDissolvedExplanation = '';
  const dissolved = input.dissolvedMmol;
  if (dissolved) {
    const hbrMmol = dissolved['hbr'] ?? 0;
    if (hbrMmol > 0.02) {
      const hConc = hbrMmol / totalMl;
      dominantDissolvedPh = -Math.log10(Math.max(1e-14, hConc));
      dominantDissolvedExplanation = `Acid mạnh HBr phân li hoàn toàn — dung dịch có pH ≈ ${Math.max(1, dominantDissolvedPh).toFixed(1).replace('.', ',')} (ước tính PTN).`;
    }
    // --- 3a. H₃PO₄ (từ P₂O₅ + H₂O, bài P + O₂ R18): acid yếu đa nấc —
    // pH tính từ Ka1 theo nồng độ thực tế, KHÔNG tra bảng cố định.
    // VD: 0,458 g P₂O₅ trong 10 mL → H₃PO₄ 0,65 M → pH ≈ 1,1.
    const h3po4Mmol = dissolved['h3po4'] ?? 0;
    if (dominantDissolvedPh === null && h3po4Mmol > 0.02) {
      const concM = h3po4Mmol / totalMl; // mmol/mL = mol/L
      const ka1 = 7.5e-3;
      const hConc = (-ka1 + Math.sqrt(ka1 * ka1 + 4 * ka1 * concM)) / 2;
      dominantDissolvedPh = -Math.log10(Math.max(1e-14, hConc));
      dominantDissolvedExplanation = `Acid photphoric H₃PO₄ phân li nấc 1 (Ka1 = 7,5×10⁻³) — dung dịch có pH ≈ ${dominantDissolvedPh.toFixed(1).replace('.', ',')} (ước tính PTN).`;
    }
    if (dominantDissolvedPh === null) for (const id of DISSOLVED_HYDROLYSIS_PRIORITY) {
      const mmol = dissolved[id] ?? 0;
      if (mmol > 0.02 && DISSOLVED_HYDROLYSIS_PH[id] !== undefined) {
        dominantDissolvedPh = DISSOLVED_HYDROLYSIS_PH[id];
        const formula =
          id === 'fecl3' || id === 'fe-no3-3' || id === 'febr3' || id === 'fe2-so4-3'
            ? 'Fe³⁺'
            : id === 'zncl2' || id === 'znso4' || id === 'znbr2' || id === 'zn-no3-2'
              ? 'Zn²⁺'
              : id === 'cu-no3-2' || id === 'cubr2'
                ? 'Cu²⁺'
                : id === 'fe-no3-2' || id === 'feso4' || id === 'fecl2' || id === 'febr2'
                  ? 'Fe²⁺'
                  : id === 'nabro'
                    ? 'BrO⁻'
                    : id === 'agno3'
                      ? 'Ag⁺'
                      : 'muối';
        dominantDissolvedExplanation =
          dominantDissolvedPh === 7
            ? 'Dung dịch chỉ còn muối trung tính đã hòa tan — pH = 7.'
            : `Ion ${formula} thủy phân trong nước — dung dịch có pH ≈ ${dominantDissolvedPh.toString().replace('.', ',')} (ước tính PTN).`;
        break;
      }
    }
  }

  // --- 4. Trung hòa acid – base CÒN DƯ (sau khi Cu²⁺/Br₂ đã bẫy OH⁻).
  const netAcid = acid - baseAfterBr;
  let phTheoretical: number;
  let explanation: string;
  const srcLabel = liquidLabelVi(input.liquid);
  if (netAcid > 0.05) {
    const hConc = netAcid / totalMl; // mmol/mL = mol/L
    phTheoretical = -Math.log10(Math.max(1e-14, hConc));
    explanation =
      input.liquidReaction === 'naoh-hcl' || input.liquidReaction === 'naoh-h2so4'
        ? 'Acid còn dư sau khi trung hòa một phần với NaOH — dung dịch vẫn mang tính acid.'
        : `${srcLabel} chứa H⁺ dư — giấy chỉ thị vạn năng chuyển sang màu đỏ cam của vùng acid.`;
  } else if (netAcid < -0.05) {
    const ohConc = -netAcid / totalMl;
    phTheoretical = 14 + Math.log10(Math.max(1e-14, ohConc));
    explanation =
      input.liquidReaction === 'naoh-hcl' || input.liquidReaction === 'naoh-h2so4'
        ? 'NaOH còn dư sau khi trung hòa acid — dung dịch mang tính kiềm.'
        : 'Dung dịch chứa OH⁻ dư — giấy chỉ thị vạn năng chuyển sang màu tím của vùng kiềm.';
  } else if (acid + baseAfterBr > 0.05) {
    // Acid và base vừa đủ nhau → trung hòa hoàn toàn.
    phTheoretical = 7;
    explanation =
      'Acid và base trung hòa vừa đủ nhau (H⁺ + OH⁻ → H₂O) — dung dịch về trung tính, pH = 7.';
  } else if (cuRemaining > 0.02) {
    // Chỉ còn Cu²⁺ (không acid/base mạnh tự do): thủy phân cho pH ~4,5.
    // Trường hợp này bao gồm cả khi OH⁻ đã bị Cu²⁺ "bẫy" hết thành
    // Cu(OH)₂↓ — dung dịch vẫn acid yếu, không thể về trung tính.
    phTheoretical = 4.5;
    explanation =
      'Ion Cu²⁺ thủy phân trong nước tạo môi trường acid yếu — dung dịch CuSO₄ có pH ≈ 4–5.';
  } else if (br2Remaining > 0.02) {
    phTheoretical = 3.5;
    explanation =
      'Nước bromine có tính acid nhẹ (pH ≈ 3–4) và tính oxi hóa mạnh — giấy chuyển cam nhẹ rồi bị tẩy nhạt dần sang trắng ngà.';
  } else if (ag > 0.02) {
    // Chỉ còn Ag⁺ (AgNO₃ dư sau R13/R14): thủy phân rất nhẹ, pH ≈ 5,5.
    phTheoretical = 5.5;
    explanation =
      'Ion Ag⁺ thủy phân rất nhẹ — dung dịch AgNO₃ dư có pH ≈ 5–6.';
  } else if (dominantDissolvedPh !== null) {
    // Tái sử dụng: dung dịch chỉ còn muối đã hòa tan (không còn
    // acid/base mạnh tự do) — pH theo chất tan chủ đạo.
    phTheoretical = dominantDissolvedPh;
    explanation = dominantDissolvedExplanation;
  } else if (
    (rx === 'zn-hcl' || rx === 'zn-h2so4') &&
    reactedG > 0 &&
    input.liquid !== 'water'
  ) {
    // Kẽm đã tiêu thụ hết H⁺: dung dịch còn lại là ZnCl₂ — ion Zn²⁺ thủy
    // phân cho môi trường acid yếu (pH ≈ 5), không phải trung tính.
    phTheoretical = 5;
    explanation =
      'Kẽm đã phản ứng hết với acid, dung dịch còn lại là ZnCl₂ — ion Zn²⁺ thủy phân tạo môi trường acid yếu (pH ≈ 5).';
  } else if (input.liquid === 'agno3') {
    phTheoretical = 5.5;
    explanation =
      'Dung dịch AgNO₃ thủy phân rất nhẹ, hơi acid (pH ≈ 5–6).';
  } else if (input.liquid === 'cu-no3-2') {
    phTheoretical = 4;
    explanation =
      'Ion Cu²⁺ thủy phân trong nước tạo môi trường acid yếu (pH ≈ 4).';
  } else if (input.liquid === 'fe-no3-2') {
    phTheoretical = 4.5;
    explanation =
      'Ion Fe²⁺ thủy phân nhẹ trong nước tạo môi trường acid yếu (pH ≈ 4,5).';
  } else if (input.liquid === 'fe-no3-3') {
    phTheoretical = 2.5;
    explanation =
      'Ion Fe³⁺ thủy phân mạnh trong nước tạo môi trường acid rõ (pH ≈ 2,5).';
  } else {
    phTheoretical = 7;
    explanation =
      'Dung dịch không chứa acid hay base mạnh — giấy giữ màu vàng ô-liu của môi trường trung tính.';
  }

  const safePhTheoretical = Number.isFinite(phTheoretical) ? phTheoretical : 7;
  const ph = Math.max(1, Math.min(14, safePhTheoretical));
  const cls = classifyPh(ph);
  const colorHex = bleaching
    ? lerpHex(phToChartColor(ph), PH_BLEACHED_HEX, 0)
    : phToChartColor(ph);
  const phLabel =
    ph === 7
      ? 'pH = 7'
      : phTheoretical < 1
        ? 'pH ≈ 1'
        : phTheoretical > 14
          ? 'pH ≈ 14'
          : `pH ≈ ${trimPh(ph)}`;

  return {
    ph,
    phTheoretical,
    phLabel,
    env: cls.env,
    envLabelVi: cls.labelVi,
    colorHex,
    nearestCell: phToNearestCell(ph),
    bleaching,
    sourceLabelVi: srcLabel,
    explanation,
  };
}

function trimPh(ph: number): string {
  const rounded = Math.round(ph * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Đo pH của riêng dung dịch trong pipette.
 *  `tracked` (tùy chọn): số mol thực tế pipette đang mang khi hút từ
 *  BÌNH (tái sử dụng — quy tắc vàng: không tính lại từ nồng độ lọ).
 *  Không có `tracked` → đo dung dịch tinh khiết như cũ. */
export function measurePipetteLiquid(
  liquid: TubeLiquidId,
  ml: number,
  tracked?: {
    acidMmol?: number;
    baseMmol?: number;
    cuMmol?: number;
    br2Mmol?: number;
    agMmol?: number;
    dissolvedMmol?: Record<string, number>;
  },
): PhMeasurement {
  if (tracked) {
    return measureSolutionPh({
      liquid,
      liquidMl: Math.max(0.5, ml),
      acidMmol: tracked.acidMmol,
      baseMmol: tracked.baseMmol,
      cuMmol: tracked.cuMmol,
      br2Mmol: tracked.br2Mmol,
      agMmol: tracked.agMmol,
      dissolvedMmol: tracked.dissolvedMmol,
    });
  }
  return measureSolutionPh({ liquid, liquidMl: Math.max(0.5, ml) });
}

/* ------------------------------------------------------------------ */
/* Văn bản giải thích quỳ tím / giấy vạn năng (thẻ thông tin)          */
/* ------------------------------------------------------------------ */

export const LITMUS_EXPLANATION_VI =
  'Quỳ tím chiết từ địa y, chất chỉ thị là acid yếu azolitmin (HIn ⇌ In⁻ + H⁺). ' +
  'Môi trường acid (dư H⁺) đẩy cân bằng về dạng HIn → quỳ hóa ĐỎ; môi trường base ' +
  '(OH⁻ lấy H⁺) đẩy về dạng In⁻ → quỳ hóa XANH; trung tính → quỳ giữ màu TÍM. ' +
  'Đổi màu THUẬN NGHỊCH (đổi qua lại nhiều lần được) và diễn ra trong khoảng pH 4,5–8,3, ' +
  'không đổi đột ngột đúng tại pH 7. Giấy chỉ thị VẠN NĂNG khác giấy quỳ: nó cho số pH ' +
  'gần đúng (1–14) khi so màu với bảng chuẩn, còn giấy quỳ chỉ phân biệt acid / base.';

export const PH_PAPER_INFO_VI =
  'Giấy chỉ thị vạn năng pH 1–14: nhúng mẩu giấy vào dung dịch (hoặc nhỏ 1 giọt lên giấy), ' +
  'đợi màu loang đều (~0,8 giây) rồi so màu với bảng chuẩn để đọc pH gần đúng. ' +
  'Acid mạnh (HCl, H₂SO₄ 1 M) → đỏ cam (pH ≈ 1); CuSO₄ → cam vàng (pH ≈ 4–5); ' +
  'nước cất hoặc dung dịch trung hòa vừa đủ → vàng ô-liu (pH = 7); NaOH → tím đậm (pH ≈ 13–14); ' +
  'nước bromine làm giấy chuyển cam nhẹ rồi tẩy nhạt dần sang trắng ngà.';
