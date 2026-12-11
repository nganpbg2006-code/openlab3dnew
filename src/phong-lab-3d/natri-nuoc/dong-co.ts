/**
 * naH2OEngine.ts — Máy trạng thái thí nghiệm Natri tác dụng với nước
 * (2Na + 2H₂O → 2NaOH + H₂↑), theo NA-H2O-SPEC.md (bản cuối, đã qua
 * 2 vòng rà soát + các quyết định của Tran 19:17/19:18/19:24 +07).
 *
 * Bám mẫu naClEngine.ts / feClEngine.ts: engine thuần logic (reduce +
 * computeStepIndex + resolveDangers + activeRedDanger/activeAmberWarning
 * + chuyển đổi instanceState); panel chỉ đọc state + gọi onAction.
 *
 * ĐIỂM KHÁC BIỆT QUAN TRỌNG SO VỚI Na + Cl₂ (theo quyết định của Tran):
 *  - Lượng natri KHÔNG chọn từ bảng/nút có sẵn — học sinh CẮT bằng dao
 *    (nhấn giữ + kéo qua khối natri trên đĩa Petri nhỏ; vị trí cắt quyết
 *    định khối lượng mẩu), rồi CÂN trên cân điện tử; khối lượng cân được
 *    là lượng sẽ dùng, đưa thẳng vào engine R19 (nhận bất kỳ lượng nào).
 *  - Mẩu cân được ≥ 2 g ĐƯỢC chạy sau khi xác nhận thẻ cảnh báo toàn màn
 *    hình + banner đỏ trong lúc phản ứng dữ dội (KHÔNG chặn hẳn như NaCl).
 *  - 2 chế độ trong cùng 1 panel: A — chậu nước 500 mL (so sánh 3 cỡ mẩu),
 *    B — đĩa Petri ~20 mL + phenolphthalein (chuẩn SGK).
 *  - Trạng thái sống trên instance của ĐĨA PETRI (đĩa là dụng cụ chung:
 *    vừa là đĩa đựng mẩu natri khô để cắt, vừa là đĩa phản ứng ở chế độ B).
 */

/* ------------------------------------------------------------------ */
/* Hằng số — khối natri + vị trí cắt → khối lượng (Tran quyết 19:24)   */
/* ------------------------------------------------------------------ */

/** Phương trình phản ứng. */
export const NA_H2O_REACTION = '2Na + 2H₂O → 2NaOH + H₂↑';

/** Khối natri lấy ra khỏi lọ, đặt trên đĩa Petri nhỏ để cắt:
 *  thỏi dài 40 mm, tiết diện ~8 × 8 mm, D(Na) ≈ 0,97 g/cm³
 *  → thể tích 2,56 cm³ ≈ 2,5 g; mật độ tuyến tính 0,0625 g/mm. */
export const NA_H2O_BLOCK_LENGTH_MM = 40;
export const NA_H2O_BLOCK_MASS_G = 2.5;
export const NA_H2O_LINEAR_DENSITY_G_PER_MM = 0.0625;

/** Thể tích nước mỗi chế độ (mL). */
export const NA_H2O_BASIN_WATER_ML = 500;
export const NA_H2O_DISH_WATER_ML = 20;

/** Số giọt phenolphthalein cần nhỏ vào đĩa Petri (chế độ B). */
export const NA_H2O_PP_DROPS_MIN = 2;
export const NA_H2O_PP_DROPS_MAX = 3;

/** Thời gian nguội sau khi phản ứng xong mới được chạm/dọn (giây). */
export const NA_H2O_COOL_TARGET_SEC = 10;

/** Số giây lọ natri mở nắp thì báo vàng (giống NaCl). */
export const NA_H2O_CAP_OPEN_WARN_SEC = 20;

/** Cỡ mẩu tham chiếu (học sinh nhắm cắt rồi cân để đạt gần — video
 *  không ghi số gam; các số này là "ước tính cho mô phỏng", không phải
 *  quy định SGK). */
export const NA_H2O_REFERENCE_MASSES_G = [0.2, 0.5, 1.0, 2.0] as const;

/** Khối lượng mẩu natri từ vị trí cắt (mm tính từ đầu thỏi). */
export function cutMassG(cutPositionMm: number): number {
  return Math.max(0, cutPositionMm) * NA_H2O_LINEAR_DENSITY_G_PER_MM;
}

/** Vị trí cắt (mm) cần thiết để được mẩu nặng massG (để gợi ý). */
export function cutPositionForMassG(massG: number): number {
  return massG / NA_H2O_LINEAR_DENSITY_G_PER_MM;
}

/** Mức nguy hiểm theo khối lượng mẩu natri đã cân (dùng chung ngưỡng
 *  với Na + Cl₂ — §2b.6 — nhưng cách xử lý khác: ở Na + H₂O, mức đỏ
 *  KHÔNG chặn hẳn mà mở bằng thẻ cảnh báo toàn màn hình). */
export function massDangerLevel(
  massG: number | null,
): 'ok' | 'amber' | 'red' {
  if (massG === null) return 'ok';
  if (massG >= 2) return 'red';
  if (massG > 1) return 'amber';
  return 'ok';
}

/** 4 mức hiển thị ĐỊNH TÍNH cho lửa/khói/nước đục (đúng quan sát video 1)
 *  — KHÔNG dùng effectScale (tỉ lệ tuyến tính) cho hiệu ứng R19. */
export type NaH2OVisualLevel = 'small' | 'medium' | 'large' | 'very-large';

export function visualLevelForMass(massG: number): NaH2OVisualLevel {
  if (massG < 0.35) return 'small';
  if (massG < 0.75) return 'medium';
  if (massG < 1.5) return 'large';
  return 'very-large';
}

/** Thời gian phản ứng (giây) theo mức định tính — mẩu càng to cháy càng lâu. */
export function reactionDurationSecForLevel(level: NaH2OVisualLevel): number {
  switch (level) {
    case 'small':
      return 6;
    case 'medium':
      return 10;
    case 'large':
      return 14;
    case 'very-large':
      return 18;
  }
}

export const NA_H2O_VISUAL_LEVEL_LABEL: Record<NaH2OVisualLevel, string> = {
  small: 'Nhỏ — phản ứng êm, không lửa, không khói',
  medium: 'Vừa — hơi trắng, rồi bắt lửa vàng cam',
  large: 'To — lửa vàng cam lớn, khói trắng dày, nước đục',
  'very-large': 'Rất to — lửa lớn, khói dày, nước đục lâu',
};

/** Màu phenolphthalein theo vùng định tính (pH 8,2–10 là vùng chuyển màu;
 *  KHÔNG đặt quy tắc "pH càng cao thì màu càng đậm"; màu không dùng để
 *  suy ra pH chính xác). */
export type PhenolphthaleinColor = 'colorless' | 'pink' | 'dark-pink';

export function phenolphthaleinColorForPh(ph: number | null): PhenolphthaleinColor {
  if (ph === null || ph < 8.2) return 'colorless';
  if (ph <= 10) return 'pink';
  return 'dark-pink';
}

/* ------------------------------------------------------------------ */
/* Các trường hợp sai / nguy hiểm (mục 3 spec — 12 trường hợp +        */
/* cảnh báo vàng "mẩu hơi nhiều" dùng chung ngưỡng với Na + Cl₂)        */
/* ------------------------------------------------------------------ */

export type NaH2ODangerId =
  | 'na-too-much-red'
  | 'na-grab-bare-cursor'
  | 'closed-vessel'
  | 'na-fell-out'
  | 'zoom-close-while-burning'
  | 'lamp-lit-near'
  | 'naoh-disposed-wrong'
  | 'ppe-off-mid-run'
  | 'oil-not-blotted'
  | 'na-jar-open-long'
  | 'oxide-not-removed'
  | 'na-too-much-amber'
  | 'smoke-inhale';

export interface NaH2ODangerSpec {
  id: NaH2ODangerId;
  level: 'red' | 'amber';
  /** Tiêu đề ngắn (hiện trên banner). */
  title: string;
  /** Giải thích vì sao nguy hiểm (tiếng Việt). */
  message: string;
  /** Cách sửa đúng. */
  fix: string;
}

export const NA_H2O_DANGERS: Record<NaH2ODangerId, NaH2ODangerSpec> = {
  'na-too-much-red': {
    id: 'na-too-much-red',
    level: 'red',
    title: '⛔ NGUY HIỂM: Mẩu natri quá to — phản ứng dữ dội!',
    message:
      'Mẩu natri từ 2 g trở lên phản ứng với nước rất dữ dội: lửa vàng cam lớn, khói trắng dày, nước đục, khí H₂ có thể bắt lửa nhanh gây nổ nhỏ, dung dịch kiềm nóng bắn ra ngoài.',
    fix: 'Mẩu này chỉ chạy sau khi đã xác nhận thẻ cảnh báo toàn màn hình. Trong lúc phản ứng dữ dội, đứng xa ra và không bấm "Xem gần".',
  },
  'na-grab-bare-cursor': {
    id: 'na-grab-bare-cursor',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không được cầm trực tiếp natri!',
    message:
      'Natri phản ứng mạnh với nước — kể cả mồ hôi và độ ẩm trên da — sinh khí H₂ và NaOH, tỏa nhiệt mạnh gây bỏng và cháy. Trên màn hình không có bàn tay: "cầm trực tiếp" ở đây là dùng con trỏ chuột kéo natri mà không qua kẹp gắp.',
    fix: 'Luôn dùng kẹp gắp kim loại dài để gắp natri, sau khi đã bật kính bảo hộ + găng tay.',
  },
  'closed-vessel': {
    id: 'closed-vessel',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không thả natri vào dụng cụ đậy kín!',
    message:
      'Khí H₂ sinh ra tích áp suất trong dụng cụ kín sẽ gây nổ.',
    fix: 'Chỉ thả natri vào chậu thủy tinh hoặc đĩa Petri đang mở.',
  },
  'na-fell-out': {
    id: 'na-fell-out',
    level: 'red',
    title: '⛔ NGUY HIỂM: Natri rơi ra ngoài chậu!',
    message:
      'DỪNG thí nghiệm, GỌI GIÁO VIÊN xử lý. Không tự nhặt natri bằng tay hay kẹp gắp.',
    fix: 'Bấm "Đã báo giáo viên" để làm lại thí nghiệm từ đầu.',
  },
  'zoom-close-while-burning': {
    id: 'zoom-close-while-burning',
    level: 'red',
    title: '⛔ NGUY HIỂM: Đứng xa ra — không ghé mắt gần!',
    message:
      'Mẩu natri to đang cháy: dung dịch kiềm nóng có thể bắn vào mặt, khí H₂ có thể bắt lửa (SGK: "Không được ghé mắt gần").',
    fix: 'Đợi phản ứng kết thúc và dung dịch nguội hẳn rồi mới quan sát gần.',
  },
  'lamp-lit-near': {
    id: 'lamp-lit-near',
    level: 'red',
    title: '⛔ NGUY HIỂM: Đèn cồn đang cháy ngay cạnh chậu!',
    message:
      'Khí H₂ sinh ra sẽ bắt lửa ngay và lửa lan ra ngoài.',
    fix: 'Tắt đèn cồn / dời đèn cồn ra xa trước khi thả natri.',
  },
  'naoh-disposed-wrong': {
    id: 'naoh-disposed-wrong',
    level: 'red',
    title: '⛔ NGUY HIỂM: Dung dịch NaOH ăn mòn!',
    message:
      'Dung dịch NaOH ăn mòn da/mắt — phải thu vào bình chứa chất thải, không đổ bừa ra bàn hay vào bồn rửa.',
    fix: 'Thu dung dịch vào bình chứa chất thải rồi mới dọn xong.',
  },
  'ppe-off-mid-run': {
    id: 'ppe-off-mid-run',
    level: 'amber',
    title: '⚠️ Cảnh báo: Đã tắt đồ bảo hộ giữa chừng',
    message:
      'Mô phỏng đã tạm dừng — dung dịch kiềm nóng có thể bắn vào mắt/da.',
    fix: 'Bật lại kính bảo hộ + găng tay để tiếp tục.',
  },
  'oil-not-blotted': {
    id: 'oil-not-blotted',
    level: 'amber',
    title: '⚠️ Cảnh báo: Chưa thấm sạch dầu trên mẩu natri',
    message:
      'Lớp dầu loang trên mặt nước làm natri trượt không đều, dầu có thể bắt lửa; phản ứng chạy yếu/không đều hơn.',
    fix: 'Lần sau thấm sạch dầu trên giấy thấm trước khi thả.',
  },
  'na-jar-open-long': {
    id: 'na-jar-open-long',
    level: 'amber',
    title: '⚠️ Cảnh báo: Lọ natri để mở quá lâu',
    message:
      'Natri để ngoài không khí bị oxi hóa, có thể tự bốc cháy.',
    fix: 'Đậy kín nắp lọ natri ngay sau khi lấy mẩu.',
  },
  'oxide-not-removed': {
    id: 'oxide-not-removed',
    level: 'amber',
    title: '⚠️ Gợi ý: Cắt bỏ lớp oxit xỉn',
    message:
      'Mẩu natri còn lớp oxit xỉn — nếu không cắt bỏ, phản ứng chậm/không đều, quan sát sai (video 2: mặt cắt mới trắng bạc).',
    fix: 'Dùng dao cắt bỏ lớp oxit xỉn để lộ mặt cắt mới trắng bạc rồi mới cân.',
  },
  'na-too-much-amber': {
    id: 'na-too-much-amber',
    level: 'amber',
    title: '⚠️ Cảnh báo: Mẩu natri hơi nhiều',
    message:
      'Mẩu natri trên 1 g (chưa tới 2 g) làm phản ứng mạnh hơn mức cần thiết. Mẩu chuẩn là 0,5 g cỡ hạt đậu.',
    fix: 'Nên dùng mẩu chuẩn ~0,5 g. Từ 2 g trở lên cần xác nhận thẻ cảnh báo toàn màn hình.',
  },
  'smoke-inhale': {
    id: 'smoke-inhale',
    level: 'amber',
    title: '⚠️ Cảnh báo: Khói trắng chứa sol khí NaOH',
    message:
      'Khói trắng (hơi nước + sol khí NaOH) kích ứng đường hô hấp.',
    fix: 'Đứng lùi ra xa khi chạy mẩu to, mở cửa thông gió.',
  },
};

/** Thứ tự ưu tiên hiển thị (đỏ trước, vàng sau). */
export const NA_H2O_DANGER_PRIORITY: NaH2ODangerId[] = [
  'na-fell-out',
  'na-grab-bare-cursor',
  'na-too-much-red',
  'closed-vessel',
  'zoom-close-while-burning',
  'lamp-lit-near',
  'naoh-disposed-wrong',
  'ppe-off-mid-run',
  'oil-not-blotted',
  'na-jar-open-long',
  'oxide-not-removed',
  'na-too-much-amber',
  'smoke-inhale',
];

/* ------------------------------------------------------------------ */
/* Các bước (mục 2 spec — 8 bước, chung bước 1–3, khác nhau theo chế độ) */
/* ------------------------------------------------------------------ */

export const NA_H2O_STEPS = [
  {
    id: 'ppe',
    title: '1. Chuẩn bị an toàn',
    hint: 'Bật kính bảo hộ + găng tay (nút bật/tắt trên giao diện). App khóa nút bắt đầu cho đến khi cả kính và găng đều bật.',
  },
  {
    id: 'prepare-water',
    title: '2. Chuẩn bị dụng cụ chứa nước',
    hint: 'Chế độ A: đặt chậu thủy tinh lên bàn, đổ nước vào chậu (500 mL). Chế độ B: đặt đĩa Petri lớn lên bàn, dùng bình tia thêm ~20 mL nước rồi nhỏ 2–3 giọt phenolphthalein — nước vẫn không màu.',
  },
  {
    id: 'cut-weigh',
    title: '3. Cắt natri bằng dao rồi đem cân',
    hint: 'Mở lọ natri, dùng dao lấy khối natri ra đặt lên đĩa Petri nhỏ. Nhấn giữ dao và kéo qua khối natri để cắt — vị trí cắt quyết định kích thước mẩu; cắt bỏ lớp oxit xỉn để lộ mặt cắt mới trắng bạc. Dùng kẹp gắp dài gắp mẩu đã cắt ra, thấm sạch dầu trên giấy thấm, rồi đem cân trên cân điện tử — khối lượng cân được là lượng natri sẽ dùng. KHÔNG có bảng nhập số gam. Bấm chọn mẩu đã cắt trên đĩa Petri để dùng mẩu đó.',
  },
  {
    id: 'drop',
    title: '4. Thả mẩu natri bằng kẹp dài, từ khoảng cách an toàn',
    hint: 'Dùng kẹp gắp giữ mẩu natri, đưa kẹp tới phía trên mặt nước rồi thả mẩu xuống — không cúi mặt sát chậu, không bấm "Xem gần" trong lúc phản ứng đang chạy.',
  },
  {
    id: 'observe',
    title: '5. Quan sát phản ứng',
    hint: 'Mẩu natri nổi trên mặt nước, nóng chảy thành viên cầu bạc sáng bóng, chạy trên mặt nước, sủi bọt khí H₂. Mẩu vừa/to bắt lửa cháy vàng cam; mẩu to khói trắng dày, nước đục trắng như sữa. Chế độ B: vệt hồng phenolphthalein lan ra phía sau mẩu đang chạy.',
  },
  {
    id: 'test',
    title: '6. Thử dung dịch sau phản ứng',
    hint: 'Chế độ A: nhỏ vài giọt phenolphthalein vào chậu → nước chuyển hồng; hoặc nhúng giấy quỳ tím (quỳ đỏ → xanh); hoặc nhúng giấy pH (chậu ≈ pH 12–13, đĩa Petri ≈ pH 13–14). Chế độ B: bước này tùy chọn vì đã thấy vệt hồng.',
  },
  {
    id: 'cool',
    title: '7. Để nguội',
    hint: 'Đợi phản ứng kết thúc hẳn và dung dịch nguội bớt mới được chạm vào chậu/đĩa (dung dịch NaOH nóng, ăn mòn).',
  },
  {
    id: 'cleanup',
    title: '8. Dọn dẹp',
    hint: 'Thu dung dịch NaOH vào bình chứa chất thải (không đổ bừa ra bàn hay vào bồn rửa); đậy kín lọ natri ngay sau khi dùng; rửa sạch chậu/đĩa Petri; cất kẹp gắp, dao cắt, lọ phenolphthalein về đúng chỗ.',
  },
] as const;

export const NA_H2O_SAFETY_NOTE_VI =
  'Phản ứng này CHỈ giáo viên được làm demo với đầy đủ bảo hộ — học sinh tuyệt đối không tự làm ở nhà. Trong OpenLab 3D thì làm thoải mái và an toàn. Tác giả video 1 dặn: làm lượng ít cỡ hạt đậu xanh là an toàn nhất. Trong thí nghiệm Na + Cl₂, cho natri vào nước là trường hợp nguy hiểm mức đỏ — ở đây là phiên bản có kiểm soát của cùng phản ứng đó (mẩu nhỏ, trong chậu nước, có bảo hộ + khoảng cách). Nút kính/găng trên giao diện là điều kiện giao diện của mô phỏng, KHÔNG phải hướng dẫn đủ để thực hiện thí nghiệm thật ngoài đời.';

/* ------------------------------------------------------------------ */
/* Trạng thái                                                          */
/* ------------------------------------------------------------------ */

export type NaH2OMode = 'basin' | 'dish';

/** Một mẩu natri đã cắt, nằm trên đĩa Petri nhỏ (chọn mẩu nào để dùng). */
export interface NaH2OCutPiece {
  id: string;
  /** Vị trí cắt (mm tính từ đầu thỏi lúc cắt). */
  cutPositionMm: number;
  /** Khối lượng từ vị trí cắt (g) — ước tính theo mô hình thỏi. */
  massG: number;
  /** Khối lượng cân được trên cân điện tử (g, làm tròn 0,01 g); null = chưa cân. */
  weighedMassG: number | null;
  /** Đã thấm sạch dầu trên giấy thấm chưa. */
  oilBlotted: boolean;
}

export interface NaH2OState {
  stepIndex: number;
  /** Kính bảo hộ đã bật (nút riêng). */
  gogglesOn: boolean;
  /** Găng tay đã bật (nút riêng). */
  glovesOn: boolean;
  /** Chế độ: 'basin' = chậu nước 500 mL; 'dish' = đĩa Petri ~20 mL + phenolphthalein. */
  mode: NaH2OMode;
  /** Nước trong chậu (mL) — 0 = chưa đổ, 500 = đã đổ. */
  basinWaterMl: number;
  /** Nước trong đĩa Petri lớn (mL) — 0 = chưa thêm, 20 = đã thêm. */
  dishWaterMl: number;
  /** Số giọt phenolphthalein đã nhỏ vào đĩa Petri (chế độ B). */
  ppDrops: number;
  /** Nắp lọ natri đang mở. */
  sodiumCapOpen: boolean;
  /** Số giây tích lũy nắp lọ natri đang mở (để cảnh báo để ngoài không khí lâu). */
  sodiumCapOpenSec: number;
  /** Khối natri đã lấy ra đặt lên đĩa Petri nhỏ để cắt. */
  blockOnDish: boolean;
  /** Chiều dài thỏi natri còn lại (mm) — giảm dần sau mỗi lần cắt. */
  blockRemainingMm: number;
  /** Đã cắt bỏ lớp oxit xỉn (mặt cắt mới trắng bạc) chưa. */
  oxideRemoved: boolean;
  /** Các mẩu natri đã cắt, nằm trên đĩa Petri nhỏ. */
  cutPieces: NaH2OCutPiece[];
  /** Tổng số mẩu đã cắt từ đầu thí nghiệm (đếm đơn điệu tăng — id mẩu
   *  `piece-N` dùng số này để không bị trùng sau khi mẩu đã thả bị xóa
   *  khỏi cutPieces). */
  piecesCutTotal: number;
  /** Mẩu đang chọn để dùng (id trong cutPieces). */
  selectedPieceId: string | null;
  /** Mẩu đang chọn đã cân xong chưa. */
  sodiumWeighed: boolean;
  /** Mẩu đang đặt trên đĩa cân (để hiện số trên màn hình LCD + 3D). */
  sodiumOnBalance: boolean;
  /** Đã xác nhận thẻ cảnh báo toàn màn hình cho mẩu ≥ 2 g chưa. */
  largePieceConfirmed: boolean;
  /** Đã thả mẩu natri vào nước chưa. */
  sodiumDropped: boolean;
  /** Khối lượng (g) của mẩu vừa thả — giữ lại sau khi mẩu tan hết để
   *  tính mức nguy hiểm / mức hiển thị / thẻ kết quả của lần chạy này. */
  droppedMassG: number | null;
  /** Mẩu đang phản ứng trong dụng cụ nào. */
  sodiumInVessel: 'basin' | 'dish' | null;
  /** Phản ứng đang chạy. */
  reactionRunning: boolean;
  /** Tiến trình phản ứng (0..1). */
  reactionProgress: number;
  /** Số giây tích lũy từ lúc bắt đầu phản ứng. */
  reactionElapsedSec: number;
  /** Thời lượng phản ứng của lần chạy này (giây, theo mức định tính). */
  reactionDurationSec: number;
  /** Phản ứng đã xong (natri tan hết). */
  reactionDone: boolean;
  /** Số giây tích lũy từ lúc phản ứng xong (để tính đã nguội chưa). */
  coolSec: number;
  /** Dung dịch đã nguội hẳn. */
  cooled: boolean;
  /** Đã thử dung dịch sau phản ứng (phenolphthalein / quỳ tím / giấy pH). */
  solutionTested: boolean;
  /** Đã nhỏ phenolphthalein vào chậu sau phản ứng (chế độ A). */
  ppAddedAfter: boolean;
  /** Đã thử bằng giấy quỳ tím sau phản ứng. */
  litmusTested: boolean;
  /** Đã thử bằng giấy pH sau phản ứng. */
  phTested: boolean;
  /** Đã thu dung dịch NaOH vào bình chứa chất thải. */
  solutionDisposed: boolean;
  /** Đã dọn dẹp xong — thí nghiệm hoàn thành. */
  cleanedUp: boolean;
  /** Mô phỏng đang TẠM DỪNG vì tắt đồ bảo hộ giữa chừng. */
  paused: boolean;
  /* --- Cờ các trường hợp sai / nguy hiểm (mục 3) --- */
  /** Đã thử cầm trực tiếp natri bằng con trỏ chuột. */
  grabbedBare: boolean;
  /** Mẩu natri rơi ra ngoài chậu, lên mặt bàn (khóa thí nghiệm). */
  sodiumFellOut: boolean;
  /** Đã thử thả natri vào dụng cụ đậy kín. */
  droppedClosedAttempt: boolean;
  /** Đã thử bấm "Xem gần" khi mẩu to đang cháy. */
  zoomCloseAttempt: boolean;
  /** Đã thử thả natri khi đèn cồn đang cháy ngay cạnh chậu. */
  lampLitNearAttempt: boolean;
  /** Đã đổ dung dịch NaOH bừa bãi (ra bàn / vào bồn rửa). */
  disposedWrong: boolean;
  /** Lúc thả mẩu thì mẩu chưa thấm dầu (phản ứng chạy yếu/không đều). */
  oilNotBlottedAtDrop: boolean;
  /** Đã thử dùng thỏi natri chưa cắt lớp oxit. */
  oxideNotRemovedAttempt: boolean;
  /** Nhật ký sự kiện (học tập / xem lại sau) — vẫn lưu khi cảnh báo đã tắt. */
  eventLog: string[];
}

/** Bảo hộ đầy đủ = cả kính và găng đều bật. */
export function naH2OPpeOn(s: NaH2OState): boolean {
  return s.gogglesOn && s.glovesOn;
}

/** Mẩu đang chọn (null = chưa chọn mẩu nào). */
export function selectedPiece(s: NaH2OState): NaH2OCutPiece | null {
  if (!s.selectedPieceId) return null;
  return s.cutPieces.find((p) => p.id === s.selectedPieceId) ?? null;
}

/** Khối lượng cân được của mẩu đang chọn (g); null = chưa cân. */
export function selectedWeighedMassG(s: NaH2OState): number | null {
  return selectedPiece(s)?.weighedMassG ?? null;
}

/** Mẩu ≥ 2 g có cần xác nhận thẻ cảnh báo toàn màn hình trước khi chạy không. */
export function needsLargePieceConfirm(s: NaH2OState): boolean {
  const m = selectedWeighedMassG(s);
  return m !== null && m >= 2 && !s.largePieceConfirmed;
}

/** Nước đã chuẩn bị xong cho chế độ đang chọn chưa. */
export function waterReady(s: NaH2OState): boolean {
  if (s.mode === 'basin') return s.basinWaterMl >= NA_H2O_BASIN_WATER_ML;
  return (
    s.dishWaterMl >= NA_H2O_DISH_WATER_ML && s.ppDrops >= NA_H2O_PP_DROPS_MIN
  );
}

export function initialNaH2OState(): NaH2OState {
  return {
    stepIndex: 0,
    gogglesOn: false,
    glovesOn: false,
    mode: 'basin',
    basinWaterMl: 0,
    dishWaterMl: 0,
    ppDrops: 0,
    sodiumCapOpen: false,
    sodiumCapOpenSec: 0,
    blockOnDish: false,
    blockRemainingMm: NA_H2O_BLOCK_LENGTH_MM,
    oxideRemoved: false,
    cutPieces: [],
    piecesCutTotal: 0,
    selectedPieceId: null,
    sodiumWeighed: false,
    sodiumOnBalance: false,
    largePieceConfirmed: false,
    sodiumDropped: false,
    droppedMassG: null,
    sodiumInVessel: null,
    reactionRunning: false,
    reactionProgress: 0,
    reactionElapsedSec: 0,
    reactionDurationSec: 0,
    reactionDone: false,
    coolSec: 0,
    cooled: false,
    solutionTested: false,
    ppAddedAfter: false,
    litmusTested: false,
    phTested: false,
    solutionDisposed: false,
    cleanedUp: false,
    paused: false,
    grabbedBare: false,
    sodiumFellOut: false,
    droppedClosedAttempt: false,
    zoomCloseAttempt: false,
    lampLitNearAttempt: false,
    disposedWrong: false,
    oilNotBlottedAtDrop: false,
    oxideNotRemovedAttempt: false,
    eventLog: [],
  };
}

/** Tính bước hiện tại từ các cờ trạng thái (nguồn đúng duy nhất). */
export function computeNaH2OStepIndex(s: NaH2OState): number {
  if (s.cleanedUp) return 8;
  if (!naH2OPpeOn(s)) return 0;
  if (!waterReady(s)) return 1;
  // Mẩu đã cân bị tiêu thụ khi thả (drop reset sodiumWeighed về false) nên
  // phải kiểm tra "đã thả" trước "đã cân": đã thả → bước ≥ 4; chưa thả mà
  // đã cân → bước 3; chưa cân → bước 2.
  if (!s.sodiumDropped) return s.sodiumWeighed ? 3 : 2;
  if (!s.reactionDone) return 4;
  // Bước 6 (thử dung dịch) là tùy chọn ở chế độ B vì đã thấy vệt hồng.
  if (!s.solutionTested && s.mode === 'basin') return 5;
  if (!s.cooled) return 6;
  return 7;
}

/**
 * Các cảnh báo đang KÍCH HOẠT từ trạng thái hiện tại (tự tắt khi sửa đúng).
 * Trả về theo thứ tự ưu tiên (đỏ trước, vàng sau).
 */
export function resolveNaH2ODangers(s: NaH2OState): NaH2ODangerSpec[] {
  const active = new Set<NaH2ODangerId>();
  if (s.sodiumFellOut) active.add('na-fell-out');
  if (s.grabbedBare) active.add('na-grab-bare-cursor');
  // Khối lượng của lần chạy này: mẩu vừa thả (đã tan, không còn trong
  // cutPieces) — nếu chưa thả thì lấy mẩu đang chọn đã cân.
  const wm = s.droppedMassG ?? selectedWeighedMassG(s);
  // Mẩu ≥ 2 g: banner đỏ Ở LẠI trong lúc phản ứng dữ dội (thẻ cảnh báo
  // toàn màn hình là UI riêng, hiện TRƯỚC khi chạy — xem needsLargePieceConfirm).
  if (s.reactionRunning) {
    if (wm !== null && wm >= 2) active.add('na-too-much-red');
  }
  if (s.droppedClosedAttempt) active.add('closed-vessel');
  if (s.zoomCloseAttempt) active.add('zoom-close-while-burning');
  if (s.lampLitNearAttempt) active.add('lamp-lit-near');
  if (s.disposedWrong) active.add('naoh-disposed-wrong');
  if (s.paused) active.add('ppe-off-mid-run');
  if (s.reactionRunning && s.oilNotBlottedAtDrop) active.add('oil-not-blotted');
  if (s.sodiumCapOpen && s.sodiumCapOpenSec > NA_H2O_CAP_OPEN_WARN_SEC) {
    active.add('na-jar-open-long');
  }
  if (s.oxideNotRemovedAttempt && !s.oxideRemoved) {
    active.add('oxide-not-removed');
  }
  // Mẩu hơi nhiều (trên 1 g, chưa tới 2 g): vàng khi đã cân/chọn mẩu đó.
  if (wm !== null && massDangerLevel(wm) === 'amber' && !s.reactionDone) {
    active.add('na-too-much-amber');
  }
  // Hít khói trắng: mẩu to đang phản ứng (không còn tủ hút — khói thoát ra phòng).
  if (s.reactionRunning && wm !== null && wm >= 1) {
    active.add('smoke-inhale');
  }
  return NA_H2O_DANGER_PRIORITY.filter((id) => active.has(id)).map(
    (id) => NA_H2O_DANGERS[id],
  );
}

/** Mức đỏ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeRedDanger(s: NaH2OState): NaH2ODangerSpec | null {
  return resolveNaH2ODangers(s).find((d) => d.level === 'red') ?? null;
}

/** Mức cảnh báo vàng đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeAmberWarning(s: NaH2OState): NaH2ODangerSpec | null {
  return resolveNaH2ODangers(s).find((d) => d.level === 'amber') ?? null;
}

/* ------------------------------------------------------------------ */
/* Chuyển đổi giữa NaH2OState (engine) và instanceState (lưu/tải dự án) */
/* ------------------------------------------------------------------ */

export interface NaH2OInstanceFields {
  naH2OStepIndex?: number;
  naH2OGogglesOn?: boolean;
  naH2OGlovesOn?: boolean;
  naH2OMode?: NaH2OMode;
  naH2OBasinWaterMl?: number;
  naH2ODishWaterMl?: number;
  naH2OPpDrops?: number;
  naH2OSodiumCapOpen?: boolean;
  naH2OSodiumCapOpenAtSec?: number;
  naH2OBlockOnDish?: boolean;
  naH2OBlockRemainingMm?: number;
  naH2OOxideRemoved?: boolean;
  naH2OCutPieces?: NaH2OCutPiece[];
  naH2OPiecesCutTotal?: number;
  naH2OSelectedPieceId?: string | null;
  naH2OSodiumWeighed?: boolean;
  naH2OSodiumOnBalance?: boolean;
  naH2OLargePieceConfirmed?: boolean;
  naH2OSodiumDropped?: boolean;
  naH2ODroppedMassG?: number | null;
  naH2OSodiumInVessel?: 'basin' | 'dish' | null;
  naH2OReactionRunning?: boolean;
  naH2OReactionProgress?: number;
  naH2OReactionElapsedSec?: number;
  naH2OReactionDurationSec?: number;
  naH2OReactionDone?: boolean;
  /** Số giây tích lũy từ lúc phản ứng xong (để tính đã nguội chưa) — lưu
   *  vào instanceState để tick ở App.tsx không cần ref riêng (khác FeCl). */
  naH2OCoolSec?: number;
  naH2OFlaskCooled?: boolean;
  naH2OSolutionTested?: boolean;
  naH2OPpAddedAfter?: boolean;
  naH2OLitmusTested?: boolean;
  naH2OPhTested?: boolean;
  naH2OSolutionDisposed?: boolean;
  naH2OCleanedUp?: boolean;
  naH2OPaused?: boolean;
  naH2OGrabbedBare?: boolean;
  naH2OSodiumFellOut?: boolean;
  naH2ODroppedClosedAttempt?: boolean;
  naH2OZoomCloseAttempt?: boolean;
  naH2OLampLitNearAttempt?: boolean;
  naH2ODisposedWrong?: boolean;
  naH2OOilNotBlottedAtDrop?: boolean;
  naH2OOxideNotRemovedAttempt?: boolean;
  naH2OEventLog?: string[];
}

/**
 * Dựng NaH2OState từ instanceState của đĩa Petri (+ số giây nắp lọ natri
 * đã mở, do viewport tính từ mốc giờ).
 *
 * NGUỒN THẬT CỦA CỜ NẮP (đợt sửa 2026-12-04, việc 1): cờ nắp lọ natri
 * sống trên CHÍNH LỌ NATRI (instanceState.naClSodiumCapOpen của lọ).
 * Nếu caller truyền `sodiumCapOpen` (đọc từ lọ) thì dùng nó; chỉ khi
 * không có lọ trên bàn mới rơi về cờ trên đĩa. Tránh lệch cờ: trước đây
 * nắp mở qua đường NaCl / bấm trực tiếp thì đĩa vẫn tưởng nắp đóng nên
 * nút "Lấy khối natri ra" bị khóa dù nắp đã mở.
 */
export function naH2OStateFromInstance(
  st: NaH2OInstanceFields,
  sodiumCapOpenSec: number,
  sodiumCapOpen?: boolean,
): NaH2OState {
  return {
    stepIndex: st.naH2OStepIndex ?? computeNaH2OStepIndexFromFlags(st),
    gogglesOn: Boolean(st.naH2OGogglesOn),
    glovesOn: Boolean(st.naH2OGlovesOn),
    mode: st.naH2OMode ?? 'basin',
    basinWaterMl: st.naH2OBasinWaterMl ?? 0,
    dishWaterMl: st.naH2ODishWaterMl ?? 0,
    ppDrops: st.naH2OPpDrops ?? 0,
    sodiumCapOpen: sodiumCapOpen ?? Boolean(st.naH2OSodiumCapOpen),
    sodiumCapOpenSec,
    blockOnDish: Boolean(st.naH2OBlockOnDish),
    blockRemainingMm: st.naH2OBlockRemainingMm ?? NA_H2O_BLOCK_LENGTH_MM,
    oxideRemoved: Boolean(st.naH2OOxideRemoved),
    cutPieces: st.naH2OCutPieces ?? [],
    piecesCutTotal: st.naH2OPiecesCutTotal ?? 0,
    selectedPieceId: st.naH2OSelectedPieceId ?? null,
    sodiumWeighed: Boolean(st.naH2OSodiumWeighed),
    sodiumOnBalance: Boolean(st.naH2OSodiumOnBalance),
    largePieceConfirmed: Boolean(st.naH2OLargePieceConfirmed),
    sodiumDropped: Boolean(st.naH2OSodiumDropped),
    droppedMassG: st.naH2ODroppedMassG ?? null,
    sodiumInVessel: st.naH2OSodiumInVessel ?? null,
    reactionRunning: Boolean(st.naH2OReactionRunning),
    reactionProgress: st.naH2OReactionProgress ?? 0,
    reactionElapsedSec: st.naH2OReactionElapsedSec ?? 0,
    reactionDurationSec: st.naH2OReactionDurationSec ?? 0,
    reactionDone: Boolean(st.naH2OReactionDone),
    coolSec: st.naH2OCoolSec ?? 0,
    cooled: Boolean(st.naH2OFlaskCooled),
    solutionTested: Boolean(st.naH2OSolutionTested),
    ppAddedAfter: Boolean(st.naH2OPpAddedAfter),
    litmusTested: Boolean(st.naH2OLitmusTested),
    phTested: Boolean(st.naH2OPhTested),
    solutionDisposed: Boolean(st.naH2OSolutionDisposed),
    cleanedUp: Boolean(st.naH2OCleanedUp),
    paused: Boolean(st.naH2OPaused),
    grabbedBare: Boolean(st.naH2OGrabbedBare),
    sodiumFellOut: Boolean(st.naH2OSodiumFellOut),
    droppedClosedAttempt: Boolean(st.naH2ODroppedClosedAttempt),
    zoomCloseAttempt: Boolean(st.naH2OZoomCloseAttempt),
    lampLitNearAttempt: Boolean(st.naH2OLampLitNearAttempt),
    disposedWrong: Boolean(st.naH2ODisposedWrong),
    oilNotBlottedAtDrop: Boolean(st.naH2OOilNotBlottedAtDrop),
    oxideNotRemovedAttempt: Boolean(st.naH2OOxideNotRemovedAttempt),
    eventLog: st.naH2OEventLog ?? [],
  };
}

function computeNaH2OStepIndexFromFlags(st: NaH2OInstanceFields): number {
  const probe: NaH2OState = {
    ...initialNaH2OState(),
    gogglesOn: Boolean(st.naH2OGogglesOn),
    glovesOn: Boolean(st.naH2OGlovesOn),
    mode: st.naH2OMode ?? 'basin',
    basinWaterMl: st.naH2OBasinWaterMl ?? 0,
    dishWaterMl: st.naH2ODishWaterMl ?? 0,
    ppDrops: st.naH2OPpDrops ?? 0,
    sodiumWeighed: Boolean(st.naH2OSodiumWeighed),
    sodiumDropped: Boolean(st.naH2OSodiumDropped),
    reactionDone: Boolean(st.naH2OReactionDone),
    cooled: Boolean(st.naH2OFlaskCooled),
    solutionTested: Boolean(st.naH2OSolutionTested),
    cleanedUp: Boolean(st.naH2OCleanedUp),
  };
  return computeNaH2OStepIndex(probe);
}

/** Chuyển NaH2OState thành patch instanceState để ghi lại vào đĩa Petri. */
export function naH2OInstancePatchFromState(s: NaH2OState): NaH2OInstanceFields {
  return {
    naH2OStepIndex: s.stepIndex,
    naH2OGogglesOn: s.gogglesOn,
    naH2OGlovesOn: s.glovesOn,
    naH2OMode: s.mode,
    naH2OBasinWaterMl: s.basinWaterMl,
    naH2ODishWaterMl: s.dishWaterMl,
    naH2OPpDrops: s.ppDrops,
    naH2OSodiumCapOpen: s.sodiumCapOpen,
    naH2OSodiumWeighed: s.sodiumWeighed,
    naH2OSodiumOnBalance: s.sodiumOnBalance,
    naH2OLargePieceConfirmed: s.largePieceConfirmed,
    naH2OSodiumDropped: s.sodiumDropped,
    naH2ODroppedMassG: s.droppedMassG,
    naH2OSodiumInVessel: s.sodiumInVessel,
    naH2OBlockOnDish: s.blockOnDish,
    naH2OBlockRemainingMm: s.blockRemainingMm,
    naH2OOxideRemoved: s.oxideRemoved,
    naH2OCutPieces: s.cutPieces,
    naH2OPiecesCutTotal: s.piecesCutTotal,
    naH2OSelectedPieceId: s.selectedPieceId,
    naH2OReactionRunning: s.reactionRunning,
    naH2OReactionProgress: s.reactionProgress,
    naH2OReactionElapsedSec: s.reactionElapsedSec,
    naH2OReactionDurationSec: s.reactionDurationSec,
    naH2OReactionDone: s.reactionDone,
    naH2OCoolSec: s.coolSec,
    naH2OFlaskCooled: s.cooled,
    naH2OSolutionTested: s.solutionTested,
    naH2OPpAddedAfter: s.ppAddedAfter,
    naH2OLitmusTested: s.litmusTested,
    naH2OPhTested: s.phTested,
    naH2OSolutionDisposed: s.solutionDisposed,
    naH2OCleanedUp: s.cleanedUp,
    naH2OPaused: s.paused,
    naH2OGrabbedBare: s.grabbedBare,
    naH2OSodiumFellOut: s.sodiumFellOut,
    naH2ODroppedClosedAttempt: s.droppedClosedAttempt,
    naH2OZoomCloseAttempt: s.zoomCloseAttempt,
    naH2OLampLitNearAttempt: s.lampLitNearAttempt,
    naH2ODisposedWrong: s.disposedWrong,
    naH2OOilNotBlottedAtDrop: s.oilNotBlottedAtDrop,
    naH2OOxideNotRemovedAttempt: s.oxideNotRemovedAttempt,
    naH2OEventLog: s.eventLog,
  };
}

/* ------------------------------------------------------------------ */
/* Hành động (actions) — mọi tương tác của học sinh đi qua đây         */
/* ------------------------------------------------------------------ */

export type NaH2OAction =
  | { type: 'reset' }
  | { type: 'toggle-goggles' }
  | { type: 'toggle-gloves' }
  | { type: 'set-mode'; mode: NaH2OMode }
  | { type: 'add-water-basin'; basinReady: boolean }
  | { type: 'add-water-dish'; dishReady: boolean; washBottleReady: boolean }
  | { type: 'add-phenolphthalein'; ppBottleReady: boolean }
  | { type: 'open-sodium-cap' }
  | { type: 'close-sodium-cap' }
  | { type: 'place-block-on-dish'; dishReady: boolean; toolsReady: boolean }
  | { type: 'cut-sodium'; cutPositionMm: number }
  | { type: 'select-piece'; pieceId: string }
  | { type: 'blot-oil'; toolsReady: boolean }
  | { type: 'weigh-sodium'; balanceReady: boolean }
  | { type: 'confirm-large-piece' }
  | {
      type: 'drop-sodium';
      target: 'basin' | 'dish' | 'closed';
      lampLit: boolean;
    }
  | { type: 'drop-sodium-outside' }
  | { type: 'report-teacher' }
  | { type: 'grab-sodium-bare-cursor' }
  | { type: 'zoom-close' }
  | { type: 'add-phenolphthalein-after'; ppBottleReady: boolean }
  | { type: 'test-litmus'; color: 'red' | 'blue' }
  | { type: 'test-ph-paper' }
  | {
      type: 'dispose-solution';
      destination: 'waste-container' | 'bench' | 'sink';
    }
  | { type: 'cleanup' }
  | { type: 'next-piece' }
  /** Học sinh đã sửa lại đúng sau một tình huống sai demo — tắt cảnh báo đó. */
  | { type: 'acknowledge-fix' }
  | { type: 'tick'; dtSec: number };

export interface NaH2OActionResult {
  state: NaH2OState;
  /** Hành động có thực hiện được không. */
  ok: boolean;
  /** Gợi ý / thông báo cho học sinh khi ok=false hoặc cần lưu ý. */
  hint?: string;
  /** Cảnh báo mức đỏ vừa kích hoạt bởi hành động này (nếu có). */
  danger?: NaH2ODangerSpec | null;
  /** Cảnh báo mức vàng vừa kích hoạt bởi hành động này (nếu có). */
  warning?: NaH2ODangerSpec | null;
  /** Hành động này làm xong một bước (để phát âm thanh chuyển bước). */
  stepAdvanced?: boolean;
}

function withStep(s: NaH2OState): NaH2OState {
  return { ...s, stepIndex: computeNaH2OStepIndex(s) };
}

function log(s: NaH2OState, entry: string): void {
  s.eventLog = [...s.eventLog, entry];
}

function result(
  state: NaH2OState,
  prevStep: number,
  extra: Partial<Omit<NaH2OActionResult, 'state'>> = {},
): NaH2OActionResult {
  const next = withStep(state);
  return {
    state: next,
    ok: extra.ok ?? true,
    hint: extra.hint,
    danger: extra.danger ?? activeRedDanger(next) ?? undefined,
    warning: extra.warning ?? activeAmberWarning(next) ?? undefined,
    stepAdvanced: next.stepIndex > prevStep,
  };
}

/** Làm mới trạng thái nhưng GIỮ nhật ký sự kiện (để học tập / xem lại sau). */
function freshKeepingLog(prev: NaH2OState, marker: string): NaH2OState {
  const fresh = initialNaH2OState();
  fresh.eventLog = [...prev.eventLog, marker];
  return fresh;
}

/**
 * Máy trạng thái thí nghiệm: nhận trạng thái + hành động, trả về trạng
 * thái mới + kết quả (có làm được không, gợi ý, cảnh báo nào kích hoạt).
 * Mọi kiểm tra "đúng thứ tự / đủ điều kiện" nằm ở đây để test được.
 */
export function naH2OReduce(
  state: NaH2OState,
  action: NaH2OAction,
): NaH2OActionResult {
  const prevStep = state.stepIndex;
  const s: NaH2OState = {
    ...state,
    cutPieces: state.cutPieces.map((p) => ({ ...p })),
    eventLog: [...state.eventLog],
  };

  // Thí nghiệm khóa khi natri rơi ra ngoài — chỉ "Đã báo giáo viên" hoặc làm lại.
  if (
    s.sodiumFellOut &&
    action.type !== 'report-teacher' &&
    action.type !== 'reset' &&
    action.type !== 'tick'
  ) {
    return result(s, prevStep, {
      ok: false,
      hint: 'Thí nghiệm đang khóa vì natri rơi ra ngoài — bấm "Đã báo giáo viên" để làm lại từ đầu.',
    });
  }

  switch (action.type) {
    case 'reset':
      return result(freshKeepingLog(s, '— Làm lại thí nghiệm từ đầu —'), prevStep, {
        hint: 'Đã làm lại thí nghiệm Natri + Nước từ đầu.',
      });

    case 'toggle-goggles': {
      s.gogglesOn = !s.gogglesOn;
      if (!s.gogglesOn && s.reactionRunning) {
        s.paused = true;
        log(s, '⚠️ Tắt kính bảo hộ giữa chừng — mô phỏng tạm dừng.');
      } else if (s.gogglesOn && s.paused && naH2OPpeOn(s)) {
        s.paused = false;
        log(s, 'Đã bật lại đồ bảo hộ — mô phỏng tiếp tục.');
      }
      return result(s, prevStep, {
        hint: s.gogglesOn ? 'Đã bật kính bảo hộ.' : 'Đã tắt kính bảo hộ.',
      });
    }

    case 'toggle-gloves': {
      s.glovesOn = !s.glovesOn;
      if (!s.glovesOn && s.reactionRunning) {
        s.paused = true;
        log(s, '⚠️ Tắt găng tay giữa chừng — mô phỏng tạm dừng.');
      } else if (s.glovesOn && s.paused && naH2OPpeOn(s)) {
        s.paused = false;
        log(s, 'Đã bật lại đồ bảo hộ — mô phỏng tiếp tục.');
      }
      return result(s, prevStep, {
        hint: s.glovesOn ? 'Đã bật găng tay.' : 'Đã tắt găng tay.',
      });
    }

    case 'set-mode': {
      if (s.sodiumDropped || s.reactionRunning || s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đã thả natri rồi thì không đổi chế độ nữa — bấm "Làm mẩu tiếp theo" hoặc "Làm lại" để đổi chế độ.',
        });
      }
      s.mode = action.mode;
      return result(s, prevStep, {
        hint:
          action.mode === 'basin'
            ? 'Chế độ A — Chậu nước 500 mL, so sánh 3 cỡ mẩu.'
            : 'Chế độ B — Đĩa Petri ~20 mL + phenolphthalein (chuẩn SGK).',
      });
    }

    case 'add-water-basin': {
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi chuẩn bị dụng cụ.',
        });
      }
      if (!action.basinReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt chậu thủy tinh lên bàn trước rồi mới đổ nước vào chậu.',
        });
      }
      s.basinWaterMl = NA_H2O_BASIN_WATER_ML;
      return result(s, prevStep, { hint: 'Đã đổ nước vào chậu (500 mL).' });
    }

    case 'add-water-dish': {
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi chuẩn bị dụng cụ.',
        });
      }
      if (!action.dishReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt đĩa Petri lớn lên bàn trước rồi mới thêm nước.',
        });
      }
      if (!action.washBottleReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Cần bình tia trên bàn để thêm nước vào đĩa Petri.',
        });
      }
      s.dishWaterMl = NA_H2O_DISH_WATER_ML;
      return result(s, prevStep, { hint: 'Đã thêm ~20 mL nước vào đĩa Petri.' });
    }

    case 'add-phenolphthalein': {
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi chuẩn bị dụng cụ.',
        });
      }
      if (s.mode !== 'dish') {
        return result(s, prevStep, {
          ok: false,
          hint: 'Nhỏ phenolphthalein trước chỉ dùng ở chế độ B (đĩa Petri). Ở chế độ A thì thử sau phản ứng (bước 6).',
        });
      }
      if (s.dishWaterMl < NA_H2O_DISH_WATER_ML) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Thêm nước vào đĩa Petri trước rồi mới nhỏ phenolphthalein.',
        });
      }
      if (!action.ppBottleReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt lọ phenolphthalein lên bàn trước rồi mới nhỏ.',
        });
      }
      if (s.ppDrops >= NA_H2O_PP_DROPS_MAX) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đã nhỏ đủ 3 giọt phenolphthalein rồi.',
        });
      }
      s.ppDrops += 1;
      return result(s, prevStep, {
        hint:
          s.ppDrops >= NA_H2O_PP_DROPS_MIN
            ? `Đã nhỏ ${s.ppDrops} giọt phenolphthalein — nước vẫn không màu (pH < 8,2).`
            : `Đã nhỏ ${s.ppDrops} giọt phenolphthalein — nhỏ thêm 1 giọt nữa cho đủ 2–3 giọt.`,
      });
    }

    case 'open-sodium-cap': {
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi mở lọ natri.',
        });
      }
      s.sodiumCapOpen = true;
      s.sodiumCapOpenSec = 0;
      return result(s, prevStep, { hint: 'Đã mở nắp lọ natri (ngâm trong dầu).' });
    }

    case 'close-sodium-cap': {
      s.sodiumCapOpen = false;
      s.sodiumCapOpenSec = 0;
      return result(s, prevStep, { hint: 'Đã đậy kín nắp lọ natri.' });
    }

    case 'place-block-on-dish': {
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi lấy natri.',
        });
      }
      if (!s.sodiumCapOpen) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mở nắp lọ natri trước rồi mới lấy khối natri ra.',
        });
      }
      if (!action.dishReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt đĩa Petri nhỏ lên bàn trước rồi mới đặt khối natri lên đĩa để cắt.',
        });
      }
      if (!action.toolsReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Cần dao cắt natri trên bàn để lấy khối natri ra.',
        });
      }
      if (s.blockOnDish) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Khối natri đã đặt trên đĩa Petri rồi.',
        });
      }
      s.blockOnDish = true;
      s.blockRemainingMm = NA_H2O_BLOCK_LENGTH_MM;
      s.oxideRemoved = false;
      return result(s, prevStep, {
        hint: 'Đã lấy khối natri ra đặt lên đĩa Petri nhỏ (khối dài 40 mm, ~2,5 g; mặt ngoài xỉn do oxi hóa).',
      });
    }

    case 'cut-sodium': {
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi cắt natri.',
        });
      }
      if (!s.blockOnDish) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Lấy khối natri ra đặt lên đĩa Petri nhỏ trước rồi mới cắt.',
        });
      }
      if (s.reactionRunning) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Phản ứng đang chạy — đợi phản ứng xong rồi mới cắt mẩu khác.',
        });
      }
      const pos = action.cutPositionMm;
      if (!(pos > 0) || pos > s.blockRemainingMm) {
        return result(s, prevStep, {
          ok: false,
          hint:
            s.blockRemainingMm < 1
              ? 'Khối natri còn lại quá nhỏ để cắt thêm mẩu mới.'
              : `Vị trí cắt phải nằm trong thỏi còn lại (0–${s.blockRemainingMm.toFixed(0)} mm).`,
        });
      }
      const massG = cutMassG(pos);
      s.piecesCutTotal += 1;
      const piece: NaH2OCutPiece = {
        id: `piece-${s.piecesCutTotal}`,
        cutPositionMm: pos,
        massG,
        weighedMassG: null,
        oilBlotted: false,
      };
      s.cutPieces = [...s.cutPieces, piece];
      s.selectedPieceId = piece.id;
      s.sodiumWeighed = false;
      s.sodiumOnBalance = false;
      s.largePieceConfirmed = false;
      s.blockRemainingMm = Math.max(0, s.blockRemainingMm - pos);
      s.oxideRemoved = true;
      s.oxideNotRemovedAttempt = false;
      // Cắt đúng bằng dao thì tắt cảnh báo "cầm trực tiếp" trước đó.
      s.grabbedBare = false;
      log(s, `Đã cắt mẩu natri ở vị trí ${pos.toFixed(1)} mm — ước tính ~${massG.toFixed(2)} g (mặt cắt mới trắng bạc).`);
      return result(s, prevStep, {
        hint: `Đã cắt mẩu natri ở vị trí ${pos.toFixed(1)} mm — ước tính ~${massG.toFixed(2)} g. Đem cân trên cân điện tử để biết khối lượng chính xác.`,
      });
    }

    case 'select-piece': {
      if (action.pieceId === 'block') {
        // Thử dùng thỏi natri chưa cắt lớp oxit (trường hợp #11).
        s.oxideNotRemovedAttempt = true;
        log(s, '⚠️ Thử dùng thỏi natri chưa cắt lớp oxit.');
        return result(s, prevStep, {
          ok: false,
          hint: 'Cắt bỏ lớp oxit xỉn để lộ mặt cắt mới trắng bạc rồi mới cân — không dùng trực tiếp thỏi natri chưa cắt.',
        });
      }
      const piece = s.cutPieces.find((p) => p.id === action.pieceId);
      if (!piece) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Không có mẩu natri này trên đĩa Petri — cắt một mẩu mới trước.',
        });
      }
      const changed = s.selectedPieceId !== piece.id;
      s.selectedPieceId = piece.id;
      s.sodiumWeighed = piece.weighedMassG !== null;
      s.sodiumOnBalance = false;
      if (changed) s.largePieceConfirmed = false;
      return result(s, prevStep, {
        hint:
          piece.weighedMassG !== null
            ? `Đã chọn mẩu natri ${piece.weighedMassG.toFixed(2)} g (đã cân) để dùng.`
            : `Đã chọn mẩu natri ~${piece.massG.toFixed(2)} g (chưa cân) — đem cân trên cân điện tử trước khi thả.`,
      });
    }

    case 'blot-oil': {
      const piece = selectedPiece(s);
      if (!piece) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Chọn một mẩu natri đã cắt trên đĩa Petri trước rồi mới thấm dầu.',
        });
      }
      if (!action.toolsReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Cần kẹp gắp kim loại dài trên bàn để gắp mẩu natri đi thấm dầu.',
        });
      }
      s.cutPieces = s.cutPieces.map((p) =>
        p.id === piece.id ? { ...p, oilBlotted: true } : p,
      );
      // Gắp đúng bằng kẹp gắp thì tắt cảnh báo "cầm trực tiếp" trước đó.
      s.grabbedBare = false;
      return result(s, prevStep, {
        hint: 'Đã thấm sạch dầu trên mẩu natri bằng giấy thấm.',
      });
    }

    case 'weigh-sodium': {
      const piece = selectedPiece(s);
      if (!piece) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Chọn một mẩu natri đã cắt trên đĩa Petri trước rồi mới cân.',
        });
      }
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi cân natri.',
        });
      }
      if (!action.balanceReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt cân điện tử lên bàn trước rồi mới cân mẩu natri.',
        });
      }
      // Cân điện tử 500 g / 0,01 g: hiển thị làm tròn 2 chữ số thập phân.
      const weighed = Math.round(piece.massG * 100) / 100;
      s.cutPieces = s.cutPieces.map((p) =>
        p.id === piece.id ? { ...p, weighedMassG: weighed } : p,
      );
      s.sodiumWeighed = true;
      s.sodiumOnBalance = true;
      // Cân đúng bằng kẹp gắp thì tắt cảnh báo "cầm trực tiếp" trước đó.
      s.grabbedBare = false;
      const level = massDangerLevel(weighed);
      if (level === 'red') {
        log(s, `⛔ Mẩu natri cân được ${weighed.toFixed(2)} g — mức đỏ, cần xác nhận thẻ cảnh báo toàn màn hình trước khi chạy.`);
      } else if (level === 'amber') {
        log(s, `⚠️ Mẩu natri cân được ${weighed.toFixed(2)} g — hơi nhiều so với mẩu chuẩn 0,5 g.`);
      } else {
        log(s, `Đã cân mẩu natri: ${weighed.toFixed(2)} g.`);
      }
      return result(s, prevStep, {
        hint:
          level === 'red'
            ? `Cân hiển thị ${weighed.toFixed(2)} g — mẩu RẤT TO. Chỉ chạy sau khi xác nhận thẻ cảnh báo toàn màn hình.`
            : level === 'amber'
              ? `Cân hiển thị ${weighed.toFixed(2)} g — mẩu hơi nhiều so với chuẩn 0,5 g (cảnh báo vàng).`
              : `Cân hiển thị ${weighed.toFixed(2)} g — dùng lượng này cho phản ứng.`,
      });
    }

    case 'confirm-large-piece': {
      const m = selectedWeighedMassG(s);
      if (m === null || m < 2) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mẩu này dưới 2 g nên không cần xác nhận thẻ cảnh báo.',
        });
      }
      s.largePieceConfirmed = true;
      log(s, 'Đã xác nhận thẻ cảnh báo toàn màn hình — chạy mẩu natri ≥ 2 g.');
      return result(s, prevStep, {
        hint: 'Đã xác nhận — có thể thả mẩu natri rất to. Trong lúc phản ứng dữ dội, banner đỏ sẽ ở lại trên màn hình.',
      });
    }

    case 'drop-sodium': {
      if (!naH2OPpeOn(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi thả natri.',
        });
      }
      const piece = selectedPiece(s);
      if (!piece || !s.sodiumWeighed || piece.weighedMassG === null) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Cắt mẩu natri rồi đem cân trên cân điện tử trước khi thả.',
        });
      }
      if (!waterReady(s)) {
        return result(s, prevStep, {
          ok: false,
          hint:
            s.mode === 'basin'
              ? 'Đổ nước vào chậu (500 mL) trước rồi mới thả natri.'
              : 'Thêm nước vào đĩa Petri (~20 mL) và nhỏ 2–3 giọt phenolphthalein trước rồi mới thả natri.',
        });
      }
      if (action.target === 'closed') {
        s.droppedClosedAttempt = true;
        log(s, '⛔ Thử thả natri vào dụng cụ đậy kín.');
        return result(s, prevStep, {
          ok: false,
          hint: 'KHÔNG thả natri vào dụng cụ đậy kín — khí H₂ tích áp suất gây nổ.',
        });
      }
      const wantVessel = s.mode === 'basin' ? 'basin' : 'dish';
      if (action.target !== wantVessel) {
        return result(s, prevStep, {
          ok: false,
          hint:
            s.mode === 'basin'
              ? 'Chế độ đang chọn dùng chậu nước — thả mẩu vào chậu, không thả vào đĩa Petri.'
              : 'Chế độ đang chọn dùng đĩa Petri — thả mẩu vào đĩa Petri, không thả vào chậu.',
        });
      }
      if (action.lampLit) {
        s.lampLitNearAttempt = true;
        log(s, '⛔ Thử thả natri khi đèn cồn đang cháy ngay cạnh chậu.');
        return result(s, prevStep, {
          ok: false,
          hint: 'Tắt đèn cồn / dời đèn cồn ra xa trước khi thả natri — H₂ sinh ra sẽ bắt lửa ngay.',
        });
      }
      if (needsLargePieceConfirm(s)) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mẩu natri ≥ 2 g — xác nhận thẻ cảnh báo toàn màn hình trước khi chạy.',
        });
      }
      const massG = piece.weighedMassG;
      const level = visualLevelForMass(massG);
      s.droppedMassG = massG;
      s.sodiumDropped = true;
      s.sodiumInVessel = wantVessel;
      s.reactionRunning = true;
      s.reactionProgress = 0;
      s.reactionElapsedSec = 0;
      s.reactionDurationSec = reactionDurationSecForLevel(level);
      s.oilNotBlottedAtDrop = !piece.oilBlotted;
      s.sodiumOnBalance = false;
      s.grabbedBare = false;
      // Mẩu đã tan vào dung dịch — không còn nằm trên đĩa Petri nữa.
      s.cutPieces = s.cutPieces.filter((p) => p.id !== piece.id);
      s.selectedPieceId = null;
      s.sodiumWeighed = false;
      s.largePieceConfirmed = false;
      log(
        s,
        `Đã thả mẩu natri ${massG.toFixed(2)} g vào ${wantVessel === 'basin' ? 'chậu nước 500 mL' : 'đĩa Petri ~20 mL'} — phản ứng ${NA_H2O_REACTION} bắt đầu (${NA_H2O_VISUAL_LEVEL_LABEL[level]}).`,
      );
      if (s.oilNotBlottedAtDrop) {
        log(s, '⚠️ Mẩu natri chưa thấm sạch dầu — phản ứng chạy yếu/không đều hơn.');
      }
      return result(s, prevStep, {
        hint: `Đã thả mẩu natri ${massG.toFixed(2)} g — natri nổi, nóng chảy thành viên cầu bạc sáng bóng và chạy trên mặt nước.`,
      });
    }

    case 'drop-sodium-outside': {
      const piece = selectedPiece(s);
      if (!piece || !s.sodiumWeighed) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Cắt mẩu natri rồi đem cân trên cân điện tử trước khi thả.',
        });
      }
      s.sodiumFellOut = true;
      log(s, '⛔ Mẩu natri rơi ra ngoài chậu, lên mặt bàn — DỪNG thí nghiệm, GỌI GIÁO VIÊN.');
      return result(s, prevStep, {
        ok: false,
        hint: 'Natri rơi ra ngoài — DỪNG thí nghiệm, GỌI GIÁO VIÊN xử lý. Không tự nhặt natri bằng tay hay kẹp gắp.',
      });
    }

    case 'report-teacher': {
      if (!s.sodiumFellOut) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Không có tình huống natri rơi ra ngoài cần báo giáo viên.',
        });
      }
      return result(
        freshKeepingLog(s, '— Đã báo giáo viên về natri rơi ra ngoài, làm lại thí nghiệm —'),
        prevStep,
        { hint: 'Đã báo giáo viên — thí nghiệm làm lại từ đầu.' },
      );
    }

    case 'grab-sodium-bare-cursor': {
      s.grabbedBare = true;
      log(s, '⛔ Thử cầm trực tiếp natri bằng con trỏ chuột.');
      return result(s, prevStep, {
        ok: false,
        hint: 'Không được cầm trực tiếp natri — phải dùng kẹp gắp kim loại dài.',
      });
    }

    case 'zoom-close': {
      const m = s.droppedMassG ?? selectedWeighedMassG(s);
      if (s.reactionRunning && m !== null && m >= 1) {
        s.zoomCloseAttempt = true;
        log(s, '⛔ Thử bấm "Xem gần" khi mẩu to đang cháy.');
        return result(s, prevStep, {
          ok: false,
          hint: 'Đứng xa ra — dung dịch kiềm nóng có thể bắn vào mặt, khí H₂ có thể bắt lửa.',
        });
      }
      return result(s, prevStep, {
        hint: s.reactionRunning
          ? 'Đang quan sát gần — giữ khoảng cách an toàn với chậu/đĩa.'
          : 'Đã mở chế độ xem gần.',
      });
    }

    case 'add-phenolphthalein-after': {
      if (!s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đợi phản ứng kết thúc hẳn rồi mới thử dung dịch.',
        });
      }
      if (s.mode !== 'basin') {
        return result(s, prevStep, {
          ok: false,
          hint: 'Chế độ B đã thấy vệt hồng phenolphthalein trong lúc phản ứng — không cần nhỏ thêm.',
        });
      }
      if (!action.ppBottleReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt lọ phenolphthalein lên bàn trước rồi mới nhỏ.',
        });
      }
      s.ppAddedAfter = true;
      s.solutionTested = true;
      log(s, 'Đã nhỏ phenolphthalein vào chậu — nước chuyển hồng đậm (dung dịch có tính base).');
      return result(s, prevStep, {
        hint: 'Nước trong chậu chuyển hồng đậm — dung dịch sau phản ứng có tính base (NaOH). Phenolphthalein chỉ cho biết dung dịch có tính base, không cho biết đó là base nào.',
      });
    }

    case 'test-litmus': {
      if (!s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đợi phản ứng kết thúc hẳn rồi mới thử dung dịch.',
        });
      }
      s.litmusTested = true;
      s.solutionTested = true;
      log(
        s,
        action.color === 'red'
          ? 'Đã thử giấy quỳ đỏ — quỳ đỏ chuyển xanh (dung dịch có tính base).'
          : 'Đã thử giấy quỳ xanh — quỳ xanh giữ nguyên xanh (dung dịch có tính base).',
      );
      return result(s, prevStep, {
        hint:
          action.color === 'red'
            ? 'Quỳ đỏ chuyển xanh — dung dịch sau phản ứng có tính base (NaOH).'
            : 'Quỳ xanh giữ nguyên xanh — dung dịch sau phản ứng có tính base (NaOH).',
      });
    }

    case 'test-ph-paper': {
      if (!s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đợi phản ứng kết thúc hẳn rồi mới thử dung dịch.',
        });
      }
      s.phTested = true;
      s.solutionTested = true;
      log(s, 'Đã thử giấy pH — đọc pH gần đúng bằng cách so màu (pH 13–14 chỉ đọc gần đúng).');
      return result(s, prevStep, {
        hint: 'Giấy pH đổi màu theo pH dung dịch — ở pH 13–14 các ô màu khó phân biệt nên kết quả chỉ là ước tính.',
      });
    }

    case 'dispose-solution': {
      if (!s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đợi phản ứng kết thúc hẳn rồi mới thu dung dịch.',
        });
      }
      if (!s.cooled) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đợi dung dịch nguội hẳn rồi mới thu dung dịch.',
        });
      }
      if (action.destination !== 'waste-container') {
        s.disposedWrong = true;
        log(s, '⛔ Đổ dung dịch NaOH bừa bãi (ra bàn / vào bồn rửa).');
        return result(s, prevStep, {
          ok: false,
          hint: 'Dung dịch NaOH ăn mòn da/mắt — phải thu vào bình chứa chất thải, không đổ bừa.',
        });
      }
      s.solutionDisposed = true;
      s.disposedWrong = false;
      log(s, 'Đã thu dung dịch NaOH vào bình chứa chất thải.');
      return result(s, prevStep, {
        hint: 'Đã thu dung dịch NaOH vào bình chứa chất thải.',
      });
    }

    case 'cleanup': {
      if (!s.solutionDisposed) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Thu dung dịch NaOH vào bình chứa chất thải trước rồi mới dọn xong.',
        });
      }
      if (s.sodiumCapOpen) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đậy kín nắp lọ natri trước rồi mới dọn xong.',
        });
      }
      s.cleanedUp = true;
      log(s, 'Đã dọn dẹp xong — chậu/đĩa đã rửa sạch, dụng cụ cất về đúng chỗ.');
      return result(s, prevStep, {
        hint: 'Đã dọn dẹp xong — thí nghiệm Natri + Nước hoàn thành.',
      });
    }

    case 'next-piece': {
      if (!s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đợi phản ứng xong rồi mới làm mẩu tiếp theo.',
        });
      }
      // Thay nước mới, giữ lại bảo hộ + chế độ + các mẩu đã cắt còn lại.
      const keepPieces = s.cutPieces;
      const keepMode = s.mode;
      const fresh = initialNaH2OState();
      fresh.gogglesOn = s.gogglesOn;
      fresh.glovesOn = s.glovesOn;
      fresh.mode = keepMode;
      fresh.cutPieces = keepPieces;
      fresh.blockOnDish = s.blockOnDish;
      fresh.blockRemainingMm = s.blockRemainingMm;
      fresh.oxideRemoved = s.oxideRemoved;
      fresh.sodiumCapOpen = s.sodiumCapOpen;
      fresh.sodiumCapOpenSec = s.sodiumCapOpenSec;
      fresh.eventLog = [...s.eventLog, '— Thay nước mới, làm mẩu tiếp theo (so sánh cỡ mẩu) —'];
      if (keepMode === 'basin') fresh.basinWaterMl = NA_H2O_BASIN_WATER_ML;
      else {
        fresh.dishWaterMl = NA_H2O_DISH_WATER_ML;
        fresh.ppDrops = NA_H2O_PP_DROPS_MIN;
      }
      return result(fresh, prevStep, {
        hint: 'Đã thay nước mới — chọn một mẩu đã cắt khác (hoặc cắt mẩu mới), cân rồi thả để so sánh.',
      });
    }

    case 'acknowledge-fix': {
      s.droppedClosedAttempt = false;
      s.zoomCloseAttempt = false;
      s.lampLitNearAttempt = false;
      s.oxideNotRemovedAttempt = false;
      return result(s, prevStep, {
        hint: 'Đã ghi nhận — sửa lại đúng để cảnh báo biến mất.',
      });
    }

    case 'tick': {
      if (s.paused) return result(s, prevStep);
      if (s.reactionRunning) {
        s.reactionElapsedSec += action.dtSec;
        const dur = Math.max(1, s.reactionDurationSec);
        s.reactionProgress = Math.min(1, s.reactionElapsedSec / dur);
        if (s.reactionElapsedSec >= dur) {
          s.reactionRunning = false;
          s.reactionDone = true;
          s.reactionProgress = 1;
          s.coolSec = 0;
          const m = s.droppedMassG;
          log(
            s,
            `Phản ứng kết thúc — natri tan hết, tạo dung dịch NaOH${m !== null ? ` (mẩu ${m.toFixed(2)} g)` : ''}. Đợi dung dịch nguội hẳn.`,
          );
          return result(s, prevStep, {
            hint: 'Phản ứng kết thúc — natri tan hết, tạo dung dịch NaOH. Đợi dung dịch nguội hẳn.',
          });
        }
        return result(s, prevStep);
      }
      if (s.reactionDone && !s.cooled) {
        s.coolSec += action.dtSec;
        if (s.coolSec >= NA_H2O_COOL_TARGET_SEC) {
          s.cooled = true;
          log(s, 'Dung dịch đã nguội hẳn — có thể thu dung dịch.');
          return result(s, prevStep, {
            hint: 'Dung dịch đã nguội hẳn — có thể thu dung dịch vào bình chứa chất thải.',
          });
        }
        return result(s, prevStep);
      }
      return result(s, prevStep);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Định tuyến sự kiện "thả natri vào nước" theo thí nghiệm đang mở     */
/* (§2b — chung sống với Na + Cl₂)                                     */
/* ------------------------------------------------------------------ */

export type SodiumDropActiveExperiment = 'na-cl' | 'na-h2o' | 'free';

export type SodiumDropRoute = 'explode' | 'react' | 'suggest';

/**
 * Thả natri vào nước đi về đâu — theo thí nghiệm đang mở:
 *  - Na + Cl₂ đang mở → NỔ đỏ (trường hợp sai #2 của Na + Cl₂, giữ nguyên).
 *  - Na + H₂O đang mở → phản ứng chạy (bước đúng của thí nghiệm này).
 *  - Không mở thí nghiệm nào → KHÔNG nổ, hiện thẻ gợi ý mở thí nghiệm Na + Nước.
 */
export function routeSodiumDrop(
  active: SodiumDropActiveExperiment,
): SodiumDropRoute {
  if (active === 'na-cl') return 'explode';
  if (active === 'na-h2o') return 'react';
  return 'suggest';
}
