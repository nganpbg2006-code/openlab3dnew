/**
 * Máy trạng thái thí nghiệm Đốt phosphor đỏ trong khí oxi (R18):
 * 4P + 5O₂ → 2P₂O₅ (viết theo P₄: P₄ + 5O₂ → P₄O₁₀).
 *
 * Nguồn: SGK Hóa 8 Bài 24 "Tính chất của oxi" (đốt phi kim trong oxi
 * tinh khiết — thí nghiệm mẫu); nhãn cụm trong mạng nơ-ron là
 * "Bài 21 — KHTN 9" + chú thích "thí nghiệm minh họa theo SGK Hóa 8
 * Bài 24 (chương trình cũ)" theo quyết định của Tran (SGK-KHTN-AUDIT.md).
 * Video tham khảo: TikTok @thinghiemne 7218026921932655899 (P đỏ trong
 * lọ thủy tinh, muỗng đốt, bình cầu nạp sẵn O₂ tinh khiết: chớp sáng
 * trắng-vàng chói lòa, khói trắng dày đặc).
 *
 * MÔ HÌNH TỰ DO — Tran chốt 22:51 +07 ngày 2026-12-03 (áp dụng cho cả
 * Al + P): KHÔNG hiện các bước trong panel, KHÔNG khóa bước — học sinh
 * tự do làm; engine tính kết quả từ TRẠNG THÁI (có P trên muỗng không /
 * bao nhiêu, P đã cháy chưa, bình O₂ mở hay đóng, kính
 * bật chưa, bình nóng hay nguội, khói đã tan chưa), không có biến "đang
 * ở bước mấy". Trình tự chuẩn 9 bước chỉ là tham khảo.
 * (Tran quyết 13:00 +07 ngày 2026-12-04: XÓA tủ hút — mở bình khí thì
 * hiện cảnh báo khí 3 giây, không chặn thao tác.)
 * Hệ cảnh báo 2 mức + TẤT CẢ mức chặn đỏ GIỮ NGUYÊN. KHÔNG có bàn tay
 * trong phòng thí nghiệm — nhắc an toàn chỉ là dòng chữ cảnh báo phía
 * trên panel.
 *
 * Ma trận kết quả N1–N16 (theo trạng thái, không khóa bước):
 * N1 P chưa đốt mà đưa vào bình O₂ → không phản ứng (vàng, chỉ cảnh báo)
 * N2 Đốt P trên đèn cồn TRƯỚC khi mở bình O₂ → cháy vàng cam trong không
 *    khí; mở bình sau rồi đưa vào thì cháy bùng như thường (không cảnh báo)
 * N3 Mở bình O₂ → mở được; hiện cảnh báo khí 3 giây (khói P₂O₅ độc),
 *    không chặn thao tác
 * N4 Phản ứng đang chạy → chạy bình thường; bảng đỏ khói độc ở lại đến
 *    khi khói tan (đỏ, chỉ cảnh báo)
 * N5 Đưa muỗng đang cháy vào bình khi kính CHƯA BẬT → chạy bình thường;
 *    dòng cảnh báo "Ánh sáng rất chói — bật kính bảo hộ"; màn hình hơi lóa
 *    (vàng, chỉ cảnh báo)
 * N6 Chọn lượng P ≥ 0,5 g → KHÔNG cho chọn (đỏ, chặn)
 * N7 Đậy kín hoàn toàn bình khi đang cháy → KHÔNG cho đậy kín — nút chỉ
 *    đậy được khi còn khe thoát khói (đỏ, chặn)
 * N8 Lấy P bằng con trỏ trực tiếp (không dùng thìa inox) → chặn (đỏ)
 * N9 Chạm bình/muỗng đang nóng khi chưa nguội → chặn (đỏ)
 * N10 Mở bình khi khói trắng chưa tan → chặn mở đến khi khói tan (đỏ)
 * N11 Phun nước vào bình khi bình còn nóng → chưa phun được — đợi nguội
 *     hẳn rồi phun (vàng, giữ thao tác đến khi nguội)
 * N12 Đặt muỗng đang cháy gần vật dễ cháy/dung môi → KHÔNG đặt được
 *     (đỏ, chặn đặt)
 * N13 Lọ P đỏ để mở nắp lâu/để nơi ẩm, gần nguồn lửa → cảnh báo đậy kín
 *     ngay (vàng, chỉ cảnh báo); để ẩm lâu (> 120 s) thì P vón cục, cháy
 *     yếu hơn (hiệu ứng × 0,6)
 * N14 Lấy P khi lọ đã hết/muỗng đang trống → no-op + gợi ý (không cảnh báo)
 * N15 Đốt P trong không khí rồi KHÔNG đưa vào bình O₂ → cháy vàng cam yếu
 *     hơn, hết P thì tắt; gợi ý đưa nhanh vào bình O₂ để so sánh (không
 *     cảnh báo)
 * N16 Dọn dẹp/cất bình khi bình còn nóng → như N9 (đỏ, chặn đến khi nguội)
 *
 * Trường hợp nguy hiểm #1–#12 tương ứng các dòng trên (trừ #4 "nhầm P đỏ
 * với P trắng" — KHÔNG ÁP DỤNG vì app chưa có phosphor trắng; giữ nguyên
 * số thứ tự các trường hợp còn lại).
 *
 * Trạng thái sống trên instanceState của BÌNH O₂ (OL3D-EQP-O2F-0001 —
 * dùng chung với bài Al), tiền tố pO2*. Nắp lọ P đỏ đồng bộ thêm lên
 * instance của lọ (pO2JarOpen) như Al làm với lọ bột nhôm.
 *
 * Định lượng: bình O₂ 250 mL = 0,0101 mol O₂; điểm vừa đủ 0,25 g P.
 * Chuẩn 0,2 g P → P₂O₅ 0,458 g, O₂ dư 50 mL. 0,1 g → P₂O₅ 0,229 g,
 * O₂ dư 150 mL. 0,5 g → P dư 0,25 g, P₂O₅ 0,573 g. Kiểm chứng chéo SGK
 * Hóa 8 Bài 4/tr.84: 12,4 g P + 17 g O₂ → P hết, O₂ dư 0,03 mol,
 * P₂O₅ 28,4 g.
 * Bước phụ hòa tan: P₂O₅ + 3H₂O → 2H₃PO₄. 0,458 g P₂O₅ trong 10 mL
 * nước → H₃PO₄ ≈ 0,65 M → pH ≈ 1,1 (hiển thị "pH ≈ 1–2"); quỳ xanh → đỏ.
 */
import type { LabSoundPhenomenonType } from '../dong-co-am-thanh-phong-lab';
import { showGasWarning } from '../canh-bao-khi';
import {
  effectScale,
  MOLAR_VOLUME_L_PER_MOL,
  solveStoichiometry,
  type StoichSolution,
} from '../hoa-chat/dinh-luong';

/* ------------------------------------------------------------------ */
/* Hằng số                                                             */
/* ------------------------------------------------------------------ */

export const P_O2_EQUATION = '4P + 5O₂ → 2P₂O₅';
export const P_O2_DISSOLVE_EQUATION = 'P₂O₅ + 3H₂O → 2H₃PO₄';
/** Thể tích bình O₂ nạp sẵn (mL) — dùng chung bình với bài Al. */
export const P_O2_FLASK_ML = 250;
/** Lượng P mặc định (g) — Tran chốt 23:20 +07 ngày 2026-12-03. */
export const P_DEFAULT_AMOUNT_G = 0.2;
/** Nút chọn nhanh lượng P (g). */
export const P_QUICK_AMOUNTS_G = [0.1, 0.25] as const;
/** Ngưỡng chặn đỏ: chọn ≥ 0,5 g thì KHÔNG cho chọn (N6). */
export const P_MAX_AMOUNT_G = 0.5;
/** Khối lượng P trong lọ Johnson Fine Chemicals (g). */
export const P_JAR_MASS_G = 25;
/** Tốc độ cháy của P trên muỗng trong không khí (g/s): 0,2 g cháy ~4 s. */
export const P_AIR_BURN_RATE_G_PER_SEC = 0.05;
/** Thời gian cháy bùng của P trong bình O₂ tinh khiết (s). */
export const P_FLASK_BURN_SEC = 2.5;
/** Khói P₂O₅ tan hết sau ~20 s (không còn tủ hút — tan theo thông gió tự nhiên). */
export const P_SMOKE_CLEAR_SEC = 20;
/** Ngưỡng khói cho phép mở bình (N10): khói > 0,15 thì chưa mở được. */
export const P_SMOKE_OPEN_THRESHOLD = 0.15;
/** Thời gian nguội bình/muỗng sau khi cháy xong (s) — như bài Al. */
export const P_COOL_DOWN_SEC = 4;
/** Lọ P mở nắp > 30 s → báo vàng (N13); > 120 s → P vón cục, cháy yếu. */
export const P_JAR_OPEN_WARN_SEC = 30;
export const P_JAR_DAMP_SEC = 120;
/** Mỗi lần phun bình tia cho 10 mL nước vào bình. */
export const P_DISSOLVE_WATER_ML = 10;
/** Nhiệt tỏa ra: ΔH = −3010 kJ/phản ứng (2 mol P₂O₅; ΔH_f P₂O₅ =
 * −1505 kJ/mol) → 3010 / 124 g P ≈ 24,27 kJ/g P. */
export const P_HEAT_KJ_PER_G = 24.27;
/** Khối lượng P₂O₅ tạo ra trên 1 g P cháy hết: 142 / 62 ≈ 2,290 g. */
export const P2O5_MASS_PER_G_P = 142 / 62;
/** Ka1 của H₃PO₄ (25 °C) — để tính pH dung dịch sau khi hòa tan P₂O₅. */
export const P_H3PO4_KA1 = 7.5e-3;

/** Dòng cảnh báo an toàn hiện phía trên panel (CHỈ LÀ DÒNG CHỮ — không có bàn tay). */
export const P_O2_SAFETY_NOTE_VI =
  'An toàn: đeo kính bảo hộ + găng tay. Khói P₂O₅ rất độc và ăn mòn — mở bình thì hiện cảnh báo khí 3 giây, tránh hít phải, mở cửa thông gió; đợi khói tan hẳn, bình nguội hẳn mới mở bình và phun nước. Không cầm trực tiếp phosphor bằng tay.';

/* ------------------------------------------------------------------ */
/* Trạng thái                                                          */
/* ------------------------------------------------------------------ */

export interface PO2State {
  ppeOn: boolean;
  /** Lọ P đỏ đang mở nắp. */
  jarOpen: boolean;
  /** Thời gian lọ đã mở nắp (s) — tích lũy khi jarOpen. */
  jarOpenSec: number;
  /** P còn trong lọ (g) — hết thì không lấy được nữa (N14). */
  jarRemainingG: number;
  /** Lượng P mỗi lần lấy (g) — ô nhập số tự do, mặc định 0,2 g. */
  amountG: number;
  /** Đã thử chọn lượng ≥ 0,5 g (N6) — chặn đỏ đến khi giảm lượng. */
  amountBlocked: boolean;
  /** P đang nằm trên muỗng đốt (g). */
  powderOnSpoonG: number;
  /** P trên muỗng đang cháy trong không khí (vàng cam). */
  spoonIgnited: boolean;
  /** P còn lại đang cháy trên muỗng (g) — giảm dần 0,05 g/s. */
  spoonAirBurnRemainingG: number;
  /** P trên muỗng đã cháy hết trong không khí mà chưa đưa vào bình (N15). */
  airBurnDone: boolean;
  /** Muỗng đang ở trong bình O₂ (đã đưa vào, chưa lấy ra). */
  spoonInFlask: boolean;
  /** Bình O₂ đang mở nút. */
  flaskOpen: boolean;
  /** Nút bình đang đậy có khe thoát khói (trạng thái đậy thường). */
  flaskVented: boolean;
  /** Nút bình đậy kín hoàn toàn (chỉ khi không cháy, đã nguội). */
  flaskSealed: boolean;
  /** O₂ còn trong bình (mL). */
  o2RemainingMl: number;
  /** P đang cháy bùng trong bình O₂. */
  burning: boolean;
  /** Tiến độ cháy trong bình (0..1). */
  burnProgress: number;
  /** Thời gian đã cháy trong bình (s). */
  burnTimeSec: number;
  /** Lượng P đưa vào bình lúc bắt đầu cháy (g) — để tính định lượng. */
  flaskBurnMassG: number;
  /** P đã cháy hết trong bình (g). */
  pBurnedG: number;
  /** P₂O₅ tạo ra, còn bám trong bình (g). */
  p2o5MassG: number;
  /** Mức khói trắng P₂O₅ trong bình (0..1). */
  smokeLevel: number;
  /** Thời gian còn lại để bình/muỗng nguội hẳn (s). */
  hotSec: number;
  /** Nước đã phun vào bình để hòa tan P₂O₅ (mL). */
  dissolvedMl: number;
  /** H₃PO₄ tạo ra khi hòa tan P₂O₅ (mmol). */
  h3po4Mmol: number;
  /** pH dung dịch sau khi hòa tan (null khi chưa hòa tan). */
  solutionPh: number | null;
  /** P còn dư trên muỗng sau khi O₂ hết (g). */
  residueG: number;
  /** P đã bị ẩm do lọ mở nắp quá lâu (> 120 s) — cháy yếu hơn (× 0,6). */
  dampPowder: boolean;
  /** Cờ dính — đã thử lấy P bằng tay trần (N8). */
  bareHandUsed: boolean;
  /** Cờ dính — đã chạm bình/muỗng đang nóng (N9/N16). */
  touchedHot: boolean;
  /** Cờ dính — muỗng đang cháy đặt gần vật dễ cháy (N12). */
  flammablesNear: boolean;
  /** Số lần đã đốt P trong bình O₂. */
  burnCount: number;
  /** Đã hoàn thành ít nhất một lần đốt trong bình O₂. */
  finished: boolean;
}

export function initialPO2State(): PO2State {
  return {
    ppeOn: false,
    jarOpen: false,
    jarOpenSec: 0,
    jarRemainingG: P_JAR_MASS_G,
    amountG: P_DEFAULT_AMOUNT_G,
    amountBlocked: false,
    powderOnSpoonG: 0,
    spoonIgnited: false,
    spoonAirBurnRemainingG: 0,
    airBurnDone: false,
    spoonInFlask: false,
    flaskOpen: false,
    flaskVented: false,
    flaskSealed: false,
    o2RemainingMl: P_O2_FLASK_ML,
    burning: false,
    burnProgress: 0,
    burnTimeSec: 0,
    flaskBurnMassG: 0,
    pBurnedG: 0,
    p2o5MassG: 0,
    smokeLevel: 0,
    hotSec: 0,
    dissolvedMl: 0,
    h3po4Mmol: 0,
    solutionPh: null,
    residueG: 0,
    dampPowder: false,
    bareHandUsed: false,
    touchedHot: false,
    flammablesNear: false,
    burnCount: 0,
    finished: false,
  };
}

/** Bình/muỗng đang nóng (chưa nguội hẳn) — chạm vào hay dọn dẹp đều bị chặn. */
export function pO2IsHot(state: PO2State): boolean {
  return state.burning || state.spoonIgnited || state.hotSec > 0.001;
}

/* ------------------------------------------------------------------ */
/* Định lượng (gọi solveStoichiometry R18)                            */
/* ------------------------------------------------------------------ */

export interface PO2StoichResult {
  pBurnedG: number;
  pExcessG: number;
  p2o5MassG: number;
  o2RemainingMl: number;
  o2UsedMl: number;
  heatKj: number;
  effectScale: number;
}

/** Số mol phản ứng mẫu (0,2 g P chuẩn) — để tính effectScale. */
const P_SAMPLE_EXTENT_MOL = P_DEFAULT_AMOUNT_G / 31 / 4;

function toPO2Result(solution: StoichSolution, o2InputMl: number): PO2StoichResult {
  const pBurned = (solution.reactedMoles['p'] ?? 0) * 31;
  const pExcess = solution.excess['p']?.grams ?? 0;
  const p2o5 = solution.products['p2o5']?.grams ?? 0;
  const o2ReactedMl =
    (solution.reactedMoles['o2'] ?? 0) * MOLAR_VOLUME_L_PER_MOL * 1000;
  return {
    pBurnedG: pBurned,
    pExcessG: pExcess,
    p2o5MassG: p2o5,
    o2RemainingMl: Math.max(0, o2InputMl - o2ReactedMl),
    o2UsedMl: Math.max(0, o2ReactedMl),
    heatKj: pBurned * P_HEAT_KJ_PER_G,
    effectScale: effectScale(solution.extentMoles, P_SAMPLE_EXTENT_MOL),
  };
}

/** Đốt P trong bình O₂ 250 mL: P cháy đến khi hết P hoặc hết O₂. */
export function solvePO2Flask(pMassG: number, o2RemainingMl: number): PO2StoichResult {
  return toPO2Result(
    solveStoichiometry('p-o2', [
      { speciesId: 'p', amount: pMassG, unit: 'g' },
      { speciesId: 'o2', amount: o2RemainingMl, unit: 'mL' },
    ]),
    o2RemainingMl,
  );
}

/** Đốt P trong không khí mở (O₂ dư vô hạn) — để so sánh với trong bình O₂. */
export function solvePO2Air(pMassG: number): PO2StoichResult {
  return toPO2Result(
    solveStoichiometry('p-o2', [
      { speciesId: 'p', amount: pMassG, unit: 'g' },
      { speciesId: 'o2', amount: 21000, unit: 'mL' },
    ]),
    21000,
  );
}

/** Tỉ lệ hiệu ứng (độ chói của chớp sáng, độ dày khói) theo lượng P cháy. */
export function pO2EffectScale(burnedG: number, damp: boolean): number {
  const base = Math.max(0.15, Math.min(1.5, burnedG / P_DEFAULT_AMOUNT_G));
  return damp ? base * 0.6 : base;
}

/**
 * Hòa tan P₂O₅ trong nước: P₂O₅ + 3H₂O → 2H₃PO₄.
 * Trả về số mmol H₃PO₄ và pH (tính từ Ka1 = 7,5×10⁻³, bỏ qua nấc 2–3
 * vì Ka2, Ka3 nhỏ hơn Ka1 hàng trăm lần ở nồng độ này).
 * VD: 0,458 g P₂O₅ trong 10 mL → H₃PO₄ ≈ 0,65 M → pH ≈ 1,1.
 */
export function dissolveP2O5(p2o5MassG: number, waterMl: number): {
  h3po4Mmol: number;
  ph: number;
} {
  const p2o5Mol = Math.max(0, p2o5MassG) / 142;
  const h3po4Mmol = 2 * p2o5Mol * 1000;
  const concM = h3po4Mmol / Math.max(1, waterMl); // mmol/mL = mol/L
  const ka = P_H3PO4_KA1;
  const hConc = (-ka + Math.sqrt(ka * ka + 4 * ka * concM)) / 2;
  return { h3po4Mmol, ph: -Math.log10(Math.max(1e-14, hConc)) };
}

/* ------------------------------------------------------------------ */
/* Cảnh báo 2 mức (N1–N16)                                             */
/* ------------------------------------------------------------------ */

export type PO2DangerLevel = 'danger' | 'warning';

export interface PO2DangerSpec {
  id: string;
  level: PO2DangerLevel;
  title: string;
  message: string;
  fix: string;
}

export const PO2_DANGERS: Record<string, PO2DangerSpec> = {
  'toxic-smoke': {
    id: 'toxic-smoke',
    level: 'danger',
    title: 'Khói P₂O₅ độc!',
    message:
      'Khói trắng điphotpho pentaoxit rất độc và ăn mòn — khói thoát ra phòng, tránh hít phải, mở cửa thông gió.',
    fix: 'Đợi khói tan hẳn rồi mới mở bình; mở cửa thông gió.',
  },
  'smoke-remains': {
    id: 'smoke-remains',
    level: 'danger',
    title: 'Khói P₂O₅ chưa tan',
    message:
      'Khói trắng trong bình chưa tan hết — mở bình lúc này sẽ hít phải khói độc.',
    fix: 'Đợi khói tan hẳn rồi mới mở bình; mở cửa thông gió.'
  },
  'amount-too-much': {
    id: 'amount-too-much',
    level: 'danger',
    title: 'Lượng P quá lớn!',
    message:
      'Lượng P quá lớn — cháy bùng dữ dội, bình có thể nứt vỡ do sốc nhiệt, bỏng nặng.',
    fix: 'Giảm lượng P xuống dưới 0,5 g (chuẩn 0,2 g).',
  },
  'bare-hand': {
    id: 'bare-hand',
    level: 'danger',
    title: 'Không cầm trực tiếp phosphor!',
    message:
      'Phosphor đỏ là chất rắn dễ cháy — phải dùng thìa inox, không cầm bằng tay trần.',
    fix: 'Dùng thìa inox lấy phosphor; rửa tay ngay nếu đã chạm vào.',
  },
  'touch-hot': {
    id: 'touch-hot',
    level: 'danger',
    title: 'Bình và muỗng đang rất nóng!',
    message:
      'Bình O₂ và muỗng đốt vừa cháy xong, nhiệt độ rất cao — chạm vào sẽ bỏng nặng.',
    fix: 'Đợi nguội hẳn (đồng hồ đếm ngược về 0) rồi mới chạm vào hay dọn dẹp.',
  },
  'flammables-near': {
    id: 'flammables-near',
    level: 'danger',
    title: 'Nguy cơ cháy lan!',
    message:
      'Muỗng đang cháy đặt gần vật dễ cháy/dung môi — lửa có thể lan sang.',
    fix: 'Dọn vật dễ cháy ra xa khỏi khu vực thí nghiệm.',
  },
  'seal-blocked': {
    id: 'seal-blocked',
    level: 'danger',
    title: 'Không đậy kín bình khi đang cháy!',
    message:
      'Áp suất trong bình tăng nhanh khi P đang cháy — đậy kín hoàn toàn có thể gây nổ.',
    fix: 'Chỉ đậy nút có khe thoát khói; đợi cháy xong và nguội hẳn mới đậy kín.',
  },
  'flask-burning': {
    id: 'flask-burning',
    level: 'danger',
    title: 'Phản ứng đang chạy — không mở bình',
    message:
      'Phosphor đang cháy bùng trong bình O₂ — mở nút lúc này rất nguy hiểm.',
    fix: 'Đợi cháy xong, khói tan, bình nguội hẳn rồi mới mở bình.',
  },
  'goggles-off': {
    id: 'goggles-off',
    level: 'warning',
    title: 'Ánh sáng rất chói — bật kính bảo hộ',
    message:
      'Phosphor cháy trong O₂ phát sáng trắng-vàng chói lòa, hại mắt.',
    fix: 'Bật kính bảo hộ trước khi quan sát phản ứng.',
  },
  'jar-open-long': {
    id: 'jar-open-long',
    level: 'warning',
    title: 'Đậy kín lọ phosphor ngay',
    message:
      'Lọ P đỏ để mở nắp lâu sẽ hút ẩm, vón cục, cháy yếu hơn; để gần nguồn lửa rất nguy hiểm.',
    fix: 'Đậy kín nắp lọ, để nơi khô mát, tránh xa nguồn lửa và chất oxi hóa.',
  },
  'spray-hot': {
    id: 'spray-hot',
    level: 'warning',
    title: 'Bình còn nóng — chưa phun nước được',
    message:
      'Phun nước vào bình nóng gây sốc nhiệt, bình có thể nứt và acid bắn ra.',
    fix: 'Đợi bình nguội hẳn rồi mới phun nước.',
  },
  'powder-no-fire': {
    id: 'powder-no-fire',
    level: 'warning',
    title: 'P chưa cháy — chưa có phản ứng',
    message:
      'Phosphor trên muỗng chưa được đốt — đưa vào bình O₂ cũng không cháy.',
    fix: 'Hơ muỗng trên đèn cồn cho P cháy vàng cam trước, rồi đưa nhanh vào bình O₂.',
  },
};

/**
 * Cảnh báo đỏ đang kích hoạt theo trạng thái (độ ưu tiên: khói độc →
 * khói chưa tan → chạm nóng → cháy lan → tay trần → lượng quá lớn).
 */
export function activePO2RedDanger(state: PO2State): PO2DangerSpec | null {
  if (state.smokeLevel > P_SMOKE_OPEN_THRESHOLD) {
    return PO2_DANGERS['toxic-smoke'];
  }
  if (state.touchedHot) return PO2_DANGERS['touch-hot'];
  if (state.flammablesNear) return PO2_DANGERS['flammables-near'];
  if (state.bareHandUsed) return PO2_DANGERS['bare-hand'];
  if (state.amountBlocked) return PO2_DANGERS['amount-too-much'];
  return null;
}

/** Cảnh báo vàng đang kích hoạt theo trạng thái. */
export function activePO2AmberWarning(state: PO2State): PO2DangerSpec | null {
  if ((state.burning || state.spoonIgnited) && !state.ppeOn) {
    return PO2_DANGERS['goggles-off'];
  }
  if (state.jarOpen && state.jarOpenSec > P_JAR_OPEN_WARN_SEC) {
    return PO2_DANGERS['jar-open-long'];
  }
  return null;
}

/** Ma trận N1–N16 → danger id tương ứng (để test khóa từng dòng). */
export const PO2_MATRIX_DANGER: Record<string, string | null> = {
  N1: 'powder-no-fire',
  N2: null,
  N3: null,
  N4: 'toxic-smoke',
  N5: 'goggles-off',
  N6: 'amount-too-much',
  N7: 'seal-blocked',
  N8: 'bare-hand',
  N9: 'touch-hot',
  N10: 'smoke-remains',
  N11: 'spray-hot',
  N12: 'flammables-near',
  N13: 'jar-open-long',
  N14: null,
  N15: null,
  N16: 'touch-hot',
};

/* ------------------------------------------------------------------ */
/* Hành động + máy trạng thái                                          */
/* ------------------------------------------------------------------ */

export type PO2Action =
  | { type: 'reset' }
  | { type: 'toggle-ppe'; ppeOn: boolean }
  | { type: 'open-jar'; jarOnBench: boolean }
  | { type: 'close-jar'; jarOnBench: boolean }
  | { type: 'set-amount'; amountG: number }
  | {
      type: 'scoop-phosphorus';
      amountG: number;
      spoonReady: boolean;
      bottleOnBench: boolean;
    }
  | { type: 'scoop-bare-hand' }
  | { type: 'ignite-spoon'; lampLit: boolean; spoonReady: boolean }
  | { type: 'insert-spoon-o2'; flaskOnBench: boolean }
  | { type: 'open-o2-flask'; flaskOnBench: boolean; keckClampOn: boolean }
  | { type: 'close-o2-flask'; flaskOnBench: boolean; keckClampOn: boolean }
  | { type: 'seal-flask'; flaskOnBench: boolean }
  | { type: 'refill-o2'; flaskOnBench: boolean }
  | { type: 'spray-water'; washBottleReady: boolean; flaskOnBench: boolean }
  | { type: 'touch-hot'; flaskOnBench: boolean }
  | { type: 'flammables-near' }
  | { type: 'cleanup'; flaskOnBench: boolean }
  | { type: 'acknowledge-fix' }
  | { type: 'tick'; dtSec: number };

export interface PO2ReduceResult {
  state: PO2State;
  danger?: PO2DangerSpec | null;
  warning?: PO2DangerSpec | null;
  notify?: string;
  notifyKind?: 'info' | 'success' | 'warning' | 'error';
  sound?: LabSoundPhenomenonType;
}

function ok(state: PO2State, extra: Partial<PO2ReduceResult> = {}): PO2ReduceResult {
  return { state, ...extra };
}

export function pO2Reduce(state: PO2State, action: PO2Action): PO2ReduceResult {
  switch (action.type) {
    case 'reset': {
      const next = initialPO2State();
      next.ppeOn = state.ppeOn;
      return ok(next, {
        notify: '🔄 Đã đặt lại thí nghiệm Đốt phosphor đỏ trong O₂.',
      });
    }
    case 'toggle-ppe': {
      return ok({ ...state, ppeOn: action.ppeOn }, {
        notify: action.ppeOn
          ? '🥽 Đã bật kính bảo hộ + găng tay.'
          : '🥽 Đã tắt kính bảo hộ + găng tay — bật lại trước khi quan sát phản ứng cháy.',
        notifyKind: action.ppeOn ? 'success' : 'warning',
      });
    }
    case 'open-jar': {
      if (!action.jarOnBench) {
        return ok(state, {
          notify: '⚗️ Đặt lọ phosphor đỏ lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (state.jarOpen) return ok(state);
      return ok({ ...state, jarOpen: true, jarOpenSec: 0 }, {
        notify: '🔓 Đã mở nắp lọ phosphor đỏ — lấy xong thì đậy kín ngay.',
        sound: 'ui-toggle',
      });
    }
    case 'close-jar': {
      if (!action.jarOnBench) return ok(state);
      if (!state.jarOpen) return ok(state);
      return ok({ ...state, jarOpen: false, jarOpenSec: 0, dampPowder: false }, {
        notify: '🔒 Đã đậy kín nắp lọ phosphor đỏ.',
        sound: 'ui-toggle',
      });
    }
    case 'set-amount': {
      const amount = action.amountG;
      if (!Number.isFinite(amount) || amount <= 0) {
        return ok(state, {
          notify: 'Nhập lượng P lớn hơn 0 g (chuẩn 0,2 g).',
          notifyKind: 'warning',
        });
      }
      if (amount >= P_MAX_AMOUNT_G) {
        // N6: chặn đỏ — không cho chọn, giữ nguyên lượng cũ.
        return ok({ ...state, amountBlocked: true }, {
          danger: PO2_DANGERS['amount-too-much'],
          notify: `⛔ Lượng P ${amount} g quá lớn — không cho chọn. Giảm xuống dưới 0,5 g.`,
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      return ok({ ...state, amountG: amount, amountBlocked: false }, {
        notify: `Đã chọn lượng P ${amount} g mỗi lần lấy.`,
      });
    }
    case 'scoop-phosphorus': {
      if (!action.bottleOnBench) {
        return ok(state, {
          notify: '⚗️ Đặt lọ phosphor đỏ lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (!action.spoonReady) {
        return ok(state, {
          notify: '🥄 Đặt muỗng đốt lên bàn trước — dùng thìa inox lấy P đặt lên muỗng.',
          notifyKind: 'warning',
        });
      }
      if (!state.jarOpen) {
        return ok(state, {
          notify: '🔓 Mở nắp lọ phosphor đỏ trước rồi mới lấy.',
          notifyKind: 'warning',
        });
      }
      // N14: lọ đã hết.
      if (state.jarRemainingG <= 0.001) {
        return ok(state, {
          notify: 'Lọ phosphor đỏ đã hết — không lấy được gì. Mở lọ mới để tiếp tục.',
          notifyKind: 'warning',
        });
      }
      if (state.powderOnSpoonG > 0.001) {
        return ok(state, {
          notify: 'Muỗng đã có phosphor — đốt hết chỗ này trước rồi mới lấy thêm.',
          notifyKind: 'warning',
        });
      }
      if (state.spoonIgnited || state.burning) {
        return ok(state, {
          notify: 'Muỗng đang cháy — đợi cháy xong và nguội hẳn rồi mới lấy thêm P.',
          notifyKind: 'warning',
        });
      }
      const take = Math.min(action.amountG, state.jarRemainingG);
      return ok(
        {
          ...state,
          powderOnSpoonG: take,
          jarRemainingG: state.jarRemainingG - take,
          airBurnDone: false,
          spoonAirBurnRemainingG: 0,
        },
        {
          notify:
            take < action.amountG
              ? `Đã lấy hết P còn lại trong lọ: ${take.toFixed(2)} g lên muỗng đốt.`
              : `Đã lấy ${take.toFixed(2)} g phosphor đỏ lên muỗng đốt (lọ còn ${(
                  state.jarRemainingG - take
                ).toFixed(1)} g).`,
          sound: 'grab-pickup',
        },
      );
    }
    case 'scoop-bare-hand': {
      // N8: lấy P bằng tay trần — chặn đỏ, không lấy được gì.
      return ok({ ...state, bareHandUsed: true }, {
        danger: PO2_DANGERS['bare-hand'],
        notify: '⛔ Không cầm trực tiếp phosphor — phải dùng thìa inox.',
        notifyKind: 'error',
        sound: 'danger-alarm',
      });
    }
    case 'ignite-spoon': {
      if (state.powderOnSpoonG <= 0.001) {
        // N14: muỗng đang trống.
        return ok(state, {
          notify: 'Muỗng đang trống — mở lọ, dùng thìa inox lấy một nhúm P đặt lên muỗng trước.',
          notifyKind: 'warning',
        });
      }
      if (state.spoonIgnited) return ok(state);
      if (state.spoonInFlask) {
        return ok(state, {
          notify: 'Muỗng đang ở trong bình O₂ — lấy muỗng ra rồi mới đốt trên đèn cồn.',
          notifyKind: 'warning',
        });
      }
      if (!action.spoonReady) {
        return ok(state, {
          notify: '🥄 Đặt muỗng đốt lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (!action.lampLit) {
        return ok(state, {
          notify: '🔥 Châm đèn cồn trước rồi hơ muỗng trên lửa cho P cháy.',
          notifyKind: 'warning',
        });
      }
      // N2: đốt trên đèn cồn TRƯỚC khi mở bình là trình tự chuẩn — không cảnh báo.
      return ok(
        {
          ...state,
          spoonIgnited: true,
          spoonAirBurnRemainingG: state.powderOnSpoonG,
        },
        {
          notify:
            '🔥 Phosphor cháy vàng cam trên muỗng trong không khí — đưa nhanh muỗng đang cháy vào bình O₂ để so sánh độ cháy trong O₂ tinh khiết!',
          sound: 'burner-ignite',
        },
      );
    }
    case 'insert-spoon-o2': {
      if (!action.flaskOnBench) {
        return ok(state, {
          notify: '⚗️ Đặt bình O₂ lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (state.burning) {
        return ok(state, {
          danger: PO2_DANGERS['flask-burning'],
          notify: '⛔ Phản ứng đang chạy trong bình — đợi cháy xong rồi mới đưa muỗng vào.',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      if (state.spoonInFlask) return ok(state);
      if (state.powderOnSpoonG <= 0.001) {
        // N14: muỗng trống.
        return ok(state, {
          notify: 'Muỗng đang trống — lấy P lên muỗng và đốt trên đèn cồn trước.',
          notifyKind: 'warning',
        });
      }
      if (!state.flaskOpen) {
        return ok(state, {
          notify: '🔓 Mở nút bình O₂ trước rồi mới đưa muỗng vào (mở bình thì hiện cảnh báo khí 3 giây).',
          notifyKind: 'warning',
        });
      }
      if (state.o2RemainingMl <= 5) {
        return ok(state, {
          notify: 'Bình đã hết O₂ — bấm "Nạp lại khí O₂" trước rồi mới đưa muỗng vào.',
          notifyKind: 'warning',
        });
      }
      if (!state.spoonIgnited) {
        // N1: P chưa đốt mà đưa vào bình O₂ → không phản ứng (vàng).
        // Muỗng vẫn đưa vào bình, P nằm yên trên muỗng; mở bình lấy muỗng
        // ra rồi đốt trên đèn cồn trước.
        return ok(
          { ...state, spoonInFlask: true, flaskOpen: false, flaskVented: true, flaskSealed: false },
          {
            warning: PO2_DANGERS['powder-no-fire'],
            notify:
              '⚠️ P chưa cháy nên không có phản ứng trong bình O₂. Mở bình lấy muỗng ra, hơ trên đèn cồn cho P cháy rồi đưa nhanh vào lại.',
            notifyKind: 'warning',
            sound: 'warning-beep',
          },
        );
      }
      // P đang cháy → đưa vào bình O₂: cháy bùng, đậy nút có khe thoát khói.
      return ok(
        {
          ...state,
          spoonInFlask: true,
          flaskOpen: false,
          flaskVented: true,
          flaskSealed: false,
          burning: true,
          burnTimeSec: 0,
          burnProgress: 0,
          flaskBurnMassG: state.spoonAirBurnRemainingG,
          smokeLevel: Math.max(state.smokeLevel, 0.4),
        },
        {
          notify: '✨ Phosphor cháy bùng trong bình O₂ — chớp sáng trắng-vàng chói lòa, khói trắng dày đặc!',
          sound: 'burner-ignite',
        },
      );
    }
    case 'open-o2-flask': {
      if (!action.flaskOnBench) {
        return ok(state, {
          notify: '⚗️ Đặt bình O₂ lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (state.flaskOpen) return ok(state);
      if (action.keckClampOn) {
        return ok(state, {
          notify: '🔧 Tháo kẹp Keck ở cổ bình trước khi mở nút.',
          notifyKind: 'warning',
        });
      }
      if (state.burning) {
        return ok(state, {
          danger: PO2_DANGERS['flask-burning'],
          notify: '⛔ Phản ứng đang chạy — không mở bình.',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      if (state.smokeLevel > P_SMOKE_OPEN_THRESHOLD) {
        // N10: khói chưa tan — chặn đỏ đến khi khói tan.
        return ok(state, {
          danger: PO2_DANGERS['smoke-remains'],
          notify: '⛔ Khói P₂O₅ trong bình chưa tan — đợi khói tan hẳn rồi mới mở bình.',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      if (state.hotSec > 0.001) {
        // N9: bình còn nóng — chặn chạm/mở.
        return ok(state, {
          danger: PO2_DANGERS['touch-hot'],
          notify: '⛔ Bình còn rất nóng — đợi nguội hẳn rồi mới mở bình.',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      // Mở bình: muỗng (nếu đang ở trong) được lấy ra cùng P còn lại.
      // Tran quyết 13:00 +07: không còn tủ hút — mở bình khí thì hiện
      // cảnh báo khí 3 giây (không chặn thao tác), khi trong bình còn khói.
      if (state.smokeLevel > 0.001) {
        showGasWarning('Khói P₂O₅ còn sót trong bình rất độc — tránh hít phải, mở cửa thông gió.');
      }
      return ok(
        { ...state, flaskOpen: true, flaskVented: false, flaskSealed: false, spoonInFlask: false },
        {
          notify: state.spoonInFlask
            ? '🔓 Đã mở nút bình O₂ — lấy muỗng ra ngoài.'
            : '🔓 Đã mở nút bình O₂.',
          sound: 'ui-toggle',
        },
      );
    }
    case 'close-o2-flask': {
      if (!action.flaskOnBench) return ok(state);
      if (!state.flaskOpen) return ok(state);
      if (action.keckClampOn) {
        return ok(state, {
          notify: '🔧 Tháo kẹp Keck ở cổ bình trước khi đậy nút.',
          notifyKind: 'warning',
        });
      }
      if (state.burning) {
        return ok(state, {
          danger: PO2_DANGERS['flask-burning'],
          notify: '⛔ Phản ứng đang chạy — không đậy bình.',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      // Đậy nút có khe thoát khói (không đậy kín hoàn toàn).
      return ok({ ...state, flaskOpen: false, flaskVented: true, flaskSealed: false }, {
        notify: '🔒 Đã đậy nút bình O₂ (có khe thoát khói — không đậy kín hoàn toàn khi đang cháy).',
        sound: 'ui-toggle',
      });
    }
    case 'seal-flask': {
      if (!action.flaskOnBench) return ok(state);
      if (state.burning) {
        // N7: đậy kín hoàn toàn khi đang cháy — chặn đỏ.
        return ok(state, {
          danger: PO2_DANGERS['seal-blocked'],
          notify: '⛔ Không đậy kín bình khi đang cháy — áp suất tăng, bình có thể nổ!',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      if (state.flaskOpen) {
        return ok(state, {
          notify: 'Đậy nút bình trước rồi mới đậy kín hoàn toàn.',
          notifyKind: 'warning',
        });
      }
      return ok({ ...state, flaskSealed: true, flaskVented: false }, {
        notify: '🔒 Đã đậy kín hoàn toàn bình O₂ (để cất giữ sau khi nguội).',
        sound: 'ui-toggle',
      });
    }
    case 'refill-o2': {
      if (!action.flaskOnBench) {
        return ok(state, {
          notify: '⚗️ Đặt bình O₂ lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (state.burning) {
        return ok(state, {
          danger: PO2_DANGERS['flask-burning'],
          notify: '⛔ Phản ứng đang chạy — đợi cháy xong rồi mới nạp lại O₂.',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      return ok({ ...state, o2RemainingMl: P_O2_FLASK_ML }, {
        notify: '💨 Đã nạp lại đầy bình O₂ tinh khiết (250 mL).',
        sound: 'ui-toggle',
      });
    }
    case 'spray-water': {
      if (!action.washBottleReady) {
        return ok(state, {
          notify: '🧴 Đặt bình tia lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (!action.flaskOnBench) {
        return ok(state, {
          notify: '⚗️ Đặt bình O₂ lên bàn trước.',
          notifyKind: 'warning',
        });
      }
      if (state.hotSec > 0.001) {
        // N11: phun nước khi bình còn nóng — giữ thao tác đến khi nguội.
        return ok(state, {
          warning: PO2_DANGERS['spray-hot'],
          notify: '⚠️ Bình còn nóng — chưa phun nước được (sốc nhiệt, acid bắn ra). Đợi nguội hẳn rồi phun.',
          notifyKind: 'warning',
          sound: 'warning-beep',
        });
      }
      if (!state.flaskOpen) {
        return ok(state, {
          notify: '🔓 Mở nút bình O₂ trước rồi mới phun nước vào (khói phải tan và bình phải nguội trước).',
          notifyKind: 'warning',
        });
      }
      if (state.p2o5MassG <= 0.001) {
        return ok(state, {
          notify: 'Trong bình chưa có bột trắng P₂O₅ — phun nước lúc này chỉ làm ướt bình.',
          notifyKind: 'warning',
        });
      }
      // Bước phụ: P₂O₅ + 3H₂O → 2H₃PO₄ (lần phun đầu hòa tan hết P₂O₅;
      // các lần sau chỉ pha loãng thêm).
      const nextMl = state.dissolvedMl + P_DISSOLVE_WATER_ML;
      const { h3po4Mmol, ph } = dissolveP2O5(state.p2o5MassG, nextMl);
      return ok(
        {
          ...state,
          dissolvedMl: nextMl,
          h3po4Mmol,
          solutionPh: ph,
        },
        {
          notify:
            state.dissolvedMl === 0
              ? `💧 Bột trắng P₂O₅ tan trong nước thành acid H₃PO₄ — dung dịch pH ≈ ${ph.toFixed(1)} (pH ≈ 1–2). Thử quỳ xanh → đỏ!`
              : `💧 Đã phun thêm ${P_DISSOLVE_WATER_ML} mL nước — dung dịch H₃PO₄ loãng dần, pH ≈ ${ph.toFixed(1)}.`,
          sound: 'water-splash',
        },
      );
    }
    case 'touch-hot': {
      if (!action.flaskOnBench) return ok(state);
      if (!pO2IsHot(state)) {
        return ok(state, {
          notify: 'Bình và muỗng đã nguội — chạm vào an toàn.',
        });
      }
      // N9: chạm bình/muỗng đang nóng — chặn đỏ.
      return ok({ ...state, touchedHot: true }, {
        danger: PO2_DANGERS['touch-hot'],
        notify: '⛔ Bình và muỗng đang rất nóng — đợi nguội hẳn rồi mới chạm vào!',
        notifyKind: 'error',
        sound: 'danger-alarm',
      });
    }
    case 'flammables-near': {
      // N12: đặt muỗng đang cháy gần vật dễ cháy — chặn đỏ.
      return ok({ ...state, flammablesNear: true }, {
        danger: PO2_DANGERS['flammables-near'],
        notify: '⛔ Muỗng đang cháy đặt gần vật dễ cháy/dung môi — lửa có thể lan sang! Dọn vật dễ cháy ra xa.',
        notifyKind: 'error',
        sound: 'danger-alarm',
      });
    }
    case 'cleanup': {
      if (!action.flaskOnBench) return ok(state);
      if (pO2IsHot(state)) {
        // N16: dọn dẹp khi còn nóng — như N9.
        return ok({ ...state, touchedHot: true }, {
          danger: PO2_DANGERS['touch-hot'],
          notify: '⛔ Bình còn nóng — đợi nguội hẳn rồi mới dọn dẹp!',
          notifyKind: 'error',
          sound: 'danger-alarm',
        });
      }
      const next = initialPO2State();
      next.ppeOn = state.ppeOn;
      return ok(next, {
        notify: '🧹 Đã dọn dẹp — bình O₂ và muỗng đã cất, lọ P đã đậy kín, bàn thí nghiệm sạch.',
      });
    }
    case 'acknowledge-fix': {
      return ok({
        ...state,
        bareHandUsed: false,
        touchedHot: false,
        flammablesNear: false,
      });
    }
    case 'tick': {
      const dt = Math.max(0, action.dtSec);
      let next: PO2State = { ...state };
      // Lọ mở nắp: tích lũy thời gian (N13); > 120 s thì P vón cục.
      if (next.jarOpen) {
        next = { ...next, jarOpenSec: next.jarOpenSec + dt };
        if (next.jarOpenSec > P_JAR_DAMP_SEC && !next.dampPowder) {
          next = { ...next, dampPowder: true };
        }
      }
      // P cháy trên muỗng trong không khí (vàng cam, 0,05 g/s).
      if (next.spoonIgnited && !next.spoonInFlask) {
        const remaining = next.spoonAirBurnRemainingG - P_AIR_BURN_RATE_G_PER_SEC * dt;
        if (remaining <= 0) {
          // N15: cháy hết trong không khí mà chưa đưa vào bình O₂.
          next = {
            ...next,
            spoonIgnited: false,
            spoonAirBurnRemainingG: 0,
            powderOnSpoonG: 0,
            airBurnDone: true,
          };
        } else {
          next = { ...next, spoonAirBurnRemainingG: remaining };
        }
      }
      // P cháy bùng trong bình O₂ (~2,5 s) — khói trắng dâng đầy bình.
      if (next.burning) {
        const burnTime = next.burnTimeSec + dt;
        const progress = Math.min(1, burnTime / P_FLASK_BURN_SEC);
        const smoke = Math.min(1, next.smokeLevel + dt * 1.6);
        if (progress >= 1) {
          const solved = solvePO2Flask(next.flaskBurnMassG, next.o2RemainingMl);
          next = {
            ...next,
            burning: false,
            burnTimeSec: burnTime,
            burnProgress: 1,
            smokeLevel: 1,
            pBurnedG: solved.pBurnedG,
            p2o5MassG: solved.p2o5MassG,
            o2RemainingMl: solved.o2RemainingMl,
            residueG: solved.pExcessG,
            powderOnSpoonG: solved.pExcessG,
            spoonIgnited: false,
            spoonAirBurnRemainingG: 0,
            hotSec: P_COOL_DOWN_SEC,
            burnCount: next.burnCount + 1,
            finished: true,
          };
        } else {
          next = { ...next, burnTimeSec: burnTime, burnProgress: progress, smokeLevel: smoke };
        }
      } else if (next.smokeLevel > 0) {
        // Khói tan dần theo thông gió tự nhiên (~20 s, không còn tủ hút).
        const rate = 1 / P_SMOKE_CLEAR_SEC;
        next = { ...next, smokeLevel: Math.max(0, next.smokeLevel - rate * dt) };
      }
      // Nguội dần sau khi cháy xong.
      if (!next.burning && next.hotSec > 0) {
        const hot = Math.max(0, next.hotSec - dt);
        next = { ...next, hotSec: hot };
        if (hot === 0 && next.touchedHot) {
          next = { ...next, touchedHot: false };
        }
      }
      return ok(next);
    }
    default:
      return ok(state);
  }
}

/* ------------------------------------------------------------------ */
/* Đồng bộ instanceState (bình O₂) ↔ PO2State                           */
/* ------------------------------------------------------------------ */

export type PO2InstancePatch = Record<string, unknown>;

export function pO2StateFromInstance(inst: Record<string, unknown>): PO2State {
  const num = (key: string, fallback: number): number => {
    const v = inst[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  };
  const bool = (key: string, fallback: boolean): boolean => {
    const v = inst[key];
    return typeof v === 'boolean' ? v : fallback;
  };
  return {
    ppeOn: bool('pO2PpeOn', false),
    jarOpen: bool('pO2JarOpen', false),
    jarOpenSec: num('pO2JarOpenSec', 0),
    jarRemainingG: num('pO2JarRemainingG', P_JAR_MASS_G),
    amountG: num('pO2AmountG', P_DEFAULT_AMOUNT_G),
    amountBlocked: bool('pO2AmountBlocked', false),
    powderOnSpoonG: num('pO2PowderOnSpoonG', 0),
    spoonIgnited: bool('pO2SpoonIgnited', false),
    spoonAirBurnRemainingG: num('pO2SpoonAirBurnRemainingG', 0),
    airBurnDone: bool('pO2AirBurnDone', false),
    spoonInFlask: bool('pO2SpoonInFlask', false),
    flaskOpen: bool('pO2FlaskOpen', false),
    flaskVented: bool('pO2FlaskVented', false),
    flaskSealed: bool('pO2FlaskSealed', false),
    o2RemainingMl: num('pO2O2RemainingMl', P_O2_FLASK_ML),
    burning: bool('pO2Burning', false),
    burnProgress: num('pO2BurnProgress', 0),
    burnTimeSec: num('pO2BurnTimeSec', 0),
    flaskBurnMassG: num('pO2FlaskBurnMassG', 0),
    pBurnedG: num('pO2PBurnedG', 0),
    p2o5MassG: num('pO2P2o5MassG', 0),
    smokeLevel: num('pO2SmokeLevel', 0),
    hotSec: num('pO2HotSec', 0),
    dissolvedMl: num('pO2DissolvedMl', 0),
    h3po4Mmol: num('pO2H3po4Mmol', 0),
    solutionPh: typeof inst['pO2SolutionPh'] === 'number' ? (inst['pO2SolutionPh'] as number) : null,
    residueG: num('pO2ResidueG', 0),
    dampPowder: bool('pO2DampPowder', false),
    bareHandUsed: bool('pO2BareHandUsed', false),
    touchedHot: bool('pO2TouchedHot', false),
    flammablesNear: bool('pO2FlammablesNear', false),
    burnCount: num('pO2BurnCount', 0),
    finished: bool('pO2Finished', false),
  };
}

export function pO2InstancePatchFromState(state: PO2State): PO2InstancePatch {
  return {
    pO2PpeOn: state.ppeOn,
    pO2JarOpen: state.jarOpen,
    pO2JarOpenSec: state.jarOpenSec,
    pO2JarRemainingG: state.jarRemainingG,
    pO2AmountG: state.amountG,
    pO2AmountBlocked: state.amountBlocked,
    pO2PowderOnSpoonG: state.powderOnSpoonG,
    pO2SpoonIgnited: state.spoonIgnited,
    pO2SpoonAirBurnRemainingG: state.spoonAirBurnRemainingG,
    pO2AirBurnDone: state.airBurnDone,
    pO2SpoonInFlask: state.spoonInFlask,
    pO2FlaskOpen: state.flaskOpen,
    pO2FlaskVented: state.flaskVented,
    pO2FlaskSealed: state.flaskSealed,
    pO2O2RemainingMl: state.o2RemainingMl,
    pO2Burning: state.burning,
    pO2BurnProgress: state.burnProgress,
    pO2BurnTimeSec: state.burnTimeSec,
    pO2FlaskBurnMassG: state.flaskBurnMassG,
    pO2PBurnedG: state.pBurnedG,
    pO2P2o5MassG: state.p2o5MassG,
    pO2SmokeLevel: state.smokeLevel,
    pO2HotSec: state.hotSec,
    pO2DissolvedMl: state.dissolvedMl,
    pO2H3po4Mmol: state.h3po4Mmol,
    pO2SolutionPh: state.solutionPh,
    pO2ResidueG: state.residueG,
    pO2DampPowder: state.dampPowder,
    pO2BareHandUsed: state.bareHandUsed,
    pO2TouchedHot: state.touchedHot,
    pO2FlammablesNear: state.flammablesNear,
    pO2BurnCount: state.burnCount,
    pO2Finished: state.finished,
    // Công bố dung dịch H₃PO₄ vào bình để quỳ tím / giấy pH đo được và
    // để tái sử dụng: dung dịch acid trong bình, đúng số mol thực tế.
    ...(state.dissolvedMl > 0
      ? {
          liquidSubstance: 'h3po4',
          liquidLevelMl: state.dissolvedMl,
          vesselDissolvedMmol: { h3po4: state.h3po4Mmol },
        }
      : {}),
  };
}

/** Phản ứng P + O₂ đang chạy (đốt trên muỗng hoặc trong bình) — để các
 *  bài khác (Al/NaCl/FeCl) chặn thao tác dùng chung đèn cồn. */
export function isPO2ReactionRunning(state: PO2State): boolean {
  return state.burning || state.spoonIgnited;
}

/* ------------------------------------------------------------------ */
/* Thẻ kết quả                                                         */
/* ------------------------------------------------------------------ */

export interface PO2ResultInfo {
  equation: string;
  dissolveEquation: string;
  pBurnedG: number;
  p2o5MassG: number;
  o2UsedMl: number;
  o2RemainingMl: number;
  heatKj: number;
  effectScale: number;
  solutionPh: number | null;
  dissolvedMl: number;
  residueG: number;
  burnCount: number;
  dampPowder: boolean;
  comparison: string;
}

export function pO2ResultInfo(state: PO2State): PO2ResultInfo | null {
  if (!state.finished && state.p2o5MassG <= 0.001) return null;
  return {
    equation: P_O2_EQUATION,
    dissolveEquation: P_O2_DISSOLVE_EQUATION,
    pBurnedG: state.pBurnedG,
    p2o5MassG: state.p2o5MassG,
    o2UsedMl: P_O2_FLASK_ML - state.o2RemainingMl,
    o2RemainingMl: state.o2RemainingMl,
    heatKj: state.pBurnedG * P_HEAT_KJ_PER_G,
    effectScale: pO2EffectScale(state.pBurnedG, state.dampPowder),
    solutionPh: state.solutionPh,
    dissolvedMl: state.dissolvedMl,
    residueG: state.residueG,
    burnCount: state.burnCount,
    dampPowder: state.dampPowder,
    comparison: P_O2_REACTION.comparison,
  };
}

export const P_O2_REACTION = {
  equation: P_O2_EQUATION,
  nameVi: 'Phosphor đỏ cháy trong khí oxygen tạo điphotpho pentaoxit',
  observations: [
    'Phosphor cháy trong không khí với ngọn lửa vàng cam, yếu hơn',
    'Đưa vào bình O₂ tinh khiết: chớp sáng trắng-vàng chói lòa, khói trắng dày đặc (P₂O₅)',
    'Cuối phản ứng còn đốm tàn lửa cam rồi tắt, bột trắng bám thành bình',
    'Phun nước vào bình: bột trắng tan thành acid H₃PO₄, pH ≈ 1–2, quỳ xanh → đỏ',
  ],
  comparison:
    'Trong không khí (21% O₂): lửa vàng cam, cháy yếu hơn. Trong O₂ tinh khiết (100% O₂): sáng chói, mạnh hơn, khói dày hơn — vì nồng độ O₂ cao hơn.',
};
