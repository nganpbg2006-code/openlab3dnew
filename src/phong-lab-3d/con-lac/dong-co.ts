/**
 * CON LẮC ĐƠN — VẬT LÝ THUẦN, KHÔNG PHỤ THUỘC REACT / THREE.
 *
 * Nguồn thực tế đã tra cứu:
 * - SGK Vật lí 12 (Kết nối tri thức với cuộc sống), Bài 1 — Thực hành
 *   đo chu kỳ con lắc đơn: chu kỳ dao động nhỏ T = 2π√(L/g); đo bằng
 *   cổng quang điện + đồng hồ đo thời gian hiện số ở chế độ T.
 * - Giáo án thực hành Vật lý 12 (thuviengiaoan.vn), Bài 1 — con lắc đơn:
 *   đặt cửa sổ cổng quang ngang tâm viên bi; kéo bi tới vị trí đối diện
 *   cửa sổ rồi buông; quả lắc chắn tia 2 lần trong một chu kỳ nên chu kỳ
 *   thật T = 2 × khoảng thời gian giữa hai lần chắn liên tiếp.
 * - Tài liệu hướng dẫn thí nghiệm Vật lý lớp 10 (thuviengiaoan.vn):
 *   đồng hồ MC-964 hai thang đo 9,999 s (ĐCNN 0,001 s) và 99,99 s.
 *
 * Mô hình dao động (góc nhỏ, tắt dần nhẹ như thật):
 *   θ(t) = θ₀ · e^(−βt) · cos(ω_d·t),  ω_d = √(g/L − β²)
 * Với β = 0,01 /s và L = 0,2–0,6 m thì ω_d ≈ ω₀ = √(g/L) (sai khác
 * dưới 0,001%), biên độ giảm còn ~55% sau 60 s — tắt dần rất nhẹ,
 * đúng như con lắc thật trong phòng thí nghiệm.
 */

export const PENDULUM_G = 9.81;
/** Bán kính quả cầu thép của quả lắc (m) — quả cầu Ø 30 mm. */
export const PENDULUM_BOB_RADIUS_M = 0.015;
/** Đường kính quả cầu (m) — bề rộng chắn tia dùng tính v = d / t. */
export const PENDULUM_BOB_DIAMETER_M = 0.03;
/** Chiều dài dây mặc định (m) — T ≈ 1,42 s. */
export const PENDULUM_DEFAULT_LENGTH_M = 0.5;
/** Chiều dài dây cho phép nhập (m) — như thật: dây quá ngắn thì chu kỳ
 *  quá nhỏ khó đo, dây quá dài thì giá đỡ không đủ cao. */
export const PENDULUM_MIN_LENGTH_M = 0.2;
export const PENDULUM_MAX_LENGTH_M = 0.6;
/** Các độ dài chọn nhanh trên bảng điều khiển (m). */
export const PENDULUM_QUICK_LENGTHS_M: readonly number[] = [
  0.3, 0.4, 0.5, 0.6,
];
/** Biên độ góc ban đầu (rad) — 6°: đủ nhỏ để công thức góc nhỏ đúng
 *  (sai số chu kỳ do biên độ ~ θ₀²/16 ≈ 0,07%), đủ lớn để nhìn rõ. */
export const PENDULUM_DEFAULT_AMPLITUDE_RAD = (6 * Math.PI) / 180;
/** Hệ số tắt dần (1/s) — biên độ còn ~55% sau 60 s, như thật. */
export const PENDULUM_DAMPING_PER_SEC = 0.01;
/** Quả cầu lúc đứng yên treo ngang đúng tầm tia cổng quang (10 cm so
 *  với mặt bàn) — khớp PHOTOGATE_BEAM_HEIGHT_M nên đổi L bao nhiêu quả
 *  cầu vẫn nằm ngang tia (giá đỡ tự cao lên theo L). */
export const PENDULUM_BEAM_HEIGHT_M = 0.1;

/** Chu kỳ dao động nhỏ T = 2π√(L/g) (s). */
export function pendulumPeriodSec(
  lengthM: number,
  g: number = PENDULUM_G,
): number {
  const safeL = Number.isFinite(lengthM) ? Math.max(0.001, lengthM) : PENDULUM_DEFAULT_LENGTH_M;
  const safeG = Number.isFinite(g) && g > 0 ? g : PENDULUM_G;
  return 2 * Math.PI * Math.sqrt(safeL / safeG);
}

/** Tần số góc tắt dần ω_d = √(g/L − β²) (rad/s). */
export function pendulumDampedAngularFreq(
  lengthM: number,
  g: number = PENDULUM_G,
  dampingPerSec: number = PENDULUM_DAMPING_PER_SEC,
): number {
  const safeL = Number.isFinite(lengthM) ? Math.max(0.001, lengthM) : PENDULUM_DEFAULT_LENGTH_M;
  const safeG = Number.isFinite(g) && g > 0 ? g : PENDULUM_G;
  const safeBeta = Number.isFinite(dampingPerSec) ? Math.max(0, dampingPerSec) : PENDULUM_DAMPING_PER_SEC;
  const w0Sq = safeG / safeL;
  return Math.sqrt(Math.max(0, w0Sq - safeBeta * safeBeta));
}

/** Kẹp chiều dài dây vào [0,20 m – 0,60 m], làm tròn 0,01 m. */
export function clampPendulumLength(lengthM: number): number {
  if (!Number.isFinite(lengthM)) return PENDULUM_DEFAULT_LENGTH_M;
  const clamped = Math.min(
    PENDULUM_MAX_LENGTH_M,
    Math.max(PENDULUM_MIN_LENGTH_M, lengthM),
  );
  return Math.round(clamped * 100) / 100;
}

export interface PendulumSwingState {
  lengthM: number;
  amplitudeRad: number;
  dampingPerSec: number;
  running: boolean;
  /** Thời điểm mô phỏng (giây) bắt đầu lần buông hiện tại. */
  startSimTimeSec: number;
}

export function createPendulumSwingState(
  lengthM: number = PENDULUM_DEFAULT_LENGTH_M,
  amplitudeRad: number = PENDULUM_DEFAULT_AMPLITUDE_RAD,
): PendulumSwingState {
  const safeAmp = Number.isFinite(amplitudeRad) ? amplitudeRad : PENDULUM_DEFAULT_AMPLITUDE_RAD;
  return {
    lengthM: clampPendulumLength(lengthM),
    amplitudeRad: safeAmp,
    dampingPerSec: PENDULUM_DAMPING_PER_SEC,
    running: true,
    startSimTimeSec: 0,
  };
}

/**
 * Góc lệch θ (rad) tại thời điểm mô phỏng — dương khi quả cầu lệch về
 * phía +X cục bộ. Đứng yên (running = false) thì θ = 0.
 */
export function pendulumAngleAt(
  state: PendulumSwingState,
  nowSimTimeSec: number,
): number {
  if (!state.running) return 0;
  const safeNow = Number.isFinite(nowSimTimeSec) ? nowSimTimeSec : 0;
  const safeStart = Number.isFinite(state.startSimTimeSec) ? state.startSimTimeSec : 0;
  const safeAmp = Number.isFinite(state.amplitudeRad) ? state.amplitudeRad : 0;
  const safeDamp = Number.isFinite(state.dampingPerSec) ? Math.max(0, state.dampingPerSec) : PENDULUM_DAMPING_PER_SEC;
  const t = Math.max(0, safeNow - safeStart);
  const wd = pendulumDampedAngularFreq(
    state.lengthM,
    PENDULUM_G,
    safeDamp,
  );
  return (
    safeAmp * Math.exp(-safeDamp * t) * Math.cos(wd * t)
  );
}

/** Độ lệch của quả cầu so với điểm treo (m): x = L·sinθ, y = −L·cosθ. */
export function pendulumBobOffset(
  lengthM: number,
  thetaRad: number,
): { x: number; y: number } {
  const safeL = Number.isFinite(lengthM) ? Math.max(0, lengthM) : PENDULUM_DEFAULT_LENGTH_M;
  const safeTheta = Number.isFinite(thetaRad) ? thetaRad : 0;
  return {
    x: safeL * Math.sin(safeTheta),
    y: -safeL * Math.cos(safeTheta),
  };
}

/** Vận tốc lớn nhất của quả cầu ở vị trí thấp nhất (m/s) — góc nhỏ. */
export function pendulumMaxSpeedMps(
  lengthM: number,
  amplitudeRad: number,
  g: number = PENDULUM_G,
): number {
  const safeL = Number.isFinite(lengthM) ? Math.max(0.001, lengthM) : PENDULUM_DEFAULT_LENGTH_M;
  const safeAmp = Number.isFinite(amplitudeRad) ? Math.abs(amplitudeRad) : 0;
  const safeG = Number.isFinite(g) && g > 0 ? g : PENDULUM_G;
  return safeL * safeAmp * Math.sqrt(safeG / safeL);
}

/**
 * Thời gian quả cầu chắn tia ước tính khi đu vuông góc với tia (s):
 * quãng đường chắn ≈ đường kính quả cầu, tốc độ ≈ tốc độ lớn nhất ở
 * đáy. Chỉ là ước tính để hiển thị — số đo thật do cổng quang đo.
 */
export function pendulumBlockedDurationEstimateSec(
  lengthM: number,
  amplitudeRad: number,
): number {
  const v = pendulumMaxSpeedMps(lengthM, amplitudeRad);
  return Number.isFinite(v) && v > 1e-6 ? PENDULUM_BOB_DIAMETER_M / v : 0;
}
