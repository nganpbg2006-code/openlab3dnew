/**
 * Đợt 3.11 — Engine thuần logic cho mạt sắt từ phổ (BANG-TONG-HOP Phần D2).
 *
 * NGUYÊN TẮC (theo đúng 6 quy tắc của Tran):
 * - KHÔNG còn đường cong/điểm đích sắp xếp sẵn. Hình từ phổ chỉ hình thành
 *   từ hướng của từng hạt mạt sau khi tính vector từ trường THẬT tại đúng
 *   vị trí của hạt đó (mô hình lưỡng cực 2 cực N–S, cùng mô hình với hàm
 *   computeBField3D* trong MagneticSpectrum3D.ts — engine này là nguồn
 *   chân lý duy nhất của mô hình từ trường đó, các hàm THREE chỉ là wrapper).
 * - 3 VÙNG theo |B| tại hạt (đo thực tế ở strength 1.0, mặt tấm):
 *     |B| >= B_CLING (40)     → vùng (i): trượt về cực gần nhất, dính ở đầu cực.
 *     B_INFLUENCE <= |B| < 40  → vùng (ii): xoay tại chỗ dọc B, rung nhẹ rồi dừng.
 *     |B| < B_INFLUENCE (4)   → vùng (iii): đứng yên hoàn toàn.
 *   |B| tại cực ≈ 105, cách cực 1,5 ≈ 44, 3 ≈ 15, 5 ≈ 5,4, góc tấm ≈ 1,9,
 *   giữa 2 cực ≈ 14. Vì ngưỡng đặt theo |B| nên tăng độ mạnh nam châm sẽ
 *   tự mở rộng 2 vùng trong, giảm độ mạnh thì thu hẹp lại — đúng vật lý.
 * - CẤM: không trượt ra xa (chỉ về phía cực gần nhất), không teleport
 *   (bước trượt mỗi khung ≤ 90% quãng còn lại tới cực), không đối xứng
 *   hoàn hảo (mỗi hạt có tốc độ xoay, biên độ rung, lệch góc cuối và bán
 *   kính bám riêng, ngẫu nhiên có hạt giống — seed cố định).
 * - CHỈ tính khi nam châm đã đặt xuống và DỪNG trên mặt phẳng: bộ theo dõi
 *   "đã đặt yên" (MagnetSettleTracker) chỉ kích hoạt sau SETTLE_DELAY_S
 *   đứng yên liên tục, và đóng băng toàn bộ sau SETTLE_WINDOW_S.
 * - Khi lấy nam châm đi: mạt giữ nguyên vị trí/hướng (engine trả về trạng
 *   thái không đổi, chỉ hạ pitch về 0).
 *
 * Module thuần TypeScript, không import THREE/DOM — chạy được bằng tsx.
 *
 * Đơn vị: hệ tọa độ cục bộ của tấm (1 đơn vị = 10 mm), x ∈ [-10, 10],
 * z ∈ [-7.5, 7.5], mặt tấm y = SHEET_TOP_Y. Các hằng số hình học PHẢI
 * khớp MagneticSpectrum3D.ts (MAGNET_LENGTH, SHEET_*...); test kiểm tra
 * trường của engine khớp hàm THREE tại các điểm ngẫu nhiên.
 */

// --- Hằng số hình học (khớp MagneticSpectrum3D.ts) ---
export const F311_MAGNET_LENGTH = 10.6;
export const F311_MAGNET_HEIGHT = 1.25;
export const F311_SHEET_WIDTH = 20.0;
export const F311_SHEET_DEPTH = 15.0;
export const F311_SHEET_TOP_Y = 0.22;
export const F311_MAGNET_CENTER_Y = 0.865;

/** Vị trí 2 cực dọc trục nam châm (từ tâm): ±44% chiều dài. */
export const F311_POLE_OFFSET = F311_MAGNET_LENGTH * 0.44;

/** Lưới 3×3 mô phỏng mặt cực hữu hạn (khớp computeBField3DAtMagnetPos). */
const F311_POLE_GRID_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-0.36, -0.48],
  [-0.36, 0.0],
  [-0.36, 0.48],
  [0.0, -0.48],
  [0.0, 0.0],
  [0.0, 0.48],
  [0.36, -0.48],
  [0.36, 0.0],
  [0.36, 0.48],
];
const F311_SOFTENING_SQ = 0.36;
const F311_FIELD_SCALE = 18.0;

// --- Ngưỡng 3 vùng (theo |B|, đo thực tế ở strength 1.0) ---
/** |B| >= ngưỡng này → vùng (i) bám cực. Bán kính bám ≈ 1,6 đơn vị. */
export const F311_B_CLING = 40;
/** |B| >= ngưỡng này → vùng (ii) xoay tại chỗ. Bán kính ảnh hưởng ≈ 5,5. */
export const F311_B_INFLUENCE = 4.0;

// --- Cổng "đặt yên" (Quy tắc 3) ---
/** Nam châm phải đứng yên liên tục từng này giây mới kích hoạt mạt. */
export const F311_SETTLE_DELAY_S = 0.35;
/** Sau khi kích hoạt, mạt chỉ phản ứng tối đa từng này giây rồi đóng băng. */
export const F311_SETTLE_WINDOW_S = 3.0;
/** Độ nâng tối đa vẫn coi là "đặt xuống" (đơn vị tấm). */
export const F311_LIFT_MAX = 0.35;
/** Lề ngang ngoài mép tấm vẫn coi là "đặt cạnh tấm" (đơn vị tấm). */
export const F311_SHEET_MARGIN = 1.5;
/** Ngưỡng coi là "đã di chuyển" khi so tư thế 2 khung liên tiếp. */
export const F311_POS_EPS = 0.06;
export const F311_ROT_EPS = 0.03;
export const F311_STRENGTH_EPS = 0.05;

// --- Tốc độ chuyển động ---
export const F311_MIN_SLIDE_SPEED = 0.8;
export const F311_MAX_SLIDE_SPEED = 3.5;
/** Hệ số tốc độ trượt theo |B| (đơn vị/s trên mỗi đơn vị |B|). */
export const F311_SLIDE_PER_B = 0.028;

export type FilingPolarity = 'S-N' | 'N-S';

export interface FilingMagnetPose {
  /** Tâm nam châm trong hệ tấm. */
  cx: number;
  cz: number;
  /** Cao độ tâm nam châm trong hệ tấm. */
  centerY: number;
  /**
   * Góc hướng trục S→N trong mặt tấm (rad, atan2(z, x)).
   * northAngle = 0 → N ở +X; = π → N ở −X (đảo cực).
   */
  northAngle: number;
  /** Hệ số độ mạnh (slider B₀, 0.5–1.5). */
  strength: number;
}

export interface FilingField {
  bx: number;
  by: number;
  bz: number;
  /** Độ lớn |B|. */
  mag: number;
  /** Góc trong mặt tấm của B (rad, atan2(bz, bx)). */
  angle: number;
}

/**
 * Vector từ trường THẬT tại (x, y, z) của nam châm thẳng lưỡng cực:
 * tổng đóng góp của 2 cực N (+q) và S (−q), mỗi cực trải trên lưới 3×3
 * mô phỏng mặt cực hữu hạn, suy giảm 1/r³, làm mềm r² + 0.36.
 * Cùng toán học với computeBField3DAtMagnetPos trong MagneticSpectrum3D.ts.
 */
export function computeFilingField(
  x: number,
  y: number,
  z: number,
  magnet: FilingMagnetPose,
): FilingField {
  const cosA = Math.cos(magnet.northAngle);
  const sinA = Math.sin(magnet.northAngle);
  // Trục nam châm (hướng S→N) và phương ngang vuông góc, trong mặt tấm.
  const ax = cosA;
  const az = sinA;
  const lx = (x - magnet.cx) * ax + (z - magnet.cz) * az;
  const lz = -(x - magnet.cx) * az + (z - magnet.cz) * ax;

  let bxL = 0;
  let by = 0;
  let bzL = 0;
  for (let p = 0; p < 2; p++) {
    // p = 0 → cực N ở +poleOffset, p = 1 → cực S ở −poleOffset.
    const poleLx = p === 0 ? F311_POLE_OFFSET : -F311_POLE_OFFSET;
    const sign = p === 0 ? 1 : -1;
    for (let g = 0; g < F311_POLE_GRID_OFFSETS.length; g++) {
      const [oy, oz] = F311_POLE_GRID_OFFSETS[g];
      const py = magnet.centerY + oy;
      const pz = oz;
      const dx = lx - poleLx;
      const dy = y - py;
      const dz = lz - pz;
      const rSq = dx * dx + dy * dy + dz * dz + F311_SOFTENING_SQ;
      const invR3 = 1.0 / (rSq * Math.sqrt(rSq));
      bxL += sign * dx * invR3;
      by += sign * dy * invR3;
      bzL += sign * dz * invR3;
    }
  }
  const scale = F311_FIELD_SCALE * magnet.strength;
  // Quay vector B từ hệ cục bộ về hệ tấm.
  const bx = bxL * ax - bzL * az;
  const bz = bxL * az + bzL * ax;
  const bxS = bx * scale;
  const byS = by * scale;
  const bzS = bz * scale;
  return {
    bx: bxS,
    by: byS,
    bz: bzS,
    mag: Math.hypot(bxS, byS, bzS),
    angle: Math.atan2(bzS, bxS),
  };
}

/** Vị trí 2 cực chiếu xuống mặt tấm (dùng làm đích trượt của vùng (i)). */
export function filingPolePositions(magnet: FilingMagnetPose): {
  north: { x: number; z: number };
  south: { x: number; z: number };
} {
  const cosA = Math.cos(magnet.northAngle);
  const sinA = Math.sin(magnet.northAngle);
  return {
    north: {
      x: magnet.cx + F311_POLE_OFFSET * cosA,
      z: magnet.cz + F311_POLE_OFFSET * sinA,
    },
    south: {
      x: magnet.cx - F311_POLE_OFFSET * cosA,
      z: magnet.cz - F311_POLE_OFFSET * sinA,
    },
  };
}

export type FilingZone = 'cling' | 'rotate' | 'still';

/** Phân vùng theo |B| tại hạt. */
export function filingZoneAt(bMag: number): FilingZone {
  if (bMag >= F311_B_CLING) return 'cling';
  if (bMag >= F311_B_INFLUENCE) return 'rotate';
  return 'still';
}

export interface FilingState {
  x: number;
  z: number;
  /** Góc trục dài của hạt trong mặt tấm (rad). */
  angle: number;
  /** Độ nghiêng (pitch) khỏi mặt tấm (rad). */
  pitch: number;
}

/**
 * Tham số riêng của từng hạt (ngẫu nhiên có hạt giống — seed cố định):
 * xoay không đều, rung khác nhau, lệch góc cuối khác nhau, bán kính bám
 * khác nhau → không bao giờ sắp xếp đối xứng hoàn hảo.
 */
export interface FilingParams {
  /** Hệ số tốc độ xoay (0–1) → tốc độ góc 1.8–3.6 rad/s. */
  rotRateNorm: number;
  /** Pha rung. */
  wobblePhase: number;
  /** Biên độ rung ban đầu (rad). */
  wobbleAmp: number;
  /** Lệch góc cuối so với hướng B (rad) — hạt không thẳng hàng tuyệt đối. */
  alignJitter: number;
  /** Khoảng cách tới cực thì dừng và dính (đơn vị tấm). */
  captureRadius: number;
  /** Hệ số tốc độ trượt (0.8–1.3). */
  slideSpeed: number;
}

/** Tạo tham số ngẫu nhiên cho 1 hạt từ hàm rand() ∈ [0, 1). */
export function randomFilingParams(rand: () => number): FilingParams {
  return {
    rotRateNorm: rand(),
    wobblePhase: rand() * Math.PI * 2,
    wobbleAmp: 0.05 + rand() * 0.17,
    alignJitter: (rand() - 0.5) * 0.12,
    captureRadius: 0.35 + rand() * 0.8,
    slideSpeed: 0.8 + rand() * 0.5,
  };
}

function wrapAnglePi(a: number): number {
  let v = a % Math.PI;
  if (v > Math.PI * 0.5) v -= Math.PI;
  if (v < -Math.PI * 0.5) v += Math.PI;
  return v;
}

/**
 * Một bước chuyển động của 1 hạt mạt.
 * - magnet = null (nam châm chưa đặt yên / đã lấy đi): vị trí + góc GIỮ
 *   NGUYÊN, chỉ hạ pitch về 0 (mạt nằm phẳng lại).
 * - Vùng (i): trượt thẳng về cực gần nhất, tốc độ ∝ |B|, mỗi bước ≤ 90%
 *   quãng còn lại (không vượt qua cực, không teleport); tới bán kính bám
 *   thì dừng và chỉ còn xoay theo B.
 * - Vùng (ii): KHÔNG dịch chuyển vị trí; chỉ xoay tại chỗ về hướng B
 *   (mod π, vì hạt là kim hai đầu), cộng rung tắt dần, rồi dừng.
 * - Vùng (iii): không đổi gì cả.
 * - activeTime: thời gian từ lúc nam châm đặt yên (dùng để tắt rung và
 *   đóng băng sau SETTLE_WINDOW_S — hàm gọi phải tự ngừng gọi khi hết
 *   cửa sổ; hàm này cũng tự trả về trạng thái không đổi khi quá cửa sổ).
 */
export function stepFiling311(
  state: FilingState,
  params: FilingParams,
  magnet: FilingMagnetPose | null,
  activeTime: number,
  dt: number,
): FilingState {
  const dtC = Math.min(Math.max(dt, 0.001), 0.06);
  if (!magnet || activeTime >= F311_SETTLE_WINDOW_S) {
    // Nam châm chưa kích hoạt / đã lấy đi / hết cửa sổ: đóng băng.
    // Chỉ hạ pitch về mặt phẳng (mạt không còn bị từ trường nâng lên).
    const pitch = state.pitch + (0 - state.pitch) * (1 - Math.exp(-6.5 * dtC));
    return { x: state.x, z: state.z, angle: state.angle, pitch };
  }

  const field = computeFilingField(
    state.x,
    F311_SHEET_TOP_Y,
    state.z,
    magnet,
  );
  const zone = filingZoneAt(field.mag);

  if (zone === 'still') {
    const pitch = state.pitch + (0 - state.pitch) * (1 - Math.exp(-6.5 * dtC));
    return { x: state.x, z: state.z, angle: state.angle, pitch };
  }

  // Pitch tự nhiên theo thành phần dọc của B (mạt gần cực hơi dựng lên),
  // tắt dần khi xa cực; chỉ là nghiêng thị giác, hạt vẫn nằm trên mặt tấm.
  const bHoriz = Math.hypot(field.bx, field.bz) + 1e-4;
  const naturalPitch = Math.atan2(field.by, bHoriz) * 0.55;
  const pitch = state.pitch + (naturalPitch - state.pitch) * (1 - Math.exp(-4.5 * dtC));

  if (zone === 'rotate') {
    // Xoay tại chỗ — KHÔNG đổi x/z.
    const wobble =
      params.wobbleAmp *
      Math.exp(-activeTime / 0.9) *
      Math.sin(params.wobblePhase + activeTime * 8.0);
    const targetAngle = field.angle + params.alignJitter + wobble;
    const diff = wrapAnglePi(targetAngle - state.angle);
    const angLambda = 1.8 + 1.8 * params.rotRateNorm;
    const angle = state.angle + diff * (1 - Math.exp(-angLambda * dtC));
    return { x: state.x, z: state.z, angle, pitch };
  }

  // Vùng (i): trượt về cực gần nhất.
  const poles = filingPolePositions(magnet);
  const dN = Math.hypot(state.x - poles.north.x, state.z - poles.north.z);
  const dS = Math.hypot(state.x - poles.south.x, state.z - poles.south.z);
  const nearest = dN <= dS ? poles.north : poles.south;
  const dist = Math.min(dN, dS);
  if (dist <= params.captureRadius) {
    // Đã dính ở đầu cực: không trượt nữa, chỉ xoay theo B tại chỗ.
    const wobble =
      params.wobbleAmp *
      Math.exp(-activeTime / 0.9) *
      Math.sin(params.wobblePhase + activeTime * 8.0);
    const targetAngle = field.angle + params.alignJitter + wobble;
    const diff = wrapAnglePi(targetAngle - state.angle);
    const angLambda = 1.8 + 1.8 * params.rotRateNorm;
    const angle = state.angle + diff * (1 - Math.exp(-angLambda * dtC));
    return { x: state.x, z: state.z, angle, pitch };
  }
  const speed = Math.min(
    F311_MAX_SLIDE_SPEED,
    Math.max(F311_MIN_SLIDE_SPEED, F311_SLIDE_PER_B * field.mag * params.slideSpeed),
  );
  // Không bao giờ vượt qua cực: mỗi bước tối đa 90% quãng còn lại.
  const step = Math.min(speed * dtC, dist * 0.9);
  const nx = (nearest.x - state.x) / dist;
  const nz = (nearest.z - state.z) / dist;
  const x = state.x + nx * step;
  const z = state.z + nz * step;
  // Vừa trượt vừa xoay dần về hướng B.
  const diff = wrapAnglePi(field.angle + params.alignJitter - state.angle);
  const angLambda = 1.8 + 1.8 * params.rotRateNorm;
  const angle = state.angle + diff * (1 - Math.exp(-angLambda * dtC));
  return { x, z, angle, pitch };
}

// ============================================================================
// Bộ theo dõi "nam châm đã đặt yên" (Quy tắc 3)
// ============================================================================

export interface MagnetPoseInput {
  /** Tâm nam châm trong hệ tấm. */
  x: number;
  z: number;
  /** Độ nâng đáy nam châm khỏi mặt đặt (đơn vị tấm). */
  lift: number;
  /** Góc yaw của trục S→N (rad). */
  rotY: number;
  strength: number;
  polarity: FilingPolarity;
  /** Tâm nam châm có nằm trong/lân cận mép tấm không. */
  inRange: boolean;
}

export interface MagnetSettleTracker {
  hasPose: boolean;
  lastX: number;
  lastZ: number;
  lastLift: number;
  lastRotY: number;
  lastStrength: number;
  lastPolarity: FilingPolarity;
  /** Số giây đứng yên liên tục. */
  stillTime: number;
  /** Số giây từ lúc kích hoạt mạt (0 khi chưa kích hoạt). */
  activeTime: number;
  /** Mạt có đang được tính toán không. */
  active: boolean;
}

export function createMagnetSettleTracker(): MagnetSettleTracker {
  return {
    hasPose: false,
    lastX: 0,
    lastZ: 0,
    lastLift: 0,
    lastRotY: 0,
    lastStrength: 1,
    lastPolarity: 'S-N',
    stillTime: 0,
    activeTime: 0,
    active: false,
  };
}

export function resetMagnetSettleTracker(t: MagnetSettleTracker): void {
  t.stillTime = 0;
  t.activeTime = 0;
  t.active = false;
}

function angleDiffWrapped(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/**
 * Cập nhật bộ theo dõi theo tư thế nam châm ở khung hiện tại.
 * - Không có nam châm / ngoài tấm / đang nâng cao / đang di chuyển:
 *   chưa kích hoạt, mạt đóng băng.
 * - Đứng yên liên tục ≥ SETTLE_DELAY_S: kích hoạt; activeTime đếm lên.
 * - Hết SETTLE_WINDOW_S: tự đóng băng (active = false) cho tới khi tư
 *   thế thay đổi rồi đặt yên lại.
 */
export function updateMagnetSettleTracker(
  t: MagnetSettleTracker,
  pose: MagnetPoseInput | null,
  dt: number,
): { active: boolean; activeTime: number } {
  const dtC = Math.min(Math.max(dt, 0.001), 0.06);
  if (!pose || !pose.inRange || pose.lift > F311_LIFT_MAX) {
    t.hasPose = false;
    t.stillTime = 0;
    t.activeTime = 0;
    t.active = false;
    return { active: false, activeTime: 0 };
  }
  const moved =
    !t.hasPose ||
    Math.hypot(pose.x - t.lastX, pose.z - t.lastZ) > F311_POS_EPS ||
    angleDiffWrapped(pose.rotY, t.lastRotY) > F311_ROT_EPS ||
    Math.abs(pose.strength - t.lastStrength) > F311_STRENGTH_EPS ||
    pose.polarity !== t.lastPolarity ||
    Math.abs(pose.lift - t.lastLift) > F311_POS_EPS;
  if (moved) {
    t.hasPose = true;
    t.lastX = pose.x;
    t.lastZ = pose.z;
    t.lastLift = pose.lift;
    t.lastRotY = pose.rotY;
    t.lastStrength = pose.strength;
    t.lastPolarity = pose.polarity;
    t.stillTime = 0;
    t.activeTime = 0;
    t.active = false;
    return { active: false, activeTime: 0 };
  }
  t.stillTime += dtC;
  if (t.stillTime < F311_SETTLE_DELAY_S) {
    t.active = false;
    t.activeTime = 0;
    return { active: false, activeTime: 0 };
  }
  t.activeTime += dtC;
  if (t.activeTime >= F311_SETTLE_WINDOW_S) {
    t.active = false;
    return { active: false, activeTime: t.activeTime };
  }
  t.active = true;
  return { active: true, activeTime: t.activeTime };
}

// ============================================================================
// Gõ nhẹ (tap): xáo trộn nhỏ rồi để mạt tự sắp lại theo từ trường (nếu có)
// ============================================================================

/**
 * Rung nhẹ các hạt quanh điểm gõ: lệch vị trí tối đa 0,12 đơn vị và góc
 * tối đa 0,25 rad ngay tại điểm gõ, giảm dần theo khoảng cách. Đột biến
 * nhưng nhỏ — không teleport, không văng hạt ra xa.
 */
export function applyTapJitter311(
  xs: Float32Array,
  zs: Float32Array,
  angles: Float32Array,
  count: number,
  impactX: number,
  impactZ: number,
  rand: () => number,
): void {
  for (let i = 0; i < count; i++) {
    const d = Math.hypot(xs[i] - impactX, zs[i] - impactZ);
    const falloff = 1 / (1 + d * 0.55);
    const jx = (rand() - 0.5) * 0.24 * falloff;
    const jz = (rand() - 0.5) * 0.24 * falloff;
    xs[i] = Math.max(-F311_SHEET_WIDTH * 0.46, Math.min(F311_SHEET_WIDTH * 0.46, xs[i] + jx));
    zs[i] = Math.max(-F311_SHEET_DEPTH * 0.45, Math.min(F311_SHEET_DEPTH * 0.45, zs[i] + jz));
    angles[i] += (rand() - 0.5) * 0.5 * falloff;
  }
}
