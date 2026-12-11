import * as THREE from 'three';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import { ExternalBarMagnetInput } from './quang-pho-tu-3d';

/**
 * OPENLAB 3D — KIM NAM CHÂM TRÊN TRỤC THẲNG ĐỨNG (LA BÀN THÍ NGHIỆM)
 * Bám sát Hình 19.1 (SGK KHTN 7 — Kết nối tri thức với cuộc sống).
 *
 * Cấu tạo PBR đa thành phần (tỷ lệ SI theo mét, đáy căn chuẩn bằng Box3 tại y = +0.002 m):
 * 1. Đế tròn vát nhẹ màu xám bạc (#9CA3AF, roughness 0.45), đường kính ~4.5 cm + đệm cao su đáy.
 * 2. Vòng cổ trục & trục kim thẳng đứng bằng inox sáng bóng (metalness 0.9, roughness 0.2), đầu vuốt nhọn.
 * 3. Kim nam châm hình thoi cân bằng trên đỉnh trục, có mũ trụ nhỏ ở tâm quay tự do 360°:
 *    - Nửa cực Bắc (-Z cục bộ): sơn đỏ (#DC2626), in chữ N trắng sắc nét.
 *    - Nửa cực Nam (+Z cục bộ): sơn xanh lam (#2563EB), in chữ S trắng sắc nét.
 * 4. Tùy chọn vòng chia độ Bắc – Nam – Đông – Tây (N – S – E – W) đặt gọn dưới chân đế.
 *
 * Vật lí thời gian thực (60 FPS, 0 độ trễ frame):
 * - Từ trường tổng hợp: B_tổng = B_Trái_Đất + Σ B_nam_châm + Σ B_dòng_điện (Biot-Savart).
 * - Hệ quy chiếu phòng Lab: Bắc địa lí (-Z), Nam (+Z), Đông (+X), Tây (-X).
 * - Dao động tắt dần bậc hai (damped harmonic oscillation, ζ = 0.24) cho 2–3 nhịp lắc tự nhiên.
 */

// ============================================================================
// 1. PHYSICAL DIMENSIONS (SI METERS) & CONSTANTS
// ============================================================================

export const COMPASS_BASE_RADIUS_BOTTOM_M = 0.0225; // Đường kính 4.5 cm
export const COMPASS_BASE_RADIUS_TOP_M = 0.0188;
export const COMPASS_BASE_HEIGHT_M = 0.0125;
export const COMPASS_FERRULE_HEIGHT_M = 0.0055;
export const COMPASS_PIN_SHAFT_HEIGHT_M = 0.048;
export const COMPASS_PIN_TIP_HEIGHT_M = 0.0065;
export const COMPASS_PIVOT_TOP_Y_M =
  COMPASS_BASE_HEIGHT_M +
  COMPASS_FERRULE_HEIGHT_M +
  COMPASS_PIN_SHAFT_HEIGHT_M +
  COMPASS_PIN_TIP_HEIGHT_M; // ~0.0725 m

export const COMPASS_NEEDLE_HALF_LEN_M = 0.036; // Dài tổng 7.2 cm đầu-đầu
export const COMPASS_NEEDLE_HALF_WIDTH_M = 0.0068; // Rộng giữa 1.36 cm
export const COMPASS_NEEDLE_THICKNESS_M = 0.0022;
export const COMPASS_DIAL_RADIUS_M = 0.044; // Vòng chia độ Ø 8.8 cm
export const COMPASS_GROUND_CLEARANCE_M = 0.002; // box.min.y === TABLE_TOP_Y + 0.002

/** Độ lớn từ trường Trái Đất theo phương ngang tại phòng Lab (mT) — hướng về Bắc (-Z). */
export const EARTH_FIELD_MT = 0.05;

/** Nửa khoảng cách hai cực từ hiệu dụng của Thanh nam châm thẳng `bar-magnet-3d` (dài 0.159 m). */
const BAR_MAGNET_HALF_POLE_SEP_M = 0.068;
const BAR_MAGNET_CENTER_HEIGHT_M = 0.0095;
/** Hằng số cường độ cực từ (mT·m²) hiệu chuẩn thực tế cho nam châm Alnico phòng thí nghiệm. */
const BAR_MAGNET_POLE_STRENGTH_K = 0.014;
const BAR_MAGNET_SOFTENING_M = 0.018;

/** Hằng số Biot–Savart hiệu chuẩn trực quan cho thí nghiệm Oersted với mạch pin 1.5V–3V (mT·m/A). */
const WIRE_BIOT_SAVART_K = 0.0075;
const WIRE_SOFTENING_M = 0.022;

// ============================================================================
// 2. TYPES FOR EXTERNAL MAGNETIC SOURCES & TELEMETRY
// ============================================================================

export interface ExternalMagneticDipoleSource {
  /** Tâm nguồn từ trong hệ tọa độ thế giới (m). */
  worldPos: { x: number; y: number; z: number };
  /** Vectơ đơn vị hướng từ cực Nam (S) sang cực Bắc (N). */
  worldNorthDir: { x: number; y: number; z: number };
  /** Nửa khoảng cách giữa hai cực (m). */
  halfPoleSepM?: number;
  /** Cường độ tương đối (1.0 = nam châm thẳng chuẩn). */
  strength: number;
  /** Loại nguồn để hiển thị gợi ý khoa học. */
  kind: 'magnet' | 'solenoid';
}

export interface ExternalCurrentSegmentSource {
  /** Điểm đầu đoạn dây mang dòng điện (chiều quy ước từ điện thế cao → thấp). */
  p1: { x: number; y: number; z: number };
  /** Điểm cuối đoạn dây mang dòng điện. */
  p2: { x: number; y: number; z: number };
  /** Cường độ dòng điện I (Ampe, > 0 theo chiều p1 → p2). */
  currentA: number;
}

export interface CompassFieldSources {
  barMagnets: ExternalBarMagnetInput[];
  extraDipoles?: ExternalMagneticDipoleSource[];
  currentSegments?: ExternalCurrentSegmentSource[];
}

export interface CompassFieldSample {
  /** Thành phần ngang Bx (mT, +X = Đông). */
  bx: number;
  /** Thành phần ngang Bz (mT, -Z = Bắc). */
  bz: number;
  /** Độ lớn từ trường tổng hợp |B_tổng| theo phương ngang (mT). */
  magnitudeMt: number;
  /** Độ lớn từ trường riêng của các nguồn ngoài |B_nguồn| (mT). */
  sourceMagnitudeMt: number;
  /** Góc quay thế giới quanh trục Y (rad) để đầu Bắc (-Z cục bộ) chỉ đúng hướng B_tổng. */
  targetWorldYawRad: number;
  /** Góc phương vị kim Bắc so với hướng Bắc địa lí (0° = Bắc, 90° = Đông, 180° = Nam, 270° = Tây). */
  azimuthDeg: number;
  /** Góc lệch tuyệt đối so với hướng Bắc địa lí (0°..180°). */
  deflectionFromNorthDeg: number;
  /** Nguồn từ đang chi phối kim nam châm. */
  dominantSource: 'earth' | 'magnet' | 'current';
}

export interface CompassNeedleLiveTelemetry {
  azimuthDeg: number;
  deflectionFromNorthDeg: number;
  magnitudeMt: number;
  sourceMagnitudeMt: number;
  dominantSource: 'earth' | 'magnet' | 'current';
  showDial: boolean;
}

export interface CompassNeedleStandRuntime {
  visualRoot: THREE.Group;
  needlePivotGroup: THREE.Group;
  compassDialGroup: THREE.Group;
  showDial: boolean;
  /** Góc quay thế giới hiện tại của kim nam châm quanh trục Y (rad). 0 = hướng Bắc (-Z). */
  currentWorldYawRad: number;
  /** Vận tốc góc hiện tại của kim (rad/s) cho dao động tắt dần. */
  angularVelRadPerSec: number;
  /** Đã đồng bộ góc khởi tạo hay chưa. */
  initialized: boolean;
  /** Vị trí trước đó dùng để tạo rung quán tính nhẹ khi người dùng kéo la bàn. */
  hasPrevPos: boolean;
  prevWorldX: number;
  prevWorldZ: number;
  prevVelX: number;
  prevVelZ: number;
  /** Góc mục tiêu khung trước để phát hiện biến thiên tức thời. */
  lastTargetYawRad: number;
}

// ============================================================================
// 3. ZERO-GC SCRATCH OBJECTS & TELEMETRY STORE
// ============================================================================

const _needleWorldPos = new THREE.Vector3();
const _standWorldQuat = new THREE.Quaternion();
const _standForward = new THREE.Vector3();
const _standBox = new THREE.Box3();

const compassTelemetryMap = new Map<string, CompassNeedleLiveTelemetry>();

export function getCompassNeedleLiveTelemetry(
  instanceId: string,
): CompassNeedleLiveTelemetry | undefined {
  return compassTelemetryMap.get(instanceId);
}

// ============================================================================
// 4. PURE MAGNETIC FIELD PHYSICS (EARTH + BAR MAGNETS + BIOT–SAVART WIRES)
// ============================================================================

export function wrapAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Tính tổng hợp vectơ cảm ứng từ ngang B_tổng = B_Trái_Đất + B_nam_châm + B_dòng_điện
 * tại tâm trục kim nam châm `pos` (hệ tọa độ thế giới, đơn vị mét).
 */
export function computeCompassMagneticFieldMt(
  pos: { x: number; y: number; z: number },
  sources: CompassFieldSources,
): CompassFieldSample {
  // 1. Từ trường Trái Đất cố định của phòng Lab: hướng về Bắc địa lí (-Z)
  let bx = 0;
  let bz = -EARTH_FIELD_MT;

  let magBx = 0;
  let magBz = 0;
  let curBx = 0;
  let curBz = 0;

  // 2. Từ trường lưỡng cực hai cực N/S từ mọi Thanh nam châm thẳng (`bar-magnet-3d`)
  const barMagnets = sources.barMagnets;
  for (let i = 0; i < barMagnets.length; i++) {
    const m = barMagnets[i];
    const ux = m.worldNorthDir.x;
    const uy = m.worldNorthDir.y;
    const uz = m.worldNorthDir.z;
    const cx = m.worldPos.x;
    const cy = m.worldPos.y + BAR_MAGNET_CENTER_HEIGHT_M;
    const cz = m.worldPos.z;

    // Vị trí cực Bắc (N) và cực Nam (S) của thanh nam châm
    const pNx = cx + ux * BAR_MAGNET_HALF_POLE_SEP_M;
    const pNy = cy + uy * BAR_MAGNET_HALF_POLE_SEP_M;
    const pNz = cz + uz * BAR_MAGNET_HALF_POLE_SEP_M;

    const pSx = cx - ux * BAR_MAGNET_HALF_POLE_SEP_M;
    const pSy = cy - uy * BAR_MAGNET_HALF_POLE_SEP_M;
    const pSz = cz - uz * BAR_MAGNET_HALF_POLE_SEP_M;

    // Vectơ từ cực N → kim nam châm (đường sức đi RA khỏi cực N)
    const dNx = pos.x - pNx;
    const dNy = pos.y - pNy;
    const dNz = pos.z - pNz;
    const rN2 = dNx * dNx + dNy * dNy + dNz * dNz + BAR_MAGNET_SOFTENING_M * BAR_MAGNET_SOFTENING_M;
    const invRN3 = 1 / (rN2 * Math.sqrt(rN2));

    // Vectơ từ cực S → kim nam châm (đường sức đi VÀO cực S → dấu trừ)
    const dSx = pos.x - pSx;
    const dSy = pos.y - pSy;
    const dSz = pos.z - pSz;
    const rS2 = dSx * dSx + dSy * dSy + dSz * dSz + BAR_MAGNET_SOFTENING_M * BAR_MAGNET_SOFTENING_M;
    const invRS3 = 1 / (rS2 * Math.sqrt(rS2));

    const k = BAR_MAGNET_POLE_STRENGTH_K * Math.max(0.2, m.strength);
    magBx += k * (dNx * invRN3 - dSx * invRS3);
    magBz += k * (dNz * invRN3 - dSz * invRS3);
  }

  // 3. Các nguồn lưỡng cực phụ khác (cuộn dây cảm ứng, ống dây biến trở có dòng điện...)
  const extraDipoles = sources.extraDipoles;
  if (extraDipoles) {
    for (let i = 0; i < extraDipoles.length; i++) {
      const d = extraDipoles[i];
      const halfL = d.halfPoleSepM ?? 0.04;
      const pNx = d.worldPos.x + d.worldNorthDir.x * halfL;
      const pNy = d.worldPos.y + d.worldNorthDir.y * halfL;
      const pNz = d.worldPos.z + d.worldNorthDir.z * halfL;

      const pSx = d.worldPos.x - d.worldNorthDir.x * halfL;
      const pSy = d.worldPos.y - d.worldNorthDir.y * halfL;
      const pSz = d.worldPos.z - d.worldNorthDir.z * halfL;

      const dNx = pos.x - pNx;
      const dNy = pos.y - pNy;
      const dNz = pos.z - pNz;
      const rN2 = dNx * dNx + dNy * dNy + dNz * dNz + 0.02 * 0.02;
      const invRN3 = 1 / (rN2 * Math.sqrt(rN2));

      const dSx = pos.x - pSx;
      const dSy = pos.y - pSy;
      const dSz = pos.z - pSz;
      const rS2 = dSx * dSx + dSy * dSy + dSz * dSz + 0.02 * 0.02;
      const invRS3 = 1 / (rS2 * Math.sqrt(rS2));

      const k = BAR_MAGNET_POLE_STRENGTH_K * d.strength;
      const dbx = k * (dNx * invRN3 - dSx * invRS3);
      const dbz = k * (dNz * invRN3 - dSz * invRS3);
      if (d.kind === 'solenoid') {
        curBx += dbx;
        curBz += dbz;
      } else {
        magBx += dbx;
        magBz += dbz;
      }
    }
  }

  // 4. Định luật Biot–Savart cho các đoạn dây dẫn đang có dòng điện (Thí nghiệm Oersted)
  const currentSegments = sources.currentSegments;
  if (currentSegments) {
    for (let i = 0; i < currentSegments.length; i++) {
      const seg = currentSegments[i];
      if (Math.abs(seg.currentA) < 0.005) continue;

      const lx = seg.p2.x - seg.p1.x;
      const ly = seg.p2.y - seg.p1.y;
      const lz = seg.p2.z - seg.p1.z;
      const segLenSq = lx * lx + ly * ly + lz * lz;
      if (segLenSq < 1e-8) continue;

      const mx = (seg.p1.x + seg.p2.x) * 0.5;
      const my = (seg.p1.y + seg.p2.y) * 0.5;
      const mz = (seg.p1.z + seg.p2.z) * 0.5;

      const rx = pos.x - mx;
      const ry = pos.y - my;
      const rz = pos.z - mz;

      const distSq = rx * rx + ry * ry + rz * rz + WIRE_SOFTENING_M * WIRE_SOFTENING_M;
      const invDist3 = 1 / (distSq * Math.sqrt(distSq));

      // Tích có hướng L × r (quy tắc nắm bàn tay phải)
      const crossX = ly * rz - lz * ry;
      const crossZ = lx * ry - ly * rx;

      const coeff = WIRE_BIOT_SAVART_K * seg.currentA * invDist3;
      curBx += coeff * crossX;
      curBz += coeff * crossZ;
    }
  }

  bx += magBx + curBx;
  bz += magBz + curBz;

  const magStrength = Math.hypot(magBx, magBz);
  const curStrength = Math.hypot(curBx, curBz);
  const sourceMagnitudeMt = Math.hypot(magBx + curBx, magBz + curBz);
  const magnitudeMt = Math.hypot(bx, bz);

  // Trong Three.js, vector Bắc cục bộ (0, 0, -1) xoay quanh +Y một góc θ trở thành (-sin θ, 0, -cos θ).
  // Để đầu Bắc của kim hướng cùng chiều (bx, bz) → θ = atan2(-bx, -bz).
  const targetWorldYawRad =
    magnitudeMt > 1e-6 ? Math.atan2(-bx, -bz) : 0;

  // Phương vị theo quy ước la bàn thực tế: 0° = Bắc (-Z), 90° = Đông (+X), 180° = Nam (+Z), 270° = Tây (-X)
  let azimuthDeg = THREE.MathUtils.radToDeg(Math.atan2(bx, -bz));
  if (azimuthDeg < 0) azimuthDeg += 360;
  const deflectionFromNorthDeg =
    azimuthDeg > 180 ? 360 - azimuthDeg : azimuthDeg;

  let dominantSource: 'earth' | 'magnet' | 'current' = 'earth';
  if (sourceMagnitudeMt >= EARTH_FIELD_MT * 0.22) {
    dominantSource = magStrength >= curStrength ? 'magnet' : 'current';
  }

  return {
    bx,
    bz,
    magnitudeMt,
    sourceMagnitudeMt,
    targetWorldYawRad,
    azimuthDeg,
    deflectionFromNorthDeg,
    dominantSource,
  };
}

/**
 * Tích phân phương trình dao động tắt dần của kim nam châm trên mũi nhọn:
 *   θ'' = ω₀² · τ(θ_target - θ) - 2·ζ·ω₀·θ'
 * Chia bước nhỏ (sub-step <= 0.008 s) để tuyệt đối ổn định số học ở mọi tốc độ khung hình.
 */
export function stepDampedCompassOscillator(
  currentYawRad: number,
  angularVelRadPerSec: number,
  targetYawRad: number,
  fieldMagnitudeMt: number,
  dtSec: number,
): { yawRad: number; angularVelRadPerSec: number; isSettled: boolean } {
  const clampedDt = Math.min(Math.max(dtSec, 0.001), 0.05);
  // Tần số dao động riêng ω₀ tỉ lệ với √(B_tổng / B_Trái_Đất) đúng định luật vật lí
  const fieldRatio = Math.max(0.35, fieldMagnitudeMt / EARTH_FIELD_MT);
  const omega0 = THREE.MathUtils.clamp(
    7.6 * Math.pow(fieldRatio, 0.34),
    7.2,
    16.2,
  );
  // Hệ số tắt dần ζ = 0.36 → dao động lắc nhẹ 2–3 nhịp tự nhiên trước khi dừng êm
  const zeta = 0.36;

  const subSteps = Math.max(1, Math.ceil(clampedDt / 0.008));
  const h = clampedDt / subSteps;

  let yaw = currentYawRad;
  let vel = angularVelRadPerSec;

  for (let s = 0; s < subSteps; s++) {
    const err = wrapAngleRad(targetYawRad - yaw);
    const absErr = Math.abs(err);
    // Mô-men từ phục hồi ~ sin(err), đồng thời tránh điểm cân bằng không bền chính xác tại 180°
    let restoreTorque: number;
    if (absErr > 2.55) {
      const sign = err >= 0 ? 1 : -1;
      restoreTorque = sign * Math.max(Math.sin(absErr), 0.42);
    } else {
      restoreTorque = Math.sin(err);
    }
    const accel = omega0 * omega0 * restoreTorque - 2 * zeta * omega0 * vel;
    vel += accel * h;
    yaw = wrapAngleRad(yaw + vel * h);
  }

  const finalErr = Math.abs(wrapAngleRad(targetYawRad - yaw));
  const isSettled = finalErr < 0.0012 && Math.abs(vel) < 0.004;
  if (isSettled) {
    yaw = targetYawRad;
    vel = 0;
  }

  return {
    yawRad: yaw,
    angularVelRadPerSec: vel,
    isSettled,
  };
}

// ============================================================================
// 5. PROCEDURAL TEXTURES (SHARP N/S POLE STAMPS + 360° COMPASS ROSE DIAL)
// ============================================================================

function createPoleLetterTexture(
  letter: 'N' | 'S',
  bgColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Subtle translucent backing disk matching pole enamel so edges blend seamlessly
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.fill();

  // Crisp bold white letter N / S
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 156px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillText(letter, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createCompassDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Radial brushed satin aluminum dial face
  const bgGrad = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.49);
  bgGrad.addColorStop(0, '#E2E8F0');
  bgGrad.addColorStop(0.55, '#F8FAFC');
  bgGrad.addColorStop(0.86, '#E2E8F0');
  bgGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.495, 0, Math.PI * 2);
  ctx.fill();

  // Outer precision bezel border
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.482, 0, Math.PI * 2);
  ctx.stroke();

  // Inner boundary ring around the circular stand base
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.27, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair lines N-S and E-W
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.08);
  ctx.lineTo(cx, size * 0.92);
  ctx.moveTo(size * 0.08, cy);
  ctx.lineTo(size * 0.92, cy);
  ctx.stroke();

  // Degree tick marks every 5°, 15°, 45°, 90°
  const outerTickR = size * 0.468;
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const isIntercardinal = deg % 45 === 0 && !isCardinal;
    const isMajor = deg % 15 === 0;

    const tickLen = isCardinal
      ? 44
      : isIntercardinal
        ? 34
        : isMajor
          ? 24
          : 13;
    const innerR = outerTickR - tickLen;

    ctx.strokeStyle =
      deg === 0
        ? '#DC2626'
        : deg === 180
          ? '#2563EB'
          : isCardinal || isIntercardinal
            ? '#0F172A'
            : '#475569';
    ctx.lineWidth = isCardinal ? 8 : isIntercardinal ? 5.5 : isMajor ? 3.5 : 2;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
    ctx.lineTo(cx + Math.cos(rad) * outerTickR, cy + Math.sin(rad) * outerTickR);
    ctx.stroke();
  }

  // Degree numerals (0°, 90°, 180°, 270° and 30° steps)
  ctx.font = '700 28px "JetBrains Mono", "Inter", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const numR = size * 0.398;
  for (let deg = 30; deg < 360; deg += 30) {
    if (deg % 90 === 0) continue;
    const rad = ((deg - 90) * Math.PI) / 180;
    ctx.fillStyle = '#475569';
    ctx.fillText(
      `${deg}°`,
      cx + Math.cos(rad) * numR,
      cy + Math.sin(rad) * numR,
    );
  }

  // Intercardinal labels NE, SE, SW, NW
  const inters: Array<{ label: string; deg: number }> = [
    { label: 'NE', deg: 45 },
    { label: 'SE', deg: 135 },
    { label: 'SW', deg: 225 },
    { label: 'NW', deg: 315 },
  ];
  ctx.font = '800 32px "Inter", system-ui, sans-serif';
  const interR = size * 0.35;
  for (const item of inters) {
    const rad = ((item.deg - 90) * Math.PI) / 180;
    ctx.fillStyle = '#334155';
    ctx.fillText(
      item.label,
      cx + Math.cos(rad) * interR,
      cy + Math.sin(rad) * interR,
    );
  }

  // Bold Cardinal Labels: N (Red), S (Blue), E (Dark), W (Dark)
  // Note: Canvas top (y < cy) maps to -Z (Geographic North) when PlaneGeometry is rotated -PI/2 around X!
  const cardinals: Array<{
    label: string;
    sub: string;
    deg: number;
    color: string;
  }> = [
    { label: 'N', sub: 'Bắc', deg: 0, color: '#DC2626' },
    { label: 'E', sub: 'Đông', deg: 90, color: '#0F172A' },
    { label: 'S', sub: 'Nam', deg: 180, color: '#2563EB' },
    { label: 'W', sub: 'Tây', deg: 270, color: '#0F172A' },
  ];
  const cardR = size * 0.355;
  for (const c of cardinals) {
    const rad = ((c.deg - 90) * Math.PI) / 180;
    const px = cx + Math.cos(rad) * cardR;
    const py = cy + Math.sin(rad) * cardR;

    ctx.fillStyle = c.color;
    ctx.font = '900 66px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(c.label, px, py);

    // Small Vietnamese cardinal subtitle inside the ring
    const subR = size * 0.295;
    ctx.font = '700 22px "Inter", system-ui, sans-serif';
    ctx.fillStyle = c.color;
    ctx.fillText(
      c.sub,
      cx + Math.cos(rad) * subR,
      cy + Math.sin(rad) * subR,
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// 6. 3D PROCEDURAL PBR MODEL BUILDER (HÌNH 19.1 SGK KHTN 7)
// ============================================================================

/**
 * Tạo nửa cánh hình thoi vát cạnh sắc nét cho kim nam châm:
 * - `dirZ = -1` cho nửa cực Bắc (chỉ về -Z),
 * - `dirZ = +1` cho nửa cực Nam (chỉ về +Z).
 */
function buildDiamondNeedleHalfGeometry(dirZ: -1 | 1): THREE.ExtrudeGeometry {
  const halfW = COMPASS_NEEDLE_HALF_WIDTH_M;
  const halfLen = COMPASS_NEEDLE_HALF_LEN_M;
  const thickness = COMPASS_NEEDLE_THICKNESS_M;

  // Vẽ biên dạng 2D trong mặt phẳng XY rồi xoay sang XZ:
  // rotateX(-PI/2) đưa (x, y, z) -> (x, z, -y)
  // Do đó để đầu kim nằm tại z = dirZ * halfLen sau rotateX(-PI/2):
  //   -y = dirZ * halfLen => y = -dirZ * halfLen
  const tipY = -dirZ * halfLen;

  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(0, tipY);
  shape.lineTo(halfW, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.00045,
    bevelSize: 0.00038,
    bevelSegments: 3,
    curveSegments: 8,
  });

  // Căn tâm theo độ dày rồi xoay nằm ngang trong mặt phẳng XZ
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function getCompassNeedleStandRuntime(
  root: THREE.Object3D | null | undefined,
): CompassNeedleStandRuntime | null {
  if (!root) return null;
  const direct = root.userData?.compassNeedleStandRuntime as
    | CompassNeedleStandRuntime
    | undefined;
  if (direct) return direct;
  let found: CompassNeedleStandRuntime | null = null;
  root.traverse((obj) => {
    if (!found && obj.userData?.compassNeedleStandRuntime) {
      found = obj.userData
        .compassNeedleStandRuntime as CompassNeedleStandRuntime;
    }
  });
  return found;
}

/**
 * Dựng mô hình 3D PBR "Kim nam châm trên trục thẳng đứng (La bàn thí nghiệm)".
 * Tự động căn đáy đế bằng `Box3().setFromObject()` sao cho `box.min.y === +0.002 m`
 * (tương đương `TABLE_TOP_Y + 0.002` khi đặt trên mặt bàn thí nghiệm).
 */
export function buildCompassNeedleStandModel(maxAnisotropy = 4): THREE.Group {
  const outerRoot = new THREE.Group();
  outerRoot.name = 'compass_needle_stand_root';

  const visualRoot = new THREE.Group();
  visualRoot.name = 'compass_needle_stand_visual';
  outerRoot.add(visualRoot);

  // --- Shared PBR Materials ---
  // 1. Đế tròn màu xám bạc (#9CA3AF, roughness: 0.45)
  const baseSilverMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#9CA3AF'),
    roughness: 0.45,
    metalness: 0.55,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
    envMapIntensity: 1.15,
  });

  // 2. Đệm cao su chống trượt dưới đáy đế (tương phản roughness >= 0.35)
  const rubberPadMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1F2937'),
    roughness: 0.88,
    metalness: 0.04,
  });

  // 3. Trục kim thẳng đứng inox sáng bóng (metalness: 0.9, roughness: 0.2)
  const stainlessSteelMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E5E7EB'),
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.4,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.5,
  });

  // 4. Cổ giữ trục & mũ trụ tâm kim bằng đồng thau / thép bóng sang trọng
  const pivotCapMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#CBD5E1'),
    metalness: 0.92,
    roughness: 0.16,
    clearcoat: 0.55,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.6,
  });

  // 5. Nửa cực Bắc màu đỏ (#DC2626) & nửa cực Nam màu xanh lam (#2563EB)
  const northRedMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#DC2626'),
    roughness: 0.26,
    metalness: 0.24,
    clearcoat: 0.58,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.15,
  });

  const southBlueMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2563EB'),
    roughness: 0.26,
    metalness: 0.24,
    clearcoat: 0.58,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.15,
  });

  // --- PART 1: Circular Anti-Slip Rubber Pad (under base) ---
  const padGeo = new THREE.CylinderGeometry(
    COMPASS_BASE_RADIUS_BOTTOM_M - 0.0014,
    COMPASS_BASE_RADIUS_BOTTOM_M - 0.0012,
    0.0012,
    36,
  );
  const padMesh = new THREE.Mesh(padGeo, rubberPadMat);
  padMesh.name = 'base_rubber_pad';
  padMesh.position.y = 0.0006;
  padMesh.receiveShadow = true;
  visualRoot.add(padMesh);

  // --- PART 2: Sculpted Tapered Circular Base (LatheGeometry, Ø 4.5 cm) ---
  const baseProfile = [
    new THREE.Vector2(0.0, 0.001),
    new THREE.Vector2(COMPASS_BASE_RADIUS_BOTTOM_M - 0.0008, 0.001),
    new THREE.Vector2(COMPASS_BASE_RADIUS_BOTTOM_M, 0.002),
    new THREE.Vector2(COMPASS_BASE_RADIUS_BOTTOM_M - 0.0004, 0.0034),
    new THREE.Vector2(COMPASS_BASE_RADIUS_TOP_M + 0.001, COMPASS_BASE_HEIGHT_M - 0.0016),
    new THREE.Vector2(COMPASS_BASE_RADIUS_TOP_M, COMPASS_BASE_HEIGHT_M),
    new THREE.Vector2(0.0068, COMPASS_BASE_HEIGHT_M),
    new THREE.Vector2(0.0062, COMPASS_BASE_HEIGHT_M + 0.0008),
    new THREE.Vector2(0.0, COMPASS_BASE_HEIGHT_M + 0.0008),
  ];
  const baseGeo = new THREE.LatheGeometry(baseProfile, 48);
  baseGeo.computeVertexNormals();
  const baseMesh = new THREE.Mesh(baseGeo, baseSilverMat);
  baseMesh.name = 'body';
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  visualRoot.add(baseMesh);

  // Decorative subtle recessed chamfer ring on top of base
  const baseTrimRing = new THREE.Mesh(
    new THREE.TorusGeometry(COMPASS_BASE_RADIUS_TOP_M - 0.0006, 0.00045, 12, 48),
    stainlessSteelMat,
  );
  baseTrimRing.rotation.x = Math.PI * 0.5;
  baseTrimRing.position.y = COMPASS_BASE_HEIGHT_M - 0.0002;
  baseTrimRing.name = 'base_chamfer_ring';
  visualRoot.add(baseTrimRing);

  // --- PART 3: Stepped Ferrule Collar at Center of Base ---
  const ferruleProfile = [
    new THREE.Vector2(0.0015, COMPASS_BASE_HEIGHT_M),
    new THREE.Vector2(0.0056, COMPASS_BASE_HEIGHT_M),
    new THREE.Vector2(0.0052, COMPASS_BASE_HEIGHT_M + 0.0022),
    new THREE.Vector2(0.0036, COMPASS_BASE_HEIGHT_M + 0.0038),
    new THREE.Vector2(0.0026, COMPASS_BASE_HEIGHT_M + COMPASS_FERRULE_HEIGHT_M),
    new THREE.Vector2(0.0015, COMPASS_BASE_HEIGHT_M + COMPASS_FERRULE_HEIGHT_M),
  ];
  const ferruleGeo = new THREE.LatheGeometry(ferruleProfile, 32);
  ferruleGeo.computeVertexNormals();
  const ferruleMesh = new THREE.Mesh(ferruleGeo, pivotCapMat);
  ferruleMesh.name = 'pivot_ferrule';
  ferruleMesh.castShadow = true;
  ferruleMesh.receiveShadow = true;
  visualRoot.add(ferruleMesh);

  // --- PART 4: Vertical Stainless Steel Shaft & Sharp Conical Pivot Tip ---
  const shaftStartY = COMPASS_BASE_HEIGHT_M + COMPASS_FERRULE_HEIGHT_M - 0.0005;
  const shaftGeo = new THREE.CylinderGeometry(
    0.00125,
    0.00155,
    COMPASS_PIN_SHAFT_HEIGHT_M,
    24,
  );
  const shaftMesh = new THREE.Mesh(shaftGeo, stainlessSteelMat);
  shaftMesh.name = 'vertical_pivot_shaft';
  shaftMesh.position.y = shaftStartY + COMPASS_PIN_SHAFT_HEIGHT_M * 0.5;
  shaftMesh.castShadow = true;
  shaftMesh.receiveShadow = true;
  visualRoot.add(shaftMesh);

  const tipStartY = shaftStartY + COMPASS_PIN_SHAFT_HEIGHT_M;
  const tipGeo = new THREE.ConeGeometry(0.00125, COMPASS_PIN_TIP_HEIGHT_M, 24);
  const tipMesh = new THREE.Mesh(tipGeo, stainlessSteelMat);
  tipMesh.name = 'vertical_pivot_tip';
  tipMesh.position.y = tipStartY + COMPASS_PIN_TIP_HEIGHT_M * 0.5;
  tipMesh.castShadow = true;
  visualRoot.add(tipMesh);

  const pivotPointY = tipStartY + COMPASS_PIN_TIP_HEIGHT_M;

  // --- PART 5: Balanced Rhombus Magnetic Needle (360° Free Horizontal Rotation) ---
  const needlePivotGroup = new THREE.Group();
  needlePivotGroup.name = 'magnetic_needle_pivot';
  needlePivotGroup.position.set(0, pivotPointY + 0.0006, 0);
  visualRoot.add(needlePivotGroup);

  // North half (-Z, Red #DC2626)
  const northHalfGeo = buildDiamondNeedleHalfGeometry(-1);
  const northHalfMesh = new THREE.Mesh(northHalfGeo, northRedMat);
  northHalfMesh.name = 'needle_north_pole';
  northHalfMesh.castShadow = true;
  northHalfMesh.receiveShadow = true;
  needlePivotGroup.add(northHalfMesh);

  // South half (+Z, Blue #2563EB)
  const southHalfGeo = buildDiamondNeedleHalfGeometry(1);
  const southHalfMesh = new THREE.Mesh(southHalfGeo, southBlueMat);
  southHalfMesh.name = 'needle_south_pole';
  southHalfMesh.castShadow = true;
  southHalfMesh.receiveShadow = true;
  needlePivotGroup.add(southHalfMesh);

  // Crisp 'N' and 'S' top-surface decals (with polygonOffset to eliminate Z-fighting)
  const decalY = COMPASS_NEEDLE_THICKNESS_M * 0.5 + 0.00052;
  const decalGeo = new THREE.PlaneGeometry(0.0068, 0.0068);
  decalGeo.rotateX(-Math.PI * 0.5);

  const northLetterTex = createPoleLetterTexture('N', '#DC2626', maxAnisotropy);
  const northLetterMat = new THREE.MeshBasicMaterial({
    map: northLetterTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const northLetterMesh = new THREE.Mesh(decalGeo, northLetterMat);
  northLetterMesh.name = 'needle_label_N';
  northLetterMesh.position.set(0, decalY, -COMPASS_NEEDLE_HALF_LEN_M * 0.42);
  northLetterMesh.renderOrder = 3;
  needlePivotGroup.add(northLetterMesh);

  const southLetterTex = createPoleLetterTexture('S', '#2563EB', maxAnisotropy);
  const southLetterMat = new THREE.MeshBasicMaterial({
    map: southLetterTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const southLetterMesh = new THREE.Mesh(decalGeo, southLetterMat);
  southLetterMesh.name = 'needle_label_S';
  southLetterMesh.position.set(0, decalY, COMPASS_NEEDLE_HALF_LEN_M * 0.42);
  southLetterMesh.renderOrder = 3;
  needlePivotGroup.add(southLetterMesh);

  // Central cylindrical jewel pivot cap ("mũ trụ nhỏ ở tâm")
  const capProfile = [
    new THREE.Vector2(0.0022, -0.0036),
    new THREE.Vector2(0.0034, -0.0036),
    new THREE.Vector2(0.0044, -0.0014),
    new THREE.Vector2(0.0046, 0.0016),
    new THREE.Vector2(0.0038, 0.0034),
    new THREE.Vector2(0.0020, 0.0042),
    new THREE.Vector2(0.0, 0.0044),
  ];
  const capGeo = new THREE.LatheGeometry(capProfile, 28);
  capGeo.computeVertexNormals();
  const capMesh = new THREE.Mesh(capGeo, pivotCapMat);
  capMesh.name = 'needle_center_cap';
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  needlePivotGroup.add(capMesh);

  // Subtle brass collar ring around the jewel cap
  const capRingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D97706'),
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.35,
  });
  const capRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.0045, 0.00055, 10, 28),
    capRingMat,
  );
  capRing.rotation.x = Math.PI * 0.5;
  capRing.position.y = 0.0014;
  capRing.name = 'needle_cap_brass_ring';
  needlePivotGroup.add(capRing);

  // --- PART 6: Toggleable N–S–E–W Degree Dial Ring Under Base ---
  const compassDialGroup = new THREE.Group();
  compassDialGroup.name = 'compass_degree_dial_ring';
  compassDialGroup.visible = false; // Mặc định gọn theo đúng Hình 19.1, bật/tắt bằng nút gạt

  const dialPlateMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#CBD5E1'),
    metalness: 0.65,
    roughness: 0.32,
    clearcoat: 0.25,
  });
  const dialPlateGeo = new THREE.CylinderGeometry(
    COMPASS_DIAL_RADIUS_M,
    COMPASS_DIAL_RADIUS_M + 0.0012,
    0.0016,
    64,
  );
  const dialPlateMesh = new THREE.Mesh(dialPlateGeo, dialPlateMat);
  dialPlateMesh.position.y = 0.0008;
  dialPlateMesh.receiveShadow = true;
  compassDialGroup.add(dialPlateMesh);

  const dialRimMesh = new THREE.Mesh(
    new THREE.TorusGeometry(COMPASS_DIAL_RADIUS_M, 0.00075, 12, 64),
    stainlessSteelMat,
  );
  dialRimMesh.rotation.x = Math.PI * 0.5;
  dialRimMesh.position.y = 0.0015;
  compassDialGroup.add(dialRimMesh);

  const dialTex = createCompassDialTexture(maxAnisotropy);
  const dialTopGeo = new THREE.CircleGeometry(COMPASS_DIAL_RADIUS_M - 0.0006, 64);
  dialTopGeo.rotateX(-Math.PI * 0.5);
  const dialTopMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    roughness: 0.35,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const dialTopMesh = new THREE.Mesh(dialTopGeo, dialTopMat);
  dialTopMesh.position.y = 0.0017;
  dialTopMesh.receiveShadow = true;
  compassDialGroup.add(dialTopMesh);

  visualRoot.add(compassDialGroup);

  // --- Exact Ground Alignment using Box3().setFromObject() ---
  // Đảm bảo đáy đế chạm chuẩn mặt bàn tại y = +0.002 m (tương ứng TABLE_TOP_Y + 0.002)
  outerRoot.updateMatrixWorld(true);
  _standBox.setFromObject(visualRoot);
  if (Number.isFinite(_standBox.min.y)) {
    visualRoot.position.y += COMPASS_GROUND_CLEARANCE_M - _standBox.min.y;
  }

  const runtime: CompassNeedleStandRuntime = {
    visualRoot,
    needlePivotGroup,
    compassDialGroup,
    showDial: false,
    currentWorldYawRad: 0,
    angularVelRadPerSec: 0,
    initialized: false,
    hasPrevPos: false,
    prevWorldX: 0,
    prevWorldZ: 0,
    prevVelX: 0,
    prevVelZ: 0,
    lastTargetYawRad: 0,
  };
  outerRoot.userData.compassNeedleStandRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 7. STATE SYNC & 60 FPS REAL-TIME PHYSICS STEPPER
// ============================================================================

export function applyCompassNeedleStandState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const rt = getCompassNeedleStandRuntime(instanceRoot);
  if (!rt) return;
  const showDial = Boolean(instance.instanceState.compassShowDial);
  rt.showDial = showDial;
  rt.compassDialGroup.visible = showDial;
}

/**
 * Cập nhật góc quay kim nam châm theo thời gian thực (60 FPS, 0 độ trễ frame).
 * Trả về `true` nếu kim đang dao động và cần vẽ tiếp khung hình kế tiếp.
 */
export function stepCompassNeedleStandAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  dtRaw: number,
  sources: CompassFieldSources,
): boolean {
  const rt = getCompassNeedleStandRuntime(instanceRoot);
  if (!rt) return false;

  const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);

  // Đồng bộ bật/tắt vòng chia độ N–S–E–W
  const showDial = Boolean(instance.instanceState.compassShowDial);
  if (rt.showDial !== showDial) {
    rt.showDial = showDial;
    rt.compassDialGroup.visible = showDial;
  }

  // Lấy vị trí thế giới của đỉnh trục kim và góc xoay thế giới của chân đế
  instanceRoot.updateMatrixWorld(true);
  rt.needlePivotGroup.getWorldPosition(_needleWorldPos);
  instanceRoot.getWorldQuaternion(_standWorldQuat);
  _standForward.set(0, 0, -1).applyQuaternion(_standWorldQuat);
  const standWorldYawRad = Math.atan2(-_standForward.x, -_standForward.z);

  // Giữ vòng chia độ N–S–E–W luôn định hướng đúng theo Bắc – Nam – Đông – Tây địa lí của phòng Lab
  if (rt.compassDialGroup.visible) {
    rt.compassDialGroup.rotation.y = -standWorldYawRad;
  }

  // Tính tổng hợp từ trường tại vị trí tâm kim nam châm
  const field = computeCompassMagneticFieldMt(_needleWorldPos, sources);

  // Khi mới đặt ra bàn, cho một nhịp lắc khởi động cực nhẹ rồi định hướng đúng Bắc – Nam
  if (!rt.initialized) {
    rt.initialized = true;
    rt.currentWorldYawRad = wrapAngleRad(field.targetWorldYawRad + 0.14);
    rt.angularVelRadPerSec = -0.35;
    rt.lastTargetYawRad = field.targetWorldYawRad;
  }

  // Tính xung quán tính nhẹ khi người dùng kéo di chuyển chân đế la bàn trên bàn/kệ gỗ
  if (rt.hasPrevPos) {
    const vx = (_needleWorldPos.x - rt.prevWorldX) / dt;
    const vz = (_needleWorldPos.z - rt.prevWorldZ) / dt;
    const ax = (vx - rt.prevVelX) / dt;
    const az = (vz - rt.prevVelZ) / dt;
    const accelMag = Math.hypot(ax, az);
    if (accelMag > 0.25) {
      // Tạo mô-men quán tính nhỏ theo phương vuông góc thân kim (giới hạn biên độ an toàn)
      const nx = -Math.sin(rt.currentWorldYawRad);
      const nz = -Math.cos(rt.currentWorldYawRad);
      const crossImpulse = nx * az - nz * ax;
      rt.angularVelRadPerSec += THREE.MathUtils.clamp(
        crossImpulse * 0.018,
        -1.6,
        1.6,
      );
    }
    rt.prevVelX = vx;
    rt.prevVelZ = vz;
  }
  rt.prevWorldX = _needleWorldPos.x;
  rt.prevWorldZ = _needleWorldPos.z;
  rt.hasPrevPos = true;

  // Tích phân dao động tắt dần (Damped Oscillation)
  const step = stepDampedCompassOscillator(
    rt.currentWorldYawRad,
    rt.angularVelRadPerSec,
    field.targetWorldYawRad,
    field.magnitudeMt,
    dt,
  );
  rt.currentWorldYawRad = step.yawRad;
  rt.angularVelRadPerSec = step.angularVelRadPerSec;

  const targetChanged =
    Math.abs(wrapAngleRad(field.targetWorldYawRad - rt.lastTargetYawRad)) >
    0.0005;
  rt.lastTargetYawRad = field.targetWorldYawRad;

  // Gán góc quay cục bộ cho kim hình thoi (bù trừ góc quay của chân đế)
  rt.needlePivotGroup.rotation.y = wrapAngleRad(
    rt.currentWorldYawRad - standWorldYawRad,
  );

  // Lưu telemetry sống để hiển thị nhãn đọc gọn gàng
  compassTelemetryMap.set(instance.instanceId, {
    azimuthDeg: field.azimuthDeg,
    deflectionFromNorthDeg: field.deflectionFromNorthDeg,
    magnitudeMt: field.magnitudeMt,
    sourceMagnitudeMt: field.sourceMagnitudeMt,
    dominantSource: field.dominantSource,
    showDial: rt.showDial,
  });

  return !step.isSettled || targetChanged;
}

// ============================================================================
// 8. LABEL / HUD SUMMARY HELPER
// ============================================================================

export function formatCompassCardinalVi(azimuthDeg: number): string {
  const a = ((azimuthDeg % 360) + 360) % 360;
  if (a >= 337.5 || a < 22.5) return 'Bắc (N)';
  if (a < 67.5) return 'Đông Bắc (NE)';
  if (a < 112.5) return 'Đông (E)';
  if (a < 157.5) return 'Đông Nam (SE)';
  if (a < 202.5) return 'Nam (S)';
  if (a < 247.5) return 'Tây Nam (SW)';
  if (a < 292.5) return 'Tây (W)';
  return 'Tây Bắc (NW)';
}

export function getCompassNeedleStandLabelInfo(inst: SceneInstance): {
  readoutBadge: string;
  isDigitalScale: boolean;
  interactionHint: string;
} {
  const tele = compassTelemetryMap.get(inst.instanceId);
  if (!tele) {
    return {
      readoutBadge: 'Kim Bắc (N): 0° · Bắc · B = 0,05 mT',
      isDigitalScale: true,
      interactionHint:
        'Kéo đặt tự do trên bàn hoặc kệ gỗ · Đưa lại gần nam châm hoặc dây dẫn có dòng điện để quan sát kim lệch theo từ trường tổng hợp.',
    };
  }
  const az = Math.round(tele.azimuthDeg) % 360;
  const dirLabel = formatCompassCardinalVi(az);
  const srcText =
    tele.dominantSource === 'magnet'
      ? 'Nam châm'
      : tele.dominantSource === 'current'
        ? 'Dòng điện'
        : 'Trái Đất';
  return {
    readoutBadge: `Cực N: ${az}° (${dirLabel}) · B = ${tele.magnitudeMt.toFixed(2)} mT · ${srcText}`,
    isDigitalScale: true,
    interactionHint:
      'Kéo đặt tự do trên bàn hoặc kệ gỗ · Đưa lại gần nam châm hoặc mạch điện có dòng điện để quan sát kim dao động tắt dần và lệch theo B⃗_tổng.',
  };
}
