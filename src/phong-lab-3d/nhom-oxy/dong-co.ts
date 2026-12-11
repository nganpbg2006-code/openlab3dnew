/**
 * alO2Engine.ts — Máy trạng thái thí nghiệm Đốt bột nhôm trong không khí
 * (4Al + 3O₂ → 2Al₂O₃) của OpenLab 3D — MÔ HÌNH TỰ DO (Tran chốt 22:51 +07).
 *
 * Module thuần logic (không import three.js). KHÁC với Na + Cl₂ / Fe + Cl₂:
 * panel KHÔNG hiện danh sách các bước và engine KHÔNG khóa bước — KHÔNG
 * có biến "đang ở bước mấy". Kết quả của mỗi thao tác chỉ phụ thuộc vào
 * TRẠNG THÁI hiện tại (bột đã lấy chưa, lửa trong đĩa đã cháy chưa, tủ
 * hút bật chưa, kính bật chưa, đĩa nóng hay nguội, lượng bột đã dùng...).
 * Mọi trường hợp sai thứ tự thao tác được dự trù trong ma trận M1–M16
 * (AL-O2-SPEC.md mục 2b) — test kiem-thu/nhom-oxy.test.ts kiểm tra từng dòng.
 *
 * Hệ cảnh báo 2 mức + TẤT CẢ các mức chặn đỏ GIỮ NGUYÊN (chỉ bỏ khóa
 * bước, không bỏ chặn nguy hiểm). Định lượng dùng engine chung
 * solveStoichiometry ('al-o2', R17) — engine này chỉ gọi hàm tính.
 *
 * NGUỒN (đã đối chiếu video + SGK — xem AL-O2-SPEC.md):
 *  - Video YouTube (Hóa học ABC, s2acQqW0zZ0): bột nhôm xám trên tờ
 *    giấy trắng, kẹp gắp từng nhúm bột thả vào ngọn lửa vàng cam (gốc
 *    hơi xanh) đang cháy sẵn trong chén, tia lửa trắng bắn tung; 2 lần
 *    thử lượng nhỏ rồi lượng lớn. Video KHÔNG cho thấy lửa trong chén
 *    được đốt bằng gì — app bổ sung đèn cồn làm nguồn mồi lửa (Tran
 *    chốt 18:21 +07). KHÔNG có mẩu than, KHÔNG có bát thứ hai.
 *  - SGK Hóa 9 Bài 18 + Hóa 12 Bài 27 (chỉ ĐỊNH TÍNH, không quy định
 *    số gam): "Bột nhôm cháy trong không khí với ngọn lửa sáng chói,
 *    tỏa nhiều nhiệt: 4Al + 3O₂ → 2Al₂O₃". Khối nhôm đặc không cháy
 *    (màng Al₂O₃ bảo vệ) — chỉ bột nhôm mịn mới cháy được.
 *  - Lượng dùng hợp lý cho app (ước tính cho mô phỏng, không phải quy
 *    định SGK): lần 1 "lượng nhỏ" 0,5 g; lần 2 "lượng lớn hơn" 2 g.
 *
 * ĐỐT NHÔM TRONG O₂ TINH KHIẾT (Q6 — Tran chốt 06:14 +07): CÓ đốt
 * trong bình O₂ (dùng chung bình O₂ với bài P + O₂) nhưng KHÔNG để bất
 * kỳ nút chế độ nào — học sinh tự làm: xúc bột lên muỗng đốt, châm lửa
 * trên đèn cồn rồi đưa muỗng vào bình O₂, tự quan sát so sánh với đốt
 * trong không khí. Trong bình O₂ 250 mL, O₂ là chất hết (cháy tối đa
 * ~0,36 g Al).
 *
 * LƯU Ý VỀ "TAY": trên màn hình app KHÔNG có bàn tay nào — học sinh
 * thao tác bằng con trỏ chuột. Trường hợp "cầm bột bằng tay trần" được
 * chuyển thành "dùng con trỏ chuột cầm trực tiếp thay vì thìa inox".
 * Găng tay + kính bảo hộ là nút bật/tắt đồ bảo hộ trong giao diện.
 */

import {
  MOLAR_VOLUME_L_PER_MOL,
  solveStoichiometry,
  type StoichSolution,
} from '../hoa-chat/dinh-luong';

/* ------------------------------------------------------------------ */
/* Hằng số (SGK + AL-O2-SPEC.md mục 4)                                */
/* ------------------------------------------------------------------ */

export const AL_O2_EQUATION = '4Al + 3O₂ → 2Al₂O₃';

/** Khối lượng mol làm tròn theo SGK (g/mol). */
export const AL_MOLAR_MASS_G_PER_MOL = 27;
export const AL2O3_MOLAR_MASS_G_PER_MOL = 102;

/** Nhiệt tỏa ra của phản ứng 4Al + 3O₂ → 2Al₂O₃ (ΔH_f Al₂O₃ = −1675,7 kJ/mol). */
export const AL_O2_HEAT_KJ_PER_REACTION_MOL = 3351.4;

/** Nhiệt tỏa ra trên mỗi gam Al cháy hết (kJ/g) = 3351,4 / (4 × 27). */
export const AL_O2_HEAT_KJ_PER_G = AL_O2_HEAT_KJ_PER_REACTION_MOL / (4 * AL_MOLAR_MASS_G_PER_MOL);

/** Khối lượng Al₂O₃ tạo thành trên mỗi gam Al cháy hết (g/g) = 102 / (2 × 27). */
export const AL2O3_G_PER_AL_G = AL2O3_MOLAR_MASS_G_PER_MOL / (2 * AL_MOLAR_MASS_G_PER_MOL);

/** Lượng bột tối đa được chọn một lần — từ mức này trở lên thì CHẶN ĐỎ. */
export const AL_MAX_AMOUNT_G = 5;

/** Lượng bột mặc định trong ô nhập (lần thử "lượng nhỏ" trong video). */
export const AL_DEFAULT_AMOUNT_G = 0.5;

/** Nút chọn nhanh "Lượng lớn" (lần thử thứ hai trong video). */
export const AL_LARGE_AMOUNT_G = 2;

/** Một nhúm bột kẹp gắp gắp mỗi lần rắc (g) — đúng thao tác trong video. */
export const AL_PINCH_G = 0.1;

/** Tốc độ cháy bột nhôm trong đĩa (g/s) — 0,5 g cháy ~3,3 s. */
export const AL_BURN_RATE_G_PER_SEC = 0.15;

/** Thể tích không khí mở dùng cho mô hình định lượng trong đĩa: O₂
 *  thực tế dư vô hạn nên bột nhôm LUÔN là chất hết (AL-O2-SPEC.md §4).
 *  Dùng 100 L không khí (≈ 21.000 mL O₂) làm "vô hạn" cho solver — mọi
 *  lượng bột ≤ 5 g đều cháy hết toàn bộ. */
export const AL_OPEN_AIR_O2_ML = 21000;

/** Thể tích bình cầu chứa khí O₂ (mL) — dùng chung với bài P + O₂. */
export const O2_FLASK_VOLUME_ML = 250;

/** Số mol O₂ trong bình cầu 250 mL chứa đầy ở ~25 °C, 1 atm. */
export function o2MolesInFlask(): number {
  return O2_FLASK_VOLUME_ML / 1000 / MOLAR_VOLUME_L_PER_MOL;
}

/** Khối lượng Al vừa đủ với bình O₂ 250 mL (g) — O₂ là chất hết. */
export function alStoichiometricMassGInO2Flask(): number {
  return (4 / 3) * o2MolesInFlask() * AL_MOLAR_MASS_G_PER_MOL;
}

/** Thời gian chờ đĩa nguội hẳn sau khi cháy xong (giây) — như Fe + Cl₂. */
export const AL_COOL_DOWN_SEC = 4;

/** Lọ bột nhôm để mở nắp quá lâu thì báo vàng (giây). */
export const AL_JAR_OPEN_WARN_SEC = 30;

/* ------------------------------------------------------------------ */
/* Định lượng R17 (qua engine chung — không tự tính mol trong engine) */
/* ------------------------------------------------------------------ */

export interface AlO2StoichResult {
  solution: StoichSolution;
  /** Chất hết ('al' trong không khí mở; 'o2' trong bình O₂ khi Al dư). */
  limitingId: string | null;
  /** Khối lượng Al₂O₃ tạo thành (g). */
  al2o3MassG: number;
  /** Nhiệt tỏa ra (kJ). */
  heatKJ: number;
  /** Thể tích O₂ đã dùng (mL). */
  o2UsedMl: number;
  /** Khối lượng Al còn dư chưa cháy (g). */
  alRemainingG: number;
}

function toAlO2Result(solution: StoichSolution): AlO2StoichResult {
  const al2o3 = solution.products['al2o3'];
  const o2Reacted = solution.reactedMoles['o2'] ?? 0;
  return {
    solution,
    limitingId: solution.limitingId,
    al2o3MassG: al2o3?.grams ?? 0,
    heatKJ: solution.extentMoles * AL_O2_HEAT_KJ_PER_REACTION_MOL,
    o2UsedMl: o2Reacted * MOLAR_VOLUME_L_PER_MOL * 1000,
    alRemainingG: solution.excess['al']?.grams ?? 0,
  };
}

/** Định lượng khi đốt bột nhôm trong đĩa (không khí mở — O₂ dư vô hạn). */
export function solveAlO2Dish(alMassG: number): AlO2StoichResult {
  return toAlO2Result(
    solveStoichiometry('al-o2', [
      { speciesId: 'al', amount: alMassG, unit: 'g' },
      { speciesId: 'o2', amount: AL_OPEN_AIR_O2_ML, unit: 'mL' },
    ]),
  );
}

/** Định lượng khi đốt bột nhôm trong bình O₂ (O₂ giới hạn theo lượng còn lại). */
export function solveAlO2Flask(alMassG: number, o2RemainingMl: number): AlO2StoichResult {
  return toAlO2Result(
    solveStoichiometry('al-o2', [
      { speciesId: 'al', amount: alMassG, unit: 'g' },
      { speciesId: 'o2', amount: o2RemainingMl, unit: 'mL' },
    ]),
  );
}

/** Bảng 3 trường hợp trong AL-O2-SPEC.md §4 (tính cho 5 L không khí
 *  giới hạn — 1050 mL O₂ — để dạy khái niệm chất hết/chất dư). */
export function solveAlO2FiveLitersAir(alMassG: number): AlO2StoichResult {
  return toAlO2Result(
    solveStoichiometry('al-o2', [
      { speciesId: 'al', amount: alMassG, unit: 'g' },
      { speciesId: 'o2', amount: 1050, unit: 'mL' },
    ]),
  );
}

/** Tỉ lệ hiệu ứng (chiều cao ngọn lửa, số tia lửa) theo lượng bột —
 *  đúng AL-O2-SPEC.md §4: tỉ lệ theo số mol thực tế, kẹp 0,15–1,5. */
export function alEffectScale(burnedG: number): number {
  return Math.max(0.15, Math.min(1.5, burnedG / AL_DEFAULT_AMOUNT_G));
}

export const AL_O2_REACTION = {
  equation: AL_O2_EQUATION,
  nameVi: 'Bột nhôm cháy trong không khí tạo nhôm oxit',
  observations: [
    'Bột nhôm cháy với ngọn lửa vàng cam sáng chói, gốc hơi xanh',
    'Tia lửa trắng bắn tung lên như pháo hoa; càng nhiều bột thì lửa càng cao, càng sáng, càng nhiều tia lửa',
    'Sản phẩm còn lại trong đĩa là bột trắng Al₂O₃',
    'Khối nhôm đặc không cháy (màng Al₂O₃ bảo vệ) — chỉ bột nhôm mịn mới cháy được',
  ],
  /** Thời gian mô phỏng một lần cháy trong đĩa (giây) — tỉ lệ theo lượng bột. */
  durationSecFor: (burnedG: number): number => 2 + 2.5 * burnedG,
  tempStartC: 25,
  /** Nhiệt độ đĩa lúc đang cháy (ước tính PTN — chỉ để hiển thị, không dùng tính toán). */
  tempBurningC: 400,
} as const;

export const AL_O2_SAFETY_NOTE_VI =
  'Thí nghiệm này CHỈ giáo viên được làm demo với đầy đủ bảo hộ — học sinh tuyệt đối không tự làm ở nhà ' +
  '(bột nhôm mịn dễ cháy, ánh sáng khi cháy rất chói hại mắt). Chữa cháy bột nhôm thật: dùng cát khô / bột chữa cháy ' +
  'chuyên dụng (Class D), TUYỆT ĐỐI không dùng nước, CO₂ hay bọt. Trong OpenLab 3D thì làm thoải mái và an toàn.';

/* ------------------------------------------------------------------ */
/* 12 trường hợp làm sai và nguy hiểm (AL-O2-SPEC.md mục 3)           */
/* ------------------------------------------------------------------ */

export type AlO2DangerId =
  | 'dust-explosion'
  | 'water-on-fire'
  | 'touch-hot-dish'
  | 'too-much-powder'
  | 'flammables-near'
  | 'smoke-burning'
  | 'goggles-off-burning'
  | 'solid-block'
  | 'powder-no-fire'
  | 'jar-left-open'
  | 'bare-hand-scoop'
  | 'smoke-inhale';

export interface AlO2DangerSpec {
  id: AlO2DangerId;
  level: 'red' | 'amber';
  title: string;
  message: string;
  fix: string;
}

export const AL_O2_DANGERS: Record<AlO2DangerId, AlO2DangerSpec> = {
  'dust-explosion': {
    id: 'dust-explosion',
    level: 'red',
    title: '⛔ NGUY HIỂM: Nguy cơ nổ bụi!',
    message:
      'Bột nhôm mịn phân tán trong không khí tạo hỗn hợp nổ — thổi bột vào ngọn lửa hoặc làm bột bay tung có thể gây nổ bụi rất nguy hiểm.',
    fix: 'Dừng ngay, làm lại với lượng nhỏ và không thổi bột — chỉ rắc từng nhúm bột bằng kẹp gắp vào lửa.',
  },
  'water-on-fire': {
    id: 'water-on-fire',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không dùng nước dập lửa nhôm!',
    message:
      'Nhôm đang cháy gặp nước sinh khí H₂ dễ cháy nổ — đổ nước lên bột nhôm đang cháy làm lửa bùng mạnh hơn, có thể gây nổ.',
    fix: 'Dùng cát khô để dập lửa nhôm (cát đã có trong app từ đợt Fe + Cl₂). Tuyệt đối không dùng nước, CO₂ hay bọt.',
  },
  'touch-hot-dish': {
    id: 'touch-hot-dish',
    level: 'red',
    title: '⛔ NGUY HIỂM: Đĩa đang rất nóng!',
    message:
      'Đĩa kết tinh thủy tinh vừa cháy xong rất nóng, chạm vào gây bỏng nặng. Đĩa thủy tinh nóng trông vẫn trong suốt như lúc nguội nên rất dễ chủ quan.',
    fix: 'Đợi đĩa nguội hẳn (đèn báo "Đã nguội") rồi mới được chạm vào hay dọn dẹp.',
  },
  'too-much-powder': {
    id: 'too-much-powder',
    level: 'red',
    title: '⛔ NGUY HIỂM: Lượng bột quá lớn!',
    message:
      'Từ 5 g bột nhôm trở lên, lửa bùng mạnh, tia lửa bắn xa, đĩa thủy tinh có thể nứt vỡ do sốc nhiệt.',
    fix: 'Chọn lượng bột dưới 5 g — lượng nhỏ chuẩn 0,5 g, lượng lớn 2 g (đúng 2 lần thử trong video).',
  },
  'flammables-near': {
    id: 'flammables-near',
    level: 'red',
    title: '⛔ NGUY HIỂM: Vật dễ cháy gần ngọn lửa!',
    message:
      'Đốt bột nhôm gần dung môi / giấy / vật dễ cháy sẽ gây cháy lan ra cả bàn thí nghiệm.',
    fix: 'Dọn vật dễ cháy và dung môi ra xa khu vực làm việc trước khi đốt bột nhôm.',
  },
  'smoke-burning': {
    id: 'smoke-burning',
    level: 'amber',
    title: '⚠️ Khói/bụi Al₂O₃ thoát ra phòng',
    message:
      'Đốt bột kim loại không có tủ hút — khói/bụi Al₂O₃ thoát ra phòng, kích ứng đường hô hấp.',
    fix: 'Đeo kính bảo hộ + găng tay, mở cửa thông gió; cảnh báo tắt khi lửa tắt.',
  },
  'goggles-off-burning': {
    id: 'goggles-off-burning',
    level: 'amber',
    title: '⚠️ Ánh sáng rất chói — bật kính bảo hộ',
    message:
      'Ánh sáng khi nhôm cháy rất chói, hại mắt — phải đeo kính bảo hộ khi quan sát ngọn lửa.',
    fix: 'Bật kính bảo hộ trong bảng điều khiển (nút đồ bảo hộ) — màn hình hết lóa ngay khi bật.',
  },
  'solid-block': {
    id: 'solid-block',
    level: 'amber',
    title: '⚠️ Khối nhôm đặc không cháy',
    message:
      'Khối nhôm đặc có lớp màng Al₂O₃ mỏng, bền bảo vệ nên không cháy — chỉ có bột nhôm mịn (diện tích tiếp xúc lớn) mới cháy được khi đốt nóng (đúng SGK).',
    fix: 'Dùng BỘT nhôm mịn trong lọ bột nhôm, không dùng khối nhôm đặc.',
  },
  'powder-no-fire': {
    id: 'powder-no-fire',
    level: 'amber',
    title: '⚠️ Bột chưa cháy — đĩa chưa có lửa',
    message:
      'Bột nhôm ở nhiệt độ thường có màng Al₂O₃ bảo vệ nên nằm yên trong đĩa, không cháy. Cần có lửa trong đĩa thì bột mới cháy.',
    fix: 'Dùng đèn cồn đốt lửa trong đĩa kết tinh thủy tinh trước, rồi mới rắc bột vào lửa.',
  },
  'jar-left-open': {
    id: 'jar-left-open',
    level: 'amber',
    title: '⚠️ Lọ bột nhôm để mở nắp quá lâu',
    message:
      'Bột nhôm để hở gặp ẩm sinh khí H₂ dễ cháy; để lâu thì bột vón cục, phản ứng yếu hơn.',
    fix: 'Đậy kín lọ bột nhôm ngay sau khi dùng — đậy nắp rồi cảnh báo tắt.',
  },
  'bare-hand-scoop': {
    id: 'bare-hand-scoop',
    level: 'red',
    title: '⛔ NGUY HIỂM: Không cầm trực tiếp bột nhôm!',
    message:
      'Bột nhôm mịn dính vào da, gặp ẩm sinh khí H₂; cầm trực tiếp còn làm bẩn mẫu và dễ làm đổ bột. Trên màn hình không có bàn tay: "cầm trực tiếp" ở đây là dùng con trỏ chuột cầm bột mà không qua thìa inox.',
    fix: 'Luôn dùng thìa inox để múc bột nhôm — múc bằng thìa thì cảnh báo tắt.',
  },
  'smoke-inhale': {
    id: 'smoke-inhale',
    level: 'amber',
    title: '⚠️ Hít phải khói/bụi Al₂O₃',
    message:
      'Khói/bụi Al₂O₃ kích ứng đường hô hấp — đứng sát đĩa khi đang cháy thì hít phải bụi.',
    fix: 'Đeo kính bảo hộ + găng tay trước khi quan sát; không ghé sát mặt vào đĩa đang cháy, mở cửa thông gió.',
  },
};

/** Thứ tự ưu tiên khi nhiều cảnh báo cùng lúc (đỏ trước, vàng sau). */
export const AL_O2_DANGER_PRIORITY: AlO2DangerId[] = [
  'dust-explosion',
  'water-on-fire',
  'touch-hot-dish',
  'too-much-powder',
  'flammables-near',
  'bare-hand-scoop',
  'smoke-burning',
  'goggles-off-burning',
  'solid-block',
  'powder-no-fire',
  'jar-left-open',
  'smoke-inhale',
];

/* ------------------------------------------------------------------ */
/* Trạng thái thí nghiệm — CHỈ cờ trạng thái, KHÔNG có biến bước       */
/* ------------------------------------------------------------------ */

export interface AlO2State {
  ppeOn: boolean;
  /** Lọ bột nhôm đang mở nắp. */
  jarOpen: boolean;
  /** Số giây tích lũy lọ đã mở nắp (để báo vàng #10 khi > 30 s). */
  jarOpenSec: number;
  /** Lượng bột đã chọn trong ô nhập (g) — mặc định 0,5 g. */
  amountInputG: number;
  /** Bột nhôm đã múc ra tờ giấy trắng (g). */
  powderOnPaperG: number;
  /** Bột nhôm đã rắc vào đĩa nhưng chưa cháy (g) — M1. */
  powderInDishG: number;
  /** Bột nhôm trên muỗng đốt (g) — để đưa vào bình O₂. */
  powderOnSpoonG: number;
  /** Bột làm đổ ra bàn, không thu lại được (g) — M9. */
  spilledG: number;
  /** Lửa trong đĩa đang cháy (đốt bằng đèn cồn) — ngọn lửa mồi. */
  dishFireLit: boolean;
  /** Đĩa đang nóng (đang cháy hoặc mới tắt). */
  dishHot: boolean;
  /** Nhiệt độ đĩa hiện tại (°C) — chỉ để hiển thị. */
  dishTempC: number;
  /** Bột nhôm đang cháy trong đĩa. */
  burning: boolean;
  /** Bột còn lại chưa cháy hết trong đợt cháy này (g). */
  burnRemainingG: number;
  /** Tổng bột của đợt cháy đang chạy (g) — để tính tiến độ. */
  burnEpisodeTotalG: number;
  /** Tiến độ đợt cháy trong đĩa (0..1) — để viewport vẽ hiệu ứng. */
  burnProgress: number;
  /** Đã cháy xong ít nhất một đợt trong đĩa. */
  burnDone: boolean;
  /** Số giây tích lũy từ lúc cháy xong (để tính đã nguội chưa). */
  coolSec: number;
  /** Đĩa đã nguội hẳn. */
  cooled: boolean;
  /** Tổng bột nhôm đã cháy trong đĩa (g). */
  totalBurnedG: number;
  /** Khối lượng Al₂O₃ còn trong đĩa (g). */
  al2o3MassG: number;
  /** Nhiệt tỏa ra của lần cháy gần nhất trong đĩa (kJ). */
  heatKJ: number;
  /** Lần cháy gần nhất trong đĩa dùng chất hết nào ('al' = cháy hết bột). */
  lastLimitingId: string | null;
  /** Bình O₂ đã đặt lên bàn. */
  o2FlaskOnBench: boolean;
  /** Nút bình O₂ đang mở. */
  o2FlaskOpen: boolean;
  /** Khí O₂ còn lại trong bình (mL) — đầy 250 mL. */
  o2RemainingMl: number;
  /** Muỗng đốt đã châm lửa (bột trên muỗng đang cháy). */
  spoonIgnited: boolean;
  /** Bột nhôm đang cháy trong bình O₂. */
  flaskBurning: boolean;
  /** Tiến độ đợt cháy trong bình O₂ (0..1). */
  flaskBurnProgress: number;
  /** Đã cháy xong trong bình O₂. */
  flaskBurnDone: boolean;
  /** Số giây tích lũy từ lúc cháy trong bình O₂ xong. */
  flaskCoolSec: number;
  /** Bình O₂ đã nguội hẳn. */
  flaskCooled: boolean;
  /** Khối lượng Al₂O₃ tạo thành trong bình O₂ (g). */
  flaskAl2o3MassG: number;
  /** Nhiệt tỏa ra của lần cháy trong bình O₂ (kJ). */
  flaskHeatKJ: number;
  /** Bột nhôm còn dư trên muỗng sau khi cháy trong bình O₂ (O₂ hết trước). */
  spoonAlRemainingG: number;
  /* --- Cờ cảnh báo dính (mức đỏ / vàng, tự tắt khi sửa đúng) --- */
  /** #1: đã thổi bột / làm bột bay tung (đỏ). */
  dustBlown: boolean;
  /** #2: đã đổ nước lên lửa đang cháy (đỏ). */
  waterOnFire: boolean;
  /** #3: đã thử chạm đĩa đang nóng (đỏ). */
  touchedHot: boolean;
  /** #4: đã thử chọn lượng ≥ 5 g (đỏ). */
  amountBlocked: boolean;
  /** #5: có vật dễ cháy gần khu vực đốt (đỏ). */
  flammablesNear: boolean;
  /** #11: đã múc bột bằng tay trần / con trỏ trực tiếp (đỏ). */
  bareHandScoop: boolean;
  /** #8: đã thử đốt khối nhôm đặc (vàng). */
  solidBlockAttempt: boolean;
  /** Đã dọn dẹp xong (đậy lọ, cất đĩa). */
  cleanedUp: boolean;
}

export function initialAlO2State(): AlO2State {
  return {
    ppeOn: false,
    jarOpen: false,
    jarOpenSec: 0,
    amountInputG: AL_DEFAULT_AMOUNT_G,
    powderOnPaperG: 0,
    powderInDishG: 0,
    powderOnSpoonG: 0,
    spilledG: 0,
    dishFireLit: false,
    dishHot: false,
    dishTempC: 25,
    burning: false,
    burnRemainingG: 0,
    burnEpisodeTotalG: 0,
    burnProgress: 0,
    burnDone: false,
    coolSec: 0,
    cooled: true,
    totalBurnedG: 0,
    al2o3MassG: 0,
    heatKJ: 0,
    lastLimitingId: null,
    o2FlaskOnBench: false,
    o2FlaskOpen: false,
    o2RemainingMl: O2_FLASK_VOLUME_ML,
    spoonIgnited: false,
    flaskBurning: false,
    flaskBurnProgress: 0,
    flaskBurnDone: false,
    flaskCoolSec: 0,
    flaskCooled: true,
    flaskAl2o3MassG: 0,
    flaskHeatKJ: 0,
    spoonAlRemainingG: 0,
    dustBlown: false,
    waterOnFire: false,
    touchedHot: false,
    amountBlocked: false,
    flammablesNear: false,
    bareHandScoop: false,
    solidBlockAttempt: false,
    cleanedUp: false,
  };
}

/**
 * Các cảnh báo đang KÍCH HOẠT từ trạng thái hiện tại (tự tắt khi sửa đúng).
 * Trả về theo thứ tự ưu tiên (đỏ trước, vàng sau).
 */
export function resolveAlO2Dangers(s: AlO2State): AlO2DangerSpec[] {
  const active = new Set<AlO2DangerId>();
  if (s.dustBlown) active.add('dust-explosion');
  if (s.waterOnFire) active.add('water-on-fire');
  if (s.touchedHot) active.add('touch-hot-dish');
  if (s.amountBlocked) active.add('too-much-powder');
  if (s.flammablesNear) active.add('flammables-near');
  if (s.bareHandScoop) active.add('bare-hand-scoop');
  // #6 + #12: đang cháy (không còn tủ hút — khói/bụi thoát ra phòng).
  if (s.burning || s.flaskBurning) {
    active.add('smoke-burning');
    if (s.burning && s.burnProgress > 0.5) active.add('smoke-inhale');
  }
  // #7: đang cháy mà kính bảo hộ chưa bật.
  if ((s.burning || s.flaskBurning) && !s.ppeOn) active.add('goggles-off-burning');
  if (s.solidBlockAttempt) active.add('solid-block');
  // #9: bột đã rắc vào đĩa nhưng đĩa chưa có lửa (M1).
  if (s.powderInDishG > 0 && !s.dishFireLit && !s.burning) active.add('powder-no-fire');
  // #10: lọ bột mở nắp quá 30 s.
  if (s.jarOpen && s.jarOpenSec > AL_JAR_OPEN_WARN_SEC) active.add('jar-left-open');
  return AL_O2_DANGER_PRIORITY.filter((id) => active.has(id)).map(
    (id) => AL_O2_DANGERS[id],
  );
}

/** Mức đỏ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeAlO2RedDanger(s: AlO2State): AlO2DangerSpec | null {
  return resolveAlO2Dangers(s).find((d) => d.level === 'red') ?? null;
}

/** Mức cảnh báo vàng đang kích hoạt (ưu tiên cao nhất), null khi không có. */
export function activeAlO2AmberWarning(s: AlO2State): AlO2DangerSpec | null {
  return resolveAlO2Dangers(s).find((d) => d.level === 'amber') ?? null;
}

/* ------------------------------------------------------------------ */
/* Chuyển đổi giữa AlO2State (engine) và instanceState (lưu/tải dự án) */
/* ------------------------------------------------------------------ */

export interface AlO2InstanceFields {
  alO2PpeOn?: boolean;
  alO2JarOpen?: boolean;
  alO2JarOpenSec?: number;
  alO2AmountInputG?: number;
  alO2PowderOnPaperG?: number;
  alO2PowderInDishG?: number;
  alO2PowderOnSpoonG?: number;
  alO2SpilledG?: number;
  alO2DishFireLit?: boolean;
  alO2DishHot?: boolean;
  alO2DishTempC?: number;
  alO2Burning?: boolean;
  alO2BurnRemainingG?: number;
  alO2BurnEpisodeTotalG?: number;
  alO2BurnProgress?: number;
  alO2BurnDone?: boolean;
  alO2CoolSec?: number;
  alO2Cooled?: boolean;
  alO2TotalBurnedG?: number;
  alO2Al2o3MassG?: number;
  alO2HeatKJ?: number;
  alO2LastLimitingId?: string | null;
  alO2O2FlaskOnBench?: boolean;
  alO2O2FlaskOpen?: boolean;
  alO2O2RemainingMl?: number;
  alO2SpoonIgnited?: boolean;
  alO2FlaskBurning?: boolean;
  alO2FlaskBurnProgress?: number;
  alO2FlaskBurnDone?: boolean;
  alO2FlaskCoolSec?: number;
  alO2FlaskCooled?: boolean;
  alO2FlaskAl2o3MassG?: number;
  alO2FlaskHeatKJ?: number;
  alO2SpoonAlRemainingG?: number;
  alO2DustBlown?: boolean;
  alO2WaterOnFire?: boolean;
  alO2TouchedHot?: boolean;
  alO2AmountBlocked?: boolean;
  alO2FlammablesNear?: boolean;
  alO2BareHandScoop?: boolean;
  alO2SolidBlockAttempt?: boolean;
  alO2CleanedUp?: boolean;
}

/** Dựng AlO2State từ instanceState của đĩa kết tinh. */
export function alO2StateFromInstance(st: AlO2InstanceFields): AlO2State {
  return {
    ppeOn: Boolean(st.alO2PpeOn),
    jarOpen: Boolean(st.alO2JarOpen),
    jarOpenSec: st.alO2JarOpenSec ?? 0,
    amountInputG: st.alO2AmountInputG ?? AL_DEFAULT_AMOUNT_G,
    powderOnPaperG: st.alO2PowderOnPaperG ?? 0,
    powderInDishG: st.alO2PowderInDishG ?? 0,
    powderOnSpoonG: st.alO2PowderOnSpoonG ?? 0,
    spilledG: st.alO2SpilledG ?? 0,
    dishFireLit: Boolean(st.alO2DishFireLit),
    dishHot: Boolean(st.alO2DishHot),
    dishTempC: st.alO2DishTempC ?? 25,
    burning: Boolean(st.alO2Burning),
    burnRemainingG: st.alO2BurnRemainingG ?? 0,
    burnEpisodeTotalG: st.alO2BurnEpisodeTotalG ?? 0,
    burnProgress: st.alO2BurnProgress ?? 0,
    burnDone: Boolean(st.alO2BurnDone),
    coolSec: st.alO2CoolSec ?? 0,
    cooled: st.alO2Cooled ?? true,
    totalBurnedG: st.alO2TotalBurnedG ?? 0,
    al2o3MassG: st.alO2Al2o3MassG ?? 0,
    heatKJ: st.alO2HeatKJ ?? 0,
    lastLimitingId: st.alO2LastLimitingId ?? null,
    o2FlaskOnBench: Boolean(st.alO2O2FlaskOnBench),
    o2FlaskOpen: Boolean(st.alO2O2FlaskOpen),
    o2RemainingMl: st.alO2O2RemainingMl ?? O2_FLASK_VOLUME_ML,
    spoonIgnited: Boolean(st.alO2SpoonIgnited),
    flaskBurning: Boolean(st.alO2FlaskBurning),
    flaskBurnProgress: st.alO2FlaskBurnProgress ?? 0,
    flaskBurnDone: Boolean(st.alO2FlaskBurnDone),
    flaskCoolSec: st.alO2FlaskCoolSec ?? 0,
    flaskCooled: st.alO2FlaskCooled ?? true,
    flaskAl2o3MassG: st.alO2FlaskAl2o3MassG ?? 0,
    flaskHeatKJ: st.alO2FlaskHeatKJ ?? 0,
    spoonAlRemainingG: st.alO2SpoonAlRemainingG ?? 0,
    dustBlown: Boolean(st.alO2DustBlown),
    waterOnFire: Boolean(st.alO2WaterOnFire),
    touchedHot: Boolean(st.alO2TouchedHot),
    amountBlocked: Boolean(st.alO2AmountBlocked),
    flammablesNear: Boolean(st.alO2FlammablesNear),
    bareHandScoop: Boolean(st.alO2BareHandScoop),
    solidBlockAttempt: Boolean(st.alO2SolidBlockAttempt),
    cleanedUp: Boolean(st.alO2CleanedUp),
  };
}

/** Chuyển AlO2State thành patch instanceState để ghi lại vào đĩa kết tinh. */
export function alO2InstancePatchFromState(s: AlO2State): AlO2InstanceFields {
  return {
    alO2PpeOn: s.ppeOn,
    alO2JarOpen: s.jarOpen,
    alO2JarOpenSec: s.jarOpenSec,
    alO2AmountInputG: s.amountInputG,
    alO2PowderOnPaperG: s.powderOnPaperG,
    alO2PowderInDishG: s.powderInDishG,
    alO2PowderOnSpoonG: s.powderOnSpoonG,
    alO2SpilledG: s.spilledG,
    alO2DishFireLit: s.dishFireLit,
    alO2DishHot: s.dishHot,
    alO2DishTempC: s.dishTempC,
    alO2Burning: s.burning,
    alO2BurnRemainingG: s.burnRemainingG,
    alO2BurnEpisodeTotalG: s.burnEpisodeTotalG,
    alO2BurnProgress: s.burnProgress,
    alO2BurnDone: s.burnDone,
    alO2CoolSec: s.coolSec,
    alO2Cooled: s.cooled,
    alO2TotalBurnedG: s.totalBurnedG,
    alO2Al2o3MassG: s.al2o3MassG,
    alO2HeatKJ: s.heatKJ,
    alO2LastLimitingId: s.lastLimitingId,
    alO2O2FlaskOnBench: s.o2FlaskOnBench,
    alO2O2FlaskOpen: s.o2FlaskOpen,
    alO2O2RemainingMl: s.o2RemainingMl,
    alO2SpoonIgnited: s.spoonIgnited,
    alO2FlaskBurning: s.flaskBurning,
    alO2FlaskBurnProgress: s.flaskBurnProgress,
    alO2FlaskBurnDone: s.flaskBurnDone,
    alO2FlaskCoolSec: s.flaskCoolSec,
    alO2FlaskCooled: s.flaskCooled,
    alO2FlaskAl2o3MassG: s.flaskAl2o3MassG,
    alO2FlaskHeatKJ: s.flaskHeatKJ,
    alO2SpoonAlRemainingG: s.spoonAlRemainingG,
    alO2DustBlown: s.dustBlown,
    alO2WaterOnFire: s.waterOnFire,
    alO2TouchedHot: s.touchedHot,
    alO2AmountBlocked: s.amountBlocked,
    alO2FlammablesNear: s.flammablesNear,
    alO2BareHandScoop: s.bareHandScoop,
    alO2SolidBlockAttempt: s.solidBlockAttempt,
    alO2CleanedUp: s.cleanedUp,
  };
}

/* ------------------------------------------------------------------ */
/* Hành động — mọi tương tác của học sinh đi qua đây                   */
/* ------------------------------------------------------------------ */

export type AlO2Action =
  | { type: 'reset' }
  | { type: 'toggle-ppe' }
  | { type: 'open-jar'; jarOnBench: boolean }
  | { type: 'close-jar' }
  | { type: 'set-amount'; amountG: number }
  | {
      type: 'scoop-powder';
      amountG: number;
      target: 'paper' | 'dish';
      spoonReady: boolean;
      bottleOnBench: boolean;
      paperOnBench: boolean;
      dishOnBench: boolean;
    }
  | { type: 'scoop-bare-hand' }
  | { type: 'spill-powder' }
  | { type: 'light-dish-fire'; dishOnBench: boolean; lampLit: boolean }
  | { type: 'extinguish-dish-fire' }
  | { type: 'sprinkle-powder'; tongsReady: boolean }
  | { type: 'dump-powder'; tongsReady: boolean }
  | { type: 'load-spoon'; spoonReady: boolean }
  | { type: 'ignite-spoon'; lampLit: boolean }
  | { type: 'open-o2-flask'; flaskOnBench: boolean; keckClampOn: boolean }
  | { type: 'close-o2-flask' }
  | { type: 'refill-o2' }
  | { type: 'insert-spoon-o2'; flaskOnBench: boolean }
  | { type: 'blow-dust' }
  | { type: 'pour-water-on-fire' }
  | { type: 'touch-hot-dish' }
  | { type: 'flammables-near' }
  | { type: 'burn-solid-block'; blockOnBench: boolean }
  | { type: 'cleanup' }
  | { type: 'acknowledge-fix' }
  | { type: 'tick'; dtSec: number };

export interface AlO2ActionResult {
  state: AlO2State;
  ok: boolean;
  hint?: string;
  danger?: AlO2DangerSpec | null;
  warning?: AlO2DangerSpec | null;
}

function result(
  state: AlO2State,
  extra: Partial<Omit<AlO2ActionResult, 'state'>> = {},
): AlO2ActionResult {
  return {
    state,
    ok: extra.ok ?? true,
    hint: extra.hint,
    danger: extra.danger ?? activeAlO2RedDanger(state) ?? undefined,
    warning: extra.warning ?? activeAlO2AmberWarning(state) ?? undefined,
  };
}

/** Bột trong đĩa bắt đầu cháy (dùng chung cho rắc / đổ / châm lửa sau). */
function startDishBurn(s: AlO2State, amountG: number): void {
  if (amountG <= 0) return;
  const r = solveAlO2Dish(amountG);
  s.burning = true;
  s.burnRemainingG = amountG;
  s.burnEpisodeTotalG = amountG;
  s.burnProgress = 0;
  s.dishHot = true;
  s.dishTempC = AL_O2_REACTION.tempBurningC;
  s.cooled = false;
  s.coolSec = 0;
  s.lastLimitingId = r.limitingId;
  // Trong không khí mở, Al luôn cháy hết (chất hết = Al).
  s.heatKJ = r.heatKJ;
}

/** Thêm bột vào đĩa — nếu đĩa đã có lửa thì cháy ngay, chưa có lửa thì
 *  bột nằm yên (M1: châm lửa sau thì cháy sau). */
function addPowderToDish(s: AlO2State, amountG: number): void {
  if (amountG <= 0) return;
  s.powderInDishG += amountG;
  if (s.dishFireLit && !s.burning) {
    s.powderInDishG = 0;
    startDishBurn(s, amountG);
  } else if (s.dishFireLit && s.burning) {
    // Đang cháy mà rắc thêm: bột cháy tiếp, đợt cháy kéo dài.
    s.powderInDishG = 0;
    s.burnRemainingG += amountG;
    s.burnEpisodeTotalG += amountG;
    const r = solveAlO2Dish(amountG);
    s.heatKJ += r.heatKJ;
  }
}

/**
 * Máy trạng thái thí nghiệm TỰ DO: nhận trạng thái + hành động, trả về
 * trạng thái mới + kết quả. KHÔNG có biến bước — mọi kiểm tra "đủ điều
 * kiện" đều dựa trên cờ trạng thái (đúng ma trận M1–M16).
 */
export function alO2Reduce(state: AlO2State, action: AlO2Action): AlO2ActionResult {
  const s = { ...state };

  switch (action.type) {
    case 'reset':
      return result(initialAlO2State(), {
        hint: 'Đã làm lại thí nghiệm Đốt bột nhôm từ đầu.',
      });

    case 'toggle-ppe': {
      s.ppeOn = !s.ppeOn;
      return result(s, {
        hint: s.ppeOn
          ? 'Đã bật kính bảo hộ + găng tay.'
          : 'Đã tắt đồ bảo hộ — ánh sáng khi nhôm cháy rất chói, nên bật kính bảo hộ.',
      });
    }

    case 'open-jar': {
      if (!action.jarOnBench) {
        return result(s, {
          ok: false,
          hint: 'Đặt lọ bột nhôm lên bàn trước rồi mới mở nắp.',
        });
      }
      s.jarOpen = true;
      s.jarOpenSec = 0;
      return result(s, { hint: 'Đã mở nắp lọ bột nhôm.' });
    }

    case 'close-jar': {
      s.jarOpen = false;
      s.jarOpenSec = 0;
      return result(s, { hint: 'Đã đậy kín lọ bột nhôm.' });
    }

    case 'set-amount': {
      const amount = Number.isFinite(action.amountG) ? Math.max(0, action.amountG) : AL_DEFAULT_AMOUNT_G;
      s.amountInputG = amount;
      // Nhập lại lượng < 5 g thì tắt cảnh báo "lượng quá lớn" trước đó.
      if (amount < AL_MAX_AMOUNT_G) s.amountBlocked = false;
      return result(s, {
        hint: `Đã chọn lượng bột ${amount} g.`,
      });
    }

    case 'scoop-powder': {
      if (action.amountG >= AL_MAX_AMOUNT_G) {
        // M7 / #4 (mức đỏ): lượng ≥ 5 g thì CHẶN.
        s.amountBlocked = true;
        return result(s, {
          ok: false,
          hint: 'Lượng bột quá lớn — lửa bùng mạnh, tia lửa bắn xa, đĩa có thể nứt vỡ. Chọn dưới 5 g.',
          danger: AL_O2_DANGERS['too-much-powder'],
        });
      }
      if (!action.bottleOnBench) {
        return result(s, {
          ok: false,
          hint: 'Đặt lọ bột nhôm lên bàn trước rồi mới múc bột.',
        });
      }
      if (!action.spoonReady) {
        return result(s, {
          ok: false,
          hint: 'Cần thìa inox trên bàn để múc bột nhôm — không cầm trực tiếp bột bằng tay.',
        });
      }
      if (!s.jarOpen) {
        return result(s, {
          ok: false,
          hint: 'Mở nắp lọ bột nhôm trước rồi mới múc bột.',
        });
      }
      if (action.amountG <= 0) {
        return result(s, {
          ok: false,
          hint: 'Nhập lượng bột muốn lấy (mặc định 0,5 g) rồi nhấn OK.',
        });
      }
      // Múc bằng thìa thì tắt cảnh báo "cầm trực tiếp" trước đó (#11).
      s.bareHandScoop = false;
      if (action.target === 'dish') {
        // M8: đổ bột trực tiếp vào đĩa (không qua giấy trắng).
        if (!action.dishOnBench) {
          return result(s, {
            ok: false,
            hint: 'Đặt đĩa kết tinh thủy tinh lên bàn trước rồi mới đổ bột vào đĩa.',
          });
        }
        addPowderToDish(s, action.amountG);
        return result(s, {
          hint:
            action.amountG >= 2
              ? `Đã đổ ${action.amountG} g bột nhôm vào đĩa — lửa bùng cao, tia lửa nhiều (M6).`
              : `Đã đổ ${action.amountG} g bột nhôm vào đĩa.`,
        });
      }
      if (!action.paperOnBench) {
        return result(s, {
          ok: false,
          hint: 'Đặt tờ giấy trắng lên bàn trước rồi mới đổ bột lên giấy.',
        });
      }
      s.powderOnPaperG += action.amountG;
      return result(s, {
        hint: `Đã múc ${action.amountG} g bột nhôm đổ thành đống nhỏ lên tờ giấy trắng.`,
      });
    }

    case 'scoop-bare-hand': {
      // #11 (mức đỏ): múc bột bằng tay trần / con trỏ trực tiếp.
      s.bareHandScoop = true;
      return result(s, {
        ok: false,
        hint: 'Không cầm trực tiếp bột nhôm — phải dùng thìa inox để múc bột.',
        danger: AL_O2_DANGERS['bare-hand-scoop'],
      });
    }

    case 'spill-powder': {
      // M9: làm đổ bột ra bàn — phần bột rơi vãi không thu lại được.
      if (s.powderOnPaperG <= 0) {
        return result(s, {
          ok: false,
          hint: 'Trên giấy trắng không còn bột để làm đổ — múc thêm bột từ lọ ra giấy trước.',
        });
      }
      s.spilledG += s.powderOnPaperG;
      s.powderOnPaperG = 0;
      return result(s, {
        hint: 'Bột trên giấy bị đổ vương ra mặt bàn — phần bột rơi vãi không thu lại được, coi như hao hụt. Múc thêm bột từ lọ để làm tiếp.',
      });
    }

    case 'light-dish-fire': {
      // M14: đĩa chưa đặt lên bàn thì không châm được.
      if (!action.dishOnBench) {
        return result(s, {
          ok: false,
          hint: 'Đặt đĩa kết tinh thủy tinh lên mặt bàn trước rồi mới đốt lửa trong đĩa.',
        });
      }
      if (!action.lampLit) {
        return result(s, {
          ok: false,
          hint: 'Đặt đèn cồn lên bàn và bấm vào đèn để châm lửa trước (đèn cồn đang tắt).',
        });
      }
      s.dishFireLit = true;
      // M1: bột đã rắc vào đĩa lạnh từ trước thì cháy ngay khi có lửa.
      if (s.powderInDishG > 0) {
        const amount = s.powderInDishG;
        s.powderInDishG = 0;
        startDishBurn(s, amount);
        return result(s, {
          hint: `Đã đốt lửa trong đĩa bằng đèn cồn — ${amount} g bột nhôm đã rắc từ trước cháy bùng lên ngay!`,
        });
      }
      return result(s, {
        hint: 'Đã đốt lửa trong đĩa kết tinh thủy tinh bằng đèn cồn — giờ rắc từng nhúm bột nhôm vào lửa bằng kẹp gắp.',
      });
    }

    case 'extinguish-dish-fire': {
      if (s.burning) {
        return result(s, {
          ok: false,
          hint: 'Đang cháy thì không dập lửa trong đĩa — đợi bột cháy hết rồi lửa trong đĩa mới tắt được.',
        });
      }
      s.dishFireLit = false;
      return result(s, { hint: 'Đã dập lửa trong đĩa.' });
    }

    case 'sprinkle-powder': {
      // M5 / M15: chưa có bột trên giấy thì kẹp gắp kẹp vào khoảng không.
      if (s.powderOnPaperG <= 0) {
        return result(s, {
          ok: false,
          hint: 'Trên giấy trắng đã hết bột — múc thêm bột nhôm từ lọ ra tờ giấy trắng.',
        });
      }
      if (!action.tongsReady) {
        return result(s, {
          ok: false,
          hint: 'Cần kẹp gắp kim loại dài trên bàn để gắp từng nhúm bột nhôm thả vào lửa.',
        });
      }
      const pinch = Math.min(AL_PINCH_G, s.powderOnPaperG);
      s.powderOnPaperG -= pinch;
      addPowderToDish(s, pinch);
      if (s.burning) {
        return result(s, {
          hint: `Đã rắc một nhúm bột (${pinch} g) vào lửa — bột cháy bùng lên, tia lửa trắng bắn ra!`,
        });
      }
      // M1: rắc vào đĩa lạnh — bột nằm yên, báo vàng #9.
      return result(s, {
        hint: 'Đã rắc bột vào đĩa nhưng đĩa chưa có lửa nên bột nằm yên, không cháy.',
        warning: AL_O2_DANGERS['powder-no-fire'],
      });
    }

    case 'dump-powder': {
      // M6: đổ cả đống bột vào lửa một lần (≤ 2 g thì lửa bùng to hơn, không cảnh báo thêm).
      if (s.powderOnPaperG <= 0) {
        return result(s, {
          ok: false,
          hint: 'Trên giấy trắng đã hết bột — múc thêm bột nhôm từ lọ ra tờ giấy trắng.',
        });
      }
      if (!action.tongsReady) {
        return result(s, {
          ok: false,
          hint: 'Cần kẹp gắp kim loại dài trên bàn để đổ bột vào lửa.',
        });
      }
      const amount = s.powderOnPaperG;
      s.powderOnPaperG = 0;
      addPowderToDish(s, amount);
      if (s.burning) {
        return result(s, {
          hint: `Đã đổ cả ${amount} g bột vào lửa một lần — lửa bùng cao hơn, sáng hơn, tia lửa nhiều hơn (đúng tỉ lệ lượng bột).`,
        });
      }
      return result(s, {
        hint: `Đã đổ ${amount} g bột vào đĩa nhưng đĩa chưa có lửa nên bột nằm yên, không cháy.`,
        warning: AL_O2_DANGERS['powder-no-fire'],
      });
    }

    case 'load-spoon': {
      // Xúc một nhúm bột từ giấy lên muỗng đốt (để đốt trong bình O₂).
      if (s.powderOnPaperG <= 0) {
        return result(s, {
          ok: false,
          hint: 'Trên giấy trắng đã hết bột — múc thêm bột nhôm từ lọ ra tờ giấy trắng.',
        });
      }
      if (!action.spoonReady) {
        return result(s, {
          ok: false,
          hint: 'Cần muỗng đốt (thìa sắt) trên bàn để đựng bột nhôm đưa vào bình O₂.',
        });
      }
      const pinch = Math.min(AL_PINCH_G, s.powderOnPaperG);
      s.powderOnPaperG -= pinch;
      s.powderOnSpoonG += pinch;
      return result(s, {
        hint: `Đã xúc ${pinch} g bột nhôm lên muỗng đốt — châm lửa trên đèn cồn rồi đưa muỗng vào bình O₂.`,
      });
    }

    case 'ignite-spoon': {
      if (s.powderOnSpoonG <= 0) {
        return result(s, {
          ok: false,
          hint: 'Muỗng đốt chưa có bột nhôm — xúc một nhúm bột từ giấy lên muỗng trước.',
        });
      }
      if (!action.lampLit) {
        return result(s, {
          ok: false,
          hint: 'Đặt đèn cồn lên bàn và bấm vào đèn để châm lửa trước (đèn cồn đang tắt).',
        });
      }
      s.spoonIgnited = true;
      return result(s, {
        hint: 'Bột nhôm trên muỗng đốt đã bắt lửa — đưa NHANH muỗng vào bình O₂.',
      });
    }

    case 'open-o2-flask': {
      if (!action.flaskOnBench) {
        return result(s, {
          ok: false,
          hint: 'Đặt bình O₂ lên bàn trước rồi mới mở nút bình.',
        });
      }
      if (action.keckClampOn) {
        return result(s, {
          ok: false,
          hint: 'Kẹp Keck đang kẹp chặt nút bình — bấm vào kẹp Keck để tháo kẹp ra trước rồi mới mở nút bình.',
        });
      }
      if (s.flaskBurning) {
        return result(s, {
          ok: false,
          hint: 'Bột nhôm đang cháy trong bình O₂ — không được mở bình lúc này!',
        });
      }
      s.o2FlaskOpen = true;
      return result(s, { hint: 'Đã mở nút bình O₂.' });
    }

    case 'close-o2-flask': {
      s.o2FlaskOpen = false;
      return result(s, { hint: 'Đã đậy kín bình O₂.' });
    }

    case 'refill-o2': {
      if (s.flaskBurning) {
        return result(s, {
          ok: false,
          hint: 'Bột nhôm đang cháy trong bình O₂ — đợi cháy xong rồi mới nạp lại khí.',
        });
      }
      s.o2RemainingMl = O2_FLASK_VOLUME_ML;
      s.flaskBurnDone = false;
      s.flaskCooled = true;
      return result(s, { hint: 'Đã nạp lại đầy khí O₂ cho bình (250 mL).' });
    }

    case 'insert-spoon-o2': {
      // Đốt nhôm trong O₂ tinh khiết (Q6): tự làm, không có nút chế độ.
      if (!action.flaskOnBench) {
        return result(s, {
          ok: false,
          hint: 'Đặt bình O₂ lên bàn trước rồi mới đưa muỗng vào bình.',
        });
      }
      if (!s.o2FlaskOpen) {
        return result(s, {
          ok: false,
          hint: 'Mở nút bình O₂ trước rồi mới đưa muỗng bột đang cháy vào bình.',
        });
      }
      if (!s.spoonIgnited || s.powderOnSpoonG <= 0) {
        return result(s, {
          ok: false,
          hint: 'Châm lửa cho bột nhôm trên muỗng đốt trước (đốt trên đèn cồn) rồi mới đưa muỗng vào bình O₂.',
        });
      }
      if (s.o2RemainingMl <= 0) {
        return result(s, {
          ok: false,
          hint: 'Bình O₂ đã hết khí — cần bình O₂ mới (nạp lại khí) để đốt tiếp.',
        });
      }
      const amount = s.powderOnSpoonG;
      const r = solveAlO2Flask(amount, s.o2RemainingMl);
      const burnedG = amount - r.alRemainingG;
      s.powderOnSpoonG = r.alRemainingG;
      s.spoonAlRemainingG = r.alRemainingG;
      s.spoonIgnited = false;
      s.o2RemainingMl = Math.max(0, s.o2RemainingMl - r.o2UsedMl);
      s.flaskBurning = true;
      s.flaskBurnProgress = 0;
      s.flaskBurnDone = false;
      s.flaskCoolSec = 0;
      s.flaskCooled = false;
      s.flaskAl2o3MassG += r.al2o3MassG;
      s.flaskHeatKJ = r.heatKJ;
      s.o2FlaskOpen = false;
      return result(s, {
        hint:
          r.limitingId === 'o2'
            ? `Bột nhôm cháy sáng chói trong bình O₂ — O₂ là chất hết: chỉ cháy ${burnedG.toFixed(2)} g Al, còn dư ${r.alRemainingG.toFixed(2)} g Al trên muỗng; tạo ${r.al2o3MassG.toFixed(2)} g Al₂O₃.`
            : `Bột nhôm cháy sáng chói trong bình O₂ — mạnh hơn hẳn trong không khí! Tạo ${r.al2o3MassG.toFixed(2)} g Al₂O₃, tỏa ${r.heatKJ.toFixed(1)} kJ.`,
      });
    }

    case 'blow-dust': {
      // #1 (mức đỏ): thổi bột / làm bột bay tung — dừng phản ứng.
      s.dustBlown = true;
      s.burning = false;
      s.burnRemainingG = 0;
      s.burnProgress = 0;
      s.flaskBurning = false;
      s.flaskBurnProgress = 0;
      return result(s, {
        ok: false,
        hint: 'Nguy cơ nổ bụi! Dừng phản ứng ngay — làm lại với lượng nhỏ và không thổi bột.',
        danger: AL_O2_DANGERS['dust-explosion'],
      });
    }

    case 'pour-water-on-fire': {
      // #2 (mức đỏ): đổ nước lên lửa đang cháy.
      if (!s.burning && !s.dishFireLit) {
        return result(s, {
          ok: false,
          hint: 'Đĩa không có lửa — không có gì để dập. Đổ nước lên lửa nhôm đang cháy mới nguy hiểm.',
        });
      }
      s.waterOnFire = true;
      s.dishFireLit = false;
      s.burning = false;
      s.burnRemainingG = 0;
      s.burnProgress = 0;
      return result(s, {
        ok: false,
        hint: 'KHÔNG dùng nước dập lửa nhôm — nhôm + nước sinh khí H₂ dễ cháy nổ! Dùng cát khô để dập lửa.',
        danger: AL_O2_DANGERS['water-on-fire'],
      });
    }

    case 'touch-hot-dish': {
      // #3 / M10 / M13 (mức đỏ): chạm đĩa đang nóng thì CHẶN.
      if (!s.dishHot) {
        return result(s, {
          hint: 'Đĩa đã nguội, chạm vào được.',
        });
      }
      s.touchedHot = true;
      return result(s, {
        ok: false,
        hint: `Đĩa đang rất nóng (${Math.round(s.dishTempC)} °C) — đợi nguội hẳn rồi mới được chạm vào hay dọn dẹp.`,
        danger: AL_O2_DANGERS['touch-hot-dish'],
      });
    }

    case 'flammables-near': {
      // #5 (mức đỏ): vật dễ cháy gần khu vực đốt.
      s.flammablesNear = true;
      return result(s, {
        ok: false,
        hint: 'Dọn vật dễ cháy và dung môi ra xa khu vực làm việc ngay.',
        danger: AL_O2_DANGERS['flammables-near'],
      });
    }

    case 'burn-solid-block': {
      // #8 / M16 (mức vàng): đốt khối nhôm đặc — không có phản ứng.
      if (!action.blockOnBench) {
        return result(s, {
          ok: false,
          hint: 'Cần mẫu vật khối nhôm trụ đặc trên bàn để thử đốt.',
        });
      }
      s.solidBlockAttempt = true;
      return result(s, {
        ok: false,
        hint: 'Khối nhôm đặc không cháy — màng Al₂O₃ bảo vệ. Phải dùng BỘT nhôm mịn mới cháy được.',
        warning: AL_O2_DANGERS['solid-block'],
      });
    }

    case 'cleanup': {
      // M13: dọn dẹp / cất đĩa khi đĩa còn nóng thì CHẶN.
      if (s.burning || s.flaskBurning) {
        return result(s, {
          ok: false,
          hint: 'Phản ứng đang chạy — đợi cháy xong rồi mới dọn dẹp.',
        });
      }
      if (s.dishHot) {
        s.touchedHot = true;
        return result(s, {
          ok: false,
          hint: 'Đĩa còn nóng — đợi nguội hẳn rồi mới dọn dẹp.',
          danger: AL_O2_DANGERS['touch-hot-dish'],
        });
      }
      s.cleanedUp = true;
      s.dishFireLit = false;
      return result(s, {
        hint: 'Đã dọn dẹp: đậy kín lọ bột nhôm, cất đĩa kết tinh thủy tinh về đúng chỗ. Thí nghiệm hoàn thành!',
      });
    }

    case 'acknowledge-fix': {
      // Học sinh đã sửa lại đúng sau các tình huống sai demo.
      s.dustBlown = false;
      s.waterOnFire = false;
      s.amountBlocked = false;
      s.flammablesNear = false;
      s.bareHandScoop = false;
      s.solidBlockAttempt = false;
      return result(s, {
        hint: 'Đã sửa lại đúng — cảnh báo đã tắt.',
      });
    }

    case 'tick': {
      const dt = Math.max(0, action.dtSec);
      // Lọ mở nắp: tích lũy thời gian để báo vàng #10.
      if (s.jarOpen) s.jarOpenSec += dt;
      // Cháy trong đĩa: đốt bột với tốc độ không đổi.
      if (s.burning) {
        const consumed = Math.min(s.burnRemainingG, AL_BURN_RATE_G_PER_SEC * dt);
        s.burnRemainingG -= consumed;
        s.totalBurnedG += consumed;
        const r = solveAlO2Dish(consumed);
        s.al2o3MassG += r.al2o3MassG;
        s.burnProgress =
          s.burnEpisodeTotalG > 0
            ? 1 - s.burnRemainingG / s.burnEpisodeTotalG
            : 1;
        if (s.burnRemainingG <= 0) {
          s.burning = false;
          s.burnProgress = 1;
          s.burnDone = true;
          s.coolSec = 0;
          s.dishTempC = AL_O2_REACTION.tempBurningC;
        }
      } else if (s.dishFireLit && !s.burnDone) {
        // Lửa trong đĩa đang cháy nhưng bột chưa cháy (châm lửa trước, rắc
        // bột sau): đĩa nóng dần theo lửa — trước đây đĩa vẫn 25 °C nên
        // panel ghi "Đĩa 25°C — đĩa đã nguội" trong khi lửa đang cháy
        // (Preview 1521d7b4). Tốc độ nóng = tốc độ nguội (4 s lên 400 °C).
        s.dishTempC = Math.min(
          AL_O2_REACTION.tempBurningC,
          s.dishTempC +
            ((AL_O2_REACTION.tempBurningC - 25) / AL_COOL_DOWN_SEC) * dt,
        );
        s.dishHot = s.dishTempC > 60;
        s.cooled = false;
        s.coolSec = 0;
      } else if ((s.burnDone || s.dishTempC > 25) && !s.cooled) {
        // Đĩa nguội dần sau khi cháy xong — hoặc sau khi lửa đã tắt mà đĩa
        // vẫn còn nóng (VD: châm lửa rồi dập lửa khi chưa rắc bột). Nhiệt
        // độ hạ từ đúng nhiệt độ hiện tại (không nhảy về 400 °C).
        s.coolSec += dt;
        s.dishTempC = Math.max(
          25,
          Math.min(
            s.dishTempC,
            AL_O2_REACTION.tempBurningC -
              ((AL_O2_REACTION.tempBurningC - 25) * s.coolSec) / AL_COOL_DOWN_SEC,
          ),
        );
        if (s.coolSec >= AL_COOL_DOWN_SEC) {
          s.cooled = true;
          s.dishHot = false;
          s.dishTempC = 25;
          // Đĩa nguội thì tắt cảnh báo "chạm đĩa nóng" trước đó.
          s.touchedHot = false;
        }
      }
      // Cháy trong bình O₂: tiến độ theo thời gian.
      if (s.flaskBurning) {
        const duration = AL_O2_REACTION.durationSecFor(
          Math.max(s.flaskAl2o3MassG, 0.1),
        );
        s.flaskBurnProgress = Math.min(1, s.flaskBurnProgress + dt / duration);
        if (s.flaskBurnProgress >= 1) {
          s.flaskBurning = false;
          s.flaskBurnDone = true;
          s.flaskCoolSec = 0;
        }
      } else if (s.flaskBurnDone && !s.flaskCooled) {
        s.flaskCoolSec += dt;
        if (s.flaskCoolSec >= AL_COOL_DOWN_SEC) s.flaskCooled = true;
      }
      return result(s);
    }

    default:
      return result(s);
  }
}
