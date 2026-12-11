/**
 * feClEngine.ts — Máy trạng thái thí nghiệm Dây sắt cháy trong khí Clo
 * (2Fe + 3Cl₂ → 2FeCl₃) của OpenLab 3D.
 *
 * Module thuần logic (không import three.js): quy trình 9 bước bắt buộc
 * đúng thứ tự + 9 trường hợp làm sai/nguy hiểm (6 mức ĐỎ, 3 mức CẢNH
 * BÁO + tiếng "tít tít"). Tính định lượng (số mol, chất hết/dư) nằm
 * riêng trong feClStoich.ts — engine này chỉ gọi hàm tính, không tự
 * tính mol trong code hiển thị/trạng thái.
 *
 * NGUỒN (đã đối chiếu video + SGK — xem FE-CL-SPEC.md):
 *  - Video YouTube (Quyến Vũ Văn, 2015): dây sắt cuộn lò xo, hơ nóng đỏ
 *    trên đèn cồn, cho nhanh vào bình nón Erlenmeyer chứa Cl₂ vàng lục
 *    nhạt; phản ứng mãnh liệt, khói cam-nâu đỏ bốc mạnh, sắt nóng chảy
 *    bắn hạt sáng; để nguội rồi bình tia phun nước hòa tan FeCl₃ →
 *    dung dịch đỏ nâu đặc trưng.
 *  - SGK KHTN 9, Bài 18: Tính chất chung của kim loại, Hình 18.4 (định tính, KHÔNG quy định
 *    số gam): "Cho dây sắt quấn hình lò xo (đã được nung nóng đỏ) vào
 *    lọ đựng khí clo" — đầu dây gắn mẩu than nhỏ (than cháy trước tạo
 *    nhiệt cho sắt cháy); đáy bình có lớp cát hoặc nước mỏng để hạt nóng
 *    rơi xuống không làm nứt bình; dù clo dư hay thiếu, sản phẩm vẫn là
 *    FeCl₃; clo dư phải được hấp thụ, không xả ra phòng.
 *  - Lượng dùng hợp lý cho app (đã tính, không bịa): dây sắt Ø ~1 mm,
 *    dài ~15 cm, cuộn lò xo dài ~3 cm → ~1 g; mẩu than ~0,2 g; bình nón
 *    250 mL chứa đầy khí clo (clo là chất giới hạn — cháy hết tối đa
 *    ~0,38 g Fe, tính bằng 24,79 L/mol); lớp cát lót đáy ~0,5 cm;
 *    bình tia phun ~5–10 mL nước.
 *
 * TÁI DỤNG code thí nghiệm Na + Cl₂: bình khí clo, đèn cồn, kẹp gắp kim
 * loại dài, tủ hút mặc định trong phòng, hệ cảnh báo 2 mức — KHÔNG viết
 * lại những gì đã có. Chỉ khác: dây sắt cuộn lò xo (thay muỗng đốt),
 * FeCl₃ đỏ nâu (thay NaCl trắng), thêm bước phun nước hòa tan.
 *
 * LƯU Ý VỀ "TAY": trên màn hình app KHÔNG có bàn tay nào — học sinh
 * thao tác bằng con trỏ chuột. Trường hợp "cầm dây sắt nóng bằng tay
 * trần" được chuyển thành "cầm trực tiếp dây sắt bằng con trỏ chuột
 * (không dùng kẹp gắp)". Găng tay + kính bảo hộ là nút bật/tắt đồ bảo
 * hộ trong giao diện.
 */

import {
  FE_WATER_SPRAY_ML,
  FE_WASH_BOTTLE_CAPACITY_ML,
  FE_WIRE_MASS_G,
  solveFeClStoich,
  type FeClStoichResult,
} from './luong-chat';

import { showGasWarning } from '../canh-bao-khi';

/* ------------------------------------------------------------------ */
/* Quy trình 9 bước                                                    */
/* ------------------------------------------------------------------ */

export type FeClStepId =
  | 'ppe'
  | 'prepare-wire'
  | 'heat'
  | 'open-flask'
  | 'insert'
  | 'observe'
  | 'cool'
  | 'dissolve'
  | 'cleanup';

export interface FeClStepDef {
  id: FeClStepId;
  /** Tiêu đề bước (tiếng Việt). */
  title: string;
  /** Gợi ý thao tác đúng. */
  hint: string;
}

export const FE_CL_STEPS: FeClStepDef[] = [
  {
    id: 'ppe',
    title: '1. Bật đồ bảo hộ',
    hint: 'Bật kính bảo hộ + găng tay nitrile trong bảng điều khiển trước khi chạm vào hóa chất.',
  },
  {
    id: 'prepare-wire',
    title: '2. Chuẩn bị dây sắt',
    hint: 'Lấy dây sắt đã cuộn thành hình lò xo (~1 g), gắn một mẩu than nhỏ ở đầu dây (than làm mồi lửa), kiểm tra đáy bình clo đã có lớp cát lót. Dùng kẹp gắp kim loại dài giữ đầu trên của dây.',
  },
  {
    id: 'heat',
    title: '3. Đốt nóng đỏ dây sắt',
    hint: 'Hơ đầu dây (cả mẩu than và dây sắt) trên ngọn lửa đèn cồn cho nóng đỏ. Chưa đốt nóng đỏ thì không được đưa vào bình clo.',
  },
  {
    id: 'open-flask',
    title: '4. Mở bình clo (chú ý khí độc)',
    hint: 'Mở nút bình nón chứa khí clo. Khí clo độc sẽ thoát ra — cảnh báo khí hiện 3 giây, tránh hít phải, mở cửa thông gió.',
  },
  {
    id: 'insert',
    title: '5. Đưa NHANH vào bình clo',
    hint: 'Đưa nhanh dây sắt đang nóng đỏ vào bình, đậy nút lại ngay.',
  },
  {
    id: 'observe',
    title: '6. Quan sát phản ứng',
    hint: 'Phản ứng mãnh liệt: khói cam-nâu đỏ bốc mạnh, dây sắt nóng chảy bắn hạt sáng; FeCl₃ bám thành bình. Phương trình: 2Fe + 3Cl₂ → 2FeCl₃.',
  },
  {
    id: 'cool',
    title: '7. Để nguội',
    hint: 'Đợi phản ứng lắng xuống và bình nguội hẳn mới được mở bình hay phun nước.',
  },
  {
    id: 'dissolve',
    title: '8. Hòa tan sản phẩm',
    hint: 'Dùng bình tia phun nước vào bình (khoảng 10 mL) — tinh thể FeCl₃ tan ra thành dung dịch màu đỏ nâu đặc trưng.',
  },
  {
    id: 'cleanup',
    title: '9. Dọn dẹp',
    hint: 'Đậy kín bình clo ngay sau khi dùng (clo dư phải được hấp thụ, không xả ra phòng); cất dây sắt và bình tia về đúng chỗ.',
  },
];

/* ------------------------------------------------------------------ */
/* Phản ứng 2Fe + 3Cl₂ → 2FeCl₃                                       */
/* ------------------------------------------------------------------ */

export const FE_CL_REACTION = {
  equation: '2Fe + 3Cl₂ → 2FeCl₃',
  nameVi: 'Dây sắt cháy trong khí chlorine tạo sắt(III) chloride',
  observations: [
    'Dây sắt cháy sáng trong khí clo, khói màu cam-nâu đỏ bốc mạnh',
    'Dây sắt nóng chảy, bắn thành các hạt sáng / tia sáng',
    'Tinh thể FeCl₃ màu cam-nâu đỏ bám thành bình',
    'Màu vàng lục của khí clo nhạt dần (clo là chất giới hạn)',
    'Phun nước vào: FeCl₃ tan ra thành dung dịch màu đỏ nâu đặc trưng',
  ],
  /** Thời gian mô phỏng một lần phản ứng (giây). */
  durationSec: 8,
  /** Thời gian chờ bình nguội hẳn sau khi phản ứng xong (giây). */
  coolDownSec: 4,
  tempStartC: 25,
  /** Nhiệt độ cuối phản ứng (ước tính PTN — bình rất nóng sau phản ứng
   *  tỏa nhiệt mạnh; KHÔNG dùng cho tính toán, xem STOICHIOMETRY-SPEC
   *  mục 9 điểm (h)). */
  tempEndC: 150,
} as const;

/** Pha cháy theo tiến trình phản ứng (0..1) — để viewport vẽ hiệu ứng. */
export type FeClReactionPhase =
  | 'idle'
  | 'sparks'
  | 'smoke-red'
  | 'crystals'
  | 'done';

export function feClReactionPhase(progress: number, running: boolean): FeClReactionPhase {
  if (!running && progress <= 0) return 'idle';
  if (progress >= 1) return 'done';
  if (progress < 0.25) return 'sparks';
  if (progress < 0.7) return 'smoke-red';
  return 'crystals';
}

/** Kết quả định lượng của lần phản ứng với dây sắt chuẩn ~1 g. */
export function feClStoichForStandardWire(): FeClStoichResult {
  return solveFeClStoich(FE_WIRE_MASS_G);
}

export const FE_CL_SAFETY_NOTE_VI =
  'Phản ứng này CHỈ giáo viên được làm demo trong phòng thí nghiệm có thông gió tốt với đầy đủ bảo hộ — ' +
  'học sinh tuyệt đối không tự làm ở nhà (khí clo rất độc, dây sắt nóng đỏ ' +
  'có thể gây bỏng và cháy). Trong OpenLab 3D thì làm thoải mái và an toàn.';

/* ------------------------------------------------------------------ */
/* 9 trường hợp làm sai và nguy hiểm                                   */
/* ------------------------------------------------------------------ */

export type FeClDangerId =
  | 'grab-wire-bare-cursor'
  | 'flask-left-open'
  | 'open-while-burning'
  | 'spray-while-hot'
  | 'flammables-near'
  | 'wire-not-heated'
  | 'smoke-inhale'
  | 'wet-tool-cl2';

export interface FeClDangerSpec {
  id: FeClDangerId;
  level: 'red' | 'amber';
  /** Tiêu đề ngắn (hiện trên banner). */
  title: string;
  /** Giải thích vì sao nguy hiểm (tiếng Việt). */
  message: string;
  /** Cách sửa đúng. */
  fix: string;
}

export const FE_CL_DANGERS: Record<FeClDangerId, FeClDangerSpec> = {
  'grab-wire-bare-cursor': {
    id: 'grab-wire-bare-cursor',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không được cầm trực tiếp dây sắt nóng!',
    message:
      'Dây sắt đang nóng đỏ có nhiệt độ rất cao, cầm trực tiếp gây bỏng nặng. Trên màn hình không có bàn tay: "cầm trực tiếp" ở đây là dùng con trỏ chuột kéo dây sắt mà không qua kẹp gắp.',
    fix: 'Luôn dùng kẹp gắp kim loại dài để giữ dây sắt, sau khi đã bật kính bảo hộ + găng tay.',
  },
  'flask-left-open': {
    id: 'flask-left-open',
    level: 'red',
    title: '⛔ NGUY HIỂM: Khói độc thoát ra khỏi bình!',
    message:
      'Bình đang phản ứng mà để mở miệng: khói cam-nâu đỏ (FeCl₃ + clo dư) thoát ra ngoài gây ngộ độc và kích ứng đường hô hấp — đúng như trong video, khói thoát ra miệng bình lúc phản ứng mạnh nhất.',
    fix: 'Đậy nút bình lại ngay và đợi phản ứng kết thúc.',
  },
  'open-while-burning': {
    id: 'open-while-burning',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không mở bình khi đang phản ứng!',
    message:
      'Phản ứng đang chạy: khí clo nóng và hạt FeCl₃ nóng sẽ thoát ra ngoài gây bỏng và ngộ độc. Bình còn nóng cũng không được mở.',
    fix: 'Đợi phản ứng kết thúc và bình nguội hẳn (đèn báo "Đã nguội") rồi mới được mở bình.',
  },
  'spray-while-hot': {
    id: 'spray-while-hot',
    level: 'red',
    title: '⛔ NGUY HIỂM: Sốc nhiệt — bình có thể nứt vỡ!',
    message:
      'Phun nước lạnh vào bình đang nóng gây sốc nhiệt, thủy tinh có thể nứt vỡ và bắn mảnh nóng. Phải đợi bình nguội hẳn rồi mới phun nước hòa tan FeCl₃.',
    fix: 'Đợi bình nguội hẳn (đèn báo "Đã nguội") rồi mới dùng bình tia phun nước.',
  },
  'flammables-near': {
    id: 'flammables-near',
    level: 'red',
    title: '⛔ NGUY HIỂM: Dây sắt nóng gần vật dễ cháy!',
    message:
      'Dây sắt đang nóng đỏ đặt gần dung môi / giấy / vật dễ cháy sẽ gây cháy lan ra cả bàn thí nghiệm.',
    fix: 'Dọn vật dễ cháy và dung môi ra xa khu vực làm việc trước khi đốt dây sắt.',
  },
  'wire-not-heated': {
    id: 'wire-not-heated',
    level: 'amber',
    title: '⚠️ Chưa đốt nóng đỏ dây sắt',
    message:
      'Sắt nguội không phản ứng (hoặc phản ứng rất chậm) với khí clo — học sinh dễ tưởng là an toàn rồi chạm vào, sau đó dây có thể bắt cháy bất ngờ khi gặp nguồn nhiệt.',
    fix: 'Hơ đầu dây (cả mẩu than và dây sắt) trên đèn cồn đang cháy cho nóng đỏ rồi mới đưa nhanh vào bình clo.',
  },
  'smoke-inhale': {
    id: 'smoke-inhale',
    level: 'amber',
    title: '⚠️ Hít phải khói cam-nâu đỏ',
    message:
      'Khói trong bình là FeCl₃ và clo dư — hít phải gây kích ứng đường hô hấp và ngộ độc nhẹ.',
    fix: 'Đeo kính bảo hộ + găng tay trước khi quan sát; không ghé sát mặt vào miệng bình, mở cửa thông gió.',
  },
  'wet-tool-cl2': {
    id: 'wet-tool-cl2',
    level: 'amber',
    title: '⚠️ Dụng cụ ướt lọt vào bình clo',
    message:
      'Nước gặp khí clo tạo HCl + HClO (acid ăn mòn), đồng thời làm ẩm bình khiến phản ứng không sạch. (Bước phun nước có chủ đích sau khi bình nguội thì không tính vào trường hợp này.)',
    fix: 'Chỉ đưa dụng cụ khô, sạch vào bình clo. Lau khô kẹp gắp trước khi dùng.',
  },
};

/** Thứ tự ưu tiên khi nhiều cảnh báo cùng lúc (đỏ trước, vàng sau). */
export const FE_CL_DANGER_PRIORITY: FeClDangerId[] = [
  'grab-wire-bare-cursor',
  'flask-left-open',
  'open-while-burning',
  'spray-while-hot',
  'flammables-near',
  'wire-not-heated',
  'smoke-inhale',
  'wet-tool-cl2',
];

/* ------------------------------------------------------------------ */
/* Trạng thái thí nghiệm + máy trạng thái (reduce)                      */
/* ------------------------------------------------------------------ */

export interface FeClState {
  stepIndex: number;
  ppeOn: boolean;
  /** Dây sắt đã chuẩn bị: gắn mẩu than + lớp cát lót đáy + kẹp giữ. */
  wireReady: boolean;
  /** Mẩu than nhỏ đã gắn ở đầu dây sắt. */
  charcoalAttached: boolean;
  /** Đáy bình clo đã có lớp cát lót (~0,5 cm). */
  sandLayer: boolean;
  /** Kẹp gắp kim loại dài đang giữ đầu trên của dây sắt. */
  tongsHoldingWire: boolean;
  wireHeated: boolean;
  flaskOpen: boolean;
  inserted: boolean;
  reactionRunning: boolean;
  reactionProgress: number;
  reactionDone: boolean;
  /** Số giây tích lũy từ lúc phản ứng xong (để tính đã nguội chưa). */
  coolSec: number;
  cooled: boolean;
  /** Đã phun nước hòa tan FeCl₃ thành dung dịch đỏ nâu. */
  dissolved: boolean;
  /** Lượng nước còn lại trong bình tia (mL) — bình đầy 250 mL. */
  waterRemainingMl: number;
  cleanedUp: boolean;
  grabbedBare: boolean;
  /** Đã thử mở bình khi phản ứng đang chạy (mức đỏ, tắt khi phản ứng xong). */
  openAttemptedWhileBurning: boolean;
  /** Bình bị để mở miệng trong lúc phản ứng (mức đỏ, tắt khi đậy nút). */
  leftOpenDuringReaction: boolean;
  /** Đã thử phun nước khi bình còn nóng (mức đỏ, tắt khi bình nguội). */
  sprayAttemptedWhileHot: boolean;
  /** Đã thử đưa dây sắt chưa đốt nóng vào bình (mức vàng, tắt khi đun nóng xong). */
  wireNotHeatedAttempt: boolean;
  wetTool: boolean;
  flammablesNear: boolean;
}

export function initialFeClState(): FeClState {
  return {
    stepIndex: 0,
    ppeOn: false,
    wireReady: false,
    charcoalAttached: false,
    sandLayer: false,
    tongsHoldingWire: false,
    wireHeated: false,
    flaskOpen: false,
    inserted: false,
    reactionRunning: false,
    reactionProgress: 0,
    reactionDone: false,
    coolSec: 0,
    cooled: false,
    dissolved: false,
    waterRemainingMl: FE_WASH_BOTTLE_CAPACITY_ML,
    cleanedUp: false,
    grabbedBare: false,
    openAttemptedWhileBurning: false,
    leftOpenDuringReaction: false,
    sprayAttemptedWhileHot: false,
    wireNotHeatedAttempt: false,
    wetTool: false,
    flammablesNear: false,
  };
}

/** Tính bước hiện tại từ các cờ trạng thái (nguồn đúng duy nhất). */
export function computeFeClStepIndex(s: FeClState): number {
  if (s.cleanedUp) return 9;
  if (!s.ppeOn) return 0;
  if (!s.wireReady) return 1;
  if (!s.wireHeated) return 2;
  if (!s.inserted && !s.flaskOpen) return 3;
  if (!s.inserted) return 4;
  if (!s.reactionDone) return 5;
  if (!s.cooled) return 6;
  if (!s.dissolved) return 7;
  return 8;
}

/**
 * Các cảnh báo đang KÍCH HOẠT từ trạng thái hiện tại (tự tắt khi sửa đúng).
 * Trả về theo thứ tự ưu tiên (đỏ trước, vàng sau).
 */
export function resolveFeClDangers(s: FeClState): FeClDangerSpec[] {
  const active = new Set<FeClDangerId>();
  if (s.grabbedBare) active.add('grab-wire-bare-cursor');
  if (s.leftOpenDuringReaction) active.add('flask-left-open');
  if (s.openAttemptedWhileBurning) active.add('open-while-burning');
  if (s.sprayAttemptedWhileHot) active.add('spray-while-hot');
  if (s.flammablesNear) active.add('flammables-near');
  if (s.wireNotHeatedAttempt) active.add('wire-not-heated');
  if (s.wetTool) active.add('wet-tool-cl2');
  // Khói cam-nâu đỏ: phản ứng đang chạy (khói FeCl₃ + clo dư thoát ra phòng).
  if (s.reactionRunning) active.add('smoke-inhale');
  return FE_CL_DANGER_PRIORITY.filter((id) => active.has(id)).map(
    (id) => FE_CL_DANGERS[id],
  );
}

/** Mức đỏ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeRedDanger(s: FeClState): FeClDangerSpec | null {
  return resolveFeClDangers(s).find((d) => d.level === 'red') ?? null;
}

/** Mức cảnh báo vàng đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeAmberWarning(s: FeClState): FeClDangerSpec | null {
  return resolveFeClDangers(s).find((d) => d.level === 'amber') ?? null;
}

/* ------------------------------------------------------------------ */
/* Chuyển đổi giữa FeClState (engine) và instanceState (lưu/tải dự án) */
/* ------------------------------------------------------------------ */

export interface FeClInstanceFields {
  feClStepIndex?: number;
  feClPpeOn?: boolean;
  feClWireReady?: boolean;
  feClCharcoalAttached?: boolean;
  feClSandLayer?: boolean;
  feClTongsHoldingWire?: boolean;
  feClWireHeated?: boolean;
  feClFlaskOpen?: boolean;
  feClInserted?: boolean;
  feClReactionRunning?: boolean;
  feClReactionProgress?: number;
  feClReactionDone?: boolean;
  feClFlaskCooled?: boolean;
  feClDissolved?: boolean;
  feClWaterRemainingMl?: number;
  feClCleanedUp?: boolean;
  feClCoolStartSec?: number;
  feClGrabbedBare?: boolean;
  feClOpenAttemptedWhileBurning?: boolean;
  feClLeftOpenDuringReaction?: boolean;
  feClSprayAttemptedWhileHot?: boolean;
  feClWireNotHeatedAttempt?: boolean;
  feClWetTool?: boolean;
  feClFlammablesNear?: boolean;
  /** Dây sắt trên bàn đã được đưa vào bình (ẩn cuộn dây trên bàn). */
  feClWireInFlask?: boolean;
}

/**
 * Dựng FeClState từ instanceState của bình clo.
 */
export function feClStateFromInstance(st: FeClInstanceFields): FeClState {
  return {
    stepIndex: st.feClStepIndex ?? computeFeClStepIndexFromFlags(st),
    ppeOn: Boolean(st.feClPpeOn),
    wireReady: Boolean(st.feClWireReady),
    charcoalAttached: Boolean(st.feClCharcoalAttached),
    sandLayer: Boolean(st.feClSandLayer),
    tongsHoldingWire: Boolean(st.feClTongsHoldingWire),
    wireHeated: Boolean(st.feClWireHeated),
    flaskOpen: Boolean(st.feClFlaskOpen),
    inserted: Boolean(st.feClInserted),
    reactionRunning: Boolean(st.feClReactionRunning),
    reactionProgress: st.feClReactionProgress ?? 0,
    reactionDone: Boolean(st.feClReactionDone),
    coolSec: 0,
    cooled: Boolean(st.feClFlaskCooled),
    dissolved: Boolean(st.feClDissolved),
    waterRemainingMl: st.feClWaterRemainingMl ?? FE_WASH_BOTTLE_CAPACITY_ML,
    cleanedUp: Boolean(st.feClCleanedUp),
    grabbedBare: Boolean(st.feClGrabbedBare),
    openAttemptedWhileBurning: Boolean(st.feClOpenAttemptedWhileBurning),
    leftOpenDuringReaction: Boolean(st.feClLeftOpenDuringReaction),
    sprayAttemptedWhileHot: Boolean(st.feClSprayAttemptedWhileHot),
    wireNotHeatedAttempt: Boolean(st.feClWireNotHeatedAttempt),
    wetTool: Boolean(st.feClWetTool),
    flammablesNear: Boolean(st.feClFlammablesNear),
  };
}

function computeFeClStepIndexFromFlags(st: FeClInstanceFields): number {
  const probe: FeClState = {
    ...initialFeClState(),
    ppeOn: Boolean(st.feClPpeOn),
    wireReady: Boolean(st.feClWireReady),
    wireHeated: Boolean(st.feClWireHeated),
    flaskOpen: Boolean(st.feClFlaskOpen),
    inserted: Boolean(st.feClInserted),
    reactionDone: Boolean(st.feClReactionDone),
    cooled: Boolean(st.feClFlaskCooled),
    dissolved: Boolean(st.feClDissolved),
    cleanedUp: Boolean(st.feClCleanedUp),
  };
  return computeFeClStepIndex(probe);
}

/** Chuyển FeClState thành patch instanceState để ghi lại vào bình clo. */
export function feClInstancePatchFromState(s: FeClState): FeClInstanceFields {
  return {
    feClStepIndex: s.stepIndex,
    feClPpeOn: s.ppeOn,
    feClWireReady: s.wireReady,
    feClCharcoalAttached: s.charcoalAttached,
    feClSandLayer: s.sandLayer,
    feClTongsHoldingWire: s.tongsHoldingWire,
    feClWireHeated: s.wireHeated,
    feClFlaskOpen: s.flaskOpen,
    feClInserted: s.inserted,
    feClReactionRunning: s.reactionRunning,
    feClReactionProgress: s.reactionProgress,
    feClReactionDone: s.reactionDone,
    feClFlaskCooled: s.cooled,
    feClDissolved: s.dissolved,
    feClWaterRemainingMl: s.waterRemainingMl,
    feClCleanedUp: s.cleanedUp,
    feClGrabbedBare: s.grabbedBare,
    feClOpenAttemptedWhileBurning: s.openAttemptedWhileBurning,
    feClLeftOpenDuringReaction: s.leftOpenDuringReaction,
    feClSprayAttemptedWhileHot: s.sprayAttemptedWhileHot,
    feClWireNotHeatedAttempt: s.wireNotHeatedAttempt,
    feClWetTool: s.wetTool,
    feClFlammablesNear: s.flammablesNear,
  };
}

/* ------------------------------------------------------------------ */
/* Hành động (actions) — mọi tương tác của học sinh đi qua đây         */
/* ------------------------------------------------------------------ */

export type FeClAction =
  | { type: 'toggle-ppe' }
  | { type: 'prepare-wire'; toolsReady: boolean }
  | { type: 'grab-wire-bare-cursor' }
  | { type: 'heat-wire'; lampLit: boolean }
  | { type: 'open-flask' }
  | { type: 'close-flask' }
  | { type: 'insert-wire' }
  | { type: 'leave-flask-open' }
  | { type: 'spray-water'; washBottleReady: boolean }
  | { type: 'wet-tool-in-flask' }
  | { type: 'flammables-near' }
  | { type: 'cleanup' }
  | { type: 'tick'; dtSec: number }
  /** Học sinh đã sửa lại đúng sau một tình huống sai demo (dụng cụ ướt,
   *  vật dễ cháy gần) — tắt cảnh báo đó. */
  | { type: 'acknowledge-fix' }
  | { type: 'reset' };

export interface FeClActionResult {
  state: FeClState;
  /** Hành động có thực hiện được không. */
  ok: boolean;
  /** Gợi ý / thông báo cho học sinh khi ok=false hoặc cần lưu ý. */
  hint?: string;
  /** Cảnh báo mức đỏ vừa kích hoạt bởi hành động này (nếu có). */
  danger?: FeClDangerSpec | null;
  /** Cảnh báo mức vàng vừa kích hoạt bởi hành động này (nếu có). */
  warning?: FeClDangerSpec | null;
  /** Hành động này làm xong một bước (để phát âm thanh chuyển bước). */
  stepAdvanced?: boolean;
}

function withStep(s: FeClState): FeClState {
  return { ...s, stepIndex: computeFeClStepIndex(s) };
}

function result(
  state: FeClState,
  prevStep: number,
  extra: Partial<Omit<FeClActionResult, 'state'>> = {},
): FeClActionResult {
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
export function feClReduce(state: FeClState, action: FeClAction): FeClActionResult {
  const prevStep = state.stepIndex;
  const s = { ...state };

  switch (action.type) {
    case 'reset':
      return result(initialFeClState(), prevStep, {
        hint: 'Đã làm lại thí nghiệm Dây sắt + Clo từ đầu.',
      });

    case 'toggle-ppe': {
      s.ppeOn = !s.ppeOn;
      return result(s, prevStep, {
        hint: s.ppeOn
          ? 'Đã bật kính bảo hộ + găng tay nitrile.'
          : 'Đã tắt đồ bảo hộ — phải bật lại trước khi thao tác hóa chất.',
      });
    }

    case 'prepare-wire': {
      if (!s.ppeOn) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bật kính bảo hộ + găng tay trước khi chuẩn bị dây sắt.',
        });
      }
      if (!action.toolsReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Cần kẹp gắp kim loại dài trên bàn để giữ dây sắt.',
        });
      }
      s.wireReady = true;
      s.charcoalAttached = true;
      s.sandLayer = true;
      s.tongsHoldingWire = true;
      // Chuẩn bị đúng bằng kẹp gắp thì tắt cảnh báo "cầm trực tiếp" trước đó.
      s.grabbedBare = false;
      return result(s, prevStep, {
        hint: 'Đã gắn mẩu than nhỏ (~0,2 g) ở đầu dây sắt, đáy bình clo đã có lớp cát lót, kẹp gắp đang giữ đầu trên của dây.',
      });
    }

    case 'grab-wire-bare-cursor': {
      // Trường hợp sai #2 (mức đỏ): cầm trực tiếp dây sắt bằng con trỏ chuột.
      s.grabbedBare = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Không được cầm trực tiếp dây sắt — phải dùng kẹp gắp kim loại dài.',
      });
    }

    case 'heat-wire': {
      if (!s.wireReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Chuẩn bị dây sắt trước (gắn mẩu than, kẹp giữ) rồi mới đốt nóng.',
        });
      }
      if (!action.lampLit) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt đèn cồn lên bàn và bấm vào đèn để châm lửa trước (đèn cồn đang tắt).',
        });
      }
      s.wireHeated = true;
      // Đun nóng xong thì tắt cảnh báo "chưa đốt nóng" trước đó.
      s.wireNotHeatedAttempt = false;
      return result(s, prevStep, {
        hint: 'Đầu dây sắt (cả mẩu than và dây sắt) đã nóng đỏ trên đèn cồn.',
      });
    }

    case 'open-flask': {
      if (s.reactionRunning) {
        // Trường hợp sai #4 (mức đỏ): mở bình khi đang phản ứng.
        // Lưu cờ để banner đỏ ở lại tới khi phản ứng xong.
        s.openAttemptedWhileBurning = true;
        return result(s, prevStep, {
          ok: false,
          hint: 'Phản ứng đang chạy — không được mở bình! Đợi phản ứng kết thúc và bình nguội hẳn.',
          danger: FE_CL_DANGERS['open-while-burning'],
        });
      }
      if (s.reactionDone && !s.cooled) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình còn nóng — đợi nguội hẳn rồi mới mở bình.',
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
      // Đậy nút lại thì tắt cảnh báo "bình mở miệng trong lúc phản ứng".
      s.leftOpenDuringReaction = false;
      return result(s, prevStep, { hint: 'Đã đậy kín bình clo.' });
    }

    case 'insert-wire': {
      if (!s.wireReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Chuẩn bị dây sắt trước (gắn mẩu than, kẹp giữ).',
        });
      }
      if (!s.wireHeated) {
        // Trường hợp sai #6 (mức vàng): chưa đốt nóng đã đưa vào.
        // Lưu cờ để bảng vàng ở lại tới khi đun nóng xong.
        s.wireNotHeatedAttempt = true;
        return result(s, prevStep, {
          ok: false,
          hint: 'Cần đốt nóng đỏ dây sắt trên đèn cồn trước khi đưa vào bình clo.',
          warning: FE_CL_DANGERS['wire-not-heated'],
        });
      }
      if (!s.flaskOpen) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Mở bình clo trước (bước 4) rồi mới đưa dây sắt vào.',
        });
      }
      s.inserted = true;
      // Đậy nút lại ngay sau khi đưa dây vào (như trong video).
      s.flaskOpen = false;
      s.reactionRunning = true;
      s.reactionProgress = 0;
      return result(s, prevStep, {
        hint: 'Đã đưa NHANH dây sắt nóng đỏ vào bình clo và đậy nút lại ngay — dây sắt đang cháy trong khí clo!',
      });
    }

    case 'leave-flask-open': {
      // Trường hợp sai #3 (mức đỏ, demo): bình đang phản ứng mà để mở miệng.
      if (!s.reactionRunning) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình chỉ có thể bị để mở miệng khi phản ứng đang chạy — hãy làm phản ứng trước rồi thử lại.',
        });
      }
      s.flaskOpen = true;
      s.leftOpenDuringReaction = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Bình đang phản ứng mà để mở miệng — khói cam-nâu đỏ thoát ra ngoài! Đậy nút lại ngay.',
        danger: FE_CL_DANGERS['flask-left-open'],
      });
    }

    case 'spray-water': {
      if (!s.reactionDone) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Phản ứng chưa xong — đợi dây sắt cháy hết trong bình clo.',
        });
      }
      if (!s.cooled) {
        // Trường hợp sai #5 (mức đỏ): phun nước khi bình còn nóng.
        // Lưu cờ để banner đỏ ở lại tới khi bình nguội.
        s.sprayAttemptedWhileHot = true;
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình còn nóng — phun nước lạnh vào sẽ gây sốc nhiệt, bình có thể nứt vỡ! Đợi nguội hẳn.',
          danger: FE_CL_DANGERS['spray-while-hot'],
        });
      }
      if (!action.washBottleReady) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Đặt bình tia (wash bottle) lên bàn trước để phun nước hòa tan FeCl₃.',
        });
      }
      if (s.waterRemainingMl < FE_WATER_SPRAY_ML) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Bình tia đã hết nước — châm thêm nước cất vào bình tia rồi phun lại.',
        });
      }
      s.waterRemainingMl -= FE_WATER_SPRAY_ML;
      s.dissolved = true;
      return result(s, prevStep, {
        hint: `Đã phun ${FE_WATER_SPRAY_ML} mL nước vào bình — tinh thể FeCl₃ tan ra thành dung dịch màu đỏ nâu đặc trưng.`,
      });
    }

    case 'wet-tool-in-flask': {
      s.wetTool = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Dụng cụ ướt lọt vào bình clo sẽ tạo acid ăn mòn HCl + HClO. Lau khô dụng cụ trước.',
        warning: FE_CL_DANGERS['wet-tool-cl2'],
      });
    }

    case 'flammables-near': {
      s.flammablesNear = true;
      return result(s, prevStep, {
        ok: false,
        hint: 'Dọn vật dễ cháy và dung môi ra xa khu vực làm việc ngay.',
        danger: FE_CL_DANGERS['flammables-near'],
      });
    }

    case 'cleanup': {
      if (!s.dissolved) {
        return result(s, prevStep, {
          ok: false,
          hint: 'Phun nước hòa tan FeCl₃ thành dung dịch đỏ nâu trước (bước 8) rồi mới dọn dẹp.',
        });
      }
      s.cleanedUp = true;
      s.flaskOpen = false;
      return result(s, prevStep, {
        hint: 'Đã đậy kín bình clo (clo dư được hấp thụ, không xả ra phòng). Thí nghiệm hoàn thành!',
      });
    }

    case 'tick': {
      const dt = Math.max(0, action.dtSec);
      if (s.reactionRunning) {
        s.reactionProgress = Math.min(1, s.reactionProgress + dt / FE_CL_REACTION.durationSec);
        if (s.reactionProgress >= 1) {
          s.reactionRunning = false;
          s.reactionDone = true;
          s.coolSec = 0;
          // Phản ứng xong thì tắt cảnh báo "mở bình khi đang phản ứng".
          s.openAttemptedWhileBurning = false;
        }
      } else if (s.reactionDone && !s.cooled) {
        s.coolSec += dt;
        if (s.coolSec >= FE_CL_REACTION.coolDownSec) {
          s.cooled = true;
          // Bình nguội thì tắt cảnh báo "phun nước khi bình còn nóng".
          s.sprayAttemptedWhileHot = false;
        }
      }
      return result(s, prevStep);
    }

    case 'acknowledge-fix': {
      // Học sinh đã sửa lại đúng sau các tình huống sai demo.
      s.wetTool = false;
      s.flammablesNear = false;
      return result(s, prevStep, {
        hint: 'Đã sửa lại đúng — cảnh báo đã tắt.',
      });
    }

    default:
      return result(s, prevStep);
  }
}
