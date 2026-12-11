import * as THREE from 'three';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  FilingMagnetPose,
  MagnetSettleTracker,
  applyTapJitter311,
  computeFilingField,
  createMagnetSettleTracker,
  randomFilingParams,
  resetMagnetSettleTracker,
  stepFiling311,
  updateMagnetSettleTracker,
  F311_SHEET_DEPTH,
  F311_SHEET_MARGIN,
  F311_SHEET_TOP_Y,
  F311_SHEET_WIDTH,
} from './mat-sat-tu-311/dong-co';

/**
 * OPENLAB 3D — BỘ DỤNG CỤ TỪ PHỔ & NAM CHÂM THẲNG 3D (TÁCH RIÊNG 2 THIẾT BỊ)
 * 1. Thanh Nam Châm Thẳng 3D (`bar-magnet-3d`):
 *    - Nam châm thép Alnico hai cực S (xanh navy) – N (đỏ cam) sơn men 2048px sắc nét.
 *    - Có thể đặt tự do trên bàn, kéo đặt lên Tấm từ phổ, trượt, xoay 360°, nhấc lên hoặc đảo cực.
 * 2. Tấm Từ Phổ & Mạt Sắt 3D (`magnetic-spectrum-bar`):
 *    - Tấm nhựa trong phẳng 200 × 150 × 2 mm chia lưới mm, viền nhôm xám, 5000 hạt mạt sắt InstancedMesh,
 *      lọ rắc mạt sắt, lớp đường sức từ B⃗ và kim nam châm thử 3D.
 *    - Tự động tương tác thời gian thực với mọi Thanh nam châm thẳng đặt trên hoặc gần tấm!
 *
 * Coordinate convention:
 * - Inner apparatus local space: 1 unit = 10 mm (1 cm)
 * - Outer OpenLab 3D world space: 1 unit = 1 m
 * - Scale factor: MAGNETIC_WORLD_SCALE = 0.015 (sheet = 0.30 m × 0.225 m; bar magnet = 0.159 m × 0.019 m × 0.023 m)
 */

export const MAGNETIC_WORLD_SCALE = 0.015;

export const MAGNET_LENGTH = 10.6;
export const MAGNET_HEIGHT = 1.25;
export const MAGNET_WIDTH = 1.55;

export const SHEET_WIDTH = 20.0;
export const SHEET_THICKNESS = 0.2;
export const SHEET_DEPTH = 15.0;

export const SHEET_BOTTOM_Y = 0.02;
export const SHEET_TOP_Y = SHEET_BOTTOM_Y + SHEET_THICKNESS; // 0.22

export const MAGNET_REST_BOTTOM_Y = SHEET_TOP_Y + 0.02; // 0.24
export const MAGNET_CENTER_Y = MAGNET_REST_BOTTOM_Y + MAGNET_HEIGHT * 0.5;
export const MAGNET_TOP_Y = MAGNET_REST_BOTTOM_Y + MAGNET_HEIGHT;

export const MAX_MAGNETIC_FILINGS = 5000;

// Shaker bottle resting park position next to the acrylic plate (right-back corner)
export const SHAKER_PARK_X = 11.75;
export const SHAKER_PARK_Y = 1.48;
export const SHAKER_PARK_Z = -4.6;

export type MagnetPolarity = 'S-N' | 'N-S';

export type MagneticSubPartKind =
  | 'compass-probe'
  | 'shaker-bottle'
  | 'acrylic-plate'
  | 'frame-rail';

export interface ExternalBarMagnetInput {
  instanceId: string;
  worldPos: THREE.Vector3;
  /** Unit vector in world space pointing from S pole toward N pole */
  worldNorthDir: THREE.Vector3;
  polarity: MagnetPolarity;
  strength: number;
}

export interface MagneticSpectrumLiveTelemetry {
  magnetDetected: boolean;
  magnetOnSheet: boolean;
  isScattered: boolean;
  filingCount: number;
  showCompassProbe: boolean;
  showFieldLines: boolean;
  probeXMm: number;
  probeZMm: number;
  probeBMagnitudeMt: number;
  probeAngleDeg: number;
  magnetLiftMm: number;
}

const liveTelemetryMap = new Map<string, MagneticSpectrumLiveTelemetry>();

export function getMagneticSpectrumLiveTelemetry(
  instanceId: string,
): MagneticSpectrumLiveTelemetry | undefined {
  return liveTelemetryMap.get(instanceId);
}

// ============================================================================
// 1. PROCEDURAL WEB AUDIO ENGINE (Exact foley from reference project)
// ============================================================================

class MagneticFoleyAudio {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playAcrylicTap(intensity = 1.0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const oscLow = ctx.createOscillator();
    const gainLow = ctx.createGain();
    oscLow.type = 'triangle';
    oscLow.frequency.setValueAtTime(210 * (0.9 + 0.2 * intensity), now);
    oscLow.frequency.exponentialRampToValueAtTime(68, now + 0.085);
    gainLow.gain.setValueAtTime(0.32 * intensity, now);
    gainLow.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    oscLow.connect(gainLow);
    gainLow.connect(ctx.destination);
    oscLow.start(now);
    oscLow.stop(now + 0.1);

    const oscKnock = ctx.createOscillator();
    const gainKnock = ctx.createGain();
    oscKnock.type = 'sine';
    oscKnock.frequency.setValueAtTime(1280, now);
    oscKnock.frequency.exponentialRampToValueAtTime(420, now + 0.028);
    gainKnock.gain.setValueAtTime(0.18 * intensity, now);
    gainKnock.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    oscKnock.connect(gainKnock);
    gainKnock.connect(ctx.destination);
    oscKnock.start(now);
    oscKnock.stop(now + 0.035);

    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env =
        Math.sin((i / bufferSize) * Math.PI) *
        Math.exp(-i / (bufferSize * 0.4));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(5200, now + 0.015);
    bandpass.Q.setValueAtTime(3.2, now + 0.015);
    const gainNoise = ctx.createGain();
    gainNoise.gain.setValueAtTime(0.09 * intensity, now + 0.01);
    gainNoise.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    noise.connect(bandpass);
    bandpass.connect(gainNoise);
    gainNoise.connect(ctx.destination);
    noise.start(now + 0.01);
  }

  public playSprinkleFilings(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.65;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const shakeBurst = 0.5 + 0.5 * Math.sin(t * Math.PI * 6);
      const sparseGrain = Math.random() > 0.65 ? Math.random() * 2 - 1 : 0;
      data[i] = sparseGrain * shakeBurst * Math.sin(t * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(3800, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playPlaceSheet(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.06);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playShakeSheet(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.55;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const swishEnv =
        Math.pow(Math.sin(t * Math.PI * 4), 2) * (1 - t * 0.65);
      data[i] = (Math.random() * 2 - 1) * swishEnv;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, now);
    filter.Q.setValueAtTime(1.8, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.004, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }
}

export const magneticFoleyAudio = new MagneticFoleyAudio();

// ============================================================================
// 2. MAGNETIC DIPOLE & IRON FILING PHYSICS ENGINE (Exact math + 360° yaw support)
// ============================================================================

/**
 * Đợt 3.11 — Mô hình từ trường lưỡng cực NGUỒN CHÂN LÝ DUY NHẤT nằm trong
 * filings311Engine.ts (computeFilingField). Hai hàm dưới đây chỉ là wrapper
 * THREE giữ nguyên chữ ký cũ cho đường sức từ + kim nam châm thử.
 * northAngle: S-N → N ở +X (0 rad); N-S → N ở −X (π rad).
 */
export function computeBField3DAtMagnetPos(
  x: number,
  y: number,
  z: number,
  magX: number,
  magCenterY: number,
  magZ: number,
  polarity: MagnetPolarity,
  strengthMultiplier: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const pose: FilingMagnetPose = {
    cx: magX,
    cz: magZ,
    centerY: magCenterY,
    northAngle: polarity === 'S-N' ? 0 : Math.PI,
    strength: strengthMultiplier,
  };
  const f = computeFilingField(x, y, z, pose);
  out.set(f.bx, f.by, f.bz);
  return out;
}

/**
 * Computes B(x,y,z) for a bar magnet centered at (magX, magCenterY, magZ)
 * oriented at Three.js Y-rotation `magRotY` (where +X points toward N pole).
 * Local +X maps to world (cos rotY, −sin rotY) → northAngle = −rotY.
 */
function computeBField3DRotated(
  x: number,
  y: number,
  z: number,
  magX: number,
  magCenterY: number,
  magZ: number,
  cosRotY: number,
  sinRotY: number,
  strengthMultiplier: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const pose: FilingMagnetPose = {
    cx: magX,
    cz: magZ,
    centerY: magCenterY,
    northAngle: Math.atan2(-sinRotY, cosRotY),
    strength: strengthMultiplier,
  };
  const f = computeFilingField(x, y, z, pose);
  out.set(f.bx, f.by, f.bz);
  return out;
}

export function computeBField3D(
  x: number,
  y: number,
  z: number,
  polarity: MagnetPolarity,
  strengthMultiplier: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  return computeBField3DAtMagnetPos(
    x,
    y,
    z,
    0,
    MAGNET_CENTER_Y,
    0,
    polarity,
    strengthMultiplier,
    out,
  );
}

/**
 * Đợt 3.11 — Dataset mạt sắt KHÔNG còn điểm đích sắp xếp sẵn.
 * Mỗi hạt chỉ có: vị trí rắc ngẫu nhiên ban đầu (init), vị trí/góc hiện tại
 * (curr), và tham số riêng (tốc độ xoay, rung, lệch góc cuối, bán kính bám,
 * tốc độ trượt). Hình từ phổ hình thành ĐỘNG từ trường tại vị trí từng hạt
 * (xem filings311Engine.stepFiling311), không phải từ điểm đích vẽ sẵn.
 */
interface FilingDataset {
  count: number;
  initX: Float32Array;
  initZ: Float32Array;
  initAngle: Float32Array;
  rotRateNorm: Float32Array;
  wobblePhase: Float32Array;
  wobbleAmp: Float32Array;
  alignJitter: Float32Array;
  captureRadius: Float32Array;
  slideSpeed: Float32Array;
  currX: Float32Array;
  currY: Float32Array;
  currZ: Float32Array;
  currAngle: Float32Array;
  currPitch: Float32Array;
  scaleLength: Float32Array;
  scaleThickness: Float32Array;
  colorShade: Float32Array;
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Đợt 3.11 — Tạo dataset mạt sắt CHỈ bằng rắc ngẫu nhiên đều trên tấm.
 * ĐÃ XÓA: mọi điểm bám cực sắp sẵn + mọi đường sức (streamline) truy vết
 * sẵn + lấy mẫu có trọng số theo đường cong. Hình từ phổ KHÔNG còn được
 * "vẽ sẵn" ở đây — nó tự hình thành khi nam châm đặt yên (engine tính
 * trường tại từng hạt rồi cho hạt trượt/xoay theo).
 * polarity/strengthMultiplier giữ lại trong chữ ký để khỏi đổi call-site,
 * nhưng không còn ảnh hưởng tới vị trí rắc ban đầu.
 */
function createFilingDataset(
  count: number,
  _polarity: MagnetPolarity,
  _strengthMultiplier: number,
  seed = 1902,
): FilingDataset {
  const rand = mulberry32(seed);

  const initX = new Float32Array(count);
  const initZ = new Float32Array(count);
  const initAngle = new Float32Array(count);

  const rotRateNorm = new Float32Array(count);
  const wobblePhase = new Float32Array(count);
  const wobbleAmp = new Float32Array(count);
  const alignJitter = new Float32Array(count);
  const captureRadius = new Float32Array(count);
  const slideSpeed = new Float32Array(count);

  const currX = new Float32Array(count);
  const currY = new Float32Array(count);
  const currZ = new Float32Array(count);
  const currAngle = new Float32Array(count);
  const currPitch = new Float32Array(count);

  const scaleLength = new Float32Array(count);
  const scaleThickness = new Float32Array(count);
  const colorShade = new Float32Array(count);

  const halfW = SHEET_WIDTH * 0.46;
  const halfD = SHEET_DEPTH * 0.45;

  for (let i = 0; i < count; i++) {
    // Rắc đều ngẫu nhiên trên toàn tấm (không né nam châm, không theo
    // đường cong nào) — đúng như rắc mạt thật lên tấm nhựa.
    const ix = (rand() * 2 - 1) * halfW * 0.96;
    const iz = (rand() * 2 - 1) * halfD * 0.96;
    const iAngle = rand() * Math.PI * 2;

    initX[i] = ix;
    initZ[i] = iz;
    initAngle[i] = iAngle;

    const params = randomFilingParams(rand);
    rotRateNorm[i] = params.rotRateNorm;
    wobblePhase[i] = params.wobblePhase;
    wobbleAmp[i] = params.wobbleAmp;
    alignJitter[i] = params.alignJitter;
    captureRadius[i] = params.captureRadius;
    slideSpeed[i] = params.slideSpeed;

    currX[i] = ix;
    currY[i] = SHEET_TOP_Y + 0.018;
    currZ[i] = iz;
    currAngle[i] = iAngle;
    currPitch[i] = 0;

    scaleLength[i] = 0.88 + rand() * 0.44;
    scaleThickness[i] = 0.92 + rand() * 0.36;
    colorShade[i] = 0.045 + rand() * 0.075;
  }

  return {
    count,
    initX,
    initZ,
    initAngle,
    rotRateNorm,
    wobblePhase,
    wobbleAmp,
    alignJitter,
    captureRadius,
    slideSpeed,
    currX,
    currY,
    currZ,
    currAngle,
    currPitch,
    scaleLength,
    scaleThickness,
    colorShade,
  };
}

function scatterFilingsOnShake(dataset: FilingDataset, seed: number): void {
  const rand = mulberry32(seed);
  const halfW = SHEET_WIDTH * 0.45;
  const halfD = SHEET_DEPTH * 0.44;

  for (let i = 0; i < dataset.count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 1.2 + rand() * 3.8;
    const rawX =
      dataset.currX[i] * 0.55 +
      (rand() * 2 - 1) * halfW * 0.45 +
      Math.cos(angle) * dist * 0.4;
    const rawZ =
      dataset.currZ[i] * 0.55 +
      (rand() * 2 - 1) * halfD * 0.45 +
      Math.sin(angle) * dist * 0.4;

    dataset.initX[i] = THREE.MathUtils.clamp(rawX, -halfW, halfW);
    dataset.initZ[i] = THREE.MathUtils.clamp(rawZ, -halfD, halfD);
    dataset.initAngle[i] = dataset.currAngle[i] + (rand() - 0.5) * Math.PI * 1.6;
  }
}

interface FieldLineCurveData {
  points: THREE.Vector3[];
  arrowPos: THREE.Vector3;
  arrowDir: THREE.Vector3;
}

function generateFieldLineCurves3D(
  polarity: MagnetPolarity,
  strengthMultiplier = 1.0,
): FieldLineCurveData[] {
  const curves: FieldLineCurveData[] = [];
  const sign = polarity === 'S-N' ? 1 : -1;
  const poleX = MAGNET_LENGTH * 0.44;
  const northX = sign * poleX;
  const southX = -sign * poleX;

  const vec = new THREE.Vector3();
  const yPlane = SHEET_TOP_Y + 0.12;

  const zSeeds = [-1.05, -0.72, -0.45, -0.22, 0.22, 0.45, 0.72, 1.05];
  for (const zSeed of zSeeds) {
    const pts: THREE.Vector3[] = [];
    let cx = northX + sign * 0.25;
    let cz = zSeed;
    const step = 0.18;

    for (let s = 0; s < 160; s++) {
      pts.push(new THREE.Vector3(cx, yPlane, cz));
      computeBField3D(cx, yPlane, cz, polarity, strengthMultiplier, vec);
      const len = Math.hypot(vec.x, vec.z);
      if (len < 1e-4) break;
      cx += (vec.x / len) * step;
      cz += (vec.z / len) * step;

      if (
        Math.abs(cx) > SHEET_WIDTH * 0.47 ||
        Math.abs(cz) > SHEET_DEPTH * 0.46
      ) {
        pts.push(new THREE.Vector3(cx, yPlane, cz));
        break;
      }
      if (Math.hypot(cx - southX, cz) < 0.65 && s > 10) {
        pts.push(new THREE.Vector3(southX, yPlane, cz * 0.5));
        break;
      }
    }

    if (pts.length >= 8) {
      const midIdx = Math.floor(pts.length * 0.5);
      const arrowPos = pts[midIdx].clone();
      const arrowDir = pts[Math.min(pts.length - 1, midIdx + 1)]
        .clone()
        .sub(pts[Math.max(0, midIdx - 1)])
        .normalize();
      curves.push({ points: pts, arrowPos, arrowDir });
    }
  }

  const endAngles = [-0.65, -0.32, 0, 0.32, 0.65];
  for (const ang of endAngles) {
    const pts: THREE.Vector3[] = [];
    let cx = northX + sign * 0.45 * Math.cos(ang);
    let cz = 0.75 * Math.sin(ang);
    const step = 0.18;
    for (let s = 0; s < 48; s++) {
      pts.push(new THREE.Vector3(cx, yPlane, cz));
      computeBField3D(cx, yPlane, cz, polarity, strengthMultiplier, vec);
      const len = Math.hypot(vec.x, vec.z);
      if (len < 1e-4) break;
      cx += (vec.x / len) * step;
      cz += (vec.z / len) * step;
      if (
        Math.abs(cx) > SHEET_WIDTH * 0.47 ||
        Math.abs(cz) > SHEET_DEPTH * 0.46
      ) {
        pts.push(new THREE.Vector3(cx, yPlane, cz));
        break;
      }
    }
    if (pts.length >= 6) {
      const midIdx = Math.floor(pts.length * 0.55);
      const arrowPos = pts[midIdx].clone();
      const arrowDir = pts[Math.min(pts.length - 1, midIdx + 1)]
        .clone()
        .sub(pts[Math.max(0, midIdx - 1)])
        .normalize();
      curves.push({ points: pts, arrowPos, arrowDir });
    }
  }

  for (const ang of endAngles) {
    const pts: THREE.Vector3[] = [];
    let cx = southX - sign * 0.45 * Math.cos(ang);
    let cz = 0.75 * Math.sin(ang);
    const step = 0.18;
    for (let s = 0; s < 48; s++) {
      pts.push(new THREE.Vector3(cx, yPlane, cz));
      computeBField3D(cx, yPlane, cz, polarity, strengthMultiplier, vec);
      const len = Math.hypot(vec.x, vec.z);
      if (len < 1e-4) break;
      cx -= (vec.x / len) * step;
      cz -= (vec.z / len) * step;
      if (
        Math.abs(cx) > SHEET_WIDTH * 0.47 ||
        Math.abs(cz) > SHEET_DEPTH * 0.46
      ) {
        pts.push(new THREE.Vector3(cx, yPlane, cz));
        break;
      }
    }
    if (pts.length >= 6) {
      pts.reverse();
      const midIdx = Math.floor(pts.length * 0.45);
      const arrowPos = pts[midIdx].clone();
      const arrowDir = pts[Math.min(pts.length - 1, midIdx + 1)]
        .clone()
        .sub(pts[Math.max(0, midIdx - 1)])
        .normalize();
      curves.push({ points: pts, arrowPos, arrowDir });
    }
  }

  return curves;
}

// ============================================================================
// 3. PROCEDURAL 3D GRAPHICS (Verbatim meshes, materials, 2048px canvas textures)
// ============================================================================

function tagSubPart(root: THREE.Object3D, part: MagneticSubPartKind): void {
  root.userData.magneticSubPart = part;
  root.traverse((child) => {
    child.userData.magneticSubPart = part;
  });
}

function createMagnetEnamelTextures(
  includeLetters: boolean,
  maxAnisotropy: number,
): {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const width = 2048;
  const height = includeLetters ? 300 : 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const midX = width * 0.5;

  const navyGrad = ctx.createLinearGradient(0, 0, midX, 0);
  navyGrad.addColorStop(0.0, '#09163d');
  navyGrad.addColorStop(0.06, '#0d2057');
  navyGrad.addColorStop(0.88, '#102769');
  navyGrad.addColorStop(1.0, '#0c1d4f');
  ctx.fillStyle = navyGrad;
  ctx.fillRect(0, 0, midX, height);

  const redGrad = ctx.createLinearGradient(midX, 0, width, 0);
  redGrad.addColorStop(0.0, '#c81c06');
  redGrad.addColorStop(0.08, '#df2208');
  redGrad.addColorStop(0.9, '#d11c06');
  redGrad.addColorStop(0.96, '#9e1404');
  redGrad.addColorStop(1.0, '#730e03');
  ctx.fillStyle = redGrad;
  ctx.fillRect(midX, 0, width - midX, height);

  const seamWidth = 20;
  const seamGrad = ctx.createLinearGradient(
    midX - seamWidth * 0.5,
    0,
    midX + seamWidth * 0.5,
    0,
  );
  seamGrad.addColorStop(0.0, 'rgba(12, 29, 79, 1)');
  seamGrad.addColorStop(0.35, 'rgba(26, 22, 56, 0.96)');
  seamGrad.addColorStop(0.65, 'rgba(155, 24, 10, 0.96)');
  seamGrad.addColorStop(1.0, 'rgba(200, 28, 6, 1)');
  ctx.fillStyle = seamGrad;
  ctx.fillRect(midX - seamWidth * 0.5, 0, seamWidth, height);

  let seed = 4219;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4800; i++) {
    const gx = nextRand() * width;
    const gy = nextRand() * height;
    const alpha = 0.02 + nextRand() * 0.03;
    ctx.fillStyle =
      nextRand() > 0.5
        ? `rgba(255,255,255,${alpha})`
        : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(gx, gy, 2 + nextRand() * 4, 1.5);
  }

  const edgeShadeTop = ctx.createLinearGradient(0, 0, 0, 12);
  edgeShadeTop.addColorStop(0, 'rgba(255,255,255,0.22)');
  edgeShadeTop.addColorStop(0.35, 'rgba(255,255,255,0.04)');
  edgeShadeTop.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = edgeShadeTop;
  ctx.fillRect(0, 0, width, 12);

  const edgeShadeBot = ctx.createLinearGradient(0, height - 14, 0, height);
  edgeShadeBot.addColorStop(0, 'rgba(0,0,0,0)');
  edgeShadeBot.addColorStop(0.65, 'rgba(0,0,0,0.14)');
  edgeShadeBot.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = edgeShadeBot;
  ctx.fillRect(0, height - 14, width, 14);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, width, height);

  for (let i = 0; i < 6500; i++) {
    const gx = nextRand() * width;
    const gy = nextRand() * height;
    const v = 112 + Math.floor(nextRand() * 32);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(gx, gy, 2 + nextRand() * 3, 2);
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#3f3f3f';
  rCtx.fillRect(0, 0, width, height);

  for (let i = 0; i < 2400; i++) {
    const gx = nextRand() * width;
    const gy = nextRand() * height;
    const v = 56 + Math.floor(nextRand() * 24);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(gx, gy, 4 + nextRand() * 8, 2);
  }

  if (includeLetters) {
    const fontStr =
      '700 188px "Outfit", "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
    const leftLetterX = width * 0.088;
    const rightLetterX = width * 0.912;
    const centerY = height * 0.52;

    ctx.font = fontStr;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillText('S', leftLetterX + 2, centerY + 2);
    ctx.fillText('N', rightLetterX + 2, centerY + 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillText('S', leftLetterX, centerY);
    ctx.fillText('N', rightLetterX, centerY);

    bCtx.font = fontStr;
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillStyle = '#282828';
    bCtx.fillText('S', leftLetterX, centerY);
    bCtx.fillText('N', rightLetterX, centerY);

    rCtx.font = fontStr;
    rCtx.textAlign = 'center';
    rCtx.textBaseline = 'middle';
    rCtx.fillStyle = '#a0a0a0';
    rCtx.fillText('S', leftLetterX, centerY);
    rCtx.fillText('N', rightLetterX, centerY);
  }

  const albedoMap = new THREE.CanvasTexture(colorCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;
  albedoMap.minFilter = THREE.LinearMipmapLinearFilter;
  albedoMap.magFilter = THREE.LinearFilter;
  albedoMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  return { albedoMap, bumpMap, roughnessMap };
}

function createAcrylicGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1536;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cols = 20;
  const rows = 15;
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 2;

  for (let c = 1; c < cols; c++) {
    const x = c * cellW;
    ctx.beginPath();
    ctx.moveTo(x, 48);
    ctx.lineTo(x, canvas.height - 48);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const y = r * cellH;
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(canvas.width - 48, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(canvas.width * 0.5, 48);
  ctx.lineTo(canvas.width * 0.5, canvas.height - 48);
  ctx.moveTo(48, canvas.height * 0.5);
  ctx.lineTo(canvas.width - 48, canvas.height * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.font = '600 34px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    'TẤM NHỰA TRONG PHẲNG: 200 × 150 × 2 mm',
    canvas.width - 56,
    canvas.height - 56,
  );

  ctx.textAlign = 'left';
  ctx.fillText(
    'HÌNH 19.2 — TỪ PHỔ CỦA NAM CHÂM THẲNG',
    56,
    canvas.height - 56,
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createBarMagnetGroup(
  maxAnisotropy: number,
  centerY: number,
): {
  group: THREE.Group;
  polarityWrapper: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'BarMagnetRoot';

  const polarityWrapper = new THREE.Group();
  polarityWrapper.name = 'BarMagnetPolarityWrapper';
  polarityWrapper.position.set(0, centerY, 0);
  group.add(polarityWrapper);

  const halfL = MAGNET_LENGTH * 0.5;
  const bevel = 0.022;
  const halfBodyLen = halfL - bevel * 2;

  const rectW = MAGNET_WIDTH - bevel * 2;
  const rectH = MAGNET_HEIGHT - bevel * 2;
  const shape = new THREE.Shape();
  const r = 0.015;
  const hw = rectW * 0.5;
  const hh = rectH * 0.5;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 1,
    depth: halfBodyLen,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  };

  const halfBarGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  halfBarGeo.rotateY(Math.PI * 0.5);
  halfBarGeo.computeVertexNormals();

  const southMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c1e54'),
    metalness: 0.22,
    roughness: 0.25,
    clearcoat: 0.62,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.6,
  });
  const southMesh = new THREE.Mesh(halfBarGeo, southMat);
  southMesh.position.set(-(halfL - bevel), 0, 0);
  southMesh.castShadow = true;
  southMesh.receiveShadow = true;
  polarityWrapper.add(southMesh);

  const northMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d61e06'),
    metalness: 0.22,
    roughness: 0.25,
    clearcoat: 0.62,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.6,
  });
  const northMesh = new THREE.Mesh(halfBarGeo, northMat);
  northMesh.position.set(bevel, 0, 0);
  northMesh.castShadow = true;
  northMesh.receiveShadow = true;
  polarityWrapper.add(northMesh);

  const topTex = createMagnetEnamelTextures(true, maxAnisotropy);
  const topFaceGeo = new THREE.PlaneGeometry(
    MAGNET_LENGTH - bevel * 2.2,
    MAGNET_WIDTH - bevel * 2.2,
  );
  const topFaceMat = new THREE.MeshPhysicalMaterial({
    map: topTex.albedoMap,
    bumpMap: topTex.bumpMap,
    bumpScale: 0.014,
    roughnessMap: topTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.18,
    clearcoat: 0.58,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const topFaceMesh = new THREE.Mesh(topFaceGeo, topFaceMat);
  topFaceMesh.rotation.x = -Math.PI * 0.5;
  topFaceMesh.position.set(0, MAGNET_HEIGHT * 0.5 + 0.002, 0);
  topFaceMesh.receiveShadow = true;
  polarityWrapper.add(topFaceMesh);

  const sideTex = createMagnetEnamelTextures(false, maxAnisotropy);
  const sideFaceGeo = new THREE.PlaneGeometry(
    MAGNET_LENGTH - bevel * 2.2,
    MAGNET_HEIGHT - bevel * 2.2,
  );
  const backSideFaceGeo = sideFaceGeo.clone();
  const backUv = backSideFaceGeo.attributes.uv;
  for (let i = 0; i < backUv.count; i++) {
    backUv.setX(i, 1.0 - backUv.getX(i));
  }
  backUv.needsUpdate = true;

  const sideFaceMat = new THREE.MeshPhysicalMaterial({
    map: sideTex.albedoMap,
    bumpMap: sideTex.bumpMap,
    bumpScale: 0.012,
    roughnessMap: sideTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.2,
    clearcoat: 0.58,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const frontFaceMesh = new THREE.Mesh(sideFaceGeo, sideFaceMat);
  frontFaceMesh.position.set(0, 0, MAGNET_WIDTH * 0.5 + 0.002);
  frontFaceMesh.receiveShadow = true;
  polarityWrapper.add(frontFaceMesh);

  const backFaceMesh = new THREE.Mesh(backSideFaceGeo, sideFaceMat);
  backFaceMesh.rotation.y = Math.PI;
  backFaceMesh.position.set(0, 0, -(MAGNET_WIDTH * 0.5 + 0.002));
  backFaceMesh.receiveShadow = true;
  polarityWrapper.add(backFaceMesh);

  const endCapGeo = new THREE.PlaneGeometry(
    MAGNET_WIDTH - bevel * 2.2,
    MAGNET_HEIGHT - bevel * 2.2,
  );
  const southEndMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#091333'),
    metalness: 0.65,
    roughness: 0.32,
    envMapIntensity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const northEndMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#661004'),
    metalness: 0.65,
    roughness: 0.32,
    envMapIntensity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const leftEndMesh = new THREE.Mesh(endCapGeo, southEndMat);
  leftEndMesh.rotation.y = -Math.PI * 0.5;
  leftEndMesh.position.set(-halfL - 0.002, 0, 0);
  polarityWrapper.add(leftEndMesh);

  const rightEndMesh = new THREE.Mesh(endCapGeo, northEndMat);
  rightEndMesh.rotation.y = Math.PI * 0.5;
  rightEndMesh.position.set(halfL + 0.002, 0, 0);
  polarityWrapper.add(rightEndMesh);

  const outlineBox = new THREE.BoxGeometry(
    MAGNET_LENGTH,
    MAGNET_HEIGHT,
    MAGNET_WIDTH,
  );
  const edgesGeo = new THREE.EdgesGeometry(outlineBox, 15);
  outlineBox.dispose();
  const edgesMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#050814'),
    transparent: true,
    opacity: 0.55,
  });
  const edgesLines = new THREE.LineSegments(edgesGeo, edgesMat);
  polarityWrapper.add(edgesLines);

  return { group, polarityWrapper };
}

function createAcrylicSheetGroup(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): {
  group: THREE.Group;
  plateMesh: THREE.Mesh;
  plateMat: THREE.MeshPhysicalMaterial;
  frostedUnderlayMat: THREE.MeshStandardMaterial;
  rippleRing: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  group.name = 'AcrylicSheetGroup';

  const plateGeo = new THREE.BoxGeometry(
    SHEET_WIDTH,
    SHEET_THICKNESS,
    SHEET_DEPTH,
  );
  const plateMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f8fafc'),
    metalness: 0.1,
    roughness: 0.06,
    transmission: 0,
    envMapIntensity: 0.8,
    transparent: true,
    opacity: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });

  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.name = 'AcrylicPlateMesh';
  plateMesh.position.set(0, SHEET_BOTTOM_Y + SHEET_THICKNESS * 0.5, 0);
  plateMesh.receiveShadow = true;
  plateMesh.renderOrder = 2;
  tagSubPart(plateMesh, 'acrylic-plate');
  group.add(plateMesh);

  const underlayGeo = new THREE.PlaneGeometry(
    SHEET_WIDTH - 0.25,
    SHEET_DEPTH - 0.25,
  );
  const frostedUnderlayMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f8fafc'),
    roughness: 0.55,
    metalness: 0.0,
    envMapIntensity: 0.35,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const underlayMesh = new THREE.Mesh(underlayGeo, frostedUnderlayMat);
  underlayMesh.rotation.x = -Math.PI * 0.5;
  underlayMesh.position.set(0, SHEET_TOP_Y - 0.005, 0);
  underlayMesh.receiveShadow = true;
  underlayMesh.renderOrder = 2;
  tagSubPart(underlayMesh, 'acrylic-plate');
  group.add(underlayMesh);

  const gridTex = createAcrylicGridTexture(maxAnisotropy);
  const gridGeo = new THREE.PlaneGeometry(
    SHEET_WIDTH - 0.2,
    SHEET_DEPTH - 0.2,
  );
  const gridMat = new THREE.MeshBasicMaterial({
    map: gridTex,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const gridMesh = new THREE.Mesh(gridGeo, gridMat);
  gridMesh.rotation.x = -Math.PI * 0.5;
  gridMesh.position.set(0, SHEET_TOP_Y + 0.002, 0);
  gridMesh.renderOrder = 3;
  tagSubPart(gridMesh, 'acrylic-plate');
  group.add(gridMesh);

  const railMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#334155'),
    metalness: 0.82,
    roughness: 0.28,
    envMapIntensity: 0.75,
  });
  const railThickness = 0.24;
  const railHeight = SHEET_THICKNESS + 0.06;
  const railCenterY = SHEET_BOTTOM_Y + SHEET_THICKNESS * 0.5;

  const railsGroup = new THREE.Group();
  railsGroup.name = 'AcrylicFrameRails';

  const longRailGeo = new THREE.BoxGeometry(
    SHEET_WIDTH + railThickness * 2,
    railHeight,
    railThickness,
  );
  const northRail = new THREE.Mesh(longRailGeo, railMat);
  northRail.position.set(
    0,
    railCenterY,
    -SHEET_DEPTH * 0.5 - railThickness * 0.5,
  );
  railsGroup.add(northRail);

  const southRail = new THREE.Mesh(longRailGeo, railMat);
  southRail.position.set(
    0,
    railCenterY,
    SHEET_DEPTH * 0.5 + railThickness * 0.5,
  );
  railsGroup.add(southRail);

  const shortRailGeo = new THREE.BoxGeometry(
    railThickness,
    railHeight,
    SHEET_DEPTH,
  );
  const westRail = new THREE.Mesh(shortRailGeo, railMat);
  westRail.position.set(
    -SHEET_WIDTH * 0.5 - railThickness * 0.5,
    railCenterY,
    0,
  );
  railsGroup.add(westRail);

  const eastRail = new THREE.Mesh(shortRailGeo, railMat);
  eastRail.position.set(
    SHEET_WIDTH * 0.5 + railThickness * 0.5,
    railCenterY,
    0,
  );
  railsGroup.add(eastRail);

  tagSubPart(railsGroup, 'frame-rail');
  group.add(railsGroup);

  const rippleGeo = new THREE.RingGeometry(0.25, 0.42, 48);
  rippleGeo.rotateX(-Math.PI * 0.5);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38bdf8'),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rippleRing = new THREE.Mesh(rippleGeo, rippleMat);
  rippleRing.position.set(0, SHEET_TOP_Y + 0.025, 0);
  rippleRing.renderOrder = 5;
  rippleRing.raycast = () => {};
  group.add(rippleRing);

  return {
    group,
    plateMesh,
    plateMat,
    frostedUnderlayMat,
    rippleRing,
    rippleMat,
  };
}

function createShakerBottleGroup(): THREE.Group {
  const shaker = new THREE.Group();
  shaker.name = 'IronFilingsShaker';

  const bodyGeo = new THREE.CylinderGeometry(0.75, 0.78, 2.4, 28);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#334155'),
    metalness: 0.75,
    roughness: 0.28,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  shaker.add(bodyMesh);

  const bandGeo = new THREE.CylinderGeometry(0.79, 0.79, 0.85, 28);
  const bandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f59e0b'),
    metalness: 0.45,
    roughness: 0.4,
  });
  const bandMesh = new THREE.Mesh(bandGeo, bandMat);
  shaker.add(bandMesh);

  const capGeo = new THREE.CylinderGeometry(0.82, 0.76, 0.42, 28);
  const capMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cbd5e1'),
    metalness: 0.9,
    roughness: 0.2,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = -1.3;
  shaker.add(capMesh);

  shaker.position.set(SHAKER_PARK_X, SHAKER_PARK_Y, SHAKER_PARK_Z);
  shaker.rotation.z = Math.PI;
  shaker.visible = true;
  tagSubPart(shaker, 'shaker-bottle');
  return shaker;
}

function createIronFilingsInstancedMesh(maxCount: number): THREE.InstancedMesh {
  const sliverGeo = new THREE.CylinderGeometry(0.017, 0.022, 0.29, 6, 1);
  sliverGeo.rotateZ(Math.PI * 0.5);
  sliverGeo.computeVertexNormals();

  const filingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.48,
    roughness: 0.34,
    envMapIntensity: 0.55,
  });

  const instancedMesh = new THREE.InstancedMesh(
    sliverGeo,
    filingMat,
    maxCount,
  );
  instancedMesh.name = 'IronFilingsInstanced';
  instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  instancedMesh.castShadow = false;
  instancedMesh.receiveShadow = true;
  instancedMesh.frustumCulled = false;
  instancedMesh.renderOrder = 4;
  instancedMesh.raycast = () => {};
  return instancedMesh;
}

function buildFieldLinesGroup(polarity: MagnetPolarity): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MagneticFieldLinesGroup';

  const curvesData = generateFieldLineCurves3D(polarity, 1.0);

  const tubeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ea580c'),
    emissive: new THREE.Color('#c2410c'),
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.28,
    transparent: true,
    opacity: 0.94,
  });

  const coneGeo = new THREE.ConeGeometry(0.15, 0.4, 14);
  coneGeo.rotateZ(-Math.PI * 0.5);

  const coneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f59e0b'),
    emissive: new THREE.Color('#d97706'),
    emissiveIntensity: 0.55,
    roughness: 0.18,
  });

  for (const item of curvesData) {
    if (item.points.length < 3) continue;
    const curve = new THREE.CatmullRomCurve3(item.points);
    const tubeGeo = new THREE.TubeGeometry(
      curve,
      Math.min(64, item.points.length * 2),
      0.036,
      8,
      false,
    );
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    tubeMesh.renderOrder = 6;
    tubeMesh.raycast = () => {};
    group.add(tubeMesh);

    const arrowMesh = new THREE.Mesh(coneGeo, coneMat);
    arrowMesh.position.copy(item.arrowPos);
    const yaw = Math.atan2(item.arrowDir.z, item.arrowDir.x);
    arrowMesh.rotation.y = -yaw;
    arrowMesh.renderOrder = 6;
    arrowMesh.raycast = () => {};
    group.add(arrowMesh);
  }

  return group;
}

function createCompassProbeGroup(): {
  group: THREE.Group;
  needleGroup: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'TestCompassProbe';

  const rimGeo = new THREE.TorusGeometry(0.95, 0.08, 12, 36);
  rimGeo.rotateX(Math.PI * 0.5);
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eab308'),
    metalness: 0.85,
    roughness: 0.22,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.08;
  group.add(rimMesh);

  const baseGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.06, 32);
  const baseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0f172a'),
    roughness: 0.5,
    metalness: 0.2,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0.03;
  group.add(baseMesh);

  const needleGroup = new THREE.Group();
  needleGroup.position.y = 0.11;
  group.add(needleGroup);

  const northHalfGeo = new THREE.ConeGeometry(0.14, 0.72, 4);
  northHalfGeo.rotateZ(-Math.PI * 0.5);
  northHalfGeo.translate(0.36, 0, 0);
  const northHalfMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ef4444'),
    emissive: new THREE.Color('#991b1b'),
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.4,
  });
  const northNeedle = new THREE.Mesh(northHalfGeo, northHalfMat);
  needleGroup.add(northNeedle);

  const southHalfGeo = new THREE.ConeGeometry(0.14, 0.72, 4);
  southHalfGeo.rotateZ(Math.PI * 0.5);
  southHalfGeo.translate(-0.36, 0, 0);
  const southHalfMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b82f6'),
    emissive: new THREE.Color('#1d4ed8'),
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.4,
  });
  const southNeedle = new THREE.Mesh(southHalfGeo, southHalfMat);
  needleGroup.add(southNeedle);

  const capGeo = new THREE.SphereGeometry(0.11, 16, 16);
  const capMesh = new THREE.Mesh(capGeo, rimMat);
  needleGroup.add(capMesh);

  group.position.set(0, SHEET_TOP_Y + 0.04, 4.2);
  tagSubPart(group, 'compass-probe');
  return { group, needleGroup };
}

// ============================================================================
// 4. STANDALONE BAR MAGNET EQUIPMENT (`bar-magnet-3d`)
// ============================================================================

export interface StandaloneBarMagnetRuntime {
  scaledRoot: THREE.Group;
  polarityWrapper: THREE.Group;
  polarity: MagnetPolarity;
  currentPolarityRotY: number;
  strength: number;
}

export function getStandaloneBarMagnetRuntime(
  root: THREE.Object3D | null | undefined,
): StandaloneBarMagnetRuntime | null {
  if (!root) return null;
  const direct = root.userData?.standaloneBarMagnetRuntime as
    | StandaloneBarMagnetRuntime
    | undefined;
  if (direct) return direct;
  let found: StandaloneBarMagnetRuntime | null = null;
  root.traverse((obj) => {
    if (!found && obj.userData?.standaloneBarMagnetRuntime) {
      found = obj.userData
        .standaloneBarMagnetRuntime as StandaloneBarMagnetRuntime;
    }
  });
  return found;
}

/**
 * Builds the Standalone 3D Bar Magnet (`bar-magnet-3d`), anchored cleanly at base y = 0
 * with exact verbatim 2048px enamel textures, beveled steel geometry, and S / N stamps.
 */
export function buildStandaloneBarMagnetModel(
  maxAnisotropy = 4,
): THREE.Group {
  const outerRoot = new THREE.Group();
  outerRoot.name = 'standalone_bar_magnet_outer_root';

  const scaledRoot = new THREE.Group();
  scaledRoot.name = 'bar_magnet_scaled_world';
  scaledRoot.scale.setScalar(MAGNETIC_WORLD_SCALE);
  outerRoot.add(scaledRoot);

  // Rest flat on y = 0 (centerY = MAGNET_HEIGHT * 0.5)
  const { group: magnetGroup, polarityWrapper } = createBarMagnetGroup(
    maxAnisotropy,
    MAGNET_HEIGHT * 0.5,
  );
  scaledRoot.add(magnetGroup);

  const runtime: StandaloneBarMagnetRuntime = {
    scaledRoot,
    polarityWrapper,
    polarity: 'S-N',
    currentPolarityRotY: 0,
    strength: 1.0,
  };
  outerRoot.userData.standaloneBarMagnetRuntime = runtime;
  return outerRoot;
}

export function applyStandaloneBarMagnetState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const rt = getStandaloneBarMagnetRuntime(instanceRoot);
  if (!rt) return;
  rt.polarity = instance.instanceState.magneticPolarity === 'N-S' ? 'N-S' : 'S-N';
  if (typeof instance.instanceState.magneticStrength === 'number') {
    rt.strength = THREE.MathUtils.clamp(
      instance.instanceState.magneticStrength,
      0.5,
      1.5,
    );
  }
}

export function stepStandaloneBarMagnetAnimation(
  instanceRoot: THREE.Object3D,
  dtRaw: number,
): boolean {
  const rt = getStandaloneBarMagnetRuntime(instanceRoot);
  if (!rt) return false;
  const dt = Math.min(Math.max(dtRaw, 0.001), 0.06);
  const targetRot = rt.polarity === 'S-N' ? 0 : Math.PI;
  const diff = Math.abs(targetRot - rt.currentPolarityRotY);
  if (diff > 0.001) {
    rt.currentPolarityRotY = THREE.MathUtils.damp(
      rt.currentPolarityRotY,
      targetRot,
      6.0,
      dt,
    );
    rt.polarityWrapper.rotation.y = rt.currentPolarityRotY;
    return true;
  }
  rt.currentPolarityRotY = targetRot;
  rt.polarityWrapper.rotation.y = targetRot;
  return false;
}

export function getStandaloneBarMagnetLabelInfo(inst: SceneInstance): {
  readoutBadge: string;
  isDigitalScale: boolean;
  interactionHint: string;
} {
  const pol: MagnetPolarity =
    inst.instanceState.magneticPolarity === 'N-S' ? 'N-S' : 'S-N';
  const strength = inst.instanceState.magneticStrength ?? 1.0;
  return {
    readoutBadge: `Nam châm thẳng ${pol} · B₀=${strength.toFixed(1)}×`,
    isDigitalScale: true,
    interactionHint:
      'Kéo Thanh nam châm đặt lên Tấm từ phổ để mạt sắt xếp theo đường sức từ · Kéo ra ngoài hoặc chuột phải (mũi tên xanh) để nhấc lên/xoay · Nhấp đúp để đảo cực.',
  };
}

// ============================================================================
// 5. STANDALONE MAGNETIC SPECTRUM PLATE EQUIPMENT (`magnetic-spectrum-bar`)
// ============================================================================

export interface MagneticSpectrumRuntime {
  apparatusRoot: THREE.Group;
  acrylicGroup: THREE.Group;
  plateMesh: THREE.Mesh;
  frostedUnderlayMat: THREE.MeshStandardMaterial;
  rippleRing: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
  shakerGroup: THREE.Group;
  instancedFilings: THREE.InstancedMesh;
  fieldLinesContainer: THREE.Group;
  compassGroup: THREE.Group;
  compassNeedle: THREE.Group;

  dataset: FilingDataset;

  // Dynamic settings
  filingsSprinkled: boolean;
  showFieldLines: boolean;
  showCompassProbe: boolean;
  filingCount: number;
  sheetOpacity: number;

  // Tracked external magnet state in plate-local coordinates
  wasMagnetOnSheet: boolean;
  hadMagnetBefore: boolean;

  // Đợt 3.11 — Bộ theo dõi "nam châm đã đặt yên" (Quy tắc 3): chỉ khi
  // nam châm đặt xuống và dừng hẳn thì mạt mới được tính toán.
  magnetSettle: MagnetSettleTracker;

  // Shake & Tap effects
  isScatteredMode: boolean;
  shakeEnergy: number;
  shakeTime: number;
  manualSheetOffsetX: number;
  manualSheetOffsetZ: number;
  isManualSheetShakeDrag: boolean;

  tapEnergy: number;
  tapWaveTime: number;
  tapImpactX: number;
  tapImpactZ: number;

  // Shaker bottle drag & auto-sprinkle animation
  shakerAutoAnimTime: number;
  isManualShakerDrag: boolean;
  manualShakerX: number;
  manualShakerY: number;
  manualShakerZ: number;
  shakerSprinkleCooldown: number;
  sprinkleAnimProgress: number;

  // Test compass probe
  probeX: number;
  probeZ: number;
  probeNeedleAngle: number;

  seedCounter: number;
  lastTelemetryWriteMs: number;
}

// Pre-allocated scratch math objects (zero GC per frame)
const _dummyMatrix = new THREE.Matrix4();
const _invApparatusMat = new THREE.Matrix4();
const _apparatusWorldQuat = new THREE.Quaternion();
const _invApparatusQuat = new THREE.Quaternion();
const _localMagPos = new THREE.Vector3();
const _localNorthDir = new THREE.Vector3();
const _posVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _bVec = new THREE.Vector3();
const _bSum = new THREE.Vector3();
const _color = new THREE.Color();

function applyFilingColors(
  mesh: THREE.InstancedMesh,
  ds: FilingDataset,
): void {
  for (let i = 0; i < ds.count; i++) {
    const shade = ds.colorShade[i];
    _color.setRGB(shade, shade * 1.03, shade * 1.08);
    mesh.setColorAt(i, _color);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

export function getMagneticSpectrumRuntime(
  root: THREE.Object3D | null | undefined,
): MagneticSpectrumRuntime | null {
  if (!root) return null;
  const direct = root.userData?.magneticSpectrumRuntime as
    | MagneticSpectrumRuntime
    | undefined;
  if (direct) return direct;
  let found: MagneticSpectrumRuntime | null = null;
  root.traverse((obj) => {
    if (!found && obj.userData?.magneticSpectrumRuntime) {
      found = obj.userData.magneticSpectrumRuntime as MagneticSpectrumRuntime;
    }
  });
  return found;
}

/**
 * Builds the Standalone Magnetic Spectrum Acrylic Plate + Iron Filings + Shaker + Field Lines + Compass
 * (NO built-in bar magnet — reacts live to any standalone `bar-magnet-3d` placed on/near it!).
 */
export function buildMagneticSpectrumModel(
  isSoftwareGl = false,
  maxAnisotropy = 4,
): THREE.Group {
  const outerRoot = new THREE.Group();
  outerRoot.name = 'magnetic_spectrum_outer_root';

  const apparatusRoot = new THREE.Group();
  apparatusRoot.name = 'magnetic_spectrum_scaled_world';
  apparatusRoot.scale.setScalar(MAGNETIC_WORLD_SCALE);
  outerRoot.add(apparatusRoot);

  const {
    group: acrylicGroup,
    plateMesh,
    frostedUnderlayMat,
    rippleRing,
    rippleMat,
  } = createAcrylicSheetGroup(isSoftwareGl, maxAnisotropy);
  apparatusRoot.add(acrylicGroup);

  const shakerGroup = createShakerBottleGroup();
  apparatusRoot.add(shakerGroup);

  const instancedFilings = createIronFilingsInstancedMesh(MAX_MAGNETIC_FILINGS);
  apparatusRoot.add(instancedFilings);

  const fieldLinesContainer = new THREE.Group();
  fieldLinesContainer.name = 'FieldLinesContainer';
  const lines = buildFieldLinesGroup('S-N');
  while (lines.children.length > 0) {
    fieldLinesContainer.add(lines.children[0]);
  }
  fieldLinesContainer.visible = false;
  apparatusRoot.add(fieldLinesContainer);

  const { group: compassGroup, needleGroup: compassNeedle } =
    createCompassProbeGroup();
  compassGroup.visible = false;
  apparatusRoot.add(compassGroup);

  const initialDataset = createFilingDataset(
    MAX_MAGNETIC_FILINGS,
    'S-N',
    1.0,
    1902,
  );
  applyFilingColors(instancedFilings, initialDataset);

  // Immediately write initial scattered matrices so first frame renders evenly distributed filings
  const activeCount = 4200;
  instancedFilings.count = activeCount;
  for (let i = 0; i < activeCount; i++) {
    _posVec.set(
      initialDataset.currX[i],
      initialDataset.currY[i],
      initialDataset.currZ[i],
    );
    _euler.set(0, -initialDataset.currAngle[i], 0, 'YXZ');
    _quat.setFromEuler(_euler);
    _scaleVec.set(
      initialDataset.scaleLength[i],
      initialDataset.scaleThickness[i],
      initialDataset.scaleThickness[i],
    );
    _dummyMatrix.compose(_posVec, _quat, _scaleVec);
    instancedFilings.setMatrixAt(i, _dummyMatrix);
  }
  instancedFilings.instanceMatrix.needsUpdate = true;

  const runtime: MagneticSpectrumRuntime = {
    apparatusRoot,
    acrylicGroup,
    plateMesh,
    frostedUnderlayMat,
    rippleRing,
    rippleMat,
    shakerGroup,
    instancedFilings,
    fieldLinesContainer,
    compassGroup,
    compassNeedle,

    dataset: initialDataset,

    filingsSprinkled: true,
    showFieldLines: false,
    showCompassProbe: false,
    filingCount: 4200,
    sheetOpacity: 0.65,

    wasMagnetOnSheet: false,
    hadMagnetBefore: false,

    magnetSettle: createMagnetSettleTracker(),

    isScatteredMode: false,
    shakeEnergy: 0,
    shakeTime: 0,
    manualSheetOffsetX: 0,
    manualSheetOffsetZ: 0,
    isManualSheetShakeDrag: false,

    tapEnergy: 0,
    tapWaveTime: 0,
    tapImpactX: 0,
    tapImpactZ: 0,

    shakerAutoAnimTime: 99,
    isManualShakerDrag: false,
    manualShakerX: SHAKER_PARK_X,
    manualShakerY: SHAKER_PARK_Y,
    manualShakerZ: SHAKER_PARK_Z,
    shakerSprinkleCooldown: 0,
    sprinkleAnimProgress: 1.0,

    probeX: 0,
    probeZ: 4.2,
    probeNeedleAngle: 0,

    seedCounter: 1902,
    lastTelemetryWriteMs: 0,
  };

  outerRoot.userData.magneticSpectrumRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 6. DIRECT GESTURE ACTION HELPERS FOR TẤM TỪ PHỔ
// ============================================================================

export function triggerMagneticTap(
  rt: MagneticSpectrumRuntime,
  localX: number,
  localZ: number,
): void {
  rt.tapEnergy = 1.0;
  rt.tapWaveTime = 0;
  rt.tapImpactX = THREE.MathUtils.clamp(
    localX,
    -SHEET_WIDTH * 0.45,
    SHEET_WIDTH * 0.45,
  );
  rt.tapImpactZ = THREE.MathUtils.clamp(
    localZ,
    -SHEET_DEPTH * 0.45,
    SHEET_DEPTH * 0.45,
  );
  // Đợt 3.11 — Gõ nhẹ THẬT SỰ xáo trộn mạt (Quy tắc 4): rung nhẹ các hạt
  // quanh điểm gõ; sau đó nếu nam châm đang đặt yên, mạt tự sắp lại theo
  // từ trường trong cửa sổ phản ứng mới (reset bộ theo dõi đặt yên).
  const rand = mulberry32((rt.seedCounter += 17));
  applyTapJitter311(
    rt.dataset.currX,
    rt.dataset.currZ,
    rt.dataset.currAngle,
    Math.min(MAX_MAGNETIC_FILINGS, rt.filingCount),
    rt.tapImpactX,
    rt.tapImpactZ,
    rand,
  );
  resetMagnetSettleTracker(rt.magnetSettle);
  magneticFoleyAudio.playAcrylicTap(1.0);
}

export function triggerMagneticShakeSheet(rt: MagneticSpectrumRuntime): void {
  rt.seedCounter += 53;
  rt.isScatteredMode = true;
  rt.shakeEnergy = 1.0;
  rt.shakeTime = 0;
  scatterFilingsOnShake(rt.dataset, rt.seedCounter);
  // Đợt 3.11 — Lắc xong, mạt được tính lại từ đầu khi nam châm đặt yên.
  resetMagnetSettleTracker(rt.magnetSettle);
  magneticFoleyAudio.playShakeSheet();
}

export function triggerMagneticSprinkleFilings(
  rt: MagneticSpectrumRuntime,
  playAutoSweep = true,
): void {
  rt.seedCounter += 79;
  rt.filingsSprinkled = true;
  rt.isScatteredMode = false;
  rt.sprinkleAnimProgress = 0.0;
  if (playAutoSweep) {
    rt.shakerAutoAnimTime = 0.0;
  }
  const ds = createFilingDataset(
    MAX_MAGNETIC_FILINGS,
    'S-N',
    1.0,
    rt.seedCounter,
  );
  rt.dataset = ds;
  applyFilingColors(rt.instancedFilings, ds);
  // Đợt 3.11 — Rắc lại: mạt mới được tính lại từ đầu khi nam châm đặt yên.
  resetMagnetSettleTracker(rt.magnetSettle);
  magneticFoleyAudio.playSprinkleFilings();
}

// ============================================================================
// 7. STATE SYNC & 60FPS PHYSICS COUPLED WITH EXTERNAL BAR MAGNETS
// ============================================================================

export function applyMagneticSpectrumState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const rt = getMagneticSpectrumRuntime(instanceRoot);
  if (!rt) return;

  const st = instance.instanceState;

  if (typeof st.magneticShowFieldLines === 'boolean') {
    rt.showFieldLines = st.magneticShowFieldLines;
  }
  if (typeof st.magneticShowCompassProbe === 'boolean') {
    rt.showCompassProbe = st.magneticShowCompassProbe;
  }
  if (typeof st.magneticFilingCount === 'number') {
    rt.filingCount = THREE.MathUtils.clamp(
      Math.round(st.magneticFilingCount),
      1500,
      MAX_MAGNETIC_FILINGS,
    );
  }
  if (typeof st.magneticSheetOpacity === 'number') {
    rt.sheetOpacity = THREE.MathUtils.clamp(st.magneticSheetOpacity, 0.15, 0.85);
  }
}

export function stepMagneticSpectrumAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance | undefined,
  dtRaw: number,
  nowSec: number,
  externalMagnets: ExternalBarMagnetInput[] = [],
): boolean {
  const rt = getMagneticSpectrumRuntime(instanceRoot);
  if (!rt) return false;

  const dt = Math.min(Math.max(dtRaw, 0.001), 0.06);

  // A. Lateral Shaking Animation of the Plastic Sheet ("Lắc tấm nhựa")
  let sheetShakeX = 0;
  let sheetShakeZ = 0;
  if (rt.shakeEnergy > 0.001) {
    rt.shakeTime += dt;
    sheetShakeX = Math.sin(rt.shakeTime * 36.0) * 0.48 * rt.shakeEnergy;
    sheetShakeZ = Math.cos(rt.shakeTime * 28.0) * 0.22 * rt.shakeEnergy;
    rt.shakeEnergy = Math.max(0, rt.shakeEnergy - dt * 1.45);
  }
  if (!rt.isManualSheetShakeDrag) {
    rt.manualSheetOffsetX = THREE.MathUtils.damp(
      rt.manualSheetOffsetX,
      0,
      14.0,
      dt,
    );
    rt.manualSheetOffsetZ = THREE.MathUtils.damp(
      rt.manualSheetOffsetZ,
      0,
      14.0,
      dt,
    );
  }
  const totalSheetX = sheetShakeX + rt.manualSheetOffsetX;
  const totalSheetZ = sheetShakeZ + rt.manualSheetOffsetZ;
  rt.acrylicGroup.position.set(totalSheetX, 0, totalSheetZ);

  // B. Detect the closest standalone Bar Magnet relative to this Acrylic Sheet!
  rt.apparatusRoot.updateMatrixWorld(true);
  _invApparatusMat.copy(rt.apparatusRoot.matrixWorld).invert();
  rt.apparatusRoot.getWorldQuaternion(_apparatusWorldQuat);
  _invApparatusQuat.copy(_apparatusWorldQuat).invert();

  let bestMag: {
    localX: number;
    localZ: number;
    localLift: number;
    magCenterY: number;
    rotY: number;
    cosRotY: number;
    sinRotY: number;
    strength: number;
    polarity: MagnetPolarity;
    proximity: number;
    isOverSheet: boolean;
  } | null = null;
  let bestScore = Infinity;

  for (let m = 0; m < externalMagnets.length; m++) {
    const ext = externalMagnets[m];
    _localMagPos.copy(ext.worldPos).applyMatrix4(_invApparatusMat);

    // Distance from plate footprint
    const overX = Math.max(0, Math.abs(_localMagPos.x) - SHEET_WIDTH * 0.56);
    const overZ = Math.max(0, Math.abs(_localMagPos.z) - SHEET_DEPTH * 0.56);
    const horizOutside = Math.hypot(overX, overZ);

    // Standalone magnet origin is at its bottom face (y = 0 in its own frame)
    const localLift = Math.max(0, _localMagPos.y - MAGNET_REST_BOTTOM_Y);
    const score = horizOutside * 2.0 + localLift;

    if (score < bestScore) {
      bestScore = score;
      _localNorthDir.copy(ext.worldNorthDir).applyQuaternion(_invApparatusQuat);
      const planarLen = Math.hypot(_localNorthDir.x, _localNorthDir.z);
      const ax = planarLen > 1e-4 ? _localNorthDir.x / planarLen : 1;
      const az = planarLen > 1e-4 ? _localNorthDir.z / planarLen : 0;
      // Three.js rotation.y maps (+1, 0, 0) -> (cos(rotY), 0, -sin(rotY))
      const rotY = Math.atan2(-az, ax);

      const isOverSheet =
        Math.abs(_localMagPos.x) <= SHEET_WIDTH * 0.58 &&
        Math.abs(_localMagPos.z) <= SHEET_DEPTH * 0.58;

      const liftProx = THREE.MathUtils.clamp(1.0 - localLift / 4.2, 0, 1);
      const edgeProx = THREE.MathUtils.clamp(1.0 - horizOutside / 5.5, 0, 1);
      const proximity = liftProx * edgeProx;

      bestMag = {
        localX: _localMagPos.x,
        localZ: _localMagPos.z,
        localLift,
        magCenterY: _localMagPos.y + MAGNET_HEIGHT * 0.5,
        rotY,
        cosRotY: Math.cos(rotY),
        sinRotY: Math.sin(rotY),
        strength: ext.strength,
        polarity: ext.polarity,
        proximity,
        isOverSheet,
      };
    }
  }

  const magnetOnSheet = Boolean(
    bestMag && bestMag.isOverSheet && bestMag.proximity > 0.28,
  );

  // Trigger crisp placement sound & automatically exit scattered mode when user places magnet onto sheet
  if (magnetOnSheet && !rt.wasMagnetOnSheet) {
    rt.isScatteredMode = false;
    rt.hadMagnetBefore = true;
    magneticFoleyAudio.playPlaceSheet();
    magneticFoleyAudio.playAcrylicTap(0.7);
  } else if (!magnetOnSheet && rt.wasMagnetOnSheet) {
    // Magnet was lifted or moved away off the sheet — filings stay right where they are!
    magneticFoleyAudio.playPlaceSheet();
  }
  rt.wasMagnetOnSheet = magnetOnSheet;

  // If user is actively shaking while magnet is off, stay scattered; if magnet is on and shake finishes, filings re-form
  const activeShake = rt.shakeEnergy > 0.15 || rt.isManualSheetShakeDrag;

  // C. Ripple Ring Effect on Sheet
  if (rt.tapEnergy > 0.001) {
    rt.tapWaveTime += dt;
    rt.tapEnergy = Math.max(0, rt.tapEnergy - dt * 2.2);
    rt.rippleRing.position.set(
      rt.tapImpactX,
      SHEET_TOP_Y + 0.025,
      rt.tapImpactZ,
    );
    const rippleScale = 1.0 + rt.tapWaveTime * 18.0;
    rt.rippleRing.scale.set(rippleScale, 1, rippleScale);
    rt.rippleMat.opacity = Math.max(0, rt.tapEnergy * 0.65);
  } else {
    rt.rippleMat.opacity = 0;
  }

  rt.frostedUnderlayMat.opacity = rt.sheetOpacity;

  // D. Shaker Bottle Positioning
  if (rt.shakerSprinkleCooldown > 0) {
    rt.shakerSprinkleCooldown = Math.max(0, rt.shakerSprinkleCooldown - dt);
  }
  if (rt.isManualShakerDrag) {
    rt.shakerGroup.visible = true;
    const shakeJitter = Math.sin(nowSec * 34.0) * 0.14;
    rt.shakerGroup.position.set(
      rt.manualShakerX,
      rt.manualShakerY + shakeJitter,
      rt.manualShakerZ,
    );
    const overSheet =
      Math.abs(rt.manualShakerX) <= SHEET_WIDTH * 0.52 &&
      Math.abs(rt.manualShakerZ) <= SHEET_DEPTH * 0.52;
    const targetRotZ = overSheet ? 0.28 + Math.sin(nowSec * 26) * 0.14 : Math.PI;
    rt.shakerGroup.rotation.z = THREE.MathUtils.damp(
      rt.shakerGroup.rotation.z,
      targetRotZ,
      12.0,
      dt,
    );
  } else if (rt.shakerAutoAnimTime < 1.1) {
    rt.shakerAutoAnimTime += dt;
    rt.shakerGroup.visible = true;
    const t = Math.min(1, rt.shakerAutoAnimTime / 1.1);
    rt.shakerGroup.position.set(
      Math.sin(t * Math.PI * 2) * 5.5,
      SHEET_TOP_Y + 3.8 + Math.sin(t * Math.PI * 8) * 0.25,
      Math.cos(t * Math.PI) * 3.2,
    );
    rt.shakerGroup.rotation.z = 0.28 + Math.sin(t * Math.PI * 8) * 0.1;
  } else {
    rt.shakerGroup.visible = true;
    rt.shakerGroup.position.x = THREE.MathUtils.damp(
      rt.shakerGroup.position.x,
      SHAKER_PARK_X,
      7.5,
      dt,
    );
    rt.shakerGroup.position.y = THREE.MathUtils.damp(
      rt.shakerGroup.position.y,
      SHAKER_PARK_Y,
      7.5,
      dt,
    );
    rt.shakerGroup.position.z = THREE.MathUtils.damp(
      rt.shakerGroup.position.z,
      SHAKER_PARK_Z,
      7.5,
      dt,
    );
    rt.shakerGroup.rotation.z = THREE.MathUtils.damp(
      rt.shakerGroup.rotation.z,
      Math.PI,
      7.5,
      dt,
    );
  }

  if (rt.sprinkleAnimProgress < 1.0) {
    rt.sprinkleAnimProgress = Math.min(1.0, rt.sprinkleAnimProgress + dt * 1.4);
  }

  // E. Đợt 3.11 — Iron Filings Physics: KHÔNG còn điểm đích sắp xếp sẵn.
  // Mỗi hạt được tính TRỰC TIẾP từ vector từ trường thật tại vị trí của nó
  // (filings311Engine.stepFiling311): gần cực thì trượt về cực gần nhất,
  // gần vừa thì xoay tại chỗ, xa thì đứng yên. Chỉ tính khi nam châm đã
  // đặt xuống và DỪNG (MagnetSettleTracker); đang kéo trên không, đang
  // di chuyển, nhấc cao, hoặc lấy đi thì mạt đóng băng giữ nguyên từ phổ.
  const ds = rt.dataset;
  rt.instancedFilings.visible = rt.filingsSprinkled;
  const activeCount = Math.min(MAX_MAGNETIC_FILINGS, rt.filingCount);
  rt.instancedFilings.count = activeCount;

  if (ds && rt.instancedFilings.visible) {
    const halfW = SHEET_WIDTH * 0.46;
    const halfD = SHEET_DEPTH * 0.45;

    // Cổng "đặt yên" (Quy tắc 3): tư thế nam châm phải đứng yên liên tục
    // đủ lâu, đáy chạm mặt đặt, và nằm trong/lân cận mép tấm.
    const settlePose =
      bestMag === null
        ? null
        : {
            x: bestMag.localX,
            z: bestMag.localZ,
            lift: bestMag.localLift,
            rotY: bestMag.rotY,
            strength: bestMag.strength,
            polarity: bestMag.polarity,
            inRange:
              Math.abs(bestMag.localX) <= SHEET_WIDTH * 0.5 + F311_SHEET_MARGIN &&
              Math.abs(bestMag.localZ) <= SHEET_DEPTH * 0.5 + F311_SHEET_MARGIN,
          };
    const settle = updateMagnetSettleTracker(
      rt.magnetSettle,
      settlePose,
      dt,
    );
    const engineMagnet: FilingMagnetPose | null =
      settle.active && bestMag
        ? {
            cx: bestMag.localX,
            cz: bestMag.localZ,
            centerY: bestMag.magCenterY,
            northAngle: -bestMag.rotY,
            strength: bestMag.strength,
          }
        : null;

    // Once shake finishes while a magnet is still resting on the plate, clear scattered mode smoothly
    if (bestMag && magnetOnSheet && rt.isScatteredMode && !activeShake) {
      rt.isScatteredMode = false;
    }

    for (let i = 0; i < activeCount; i++) {
      let cx = ds.currX[i];
      let cy = ds.currY[i];
      let cz = ds.currZ[i];
      let cAngle = ds.currAngle[i];
      let cPitch = ds.currPitch[i];

      if (rt.isScatteredMode) {
        const scatterLambda = 3.8;
        cx = THREE.MathUtils.damp(cx, ds.initX[i], scatterLambda, dt);
        cz = THREE.MathUtils.damp(cz, ds.initZ[i], scatterLambda, dt);
        cy = THREE.MathUtils.damp(cy, SHEET_TOP_Y + 0.018, 8.0, dt);
        cAngle = THREE.MathUtils.damp(
          cAngle,
          ds.initAngle[i],
          scatterLambda,
          dt,
        );
        cPitch = THREE.MathUtils.damp(cPitch, 0, 8.0, dt);
      } else if (engineMagnet) {
        const next = stepFiling311(
          { x: cx, z: cz, angle: cAngle, pitch: cPitch },
          {
            rotRateNorm: ds.rotRateNorm[i],
            wobblePhase: ds.wobblePhase[i],
            wobbleAmp: ds.wobbleAmp[i],
            alignJitter: ds.alignJitter[i],
            captureRadius: ds.captureRadius[i],
            slideSpeed: ds.slideSpeed[i],
          },
          engineMagnet,
          settle.activeTime,
          dt,
        );
        cx = next.x;
        cz = next.z;
        cAngle = next.angle;
        cPitch = next.pitch;
        cy = THREE.MathUtils.damp(cy, SHEET_TOP_Y + 0.018, 8.0, dt);
      } else {
        // Nam châm chưa đặt yên / đang kéo / đã nhấc / đã lấy đi — mạt GIỮ
        // NGUYÊN vị trí và hướng (Quy tắc 3, 4), chỉ hạ phẳng xuống mặt tấm.
        cy = THREE.MathUtils.damp(cy, SHEET_TOP_Y + 0.018, 6.5, dt);
        cPitch = THREE.MathUtils.damp(cPitch, 0, 6.5, dt);
      }

      // An toàn: hạt không bao giờ rời khỏi mặt tấm.
      cx = THREE.MathUtils.clamp(cx, -halfW, halfW);
      cz = THREE.MathUtils.clamp(cz, -halfD, halfD);

      ds.currX[i] = cx;
      ds.currY[i] = cy;
      ds.currZ[i] = cz;
      ds.currAngle[i] = cAngle;
      ds.currPitch[i] = cPitch;

      const sprinkleDropOffset =
        rt.sprinkleAnimProgress < 1.0
          ? Math.max(
              0,
              (1.0 - rt.sprinkleAnimProgress - (i / activeCount) * 0.3) * 3.0,
            )
          : 0;

      _posVec.set(
        cx + totalSheetX,
        cy + sprinkleDropOffset,
        cz + totalSheetZ,
      );
      _euler.set(0, -cAngle, cPitch, 'YXZ');
      _quat.setFromEuler(_euler);
      _scaleVec.set(
        ds.scaleLength[i],
        ds.scaleThickness[i],
        ds.scaleThickness[i],
      );
      _dummyMatrix.compose(_posVec, _quat, _scaleVec);
      rt.instancedFilings.setMatrixAt(i, _dummyMatrix);
    }
    rt.instancedFilings.instanceMatrix.needsUpdate = true;
  }

  // F. 3D Magnetic Field Lines Position & Rotation matching the standalone bar magnet
  rt.fieldLinesContainer.visible = Boolean(
    rt.showFieldLines && bestMag && bestMag.proximity > 0.35,
  );
  if (bestMag && rt.fieldLinesContainer.visible) {
    rt.fieldLinesContainer.position.set(
      bestMag.localX,
      bestMag.localLift,
      bestMag.localZ,
    );
    rt.fieldLinesContainer.rotation.y = bestMag.rotY;
  }

  // G. 3D Test Compass Probe (superposes field of all nearby standalone bar magnets!)
  rt.compassGroup.visible = rt.showCompassProbe;
  let probeBMt = 0;
  let probeAngleDeg = 0;
  if (rt.compassGroup.visible) {
    rt.compassGroup.position.set(
      rt.probeX + totalSheetX,
      SHEET_TOP_Y + 0.03,
      rt.probeZ + totalSheetZ,
    );

    _bSum.set(0, 0, 0);
    for (let m = 0; m < externalMagnets.length; m++) {
      const ext = externalMagnets[m];
      _localMagPos.copy(ext.worldPos).applyMatrix4(_invApparatusMat);
      _localNorthDir.copy(ext.worldNorthDir).applyQuaternion(_invApparatusQuat);
      const planarLen = Math.hypot(_localNorthDir.x, _localNorthDir.z);
      const ax = planarLen > 1e-4 ? _localNorthDir.x / planarLen : 1;
      const az = planarLen > 1e-4 ? _localNorthDir.z / planarLen : 0;
      const rY = Math.atan2(-az, ax);
      computeBField3DRotated(
        rt.probeX,
        SHEET_TOP_Y,
        rt.probeZ,
        _localMagPos.x,
        _localMagPos.y + MAGNET_HEIGHT * 0.5,
        _localMagPos.z,
        Math.cos(rY),
        Math.sin(rY),
        ext.strength,
        _bVec,
      );
      _bSum.add(_bVec);
    }

    const totalB = _bSum.length();
    // Tiny Earth ambient field fallback (0.05 mT toward -Z) when no magnet is nearby
    const goalNeedleYaw =
      totalB > 0.02 ? -Math.atan2(_bSum.z, _bSum.x) : Math.PI * 0.5;
    let diff =
      (((goalNeedleYaw - rt.probeNeedleAngle + Math.PI) % (Math.PI * 2)) +
        Math.PI * 2) %
        (Math.PI * 2) -
      Math.PI;
    rt.probeNeedleAngle += diff * (1 - Math.exp(-10 * dt));
    rt.compassNeedle.rotation.y = rt.probeNeedleAngle;

    probeBMt = Math.min(85, totalB * 1.45);
    probeAngleDeg =
      totalB > 0.02
        ? Math.round((Math.atan2(-_bSum.z, _bSum.x) * 180) / Math.PI)
        : 90;
  }

  // H. Publish live telemetry at ~10 Hz
  if (instance) {
    const nowMs = nowSec * 1000;
    if (nowMs - rt.lastTelemetryWriteMs > 95) {
      rt.lastTelemetryWriteMs = nowMs;
      liveTelemetryMap.set(instance.instanceId, {
        magnetDetected: externalMagnets.length > 0,
        magnetOnSheet,
        isScattered: rt.isScatteredMode,
        filingCount: activeCount,
        showCompassProbe: rt.showCompassProbe,
        showFieldLines: rt.showFieldLines,
        probeXMm: Math.round(rt.probeX * 10),
        probeZMm: Math.round(rt.probeZ * 10),
        probeBMagnitudeMt: Number(probeBMt.toFixed(1)),
        probeAngleDeg,
        magnetLiftMm: bestMag ? Math.round(bestMag.localLift * 10) : 0,
      });
    }
  }

  return true;
}

export function getMagneticSpectrumLabelInfo(inst: SceneInstance): {
  readoutBadge: string;
  isDigitalScale: boolean;
  interactionHint: string;
} {
  const live = liveTelemetryMap.get(inst.instanceId);
  const count = live?.filingCount ?? inst.instanceState.magneticFilingCount ?? 4200;

  const statusText = live?.magnetOnSheet
    ? 'Đang hiện từ phổ'
    : live?.magnetDetected
      ? 'Chờ đặt nam châm lên tấm'
      : 'Chưa có nam châm';
  const compassPart = live?.showCompassProbe
    ? ` · |B⃗|=${live.probeBMagnitudeMt.toFixed(1)} mT`
    : '';

  return {
    readoutBadge: `Tấm từ phổ · ${statusText} · ${count} hạt${compassPart}`,
    isDigitalScale: true,
    interactionHint:
      'Đặt Thanh nam châm thẳng lên tấm để tạo từ phổ · Kéo lắc tấm nhựa để tản mạt sắt · Kéo lọ rắc qua tấm để rắc lại · Kéo viền xám để dời tấm.',
  };
}
