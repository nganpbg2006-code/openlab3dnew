import * as THREE from 'three';
import {
  ExternalBarMagnetInput,
  MAGNET_HEIGHT,
  MAGNET_LENGTH,
  MAGNET_WIDTH,
  MAGNETIC_WORLD_SCALE,
} from './quang-pho-tu-3d';

/**
 * OPENLAB 3D — HỆ THỐNG TƯƠNG TÁC TỪ 4 CỰC & ĐƯỜNG SỨC TỪ 3D THỜI GIAN THỰC
 * Dành cho Thanh Nam Châm Thẳng 3D (`bar-magnet-3d`):
 *
 * 1. Vật lí tương tác từ 4 cực (N1, S1 ↔ N2, S2) mượt 60 FPS:
 *    - Tính đầy đủ lực Coulomb từ 4 cặp cực (tỉ lệ nghịch bình phương khoảng cách) và mô-men quay τ_y.
 *    - Cùng cực (N–N / S–S): lực đẩy tức thì làm thanh còn lại trượt lùi ra xa hoặc xoay né nếu lệch tâm;
 *      khi thả tay ở khoảng cách gần, hai thanh tự bật đẩy tách xa nhau, không bao giờ dính sát hay đâm xuyên.
 *    - Khác cực (N–S): lực hút kéo hai thanh tự trượt lại và hút dính khít đầu cực với nhau.
 *    - Chặn xuyên vật thể tuyệt đối bằng Box3 broadphase + 2D OBB Separating Axis Theorem (SAT).
 *    - Hiệu ứng trực quan đẩy nhau: 2 mũi tên đỏ nhỏ `← Đẩy →` & vòng sóng đẩy tại khe giữa 2 cực.
 *
 * 2. Đường sức từ 3D thời gian thực (RK2 streamline tracer, 2 draw calls duy nhất):
 *    - Vẽ đường cong phát sáng mảnh màu xanh cyan/trắng bao quanh từng nam châm với mũi tên N → S chuẩn SGK.
 *    - Khi đưa 2 nam châm lại gần: khác cực (N–S) đường sức nối liền trực tiếp;
 *      cùng cực (N–N / S–S) đường sức ở khoảng giữa uốn cong dạt né ra hai bên tạo vùng trống trung hòa.
 */

// ============================================================================
// 1. EXACT PHYSICAL CONSTANTS FOR `bar-magnet-3d` (SI METERS)
// ============================================================================

export const BAR_MAGNET_LENGTH_M = MAGNET_LENGTH * MAGNETIC_WORLD_SCALE; // 0.159 m
export const BAR_MAGNET_HALF_LEN_M = BAR_MAGNET_LENGTH_M * 0.5; // 0.0795 m
export const BAR_MAGNET_WIDTH_M = MAGNET_WIDTH * MAGNETIC_WORLD_SCALE; // 0.02325 m
export const BAR_MAGNET_HALF_WIDTH_M = BAR_MAGNET_WIDTH_M * 0.5; // 0.011625 m
export const BAR_MAGNET_HEIGHT_M = MAGNET_HEIGHT * MAGNETIC_WORLD_SCALE; // 0.01875 m

/** Khoảng cách từ tâm thanh nam châm tới hai cực từ hiệu dụng N / S (m). */
export const BAR_MAGNET_POLE_OFFSET_M = 0.068;

/** Khoảng hở tiếp xúc khít tối thiểu khi hút dính N–S (0.6 mm chống chồng mặt Z-fighting). */
const CONTACT_GAP_M = 0.0006;
const OBB_HALF_LEN_M = BAR_MAGNET_HALF_LEN_M + CONTACT_GAP_M * 0.5;
const OBB_HALF_WIDTH_M = BAR_MAGNET_HALF_WIDTH_M + CONTACT_GAP_M * 0.5;

/** Bán kính tương tác từ hiệu quả giữa các thanh nam châm trên bàn (m). */
export const MAGNET_INTERACTION_CUTOFF_M = 0.52;
const POLE_SOFTENING_M = 0.024;
/** Hằng số cường độ lực từ hiệu chuẩn cho phản hồi trượt đẩy/hút cực rõ và mượt trên mặt bàn. */
const POLE_FORCE_CONST = 0.0052;
/** Hằng số mô-men quay hiệu chuẩn giúp thanh nam châm xoay né mượt khi đẩy lệch tâm. */
const MAGNET_INERTIA_EFF = 0.0028;

/** Ngưỡng ma sát nghỉ & hệ số cản ma sát trượt trên mặt bàn thí nghiệm. */
const BENCH_STATIC_FORCE_THRESHOLD = 0.095;
const BENCH_STATIC_TORQUE_THRESHOLD = 0.0055;
const LINEAR_DRAG_RATE = 7.4;
const ANGULAR_DRAG_RATE = 8.2;
const MAX_LINEAR_SPEED_MPS = 1.45;
const MAX_ANGULAR_SPEED_RADPS = 7.5;

// ============================================================================
// 2. RIGID-BODY STATE & PAIR INTERACTION TYPES
// ============================================================================

export interface BarMagnetBodyState {
  instanceId: string;
  x: number;
  y: number;
  z: number;
  /** Góc quay của thân thanh nam châm `obj.rotation.y` (rad). */
  rotY: number;
  /** Hướng cực Bắc thực tế trong mặt phẳng ngang (đã tính cả `polarityWrapper`). */
  northDirX: number;
  northDirZ: number;
  /** +1 nếu `polarity === 'S-N'`, -1 nếu `polarity === 'N-S'`. */
  polaritySign: 1 | -1;
  strength: number;
  vx: number;
  vz: number;
  omega: number;
  isDragged: boolean;
  physicsActive: boolean;
  /** Đã dừng hẳn sau chuyển động và cần đồng bộ vị trí lên React state. */
  needsPersist: boolean;
}

export interface RepulsionEvent {
  midX: number;
  midY: number;
  midZ: number;
  /** Vectơ đơn vị dọc trục đẩy từ cực B sang cực A. */
  dirX: number;
  dirZ: number;
  /** Cường độ hiển thị [0..1]. */
  intensity: number;
  poleGapM: number;
}

export interface MagnetPairInteractionSummary {
  /** Tổng số sự kiện đẩy cùng cực đang diễn ra mạnh. */
  repulsionEvents: RepulsionEvent[];
  /** Có thanh nào đang chuyển động do lực từ hay không. */
  anyMoving: boolean;
  /** Các thanh vừa di chuyển hoặc thay đổi vị trí trong bước hiện tại. */
  movedIds: string[];
  /** Các thanh vừa dừng hẳn và cần commit về React transform. */
  settledIds: string[];
}

export interface BenchClampBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// ============================================================================
// 3. PURE 4-POLE MAGNETIC FORCE, TORQUE & OBB COLLISION PHYSICS
// ============================================================================

export interface FourPolePairForce {
  /** Lực tác dụng lên thanh A (N tương đương trong đơn vị mô phỏng). */
  fxA: number;
  fzA: number;
  /** Mô-men quay quanh +Y tác dụng lên thanh A. */
  tauA: number;
  /** Mô-men quay quanh +Y tác dụng lên thanh B. */
  tauB: number;
  /** Cặp cực gần nhất là cùng cực (đẩy) hay khác cực (hút). */
  closestIsRepulsive: boolean;
  /** Khoảng cách ngắn nhất giữa 2 trong 4 đầu cực (m). */
  closestPoleDistM: number;
  /** Tọa độ trung điểm giữa 2 cực gần nhất (dùng đặt hiệu ứng `← Đẩy →`). */
  closestMidX: number;
  closestMidZ: number;
  /** Hướng từ cực gần nhất của B sang cực gần nhất của A. */
  closestDirX: number;
  closestDirZ: number;
}

/**
 * Tính chính xác lực từ và mô-men quay giữa 4 cực (N1, S1) của thanh A và (N2, S2) của thanh B.
 * - Cùng cực (`N–N`, `S–S`): lực đẩy dọc theo (pA - pB) làm 2 thanh đẩy trượt xa nhau hoặc xoay lệch né.
 * - Khác cực (`N–S`): lực hút dọc theo (pB - pA) kéo 2 thanh lại gần và hút dính khít đầu cực.
 */
export function computeFourPolePairInteraction(
  a: Pick<BarMagnetBodyState, 'x' | 'y' | 'z' | 'northDirX' | 'northDirZ' | 'strength'>,
  b: Pick<BarMagnetBodyState, 'x' | 'y' | 'z' | 'northDirX' | 'northDirZ' | 'strength'>,
): FourPolePairForce {
  const zero: FourPolePairForce = {
    fxA: 0,
    fzA: 0,
    tauA: 0,
    tauB: 0,
    closestIsRepulsive: false,
    closestPoleDistM: Infinity,
    closestMidX: (a.x + b.x) * 0.5,
    closestMidZ: (a.z + b.z) * 0.5,
    closestDirX: 1,
    closestDirZ: 0,
  };

  // Bỏ qua nếu một thanh đang nhấc quá cao so với thanh kia (> 9 cm)
  if (Math.abs(a.y - b.y) > 0.09) return zero;

  const centerDist = Math.hypot(a.x - b.x, a.z - b.z);
  if (centerDist > MAGNET_INTERACTION_CUTOFF_M + BAR_MAGNET_LENGTH_M) {
    return zero;
  }

  // Cánh tay đòn cực N của A và B
  const aArmX = a.northDirX * BAR_MAGNET_POLE_OFFSET_M;
  const aArmZ = a.northDirZ * BAR_MAGNET_POLE_OFFSET_M;
  const bArmX = b.northDirX * BAR_MAGNET_POLE_OFFSET_M;
  const bArmZ = b.northDirZ * BAR_MAGNET_POLE_OFFSET_M;

  // 2 cực của A: [N (+1), S (-1)]
  const aPolesX = [a.x + aArmX, a.x - aArmX];
  const aPolesZ = [a.z + aArmZ, a.z - aArmZ];
  const aArmsX = [aArmX, -aArmX];
  const aArmsZ = [aArmZ, -aArmZ];
  const aSigns = [1, -1];

  // 2 cực của B: [N (+1), S (-1)]
  const bPolesX = [b.x + bArmX, b.x - bArmX];
  const bPolesZ = [b.z + bArmZ, b.z - bArmZ];
  const bArmsX = [bArmX, -bArmX];
  const bArmsZ = [bArmZ, -bArmZ];
  const bSigns = [1, -1];

  let fxA = 0;
  let fzA = 0;
  let tauA = 0;
  let tauB = 0;

  let closestDist = Infinity;
  let closestRepulsive = false;
  let closestMidX = (a.x + b.x) * 0.5;
  let closestMidZ = (a.z + b.z) * 0.5;
  let closestDirX = 1;
  let closestDirZ = 0;

  const strengthProd = Math.max(0.25, a.strength) * Math.max(0.25, b.strength);

  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const dx = aPolesX[i] - bPolesX[j];
      const dz = aPolesZ[i] - bPolesZ[j];
      const rawDist = Math.hypot(dx, dz);

      const signProd = aSigns[i] * bSigns[j]; // +1 = cùng cực (đẩy), -1 = khác cực (hút)
      if (rawDist < closestDist) {
        closestDist = rawDist;
        closestRepulsive = signProd > 0;
        closestMidX = (aPolesX[i] + bPolesX[j]) * 0.5;
        closestMidZ = (aPolesZ[i] + bPolesZ[j]) * 0.5;
        if (rawDist > 1e-5) {
          closestDirX = dx / rawDist;
          closestDirZ = dz / rawDist;
        } else {
          const cLen = Math.hypot(a.x - b.x, a.z - b.z);
          closestDirX = cLen > 1e-5 ? (a.x - b.x) / cLen : 1;
          closestDirZ = cLen > 1e-5 ? (a.z - b.z) / cLen : 0;
        }
      }

      if (rawDist >= MAGNET_INTERACTION_CUTOFF_M) continue;

      // Cửa sổ tắt mượt về 0 ở rìa bán kính tương tác
      const u = rawDist / MAGNET_INTERACTION_CUTOFF_M;
      const smoothWindow = (1 - u * u) * (1 - u * u);

      const r2 = rawDist * rawDist + POLE_SOFTENING_M * POLE_SOFTENING_M;
      const invR = 1 / Math.sqrt(r2);
      const dirX = rawDist > 1e-5 ? dx / rawDist : closestDirX;
      const dirZ = rawDist > 1e-5 ? dz / rawDist : closestDirZ;

      // Tăng độ rõ rệt của lực đẩy cùng cực ở khoảng cách gần (đẩy trượt dứt khoát như thực tế)
      const nearBoost =
        signProd > 0 && rawDist < 0.22
          ? 1.45
          : signProd < 0 && rawDist < 0.16
            ? 1.15
            : 1.0;

      const fMag =
        (POLE_FORCE_CONST * strengthProd * signProd * nearBoost * smoothWindow) /
        r2;
      // Dùng dir hướng chính xác (nhân thêm rawDist*invR để tránh giật khi rawDist → 0)
      const fpx = fMag * dirX * (rawDist > 0.002 ? 1 : rawDist * invR * 25);
      const fpz = fMag * dirZ * (rawDist > 0.002 ? 1 : rawDist * invR * 25);

      fxA += fpx;
      fzA += fpz;

      // Mô-men quay quanh trục +Y: τ_y = (r × F)_y = r_z * F_x - r_x * F_z
      tauA += aArmsZ[i] * fpx - aArmsX[i] * fpz;
      tauB += bArmsZ[j] * -fpx - bArmsX[j] * -fpz;
    }
  }

  return {
    fxA,
    fzA,
    tauA,
    tauB,
    closestIsRepulsive: closestRepulsive,
    closestPoleDistM: closestDist,
    closestMidX,
    closestMidZ,
    closestDirX,
    closestDirZ,
  };
}

/**
 * Kiểm tra & tính vectơ tách chồng lấn tối thiểu (MTV) giữa 2 thanh nam châm 3D
 * dùng kết hợp `THREE.Box3` broadphase và 2D Oriented Bounding Box (OBB SAT) trong mặt phẳng XZ.
 * Trả về `null` nếu không chạm/xuyên; ngược lại trả về độ xuyên `overlap` và pháp tuyến đẩy `nx, nz` (từ B sang A).
 */
export function computeMagnetObbOverlap(
  a: Pick<BarMagnetBodyState, 'x' | 'y' | 'z' | 'northDirX' | 'northDirZ'>,
  b: Pick<BarMagnetBodyState, 'x' | 'y' | 'z' | 'northDirX' | 'northDirZ'>,
): { overlap: number; nx: number; nz: number } | null {
  // 1. Box3 broadphase theo chiều cao Y và bán kính bao tròn nhanh
  if (Math.abs(a.y - b.y) > BAR_MAGNET_HEIGHT_M * 1.15) return null;
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const maxReach = BAR_MAGNET_LENGTH_M + BAR_MAGNET_WIDTH_M;
  if (dx * dx + dz * dz > maxReach * maxReach) return null;

  // 2. Hệ trục cục bộ 2D của A và B
  const axX = a.northDirX;
  const axZ = a.northDirZ;
  const ayX = -axZ;
  const ayZ = axX;

  const bxX = b.northDirX;
  const bxZ = b.northDirZ;
  const byX = -bxZ;
  const byZ = bxX;

  const axesX = [axX, ayX, bxX, byX];
  const axesZ = [axZ, ayZ, bxZ, byZ];

  let minOverlap = Infinity;
  let bestNx = 1;
  let bestNz = 0;

  for (let k = 0; k < 4; k++) {
    const lx = axesX[k];
    const lz = axesZ[k];

    const projA =
      Math.abs(axX * lx + axZ * lz) * OBB_HALF_LEN_M +
      Math.abs(ayX * lx + ayZ * lz) * OBB_HALF_WIDTH_M;
    const projB =
      Math.abs(bxX * lx + bxZ * lz) * OBB_HALF_LEN_M +
      Math.abs(byX * lx + byZ * lz) * OBB_HALF_WIDTH_M;
    const dist = Math.abs(dx * lx + dz * lz);

    const overlap = projA + projB - dist;
    if (overlap <= 0) {
      return null; // Có trục phân tách → KHÔNG xuyên nhau
    }
    if (overlap < minOverlap) {
      minOverlap = overlap;
      // Hướng pháp tuyến từ B → A
      const sign = dx * lx + dz * lz >= 0 ? 1 : -1;
      bestNx = lx * sign;
      bestNz = lz * sign;
    }
  }

  return { overlap: minOverlap, nx: bestNx, nz: bestNz };
}

/**
 * Tích phân 1 bước vật lí tương tác từ 4 cực + ma sát mặt bàn + chống xuyên OBB/Box3
 * cho toàn bộ danh sách thanh nam châm đang có trên bàn (mượt 60 FPS).
 */
export function stepBarMagnetInteractionPhysics(
  bodies: BarMagnetBodyState[],
  dtRaw: number,
  bounds: BenchClampBounds,
): MagnetPairInteractionSummary {
  const repulsionEvents: RepulsionEvent[] = [];
  const movedIds: string[] = [];
  const settledIds: string[] = [];

  if (bodies.length < 2) {
    // Nếu chỉ còn 1 thanh đang trôi vận tốc dư thì hãm ma sát dừng êm
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.04);
    let anyMoving = false;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.isDragged) {
        b.vx = 0;
        b.vz = 0;
        b.omega = 0;
        b.physicsActive = false;
        continue;
      }
      const speed = Math.hypot(b.vx, b.vz);
      if (speed > 0.002 || Math.abs(b.omega) > 0.006) {
        const damp = Math.exp(-LINEAR_DRAG_RATE * dt);
        b.vx *= damp;
        b.vz *= damp;
        b.omega *= Math.exp(-ANGULAR_DRAG_RATE * dt);
        b.x = THREE.MathUtils.clamp(b.x + b.vx * dt, bounds.minX, bounds.maxX);
        b.z = THREE.MathUtils.clamp(b.z + b.vz * dt, bounds.minZ, bounds.maxZ);
        b.rotY += b.omega * dt;
        updateNorthDirFromRotY(b);
        b.physicsActive = true;
        anyMoving = true;
        movedIds.push(b.instanceId);
      } else if (b.physicsActive) {
        b.vx = 0;
        b.vz = 0;
        b.omega = 0;
        b.physicsActive = false;
        b.needsPersist = true;
        settledIds.push(b.instanceId);
      }
    }
    return { repulsionEvents, anyMoving, movedIds, settledIds };
  }

  const dt = Math.min(Math.max(dtRaw, 0.001), 0.04);
  const subSteps = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / subSteps;

  const n = bodies.length;
  const fx = new Float64Array(n);
  const fz = new Float64Array(n);
  const tau = new Float64Array(n);
  const startX = new Float64Array(n);
  const startZ = new Float64Array(n);
  const startRotY = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    startX[i] = bodies[i].x;
    startZ[i] = bodies[i].z;
    startRotY[i] = bodies[i].rotY;
  }

  for (let step = 0; step < subSteps; step++) {
    fx.fill(0);
    fz.fill(0);
    tau.fill(0);

    // 1. Tính lực & mô-men 4 cực cho mọi cặp (i, j)
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const pair = computeFourPolePairInteraction(a, b);

        fx[i] += pair.fxA;
        fz[i] += pair.fzA;
        tau[i] += pair.tauA;

        fx[j] -= pair.fxA;
        fz[j] -= pair.fzA;
        tau[j] += pair.tauB;

        // Ghi nhận sự kiện đẩy cùng cực ở bước cuối để dựng hiệu ứng `← Đẩy →`
        if (
          step === subSteps - 1 &&
          pair.closestIsRepulsive &&
          pair.closestPoleDistM < 0.19
        ) {
          const intensity = THREE.MathUtils.clamp(
            1 - (pair.closestPoleDistM - 0.025) / 0.165,
            0,
            1,
          );
          if (intensity > 0.08) {
            repulsionEvents.push({
              midX: pair.closestMidX,
              midY: Math.max(a.y, b.y) + BAR_MAGNET_HEIGHT_M * 0.55,
              midZ: pair.closestMidZ,
              dirX: pair.closestDirX,
              dirZ: pair.closestDirZ,
              intensity,
              poleGapM: pair.closestPoleDistM,
            });
          }
        }
      }
    }

    // 2. Tích phân vận tốc & vị trí cho các thanh KHÔNG đang bị người dùng cầm kéo
    const linDamp = Math.exp(-LINEAR_DRAG_RATE * h);
    const angDamp = Math.exp(-ANGULAR_DRAG_RATE * h);

    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.isDragged) {
        b.vx = 0;
        b.vz = 0;
        b.omega = 0;
        continue;
      }

      const speed = Math.hypot(b.vx, b.vz);
      const fMag = Math.hypot(fx[i], fz[i]);
      if (speed > 0.004 || fMag > BENCH_STATIC_FORCE_THRESHOLD) {
        // Trừ lực ma sát nghỉ mượt để thanh đứng yên hoàn toàn khi xa nam châm khác
        const effScale =
          fMag > 1e-6
            ? Math.max(0, fMag - BENCH_STATIC_FORCE_THRESHOLD * 0.55) / fMag
            : 0;
        b.vx = (b.vx + fx[i] * effScale * h) * linDamp;
        b.vz = (b.vz + fz[i] * effScale * h) * linDamp;

        const nextSpeed = Math.hypot(b.vx, b.vz);
        if (nextSpeed > MAX_LINEAR_SPEED_MPS) {
          const s = MAX_LINEAR_SPEED_MPS / nextSpeed;
          b.vx *= s;
          b.vz *= s;
        }
        b.x = THREE.MathUtils.clamp(b.x + b.vx * h, bounds.minX, bounds.maxX);
        b.z = THREE.MathUtils.clamp(b.z + b.vz * h, bounds.minZ, bounds.maxZ);
      } else {
        b.vx = 0;
        b.vz = 0;
      }

      const absTau = Math.abs(tau[i]);
      if (Math.abs(b.omega) > 0.008 || absTau > BENCH_STATIC_TORQUE_THRESHOLD) {
        const effTau =
          absTau > 1e-6
            ? Math.sign(tau[i]) *
              Math.max(0, absTau - BENCH_STATIC_TORQUE_THRESHOLD * 0.5)
            : 0;
        b.omega = (b.omega + (effTau / MAGNET_INERTIA_EFF) * h) * angDamp;
        b.omega = THREE.MathUtils.clamp(
          b.omega,
          -MAX_ANGULAR_SPEED_RADPS,
          MAX_ANGULAR_SPEED_RADPS,
        );
        b.rotY += b.omega * h;
        updateNorthDirFromRotY(b);
      } else {
        b.omega = 0;
      }
    }

    // 3. Chặn va chạm & xuyên lồng bằng OBB SAT / Box3 (2 vòng lặp ổn định cho chuỗi >= 3 nam châm)
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = bodies[i];
          const b = bodies[j];
          const hit = computeMagnetObbOverlap(a, b);
          if (!hit) continue;

          const push = hit.overlap + 0.0002;
          if (a.isDragged && !b.isDragged) {
            b.x = THREE.MathUtils.clamp(
              b.x - hit.nx * push,
              bounds.minX,
              bounds.maxX,
            );
            b.z = THREE.MathUtils.clamp(
              b.z - hit.nz * push,
              bounds.minZ,
              bounds.maxZ,
            );
            // Triệt tiêu vận tốc đâm xuyên ngược lại
            const vnB = b.vx * hit.nx + b.vz * hit.nz;
            if (vnB > 0) {
              b.vx -= vnB * hit.nx;
              b.vz -= vnB * hit.nz;
            }
          } else if (!a.isDragged && b.isDragged) {
            a.x = THREE.MathUtils.clamp(
              a.x + hit.nx * push,
              bounds.minX,
              bounds.maxX,
            );
            a.z = THREE.MathUtils.clamp(
              a.z + hit.nz * push,
              bounds.minZ,
              bounds.maxZ,
            );
            const vnA = a.vx * hit.nx + a.vz * hit.nz;
            if (vnA < 0) {
              a.vx -= vnA * hit.nx;
              a.vz -= vnA * hit.nz;
            }
          } else if (!a.isDragged && !b.isDragged) {
            const half = push * 0.5;
            a.x = THREE.MathUtils.clamp(
              a.x + hit.nx * half,
              bounds.minX,
              bounds.maxX,
            );
            a.z = THREE.MathUtils.clamp(
              a.z + hit.nz * half,
              bounds.minZ,
              bounds.maxZ,
            );
            b.x = THREE.MathUtils.clamp(
              b.x - hit.nx * half,
              bounds.minX,
              bounds.maxX,
            );
            b.z = THREE.MathUtils.clamp(
              b.z - hit.nz * half,
              bounds.minZ,
              bounds.maxZ,
            );
            // Triệt tiêu vận tốc tương đối hướng đâm vào nhau (hút dính khít êm, không bật nảy rung)
            const relVn = (a.vx - b.vx) * hit.nx + (a.vz - b.vz) * hit.nz;
            if (relVn < 0) {
              const imp = -relVn * 0.52;
              a.vx += imp * hit.nx;
              a.vz += imp * hit.nz;
              b.vx -= imp * hit.nx;
              b.vz -= imp * hit.nz;
              // Giảm nhẹ xoay khi hai đầu cực đã hút dính khít
              a.omega *= 0.85;
              b.omega *= 0.85;
            }
          }
        }
      }
    }
  }

  // 4. Đánh giá trạng thái chuyển động & đồng bộ React state khi dừng êm
  let anyMoving = false;
  for (let i = 0; i < n; i++) {
    const b = bodies[i];
    if (b.isDragged) {
      b.physicsActive = false;
      continue;
    }
    const movedPos = Math.hypot(b.x - startX[i], b.z - startZ[i]);
    const movedRot = Math.abs(b.rotY - startRotY[i]);
    const speed = Math.hypot(b.vx, b.vz);
    const isMovingNow =
      movedPos > 0.00018 ||
      movedRot > 0.0006 ||
      speed > 0.004 ||
      Math.abs(b.omega) > 0.012;

    if (isMovingNow) {
      b.physicsActive = true;
      b.needsPersist = false;
      anyMoving = true;
      movedIds.push(b.instanceId);
    } else if (b.physicsActive) {
      b.vx = 0;
      b.vz = 0;
      b.omega = 0;
      b.physicsActive = false;
      b.needsPersist = true;
      settledIds.push(b.instanceId);
    }
  }

  return {
    repulsionEvents,
    anyMoving,
    movedIds,
    settledIds,
  };
}

function updateNorthDirFromRotY(b: BarMagnetBodyState): void {
  // Trong Three.js, local (+1, 0, 0) xoay quanh Y góc rotY cho (cos(rotY), 0, -sin(rotY))
  b.northDirX = Math.cos(b.rotY) * b.polaritySign;
  b.northDirZ = -Math.sin(b.rotY) * b.polaritySign;
}

// ============================================================================
// 4. REPULSION VFX POOL (`← Đẩy →` + RED ARROWS + RIPPLE WAVE RINGS)
// ============================================================================

interface RepulsionVfxSlot {
  group: THREE.Group;
  arrowLeft: THREE.Group;
  arrowRight: THREE.Group;
  ring1: THREE.Mesh;
  ring2: THREE.Mesh;
  badgeSprite: THREE.Sprite;
  ring1Mat: THREE.MeshBasicMaterial;
  ring2Mat: THREE.MeshBasicMaterial;
  arrowMat: THREE.MeshBasicMaterial;
  badgeMat: THREE.SpriteMaterial;
}

function createRepulsionBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 84;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 84);

  // Nền bo góc đỏ ruby đậm dễ đọc trên mọi nền phòng Lab
  const r = 18;
  ctx.fillStyle = 'rgba(153, 27, 27, 0.92)';
  ctx.strokeStyle = 'rgba(252, 165, 165, 0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(r + 4, 6);
  ctx.lineTo(252 - r, 6);
  ctx.quadraticCurveTo(250, 6, 250, 6 + r);
  ctx.lineTo(250, 78 - r);
  ctx.quadraticCurveTo(250, 78, 252 - r, 78);
  ctx.lineTo(r + 4, 78);
  ctx.quadraticCurveTo(6, 78, 6, 78 - r);
  ctx.lineTo(6, 6 + r);
  ctx.quadraticCurveTo(6, 6, r + 4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 36px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('← Đẩy →', 128, 43);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class MagnetRepulsionVfxPool {
  public readonly group = new THREE.Group();
  private readonly slots: RepulsionVfxSlot[] = [];
  private readonly badgeTex: THREE.CanvasTexture;

  constructor(maxSlots = 4) {
    this.group.name = 'magnet_repulsion_vfx_pool';
    this.badgeTex = createRepulsionBadgeTexture();

    const shaftGeo = new THREE.CylinderGeometry(0.0014, 0.0014, 0.016, 10);
    shaftGeo.rotateZ(-Math.PI * 0.5);
    const headGeo = new THREE.ConeGeometry(0.0042, 0.011, 12);
    headGeo.rotateZ(-Math.PI * 0.5);
    const ringGeo = new THREE.RingGeometry(0.008, 0.011, 28);
    ringGeo.rotateX(-Math.PI * 0.5);

    for (let i = 0; i < maxSlots; i++) {
      const slotGroup = new THREE.Group();
      slotGroup.visible = false;

      const arrowMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#EF4444'),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });

      const buildArrow = (dirSign: 1 | -1) => {
        const g = new THREE.Group();
        const shaft = new THREE.Mesh(shaftGeo, arrowMat);
        shaft.position.x = dirSign * 0.008;
        const head = new THREE.Mesh(headGeo, arrowMat);
        head.position.x = dirSign * 0.019;
        if (dirSign < 0) head.rotation.z = Math.PI;
        g.add(shaft, head);
        g.renderOrder = 10;
        return g;
      };

      const arrowRight = buildArrow(1);
      const arrowLeft = buildArrow(-1);
      slotGroup.add(arrowRight, arrowLeft);

      const ring1Mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F87171'),
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring2Mat = ring1Mat.clone();
      const ring1 = new THREE.Mesh(ringGeo, ring1Mat);
      const ring2 = new THREE.Mesh(ringGeo, ring2Mat);
      ring1.position.y = -0.004;
      ring2.position.y = -0.004;
      ring1.renderOrder = 9;
      ring2.renderOrder = 9;
      slotGroup.add(ring1, ring2);

      const badgeMat = new THREE.SpriteMaterial({
        map: this.badgeTex,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
        depthWrite: false,
      });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(0.068, 0.022, 1);
      badgeSprite.position.set(0, 0.036, 0);
      badgeSprite.renderOrder = 12;
      slotGroup.add(badgeSprite);

      // Không chặn raycast kéo thả nam châm
      slotGroup.traverse((c) => {
        c.userData.nonPickable = true;
        c.raycast = () => {};
      });

      this.group.add(slotGroup);
      this.slots.push({
        group: slotGroup,
        arrowLeft,
        arrowRight,
        ring1,
        ring2,
        badgeSprite,
        ring1Mat,
        ring2Mat,
        arrowMat,
        badgeMat,
      });
    }
  }

  public update(events: RepulsionEvent[], nowSec: number): boolean {
    const activeCount = Math.min(events.length, this.slots.length);
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (i >= activeCount) {
        slot.group.visible = false;
        continue;
      }
      const ev = events[i];
      slot.group.visible = true;
      slot.group.position.set(ev.midX, ev.midY, ev.midZ);
      // Hướng +X của slot dọc theo (dirX, dirZ)
      slot.group.rotation.y = Math.atan2(-ev.dirZ, ev.dirX);

      const pulse = (nowSec * 2.6) % 1;
      const pushOffset = 0.005 + pulse * 0.012;
      slot.arrowRight.position.x = pushOffset;
      slot.arrowLeft.position.x = -pushOffset;
      slot.arrowMat.opacity = Math.min(1, ev.intensity * 1.15);

      const p1 = (nowSec * 1.9) % 1;
      const p2 = (nowSec * 1.9 + 0.5) % 1;
      slot.ring1.scale.setScalar(0.75 + p1 * 2.4);
      slot.ring1Mat.opacity = (1 - p1) * 0.55 * ev.intensity;
      slot.ring2.scale.setScalar(0.75 + p2 * 2.4);
      slot.ring2Mat.opacity = (1 - p2) * 0.55 * ev.intensity;

      slot.badgeMat.opacity = Math.min(0.96, ev.intensity * 1.25);
      slot.badgeSprite.position.y = 0.034 + Math.sin(nowSec * 6) * 0.002;
    }
    return activeCount > 0;
  }

  public dispose(): void {
    this.badgeTex.dispose();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material.dispose();
      }
    });
  }
}

// ============================================================================
// 5. REAL-TIME DYNAMIC 3D MAGNETIC FIELD LINES (RK2 + ARROWHEAD INSTANCEDMESH)
// ============================================================================

export interface FieldLineMagnetPose {
  cx: number;
  cy: number;
  cz: number;
  nx: number;
  ny: number;
  nz: number;
  strength: number;
  pNx: number;
  pNy: number;
  pNz: number;
  pSx: number;
  pSy: number;
  pSz: number;
}

const FIELD_LINE_SOFTENING_SQ = 0.013 * 0.013;

/**
 * Tính vectơ từ trường 3D tổng hợp B(x,y,z) từ tất cả các thanh nam châm thẳng trên bàn.
 * - Đường sức đi RA từ cực Bắc (N, dấu +) và đi VÀO cực Nam (S, dấu -).
 */
export function evaluateSuperposedBarMagnetField3D(
  x: number,
  y: number,
  z: number,
  magnets: FieldLineMagnetPose[],
  out: { bx: number; by: number; bz: number },
): number {
  let bx = 0;
  let by = 0;
  let bz = 0;

  for (let i = 0; i < magnets.length; i++) {
    const m = magnets[i];
    const dNx = x - m.pNx;
    const dNy = y - m.pNy;
    const dNz = z - m.pNz;
    const rN2 = dNx * dNx + dNy * dNy + dNz * dNz + FIELD_LINE_SOFTENING_SQ;
    const invRN3 = m.strength / (rN2 * Math.sqrt(rN2));

    const dSx = x - m.pSx;
    const dSy = y - m.pSy;
    const dSz = z - m.pSz;
    const rS2 = dSx * dSx + dSy * dSy + dSz * dSz + FIELD_LINE_SOFTENING_SQ;
    const invRS3 = m.strength / (rS2 * Math.sqrt(rS2));

    bx += dNx * invRN3 - dSx * invRS3;
    by += dNy * invRN3 - dSy * invRS3;
    bz += dNz * invRN3 - dSz * invRS3;
  }

  out.bx = bx;
  out.by = by;
  out.bz = bz;
  return Math.sqrt(bx * bx + by * by + bz * bz);
}

/**
 * Dựng danh sách pose 3D chuẩn cho bộ vẽ đường sức từ từ `ExternalBarMagnetInput[]`.
 */
export function buildFieldLineMagnetPoses(
  magnets: ExternalBarMagnetInput[],
): FieldLineMagnetPose[] {
  const poses: FieldLineMagnetPose[] = [];
  for (let i = 0; i < magnets.length; i++) {
    const m = magnets[i];
    const cx = m.worldPos.x;
    const cy = m.worldPos.y + BAR_MAGNET_HEIGHT_M * 0.5;
    const cz = m.worldPos.z;
    const nx = m.worldNorthDir.x;
    const ny = m.worldNorthDir.y;
    const nz = m.worldNorthDir.z;
    poses.push({
      cx,
      cy,
      cz,
      nx,
      ny,
      nz,
      strength: Math.max(0.25, m.strength),
      pNx: cx + nx * BAR_MAGNET_POLE_OFFSET_M,
      pNy: cy + ny * BAR_MAGNET_POLE_OFFSET_M,
      pNz: cz + nz * BAR_MAGNET_POLE_OFFSET_M,
      pSx: cx - nx * BAR_MAGNET_POLE_OFFSET_M,
      pSy: cy - ny * BAR_MAGNET_POLE_OFFSET_M,
      pSz: cz - nz * BAR_MAGNET_POLE_OFFSET_M,
    });
  }
  return poses;
}

/**
 * Tích phân 1 đường sức từ 3D bằng phương pháp RK2 (Midpoint) từ điểm hạt giống `(sx, sy, sz)`.
 * `directionSign = +1` đi theo +B (ra khỏi cực N → tới cực S);
 * `directionSign = -1` dò ngược theo -B (xuất phát từ cực S để vẽ rõ vùng đẩy S–S).
 */
export function traceMagneticStreamlineRK2(
  sx: number,
  sy: number,
  sz: number,
  directionSign: 1 | -1,
  magnets: FieldLineMagnetPose[],
  minWorldY: number,
  maxSteps = 44,
  stepSize = 0.0095,
): {
  points: Float32Array;
  pointCount: number;
  terminatedAtMagnetIdx: number;
} {
  const pts = new Float32Array((maxSteps + 1) * 3);
  let cx = sx;
  let cy = Math.max(sy, minWorldY);
  let cz = sz;
  pts[0] = cx;
  pts[1] = cy;
  pts[2] = cz;
  let count = 1;
  let terminatedAtMagnetIdx = -1;

  const b1 = { bx: 0, by: 0, bz: 0 };
  const b2 = { bx: 0, by: 0, bz: 0 };
  const poleCaptureRadiusSq = 0.0175 * 0.0175;

  for (let s = 0; s < maxSteps; s++) {
    const mag1 = evaluateSuperposedBarMagnetField3D(cx, cy, cz, magnets, b1);
    if (mag1 < 1e-4) break;

    const inv1 = directionSign / mag1;
    const midX = cx + b1.bx * inv1 * (stepSize * 0.5);
    const midY = Math.max(minWorldY, cy + b1.by * inv1 * (stepSize * 0.5));
    const midZ = cz + b1.bz * inv1 * (stepSize * 0.5);

    const mag2 = evaluateSuperposedBarMagnetField3D(midX, midY, midZ, magnets, b2);
    if (mag2 < 1e-4) break;

    const inv2 = directionSign / mag2;
    const nx = cx + b2.bx * inv2 * stepSize;
    const ny = Math.max(minWorldY, cy + b2.by * inv2 * stepSize);
    const nz = cz + b2.bz * inv2 * stepSize;

    cx = nx;
    cy = ny;
    cz = nz;
    pts[count * 3] = cx;
    pts[count * 3 + 1] = cy;
    pts[count * 3 + 2] = cz;
    count += 1;

    // Kiểm tra xem đường sức đã chui vào cực đích (S nếu đi xuôi, N nếu đi ngược) hoặc bay quá xa chưa
    let minMagDistSq = Infinity;
    let hitTarget = false;
    for (let mIdx = 0; mIdx < magnets.length; mIdx++) {
      const m = magnets[mIdx];
      const tx = directionSign > 0 ? m.pSx : m.pNx;
      const ty = directionSign > 0 ? m.pSy : m.pNy;
      const tz = directionSign > 0 ? m.pSz : m.pNz;
      const tdSq = (cx - tx) ** 2 + (cy - ty) ** 2 + (cz - tz) ** 2;
      if (tdSq < poleCaptureRadiusSq) {
        // Kéo nhẹ điểm cuối chạm sát vào cực đích cho đường cong khép kín đẹp mắt
        pts[(count - 1) * 3] = tx;
        pts[(count - 1) * 3 + 1] = Math.max(minWorldY, ty);
        pts[(count - 1) * 3 + 2] = tz;
        terminatedAtMagnetIdx = mIdx;
        hitTarget = true;
        break;
      }
      const cdSq = (cx - m.cx) ** 2 + (cy - m.cy) ** 2 + (cz - m.cz) ** 2;
      if (cdSq < minMagDistSq) minMagDistSq = cdSq;
    }
    if (hitTarget) break;
    if (minMagDistSq > 0.36 * 0.36) break;
  }

  return { points: pts, pointCount: count, terminatedAtMagnetIdx };
}

// Hạt giống đường sức quanh đầu cực theo cấu trúc 3D đối xứng (quạt ngang + vòm 3D trên mặt bàn)
const NORTH_SEED_OFFSETS: ReadonlyArray<{
  axial: number;
  side: number;
  up: number;
}> = [
  // 7 đường trong mặt phẳng gần ngang (tỏa quạt rõ nét 2 bên + 1 đường chính trục)
  { axial: 0.015, side: 0.0, up: 0.001 },
  { axial: 0.014, side: 0.007, up: 0.001 },
  { axial: 0.014, side: -0.007, up: 0.001 },
  { axial: 0.008, side: 0.013, up: 0.002 },
  { axial: 0.008, side: -0.013, up: 0.002 },
  { axial: -0.002, side: 0.015, up: 0.002 },
  { axial: -0.002, side: -0.015, up: 0.002 },
  // 5 đường vòm 3D phía trên nam châm tạo chiều sâu không gian rõ rệt
  { axial: 0.012, side: 0.0, up: 0.012 },
  { axial: 0.009, side: 0.009, up: 0.011 },
  { axial: 0.009, side: -0.009, up: 0.011 },
  { axial: -0.001, side: 0.005, up: 0.013 },
  { axial: -0.001, side: -0.005, up: 0.013 },
];

// Hạt giống dò ngược từ cực Nam S (giúp các đường mở ở đầu S và vùng đẩy S–S rõ nét như N–N!)
const SOUTH_REVERSE_SEED_OFFSETS: ReadonlyArray<{
  axial: number;
  side: number;
  up: number;
}> = [
  { axial: -0.015, side: 0.0, up: 0.001 },
  { axial: -0.013, side: 0.008, up: 0.001 },
  { axial: -0.013, side: -0.008, up: 0.001 },
  { axial: -0.012, side: 0.0, up: 0.012 },
  { axial: -0.008, side: 0.011, up: 0.007 },
  { axial: -0.008, side: -0.011, up: 0.007 },
];

const MAX_SEGMENTS = 5600; // Đủ mượt cho tới 8 thanh nam châm cùng lúc
const MAX_ARROWS = 360;

const _arrowUp = new THREE.Vector3(0, 1, 0);
const _arrowDir = new THREE.Vector3();
const _arrowQuat = new THREE.Quaternion();
const _arrowPos = new THREE.Vector3();
const _arrowScale = new THREE.Vector3(1, 1, 1);
const _arrowMat4 = new THREE.Matrix4();

export class DynamicMagneticFieldLines3D {
  public readonly group = new THREE.Group();
  private readonly lineSegments: THREE.LineSegments;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;
  private readonly arrowMesh: THREE.InstancedMesh;
  private lastPoseSignature = '';

  constructor() {
    this.group.name = 'dynamic_bar_magnet_field_lines_3d';
    this.group.visible = false;

    const posArray = new Float32Array(MAX_SEGMENTS * 2 * 3);
    const colArray = new Float32Array(MAX_SEGMENTS * 2 * 3);
    const lineGeo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(posArray, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(colArray, 3);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);
    lineGeo.setAttribute('position', this.posAttr);
    lineGeo.setAttribute('color', this.colAttr);
    lineGeo.setDrawRange(0, 0);

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lineSegments = new THREE.LineSegments(lineGeo, lineMat);
    this.lineSegments.frustumCulled = false;
    this.lineSegments.renderOrder = 6;
    this.lineSegments.userData.nonPickable = true;
    this.lineSegments.raycast = () => {};
    this.group.add(this.lineSegments);

    // Mũi tên 3D sắc nét chỉ chiều đường sức từ (N → S chuẩn SGK)
    const coneGeo = new THREE.ConeGeometry(0.0029, 0.0092, 8);
    const coneMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#E0F2FE'),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    this.arrowMesh = new THREE.InstancedMesh(coneGeo, coneMat, MAX_ARROWS);
    this.arrowMesh.count = 0;
    this.arrowMesh.frustumCulled = false;
    this.arrowMesh.renderOrder = 7;
    this.arrowMesh.userData.nonPickable = true;
    this.arrowMesh.raycast = () => {};
    this.group.add(this.arrowMesh);
  }

  public update(
    visible: boolean,
    magnets: ExternalBarMagnetInput[],
    benchSurfaceY: number,
  ): void {
    if (!visible || magnets.length === 0) {
      this.group.visible = false;
      this.lastPoseSignature = '';
      return;
    }
    this.group.visible = true;

    // Kiểm tra nhanh chữ ký vị trí để tránh tính lại khi mọi thanh đứng yên (0 ms CPU!)
    let sig = `${magnets.length}`;
    for (let i = 0; i < magnets.length; i++) {
      const m = magnets[i];
      sig += `|${Math.round(m.worldPos.x * 2000)},${Math.round(m.worldPos.y * 2000)},${Math.round(m.worldPos.z * 2000)},${Math.round(m.worldNorthDir.x * 500)},${Math.round(m.worldNorthDir.z * 500)},${Math.round(m.strength * 20)}`;
    }
    if (sig === this.lastPoseSignature) return;
    this.lastPoseSignature = sig;

    const poses = buildFieldLineMagnetPoses(magnets);
    const minWorldY = benchSurfaceY + 0.005;

    const posArr = this.posAttr.array as Float32Array;
    const colArr = this.colAttr.array as Float32Array;
    let segCursor = 0;
    let arrowCursor = 0;

    const emitStreamline = (
      pts: Float32Array,
      ptCount: number,
      isForwardFromNorth: boolean,
    ) => {
      if (ptCount < 3) return;
      const totalSegs = ptCount - 1;

      for (let s = 0; s < totalSegs && segCursor < MAX_SEGMENTS; s++) {
        const i0 = s * 3;
        const i1 = (s + 1) * 3;
        const t0 = s / totalSegs;
        const t1 = (s + 1) / totalSegs;

        // Hiệu ứng mờ nhẹ ở đuôi mở, rực sáng màu xanh cyan–trắng quanh thân đường sức
        const fade0 = Math.sin(Math.min(1, t0 * 1.15) * Math.PI * 0.5) * (1 - t0 * 0.25);
        const fade1 = Math.sin(Math.min(1, t1 * 1.15) * Math.PI * 0.5) * (1 - t1 * 0.25);
        const bright0 = 0.55 + 0.45 * fade0;
        const bright1 = 0.55 + 0.45 * fade1;

        const base = segCursor * 6;
        posArr[base] = pts[i0];
        posArr[base + 1] = pts[i0 + 1];
        posArr[base + 2] = pts[i0 + 2];
        posArr[base + 3] = pts[i1];
        posArr[base + 4] = pts[i1 + 1];
        posArr[base + 5] = pts[i1 + 2];

        // Màu gradient xanh cyan sáng → trắng xanh → xanh trời dọc chiều N → S
        const u0 = isForwardFromNorth ? t0 : 1 - t0;
        const u1 = isForwardFromNorth ? t1 : 1 - t1;
        colArr[base] = (0.38 + 0.42 * Math.sin(u0 * Math.PI)) * bright0;
        colArr[base + 1] = (0.84 + 0.14 * Math.sin(u0 * Math.PI)) * bright0;
        colArr[base + 2] = 1.0 * bright0;

        colArr[base + 3] = (0.38 + 0.42 * Math.sin(u1 * Math.PI)) * bright1;
        colArr[base + 4] = (0.84 + 0.14 * Math.sin(u1 * Math.PI)) * bright1;
        colArr[base + 5] = 1.0 * bright1;

        segCursor += 1;
      }

      // Đặt 1–2 mũi tên chỉ chiều chuẩn N → S dọc theo đường sức
      const arrowIndices =
        ptCount >= 18
          ? [Math.floor(ptCount * 0.34), Math.floor(ptCount * 0.7)]
          : [Math.floor(ptCount * 0.5)];
      for (let a = 0; a < arrowIndices.length && arrowCursor < MAX_ARROWS; a++) {
        const idx = Math.max(1, Math.min(ptCount - 2, arrowIndices[a]));
        const pPrev = (idx - 1) * 3;
        const pCurr = idx * 3;
        const pNext = (idx + 1) * 3;

        // Chiều mũi tên luôn cùng chiều +B (đi ra từ N, đi vào S)
        const dirSign = isForwardFromNorth ? 1 : -1;
        _arrowDir.set(
          (pts[pNext] - pts[pPrev]) * dirSign,
          (pts[pNext + 1] - pts[pPrev + 1]) * dirSign,
          (pts[pNext + 2] - pts[pPrev + 2]) * dirSign,
        );
        if (_arrowDir.lengthSq() < 1e-8) continue;
        _arrowDir.normalize();
        _arrowQuat.setFromUnitVectors(_arrowUp, _arrowDir);
        _arrowPos.set(pts[pCurr], pts[pCurr + 1], pts[pCurr + 2]);
        _arrowMat4.compose(_arrowPos, _arrowQuat, _arrowScale);
        this.arrowMesh.setMatrixAt(arrowCursor, _arrowMat4);
        arrowCursor += 1;
      }
    };

    for (let mIdx = 0; mIdx < poses.length; mIdx++) {
      const m = poses[mIdx];
      // Trục ngang vuông góc thân nam châm trong mặt phẳng XZ
      const sideX = -m.nz;
      const sideZ = m.nx;

      // 1. Dò xuôi (+B) từ cực Bắc N
      for (let k = 0; k < NORTH_SEED_OFFSETS.length; k++) {
        const off = NORTH_SEED_OFFSETS[k];
        const sx = m.pNx + m.nx * off.axial + sideX * off.side;
        const sy = m.pNy + off.up;
        const sz = m.pNz + m.nz * off.axial + sideZ * off.side;
        const trace = traceMagneticStreamlineRK2(sx, sy, sz, 1, poses, minWorldY);
        emitStreamline(trace.points, trace.pointCount, true);
      }

      // 2. Dò ngược (-B) từ cực Nam S (chỉ vẽ các đường hở / vùng đẩy S–S chưa bị đường N đè trùng)
      for (let k = 0; k < SOUTH_REVERSE_SEED_OFFSETS.length; k++) {
        const off = SOUTH_REVERSE_SEED_OFFSETS[k];
        const sx = m.pSx + m.nx * off.axial + sideX * off.side;
        const sy = m.pSy + off.up;
        const sz = m.pSz + m.nz * off.axial + sideZ * off.side;
        const trace = traceMagneticStreamlineRK2(
          sx,
          sy,
          sz,
          -1,
          poses,
          minWorldY,
          36,
        );
        // Nếu đường ngược đi thẳng lại vào cực N của 1 thanh khác đã nối sẵn thì bỏ qua để tránh vẽ đúp
        if (trace.terminatedAtMagnetIdx >= 0 && trace.pointCount < 22) {
          continue;
        }
        emitStreamline(trace.points, trace.pointCount, false);
      }
    }

    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.lineSegments.geometry.setDrawRange(0, segCursor * 2);

    this.arrowMesh.count = arrowCursor;
    this.arrowMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.lineSegments.geometry.dispose();
    (this.lineSegments.material as THREE.Material).dispose();
    this.arrowMesh.geometry.dispose();
    (this.arrowMesh.material as THREE.Material).dispose();
  }
}
