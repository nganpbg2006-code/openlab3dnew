/**
 * naClEngine.ts — Máy trạng thái thí nghiệm Natri + Clo → Muối ăn
 * (2Na + Cl₂ → 2NaCl) của OpenLab 3D.
 *
 * Module thuần logic (không import three.js): quy trình 8 bước bắt buộc
 * đúng thứ tự + 12 trường hợp làm sai/nguy hiểm (7 mức ĐỎ, 5 mức CẢNH
 * BÁO + tiếng "tít tít") + ngưỡng khối lượng natri rõ ràng.
 *
 * NGUỒN (đã đối chiếu video + SGK):
 *  - Hình 18.3 SGK Kết nối tri thức: "Đun nóng chảy một mẫu natri rồi đưa
 *    nhanh vào bình khí chlorine (màu vàng lục), natri cháy trong khí
 *    chlorine tạo thành tinh thể muối ăn có màu trắng". Nguồn đốt chuẩn là
 *    ĐÈN CỒN; bình chuẩn là bình nón Erlenmeyer; đưa vào phải NHANH.
 *  - Video 1 (giảng viên khoa Hóa ĐH Sài Gòn): cắt khối natri bằng dao →
 *    cho mẩu vào muỗng đốt → hơ trên đèn cồn cho nóng chảy → mở nút bần,
 *    cho nhanh muỗng vào bình nón clo → cháy bùng vàng-trắng, tỏa nhiều
 *    nhiệt → lớp trắng bám thành bình. Lọ natri miệng rộng nhãn "Na",
 *    mẩu natri chìm trong chất lỏng vàng nâu (video không nêu tên nên app
 *    chỉ ghi "ngâm trong dầu", KHÔNG khẳng định là dầu hỏa).
 *  - Video 2 (Kết nối tri thức): mẩu natri cỡ hạt đậu xanh; bình nón có
 *    vạch chia, nhãn "Cl₂"; đậy bằng nút cao su có thìa sắt xuyên qua để
 *    đậy kín ngay khi đưa natri vào; sau phản ứng bình đầy khói trắng.
 *  - 2 video TikTok: bình cầu kẹp trên giá đỡ trong tủ hút + đèn khò
 *    (phương án thay thế) và bình nón + dây đỏ + tinh thể bày trên đĩa
 *    thủy tinh.
 *
 * LƯU Ý VỀ "TAY": trên màn hình app KHÔNG có bàn tay nào — học sinh thao
 * tác bằng con trỏ chuột. Trường hợp "chạm natri bằng tay trần" được
 * chuyển thành "cầm trực tiếp natri bằng con trỏ chuột (không dùng kẹp
 * gắp)". Găng tay + kính bảo hộ là nút bật/tắt đồ bảo hộ trong giao diện.
 */

import { showGasWarning } from '../canh-bao-khi';

/* ------------------------------------------------------------------ */
/* Quy trình 8 bước                                                    */
/* ------------------------------------------------------------------ */

export type NaClStepId =
  | 'ppe'
  | 'take-sodium'
  | 'heat'
  | 'open-flask'
  | 'insert'
  | 'observe'
  | 'finish'
  | 'cleanup';

export interface NaClStepDef {
  id: NaClStepId;
  /** Tiêu đề bước (tiếng Việt). */
  title: string;
  /** Gợi ý thao tác đúng. */
  hint: string;
}

export const NA_CL_STEPS: NaClStepDef[] = [
  {
    id: 'ppe',
    title: '1. Bật đồ bảo hộ',
    hint: 'Bật kính bảo hộ + găng tay nitrile trong bảng điều khiển trước khi chạm vào hóa chất.',
  },
  {
    id: 'take-sodium',
    title: '2. Cắt + gắp mẩu natri 0,5 g',
    hint: 'Mở lọ natri, dùng dao cắt 1 mẩu chuẩn 0,5 g (cỡ hạt đậu, ~5 mm) rồi dùng kẹp gắp kim loại dài gắp ra, lau sạch dầu. KHÔNG cầm trực tiếp bằng con trỏ chuột.',
  },
  {
    id: 'heat',
    title: '3. Đun nóng chảy trên đèn cồn',
    hint: 'Đặt mẩu natri vào muỗng đốt / thìa sắt, hơ trên đèn cồn đang cháy cho nóng chảy và cháy sáng cam.',
  },
  {
    id: 'open-flask',
    title: '4. Mở bình clo (chú ý khí độc)',
    hint: 'Mở nút bần / nút thủy tinh của bình nón chứa khí clo. Khí clo độc sẽ thoát ra — cảnh báo khí hiện 3 giây, tránh hít phải, mở cửa thông gió.',
  },
  {
    id: 'insert',
    title: '5. Đưa NHANH vào bình clo',
    hint: 'Đưa nhanh muỗng đốt có mẩu natri đang cháy vào bình, đậy ngay bằng nút cao su có thìa sắt xuyên qua để bình kín ngay.',
  },
  {
    id: 'observe',
    title: '6. Quan sát phản ứng',
    hint: 'Natri cháy sáng vàng-cam rồi chuyển vàng-trắng chói, bình phát sáng, sinh khói trắng; tinh thể NaCl trắng bám thành bình.',
  },
  {
    id: 'finish',
    title: '7. Đợi nguội, lấy sản phẩm ra',
    hint: 'Đợi phản ứng xong và bình nguội hẳn mới được mở bình; bày tinh thể NaCl trắng lên đĩa thủy tinh (mặt kính đồng hồ).',
  },
  {
    id: 'cleanup',
    title: '8. Dọn dẹp, đậy kín các lọ',
    hint: 'Đậy kín lọ natri và bình clo ngay sau khi dùng.',
  },
];

/* ------------------------------------------------------------------ */
/* Khối lượng mẩu natri — ngưỡng rõ ràng (Tran 15:59 +07)             */
/* ------------------------------------------------------------------ */

/** Mẩu chuẩn: 0,5 g (cỡ hạt đậu, ~5 mm). */
export const NA_CL_STANDARD_MASS_G = 0.5;
/** Trên 1 g → cảnh báo vàng + tiếng tít tít. */
export const NA_CL_AMBER_MASS_G = 1;
/** Từ 2 g trở lên → MỨC ĐỎ (bình nứt vỡ do sốc nhiệt). */
export const NA_CL_RED_MASS_G = 2;

/** Các lựa chọn khối lượng mẩu natri trong giao diện. */
export const NA_CL_MASS_OPTIONS_G = [0.2, 0.5, 1, 1.5, 2];

export type NaClMassLevel = 'ok' | 'amber' | 'red';

/** Mức nguy hiểm theo khối lượng mẩu natri đã chọn. */
export function massDangerLevel(massG: number): NaClMassLevel {
  if (massG >= NA_CL_RED_MASS_G) return 'red';
  if (massG > NA_CL_AMBER_MASS_G) return 'amber';
  return 'ok';
}

/* ------------------------------------------------------------------ */
/* Phản ứng 2Na + Cl₂ → 2NaCl                                         */
/* ------------------------------------------------------------------ */

export const NA_CL_REACTION = {
  equation: '2Na + Cl₂ → 2NaCl',
  nameVi: 'Natri cháy trong khí chlorine tạo muối ăn',
  observations: [
    'Mẩu natri cháy với ngọn lửa vàng-cam rực rỡ trong khí clo',
    'Ngọn lửa chuyển sang vàng-trắng rất sáng, cả bình phát sáng chói',
    'Khói trắng dày bốc lên trong bình',
    'Tinh thể muối ăn (NaCl) trắng bám thành bình',
  ],
  /** Thời gian mô phỏng một lần phản ứng (giây). */
  durationSec: 6,
  /** Thời gian chờ bình nguội hẳn sau khi phản ứng xong (giây). */
  coolDownSec: 4,
  /** Ngưỡng tiến trình mà bình bắt đầu nứt khi dùng natri ≥ 2 g. */
  crackProgress: 0.4,
  tempStartC: 25,
  tempEndC: 100,
} as const;

/** Pha cháy theo tiến trình phản ứng (0..1) — để viewport vẽ hiệu ứng. */
export type NaClReactionPhase =
  | 'idle'
  | 'flame-orange'
  | 'glow-white'
  | 'smoke-crystals'
  | 'done';

export function naClReactionPhase(progress: number, running: boolean): NaClReactionPhase {
  if (!running && progress <= 0) return 'idle';
  if (progress >= 1) return 'done';
  if (progress < 0.2) return 'flame-orange';
  if (progress < 0.65) return 'glow-white';
  return 'smoke-crystals';
}

export const NA_CL_SAFETY_NOTE_VI =
  'Phản ứng này CHỈ giáo viên được làm demo trong phòng thí nghiệm có thông gió tốt ' +
  'với đầy đủ bảo hộ — ' +
  'học sinh tuyệt đối không tự làm ở nhà (natri gặp nước sẽ cháy nổ, khí clo rất độc). ' +
  'Trong OpenLab 3D thì làm thoải mái và an toàn.';

/* ------------------------------------------------------------------ */
/* 12 trường hợp làm sai và nguy hiểm                                  */
/* ------------------------------------------------------------------ */

export type NaClDangerId =
  | 'na-in-water'
  | 'na-grab-bare-cursor'
  | 'open-while-burning'
  | 'na-too-much-red'
  | 'wrong-container'
  | 'flammables-near'
  | 'na-too-much-amber'
  | 'na-not-heated'
  | 'na-exposed-air'
  | 'wet-tool-cl2'
  | 'incompatible-near'
  | 'smoke-inhale';

export interface NaClDangerSpec {
  id: NaClDangerId;
  level: 'red' | 'amber';
  /** Tiêu đề ngắn (hiện trên banner). */
  title: string;
  /** Giải thích vì sao nguy hiểm (tiếng Việt). */
  message: string;
  /** Cách sửa đúng. */
  fix: string;
}

export const NA_CL_DANGERS: Record<NaClDangerId, NaClDangerSpec> = {
  'na-in-water': {
    id: 'na-in-water',
    level: 'red',
    title: '⛔ NGUY HIỂM: Natri gặp nước sẽ NỔ!',
    message:
      'Natri + nước → NaOH + H₂↑, tỏa nhiệt rất mạnh, khí H₂ bắt cháy gây nổ và bắn dung dịch kiềm nóng. Tuyệt đối không cho natri vào nước.',
    fix: 'Natri chỉ được cho vào bình khí clo khô. Bấm "Làm lại" để bắt đầu lại thí nghiệm với mẩu natri mới. Muốn xem natri phản ứng với nước một cách an toàn, mở thí nghiệm Natri + Nước.',
  },
  'na-grab-bare-cursor': {
    id: 'na-grab-bare-cursor',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không được cầm trực tiếp natri!',
    message:
      'Natri phản ứng mạnh với nước — kể cả mồ hôi và độ ẩm trên da — sinh khí H₂ và NaOH, tỏa nhiệt mạnh gây bỏng và cháy. Trên màn hình không có bàn tay: "cầm trực tiếp" ở đây là dùng con trỏ chuột kéo natri mà không qua kẹp gắp.',
    fix: 'Luôn dùng kẹp gắp kim loại dài để gắp natri, sau khi đã bật kính bảo hộ + găng tay.',
  },
  'open-while-burning': {
    id: 'open-while-burning',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không mở bình khi đang phản ứng!',
    message:
      'Phản ứng đang chạy: khí clo nóng và tinh thể NaCl nóng sẽ thoát ra ngoài gây bỏng và ngộ độc.',
    fix: 'Đợi phản ứng kết thúc và bình nguội hẳn (đèn báo "Đã nguội") rồi mới được mở bình.',
  },
  'na-too-much-red': {
    id: 'na-too-much-red',
    level: 'red',
    title: '⛔ NGUY HIỂM: Quá nhiều natri — bình nứt vỡ!',
    message:
      'Mẩu natri từ 2 g trở lên phản ứng quá mạnh, tỏa nhiệt lớn, bình nón bị sốc nhiệt và nứt vỡ, vật nóng bắn ra ngoài.',
    fix: 'Làm lại với mẩu chuẩn 0,5 g (cỡ hạt đậu, ~5 mm). Tối đa 1 g vẫn an toàn.',
  },
  'wrong-container': {
    id: 'wrong-container',
    level: 'red',
    title: '⛔ NGUY HIỂM: Bình chứa không đúng chuẩn!',
    message:
      'Bình nhựa sẽ bị khí clo ăn mòn và chảy; bình kín không có khe thoát khí sẽ tăng áp suất và nổ khi phản ứng tỏa nhiệt mạnh.',
    fix: 'Chỉ dùng bình nón Erlenmeyer thủy tinh chịu nhiệt (hoặc bình cầu thủy tinh) có nút đậy.',
  },
  'flammables-near': {
    id: 'flammables-near',
    level: 'red',
    title: '⛔ NGUY HIỂM: Natri cháy gần vật dễ cháy!',
    message:
      'Mẩu natri đang cháy đặt gần dung môi / giấy / vật dễ cháy sẽ gây cháy lan ra cả bàn thí nghiệm.',
    fix: 'Dọn vật dễ cháy và dung môi ra xa khu vực làm việc trước khi đốt natri.',
  },
  'na-too-much-amber': {
    id: 'na-too-much-amber',
    level: 'amber',
    title: '⚠️ Cảnh báo: Mẩu natri hơi nhiều',
    message:
      'Mẩu natri trên 1 g (chưa tới 2 g) làm phản ứng mạnh hơn mức cần thiết và bình nóng hơn nhiều. Mẩu chuẩn là 0,5 g.',
    fix: 'Nên dùng mẩu chuẩn 0,5 g. Từ 2 g trở lên là mức đỏ — bình sẽ nứt vỡ.',
  },
  'na-not-heated': {
    id: 'na-not-heated',
    level: 'amber',
    title: '⚠️ Chưa đốt nóng natri',
    message:
      'Natri nguội không phản ứng (hoặc phản ứng rất chậm) với khí clo — học sinh dễ tưởng là an toàn rồi chạm vào, sau đó natri có thể bắt cháy bất ngờ.',
    fix: 'Đặt mẩu natri vào muỗng đốt, hơ trên đèn cồn đang cháy cho nóng chảy và cháy sáng cam rồi mới đưa nhanh vào bình clo.',
  },
  'na-exposed-air': {
    id: 'na-exposed-air',
    level: 'amber',
    title: '⚠️ Natri để ngoài không khí quá lâu',
    message:
      'Natri không ngâm dầu sẽ bị oxi hóa, đóng vảy trắng và có thể tự bốc cháy. Lọ natri phải luôn đậy kín và ngâm trong dầu.',
    fix: 'Đậy kín nắp lọ natri ngay sau khi lấy mẩu ra.',
  },
  'wet-tool-cl2': {
    id: 'wet-tool-cl2',
    level: 'amber',
    title: '⚠️ Dụng cụ ướt lọt vào bình clo',
    message:
      'Nước gặp khí clo tạo HCl + HClO (acid ăn mòn), đồng thời làm ẩm bình khiến phản ứng không sạch.',
    fix: 'Chỉ đưa dụng cụ khô, sạch vào bình clo. Lau khô muỗng đốt trước khi dùng.',
  },
  'incompatible-near': {
    id: 'incompatible-near',
    level: 'amber',
    title: '⚠️ Clo gần hóa chất không tương thích',
    message:
      'Khí clo gặp amoniac hoặc acid mạnh có thể sinh khí độc khác (VD: chloramine). Không đặt lọ acid / amoniac cạnh bình clo đang mở.',
    fix: 'Dời lọ acid và amoniac ra xa bình clo.',
  },
  'smoke-inhale': {
    id: 'smoke-inhale',
    level: 'amber',
    title: '⚠️ Hít phải khói trắng',
    message:
      'Khói trắng trong bình là NaCl và clo dư — hít phải gây kích ứng đường hô hấp và ngộ độc nhẹ.',
    fix: 'Đeo kính bảo hộ + găng tay trước khi quan sát; không ghé sát mặt vào miệng bình, mở cửa thông gió.',
  },
};

/** Thứ tự ưu tiên khi nhiều cảnh báo cùng lúc (đỏ trước, vàng sau). */
export const NA_CL_DANGER_PRIORITY: NaClDangerId[] = [
  'na-in-water',
  'na-grab-bare-cursor',
  'open-while-burning',
  'na-too-much-red',
  'wrong-container',
  'flammables-near',
  'na-too-much-amber',
  'na-not-heated',
  'na-exposed-air',
  'wet-tool-cl2',
  'incompatible-near',
  'smoke-inhale',
];

/* ------------------------------------------------------------------ */
/* Trạng thái thí nghiệm + máy trạng thái (reduce)                      */
/* ------------------------------------------------------------------ */

export type NaClContainer = 'erlenmeyer-glass' | 'plastic' | 'sealed-no-vent';

export interface NaClState {
  stepIndex: number;
  ppeOn: boolean;
  sodiumCapOpen: boolean;
  /** Số giây tích lũy nắp lọ natri đang mở (để cảnh báo để ngoài không khí lâu). */
  sodiumCapOpenSec: number;
  sodiumMassG: number | null;
  sodiumTaken: boolean;
  sodiumHeated: boolean;
  flaskOpen: boolean;
  flaskContainer: NaClContainer;
  inserted: boolean;
  reactionRunning: boolean;
  reactionProgress: number;
  reactionDone: boolean;
  /** Số giây tích lũy từ lúc phản ứng xong (để tính đã nguội chưa). */
  coolSec: number;
  cooled: boolean;
  crystalsOnDish: boolean;
  cleanedUp: boolean;
  flaskCracked: boolean;
  exploded: boolean;
  wetTool: boolean;
  incompatibleNear: boolean;
  flammablesNear: boolean;
  grabbedBare: boolean;
  droppedInWater: boolean;
  /** Đã thử mở bình khi phản ứng đang chạy (mức đỏ, tắt khi phản ứng xong). */
  openAttemptedWhileBurning: boolean;
  /** Đã thử đưa natri chưa đốt nóng vào bình (mức vàng, tắt khi đun nóng xong). */
  naNotHeatedAttempt: boolean;
}

export function initialNaClState(): NaClState {
  return {
    stepIndex: 0,
    ppeOn: false,
    sodiumCapOpen: false,
    sodiumCapOpenSec: 0,
    sodiumMassG: null,
    sodiumTaken: false,
    sodiumHeated: false,
    flaskOpen: false,
    flaskContainer: 'erlenmeyer-glass',
    inserted: false,
    reactionRunning: false,
    reactionProgress: 0,
    reactionDone: false,
    coolSec: 0,
    cooled: false,
    crystalsOnDish: false,
    cleanedUp: false,
    flaskCracked: false,
    exploded: false,
    wetTool: false,
    incompatibleNear: false,
    flammablesNear: false,
    grabbedBare: false,
    droppedInWater: false,
    openAttemptedWhileBurning: false,
    naNotHeatedAttempt: false,
  };
}

/** Tính bước hiện tại từ các cờ trạng thái (nguồn đúng duy nhất). */
export function computeNaClStepIndex(s: NaClState): number {
  if (s.cleanedUp) return 8;
  if (!s.ppeOn) return 0;
  if (!s.sodiumTaken) return 1;
  if (!s.sodiumHeated) return 2;
  if (!s.inserted && !s.flaskOpen) return 3;
  if (!s.inserted) return 4;
  if (!s.reactionDone) return 5;
  if (!s.crystalsOnDish) return 6;
  return 7;
}

/**
 * Các cảnh báo đang KÍCH HOẠT từ trạng thái hiện tại (tự tắt khi sửa đúng).
 * Trả về theo thứ tự ưu tiên (đỏ trước, vàng sau).
 */
export function resolveNaClDangers(s: NaClState): NaClDangerSpec[] {
  const active = new Set<NaClDangerId>();
  if (s.droppedInWater || s.exploded) active.add('na-in-water');
  if (s.grabbedBare) active.add('na-grab-bare-cursor');
  if (s.openAttemptedWhileBurning) active.add('open-while-burning');
  if (s.naNotHeatedAttempt) active.add('na-not-heated');
  if (s.flaskContainer !== 'erlenmeyer-glass') active.add('wrong-container');
  if (s.flammablesNear) active.add('flammables-near');
  if (s.sodiumMassG !== null && massDangerLevel(s.sodiumMassG) === 'red') {
    active.add('na-too-much-red');
  } else if (s.sodiumMassG !== null && massDangerLevel(s.sodiumMassG) === 'amber') {
    active.add('na-too-much-amber');
  }
  if (s.sodiumCapOpen && s.sodiumCapOpenSec > 20) active.add('na-exposed-air');
  if (s.wetTool) active.add('wet-tool-cl2');
  if (s.incompatibleNear) active.add('incompatible-near');
  // Khói trắng: phản ứng đang chạy (khói NaCl + clo dư thoát ra phòng).
  if (s.reactionRunning) active.add('smoke-inhale');
  return NA_CL_DANGER_PRIORITY.filter((id) => active.has(id)).map(
    (id) => NA_CL_DANGERS[id],
  );
}

/** Mức đỏ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeRedDanger(s: NaClState): NaClDangerSpec | null {
  return resolveNaClDangers(s).find((d) => d.level === 'red') ?? null;
}

/** Mức cảnh báo vàng đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeAmberWarning(s: NaClState): NaClDangerSpec | null {
  return resolveNaClDangers(s).find((d) => d.level === 'amber') ?? null;
}

/* ------------------------------------------------------------------ */
/* Chuyển đổi giữa NaClState (engine) và instanceState (lưu/tải dự án) */
/* ------------------------------------------------------------------ */

export interface NaClInstanceFields {
  naClStepIndex?: number;
  naClPpeOn?: boolean;
  naClSodiumCapOpen?: boolean;
  naClSodiumCapOpenAtSec?: number;
  naClSodiumMassG?: number | null;
  naClSodiumTaken?: boolean;
  naClSodiumHeated?: boolean;
  naClFlaskOpen?: boolean;
  naClFlaskContainer?: NaClContainer;
  naClInserted?: boolean;
  naClReactionRunning?: boolean;
  naClReactionProgress?: number;
  naClReactionDone?: boolean;
  naClFlaskCooled?: boolean;
  naClCrystalsOnDish?: boolean;
  naClFlaskCracked?: boolean;
  naClExploded?: boolean;
  naClCleanedUp?: boolean;
  naClCoolStartSec?: number;
  naClGrabbedBare?: boolean;
  naClDroppedInWater?: boolean;
  naClWetTool?: boolean;
  naClIncompatibleNear?: boolean;
  naClFlammablesNear?: boolean;
  naClOpenAttemptedWhileBurning?: boolean;
  naClNaNotHeatedAttempt?: boolean;
}

/**
 * Dựng NaClState từ instanceState của bình clo (+ số giây nắp lọ natri
 * đã mở, do viewport tính từ mốc giờ).
 *
 * NGUỒN THẬT CỦA CỜ NẮP (đợt sửa 2026-12-04, việc 1): như
 * naH2OStateFromInstance — cờ nắp sống trên CHÍNH LỌ NATRI. Nếu caller
 * truyền `sodiumCapOpen` (đọc từ lọ) thì dùng nó; chỉ khi không có lọ
 * trên bàn mới rơi về cờ trên bình. Tránh lệch cờ: nắp mở qua đường
 * NaH2O / bấm trực tiếp thì bình clo vẫn tưởng nắp đóng nên
 * "take-sodium" bị chặn dù nắp đã mở.
 */
export function naClStateFromInstance(
  st: NaClInstanceFields,
  sodiumCapOpenSec: number,
  sodiumCapOpen?: boolean,
): NaClState {
  return {
    stepIndex: st.naClStepIndex ?? computeNaClStepIndexFromFlags(st),
    ppeOn: Boolean(st.naClPpeOn),
    sodiumCapOpen: sodiumCapOpen ?? Boolean(st.naClSodiumCapOpen),
    sodiumCapOpenSec,
    sodiumMassG: st.naClSodiumMassG ?? null,
    sodiumTaken: Boolean(st.naClSodiumTaken),
    sodiumHeated: Boolean(st.naClSodiumHeated),
    flaskOpen: Boolean(st.naClFlaskOpen),
    flaskContainer: st.naClFlaskContainer ?? 'erlenmeyer-glass',
    inserted: Boolean(st.naClInserted),
    reactionRunning: Boolean(st.naClReactionRunning),
    reactionProgress: st.naClReactionProgress ?? 0,
    reactionDone: Boolean(st.naClReactionDone),
    coolSec: 0,
    cooled: Boolean(st.naClFlaskCooled),
    crystalsOnDish: Boolean(st.naClCrystalsOnDish),
    cleanedUp: Boolean(st.naClCleanedUp),
    flaskCracked: Boolean(st.naClFlaskCracked),
    exploded: Boolean(st.naClExploded),
    wetTool: Boolean(st.naClWetTool),
    incompatibleNear: Boolean(st.naClIncompatibleNear),
    flammablesNear: Boolean(st.naClFlammablesNear),
    grabbedBare: Boolean(st.naClGrabbedBare),
    droppedInWater: Boolean(st.naClDroppedInWater),
    openAttemptedWhileBurning: Boolean(st.naClOpenAttemptedWhileBurning),
    naNotHeatedAttempt: Boolean(st.naClNaNotHeatedAttempt),
  };
}

function computeNaClStepIndexFromFlags(
  st: NaClInstanceFields,
): number {
  const probe: NaClState = {
    ...initialNaClState(),
    ppeOn: Boolean(st.naClPpeOn),
    sodiumTaken: Boolean(st.naClSodiumTaken),
    sodiumHeated: Boolean(st.naClSodiumHeated),
    flaskOpen: Boolean(st.naClFlaskOpen),
    inserted: Boolean(st.naClInserted),
    reactionDone: Boolean(st.naClReactionDone),
    crystalsOnDish: Boolean(st.naClCrystalsOnDish),
    cleanedUp: Boolean(st.naClCleanedUp),
  };
  return computeNaClStepIndex(probe);
}

/** Chuyển NaClState thành patch instanceState để ghi lại vào bình clo. */
export function naClInstancePatchFromState(s: NaClState): NaClInstanceFields {
  return {
    naClStepIndex: s.stepIndex,
    naClPpeOn: s.ppeOn,
    naClSodiumCapOpen: s.sodiumCapOpen,
    naClSodiumMassG: s.sodiumMassG,
    naClSodiumTaken: s.sodiumTaken,
    naClSodiumHeated: s.sodiumHeated,
    naClFlaskOpen: s.flaskOpen,
    naClFlaskContainer: s.flaskContainer,
    naClInserted: s.inserted,
    naClReactionRunning: s.reactionRunning,
    naClReactionProgress: s.reactionProgress,
    naClReactionDone: s.reactionDone,
    naClFlaskCooled: s.cooled,
    naClCrystalsOnDish: s.crystalsOnDish,
    naClFlaskCracked: s.flaskCracked,
    naClExploded: s.exploded,
    naClCleanedUp: s.cleanedUp,
    naClGrabbedBare: s.grabbedBare,
    naClDroppedInWater: s.droppedInWater,
    naClWetTool: s.wetTool,
    naClIncompatibleNear: s.incompatibleNear,
    naClFlammablesNear: s.flammablesNear,
    naClOpenAttemptedWhileBurning: s.openAttemptedWhileBurning,
    naClNaNotHeatedAttempt: s.naNotHeatedAttempt,
  };
}

/* ------------------------------------------------------------------ */
/* Hành động (actions) — mọi tương tác của học sinh đi qua đây         */
/* ------------------------------------------------------------------ */

export type NaClAction =
  | { type: 'toggle-ppe' }
  | { type: 'open-sodium-cap' }
  | { type: 'close-sodium-cap' }
  | { type: 'choose-mass'; massG: number }
  | { type: 'take-sodium'; toolsReady: boolean }
  | { type: 'grab-sodium-bare-cursor' }
  | { type: 'heat-sodium'; lampLit: boolean }
  | { type: 'open-flask' }
  | { type: 'close-flask' }
  | { type: 'choose-container'; container: NaClContainer }
  | { type: 'insert-sodium' }
  | { type: 'drop-sodium-in-water' }
  | { type: 'wet-tool-in-flask' }
  | { type: 'incompatible-near' }
  | { type: 'flammables-near' }
  | { type: 'show-crystals-on-dish' }
  | { type: 'cleanup' }
  | { type: 'tick'; dtSec: number }
  /** Học sinh đã sửa lại đúng sau một tình huống sai demo (dụng cụ ướt,
   * hóa chất không tương thích, vật dễ cháy gần) — tắt cảnh báo đó. */
  | { type: 'acknowledge-fix' }
  | { type: 'reset' };

export interface NaClActionResult {
  state: NaClState;
  /** Hành động có thực hiện được không. */
  ok: boolean;
  /** Gợi ý / thông báo cho học sinh khi ok=false hoặc cần lưu ý. */
  hint?: string;
  /** Cảnh báo mức đỏ vừa kích hoạt bởi hành động này (nếu có). */
  danger?: NaClDangerSpec | null;
  /** Cảnh báo mức vàng vừa kích hoạt bởi hành động này (nếu có). */
  warning?: NaClDangerSpec | null;
  /** Hành động này làm xong một bước (để phát âm thanh chuyển bước). */
  stepAdvanced?: boolean;
}

function withStep(s: NaClState): NaClState {
  return { ...s, stepIndex: computeNaClStepIndex(s) };
}

function result(
  state: NaClState,
  prevStep: number,
  extra: Partial<Omit<NaClActionResult, 'state'>> = {},
): NaClActionResult {
  const next = withStep(state);
  return {
    state: next,
    ok: extra.ok ?? true,
    hint: extra.hint,
    // Ưu tiên cảnh báo do chính hành động này kích hoạt; nếu không có thì
    // lấy cảnh báo đang kích hoạt từ trạng thái (đã lưu thành cờ).
    danger: extra.danger ?? activeRedDanger(next) ?? undefined,
    warning: extra.warning ?? activeAmberWarning(next) ?? undefined,
    stepAdvanced: next.stepIndex > prevStep,
  };
}

/**
 * Máy trạng thái thí nghiệm: nhận trạng thái + hành động, trả về trạng
 * thái mới + kết quả (có làm được không, gợi ý, cảnh báo nào kích hoạt).
 * Mọi kiểm tra "đúng thứ tự / đủ điều kiện" nằm ở đây để test được.
 */
export function naClReduce(state: NaClState, action: NaClAction): NaClActionResult {
  const prevStep = state.stepIndex;
  const s = { ...state };

  switch (action.type) {
    case 'reset':
      return result(initialNaClState(), prevStep, {
        hint: 'Đã làm lại thí nghiệm Natri + Clo từ đầu.',
      });

    case 'toggle-ppe': {
      s.ppeOn = !s.ppeOn;
      return result(s, prevStep, {
        hint: s.ppeOn
          ? 'Đã bật kính bảo hộ + găng tay nitrile.'
          : 'Đã tắt đồ bảo hộ — phải bật lại trước khi thao tác hóa chất.',
      });
    }

    case 'open-sodium-cap': {
      if (!s.ppeOn) {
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

    case 'choose-mass': {
      if (!s.sodiumCapOpen) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mở nắp lọ natri trước rồi mới cắt mẩu natri.',
        });
      }
      s.sodiumMassG = action.massG;
      const level = massDangerLevel(action.massG);
      return result(s, prevStep, {
        hint:
          level === 'red'
            ? `Mẩu natri ${action.massG} g là QUÁ NHIỀU — mức đỏ, bình sẽ nứt vỡ. Chọn lại mẩu 0,5 g.`
            : level === 'amber'
              ? `Mẩu natri ${action.massG} g hơi nhiều — cảnh báo vàng. Mẩu chuẩn là 0,5 g.`
              : `Đã chọn mẩu natri ${action.massG} g.`,
      });
    }

    case 'take-sodium': {
      if (!s.ppeOn) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi lấy natri.',
        });
      }
      if (!s.sodiumCapOpen) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mở nắp lọ natri trước rồi mới cắt và gắp mẩu natri.',
        });
      }
      if (s.sodiumMassG === null) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Chọn khối lượng mẩu natri trước (chuẩn 0,5 g).',
        });
      }
      if (massDangerLevel(s.sodiumMassG) === 'red') {
        return result(s, prevStep, {
          ok: false,
          hint: `Mẩu natri ${s.sodiumMassG} g là mức đỏ — chọn lại mẩu 0,5 g rồi mới gắp.`,
        });
      }
      if (!action.toolsReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Cần dao cắt natri + kẹp gắp kim loại dài trên bàn để lấy natri. (Muỗng đốt chỉ cần ở bước sau, khi đặt mẩu vào muỗng để đun.)',
        });
      }
      s.sodiumTaken = true;
      // Lấy đúng bằng kẹp gắp thì tắt cảnh báo "cầm trực tiếp" trước đó.
      s.grabbedBare = false;
      return result(s, prevStep, {
        hint: `Đã cắt mẩu natri ${s.sodiumMassG} g bằng dao và gắp ra bằng kẹp kim loại dài, lau sạch dầu.`,
      });
    }

    case 'grab-sodium-bare-cursor': {
      // Trường hợp sai #1 (mức đỏ): cầm trực tiếp bằng con trỏ chuột.
      s.grabbedBare = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Không được cầm trực tiếp natri — phải dùng kẹp gắp kim loại dài.',
      });
    }

    case 'heat-sodium': {
      if (!s.sodiumTaken) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Lấy mẩu natri ra khỏi lọ trước rồi mới đun nóng.',
        });
      }
      if (!action.lampLit) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt đèn cồn lên bàn và bấm vào đèn để châm lửa trước (đèn cồn đang tắt).',
        });
      }
      s.sodiumHeated = true;
      // Đun nóng xong thì tắt cảnh báo "chưa đốt nóng" trước đó.
      s.naNotHeatedAttempt = false;
      return result(s, prevStep, {
        hint: 'Mẩu natri trong muỗng đốt đã nóng chảy và cháy sáng cam trên đèn cồn.',
      });
    }

    case 'open-flask': {
      if (s.reactionRunning) {
        // Trường hợp sai #7 (mức đỏ): mở bình khi đang phản ứng.
        // Lưu cờ để banner đỏ ở lại tới khi phản ứng xong.
        s.openAttemptedWhileBurning = true;
        return result(s, prevStep, {
          ok: false,
          hint: 'Phản ứng đang chạy — không được mở bình! Đợi phản ứng kết thúc và bình nguội hẳn.',
          danger: NA_CL_DANGERS['open-while-burning'],
        });
      }
      if (s.reactionDone && !s.cooled) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình còn nóng — đợi nguội hẳn rồi mới mở bình.',
        });
      }
      if (s.flaskContainer !== 'erlenmeyer-glass') {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình chứa không đúng chuẩn — đổi sang bình nón Erlenmeyer thủy tinh rồi mới mở.',
          danger: NA_CL_DANGERS['wrong-container'],
        });
      }
      s.flaskOpen = true;
      // Tran quyết 13:00 +07: không còn tủ hút — mở bình khí thì hiện
      // cảnh báo khí 3 giây (không chặn thao tác).
      showGasWarning('Khí clo (Cl₂) rất độc — tránh hít phải, mở cửa thông gió.');
      return result(s, prevStep, {
        hint: 'Đã mở nút bình nón chứa khí clo. Khí clo độc thoát ra — tránh hít phải, mở cửa thông gió.',
      });
    }

    case 'close-flask': {
      s.flaskOpen = false;
      return result(s, prevStep, { hint: 'Đã đậy kín bình clo.' });
    }

    case 'choose-container': {
      s.flaskContainer = action.container;
      if (action.container !== 'erlenmeyer-glass') {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình chứa không đúng chuẩn — chỉ dùng bình nón Erlenmeyer thủy tinh chịu nhiệt.',
          danger: NA_CL_DANGERS['wrong-container'],
        });
      }
      return result(s, prevStep, {
        hint: 'Đã chọn bình nón Erlenmeyer thủy tinh chịu nhiệt chứa khí clo.',
      });
    }

    case 'insert-sodium': {
      if (!s.sodiumTaken) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Lấy mẩu natri ra khỏi lọ trước.',
        });
      }
      if (!s.sodiumHeated) {
        // Trường hợp sai #4 (mức vàng): chưa đốt nóng đã đưa vào.
        // Lưu cờ để bảng vàng ở lại tới khi đun nóng xong.
        s.naNotHeatedAttempt = true;
        return result(s, prevStep, {
          ok: false,
          hint: 'Cần đốt nóng natri cho cháy trước khi đưa vào bình clo.',
          warning: NA_CL_DANGERS['na-not-heated'],
        });
      }
      if (!s.flaskOpen) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mở bình clo trước (bước 4) rồi mới đưa natri vào.',
        });
      }
      if (s.flaskContainer !== 'erlenmeyer-glass') {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình chứa không đúng chuẩn — đổi sang bình nón Erlenmeyer thủy tinh.',
          danger: NA_CL_DANGERS['wrong-container'],
        });
      }
      s.inserted = true;
      // Đậy ngay bằng nút cao su có thìa sắt xuyên qua (video 2 YouTube).
      s.flaskOpen = false;
      s.reactionRunning = true;
      s.reactionProgress = 0;
      return result(s, prevStep, {
        hint: 'Đã đưa NHANH muỗng đốt vào bình clo và đậy ngay bằng nút cao su có thìa sắt — natri đang cháy trong khí clo!',
      });
    }

    case 'drop-sodium-in-water': {
      // Trường hợp sai #2 (mức đỏ): natri vào nước → nổ.
      s.droppedInWater = true;
      s.exploded = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Natri gặp nước đã phát nổ! Làm lại thí nghiệm với mẩu natri mới.',
        danger: NA_CL_DANGERS['na-in-water'],
      });
    }

    case 'wet-tool-in-flask': {
      s.wetTool = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Dụng cụ ướt lọt vào bình clo sẽ tạo acid ăn mòn HCl + HClO. Lau khô dụng cụ trước.',
        warning: NA_CL_DANGERS['wet-tool-cl2'],
      });
    }

    case 'incompatible-near': {
      s.incompatibleNear = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Không đặt lọ acid / amoniac cạnh bình clo đang mở — có thể sinh khí độc khác.',
        warning: NA_CL_DANGERS['incompatible-near'],
      });
    }

    case 'flammables-near': {
      s.flammablesNear = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Dọn vật dễ cháy và dung môi ra xa khu vực làm việc ngay.',
        danger: NA_CL_DANGERS['flammables-near'],
      });
    }

    case 'show-crystals-on-dish': {
      if (!s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Phản ứng chưa xong — đợi natri cháy hết trong bình clo.',
        });
      }
      if (!s.cooled) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình còn nóng — đợi nguội hẳn rồi mới mở bình lấy sản phẩm.',
        });
      }
      if (!s.flaskOpen) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mở bình clo (đã nguội) trước rồi mới lấy tinh thể NaCl ra.',
        });
      }
      s.crystalsOnDish = true;
      return result(s, prevStep, {
        hint: 'Đã bày tinh thể muối ăn (NaCl) trắng lên đĩa thủy tinh — phản ứng 2Na + Cl₂ → 2NaCl hoàn thành!',
      });
    }

    case 'cleanup': {
      if (!s.crystalsOnDish) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Lấy sản phẩm ra và bày lên đĩa thủy tinh trước (bước 7) rồi mới dọn dẹp.',
        });
      }
      s.cleanedUp = true;
      s.sodiumCapOpen = false;
      s.sodiumCapOpenSec = 0;
      s.flaskOpen = false;
      return result(s, prevStep, {
        hint: 'Đã đậy kín lọ natri và bình clo. Thí nghiệm hoàn thành!',
      });
    }

    case 'tick': {
      const dt = Math.max(0, action.dtSec);
      if (s.sodiumCapOpen) s.sodiumCapOpenSec += dt;
      if (s.reactionRunning) {
        s.reactionProgress = Math.min(1, s.reactionProgress + dt / NA_CL_REACTION.durationSec);
        // Natri ≥ 2 g: bình nứt khi phản ứng tới 40% tiến trình.
        if (
          s.sodiumMassG !== null &&
          massDangerLevel(s.sodiumMassG) === 'red' &&
          s.reactionProgress >= NA_CL_REACTION.crackProgress &&
          !s.flaskCracked
        ) {
          s.flaskCracked = true;
          s.reactionRunning = false;
        }
        if (s.reactionProgress >= 1) {
          s.reactionRunning = false;
          s.reactionDone = true;
          s.coolSec = 0;
          // Phản ứng xong thì tắt cảnh báo "mở bình khi đang phản ứng".
          s.openAttemptedWhileBurning = false;
        }
      } else if (s.reactionDone && !s.cooled) {
        s.coolSec += dt;
        if (s.coolSec >= NA_CL_REACTION.coolDownSec) s.cooled = true;
      }
      return result(s, prevStep);
    }

    case 'acknowledge-fix': {
      // Học sinh đã sửa lại đúng sau các tình huống sai demo.
      s.wetTool = false;
      s.incompatibleNear = false;
      s.flammablesNear = false;
      return result(s, prevStep, {
        hint: 'Đã sửa lại đúng — cảnh báo đã tắt.',
      });
    }

    default:
      return result(s, prevStep);
  }
}
