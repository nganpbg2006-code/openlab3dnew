import * as THREE from 'three';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  buildScopePowerBenchCurvePoints,
  clampScopePowerPlugPosition,
  isScopeScreenLit,
  isScopePowerPlugOnBench,
  polylineLengthM,
  scopePowerPlugRestOnBenchWorld,
  scopePowerSocketWorld,
  SCOPE_POWER_CABLE_RADIAL_SEGMENTS,
  SCOPE_POWER_CABLE_RADIUS_M,
  SCOPE_POWER_CABLE_TUBULAR_SEGMENTS,
  SCOPE_POWER_CORD_LENGTH_M,
  SCOPE_POWER_MAX_CABLE_LENGTH_M,
  SCOPE_POWER_PLUG_BENCH_Y_OFFSET_M,
  SCOPE_POWER_PLUG_FLOOR_Y_M,
  SCOPE_POWER_PLUG_TAIL_LOCAL,
} from './pham-vi-nguon';

/**
 * OPENLAB 3D — BỘ DỤNG CỤ THÍ NGHIỆM TẦN SỐ NGUỒN ÂM & ĐỘ CAO ÂM (TÁCH RIÊNG 7 DỤNG CỤ)
 *
 * Đồ họa 3D, vật liệu PBR, kết cấu CanvasTexture, bộ tổng hợp Web Audio và vật lý sóng CRT
 * được bảo toàn nguyên bản từ dự án thí nghiệm Âm thoa – Hộp cộng hưởng – Micro – Dao động kí,
 * tách thành 7 dụng cụ độc lập tương tác trực tiếp bằng thao tác kéo thả chuột trên bàn 3D:
 *  1. Giá 4 âm thoa (C3 → C6) (`acoustic-fork-rack`)
 *  2. Hộp cộng hưởng (1 lỗ) (`acoustic-resonance-box`)
 *  3. Búa cao su (`acoustic-rubber-mallet`)
 *  4. Micro thu âm (`acoustic-microphone`)
 *  5. Giá đỡ micro (`acoustic-mic-stand`)
 *  6. Dao động kí (`acoustic-oscilloscope`)
 *  7. Cáp BNC → CH1 INPUT (`acoustic-bnc-cable`)
 *
 * Quy ước tỉ lệ:
 *  - Không gian nội bộ dụng cụ: 1 unit = 10.5 cm
 *  - Hệ số chuyển sang mét của OpenLab 3D: ACOUSTIC_WORLD_SCALE = 0.105
 */

export const ACOUSTIC_WORLD_SCALE = 0.105;

export const HORIZONTAL_DIVISIONS = 10;
export const VERTICAL_DIVISIONS = 8;
export const LOCKED_TIMEBASE_MS = 1.5625; // 10 ô = 15.625 ms -> C3=2, C4=4, C5=8, C6=16 chu kì!

export const TIMEBASE_OPTIONS_MS = [0.5, 1.0, 1.5625, 2.0, 5.0, 10.0] as const;
export const GAIN_OPTIONS_V = [0.5, 1.0, 2.0, 5.0] as const;

export type AcousticForkId = 'c3_128' | 'c4_256' | 'c5_512' | 'c6_1024';

export const STANDARD_FORK_IDS: AcousticForkId[] = [
  'c3_128',
  'c4_256',
  'c5_512',
  'c6_1024',
];

export interface AcousticForkSpec {
  id: AcousticForkId;
  code: string;
  label: string;
  frequencyHz: number;
  tineHeight: number;
  tineWidth: number;
  uSpread: number;
  collarHex: number;
  rackSlotX: number;
}

export const ACOUSTIC_FORK_SPECS: Record<AcousticForkId, AcousticForkSpec> = {
  c3_128: {
    id: 'c3_128',
    code: 'C3',
    label: 'C3 · 128 Hz (Trầm)',
    frequencyHz: 128,
    tineHeight: 1.72,
    tineWidth: 0.118,
    uSpread: 0.24,
    collarHex: 0x4f46e5,
    rackSlotX: -1.11,
  },
  c4_256: {
    id: 'c4_256',
    code: 'C4',
    label: 'C4 · 256 Hz (Chuẩn)',
    frequencyHz: 256,
    tineHeight: 1.34,
    tineWidth: 0.098,
    uSpread: 0.215,
    collarHex: 0x0284c7,
    rackSlotX: -0.37,
  },
  c5_512: {
    id: 'c5_512',
    code: 'C5',
    label: 'C5 · 512 Hz (Bổng)',
    frequencyHz: 512,
    tineHeight: 0.96,
    tineWidth: 0.084,
    uSpread: 0.19,
    collarHex: 0x059669,
    rackSlotX: 0.37,
  },
  c6_1024: {
    id: 'c6_1024',
    code: 'C6',
    label: 'C6 · 1024 Hz (Rất bổng)',
    frequencyHz: 1024,
    tineHeight: 0.62,
    tineWidth: 0.072,
    uSpread: 0.168,
    collarHex: 0xd97706,
    rackSlotX: 1.11,
  },
};

export type AcousticSubPartKind =
  | 'fork'
  | 'fork-rack-base'
  | 'resonance-box'
  | 'mallet-striker'
  | 'mallet-cradle'
  | 'scope-gain-knob'
  | 'scope-timebase-knob'
  | 'scope-power-btn'
  | 'scope-screen'
  | 'scope-ch1-bnc'
  | 'scope-body'
  | 'scope-rear-ac-inlet'
  | 'scope-rear-fuse'
  | 'scope-rear-bnc-trig'
  | 'scope-rear-bnc-zaxis'
  | 'scope-rear-ch1-out'
  | 'scope-rear-gnd'
  | 'scope-rear-vent'
  | 'scope-rear-caution'
  | 'floor-outlet'
  | 'floor-outlet-lid'
  | 'bnc-plug-mic'
  | 'bnc-plug-scope'
  | 'bnc-cable-body'
  /** Phích cắm nguồn 3 chân của dao động kí (đợt sửa 3.8, kéo được). */
  | 'scope-power-plug';

export const MIC_YOKE_LOCAL_Y_M = 1.84 * ACOUSTIC_WORLD_SCALE;
export const FORK_MOUNT_LOCAL_Y = 0.58; // local inner units inside ResonanceBox

// ============================================================================
// 1b. LỰC GÕ BÚA CAO SU (VIỆC 4 — NHẬP LỰC 1–50 N) & THÔNG TIN MẶT SAU (VIỆC 2)
// ============================================================================

/** Lực gõ cho phép (N). Ngoài khoảng này ô nhập lực phải báo lỗi và không cho gõ. */
export const ACOUSTIC_STRIKE_FORCE_MIN_N = 1;
export const ACOUSTIC_STRIKE_FORCE_MAX_N = 50;
export const ACOUSTIC_STRIKE_FORCE_DEFAULT_N = 10;

export interface AcousticStrikePhysics {
  forceN: number;
  /** Biên độ rung chuẩn hoá 0..1 (tỉ lệ tuyến tính với lực). */
  amplitude01: number;
  amplitudePct: number;
  /** Biên độ điện áp cực đại đưa lên CRT ở micro sát hộp (V). */
  amplitudeV: number;
  /** Độ to cảm nhận, quy ước 40 + 20·log10(F) dB (F = 10 N → 60 dB). */
  loudnessDb: number;
  /** Hằng số thời gian tắt dần τ (s). */
  decayTauSec: number;
  /** Thời gian ngân tới khi biên độ còn 5% (s): T = τ·ln(20) ≈ 3·τ. */
  ringTimeSec: number;
  /** Hệ số bao (envelope) ban đầu đưa vào Web Audio. */
  envelopeScale: number;
}

/**
 * Vật lý gõ âm thoa theo lực F (N), tần số riêng f (Hz) không đổi theo lực:
 *  - Biên độ: A = F / 50 (tuyến tính; F = 50 N → A = 1, F = 10 N → A = 0,2).
 *  - Tắt dần: bao(t) = A·exp(−t/τ), τ = 4,5·√(F/10) s (τ = 4,5 s ở lực
 *    mặc định 10 N — giữ đúng cảm nhận tắt dần cũ; lực lớn ngân lâu hơn).
 *  - Độ to: L ≈ 40 + 20·log10(F) dB (F = 1 N → 40 dB, 10 N → 60 dB, 50 N → 74 dB).
 */
export function computeAcousticStrikePhysics(
  forceN: number,
  _frequencyHz: number,
): AcousticStrikePhysics {
  const f = Math.max(
    ACOUSTIC_STRIKE_FORCE_MIN_N,
    Math.min(ACOUSTIC_STRIKE_FORCE_MAX_N, forceN),
  );
  const amplitude01 = f / ACOUSTIC_STRIKE_FORCE_MAX_N;
  const decayTauSec = 4.5 * Math.sqrt(f / ACOUSTIC_STRIKE_FORCE_DEFAULT_N);
  return {
    forceN: f,
    amplitude01,
    amplitudePct: Math.round(amplitude01 * 100),
    amplitudeV: 2.0 * amplitude01,
    loudnessDb: Math.round((40 + 20 * Math.log10(f)) * 10) / 10,
    decayTauSec: Math.round(decayTauSec * 100) / 100,
    ringTimeSec: Math.round(decayTauSec * Math.log(20) * 10) / 10,
    envelopeScale: amplitude01,
  };
}

/** Kiểm tra lực nhập: trả về thông báo lỗi tiếng Việt, hoặc null khi hợp lệ. */
export function validateAcousticStrikeForce(value: number): string | null {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 'Hãy nhập một con số cho lực gõ (đơn vị N).';
  }
  if (value < ACOUSTIC_STRIKE_FORCE_MIN_N) {
    return `Lực gõ quá nhỏ — hãy nhập từ ${ACOUSTIC_STRIKE_FORCE_MIN_N} N trở lên.`;
  }
  if (value > ACOUSTIC_STRIKE_FORCE_MAX_N) {
    return `Lực gõ quá lớn — chỉ nhập tối đa ${ACOUSTIC_STRIKE_FORCE_MAX_N} N để không làm hỏng âm thoa.`;
  }
  return null;
}

export interface AcousticLastStrike {
  forkId: AcousticForkId;
  forkCode: string;
  frequencyHz: number;
  forceN: number;
  amplitudePct: number;
  loudnessDb: number;
  decayTauSec: number;
  ringTimeSec: number;
  struckAtSec: number;
}

/** Thông tin tiếng Việt cho từng bộ phận mặt sau dao động kí (việc 2). */
export type AcousticScopeRearPartKind =
  | 'scope-rear-ac-inlet'
  | 'scope-rear-power-switch'
  | 'scope-rear-fuse'
  | 'scope-rear-bnc-trig'
  | 'scope-rear-bnc-zaxis'
  | 'scope-rear-ch1-out'
  | 'scope-rear-gnd'
  | 'scope-rear-vent'
  | 'scope-rear-caution'
  | 'floor-outlet'
  | 'floor-outlet-lid';

export const ACOUSTIC_SCOPE_REAR_PART_INFO: Record<
  AcousticScopeRearPartKind,
  { title: string; detail: string }
> = {
  'scope-rear-ac-inlet': {
    title: 'Ổ cắm nguồn AC (chuẩn IEC C14)',
    detail:
      'Ổ cắm nguồn xoay chiều 3 chân của dao động kí. Cắm dây nguồn 3 lõi vào đây, đầu kia cắm vào ổ điện âm sàn dưới gầm bàn. Dây nối đất bảo vệ (chân giữa) phải được nối đất thì máy mới an toàn khi chạm vỏ.',
  },
  'scope-rear-power-switch': {
    title: 'Công tắc nguồn tròn (mặt sau)',
    detail:
      'Công tắc nguồn chính đặt ở mặt sau máy, đồng bộ với nút POWER đỏ ở mặt trước: bấm công tắc nào thì màn hình CRT cũng bật/tắt theo. Khi tắt, màn hình tối hoàn toàn, không có sóng.',
  },
  'scope-rear-fuse': {
    title: 'Hộp cầu chì + Bộ chọn điện áp (100/120/220/230 V)',
    detail:
      'Cầu chì bảo vệ nguồn: điện áp 100 V/120 V dùng cầu chì T 1 A 250 V, điện áp 230 V dùng T 0,4 A 250 V. Phải ngắt dây nguồn trước khi thay cầu chì và chỉ thay đúng loại, đúng trị số ghi trên nhãn. Bộ chọn điện áp phải gạt đúng mức điện lưới đang dùng (ở Việt Nam là 220 V).',
  },
  'scope-rear-bnc-trig': {
    title: 'Cổng BNC TRIGGER SIGNAL OUTPUT',
    detail:
      'Ngõ ra tín hiệu kích hoạt (trigger): xuất tín hiệu đồng bộ để kích hoạt dao động kí khác hoặc thiết bị ngoài theo đúng thời điểm quét của máy.',
  },
  'scope-rear-bnc-zaxis': {
    title: 'Cổng BNC Z-AXIS INPUT',
    detail:
      'Ngõ vào điều chế cường độ tia (trục Z): điện áp đưa vào đây làm sáng/mờ tia quét trên màn hình CRT, dùng để hiển thị các đoạn sáng–tối theo tín hiệu ngoài.',
  },
  'scope-rear-ch1-out': {
    title: 'Cổng BNC CH1 SIGNAL OUTPUT',
    detail:
      'Ngõ ra tín hiệu kênh CH1 sau mạch khuếch đại: đưa dạng sóng đang đo ra thiết bị ngoài (ví dụ máy ghi, máy đếm tần số) mà không cần chia lại tín hiệu.',
  },
  'scope-rear-gnd': {
    title: 'Cọc nối đất GND',
    detail:
      'Cọc nối đất của vỏ máy. Nối cọc này với đất (hoặc với điểm đất chung của bàn thí nghiệm) để chống nhiễu và bảo vệ người dùng khi có rò điện ra vỏ kim loại.',
  },
  'scope-rear-vent': {
    title: 'Khe thông gió',
    detail:
      'Khe thoát nhiệt cho nguồn và mạch cao áp bên trong. Không được che kín các khe này khi máy đang chạy, máy nóng quá sẽ tự ngắt hoặc giảm tuổi thọ linh kiện.',
  },
  'scope-rear-caution': {
    title: 'Nhãn CAUTION (cảnh báo an toàn)',
    detail:
      'Nhãn cảnh báo của nhà sản xuất (tiếng Anh như máy thật): để tránh điện giật, dây nguồn phải được nối đất; không tự tháo nắp máy, việc sửa chữa chỉ dành cho người có chuyên môn; ngắt dây nguồn trước khi thay cầu chì; thay cầu chì đúng loại T 1 A 250 V (100/120 V) hoặc T 0,4 A 250 V (230 V).',
  },
  'floor-outlet': {
    title: 'Ổ điện âm sàn',
    detail:
      'Ổ điện chìm dưới sàn, nắp kim loại màu đồng nằm bằng mặt sàn. Bên trong có nhiều loại ổ cắm; dây nguồn của dao động kí cắm vào đây. Khi không dùng thì đậy nắp lại cho phẳng mặt sàn, tránh vấp ngã.',
  },
  'floor-outlet-lid': {
    title: 'Nắp ổ điện âm sàn',
    detail:
      'Nắp kim loại màu đồng của ổ điện âm sàn, xoay quanh bản lề. Bấm vào nắp để mở ra xem các ổ cắm bên trong, bấm lại để đậy xuống cho bằng mặt sàn. Dây nguồn của dao động kí luồn qua khe ở mép nắp nên đậy nắp vẫn cắm điện bình thường.',
  },
};

/** Tra cứu thông tin tiếng Việt của một bộ phận mặt sau / ổ âm sàn. */
export function getAcousticScopeRearPartInfo(
  part: AcousticScopeRearPartKind | string,
): { title: string; detail: string } | null {
  // Công tắc tròn mặt sau dùng chung tag 'scope-power-btn' với nút POWER đỏ
  // mặt trước (cùng một trạng thái nguồn) nên tra cùng một mục giải thích.
  if (part === 'scope-power-btn') {
    return ACOUSTIC_SCOPE_REAR_PART_INFO['scope-rear-power-switch'];
  }
  return (
    (ACOUSTIC_SCOPE_REAR_PART_INFO as Record<string, { title: string; detail: string }>)[
      part
    ] ?? null
  );
}

// ============================================================================
// 1. WEB AUDIO ACOUSTIC ENGINE (Exact pure sine + 6.27x strike clang transient)
// ============================================================================

class AcousticLabAudioEngine {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private harmonicOsc: OscillatorNode | null = null;
  private mainGain: GainNode | null = null;
  private harmonicGain: GainNode | null = null;
  private isPlaying = false;
  private currentFreq = 256;
  private isMuted = false;
  private userVolume = 0.28;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startTone(
    fSource: number,
    muted: boolean,
    volume = 0.28,
    envelopeScale = 1.0,
  ): boolean {
    this.currentFreq = fSource;
    this.isMuted = muted;
    this.userVolume = Math.max(0, Math.min(1, volume));
    if (fSource < 20 || fSource > 20000) {
      this.stopTone();
      return false;
    }
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const now = ctx.currentTime;

    if (!this.isPlaying || !this.osc || !this.mainGain) {
      this.stopTone();
      const osc = ctx.createOscillator();
      const harmonicOsc = ctx.createOscillator();
      const mainGain = ctx.createGain();
      const harmonicGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(fSource, now);

      harmonicOsc.type = 'sine';
      harmonicOsc.frequency.setValueAtTime(fSource * 6.27, now);

      const targetGain = this.isMuted
        ? 0
        : this.userVolume * 0.35 * envelopeScale;
      mainGain.gain.setValueAtTime(0.0001, now);
      mainGain.gain.linearRampToValueAtTime(
        Math.max(0.0001, targetGain),
        now + 0.03,
      );

      const pingGain = this.isMuted ? 0 : this.userVolume * 0.045;
      harmonicGain.gain.setValueAtTime(Math.max(0.0001, pingGain), now);
      harmonicGain.gain.exponentialRampToValueAtTime(0.00001, now + 0.18);

      osc.connect(mainGain);
      harmonicOsc.connect(harmonicGain);
      mainGain.connect(ctx.destination);
      harmonicGain.connect(ctx.destination);

      osc.start(now);
      harmonicOsc.start(now);

      this.osc = osc;
      this.harmonicOsc = harmonicOsc;
      this.mainGain = mainGain;
      this.harmonicGain = harmonicGain;
      this.isPlaying = true;
    } else {
      this.osc.frequency.setTargetAtTime(fSource, now, 0.01);
      if (this.harmonicOsc && this.harmonicGain) {
        this.harmonicOsc.frequency.setValueAtTime(fSource * 6.27, now);
        const pingGain = this.isMuted ? 0 : this.userVolume * 0.04;
        this.harmonicGain.gain.cancelScheduledValues(now);
        this.harmonicGain.gain.setValueAtTime(
          Math.max(0.0001, pingGain),
          now,
        );
        this.harmonicGain.gain.exponentialRampToValueAtTime(
          0.00001,
          now + 0.16,
        );
      }
      const targetGain = this.isMuted
        ? 0
        : this.userVolume * 0.35 * envelopeScale;
      this.mainGain.gain.cancelScheduledValues(now);
      this.mainGain.gain.setTargetAtTime(targetGain, now, 0.02);
    }
    return true;
  }

  public updateParameters(
    fSource: number,
    muted: boolean,
    envelopeScale: number,
  ): void {
    this.currentFreq = fSource;
    this.isMuted = muted;
    if (!this.isPlaying || !this.ctx || !this.osc || !this.mainGain) return;
    const now = this.ctx.currentTime;
    this.osc.frequency.setTargetAtTime(fSource, now, 0.008);
    const effectiveGain = this.isMuted
      ? 0
      : this.userVolume * 0.35 * Math.max(0, Math.min(1.5, envelopeScale));
    this.mainGain.gain.setTargetAtTime(effectiveGain, now, 0.025);
  }

  public stopTone(): void {
    if (this.osc) {
      try {
        this.osc.stop();
        this.osc.disconnect();
      } catch {
        // ignore
      }
      this.osc = null;
    }
    if (this.harmonicOsc) {
      try {
        this.harmonicOsc.stop();
        this.harmonicOsc.disconnect();
      } catch {
        // ignore
      }
      this.harmonicOsc = null;
    }
    if (this.mainGain) {
      try {
        this.mainGain.disconnect();
      } catch {
        // ignore
      }
      this.mainGain = null;
    }
    if (this.harmonicGain) {
      try {
        this.harmonicGain.disconnect();
      } catch {
        // ignore
      }
      this.harmonicGain = null;
    }
    this.isPlaying = false;
  }

  public isActive(): boolean {
    return this.isPlaying;
  }

  public getCurrentFrequency(): number {
    return this.currentFreq;
  }
}

export const acousticLabAudio = new AcousticLabAudioEngine();

// ============================================================================
// 2. SHARED PROCEDURAL TEXTURE PACK (Verbatim from labEquipmentTextures.ts)
// ============================================================================

interface SharedAcousticTextures {
  pineMap: THREE.CanvasTexture;
  pineBump: THREE.CanvasTexture;
  brushedSteelBump: THREE.CanvasTexture;
  foamMap: THREE.CanvasTexture;
  foamBump: THREE.CanvasTexture;
  micColumnMap: THREE.CanvasTexture;
  scopeFrontPanelMap: THREE.CanvasTexture;
  rackLabelsMap: THREE.CanvasTexture;
}

let cachedSharedTextures: SharedAcousticTextures | null = null;

function seededNoise(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function getSharedAcousticTextures(maxAniso = 4): SharedAcousticTextures {
  if (cachedSharedTextures) return cachedSharedTextures;

  const makeTex = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1,
    clamp = false,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAniso;
    tex.userData.__sharedCache = true;
    tex.needsUpdate = true;
    return tex;
  };

  // 1. Golden Honey Pine Wood (Resonance Box, Fork Rack & Mallet Handle)
  const pineCanvas = document.createElement('canvas');
  pineCanvas.width = 512;
  pineCanvas.height = 512;
  const pCtx = pineCanvas.getContext('2d')!;
  const pineBumpCanvas = document.createElement('canvas');
  pineBumpCanvas.width = 512;
  pineBumpCanvas.height = 512;
  const pbCtx = pineBumpCanvas.getContext('2d')!;

  pCtx.fillStyle = '#cf8f37';
  pCtx.fillRect(0, 0, 512, 512);
  pbCtx.fillStyle = '#808080';
  pbCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const grain =
      Math.sin(y * 0.08 + Math.sin(y * 0.02) * 3.0) * 0.65 +
      Math.sin(y * 0.27) * 0.35;
    const r = Math.round(208 + grain * 24);
    const g = Math.round(145 + grain * 22);
    const b = Math.round(58 + grain * 14);
    pCtx.fillStyle = `rgb(${r},${g},${b})`;
    pCtx.fillRect(0, y, 512, 1);

    const bv = Math.round(128 + grain * 28);
    pbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    pbCtx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 320; i++) {
    const sx = seededNoise(i, 31) * 512;
    const sy = seededNoise(i, 37) * 512;
    const len = 50 + seededNoise(i, 41) * 200;
    pCtx.strokeStyle =
      i % 3 === 0 ? 'rgba(130, 74, 18, 0.25)' : 'rgba(245, 198, 118, 0.18)';
    pCtx.lineWidth = 1 + seededNoise(i, 43) * 1.5;
    pCtx.beginPath();
    pCtx.moveTo(sx, sy);
    pCtx.lineTo(sx + len, sy + (seededNoise(i, 47) - 0.5) * 4);
    pCtx.stroke();
  }
  const pineMap = makeTex(pineCanvas, true, 1, 1);
  const pineBump = makeTex(pineBumpCanvas, false, 1, 1);

  // 2. Brushed Stainless Steel Bump Map (Tuning Forks)
  const steelCanvas = document.createElement('canvas');
  steelCanvas.width = 256;
  steelCanvas.height = 256;
  const sCtx = steelCanvas.getContext('2d')!;
  sCtx.fillStyle = '#808080';
  sCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x++) {
    const v = Math.round(115 + seededNoise(x, 53) * 30);
    sCtx.fillStyle = `rgb(${v},${v},${v})`;
    sCtx.fillRect(x, 0, 1, 256);
  }
  const brushedSteelBump = makeTex(steelCanvas, false, 2, 2);

  // 3. Micro-Porous Charcoal Acoustic Foam (Microphone Windscreen)
  const foamCanvas = document.createElement('canvas');
  foamCanvas.width = 256;
  foamCanvas.height = 256;
  const fCtx = foamCanvas.getContext('2d')!;
  const foamBumpCanvas = document.createElement('canvas');
  foamBumpCanvas.width = 256;
  foamBumpCanvas.height = 256;
  const fbCtx = foamBumpCanvas.getContext('2d')!;

  fCtx.fillStyle = '#12151b';
  fCtx.fillRect(0, 0, 256, 256);
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4200; i++) {
    const px = seededNoise(i, 61) * 256;
    const py = seededNoise(i, 67) * 256;
    const rad = 0.7 + seededNoise(i, 71) * 1.4;
    const shade = seededNoise(i, 73) > 0.5 ? '#07080b' : '#1d222c';
    fCtx.fillStyle = shade;
    fCtx.beginPath();
    fCtx.arc(px, py, rad, 0, Math.PI * 2);
    fCtx.fill();

    const bv = seededNoise(i, 73) > 0.5 ? 45 : 205;
    fbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    fbCtx.beginPath();
    fbCtx.arc(px, py, rad, 0, Math.PI * 2);
    fbCtx.fill();
  }
  const foamMap = makeTex(foamCanvas, true, 3, 3);
  const foamBump = makeTex(foamBumpCanvas, false, 3, 3);

  // 4. Microphone Column Branding Decal ("SHURE LAB")
  const micColCanvas = document.createElement('canvas');
  micColCanvas.width = 256;
  micColCanvas.height = 512;
  const mcCtx = micColCanvas.getContext('2d')!;
  mcCtx.fillStyle = '#14171f';
  mcCtx.fillRect(0, 0, 256, 512);
  mcCtx.save();
  mcCtx.translate(128, 256);
  mcCtx.rotate(Math.PI * 0.5);
  mcCtx.font = 'bold 34px "Outfit", sans-serif';
  mcCtx.fillStyle = '#cbd5e1';
  mcCtx.textAlign = 'center';
  mcCtx.textBaseline = 'middle';
  mcCtx.fillText('SHURE LAB', 0, 0);
  mcCtx.restore();
  const micColumnMap = makeTex(micColCanvas, true, 1, 1, true);

  // 5. High-DPI Benchtop Oscilloscope Silkscreen Front Panel (1400x900)
  const panelCanvas = document.createElement('canvas');
  panelCanvas.width = 1400;
  panelCanvas.height = 900;
  const fp = panelCanvas.getContext('2d')!;

  const panelGrad = fp.createLinearGradient(0, 0, 0, 900);
  panelGrad.addColorStop(0, '#cfd6df');
  panelGrad.addColorStop(1, '#b6c0cc');
  fp.fillStyle = panelGrad;
  fp.fillRect(0, 0, 1400, 900);

  for (let y = 0; y < 900; y += 2) {
    fp.fillStyle =
      y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.04)';
    fp.fillRect(0, y, 1400, 1);
  }

  fp.fillStyle = '#1e293b';
  fp.fillRect(28, 22, 1344, 56);
  fp.fillStyle = '#0284c7';
  fp.fillRect(28, 74, 1344, 4);

  fp.font = '800 26px "Outfit", sans-serif';
  fp.fillStyle = '#38bdf8';
  fp.fillText('TEK-LAB', 48, 58);
  fp.font = '700 24px "IBM Plex Mono", monospace';
  fp.fillStyle = '#f8fafc';
  fp.fillText('2235 · 100MHz DUAL-TRACE OSCILLOSCOPE', 180, 58);
  fp.font = '600 18px "IBM Plex Mono", monospace';
  fp.fillStyle = '#94a3b8';
  fp.fillText('VẬT LÍ ÂM HỌC · HÌNH 13.4', 1070, 57);

  fp.fillStyle = '#334155';
  fp.beginPath();
  fp.roundRect(32, 96, 756, 624, 16);
  fp.fill();

  fp.fillStyle = '#cbd5e1';
  fp.strokeStyle = '#475569';
  fp.lineWidth = 3;
  fp.beginPath();
  fp.roundRect(32, 738, 756, 136, 12);
  fp.fill();
  fp.stroke();

  fp.fillStyle = '#0f172a';
  fp.font = '700 20px "IBM Plex Mono", monospace';
  fp.fillText('ILLUM', 82, 770);
  fp.fillText('FOCUS', 228, 770);
  fp.fillText('INTEN', 376, 770);
  fp.fillText('POWER', 640, 770);

  const drawSectionBox = (
    x: number,
    y: number,
    w: number,
    h: number,
    header: string,
    headerBg = '#1e293b',
  ) => {
    fp.fillStyle = '#dce2ea';
    fp.strokeStyle = '#334155';
    fp.lineWidth = 3;
    fp.beginPath();
    fp.roundRect(x, y, w, h, 10);
    fp.fill();
    fp.stroke();

    fp.fillStyle = headerBg;
    fp.beginPath();
    fp.roundRect(x, y, w, 34, [10, 10, 0, 0]);
    fp.fill();

    fp.fillStyle = '#f8fafc';
    fp.font = '700 18px "IBM Plex Mono", monospace';
    fp.textAlign = 'center';
    fp.fillText(header, x + w * 0.5, y + 23);
    fp.textAlign = 'left';
  };

  drawSectionBox(812, 96, 276, 560, 'VERTICAL · CH1 / CH2', '#1e293b');
  drawSectionBox(1104, 96, 268, 355, 'HORIZONTAL · TIMEBASE', '#0f4c81');
  drawSectionBox(1104, 468, 268, 188, 'TRIGGER · MODE', '#1e293b');
  drawSectionBox(
    812,
    672,
    560,
    202,
    'SIGNAL INPUTS (1MΩ 25pF 400V MAX)',
    '#0f172a',
  );

  const drawDialTicks = (
    cx: number,
    cy: number,
    radius: number,
    labels: string[],
    accentColor = '#0f172a',
  ) => {
    const count = labels.length;
    const startAngle = -Math.PI * 0.78;
    const endAngle = Math.PI * 0.78;
    fp.strokeStyle = accentColor;
    fp.fillStyle = '#0f172a';
    fp.font = '700 15px "IBM Plex Mono", monospace';
    fp.textAlign = 'center';
    fp.textBaseline = 'middle';
    for (let i = 0; i < count; i++) {
      const a =
        startAngle + (i / (count - 1)) * (endAngle - startAngle) - Math.PI * 0.5;
      const x1 = cx + Math.cos(a) * (radius + 4);
      const y1 = cy + Math.sin(a) * (radius + 4);
      const x2 = cx + Math.cos(a) * (radius + 14);
      const y2 = cy + Math.sin(a) * (radius + 14);
      fp.lineWidth = 3;
      fp.beginPath();
      fp.moveTo(x1, y1);
      fp.lineTo(x2, y2);
      fp.stroke();

      const lx = cx + Math.cos(a) * (radius + 29);
      const ly = cy + Math.sin(a) * (radius + 29);
      fp.fillText(labels[i], lx, ly);
    }
    fp.textAlign = 'left';
    fp.textBaseline = 'alphabetic';
  };

  fp.fillStyle = '#0f172a';
  fp.font = '700 17px "IBM Plex Mono", monospace';
  fp.textAlign = 'center';
  fp.fillText('CH1 VOLTS/DIV', 950, 260);
  fp.fillText('POSITION', 882, 165);
  fp.fillText('POSITION', 1018, 165);
  fp.fillText('CH2 VOLTS/DIV', 950, 500);
  fp.textAlign = 'left';

  drawDialTicks(950, 360, 54, ['5V', '2V', '1V', '.5', '.2', '.1'], '#059669');
  drawDialTicks(950, 575, 42, ['5V', '2V', '1V', '.5', '.2'], '#334155');

  fp.fillStyle = '#0f4c81';
  fp.font = '700 18px "IBM Plex Mono", monospace';
  fp.textAlign = 'center';
  fp.fillText('TIME / DIV', 1238, 224);
  fp.fillStyle = '#0f172a';
  fp.font = '700 16px "IBM Plex Mono", monospace';
  fp.fillText('H-POS', 1238, 152);
  fp.fillText('LEVEL', 1238, 526);
  fp.textAlign = 'left';

  drawDialTicks(
    1238,
    325,
    56,
    ['10m', '5m', '2m', '1m', '.5m', '.2m'],
    '#0284c7',
  );

  fp.fillStyle = '#0f172a';
  fp.font = '700 15px "IBM Plex Mono", monospace';
  fp.fillText('AUTO', 1130, 628);
  fp.fillText('NORM', 1210, 628);
  fp.fillText('CH1', 1298, 628);

  fp.fillStyle = '#0f172a';
  fp.font = '800 19px "IBM Plex Mono", monospace';
  fp.textAlign = 'center';
  fp.fillText('CH1 INPUT', 908, 742);
  fp.fillText('CH2 INPUT', 1094, 742);
  fp.fillText('EXT TRIG', 1280, 742);
  fp.font = '600 14px "IBM Plex Mono", monospace';
  fp.fillStyle = '#334155';
  fp.fillText('MICRO INPUT', 908, 855);
  fp.fillText('GND', 1188, 855);
  fp.textAlign = 'left';

  const scopeFrontPanelMap = makeTex(panelCanvas, true, 1, 1, true);

  // 6. Wooden Tuning Fork Rack Front Frequency Strip (2048x128)
  const rackCanvas = document.createElement('canvas');
  rackCanvas.width = 2048;
  rackCanvas.height = 128;
  const rkCtx = rackCanvas.getContext('2d')!;
  rkCtx.fillStyle = '#0f172a';
  rkCtx.fillRect(0, 0, 2048, 128);
  rkCtx.strokeStyle = '#64748b';
  rkCtx.lineWidth = 4;
  rkCtx.strokeRect(4, 4, 2040, 120);

  const rackSlotSpecs = [
    { code: 'C3', hz: '128 Hz', color: '#818cf8' },
    { code: 'C4', hz: '256 Hz', color: '#38bdf8' },
    { code: 'C5', hz: '512 Hz', color: '#34d399' },
    { code: 'C6', hz: '1024 Hz', color: '#fbbf24' },
  ];
  rackSlotSpecs.forEach((slot, idx) => {
    const cx = idx * 512 + 256;
    if (idx > 0) {
      rkCtx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      rkCtx.lineWidth = 2;
      rkCtx.beginPath();
      rkCtx.moveTo(idx * 512, 12);
      rkCtx.lineTo(idx * 512, 116);
      rkCtx.stroke();
    }
    rkCtx.textAlign = 'center';
    rkCtx.font = '800 32px "IBM Plex Mono", monospace';
    rkCtx.fillStyle = slot.color;
    rkCtx.fillText(slot.code, cx, 48);

    rkCtx.font = '700 38px "IBM Plex Mono", monospace';
    rkCtx.fillStyle = '#f8fafc';
    rkCtx.fillText(slot.hz, cx, 98);
  });
  rkCtx.textAlign = 'left';
  const rackLabelsMap = makeTex(rackCanvas, true, 1, 1, true);

  cachedSharedTextures = {
    pineMap,
    pineBump,
    brushedSteelBump,
    foamMap,
    foamBump,
    micColumnMap,
    scopeFrontPanelMap,
    rackLabelsMap,
  };
  return cachedSharedTextures;
}

function tagSubPart(
  obj: THREE.Object3D,
  part: AcousticSubPartKind,
  extra?: { forkId?: AcousticForkId },
): void {
  obj.traverse((child) => {
    child.userData.acousticSubPart = part;
    if (extra?.forkId) {
      child.userData.acousticForkId = extra.forkId;
    }
  });
}

// ============================================================================
// 3. RUNTIME INTERFACES & TELEMETRY REGISTRY
// ============================================================================

export interface ForkHandle {
  id: AcousticForkId;
  forkGroup: THREE.Group;
  leftTinePivot: THREE.Group;
  rightTinePivot: THREE.Group;
  slotLocalPos: THREE.Vector3;
}

export interface AcousticForkRackRuntime {
  kind: 'fork-rack';
  scaledRoot: THREE.Group;
  forks: Record<AcousticForkId, ForkHandle>;
  rackSlotTargetRing: THREE.Mesh;
  rackSlotTargetMat: THREE.MeshBasicMaterial;
  /** Currently mounted fork on a ResonanceBox instance (null if all 4 on rack) */
  mountedForkId: AcousticForkId | null;
  mountedBoxInstanceId: string | null;
  /** Currently dragged fork by mouse */
  draggingForkId: AcousticForkId | null;
  dragWorldPos: THREE.Vector3;
  /** Last vibration timestamp & active vibration envelope (0..1) */
  vibrationActive: boolean;
  vibrationStartSec: number;
  vibrationEnvelope: number;
  decayEnabled: boolean;
  muted: boolean;
  /** Lực gõ búa cao su đang chọn (N, 1–50, mặc định 10) — việc 4. */
  strikeForceN: number;
  /** Biên độ ban đầu và hằng số thời gian tắt dần của lần gõ gần nhất. */
  strikeAmplitude0: number;
  strikeDecayTauSec: number;
  /** Kết quả lần gõ gần nhất (để bảng kết quả hiển thị). */
  lastStrike: AcousticLastStrike | null;
}

export interface AcousticResonanceBoxRuntime {
  kind: 'resonance-box';
  scaledRoot: THREE.Group;
  socketAnchor: THREE.Object3D;
  socketTargetRing: THREE.Mesh;
  socketTargetMat: THREE.MeshBasicMaterial;
  stickerCanvas: HTMLCanvasElement;
  stickerCtx: CanvasRenderingContext2D;
  stickerMap: THREE.CanvasTexture;
  lastStickerKey: string;
  soundWaveGroup: THREE.Group;
  waveRings: THREE.Mesh[];
  soundWaveVisible: boolean;
}

export interface AcousticRubberMalletRuntime {
  kind: 'rubber-mallet';
  scaledRoot: THREE.Group;
  malletPivot: THREE.Group;
  malletHead: THREE.Mesh;
  restPos: THREE.Vector3;
  restRotY: number;
  /** Click-triggered animated swing strike */
  isAutoStriking: boolean;
  strikeStartSec: number;
  strikeImpactFired: boolean;
  targetBoxInstanceId: string | null;
  /** Mouse drag of the striker mallet */
  isManualDrag: boolean;
  manualWorldTarget: THREE.Vector3;
  manualStrikeCooldownSec: number;
}

export interface AcousticMicrophoneRuntime {
  kind: 'microphone';
  scaledRoot: THREE.Group;
  headGroup: THREE.Group;
  ledRingMat: THREE.MeshStandardMaterial;
  cableAnchor: THREE.Object3D;
  isMountedOnStand: boolean;
}

export interface AcousticMicStandRuntime {
  kind: 'mic-stand';
  scaledRoot: THREE.Group;
  yokeAnchor: THREE.Object3D;
}

export interface AcousticOscilloscopeRuntime {
  kind: 'oscilloscope';
  scaledRoot: THREE.Group;
  tiltGroup: THREE.Group;
  crtCanvas: HTMLCanvasElement;
  crtCtx: CanvasRenderingContext2D;
  crtTexture: THREE.CanvasTexture;
  gainKnobPivot: THREE.Group;
  timebaseKnobPivot: THREE.Group;
  powerLedMat: THREE.MeshStandardMaterial;
  ch1CableAnchor: THREE.Object3D;
  ch1CableLead: THREE.Object3D;
  ch1PlugGroup: THREE.Group;
  powerOn: boolean;
  /** Công tắc nguồn tròn mặt sau (tag 'scope-power-btn', đồng bộ nút trước). */
  rearPowerSwitchPivot: THREE.Group;
  /** Neo tại ổ cắm AC mặt sau — đầu dây nguồn của máy. */
  rearAcAnchor: THREE.Object3D;
  /** Dây nguồn 3 lõi: ổ AC mặt sau → ổ điện âm sàn độc lập (việc 2 + 6).
      Ổ âm sàn giờ là phần cố định của khung cảnh (LabViewport3D tạo một lần),
      không còn nằm trong runtime của máy; dây chỉ cắm khi máy đủ gần ổ. */
  powerCableMesh: THREE.Mesh;
  powerCableHash: string;
  /** Dây đang cắm vào ổ âm sàn độc lập hay đã rút (máy kéo ra xa / rời bàn). */
  powerCordConnected: boolean;
  /**
   * Phích cắm nguồn 3 chân (đợt sửa 3.8) — đầu dây tự do, người dùng tự
   * kéo tới ổ điện âm sàn để ghim. Con của outerRoot (đơn vị mét) như dây
   * nguồn; vị trí đặt theo tọa độ thế giới mỗi khung hình nên máy dời đi
   * thì phích vẫn ở chỗ cũ cho tới khi người dùng kéo.
   */
  powerPlugGroup: THREE.Group;
  /** Vị trí gốc phích trong tọa độ thế giới (sàn khi nằm/kéo, miệng ổ khi ghim). */
  powerPlugWorldPos: THREE.Vector3;
  /** Phích đã ghim vào ổ điện âm sàn hay chưa. */
  powerPlugPlugged: boolean;
  /** Đã đặt phích vào vị trí ban đầu trên sàn (sau khung hình đầu tiên có ổ). */
  powerPlugPlaced: boolean;
  /** Đang kéo phích cắm bằng chuột. */
  draggingPowerPlug: boolean;
  /** Phích đang kéo đã vào vùng hiện vòng sáng gợi ý ghim (chống spam toast). */
  powerPlugNearSocket: boolean;
  /** Dây nguồn đã căng hết cỡ (đường đi dài hơn dây). */
  powerCordTaut: boolean;
  timebaseMs: number;
  timebaseLocked: boolean;
  verticalGainV: number;
  frozen: boolean;
  frozenSimTimeSec: number;
  frozenEnvelope: number;
  frozenFreqHz: number;
  simTimeSec: number;
  lastCrtDrawMs: number;
  lastCrtRenderKey?: string;
}

export interface AcousticBncCableRuntime {
  kind: 'bnc-cable';
  outerRoot: THREE.Group;
  cableMesh: THREE.Mesh;
  micPlugGroup: THREE.Group;
  scopePlugGroup: THREE.Group;
  connectedMicInstanceId: string | null;
  connectedScopeInstanceId: string | null;
  micManuallyUnplugged: boolean;
  scopeManuallyUnplugged: boolean;
  draggingEnd: 'mic' | 'scope' | null;
  dragPlugWorldPos: THREE.Vector3;
  lastCurveHash: string;
}

export interface AcousticLiveTelemetry {
  mountedForkId: AcousticForkId | null;
  frequencyHz: number;
  periodMs: number;
  envelope: number;
  isVibrating: boolean;
  cableConnected: boolean;
  micDistanceCm: number;
  signalStrengthPct: number;
  timebaseMs: number;
  timebaseLocked: boolean;
  verticalGainV: number;
  cyclesVisible: number;
  powerOn: boolean;
  frozen: boolean;
  decayEnabled: boolean;
  muted: boolean;
  soundWaveVisible: boolean;
  /** Lực gõ đang chọn (N) và kết quả lần gõ gần nhất — việc 4. */
  strikeForceN?: number;
  lastStrikeForceN?: number;
  lastStrikeForkCode?: string;
  lastStrikeAmplitudePct?: number;
  lastStrikeLoudnessDb?: number;
  lastStrikeDecaySec?: number;
  lastStrikeRingTimeSec?: number;
  /** Nắp ổ điện âm sàn đang mở hay đậy — việc 6. */
  floorOutletLidOpen?: boolean;
  /** Phích nguồn đã ghim vào ổ điện âm sàn — đợt sửa 3.8. */
  powerPluggedIn?: boolean;
}

const acousticTelemetryMap = new Map<string, AcousticLiveTelemetry>();

export function getAcousticLiveTelemetry(
  instanceId: string,
): AcousticLiveTelemetry | undefined {
  return acousticTelemetryMap.get(instanceId);
}

// ============================================================================
// 4. BUILDER 1 — GIÁ 4 ÂM THOA (C3 → C6) (`acoustic-fork-rack`)
// ============================================================================

function createTuningForkGroup(
  spec: AcousticForkSpec,
  steelMat: THREE.Material,
): ForkHandle {
  const forkGroup = new THREE.Group();
  forkGroup.name = `TuningFork_${spec.id}`;

  const stemPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.048, 0.0),
    new THREE.Vector2(0.052, 0.04),
    new THREE.Vector2(0.052, 0.42),
    new THREE.Vector2(0.068, 0.48),
    new THREE.Vector2(0.085, 0.53),
    new THREE.Vector2(0.0, 0.53),
  ];
  const stemMesh = new THREE.Mesh(
    new THREE.LatheGeometry(stemPoints, 24),
    steelMat,
  );
  stemMesh.castShadow = true;
  forkGroup.add(stemMesh);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.066, 0.066, 0.06, 24),
    new THREE.MeshStandardMaterial({
      color: spec.collarHex,
      roughness: 0.28,
      metalness: 0.72,
    }),
  );
  collar.position.set(0, 0.34, 0);
  forkGroup.add(collar);

  const innerR = spec.uSpread - spec.tineWidth * 0.5;
  const outerR = spec.uSpread + spec.tineWidth * 0.5;
  const uShape = new THREE.Shape();
  uShape.absarc(0, 0, outerR, Math.PI, Math.PI * 2, false);
  uShape.absarc(0, 0, innerR, Math.PI * 2, Math.PI, true);
  uShape.closePath();

  const uDepth = spec.tineWidth * 1.12;
  const uGeo = new THREE.ExtrudeGeometry(uShape, {
    depth: uDepth,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 28,
  });
  uGeo.translate(0, 0, -uDepth * 0.5);
  const uBendMesh = new THREE.Mesh(uGeo, steelMat);
  uBendMesh.position.set(0, 0.74, 0);
  uBendMesh.castShadow = true;
  forkGroup.add(uBendMesh);

  const tineShape = new THREE.Shape();
  tineShape.moveTo(-spec.tineWidth * 0.5, 0);
  tineShape.lineTo(spec.tineWidth * 0.5, 0);
  tineShape.lineTo(spec.tineWidth * 0.5, spec.tineHeight);
  tineShape.lineTo(-spec.tineWidth * 0.5, spec.tineHeight);
  tineShape.closePath();

  const tineGeo = new THREE.ExtrudeGeometry(tineShape, {
    depth: uDepth,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  tineGeo.translate(0, 0, -uDepth * 0.5);

  const leftTinePivot = new THREE.Group();
  leftTinePivot.position.set(-spec.uSpread, 0.74, 0);
  forkGroup.add(leftTinePivot);

  const leftTine = new THREE.Mesh(tineGeo, steelMat);
  leftTine.castShadow = true;
  leftTinePivot.add(leftTine);

  const rightTinePivot = new THREE.Group();
  rightTinePivot.position.set(spec.uSpread, 0.74, 0);
  forkGroup.add(rightTinePivot);

  const rightTine = new THREE.Mesh(tineGeo, steelMat);
  rightTine.castShadow = true;
  rightTinePivot.add(rightTine);

  // Invisible generous grab cylinder for effortless mouse pick & drag
  const grabTotalH = 0.74 + spec.tineHeight + 0.12;
  const grabCollider = new THREE.Mesh(
    new THREE.CylinderGeometry(
      spec.uSpread + spec.tineWidth * 1.15,
      spec.uSpread * 0.85,
      grabTotalH,
      12,
    ),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  grabCollider.position.set(0, grabTotalH * 0.5, 0);
  forkGroup.add(grabCollider);

  tagSubPart(forkGroup, 'fork', { forkId: spec.id });

  return {
    id: spec.id,
    forkGroup,
    leftTinePivot,
    rightTinePivot,
    slotLocalPos: new THREE.Vector3(spec.rackSlotX, 0.17, -0.02),
  };
}

export function buildAcousticForkRackModel(): THREE.Group {
  const tex = getSharedAcousticTextures();
  const outerRoot = new THREE.Group();
  outerRoot.name = 'acoustic_fork_rack_outer_root';

  const scaledRoot = new THREE.Group();
  scaledRoot.name = 'ForkDisplayRack';
  scaledRoot.scale.setScalar(ACOUSTIC_WORLD_SCALE);
  outerRoot.add(scaledRoot);

  const pineWoodMat = new THREE.MeshStandardMaterial({
    map: tex.pineMap,
    bumpMap: tex.pineBump,
    bumpScale: 0.014,
    roughness: 0.44,
    metalness: 0.03,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.88,
    metalness: 0.06,
  });
  const brassRimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.35,
    metalness: 0.78,
  });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce3ec,
    metalness: 0.94,
    roughness: 0.16,
    bumpMap: tex.brushedSteelBump,
    bumpScale: 0.0025,
    anisotropy: 0.85,
    clearcoat: 0.32,
    clearcoatRoughness: 0.15,
  });

  const rackBaseGroup = new THREE.Group();
  rackBaseGroup.name = 'RackWoodBody';
  scaledRoot.add(rackBaseGroup);

  const rackFootGeo = new THREE.CylinderGeometry(0.04, 0.046, 0.03, 14);
  [
    [-1.36, 0.015, -0.18],
    [1.36, 0.015, -0.18],
    [-1.36, 0.015, 0.18],
    [1.36, 0.015, 0.18],
  ].forEach(([rx, ry, rz]) => {
    const rf = new THREE.Mesh(rackFootGeo, rubberMat);
    rf.position.set(rx, ry, rz);
    rackBaseGroup.add(rf);
  });

  const rackDeck = new THREE.Mesh(
    new THREE.BoxGeometry(3.12, 0.16, 0.52),
    pineWoodMat,
  );
  rackDeck.position.set(0, 0.11, 0);
  rackDeck.castShadow = true;
  rackDeck.receiveShadow = true;
  rackBaseGroup.add(rackDeck);

  const rackBackRail = new THREE.Mesh(
    new THREE.BoxGeometry(3.12, 0.11, 0.1),
    pineWoodMat,
  );
  rackBackRail.position.set(0, 0.245, -0.2);
  rackBackRail.castShadow = true;
  rackBackRail.receiveShadow = true;
  rackBaseGroup.add(rackBackRail);

  const rackLabelPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.96, 0.145),
    new THREE.MeshStandardMaterial({
      map: tex.rackLabelsMap,
      roughness: 0.35,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  rackLabelPlate.position.set(0, 0.11, 0.266);
  rackBaseGroup.add(rackLabelPlate);

  STANDARD_FORK_IDS.forEach((fid) => {
    const sx = ACOUSTIC_FORK_SPECS[fid].rackSlotX;
    const collarRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.094, 0.032, 24),
      brassRimMat,
    );
    collarRing.position.set(sx, 0.205, -0.02);
    collarRing.castShadow = false;
    rackBaseGroup.add(collarRing);

    const holeBore = new THREE.Mesh(
      new THREE.CircleGeometry(0.058, 22),
      new THREE.MeshStandardMaterial({
        color: 0x160d05,
        roughness: 0.92,
      }),
    );
    holeBore.rotation.x = -Math.PI * 0.5;
    holeBore.position.set(sx, 0.222, -0.02);
    rackBaseGroup.add(holeBore);
  });

  tagSubPart(rackBaseGroup, 'fork-rack-base');

  const rackSlotTargetMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rackSlotTargetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.21, 32),
    rackSlotTargetMat,
  );
  rackSlotTargetRing.rotation.x = -Math.PI * 0.5;
  rackSlotTargetRing.position.set(0, 0.24, -0.02);
  scaledRoot.add(rackSlotTargetRing);

  const forks = {} as Record<AcousticForkId, ForkHandle>;
  STANDARD_FORK_IDS.forEach((fid) => {
    const handle = createTuningForkGroup(ACOUSTIC_FORK_SPECS[fid], steelMat);
    handle.forkGroup.position.copy(handle.slotLocalPos);
    scaledRoot.add(handle.forkGroup);
    forks[fid] = handle;
  });

  const runtime: AcousticForkRackRuntime = {
    kind: 'fork-rack',
    scaledRoot,
    forks,
    rackSlotTargetRing,
    rackSlotTargetMat,
    mountedForkId: null,
    mountedBoxInstanceId: null,
    draggingForkId: null,
    dragWorldPos: new THREE.Vector3(),
    vibrationActive: false,
    vibrationStartSec: 0,
    vibrationEnvelope: 0,
    decayEnabled: true,
    muted: false,
    strikeForceN: ACOUSTIC_STRIKE_FORCE_DEFAULT_N,
    strikeAmplitude0: 0,
    strikeDecayTauSec: 4.5,
    lastStrike: null,
  };
  outerRoot.userData.acousticRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 5. BUILDER 2 — HỘP CỘNG HƯỞNG (1 LỖ) (`acoustic-resonance-box`)
// ============================================================================

function drawResonanceSticker(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  forkId: AcousticForkId | null,
): void {
  ctx.clearRect(0, 0, 512, 280);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 264, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(forkId ? 'ÂM THOA' : 'HỘP CỘNG HƯỞNG', 256, 82);

  if (forkId) {
    const spec = ACOUSTIC_FORK_SPECS[forkId];
    ctx.font = '800 76px "IBM Plex Mono", monospace';
    ctx.fillStyle =
      spec.frequencyHz <= 200
        ? '#3730a3'
        : spec.frequencyHz <= 350
          ? '#0369a1'
          : spec.frequencyHz <= 700
            ? '#047857'
            : '#b45309';
    ctx.fillText(`${spec.frequencyHz}Hz`, 256, 178);

    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#334155';
    ctx.fillText(`${spec.code} (${spec.frequencyHz} Hz)`, 256, 236);
  } else {
    ctx.font = '800 50px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText('CHỜ LẮP', 256, 168);

    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#0284c7';
    ctx.fillText('Kéo âm thoa từ giá đỡ vào', 256, 232);
  }
  tex.needsUpdate = true;
}

export function buildAcousticResonanceBoxModel(): THREE.Group {
  const tex = getSharedAcousticTextures();
  const outerRoot = new THREE.Group();
  outerRoot.name = 'acoustic_resonance_box_outer_root';

  const scaledRoot = new THREE.Group();
  scaledRoot.name = 'ResonanceBase';
  scaledRoot.scale.setScalar(ACOUSTIC_WORLD_SCALE);
  outerRoot.add(scaledRoot);

  const pineWoodMat = new THREE.MeshStandardMaterial({
    map: tex.pineMap,
    bumpMap: tex.pineBump,
    bumpScale: 0.014,
    roughness: 0.44,
    metalness: 0.03,
  });
  const darkInteriorWoodMat = new THREE.MeshStandardMaterial({
    map: tex.pineMap,
    color: 0x5c3712,
    roughness: 0.78,
    metalness: 0.02,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.88,
    metalness: 0.06,
  });

  const footGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.036, 18);
  [
    [-0.58, 0.018, -0.34],
    [0.58, 0.018, -0.34],
    [-0.58, 0.018, 0.34],
    [0.58, 0.018, 0.34],
  ].forEach(([fx, fy, fz]) => {
    const foot = new THREE.Mesh(footGeo, rubberMat);
    foot.position.set(fx, fy, fz);
    foot.castShadow = true;
    scaledRoot.add(foot);
  });

  const plankT = 0.065;
  const boxW = 1.46;
  const boxH = 0.54;
  const boxD = 0.88;
  const boxBaseY = 0.035;

  const bottomPlank = new THREE.Mesh(
    new THREE.BoxGeometry(boxW, plankT, boxD),
    pineWoodMat,
  );
  bottomPlank.position.set(0, boxBaseY + plankT * 0.5, 0);
  bottomPlank.castShadow = true;
  bottomPlank.receiveShadow = true;
  scaledRoot.add(bottomPlank);

  const topPlank = new THREE.Mesh(
    new THREE.BoxGeometry(boxW, plankT, boxD),
    pineWoodMat,
  );
  topPlank.position.set(0, boxBaseY + boxH - plankT * 0.5, 0);
  topPlank.castShadow = true;
  topPlank.receiveShadow = true;
  scaledRoot.add(topPlank);

  const sideWallH = boxH - plankT * 2;
  const frontPlank = new THREE.Mesh(
    new THREE.BoxGeometry(boxW, sideWallH, plankT),
    pineWoodMat,
  );
  frontPlank.position.set(0, boxBaseY + boxH * 0.5, boxD * 0.5 - plankT * 0.5);
  frontPlank.castShadow = true;
  frontPlank.receiveShadow = true;
  scaledRoot.add(frontPlank);

  const backPlank = new THREE.Mesh(
    new THREE.BoxGeometry(boxW, sideWallH, plankT),
    pineWoodMat,
  );
  backPlank.position.set(0, boxBaseY + boxH * 0.5, -(boxD * 0.5 - plankT * 0.5));
  backPlank.castShadow = true;
  backPlank.receiveShadow = true;
  scaledRoot.add(backPlank);

  const innerLiner = new THREE.Mesh(
    new THREE.BoxGeometry(
      boxW - 0.14,
      sideWallH - 0.015,
      boxD - plankT * 2 - 0.015,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x261507,
      roughness: 0.9,
      side: THREE.BackSide,
    }),
  );
  innerLiner.position.set(0, boxBaseY + boxH * 0.5, 0);
  scaledRoot.add(innerLiner);

  const boxTopSurfaceY = boxBaseY + boxH; // 0.575
  const bellPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.175, 0.03),
    new THREE.Vector2(0.145, 0.075),
    new THREE.Vector2(0.125, 0.16),
    new THREE.Vector2(0.115, 0.22),
    new THREE.Vector2(0.095, 0.245),
    new THREE.Vector2(0.06, 0.245),
    new THREE.Vector2(0.06, 0.18),
  ];
  const bellSocket = new THREE.Mesh(
    new THREE.LatheGeometry(bellPoints, 32),
    pineWoodMat,
  );
  bellSocket.position.set(0, boxTopSurfaceY, 0);
  bellSocket.castShadow = true;
  bellSocket.receiveShadow = true;
  scaledRoot.add(bellSocket);

  const socketBushing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.078, 0.025, 24),
    darkInteriorWoodMat,
  );
  socketBushing.position.set(0, boxTopSurfaceY + 0.24, 0);
  scaledRoot.add(socketBushing);

  const socketHoleRim = new THREE.Mesh(
    new THREE.RingGeometry(0.052, 0.082, 24),
    new THREE.MeshStandardMaterial({
      color: 0x1a0f06,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  socketHoleRim.rotation.x = -Math.PI * 0.5;
  socketHoleRim.position.set(0, boxTopSurfaceY + 0.254, 0);
  scaledRoot.add(socketHoleRim);

  const socketTargetMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const socketTargetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.24, 32),
    socketTargetMat,
  );
  socketTargetRing.rotation.x = -Math.PI * 0.5;
  socketTargetRing.position.set(0, boxTopSurfaceY + 0.258, 0);
  scaledRoot.add(socketTargetRing);

  const socketAnchor = new THREE.Object3D();
  socketAnchor.position.set(0, FORK_MOUNT_LOCAL_Y, 0);
  scaledRoot.add(socketAnchor);

  // Per-instance dynamic frequency paper stickers (top + front)
  const stickerCanvas = document.createElement('canvas');
  stickerCanvas.width = 512;
  stickerCanvas.height = 280;
  const stickerCtx = stickerCanvas.getContext('2d')!;
  const stickerMap = new THREE.CanvasTexture(stickerCanvas);
  stickerMap.colorSpace = THREE.SRGBColorSpace;
  stickerMap.anisotropy = 4;
  drawResonanceSticker(stickerCtx, stickerMap, null);

  const stickerMat = new THREE.MeshStandardMaterial({
    map: stickerMap,
    roughness: 0.35,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const topSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, 0.25),
    stickerMat,
  );
  topSticker.rotation.x = -Math.PI * 0.5;
  topSticker.position.set(0.44, boxTopSurfaceY + 0.008, 0.24);
  scaledRoot.add(topSticker);

  const frontSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, 0.25),
    stickerMat,
  );
  frontSticker.position.set(0.44, boxBaseY + boxH * 0.52, boxD * 0.5 + 0.008);
  scaledRoot.add(frontSticker);

  // Expanding 3D Sound Wave Visualization Rings
  const soundWaveGroup = new THREE.Group();
  soundWaveGroup.name = 'SoundWaveVisualization';
  soundWaveGroup.position.set(0.35, 1.62, 0);
  scaledRoot.add(soundWaveGroup);

  const waveRings: THREE.Mesh[] = [];
  const ringGeo = new THREE.TorusGeometry(0.26, 0.014, 12, 36);
  for (let i = 0; i < 6; i++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.y = Math.PI * 0.5;
    soundWaveGroup.add(ring);
    waveRings.push(ring);
  }

  tagSubPart(scaledRoot, 'resonance-box');

  const runtime: AcousticResonanceBoxRuntime = {
    kind: 'resonance-box',
    scaledRoot,
    socketAnchor,
    socketTargetRing,
    socketTargetMat,
    stickerCanvas,
    stickerCtx,
    stickerMap,
    lastStickerKey: 'none',
    soundWaveGroup,
    waveRings,
    soundWaveVisible: true,
  };
  outerRoot.userData.acousticRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 6. BUILDER 3 — BÚA CAO SU (`acoustic-rubber-mallet`)
// ============================================================================

export function buildAcousticRubberMalletModel(): THREE.Group {
  const tex = getSharedAcousticTextures();
  const outerRoot = new THREE.Group();
  outerRoot.name = 'acoustic_rubber_mallet_outer_root';

  const scaledRoot = new THREE.Group();
  scaledRoot.name = 'RubberMalletAssembly';
  scaledRoot.scale.setScalar(ACOUSTIC_WORLD_SCALE);
  outerRoot.add(scaledRoot);

  const pineWoodMat = new THREE.MeshStandardMaterial({
    map: tex.pineMap,
    bumpMap: tex.pineBump,
    bumpScale: 0.014,
    roughness: 0.44,
    metalness: 0.03,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.88,
    metalness: 0.06,
  });

  // Low Felt Rest Cradle
  const malletCradle = new THREE.Group();
  malletCradle.name = 'MalletRestCradle';
  scaledRoot.add(malletCradle);

  const cradleWood = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.09, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.2,
    }),
  );
  cradleWood.position.set(0, 0.045, 0);
  cradleWood.castShadow = true;
  cradleWood.receiveShadow = true;
  malletCradle.add(cradleWood);

  const cradleGroove = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.025, 0.065),
    rubberMat,
  );
  cradleGroove.position.set(0, 0.098, 0);
  malletCradle.add(cradleGroove);
  tagSubPart(malletCradle, 'mallet-cradle');

  // Striker Mallet (pivot at grip end, extends +X to rubber head at x = 0.94)
  const restPos = new THREE.Vector3(-0.47, 0.132, 0.02);
  const restRotY = 0.0;

  const malletPivot = new THREE.Group();
  malletPivot.name = 'RubberMallet';
  malletPivot.position.copy(restPos);
  malletPivot.rotation.set(0, restRotY, 0);
  scaledRoot.add(malletPivot);

  const malletHandlePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.025, 0.02),
    new THREE.Vector2(0.026, 0.48),
    new THREE.Vector2(0.021, 0.9),
    new THREE.Vector2(0.0, 0.93),
  ];
  const malletHandle = new THREE.Mesh(
    new THREE.LatheGeometry(malletHandlePoints, 18),
    pineWoodMat,
  );
  malletHandle.rotation.z = -Math.PI * 0.5;
  malletHandle.castShadow = true;
  malletPivot.add(malletHandle);

  const malletHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 28, 24),
    new THREE.MeshStandardMaterial({
      color: 0x161c28,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );
  malletHead.scale.set(0.95, 1.04, 1.04);
  malletHead.position.set(0.94, 0, 0);
  malletHead.castShadow = true;
  malletPivot.add(malletHead);

  // Invisible generous grab collider around mallet for easy mouse dragging
  const grabBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.34, 0.34),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  grabBox.position.set(0.52, 0, 0);
  malletPivot.add(grabBox);

  tagSubPart(malletPivot, 'mallet-striker');

  const runtime: AcousticRubberMalletRuntime = {
    kind: 'rubber-mallet',
    scaledRoot,
    malletPivot,
    malletHead,
    restPos,
    restRotY,
    isAutoStriking: false,
    strikeStartSec: 0,
    strikeImpactFired: false,
    targetBoxInstanceId: null,
    isManualDrag: false,
    manualWorldTarget: new THREE.Vector3(),
    manualStrikeCooldownSec: 0,
  };
  outerRoot.userData.acousticRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 7. BUILDER 4 — MICRO THU ÂM (`acoustic-microphone`)
// ============================================================================

export function buildAcousticMicrophoneModel(): THREE.Group {
  const tex = getSharedAcousticTextures();
  const outerRoot = new THREE.Group();
  outerRoot.name = 'acoustic_microphone_outer_root';

  const scaledRoot = new THREE.Group();
  scaledRoot.name = 'MicrophoneHeadRoot';
  scaledRoot.scale.setScalar(ACOUSTIC_WORLD_SCALE);
  outerRoot.add(scaledRoot);

  const headGroup = new THREE.Group();
  headGroup.name = 'MicrophoneHead';
  // Rests cleanly on bench at y = 0.14; switches to y = 0 & tilted -0.22 when docked on MicStand yoke
  headGroup.position.set(0, 0.14, 0);
  scaledRoot.add(headGroup);

  const micBarrelMat = new THREE.MeshPhysicalMaterial({
    color: 0x181d27,
    roughness: 0.28,
    metalness: 0.8,
    clearcoat: 0.25,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    map: tex.foamMap,
    bumpMap: tex.foamBump,
    bumpScale: 0.015,
    color: 0x161920,
    roughness: 0.94,
    metalness: 0.02,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
    clearcoat: 0.2,
  });

  const micRearBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.105, 0.34, 28),
    micBarrelMat,
  );
  micRearBarrel.rotation.z = Math.PI * 0.5;
  micRearBarrel.position.set(0.12, 0, 0);
  micRearBarrel.castShadow = true;
  headGroup.add(micRearBarrel);

  const ledRingMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x10b981,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const micLedRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.121, 0.121, 0.024, 28),
    ledRingMat,
  );
  micLedRing.rotation.z = Math.PI * 0.5;
  micLedRing.position.set(-0.06, 0, 0);
  headGroup.add(micLedRing);

  const foamProfile = [
    new THREE.Vector2(0.0, -0.02),
    new THREE.Vector2(0.124, -0.02),
    new THREE.Vector2(0.128, 0.26),
    new THREE.Vector2(0.115, 0.34),
    new THREE.Vector2(0.08, 0.385),
    new THREE.Vector2(0.0, 0.4),
  ];
  const foamMesh = new THREE.Mesh(
    new THREE.LatheGeometry(foamProfile, 28),
    foamMat,
  );
  foamMesh.rotation.z = Math.PI * 0.5;
  foamMesh.position.set(-0.08, 0, 0);
  foamMesh.castShadow = true;
  headGroup.add(foamMesh);

  const xlrTail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.16, 16),
    chromeMat,
  );
  xlrTail.rotation.z = Math.PI * 0.5;
  xlrTail.position.set(0.36, 0, 0);
  headGroup.add(xlrTail);

  const cableAnchor = new THREE.Object3D();
  cableAnchor.position.set(0.44, 0, 0);
  headGroup.add(cableAnchor);

  const runtime: AcousticMicrophoneRuntime = {
    kind: 'microphone',
    scaledRoot,
    headGroup,
    ledRingMat,
    cableAnchor,
    isMountedOnStand: false,
  };
  outerRoot.userData.acousticRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 8. BUILDER 5 — GIÁ ĐỠ MICRO (`acoustic-mic-stand`)
// ============================================================================

export function buildAcousticMicStandModel(): THREE.Group {
  const tex = getSharedAcousticTextures();
  const outerRoot = new THREE.Group();
  outerRoot.name = 'acoustic_mic_stand_outer_root';

  const scaledRoot = new THREE.Group();
  scaledRoot.name = 'MicrophoneStand';
  scaledRoot.scale.setScalar(ACOUSTIC_WORLD_SCALE);
  outerRoot.add(scaledRoot);

  const anodizedBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x131720,
    roughness: 0.34,
    metalness: 0.65,
    clearcoat: 0.15,
  });
  const standColumnBrandedMat = new THREE.MeshStandardMaterial({
    map: tex.micColumnMap,
    roughness: 0.36,
    metalness: 0.58,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.88,
    metalness: 0.06,
  });

  const micBasePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.47, 0.0),
    new THREE.Vector2(0.46, 0.035),
    new THREE.Vector2(0.39, 0.095),
    new THREE.Vector2(0.16, 0.12),
    new THREE.Vector2(0.075, 0.13),
    new THREE.Vector2(0.0, 0.13),
  ];
  const micBase = new THREE.Mesh(
    new THREE.LatheGeometry(micBasePoints, 36),
    anodizedBlackMat,
  );
  micBase.castShadow = true;
  micBase.receiveShadow = true;
  scaledRoot.add(micBase);

  const micLowerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.058, 0.78, 24),
    standColumnBrandedMat,
  );
  micLowerShaft.position.set(0, 0.51, 0);
  micLowerShaft.castShadow = true;
  scaledRoot.add(micLowerShaft);

  const micClutch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.082, 0.16, 20),
    rubberMat,
  );
  micClutch.position.set(0, 0.94, 0);
  micClutch.castShadow = true;
  scaledRoot.add(micClutch);

  for (let r = 0; r < 8; r++) {
    const ang = (r / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.14, 0.015),
      anodizedBlackMat,
    );
    rib.position.set(Math.cos(ang) * 0.086, 0.94, Math.sin(ang) * 0.086);
    rib.rotation.y = -ang;
    scaledRoot.add(rib);
  }

  const micUpperShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.62, 20),
    anodizedBlackMat,
  );
  micUpperShaft.position.set(0, 1.31, 0);
  micUpperShaft.castShadow = true;
  scaledRoot.add(micUpperShaft);

  const yokeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.84, -0.175),
    new THREE.Vector3(0, 1.62, -0.155),
    new THREE.Vector3(0, 1.56, 0),
    new THREE.Vector3(0, 1.62, 0.155),
    new THREE.Vector3(0, 1.84, 0.175),
  ]);
  const yokeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(yokeCurve, 32, 0.026, 12, false),
    anodizedBlackMat,
  );
  yokeMesh.castShadow = true;
  scaledRoot.add(yokeMesh);

  [-0.19, 0.19].forEach((tz) => {
    const thumbKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.04, 20),
      anodizedBlackMat,
    );
    thumbKnob.rotation.x = Math.PI * 0.5;
    thumbKnob.position.set(0, 1.84, tz);
    scaledRoot.add(thumbKnob);
  });

  const yokeAnchor = new THREE.Object3D();
  yokeAnchor.position.set(0, 1.84, 0);
  scaledRoot.add(yokeAnchor);

  const runtime: AcousticMicStandRuntime = {
    kind: 'mic-stand',
    scaledRoot,
    yokeAnchor,
  };
  outerRoot.userData.acousticRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 9a. NHÃN MẶT SAU DAO ĐỘNG KÍ (VIỆC 2) — CANVAS TEXTURE NHƯ MÁY THẬT
// ============================================================================

let cachedScopeRearPanelTexture: THREE.CanvasTexture | null = null;

/**
 * Nhãn mặt sau 1400×900, khớp mặt phẳng 3,5×2,25 (tâm y = 1,25):
 * px(x) = (x + 1,75) / 3,5 × 1400 ; py(y) = (2,375 − y) / 2,25 × 900.
 * Nội dung theo sách hướng dẫn GW Instek GOS-620/6200 & Kenwood CS-5405:
 * cầu chì T 1A 250V (100/120V), T 0,4A 250V (230V); ngắt dây nguồn trước
 * khi thay cầu chì; dây nối đất bảo vệ phải được nối đất.
 */
function getScopeRearPanelTexture(): THREE.CanvasTexture {
  if (cachedScopeRearPanelTexture) return cachedScopeRearPanelTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 900;
  const c = canvas.getContext('2d')!;
  const px = (x: number) => ((x + 1.75) / 3.5) * 1400;
  const py = (y: number) => ((2.375 - y) / 2.25) * 900;

  c.fillStyle = '#c7c0b2';
  c.fillRect(0, 0, 1400, 900);
  for (let y = 0; y < 900; y += 3) {
    c.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.03)';
    c.fillRect(0, y, 1400, 1);
  }

  // Khung chìm khu vực nhãn trung tâm
  c.strokeStyle = '#6b7280';
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(px(-0.92), py(2.32), px(0.72) - px(-0.92), py(1.62) - py(2.32), 10);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.5)';
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(px(-0.92) + 2, py(2.32) + 2, px(0.72) - px(-0.92), py(1.62) - py(2.32), 10);
  c.stroke();

  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#1f2937';

  // Cột CAUTION trái: thay cầu chì
  c.font = '800 30px "IBM Plex Mono", monospace';
  c.fillText('CAUTION', px(-0.86), py(2.24));
  c.font = '600 15px "IBM Plex Mono", monospace';
  const cautionLeft = [
    'FOR CONTINUED FIRE PROTECTION',
    'REPLACE ONLY WITH SPECIFIED',
    'TYPE AND RATING FUSE.',
    '',
    'LINE VOLTAGE  100/120V:  T 1A 250V',
    '                        230V:  T 0.4A 250V',
    '',
    'DISCONNECT POWER CORD',
    'BEFORE REPLACING FUSE.',
  ];
  cautionLeft.forEach((line, i) => {
    c.fillText(line, px(-0.86), py(2.24) + 26 + i * 20);
  });

  // Cột CAUTION phải: nối đất + không tháo nắp
  c.font = '800 30px "IBM Plex Mono", monospace';
  c.fillText('CAUTION', px(0.02), py(2.24));
  c.font = '600 15px "IBM Plex Mono", monospace';
  const cautionRight = [
    'TO AVOID ELECTRIC SHOCK,',
    'THE POWER CORD PROTECTIVE',
    'GROUNDING CONDUCTOR MUST',
    'BE CONNECTED TO GROUND.',
    '',
    'DO NOT REMOVE COVER.',
    'REFER SERVICING TO',
    'QUALIFIED PERSONNEL.',
  ];
  cautionRight.forEach((line, i) => {
    c.fillText(line, px(0.02), py(2.24) + 26 + i * 20);
  });

  // Nhãn bộ chọn điện áp + cầu chì
  c.font = '700 17px "IBM Plex Mono", monospace';
  c.fillText('LINE VOLTAGE', px(0.0), py(1.62));
  c.font = '600 15px "IBM Plex Mono", monospace';
  c.fillText('100 / 120 / 220 / 230 V', px(0.0), py(1.62) + 20);
  c.fillText('FUSE', px(0.0), py(1.32));
  c.fillText('T 1A 250V · T 0.4A 250V', px(0.0), py(1.32) + 20);

  // Nhãn công tắc nguồn mặt sau
  c.font = '700 17px "IBM Plex Mono", monospace';
  c.fillText('POWER', px(-0.72), py(1.62));
  c.font = '600 15px "IBM Plex Mono", monospace';
  c.fillText('I = ON · O = OFF', px(-0.72), py(1.62) + 20);

  // Nhãn ổ cắm AC
  c.font = '700 17px "IBM Plex Mono", monospace';
  c.fillText('AC INLET', px(-0.72), py(1.02));
  c.font = '600 15px "IBM Plex Mono", monospace';
  c.fillText('~ 220 V · 50 Hz', px(-0.72), py(1.02) + 20);

  // Nhãn các cổng BNC mặt sau
  c.font = '700 16px "IBM Plex Mono", monospace';
  c.fillText('TRIGGER', px(0.78), py(1.6));
  c.fillText('SIGNAL OUTPUT', px(0.78), py(1.6) + 19);
  c.fillText('Z-AXIS', px(0.78), py(1.2));
  c.fillText('INPUT', px(0.78), py(1.2) + 19);
  c.fillText('CH1 SIGNAL', px(0.78), py(0.8));
  c.fillText('OUTPUT', px(0.78), py(0.8) + 19);

  // Nhãn cọc nối đất
  c.font = '700 16px "IBM Plex Mono", monospace';
  c.fillText('GND', px(1.02), py(1.08));

  // Tem UL / CSA (vẽ tượng trưng như ảnh thật)
  c.strokeStyle = '#374151';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(px(1.28), py(1.98), px(1.68) - px(1.28), py(1.62) - py(1.98), 6);
  c.stroke();
  c.font = '800 26px "IBM Plex Mono", monospace';
  c.fillStyle = '#374151';
  c.fillText('UL', px(1.36), py(1.98) + 30);
  c.font = '600 12px "IBM Plex Mono", monospace';
  c.fillText('LISTED', px(1.33), py(1.98) + 48);
  c.font = '600 13px "IBM Plex Mono", monospace';
  c.fillText('TEK-LAB 2235', px(1.28), py(1.5));
  c.fillText('MADE FOR LAB USE', px(1.28), py(1.5) + 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.__sharedCache = true;
  cachedScopeRearPanelTexture = tex;
  return tex;
}

// ============================================================================
// 9b. Ổ ĐIỆN ÂM SÀN SINOAMIGO 120×120 (ảnh Tran gửi) — NẮP INOX PHAY XƯỚC, KHỐI Ổ BẬT LÊN KHI MỞ (ĐƠN VỊ: MÉT)
// ============================================================================

export interface FloorOutletBuild {
  group: THREE.Group;
  lidPivot: THREE.Group;
  /**
   * Khối ổ cắm bật lên khỏi mặt sàn khi mở nắp (ảnh SINOAMIGO 120×120):
   * khung bạc + mô-đun trắng 2 ổ 3 chấu (hàng trên) + 2 ổ 2 chấu (hàng
   * dưới). Đóng nắp thì khối chìm xuống dưới sàn (y = -0.028).
   */
  socketBlock: THREE.Group;
  /** Neo ổ cắm cho hệ bắt dính phích đồng hồ: [ổ 2 chấu trái, ổ 2 chấu phải]. */
  socketAnchors: THREE.Object3D[];
  /** Phích trắng 3 chân của dao động kí (cụm ổ 3 chân phải, hàng trên). */
  plugGroup: THREE.Group;
  /**
   * Phích trắng 2 chân của ổ cắm nối dài Điện Quang (cụm ổ 2 chân trái,
   * hàng dưới) — dây của ổ nối dài cũng cắm xuống ổ âm sàn này.
   */
  stripPlugGroup: THREE.Group;
  /**
   * Vòng sáng gợi ý ghim phích (đợt sửa 3.8): hiện quanh ổ 3 chân phải khi
   * người dùng đang kéo phích cắm nguồn của dao động kí tới gần ổ.
   */
  snapRing: THREE.Mesh;
}

// Kích thước ổ điện âm sàn SINOAMIGO theo ảnh Tran gửi (đơn vị: mét).
export const FLOOR_OUTLET_SIZE_M = 0.12; // nắp inox 120×120 mm
export const FLOOR_OUTLET_BLOCK_RAISED_Y_M = 0; // khối ổ bật lên: y = 0
export const FLOOR_OUTLET_BLOCK_SUNK_Y_M = -0.028; // đóng nắp: chìm dưới sàn
/** Mặt trên mô-đun ổ cắm khi khối đã bật lên (để ghim phích). */
export const FLOOR_OUTLET_SOCKET_TOP_Y_M = 0.034;
/** Vị trí 4 cụm ổ trên mô-đun (hàng trên 3 chấu, hàng dưới 2 chấu). */
export const FLOOR_OUTLET_SOCKETS = {
  threePinLeft: { x: -0.02, z: -0.022 },
  threePinRight: { x: 0.02, z: -0.022 },
  twoPinLeft: { x: -0.02, z: 0.022 },
  twoPinRight: { x: 0.02, z: 0.022 },
} as const;

/**
 * Vẽ vân inox phay xước + chữ SINOAMIGO khắc chìm + tab bật có mũi tên
 * tam giác lên mặt nắp ổ (ảnh 1 Tran gửi: nắp 120×120 phẳng với sàn).
 * Plane nằm ngang (xoay -90° quanh X) nên chữ đọc đúng chiều khi nhìn
 * từ phía trước bàn.
 */
function createFloorOutletLidTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  // Nền inox phay xước: xám bạc + sọc ngang mờ
  ctx.fillStyle = '#c9ced4';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 340; i++) {
    const y = (i * 1.51) % 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(90,100,112,0.08)';
    ctx.fillRect(0, y, 512, 1 + (i % 2));
  }
  // Viền trong của nắp (đường lõm quanh mép)
  ctx.strokeStyle = 'rgba(70,80,92,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 484, 484);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(18, 18, 476, 476);
  // Chữ SINOAMIGO khắc chìm ở giữa nắp: bóng đổ dưới + sáng trên = lõm
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('SINOAMIGO', 256, 246);
  ctx.fillStyle = 'rgba(60,68,78,0.75)';
  ctx.fillText('SINOAMIGO', 256, 244);
  // Tab bật ở mép trước (dưới canvas = phía trước khi nhìn từ bàn):
  // hình chữ nhật nhỏ + mũi tên tam giác chỉ xuống (bấm để bật nắp).
  ctx.fillStyle = 'rgba(120,130,142,0.5)';
  ctx.fillRect(216, 428, 80, 52);
  ctx.strokeStyle = 'rgba(70,80,92,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(216, 428, 80, 52);
  ctx.fillStyle = 'rgba(60,68,78,0.85)';
  ctx.beginPath();
  ctx.moveTo(256, 470);
  ctx.lineTo(238, 446);
  ctx.lineTo(274, 446);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Ổ điện âm sàn SINOAMIGO 120×120 theo đúng 2 ảnh Tran gửi.
 * Đóng: nắp inox phay xước phẳng với sàn, khắc chìm "SINOAMIGO", tab bật
 * nhỏ có mũi tên tam giác ở mép trước. Mở: nắp bật lên quanh bản lề sau,
 * khối ổ cắm bật lên khỏi mặt sàn — khung bạc, hốc trong đen, mô-đun
 * trắng với 2 ổ 3 chấu (hàng trên) + 2 ổ 2 chấu (hàng dưới).
 * Gốc nhóm tại mặt sàn (y = 0), ổ đặt tại (0.30, 0, 0.28) trong phòng.
 * Khối ổ mang sẵn runtime ổ cắm (userData.powerOutletRuntime) để phích
 * 2 chân đen của đồng hồ đo thời gian bắt dính + ghim được vào 2 ổ
 * 2 chấu — cùng hệ với ổ nối dài Điện Quang trên bàn.
 */
export function buildFloorOutletGroup(): FloorOutletBuild {
  const group = new THREE.Group();
  group.name = 'FloorOutlet';

  // Inox phay xước: vân anisotropy cho ánh sáng chạy dọc thớ kim loại
  // như thép thật (rẻ: chỉ thêm một tham số shader, không thêm geometry).
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9ced4,
    roughness: 0.35,
    metalness: 0.9,
    anisotropy: 0.6,
  });
  const silverFrameMat = new THREE.MeshStandardMaterial({
    color: 0xd7dbe0,
    roughness: 0.28,
    metalness: 0.92,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    metalness: 0.05,
  });
  const holeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.1,
  });
  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x05070a,
    roughness: 0.95,
    metalness: 0.0,
  });
  const plugMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.55,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.3,
    metalness: 0.9,
  });

  // Viền inox mỏng quanh miệng ổ (120×120), phẳng với sàn
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.124, 0.002, 0.124),
    steelMat,
  );
  frame.position.set(0, 0.001, 0);
  frame.receiveShadow = true;
  group.add(frame);

  // Hốc đen chìm dưới sàn — khi mở nắp thấy viền đen quanh khối ổ bật lên
  const cavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.104, 0.03, 0.104),
    cavityMat,
  );
  cavity.position.set(0, -0.014, 0);
  group.add(cavity);

  // --- Khối ổ cắm bật lên (động: y = 0 khi mở, -0.028 khi đóng) ---
  const socketBlock = new THREE.Group();
  socketBlock.name = 'FloorOutletSocketBlock';
  socketBlock.position.set(0, FLOOR_OUTLET_BLOCK_SUNK_Y_M, 0);
  group.add(socketBlock);

  // Khung bạc của khối ổ
  const blockFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.098, 0.026, 0.098),
    silverFrameMat,
  );
  blockFrame.position.set(0, 0.013, 0);
  blockFrame.castShadow = true;
  blockFrame.receiveShadow = true;
  socketBlock.add(blockFrame);

  // Mô-đun ổ cắm trắng trên mặt khối
  const modulePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.008, 0.08),
    plateMat,
  );
  modulePlate.position.set(0, 0.03, 0);
  modulePlate.castShadow = true;
  socketBlock.add(modulePlate);

  // 4 cụm lỗ cắm trên mô-đun (mặt trên y = 0.034)
  const addRoundHole = (x: number, z: number, r = 0.0035) => {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.004, 12), holeMat);
    hole.position.set(x, 0.0345, z);
    socketBlock.add(hole);
  };
  const addEarthSlot = (x: number, z: number) => {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.004), holeMat);
    slot.position.set(x, 0.0345, z);
    socketBlock.add(slot);
  };
  // Hàng trên: 2 ổ 3 chấu (2 lỗ tròn + 1 khe nối đất)
  for (const cx of [FLOOR_OUTLET_SOCKETS.threePinLeft.x, FLOOR_OUTLET_SOCKETS.threePinRight.x]) {
    addRoundHole(cx - 0.0065, FLOOR_OUTLET_SOCKETS.threePinLeft.z);
    addRoundHole(cx + 0.0065, FLOOR_OUTLET_SOCKETS.threePinLeft.z);
    addEarthSlot(cx, FLOOR_OUTLET_SOCKETS.threePinLeft.z + 0.008);
  }
  // Hàng dưới: 2 ổ 2 chấu
  for (const cx of [FLOOR_OUTLET_SOCKETS.twoPinLeft.x, FLOOR_OUTLET_SOCKETS.twoPinRight.x]) {
    addRoundHole(cx - 0.0065, FLOOR_OUTLET_SOCKETS.twoPinLeft.z);
    addRoundHole(cx + 0.0065, FLOOR_OUTLET_SOCKETS.twoPinLeft.z);
  }

  // Neo ổ cắm cho hệ bắt dính phích đồng hồ (chỉ 2 ổ 2 chấu dùng được
  // với phích 2 chân đen; 2 ổ 3 chấu dành cho phích dao động kí).
  const socketAnchors: THREE.Object3D[] = [];
  for (const s of [FLOOR_OUTLET_SOCKETS.twoPinLeft, FLOOR_OUTLET_SOCKETS.twoPinRight]) {
    const anchor = new THREE.Object3D();
    anchor.position.set(s.x, FLOOR_OUTLET_SOCKET_TOP_Y_M, s.z);
    socketBlock.add(anchor);
    socketAnchors.push(anchor);
  }

  // Vòng sáng gợi ý ghim phích đồng hồ (setSocketHighlight bật/tắt)
  const socketHighlightRings: THREE.Mesh[] = [];
  for (const anchor of socketAnchors) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.011, 0.017, 32),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(anchor.position.x, FLOOR_OUTLET_SOCKET_TOP_Y_M + 0.0015, anchor.position.z);
    ring.visible = false;
    socketBlock.add(ring);
    socketHighlightRings.push(ring);
  }

  // Vòng sáng gợi ý ghim phích dao động kí quanh ổ 3 chân phải
  const snapRing = new THREE.Mesh(
    new THREE.RingGeometry(0.011, 0.017, 32),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  snapRing.name = 'FloorOutletSnapRing';
  snapRing.rotation.x = -Math.PI / 2;
  snapRing.position.set(
    FLOOR_OUTLET_SOCKETS.threePinRight.x,
    FLOOR_OUTLET_SOCKET_TOP_Y_M + 0.0015,
    FLOOR_OUTLET_SOCKETS.threePinRight.z,
  );
  snapRing.visible = false;
  socketBlock.add(snapRing);

  // Gắn runtime ổ cắm (cùng hình dạng với ổ nối dài Điện Quang) để hệ
  // bắt dính phích đồng hồ tìm thấy 2 ổ 2 chấu này. Chỉ dùng các hàm hệ
  // bắt dính cần (socketAnchors / getSocketWorldTransform /
  // setSocketHighlight); dây nối dài + công tắc tổng không áp dụng cho ổ
  // âm sàn nên để stub.
  const floorOutletHandles = {
    root: group,
    stripGroup: socketBlock,
    stripAnchor: socketBlock,
    socketAnchors,
    interactables: [],
    cordMesh: new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ visible: false }),
    ),
    cordCoilPoints: [],
    setMasterPower: () => {},
    setSocketHighlight: (socketIndex: number | null, mode: 'ready' | 'snap' = 'ready') => {
      socketHighlightRings.forEach((ring, i) => {
        const on = socketIndex === i;
        ring.visible = on;
        if (on) {
          (ring.material as THREE.MeshBasicMaterial).color.setHex(
            mode === 'snap' ? 0x22c55e : 0x38bdf8,
          );
          (ring.material as THREE.MeshBasicMaterial).opacity = mode === 'snap' ? 1 : 0.65;
        }
      });
    },
    getSocketWorldTransform: (
      socketIndex: number,
      outPos: THREE.Vector3,
      outQuat: THREE.Quaternion,
    ) => {
      const idx = THREE.MathUtils.clamp(socketIndex, 0, socketAnchors.length - 1);
      socketAnchors[idx].getWorldPosition(outPos);
      socketAnchors[idx].getWorldQuaternion(outQuat);
    },
    dispose: () => {},
  };
  socketBlock.userData.powerOutletRuntime = {
    assemblyRoot: group,
    outlet: floorOutletHandles,
    masterPowerOn: true,
    lastAppliedMasterPower: true,
    highlightSocketIndex: null,
    highlightMode: 'ready',
    cordHash: '',
    cordConnected: false,
  };

  // Nắp inox xoay quanh bản lề ở mép sau (z = -0.06)
  const lidPivot = new THREE.Group();
  lidPivot.name = 'FloorOutletLidPivot';
  lidPivot.position.set(0, 0.004, -0.06);
  group.add(lidPivot);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.12), steelMat);
  lid.position.set(0, 0, 0.06);
  lid.castShadow = true;
  lid.receiveShadow = true;
  lidPivot.add(lid);

  // Mặt nắp: vân phay xước + chữ SINOAMIGO khắc chìm + tab bật/mũi tên
  const lidTop = new THREE.Mesh(
    new THREE.PlaneGeometry(0.118, 0.118),
    new THREE.MeshStandardMaterial({
      map: createFloorOutletLidTexture(),
      roughness: 0.32,
      metalness: 0.85,
    }),
  );
  lidTop.rotation.x = -Math.PI / 2;
  lidTop.position.set(0, 0.0046, 0.06);
  lidPivot.add(lidTop);

  // Tab bật nhỏ ở mép trước nắp (nổi lên 2 mm để bấm)
  const lidTab = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.002, 0.014), steelMat);
  lidTab.position.set(0, 0.005, 0.108);
  lidTab.castShadow = true;
  lidPivot.add(lidTab);

  // Phích cắm 3 chân của dây nguồn dao động kí (chỉ thấy khi mở nắp).
  // Phích tĩnh cũ KHÔNG dùng nữa (phích dao động kí giờ kéo được, xem
  // updateScopePowerCable) — giữ nhóm để tương thích interface, luôn ẩn.
  const plugGroup = new THREE.Group();
  plugGroup.name = 'FloorOutletPlug';
  plugGroup.position.set(
    FLOOR_OUTLET_SOCKETS.threePinRight.x,
    FLOOR_OUTLET_SOCKET_TOP_Y_M,
    FLOOR_OUTLET_SOCKETS.threePinRight.z,
  );
  plugGroup.visible = false;
  const plugBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.028, 0.026),
    plugMat,
  );
  plugBody.position.set(0, 0.014, 0);
  plugBody.castShadow = false;
  plugGroup.add(plugBody);
  [
    [-0.0065, -0.008],
    [0.0065, -0.008],
    [0, 0.008],
  ].forEach(([dx, dz]) => {
    const prong = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.012, 10),
      brassMat,
    );
    prong.position.set(dx, -0.002, dz);
    plugGroup.add(prong);
  });
  group.add(plugGroup);

  // Phích cắm 2 chân trắng của ổ nối dài Điện Quang: cắm vào ổ 2 chấu
  // trái hàng dưới, chỉ thấy khi mở nắp và ổ nối dài đang cắm dây.
  const stripPlugGroup = new THREE.Group();
  stripPlugGroup.name = 'FloorOutletStripPlug';
  stripPlugGroup.position.set(
    FLOOR_OUTLET_SOCKETS.twoPinLeft.x,
    FLOOR_OUTLET_SOCKET_TOP_Y_M,
    FLOOR_OUTLET_SOCKETS.twoPinLeft.z,
  );
  stripPlugGroup.visible = false;
  const stripPlugBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.024, 0.022),
    plugMat,
  );
  stripPlugBody.position.set(0, 0.012, 0);
  stripPlugBody.castShadow = false;
  stripPlugGroup.add(stripPlugBody);
  [
    [-0.0065, 0],
    [0.0065, 0],
  ].forEach(([dx, dz]) => {
    const prong = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.012, 10),
      brassMat,
    );
    prong.position.set(dx, -0.002, dz);
    stripPlugGroup.add(prong);
  });
  group.add(stripPlugGroup);

  tagSubPart(group, 'floor-outlet');
  tagSubPart(lidPivot, 'floor-outlet-lid');
  tagSubPart(socketBlock, 'floor-outlet');
  tagSubPart(plugGroup, 'floor-outlet');
  tagSubPart(stripPlugGroup, 'floor-outlet');

  return { group, lidPivot, socketBlock, socketAnchors, plugGroup, stripPlugGroup, snapRing };
}

// ============================================================================
// 9. BUILDER 6 — DAO ĐỘNG KÍ (`acoustic-oscilloscope`)
// ============================================================================

function drawOscilloscopeCRT(
  rt: AcousticOscilloscopeRuntime,
  signal: {
    hasMountedFork: boolean;
    forkCode: string;
    freqHz: number;
    amplitudeV: number;
    envelope: number;
    cableConnected: boolean;
    isVibrating: boolean;
  },
): void {
  const ctx = rt.crtCtx;
  const w = rt.crtCanvas.width;
  const h = rt.crtCanvas.height;

  const screenLit = isScopeScreenLit(rt.powerOn, rt.powerCordConnected);
  const displayFreqCheck = rt.frozen ? rt.frozenFreqHz : signal.freqHz;
  const displayEnvCheck = rt.frozen ? rt.frozenEnvelope : signal.envelope;
  const isLiveWaveCheck =
    !rt.frozen &&
    screenLit &&
    signal.cableConnected &&
    signal.hasMountedFork &&
    signal.isVibrating &&
    displayEnvCheck > 0.015;

  if (!screenLit) {
    if (rt.lastCrtRenderKey === 'off') return;
    rt.lastCrtRenderKey = 'off';
    // Màn hình TỐI HOÀN TOÀN khi chưa ghim phích hoặc chưa bật nguồn
    // (đợt sửa 3.8, theo yêu cầu của Tran): không sóng, không sáng nền,
    // không chữ, không đốm sáng — chỉ một mặt đen. Gợi ý bật nguồn / ghim
    // phích nằm ở thanh thông báo và bảng điều khiển, không nằm trên màn hình.
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    rt.crtTexture.needsUpdate = true;
    return;
  }

  if (!isLiveWaveCheck) {
    const staticKey = rt.frozen
      ? `frozen|${rt.verticalGainV.toFixed(1)}|${rt.timebaseMs.toFixed(2)}|${rt.timebaseLocked ? 1 : 0}|${Math.round(displayFreqCheck)}|${Math.round(displayEnvCheck * 100)}|${signal.forkCode}`
      : `idle|${rt.verticalGainV.toFixed(1)}|${rt.timebaseMs.toFixed(2)}|${rt.timebaseLocked ? 1 : 0}|${signal.cableConnected ? 1 : 0}|${signal.hasMountedFork ? 1 : 0}|${signal.forkCode}`;
    if (rt.lastCrtRenderKey === staticKey) return;
    rt.lastCrtRenderKey = staticKey;
  } else {
    rt.lastCrtRenderKey = 'live';
  }

  const bgGrad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.5,
    30,
    w * 0.5,
    h * 0.5,
    w * 0.62,
  );
  bgGrad.addColorStop(0, '#0a4a5e');
  bgGrad.addColorStop(0.65, '#073545');
  bgGrad.addColorStop(1, '#04222e');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  const padLeft = 52;
  const padRight = 28;
  const padTop = 66;
  const padBottom = 60;
  const gridW = w - padLeft - padRight;
  const gridH = h - padTop - padBottom;
  const cellW = gridW / HORIZONTAL_DIVISIONS;
  const cellH = gridH / VERTICAL_DIVISIONS;
  const centerX = padLeft + gridW * 0.5;
  const centerY = padTop + gridH * 0.5;

  // Graticule border & lines
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(padLeft, padTop, gridW, gridH);

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < HORIZONTAL_DIVISIONS; i++) {
    const x = padLeft + i * cellW;
    ctx.beginPath();
    ctx.moveTo(x, padTop);
    ctx.lineTo(x, padTop + gridH);
    ctx.stroke();
  }
  for (let j = 1; j < VERTICAL_DIVISIONS; j++) {
    const y = padTop + j * cellH;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + gridW, y);
    ctx.stroke();
  }

  // Center axes
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padLeft, centerY);
  ctx.lineTo(padLeft + gridW, centerY);
  ctx.moveTo(centerX, padTop);
  ctx.lineTo(centerX, padTop + gridH);
  ctx.stroke();

  // Sub-ticks
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.58)';
  ctx.lineWidth = 1.4;
  const totalSubX = HORIZONTAL_DIVISIONS * 5;
  for (let k = 1; k < totalSubX; k++) {
    const sx = padLeft + (k / totalSubX) * gridW;
    ctx.beginPath();
    ctx.moveTo(sx, centerY - 5);
    ctx.lineTo(sx, centerY + 5);
    ctx.stroke();
  }
  const totalSubY = VERTICAL_DIVISIONS * 5;
  for (let k = 1; k < totalSubY; k++) {
    const sy = padTop + (k / totalSubY) * gridH;
    ctx.beginPath();
    ctx.moveTo(centerX - 5, sy);
    ctx.lineTo(centerX + 5, sy);
    ctx.stroke();
  }

  const displayFreq = rt.frozen ? rt.frozenFreqHz : signal.freqHz;
  const displayEnv = rt.frozen ? rt.frozenEnvelope : signal.envelope;
  const displaySimT = rt.frozen ? rt.frozenSimTimeSec : rt.simTimeSec;
  const periodMs = displayFreq > 0 ? 1000 / displayFreq : 0;

  // Top-left scale settings
  ctx.font = 'bold 21px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(
    `CH1: ${rt.verticalGainV.toFixed(1)} V/div  |  TIME: ${rt.timebaseMs.toFixed(2)} ms/div${
      rt.timebaseLocked ? ' (KHÓA)' : ''
    }`,
    padLeft,
    42,
  );

  // Top-right frequency & period readout
  ctx.save();
  ctx.font = 'bold 24px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  if (!signal.cableConnected && !rt.frozen) {
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 8;
    ctx.fillText('CHƯA NỐI CÁP BNC', w - padRight, 42);
  } else if (signal.hasMountedFork || (rt.frozen && displayFreq > 0)) {
    ctx.fillStyle = rt.frozen ? '#fde047' : '#4ade80';
    ctx.shadowColor = rt.frozen ? '#eab308' : '#22c55e';
    ctx.shadowBlur = 10;
    ctx.fillText(
      `f = ${Math.round(displayFreq)} Hz | T = ${periodMs.toFixed(2)} ms`,
      w - padRight,
      42,
    );
  } else {
    ctx.fillStyle = '#67e8f9';
    ctx.shadowColor = '#06b6d4';
    ctx.shadowBlur = 8;
    ctx.fillText('CHỜ LẮP ÂM THOA', w - padRight, 42);
  }
  ctx.restore();
  ctx.textAlign = 'left';

  const windowTimeSec = (HORIZONTAL_DIVISIONS * rt.timebaseMs) / 1000;
  const isSignalActive =
    (rt.frozen && displayEnv > 0.015 && displayFreq > 0) ||
    (signal.cableConnected &&
      signal.hasMountedFork &&
      signal.isVibrating &&
      displayEnv > 0.015);
  const effectiveAmpV = isSignalActive ? signal.amplitudeV * displayEnv : 0;

  const sweepSpeed = 0.72;
  const sweepU = isSignalActive ? (displaySimT * sweepSpeed) % 1.0 : 0.0;
  const samples = 960;
  const sweepSampleIndex = rt.frozen ? samples : Math.floor(sweepU * samples);

  const evalWaveY = (u: number) => {
    const t = u * windowTimeSec;
    const v = effectiveAmpV * Math.sin(2 * Math.PI * displayFreq * t);
    const divY = v / rt.verticalGainV;
    return centerY - divY * cellH;
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(padLeft, padTop, gridW, gridH);
  ctx.clip();

  if (isSignalActive && effectiveAmpV > 0.015) {
    // Phosphor persistence behind beam
    if (!rt.frozen) {
      ctx.strokeStyle = 'rgba(94, 255, 200, 0.48)';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      for (let i = sweepSampleIndex; i <= samples; i++) {
        const u = i / samples;
        const px = padLeft + u * gridW;
        const py = evalWaveY(u);
        if (i === sweepSampleIndex) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Active bright green trace
    ctx.strokeStyle = '#34ffaa';
    ctx.lineWidth = 4.6;
    ctx.shadowColor = '#22ff88';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let i = 0; i <= sweepSampleIndex; i++) {
      const u = i / samples;
      const px = padLeft + u * gridW;
      const py = evalWaveY(u);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Crisp bright white-cyan core
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 1.6;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    for (let i = 0; i <= sweepSampleIndex; i++) {
      const u = i / samples;
      const px = padLeft + u * gridW;
      const py = evalWaveY(u);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    if (!rt.frozen) {
      const beamX = padLeft + sweepU * gridW;
      const beamY = evalWaveY(sweepU);

      const scanGrad = ctx.createLinearGradient(beamX - 42, 0, beamX + 4, 0);
      scanGrad.addColorStop(0, 'rgba(0, 245, 212, 0.0)');
      scanGrad.addColorStop(0.85, 'rgba(94, 255, 200, 0.16)');
      scanGrad.addColorStop(1, 'rgba(207, 250, 254, 0.45)');
      ctx.fillStyle = scanGrad;
      ctx.fillRect(beamX - 42, padTop, 46, gridH);

      const spotHalo = ctx.createRadialGradient(
        beamX,
        beamY,
        1,
        beamX,
        beamY,
        20,
      );
      spotHalo.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
      spotHalo.addColorStop(0.35, 'rgba(52, 255, 170, 0.9)');
      spotHalo.addColorStop(1, 'rgba(0, 245, 212, 0.0)');
      ctx.fillStyle = spotHalo;
      ctx.beginPath();
      ctx.arc(beamX, beamY, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(beamX, beamY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Yellow period measurement cursors when CRT is clicked to FREEZE
    if (rt.frozen && displayFreq > 0) {
      const periodSec = 1 / displayFreq;
      const divisionsPerCycle = (periodSec * 1000) / rt.timebaseMs;
      if (divisionsPerCycle <= HORIZONTAL_DIVISIONS * 0.9) {
        const firstPeakTime = 0.25 * periodSec;
        const secondPeakTime = firstPeakTime + periodSec;
        if (secondPeakTime <= windowTimeSec) {
          const x1 = padLeft + (firstPeakTime / windowTimeSec) * gridW;
          const x2 = padLeft + (secondPeakTime / windowTimeSec) * gridW;
          const peakY = centerY - (effectiveAmpV / rt.verticalGainV) * cellH;

          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(x1, padTop + 14);
          ctx.lineTo(x1, padTop + gridH - 14);
          ctx.moveTo(x2, padTop + 14);
          ctx.lineTo(x2, padTop + gridH - 14);
          ctx.stroke();
          ctx.setLineDash([]);

          const arrowY = Math.max(padTop + 40, peakY - 26);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(x1, arrowY);
          ctx.lineTo(x2, arrowY);
          ctx.stroke();
          ctx.font = 'bold 21px "IBM Plex Mono", monospace';
          ctx.fillText(
            `T = ${(periodSec * 1000).toFixed(2)} ms (${divisionsPerCycle.toFixed(2)} ô)`,
            Math.min(x1 + 8, padLeft + gridW - 300),
            arrowY - 10,
          );
        }
      }
    }
  } else {
    // Flat 0V horizontal line across center
    ctx.strokeStyle = '#34ffaa';
    ctx.lineWidth = 3.4;
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(padLeft, centerY);
    ctx.lineTo(padLeft + gridW, centerY);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ecfeff';
    ctx.beginPath();
    ctx.arc(padLeft + 10, centerY, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const cyclesVisible = displayFreq * windowTimeSec;
  const cycleLabel =
    Math.abs(cyclesVisible - Math.round(cyclesVisible)) < 0.05
      ? `${Math.round(cyclesVisible)}`
      : cyclesVisible.toFixed(1);
  ctx.font = '600 21px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(
    !signal.cableConnected && !rt.frozen
      ? 'Nối Cáp BNC → CH1 INPUT giữa Micro và Dao động kí'
      : !signal.hasMountedFork && !rt.frozen
        ? 'Kéo 1 âm thoa vào Hộp cộng hưởng rồi gõ Búa cao su'
        : `${signal.forkCode} · Biên độ: ${
            isSignalActive
              ? `${Math.round(displayEnv * 100)}%${rt.frozen ? ' [GIỮ SÓNG]' : ''}`
              : '0% (Gõ búa cao su)'
          }  |  ${cycleLabel} chu kỳ/màn`,
    padLeft,
    h - 22,
  );

  rt.crtTexture.needsUpdate = true;
}

export function buildAcousticOscilloscopeModel(
  isSoftwareGl = false,
): THREE.Group {
  const tex = getSharedAcousticTextures();
  const outerRoot = new THREE.Group();
  outerRoot.name = 'acoustic_oscilloscope_outer_root';

  const scaledRoot = new THREE.Group();
  scaledRoot.name = 'OscilloscopeAssembly';
  scaledRoot.scale.setScalar(ACOUSTIC_WORLD_SCALE);
  outerRoot.add(scaledRoot);

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.88,
    metalness: 0.06,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
    clearcoat: 0.2,
  });
  const bailMat = new THREE.MeshStandardMaterial({
    color: 0x7a8696,
    roughness: 0.42,
    metalness: 0.45,
  });

  // Carrying bail + rubber grip
  const bailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.82, 1.02, 0.25),
    new THREE.Vector3(-1.84, 0.12, 1.28),
    new THREE.Vector3(-1.55, 0.06, 1.48),
    new THREE.Vector3(1.55, 0.06, 1.48),
    new THREE.Vector3(1.84, 0.12, 1.28),
    new THREE.Vector3(1.82, 1.02, 0.25),
  ]);
  const bailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(bailCurve, 48, 0.055, 12, false),
    bailMat,
  );
  bailMesh.castShadow = true;
  scaledRoot.add(bailMesh);

  const bailGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.072, 1.15, 20),
    rubberMat,
  );
  bailGrip.rotation.z = Math.PI * 0.5;
  bailGrip.position.set(0, 0.06, 1.48);
  scaledRoot.add(bailGrip);

  const tiltGroup = new THREE.Group();
  tiltGroup.position.set(0, 0.18, 0);
  tiltGroup.rotation.x = -0.16;
  scaledRoot.add(tiltGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'OscilloscopeBody';
  tiltGroup.add(bodyGroup);

  const scopeShellMat = new THREE.MeshPhysicalMaterial({
    color: 0x8d9aa8,
    roughness: 0.42,
    metalness: 0.26,
    clearcoat: 0.12,
  });
  const darkBezelMat = new THREE.MeshStandardMaterial({
    color: 0x161e2b,
    roughness: 0.4,
    metalness: 0.35,
  });
  const crtHoodMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.3,
  });

  const mainChassis = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 2.34, 2.16),
    scopeShellMat,
  );
  mainChassis.position.set(0, 1.25, -0.05);
  mainChassis.castShadow = true;
  mainChassis.receiveShadow = true;
  bodyGroup.add(mainChassis);

  const frontRim = new THREE.Mesh(
    new THREE.BoxGeometry(3.64, 2.38, 0.09),
    darkBezelMat,
  );
  frontRim.position.set(0, 1.25, 1.075);
  bodyGroup.add(frontRim);

  const frontFaceplate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 2.25),
    new THREE.MeshStandardMaterial({
      map: tex.scopeFrontPanelMap,
      roughness: 0.46,
      metalness: 0.15,
    }),
  );
  frontFaceplate.position.set(0, 1.25, 1.148);
  bodyGroup.add(frontFaceplate);

  [-1.83, 1.83].forEach((hx) => {
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.08, 24),
      bailMat,
    );
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(hx, 0.96, 0.28);
    bodyGroup.add(hub);
  });

  for (let i = 0; i < 8; i++) {
    const vent = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.048, 1.42),
      darkBezelMat,
    );
    vent.position.set(-1.81, 0.9 + i * 0.13, -0.06);
    bodyGroup.add(vent);
  }

  [
    [-1.45, 0.04, -0.92],
    [1.45, 0.04, -0.92],
  ].forEach(([fx, fy, fz]) => {
    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.08, 18),
      rubberMat,
    );
    foot.position.set(fx, fy, fz);
    bodyGroup.add(foot);
  });

  // 4-Bar Perimeter Bezel around CRT Screen
  const screenCx = -0.725;
  const screenCy = 1.355;
  const screenW = 1.66;
  const screenH = 1.32;
  const barT = 0.09;
  const bezelDepth = 0.062;
  const bezelCenterZ = 1.182;

  const topBezelBar = new THREE.Mesh(
    new THREE.BoxGeometry(screenW + barT * 2, barT, bezelDepth),
    crtHoodMat,
  );
  topBezelBar.position.set(
    screenCx,
    screenCy + screenH * 0.5 + barT * 0.5,
    bezelCenterZ,
  );
  bodyGroup.add(topBezelBar);

  const bottomBezelBar = new THREE.Mesh(
    new THREE.BoxGeometry(screenW + barT * 2, barT, bezelDepth),
    crtHoodMat,
  );
  bottomBezelBar.position.set(
    screenCx,
    screenCy - screenH * 0.5 - barT * 0.5,
    bezelCenterZ,
  );
  bodyGroup.add(bottomBezelBar);

  const leftBezelBar = new THREE.Mesh(
    new THREE.BoxGeometry(barT, screenH, bezelDepth),
    crtHoodMat,
  );
  leftBezelBar.position.set(
    screenCx - screenW * 0.5 - barT * 0.5,
    screenCy,
    bezelCenterZ,
  );
  bodyGroup.add(leftBezelBar);

  const rightBezelBar = new THREE.Mesh(
    new THREE.BoxGeometry(barT, screenH, bezelDepth),
    crtHoodMat,
  );
  rightBezelBar.position.set(
    screenCx + screenW * 0.5 + barT * 0.5,
    screenCy,
    bezelCenterZ,
  );
  bodyGroup.add(rightBezelBar);

  tagSubPart(bodyGroup, 'scope-body');
  tagSubPart(bailMesh, 'scope-body');
  tagSubPart(bailGrip, 'scope-body');

  // ==========================================================================
  // MẶT SAU DAO ĐỘNG KÍ (VIỆC 2) — theo ảnh thật GW Instek / Kenwood:
  // mặt đối diện màn hình CRT (z = -1,13): ổ AC IEC, công tắc tròn,
  // cầu chì + bộ chọn điện áp, 3 cổng BNC sau, cọc GND, khe thông gió,
  // nhãn CAUTION. Công tắc tròn dùng chung tag 'scope-power-btn' với nút
  // POWER đỏ mặt trước nên bấm công tắc nào cũng bật/tắt cùng một nguồn.
  // ==========================================================================
  const rearPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 2.25),
    new THREE.MeshStandardMaterial({
      map: getScopeRearPanelTexture(),
      roughness: 0.5,
      metalness: 0.12,
    }),
  );
  rearPanel.rotation.y = Math.PI;
  rearPanel.position.set(0, 1.25, -1.138);
  bodyGroup.add(rearPanel);
  tagSubPart(rearPanel, 'scope-rear-caution');

  // Khe thông gió mặt sau (5 rãnh dọc, bên trái mặt sau)
  const rearVentMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.7,
    metalness: 0.3,
  });
  const rearVentGroup = new THREE.Group();
  rearVentGroup.name = 'RearVentGrille';
  [-1.62, -1.49, -1.36, -1.23, -1.1].forEach((vx) => {
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 1.5, 0.02),
      rearVentMat,
    );
    slot.position.set(vx, 1.25, -1.135);
    rearVentGroup.add(slot);
  });
  bodyGroup.add(rearVentGroup);
  tagSubPart(rearVentGroup, 'scope-rear-vent');

  // Công tắc nguồn tròn mặt sau (xoay I/O) + đèn LED đồng bộ nguồn
  const rearPowerSwitchPivot = new THREE.Group();
  rearPowerSwitchPivot.name = 'RearPowerSwitch';
  rearPowerSwitchPivot.position.set(-0.45, 1.42, -1.14);
  bodyGroup.add(rearPowerSwitchPivot);
  const rearSwitchRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.03, 28),
    darkBezelMat,
  );
  rearSwitchRing.rotation.x = Math.PI * 0.5;
  rearPowerSwitchPivot.add(rearSwitchRing);
  const rearSwitchCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.155, 0.07, 28),
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.35,
      metalness: 0.4,
    }),
  );
  rearSwitchCap.rotation.x = Math.PI * 0.5;
  rearSwitchCap.position.z = -0.035;
  rearPowerSwitchPivot.add(rearSwitchCap);
  const rearSwitchMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.11, 0.012),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
  );
  rearSwitchMarker.position.set(0, 0.07, -0.075);
  rearPowerSwitchPivot.add(rearSwitchMarker);
  // Vòng đệm vô hình để bấm công tắc tròn dễ dàng
  const rearSwitchHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  rearSwitchHit.rotation.x = Math.PI * 0.5;
  rearSwitchHit.position.z = -0.04;
  rearPowerSwitchPivot.add(rearSwitchHit);
  tagSubPart(rearPowerSwitchPivot, 'scope-power-btn');

  // Hộp cầu chì + bộ chọn điện áp (100/120/220/230 V)
  const rearFuseGroup = new THREE.Group();
  rearFuseGroup.name = 'RearFuseSelector';
  bodyGroup.add(rearFuseGroup);
  const fuseCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.05, 20),
    new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.4,
      metalness: 0.6,
    }),
  );
  fuseCap.rotation.x = Math.PI * 0.5;
  fuseCap.position.set(0.18, 1.42, -1.15);
  rearFuseGroup.add(fuseCap);
  const fuseSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.014, 0.012),
    darkBezelMat,
  );
  fuseSlot.position.set(0.18, 1.42, -1.178);
  rearFuseGroup.add(fuseSlot);
  const voltageWindow = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.14, 0.03),
    darkBezelMat,
  );
  voltageWindow.position.set(0.18, 1.12, -1.14);
  rearFuseGroup.add(voltageWindow);
  const voltageSlider = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.1, 0.035),
    new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.4,
      metalness: 0.3,
    }),
  );
  voltageSlider.position.set(0.24, 1.12, -1.145);
  rearFuseGroup.add(voltageSlider);
  tagSubPart(rearFuseGroup, 'scope-rear-fuse');

  // Ổ cắm nguồn AC 3 chân chuẩn IEC C14
  const rearAcGroup = new THREE.Group();
  rearAcGroup.name = 'RearAcInlet';
  bodyGroup.add(rearAcGroup);
  const acSocketBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.4, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );
  acSocketBox.position.set(-0.45, 0.78, -1.145);
  rearAcGroup.add(acSocketBox);
  const acRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.28, 0.02),
    new THREE.MeshStandardMaterial({
      color: 0x020617,
      roughness: 0.9,
    }),
  );
  acRecess.position.set(-0.45, 0.78, -1.175);
  rearAcGroup.add(acRecess);
  const brassPinMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.3,
    metalness: 0.9,
  });
  [
    [-0.45, 0.88],
    [-0.57, 0.7],
    [-0.33, 0.7],
  ].forEach(([pinX, pinY]) => {
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.03, 10),
      brassPinMat,
    );
    pin.rotation.x = Math.PI * 0.5;
    pin.position.set(pinX, pinY, -1.18);
    rearAcGroup.add(pin);
  });
  tagSubPart(rearAcGroup, 'scope-rear-ac-inlet');

  // Neo dây nguồn tại ổ AC mặt sau (đầu dây của máy)
  const rearAcAnchor = new THREE.Object3D();
  rearAcAnchor.name = 'RearAcAnchor';
  rearAcAnchor.position.set(-0.45, 0.78, -1.19);
  bodyGroup.add(rearAcAnchor);

  // 3 cổng BNC mặt sau: TRIGGER OUTPUT, Z-AXIS INPUT, CH1 OUTPUT
  const createRearBncJack = (
    x: number,
    y: number,
    kind: AcousticSubPartKind,
  ) => {
    const jack = new THREE.Group();
    jack.position.set(x, y, -1.14);
    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, 0.036, 6),
      chromeMat,
    );
    nut.rotation.x = Math.PI * 0.5;
    jack.add(nut);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.13, 20),
      chromeMat,
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.z = -0.06;
    jack.add(barrel);
    const dielectric = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.135, 16),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    dielectric.rotation.x = Math.PI * 0.5;
    dielectric.position.z = -0.062;
    jack.add(dielectric);
    bodyGroup.add(jack);
    tagSubPart(jack, kind);
    return jack;
  };
  createRearBncJack(0.62, 1.42, 'scope-rear-bnc-trig');
  createRearBncJack(0.62, 1.02, 'scope-rear-bnc-zaxis');
  createRearBncJack(0.62, 0.62, 'scope-rear-ch1-out');

  // Cọc nối đất GND mặt sau
  const rearGndGroup = new THREE.Group();
  rearGndGroup.name = 'RearGndPost';
  bodyGroup.add(rearGndGroup);
  const gndBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.09, 16),
    rubberMat,
  );
  gndBody.rotation.x = Math.PI * 0.5;
  gndBody.position.set(1.15, 0.85, -1.15);
  rearGndGroup.add(gndBody);
  const gndTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.05, 12),
    chromeMat,
  );
  gndTip.rotation.x = Math.PI * 0.5;
  gndTip.position.set(1.15, 0.85, -1.2);
  rearGndGroup.add(gndTip);
  tagSubPart(rearGndGroup, 'scope-rear-gnd');

  // ==========================================================================
  // DÂY NGUỒN (VIỆC 2 + VIỆC 6, đợt sửa 3; phích kéo được ở đợt sửa 3.8)
  // — con của outerRoot, đơn vị mét. Dây trắng (theo ảnh ổ cắm trắng của
  // người dùng), đi từ ổ AC mặt sau xuống phích cắm 3 chân tự do. Dây chỉ
  // hiển thị khi máy đặt trên bàn; phích KHÔNG tự ghim — người dùng tự kéo
  // phích tới ổ điện âm sàn ĐỘC LẬP dưới gầm bàn (LabViewport3D tạo một
  // lần) để ghim, kéo ra là rút điện (xem updateScopePowerCable).
  // ==========================================================================
  const powerCableMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f7,
    roughness: 0.55,
    metalness: 0.05,
  });
  const powerCableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.111, -0.135),
        new THREE.Vector3(0, 0.104, -0.21),
        new THREE.Vector3(0.02, 0.008, -0.47),
        new THREE.Vector3(0.05, -0.1, -0.53),
        new THREE.Vector3(0.2, -0.115, -0.4),
        new THREE.Vector3(0.3, -0.45, -0.28),
        new THREE.Vector3(0.345, -0.75, -0.22),
        new THREE.Vector3(0.355, -0.8135, -0.205),
      ]),
      SCOPE_POWER_CABLE_TUBULAR_SEGMENTS,
      SCOPE_POWER_CABLE_RADIUS_M,
      SCOPE_POWER_CABLE_RADIAL_SEGMENTS,
      false,
    ),
    powerCableMat,
  );
  powerCableMesh.castShadow = false;
  powerCableMesh.frustumCulled = false;
  // Ẩn sẵn: step sẽ hiện dây khi máy đặt trên bàn.
  powerCableMesh.visible = false;
  outerRoot.add(powerCableMesh);
  tagSubPart(powerCableMesh, 'scope-body');

  // ==========================================================================
  // PHÍCH CẮM NGUỒN 3 CHÂN (ĐỢT SỬA 3.8) — đầu dây tự do, người dùng tự kéo
  // tới ổ điện âm sàn để ghim. Con của outerRoot (đơn vị mét) như dây
  // nguồn; vị trí đặt theo tọa độ thế giới mỗi khung hình (xem
  // updateScopePowerCable) nên máy dời đi thì phích vẫn ở chỗ cũ.
  // Ban đầu phích nằm trên sàn cạnh ổ âm sàn (không ghim sẵn).
  // ==========================================================================
  const powerPlugGroup = new THREE.Group();
  powerPlugGroup.name = 'ScopePowerPlug';
  // Hình học phích: trục dài Z là trục chấu–dây (chấu ở mặt −Z, dây ra
  // ở mặt +Z); gốc nhóm ở mặt đáy chấu để khi ghim thì thân phích ngồi
  // đúng trên mặt ổ, chấu cắm xuống lỗ.
  const powerPlugBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.03, 0.055),
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.55,
      metalness: 0.05,
    }),
  );
  powerPlugBody.position.set(0, 0.015, 0.0275);
  powerPlugBody.castShadow = false;
  powerPlugGroup.add(powerPlugBody);
  // 3 chấu đồng thau hướng −Z (tam giác trong mặt XY).
  const powerPlugProngMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.3,
    metalness: 0.9,
  });
  [
    [-0.008, 0.009],
    [0.008, 0.009],
    [0, 0.021],
  ].forEach(([dx, dy]) => {
    const prong = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.012, 10),
      powerPlugProngMat,
    );
    prong.rotation.x = Math.PI / 2;
    prong.position.set(dx, dy, -0.006);
    powerPlugGroup.add(prong);
  });
  // Vòng đệm vô hình để bấm/kéo phích dễ dàng (trục dọc theo thân phích).
  const powerPlugHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.08, 12),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  powerPlugHit.rotation.x = Math.PI / 2;
  powerPlugHit.position.set(0, 0.015, 0.0275);
  powerPlugGroup.add(powerPlugHit);
  powerPlugGroup.visible = false;
  outerRoot.add(powerPlugGroup);
  tagSubPart(powerPlugGroup, 'scope-power-plug');

  // CRT Screen (clickable to Freeze / Measure T)
  const screenGroup = new THREE.Group();
  screenGroup.name = 'Screen';
  screenGroup.position.set(screenCx, screenCy, 1.174);
  tiltGroup.add(screenGroup);

  const crtCanvas = document.createElement('canvas');
  crtCanvas.width = 1024;
  crtCanvas.height = 800;
  const crtCtx = crtCanvas.getContext('2d')!;
  const crtTexture = new THREE.CanvasTexture(crtCanvas);
  crtTexture.colorSpace = THREE.SRGBColorSpace;
  crtTexture.anisotropy = 4;

  const screenPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: crtTexture }),
  );
  screenPlane.name = 'WaveTrace';
  screenGroup.add(screenPlane);

  const glassCover = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: isSoftwareGl ? 0.05 : 0.1,
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  glassCover.position.z = 0.024;
  glassCover.renderOrder = 2;
  screenGroup.add(glassCover);
  tagSubPart(screenGroup, 'scope-screen');

  // Interactive 3D Knobs, Switches, LEDs & BNC Jacks
  const controlKnobs = new THREE.Group();
  controlKnobs.name = 'ControlKnobs';
  tiltGroup.add(controlKnobs);

  const knobSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.45,
  });
  const knobLightGreyMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.4,
  });
  const redVarCapMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.3,
    metalness: 0.18,
  });
  const blueTimeCapMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.3,
    metalness: 0.35,
  });
  const whitePointerMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  const createMainDialKnob = (
    x: number,
    y: number,
    radius: number,
    capMat: THREE.Material,
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 1.185);

    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.08, 0.08, 24),
      knobSkirtMat,
    );
    skirt.rotation.x = Math.PI * 0.5;
    skirt.castShadow = false;
    pivot.add(skirt);

    const centerCap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.56, radius * 0.6, 0.11, 20),
      capMat,
    );
    centerCap.rotation.x = Math.PI * 0.5;
    centerCap.position.z = 0.035;
    pivot.add(centerCap);

    const pointer = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, radius * 0.72, 0.024),
      whitePointerMat,
    );
    pointer.position.set(0, radius * 0.42, 0.095);
    pivot.add(pointer);

    // Subtle larger invisible hit cylinder for effortless mouse knob turning
    const hitCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.35, radius * 1.35, 0.18, 16),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    hitCyl.rotation.x = Math.PI * 0.5;
    hitCyl.position.z = 0.05;
    pivot.add(hitCyl);

    controlKnobs.add(pivot);
    return pivot;
  };

  const createTrimKnob = (x: number, y: number, radius = 0.062) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 1.182);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.06, 0.07, 18),
      knobLightGreyMat,
    );
    body.rotation.x = Math.PI * 0.5;
    pivot.add(body);

    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, radius * 0.65, 0.02),
      darkBezelMat,
    );
    tick.position.set(0, radius * 0.35, 0.042);
    pivot.add(tick);
    controlKnobs.add(pivot);
    return pivot;
  };

  const gainKnobPivot = createMainDialKnob(0.625, 1.475, 0.125, redVarCapMat);
  tagSubPart(gainKnobPivot, 'scope-gain-knob');

  const ch2Knob = createMainDialKnob(0.625, 0.938, 0.105, redVarCapMat);
  tagSubPart(ch2Knob, 'scope-body');

  const timebaseKnobPivot = createMainDialKnob(
    1.345,
    1.563,
    0.132,
    blueTimeCapMat,
  );
  tagSubPart(timebaseKnobPivot, 'scope-timebase-knob');

  [
    createTrimKnob(0.455, 1.863, 0.062),
    createTrimKnob(0.795, 1.863, 0.062),
    createTrimKnob(1.345, 1.91, 0.062),
    createTrimKnob(1.345, 0.97, 0.066),
    createTrimKnob(-1.462, 0.45, 0.058),
    createTrimKnob(-1.1, 0.45, 0.058),
    createTrimKnob(-0.73, 0.45, 0.058),
  ].forEach((k) => tagSubPart(k, 'scope-body'));

  const powerBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.095, 0.085),
    redVarCapMat,
  );
  powerBtn.position.set(-0.07, 0.45, 1.182);
  tiltGroup.add(powerBtn);
  tagSubPart(powerBtn, 'scope-power-btn');

  const powerLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x10b981,
    emissiveIntensity: 2.2,
  });
  const powerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 12, 12),
    powerLedMat,
  );
  powerLed.position.set(-0.275, 0.45, 1.168);
  tiltGroup.add(powerLed);

  // Đèn LED mặt sau dùng CHUNG vật liệu powerLedMat nên sáng/tắt đồng bộ
  // với đèn mặt trước theo cùng một trạng thái nguồn.
  const rearPowerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 12, 12),
    powerLedMat,
  );
  rearPowerLed.position.set(-0.12, 1.42, -1.15);
  bodyGroup.add(rearPowerLed);

  [1.12, 1.32, 1.53].forEach((lx, idx) => {
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 10, 10),
      idx === 0 || idx === 2 ? powerLedMat : darkBezelMat,
    );
    led.position.set(lx, 0.87, 1.168);
    tiltGroup.add(led);
  });

  // BNC Input Ports
  const inputPort = new THREE.Group();
  inputPort.name = 'InputPort';
  tiltGroup.add(inputPort);

  const createBncJack = (x: number, y: number) => {
    const bncGroup = new THREE.Group();
    bncGroup.position.set(x, y, 1.165);

    const hexNut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.082, 0.036, 6),
      chromeMat,
    );
    hexNut.rotation.x = Math.PI * 0.5;
    bncGroup.add(hexNut);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.13, 20),
      chromeMat,
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.z = 0.06;
    bncGroup.add(barrel);

    const dielectric = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.135, 16),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    dielectric.rotation.x = Math.PI * 0.5;
    dielectric.position.z = 0.062;
    bncGroup.add(dielectric);

    inputPort.add(bncGroup);
    return bncGroup;
  };

  const ch1BncGroup = createBncJack(0.52, 0.39);
  createBncJack(0.985, 0.39);
  createBncJack(1.45, 0.39);

  // Removable plug visual on CH1 INPUT (shown only when BNC cable is plugged in!)
  const ch1PlugGroup = new THREE.Group();
  ch1PlugGroup.visible = false;
  const plugBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.064, 0.14, 20),
    chromeMat,
  );
  plugBody.rotation.x = Math.PI * 0.5;
  plugBody.position.z = 0.14;
  ch1PlugGroup.add(plugBody);

  const strainBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.056, 0.14, 16),
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.45,
      metalness: 0.2,
    }),
  );
  strainBoot.rotation.x = Math.PI * 0.5;
  strainBoot.position.z = 0.25;
  ch1PlugGroup.add(strainBoot);
  ch1BncGroup.add(ch1PlugGroup);
  tagSubPart(ch1BncGroup, 'scope-ch1-bnc');

  const gndPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.08, 16),
    rubberMat,
  );
  gndPost.rotation.x = Math.PI * 0.5;
  gndPost.position.set(1.22, 0.32, 1.18);
  inputPort.add(gndPost);

  const ch1CableAnchor = new THREE.Object3D();
  ch1CableAnchor.position.set(0, 0, 0.31);
  ch1BncGroup.add(ch1CableAnchor);

  const ch1CableLead = new THREE.Object3D();
  ch1CableLead.position.set(0, 0, 0.56);
  ch1BncGroup.add(ch1CableLead);

  const runtime: AcousticOscilloscopeRuntime = {
    kind: 'oscilloscope',
    scaledRoot,
    tiltGroup,
    crtCanvas,
    crtCtx,
    crtTexture,
    gainKnobPivot,
    timebaseKnobPivot,
    powerLedMat,
    ch1CableAnchor,
    ch1CableLead,
    ch1PlugGroup,
    powerOn: true,
    rearPowerSwitchPivot,
    rearAcAnchor,
    powerCableMesh,
    powerCableHash: 'init',
    powerCordConnected: false,
    powerPlugGroup,
    powerPlugWorldPos: new THREE.Vector3(),
    powerPlugPlugged: false,
    powerPlugPlaced: false,
    draggingPowerPlug: false,
    powerPlugNearSocket: false,
    powerCordTaut: false,
    timebaseMs: LOCKED_TIMEBASE_MS,
    timebaseLocked: true,
    verticalGainV: 1.0,
    frozen: false,
    frozenSimTimeSec: 0,
    frozenEnvelope: 0,
    frozenFreqHz: 256,
    simTimeSec: 0,
    lastCrtDrawMs: 0,
  };

  drawOscilloscopeCRT(runtime, {
    hasMountedFork: false,
    forkCode: 'C4',
    freqHz: 256,
    amplitudeV: 2.0,
    envelope: 0,
    cableConnected: false,
    isVibrating: false,
  });

  outerRoot.userData.acousticRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 10. BUILDER 7 — CÁP BNC → CH1 INPUT (`acoustic-bnc-cable`)
// ============================================================================

function buildCoiledRestCableGeo(): THREE.TubeGeometry {
  // Neat resting coaxial loop on workbench (in meters)
  const pts: THREE.Vector3[] = [];
  const R = 0.068;
  pts.push(new THREE.Vector3(-0.095, 0.006, 0.045));
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI * 0.75 + (i / 24) * Math.PI * 1.85;
    pts.push(
      new THREE.Vector3(
        Math.cos(a) * R,
        0.005 + (i > 12 ? 0.004 : 0),
        Math.sin(a) * R * 0.75,
      ),
    );
  }
  pts.push(new THREE.Vector3(0.095, 0.006, 0.045));
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts),
    56,
    0.0034,
    10,
    false,
  );
}

export function buildAcousticBncCableModel(): THREE.Group {
  const outerRoot = new THREE.Group();
  outerRoot.name = 'acoustic_bnc_cable_outer_root';

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.92,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.45,
    metalness: 0.18,
  });
  const blueBootMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.4,
    metalness: 0.22,
  });
  const emeraldBootMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.4,
    metalness: 0.22,
  });

  const cableMesh = new THREE.Mesh(buildCoiledRestCableGeo(), cableMat);
  cableMesh.castShadow = false;
  outerRoot.add(cableMesh);
  tagSubPart(cableMesh, 'bnc-cable-body');

  // Mic XLR Connector Plug (draggable end 1)
  const micPlugGroup = new THREE.Group();
  micPlugGroup.name = 'BncCableMicPlug';
  const micPlugMetal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0056, 0.0056, 0.018, 16),
    chromeMat,
  );
  micPlugMetal.rotation.z = Math.PI * 0.5;
  micPlugGroup.add(micPlugMetal);
  const micPlugBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0044, 0.0058, 0.015, 14),
    emeraldBootMat,
  );
  micPlugBoot.rotation.z = Math.PI * 0.5;
  micPlugBoot.position.x = 0.014;
  micPlugGroup.add(micPlugBoot);
  const micHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 12),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  micPlugGroup.add(micHit);
  micPlugGroup.position.set(-0.095, 0.007, 0.045);
  outerRoot.add(micPlugGroup);
  tagSubPart(micPlugGroup, 'bnc-plug-mic');

  // Scope CH1 BNC Connector Plug (draggable end 2)
  const scopePlugGroup = new THREE.Group();
  scopePlugGroup.name = 'BncCableScopePlug';
  const bncMetal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0066, 0.0066, 0.016, 18),
    chromeMat,
  );
  bncMetal.rotation.z = Math.PI * 0.5;
  scopePlugGroup.add(bncMetal);
  const bncBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0046, 0.006, 0.016, 14),
    blueBootMat,
  );
  bncBoot.rotation.z = Math.PI * 0.5;
  bncBoot.position.x = -0.014;
  scopePlugGroup.add(bncBoot);
  const bncHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 12),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  scopePlugGroup.add(bncHit);
  scopePlugGroup.position.set(0.095, 0.007, 0.045);
  outerRoot.add(scopePlugGroup);
  tagSubPart(scopePlugGroup, 'bnc-plug-scope');

  const runtime: AcousticBncCableRuntime = {
    kind: 'bnc-cable',
    outerRoot,
    cableMesh,
    micPlugGroup,
    scopePlugGroup,
    connectedMicInstanceId: null,
    connectedScopeInstanceId: null,
    micManuallyUnplugged: false,
    scopeManuallyUnplugged: false,
    draggingEnd: null,
    dragPlugWorldPos: new THREE.Vector3(),
    lastCurveHash: 'rest',
  };
  outerRoot.userData.acousticRuntime = runtime;
  return outerRoot;
}

// ============================================================================
// 11. RUNTIME GETTERS & STATE SYNC
// ============================================================================

export type AnyAcousticRuntime =
  | AcousticForkRackRuntime
  | AcousticResonanceBoxRuntime
  | AcousticRubberMalletRuntime
  | AcousticMicrophoneRuntime
  | AcousticMicStandRuntime
  | AcousticOscilloscopeRuntime
  | AcousticBncCableRuntime;

export function getAcousticRuntime(
  root: THREE.Object3D | null | undefined,
): AnyAcousticRuntime | null {
  if (!root) return null;
  const direct = root.userData?.acousticRuntime as
    | AnyAcousticRuntime
    | undefined;
  if (direct) return direct;
  let found: AnyAcousticRuntime | null = null;
  root.traverse((obj) => {
    if (!found && obj.userData?.acousticRuntime) {
      found = obj.userData.acousticRuntime as AnyAcousticRuntime;
    }
  });
  return found;
}

export function applyAcousticEquipmentState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const rt = getAcousticRuntime(instanceRoot);
  if (!rt) return;
  const st = instance.instanceState;

  if (rt.kind === 'fork-rack') {
    if (typeof st.acousticDecayEnabled === 'boolean') {
      rt.decayEnabled = st.acousticDecayEnabled;
    }
    if (typeof st.acousticMuted === 'boolean') {
      rt.muted = st.acousticMuted;
    }
    // Lực gõ búa (việc 4): panel nhập lực ghi vào instanceState;
    // trường acousticStrikeForceN do types.ts bổ sung sau — đọc qua cast
    // để file này không phụ thuộc thứ tự sửa của agent khác.
    const forceState = (
      st as unknown as { acousticStrikeForceN?: unknown }
    ).acousticStrikeForceN;
    if (typeof forceState === 'number') {
      setAcousticStrikeForceOnRack(rt, forceState);
    }
  } else if (rt.kind === 'resonance-box') {
    if (typeof st.acousticShowSoundWaves === 'boolean') {
      rt.soundWaveVisible = st.acousticShowSoundWaves;
    }
  } else if (rt.kind === 'microphone') {
    const onStand = st.attachmentSlot === 'mic-stand-yoke';
    rt.isMountedOnStand = onStand;
    if (onStand) {
      rt.headGroup.position.set(0, 0, 0);
      rt.headGroup.rotation.set(0, 0, -0.22);
    } else {
      rt.headGroup.position.set(0, 0.14, 0);
      rt.headGroup.rotation.set(0, 0, 0);
    }
  } else if (rt.kind === 'oscilloscope') {
    if (typeof st.acousticScopePowerOn === 'boolean') {
      rt.powerOn = st.acousticScopePowerOn;
    }
    // Đợt sửa 3.8: trạng thái ghim phích nguồn (khôi phục khi tạo lại máy).
    // Vị trí phích (miệng ổ / nằm cạnh ổ) do step đặt ở khung hình đầu tiên.
    if (typeof st.acousticPowerPlugPlugged === 'boolean') {
      rt.powerPlugPlugged = st.acousticPowerPlugPlugged;
    }
    // Nắp ổ điện âm sàn (đợt sửa 3): ổ độc lập, trạng thái nắp do
    // LabViewport3D giữ trong ref — không còn đồng bộ từ instanceState
    // của từng máy nữa (trường acousticFloorOutletLidOpen cũ bị bỏ qua).
    if (typeof st.acousticTimebaseLocked === 'boolean') {
      rt.timebaseLocked = st.acousticTimebaseLocked;
      if (rt.timebaseLocked) {
        rt.timebaseMs = LOCKED_TIMEBASE_MS;
      }
    }
    if (typeof st.acousticTimebaseMs === 'number' && !rt.timebaseLocked) {
      rt.timebaseMs = st.acousticTimebaseMs;
    }
    if (typeof st.acousticVerticalGainV === 'number') {
      rt.verticalGainV = st.acousticVerticalGainV;
    }
    if (typeof st.acousticScopeFrozen === 'boolean') {
      if (st.acousticScopeFrozen && !rt.frozen) {
        rt.frozen = true;
        rt.frozenSimTimeSec = rt.simTimeSec;
      } else if (!st.acousticScopeFrozen) {
        rt.frozen = false;
      }
    }
  } else if (rt.kind === 'bnc-cable') {
    if (typeof st.acousticCableUnplugged === 'boolean') {
      rt.scopeManuallyUnplugged = st.acousticCableUnplugged;
      rt.micManuallyUnplugged = st.acousticCableUnplugged;
    }
  }
}

// ============================================================================
// 12. DIRECT ACTIONS TRIGGERED BY MOUSE DRAG & DROP
// ============================================================================

// Đăng ký runtime theo instanceId để panel điều khiển / API ngoài có thể
// đặt lực gõ, mở nắp ổ âm sàn mà không cần giữ tham chiếu Object3D.
// Được điền mỗi khung hình trong stepAcousticLabWorld (việc 4 + 6).
const acousticRackRuntimeByInstanceId = new Map<
  string,
  AcousticForkRackRuntime
>();
const acousticScopeRuntimeByInstanceId = new Map<
  string,
  AcousticOscilloscopeRuntime
>();

/**
 * Đặt lực gõ cho một giá âm thoa. Trả về thông báo lỗi tiếng Việt khi lực
 * ngoài khoảng 1–50 N (khi đó giữ nguyên lực cũ, không cho gõ), null khi ok.
 */
export function setAcousticStrikeForceOnRack(
  rackRt: AcousticForkRackRuntime,
  forceN: number,
): string | null {
  const err = validateAcousticStrikeForce(forceN);
  if (err) return err;
  rackRt.strikeForceN = forceN;
  return null;
}

export function setAcousticStrikeForceByInstanceId(
  instanceId: string,
  forceN: number,
): string | null {
  const rt = acousticRackRuntimeByInstanceId.get(instanceId);
  if (!rt) return 'Chưa tìm thấy Giá 4 âm thoa đang mở trong phòng lab.';
  return setAcousticStrikeForceOnRack(rt, forceN);
}

export function getAcousticStrikeForceByInstanceId(
  instanceId: string,
): number | null {
  return acousticRackRuntimeByInstanceId.get(instanceId)?.strikeForceN ?? null;
}

export function getAcousticLastStrikeByInstanceId(
  instanceId: string,
): AcousticLastStrike | null {
  return acousticRackRuntimeByInstanceId.get(instanceId)?.lastStrike ?? null;
}

/** Ổ điện âm sàn độc lập (đợt sửa 3) không còn trạng thái nắp theo từng
 * dao động kí: LabViewport3D giữ trạng thái nắp trong ref riêng và truyền
 * vào stepAcousticLabWorld mỗi khung hình; bấm vào nắp ổ thì viewport tự
 * đảo ref đó. Các hàm toggle theo instanceId cũ đã bỏ. */

export function strikeAcousticFork(
  rackRt: AcousticForkRackRuntime,
  nowSec: number,
  intensity = 1.0,
): boolean {
  if (!rackRt.mountedForkId) return false;
  // Lực gõ đang chọn quyết định biên độ + độ to + thời gian ngân (việc 4).
  // Tham số intensity cũ chỉ còn là dự phòng khi lực chưa được đặt hợp lệ.
  const forceError = validateAcousticStrikeForce(rackRt.strikeForceN);
  const forceN = forceError
    ? ACOUSTIC_STRIKE_FORCE_DEFAULT_N
    : rackRt.strikeForceN;
  const spec = ACOUSTIC_FORK_SPECS[rackRt.mountedForkId];
  const physics = computeAcousticStrikePhysics(forceN, spec.frequencyHz);
  // Tương thích hành vi cũ: intensity < 1 (nếu có nơi gọi khác) giảm nhẹ.
  const envelope0 = Math.min(
    1.0,
    physics.amplitude01 * Math.max(0.2, Math.min(1, intensity)),
  );
  rackRt.vibrationActive = true;
  rackRt.vibrationStartSec = nowSec;
  rackRt.vibrationEnvelope = envelope0;
  rackRt.strikeAmplitude0 = envelope0;
  rackRt.strikeDecayTauSec = physics.decayTauSec;
  rackRt.lastStrike = {
    forkId: rackRt.mountedForkId,
    forkCode: spec.code,
    frequencyHz: spec.frequencyHz,
    forceN: physics.forceN,
    amplitudePct: Math.round(envelope0 * 100),
    loudnessDb: physics.loudnessDb,
    decayTauSec: physics.decayTauSec,
    ringTimeSec: physics.ringTimeSec,
    struckAtSec: nowSec,
  };
  acousticLabAudio.startTone(
    spec.frequencyHz,
    rackRt.muted,
    0.28,
    envelope0,
  );
  return true;
}

/**
 * Gõ âm thoa với một lực cụ thể (N). Lực ngoài khoảng 1–50 N thì KHÔNG gõ
 * và trả về false — panel nhập lực phải kiểm tra bằng
 * validateAcousticStrikeForce() trước để báo lỗi nhẹ cho người dùng.
 */
export function strikeAcousticForkWithForce(
  rackRt: AcousticForkRackRuntime,
  nowSec: number,
  forceN: number,
): boolean {
  if (validateAcousticStrikeForce(forceN)) return false;
  rackRt.strikeForceN = forceN;
  return strikeAcousticFork(rackRt, nowSec, 1.0);
}

export function triggerMalletAutoStrike(
  malletRt: AcousticRubberMalletRuntime,
  targetBoxInstanceId: string,
  nowSec: number,
): void {
  malletRt.isAutoStriking = true;
  malletRt.strikeStartSec = nowSec;
  malletRt.strikeImpactFired = false;
  malletRt.targetBoxInstanceId = targetBoxInstanceId;
}

export function mountForkOnResonanceBox(
  rackRt: AcousticForkRackRuntime,
  forkId: AcousticForkId | null,
  boxInstanceId: string | null,
): void {
  const prevFork = rackRt.mountedForkId;
  rackRt.mountedForkId = forkId;
  rackRt.mountedBoxInstanceId = forkId ? boxInstanceId : null;
  if (prevFork !== forkId) {
    // Switching or removing fork resets vibration to 0 V flat baseline (just like original!)
    rackRt.vibrationActive = false;
    rackRt.vibrationEnvelope = 0;
    acousticLabAudio.stopTone();
  }
}

// ============================================================================
// 13. UNIFIED 60FPS WORLD COUPLING LOOP (All 7 Independent Devices!)
// ============================================================================

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpV4 = new THREE.Vector3();
const _tmpQ1 = new THREE.Quaternion();
const _tmpQ2 = new THREE.Quaternion();
const _tmpMat1 = new THREE.Matrix4();

// ============================================================================
// 13a. DÂY NGUỒN DAO ĐỘNG KÍ → Ổ ÂM SÀN (VIỆC 2 + 6) — ĐI LẠI ĐỘNG THEO VỊ TRÍ MÁY
// ============================================================================

const _pcV1 = new THREE.Vector3();
const _pcV2 = new THREE.Vector3();
const _pcV3 = new THREE.Vector3();
const _pcV4 = new THREE.Vector3();
const _pcV5 = new THREE.Vector3();
const _pcV6 = new THREE.Vector3();
const _pcQ1 = new THREE.Quaternion();
const _pcQ2 = new THREE.Quaternion();
const _pcQ3 = new THREE.Quaternion();
const _pcE1 = new THREE.Euler();
const _pcMat1 = new THREE.Matrix4();
const _pcMat2 = new THREE.Matrix4();
const _PC_UP = new THREE.Vector3(0, 1, 0);

/**
 * Dây nguồn dao động kí dài bao nhiêu thì vẫn cắm được tới ổ âm sàn?
 * Đường đi thực tế: ổ AC sau máy → mép bàn → võng xuống gầm bàn → miệng
 * ổ. Với bàn 2,0 × 1,0 m và ổ đặt lệch phải 0,30 m / lùi sau 0,28 m so
 * với tâm bàn, dây cần khoảng 0,9 m chiều ngang tối đa (đã tính cả đoạn
 * võng). Vượt quá thì coi như đã rút phích: dây ẩn đi, phích ẩn theo.
 *
 * ĐỢT SỬA 3.8: luật tự cắm theo khoảng cách này KHÔNG còn dùng để cắm
 * dây nữa — phích là vật kéo được, chỉ ghim khi người dùng tự kéo tới ổ
 * (xem pointer handler ở LabViewport3D). Hàm giữ lại để tham chiếu.
 */
export const SCOPE_POWER_CORD_MAX_REACH_M = 0.9;

/** Dây nguồn có cắm được tới ổ âm sàn không (máy trên bàn + đủ gần ổ). */
export function isScopePowerCordConnected(
  scopeWorldX: number,
  scopeWorldY: number,
  scopeWorldZ: number,
  outletWorldX: number,
  outletWorldZ: number,
  benchSurfaceY: number,
): boolean {
  if (Math.abs(scopeWorldY - benchSurfaceY) > 0.05) return false;
  const dx = scopeWorldX - outletWorldX;
  const dz = scopeWorldZ - outletWorldZ;
  return Math.hypot(dx, dz) <= SCOPE_POWER_CORD_MAX_REACH_M;
}

const _tubePoint = new THREE.Vector3();
const _tubeNormal = new THREE.Vector3();
const _tubeSinTable: number[] = [];
const _tubeCosTable: number[] = [];
for (let j = 0; j <= SCOPE_POWER_CABLE_RADIAL_SEGMENTS; j++) {
  const v = (j / SCOPE_POWER_CABLE_RADIAL_SEGMENTS) * Math.PI * 2;
  _tubeSinTable.push(Math.sin(v));
  _tubeCosTable.push(-Math.cos(v));
}

/**
 * Cập nhật trực tiếp buffer `position` và `normal` của TubeGeometry tại chỗ
 * (không new/dispose geometry mỗi khung hình → 60 FPS mượt, không giật GC).
 */
export function updateScopeCableTubeGeometryInPlace(
  mesh: THREE.Mesh,
  curve: THREE.CatmullRomCurve3,
  tubularSegments = SCOPE_POWER_CABLE_TUBULAR_SEGMENTS,
  radius = SCOPE_POWER_CABLE_RADIUS_M,
  radialSegments = SCOPE_POWER_CABLE_RADIAL_SEGMENTS,
): void {
  const expectedVerts = (tubularSegments + 1) * (radialSegments + 1);
  let geo = mesh.geometry as THREE.BufferGeometry;
  let posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  let normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;

  if (
    !posAttr ||
    !normAttr ||
    posAttr.count !== expectedVerts ||
    normAttr.count !== expectedVerts
  ) {
    const nextGeo = new THREE.TubeGeometry(
      curve,
      tubularSegments,
      radius,
      radialSegments,
      false,
    );
    geo.dispose();
    mesh.geometry = nextGeo;
    return;
  }

  const posArray = posAttr.array as Float32Array;
  const normArray = normAttr.array as Float32Array;
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const useCachedTrig = radialSegments === SCOPE_POWER_CABLE_RADIAL_SEGMENTS;

  let offset = 0;
  for (let i = 0; i <= tubularSegments; i++) {
    curve.getPointAt(i / tubularSegments, _tubePoint);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      let sin: number;
      let cos: number;
      if (useCachedTrig) {
        sin = _tubeSinTable[j];
        cos = _tubeCosTable[j];
      } else {
        const v = (j / radialSegments) * Math.PI * 2;
        sin = Math.sin(v);
        cos = -Math.cos(v);
      }
      _tubeNormal.x = cos * N.x + sin * B.x;
      _tubeNormal.y = cos * N.y + sin * B.y;
      _tubeNormal.z = cos * N.z + sin * B.z;
      _tubeNormal.normalize();

      normArray[offset] = _tubeNormal.x;
      normArray[offset + 1] = _tubeNormal.y;
      normArray[offset + 2] = _tubeNormal.z;

      posArray[offset] = _tubePoint.x + radius * _tubeNormal.x;
      posArray[offset + 1] = _tubePoint.y + radius * _tubeNormal.y;
      posArray[offset + 2] = _tubePoint.z + radius * _tubeNormal.z;
      offset += 3;
    }
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

/**
 * Cập nhật đồng bộ 100% vị trí/góc xoay Phích cắm và hình học Dây nguồn
 * trong cùng 1 frame (gọi trực tiếp từ pointermove lẫn stepAcousticLabWorld).
 */
export function syncScopePowerCableNow(
  scopeObj: THREE.Object3D,
  inst: SceneInstance,
  rt: AcousticOscilloscopeRuntime,
  benchSurfaceY: number,
  outlet: FloorOutletBuild | null,
  outletLidOpen: boolean,
): void {
  updateScopePowerCable(scopeObj, inst, rt, benchSurfaceY, outlet, outletLidOpen);
}

/**
 * Dây nguồn + phích cắm của dao động kí (đợt sửa 3.8 + tối ưu đồng bộ 60 FPS):
 * - Điểm đầu gắn cứng tuyệt đối vào `rearAcAnchor` (ổ AC mặt sau máy).
 * - Điểm cuối gắn cứng tuyệt đối vào đuôi cao su (mặt +Z) của `powerPlugGroup`.
 * - Khi phích tự do trên bàn: giới hạn cứng bán kính SCOPE_POWER_MAX_CABLE_LENGTH_M
 *   và vẽ bằng 5-điểm CatmullRomCurve3 võng tự nhiên (không xuyên mặt bàn, thẳng
 *   dần về 0 khi kéo căng).
 * - Cập nhật trực tiếp vertex buffer của TubeGeometry tại chỗ, không tạo/hủy
 *   geometry mỗi khung hình.
 */
function updateScopePowerCable(
  scopeObj: THREE.Object3D,
  inst: SceneInstance,
  rt: AcousticOscilloscopeRuntime,
  benchSurfaceY: number,
  outlet: FloorOutletBuild | null,
  outletLidOpen: boolean,
): void {
  scopeObj.updateMatrixWorld(true);
  scopeObj.getWorldPosition(_pcV1);
  const scopeX = _pcV1.x;
  const scopeY = _pcV1.y;
  const scopeZ = _pcV1.z;
  const onBench = Math.abs(scopeY - benchSurfaceY) <= 0.05;
  const yaw = inst.transform.rotationRad[1] ?? 0;
  const rearX = -Math.sin(yaw);
  const rearZ = -Math.cos(yaw);

  // Đặt phích vào vị trí nghỉ TRÊN MẶT BÀN phía sau máy ở khung hình đầu tiên.
  if (!rt.powerPlugPlaced) {
    rt.powerPlugWorldPos.copy(
      scopePowerPlugRestOnBenchWorld(scopeX, scopeZ, yaw, benchSurfaceY),
    );
    rt.powerPlugPlaced = true;
  }

  // Neo đầu dây tại ổ AC mặt sau máy (sau updateMatrixWorld nên chính xác 100%).
  rt.rearAcAnchor.getWorldPosition(_pcV1);

  // Khi đang ghim, phích ở đúng miệng ổ 3 chân; khi chưa ghim trên bàn,
  // giới hạn vật lí trong bán kính SCOPE_POWER_MAX_CABLE_LENGTH_M từ ổ AC.
  if (rt.powerPlugPlugged && outlet) {
    outlet.group.updateMatrixWorld(true);
    rt.powerPlugWorldPos.copy(scopePowerSocketWorld(outlet.group));
  } else if (onBench) {
    const plugOnBenchSurface = isScopePowerPlugOnBench(
      rt.powerPlugWorldPos.y,
      benchSurfaceY,
    );
    const minPlugY = plugOnBenchSurface
      ? benchSurfaceY + SCOPE_POWER_PLUG_BENCH_Y_OFFSET_M
      : SCOPE_POWER_PLUG_FLOOR_Y_M;
    clampScopePowerPlugPosition(
      _pcV1,
      rt.powerPlugWorldPos,
      SCOPE_POWER_MAX_CABLE_LENGTH_M,
      minPlugY,
      rt.powerPlugWorldPos,
    );
  }
  rt.powerCordConnected = onBench && rt.powerPlugPlugged;

  // Hướng ngang từ phích về ổ AC sau máy — phích xoay mượt theo hướng dây kéo.
  let plugDirX = _pcV1.x - rt.powerPlugWorldPos.x;
  let plugDirZ = _pcV1.z - rt.powerPlugWorldPos.z;
  const plugDirLen = Math.hypot(plugDirX, plugDirZ);
  if (plugDirLen < 1e-4) {
    plugDirX = rearX;
    plugDirZ = rearZ;
  } else {
    plugDirX /= plugDirLen;
    plugDirZ /= plugDirLen;
  }

  rt.powerPlugGroup.visible =
    onBench && rt.powerPlugPlaced && (!rt.powerPlugPlugged || outletLidOpen);

  const hash =
    !rt.powerPlugPlugged || outlet
      ? [
          onBench ? 'bench' : 'off',
          scopeX.toFixed(4),
          scopeZ.toFixed(4),
          yaw.toFixed(4),
          rt.powerPlugWorldPos.x.toFixed(4),
          rt.powerPlugWorldPos.y.toFixed(4),
          rt.powerPlugWorldPos.z.toFixed(4),
          rt.powerPlugPlugged ? 'plug' : 'free',
          outletLidOpen ? 'open' : 'shut',
        ].join(',')
      : 'no-outlet';
  const changed = rt.draggingPowerPlug || hash !== rt.powerCableHash;
  if (hash !== rt.powerCableHash) rt.powerCableHash = hash;

  // --- Cập nhật hình học dây nguồn tại chỗ ngay cùng khung hình ---
  rt.powerCableMesh.visible = onBench && (!rt.powerPlugPlugged || !!outlet);
  if (!changed) return;

  // --- Đặt & xoay phích (con của outerRoot) theo tọa độ thế giới ---
  _pcMat1.copy(scopeObj.matrixWorld).invert();
  _pcV3.copy(rt.powerPlugWorldPos).applyMatrix4(_pcMat1);
  rt.powerPlugGroup.position.copy(_pcV3);
  scopeObj.getWorldQuaternion(_pcQ3);
  _pcQ3.invert();

  const applyPlugWorldQuaternion = (dirX: number, dirZ: number): void => {
    if (rt.powerPlugPlugged && outlet) {
      outlet.group.getWorldQuaternion(_pcQ2);
      _pcQ1.setFromEuler(_pcE1.set(-Math.PI / 2, 0, 0));
      _pcQ2.multiply(_pcQ1);
    } else {
      _pcV4.set(dirX, 0, dirZ);
      _pcV5.crossVectors(_PC_UP, _pcV4);
      _pcV6.crossVectors(_pcV4, _pcV5);
      _pcMat2.makeBasis(_pcV5, _pcV6, _pcV4);
      _pcQ2.setFromRotationMatrix(_pcMat2);
    }
    _pcQ2.premultiply(_pcQ3);
    rt.powerPlugGroup.quaternion.copy(_pcQ2);
    rt.powerPlugGroup.updateMatrixWorld(true);
  };

  applyPlugWorldQuaternion(plugDirX, plugDirZ);
  if (!rt.powerCableMesh.visible) return;

  // Đầu dây tại phích (tọa độ thế giới):
  // - Đã ghim + đậy nắp: khe mép nắp ổ âm sàn
  // - Các trường hợp còn lại: gắn cứng tuyệt đối vào đuôi cao su (mặt +Z) của powerPlugGroup
  if (rt.powerPlugPlugged && !outletLidOpen && outlet) {
    outlet.group.getWorldPosition(_pcV2);
    outlet.group.getWorldQuaternion(_pcQ1);
    _pcV3.set(0.055, 0.006, 0.075).applyQuaternion(_pcQ1).add(_pcV2);
  } else {
    _pcV3.set(
      SCOPE_POWER_PLUG_TAIL_LOCAL.x,
      SCOPE_POWER_PLUG_TAIL_LOCAL.y,
      SCOPE_POWER_PLUG_TAIL_LOCAL.z,
    );
    rt.powerPlugGroup.localToWorld(_pcV3);
  }

  const plugOnBench =
    !rt.powerPlugPlugged &&
    isScopePowerPlugOnBench(rt.powerPlugWorldPos.y, benchSurfaceY);

  let ptsWorld: THREE.Vector3[];
  if (plugOnBench) {
    ptsWorld = buildScopePowerBenchCurvePoints(
      _pcV1,
      _pcV3,
      rearX,
      rearZ,
      benchSurfaceY,
      SCOPE_POWER_MAX_CABLE_LENGTH_M,
      SCOPE_POWER_CABLE_RADIUS_M,
    );
    // Xoay nhẹ phích theo hướng tiếp tuyến dây đang đi vào đuôi phích khi còn chùng
    // để dây chảy thẳng mượt ra khỏi đuôi cao su; khi kéo căng thì thẳng hàng về ổ AC.
    const stretch = THREE.MathUtils.clamp(
      _pcV1.distanceTo(_pcV3) / SCOPE_POWER_MAX_CABLE_LENGTH_M,
      0,
      1,
    );
    const bow = Math.sqrt(Math.max(0, 1 - stretch * stretch));
    const p3 = ptsWorld[3];
    const p3dx = p3.x - rt.powerPlugWorldPos.x;
    const p3dz = p3.z - rt.powerPlugWorldPos.z;
    const p3Len = Math.hypot(p3dx, p3dz);
    if (p3Len > 0.04 && bow > 1e-3) {
      let alignedX = THREE.MathUtils.lerp(plugDirX, p3dx / p3Len, 0.78 * bow);
      let alignedZ = THREE.MathUtils.lerp(plugDirZ, p3dz / p3Len, 0.78 * bow);
      const alignedNorm = Math.hypot(alignedX, alignedZ);
      if (alignedNorm > 1e-5) {
        alignedX /= alignedNorm;
        alignedZ /= alignedNorm;
        applyPlugWorldQuaternion(alignedX, alignedZ);
        ptsWorld[4].set(
          SCOPE_POWER_PLUG_TAIL_LOCAL.x,
          SCOPE_POWER_PLUG_TAIL_LOCAL.y,
          SCOPE_POWER_PLUG_TAIL_LOCAL.z,
        );
        rt.powerPlugGroup.localToWorld(ptsWorld[4]);
      }
    }
    rt.powerCordTaut =
      _pcV1.distanceTo(rt.powerPlugWorldPos) >=
      SCOPE_POWER_MAX_CABLE_LENGTH_M - 0.015;
  } else {
    // Phích đã ghim xuống ổ âm sàn hoặc thả xuống sàn: luồn qua mép bàn xuống gầm bàn.
    let tEdge = Infinity;
    if (rearX > 1e-6) tEdge = Math.min(tEdge, (1 - _pcV1.x) / rearX);
    else if (rearX < -1e-6) tEdge = Math.min(tEdge, (-1 - _pcV1.x) / rearX);
    if (rearZ > 1e-6) tEdge = Math.min(tEdge, (0.5 - _pcV1.z) / rearZ);
    else if (rearZ < -1e-6) tEdge = Math.min(tEdge, (-0.5 - _pcV1.z) / rearZ);
    if (!Number.isFinite(tEdge) || tEdge < 0.05) tEdge = 0.05;
    const edgeX = _pcV1.x + rearX * tEdge;
    const edgeZ = _pcV1.z + rearZ * tEdge;
    const topY = benchSurfaceY + 0.006;
    const underY = benchSurfaceY - 0.11;
    const midX = (_pcV3.x + edgeX + rearX * 0.05) / 2;
    const midZ = (_pcV3.z + edgeZ + rearZ * 0.05) / 2;

    const basePts = [
      _pcV1.clone(),
      new THREE.Vector3(
        _pcV1.x + rearX * 0.07,
        _pcV1.y - 0.01,
        _pcV1.z + rearZ * 0.07,
      ),
      new THREE.Vector3(edgeX - rearX * 0.02, topY, edgeZ - rearZ * 0.02),
      new THREE.Vector3(edgeX + rearX * 0.05, underY, edgeZ + rearZ * 0.05),
      new THREE.Vector3(midX, underY, midZ),
      new THREE.Vector3(_pcV3.x, underY, _pcV3.z),
      _pcV3.clone(),
    ];
    const slackM = SCOPE_POWER_CORD_LENGTH_M - polylineLengthM(basePts);
    rt.powerCordTaut = slackM <= 0.02;
    const dipM = Math.max(0, Math.min(0.22, slackM));
    basePts[4].y -= dipM;
    ptsWorld = basePts;
  }

  for (let i = 0; i < ptsWorld.length; i++) {
    ptsWorld[i].applyMatrix4(_pcMat1);
  }
  updateScopeCableTubeGeometryInPlace(
    rt.powerCableMesh,
    new THREE.CatmullRomCurve3(ptsWorld),
  );
}

export interface AcousticWorldInstanceEntry {
  instance: SceneInstance;
  archetype: string;
  object: THREE.Object3D;
}

/**
 * Trạng thái ổ điện âm sàn ĐỘC LẬP (đợt sửa 3): LabViewport3D tạo ổ một lần
 * trong scene và giữ trạng thái nắp trong ref; truyền vào đây mỗi khung hình
 * để step hoạt hình nắp + cập nhật dây nguồn các máy.
 */
export interface StandaloneFloorOutletState {
  build: FloorOutletBuild;
  lidOpen: boolean;
}

export function stepAcousticLabWorld(
  entries: AcousticWorldInstanceEntry[],
  dtRaw: number,
  nowSec: number,
  benchSurfaceY: number,
  onStrikeCallback?: (forkLabel: string, freqHz: number) => void,
  floorOutlet?: StandaloneFloorOutletState,
): boolean {
  const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);

  // Việc 6 (đợt sửa 3, làm lại theo ảnh SINOAMIGO): nắp inox xoay quanh
  // bản lề sau, ĐỒNG THỜI khối ổ cắm bật lên khỏi mặt sàn (mở) hoặc chìm
  // xuống dưới sàn (đóng). Hoạt hình ở đây để nắp + khối ổ vẫn chuyển động
  // mượt ngay cả khi chưa đặt dao động kí nào. Trả về true trong lúc đang
  // chuyển động để viewport giữ render.
  let floorOutletAnimating = false;
  if (floorOutlet) {
    const targetLidRot = floorOutlet.lidOpen ? -1.85 : 0;
    const pivot = floorOutlet.build.lidPivot;
    pivot.rotation.x = THREE.MathUtils.damp(
      pivot.rotation.x,
      targetLidRot,
      10,
      dt,
    );
    if (Math.abs(pivot.rotation.x - targetLidRot) > 0.001) {
      floorOutletAnimating = true;
    }
    const targetBlockY = floorOutlet.lidOpen
      ? FLOOR_OUTLET_BLOCK_RAISED_Y_M
      : FLOOR_OUTLET_BLOCK_SUNK_Y_M;
    const block = floorOutlet.build.socketBlock;
    block.position.y = THREE.MathUtils.damp(block.position.y, targetBlockY, 10, dt);
    if (Math.abs(block.position.y - targetBlockY) > 0.0005) {
      floorOutletAnimating = true;
    }
  }

  if (entries.length === 0) {
    acousticRackRuntimeByInstanceId.clear();
    acousticScopeRuntimeByInstanceId.clear();
    if (acousticLabAudio.isActive()) {
      acousticLabAudio.stopTone();
    }
    // Nắp ổ vẫn ẩn phích khi không có máy nào cắm (dù không có entry nào).
    if (floorOutlet) {
      floorOutlet.build.plugGroup.visible = false;
    }
    return floorOutletAnimating;
  }

  const racks: Array<{ inst: SceneInstance; obj: THREE.Object3D; rt: AcousticForkRackRuntime }> = [];
  const boxes: Array<{ inst: SceneInstance; obj: THREE.Object3D; rt: AcousticResonanceBoxRuntime }> = [];
  const mallets: Array<{ inst: SceneInstance; obj: THREE.Object3D; rt: AcousticRubberMalletRuntime }> = [];
  const mics: Array<{ inst: SceneInstance; obj: THREE.Object3D; rt: AcousticMicrophoneRuntime }> = [];
  const scopes: Array<{ inst: SceneInstance; obj: THREE.Object3D; rt: AcousticOscilloscopeRuntime }> = [];
  const cables: Array<{ inst: SceneInstance; obj: THREE.Object3D; rt: AcousticBncCableRuntime }> = [];

  for (const e of entries) {
    if (!e.instance.visible) continue;
    const rt = getAcousticRuntime(e.object);
    if (!rt) continue;
    if (rt.kind === 'fork-rack') racks.push({ inst: e.instance, obj: e.object, rt });
    else if (rt.kind === 'resonance-box') boxes.push({ inst: e.instance, obj: e.object, rt });
    else if (rt.kind === 'rubber-mallet') mallets.push({ inst: e.instance, obj: e.object, rt });
    else if (rt.kind === 'microphone') mics.push({ inst: e.instance, obj: e.object, rt });
    else if (rt.kind === 'oscilloscope') scopes.push({ inst: e.instance, obj: e.object, rt });
    else if (rt.kind === 'bnc-cable') cables.push({ inst: e.instance, obj: e.object, rt });
  }

  // Đăng ký runtime theo instanceId cho API lực gõ / nắp ổ âm sàn (việc 4 + 6).
  acousticRackRuntimeByInstanceId.clear();
  acousticScopeRuntimeByInstanceId.clear();
  for (const r of racks) {
    acousticRackRuntimeByInstanceId.set(r.inst.instanceId, r.rt);
  }
  for (const s of scopes) {
    acousticScopeRuntimeByInstanceId.set(s.inst.instanceId, s.rt);
  }

  const boxMap = new Map(boxes.map((b) => [b.inst.instanceId, b]));
  const micMap = new Map(mics.map((m) => [m.inst.instanceId, m]));
  const scopeMap = new Map(scopes.map((s) => [s.inst.instanceId, s]));

  // Map each box to the rack+fork mounted in it
  const boxMountedMap = new Map<
    string,
    {
      rackEntry: (typeof racks)[number];
      forkId: AcousticForkId;
    }
  >();

  // -------------------------------------------------------------------------
  // A. Update Tuning Fork Racks & Mounted Fork Positions + Vibration Physics
  // -------------------------------------------------------------------------
  let anyForkVibrating = false;
  let globalActiveRack: (typeof racks)[number] | null = null;

  for (const r of racks) {
    r.obj.updateMatrixWorld(true);
    r.rt.scaledRoot.updateMatrixWorld(true);

    // Clear mount if box was deleted
    if (r.rt.mountedBoxInstanceId && !boxMap.has(r.rt.mountedBoxInstanceId)) {
      mountForkOnResonanceBox(r.rt, null, null);
    }

    if (r.rt.mountedForkId && r.rt.mountedBoxInstanceId) {
      boxMountedMap.set(r.rt.mountedBoxInstanceId, {
        rackEntry: r,
        forkId: r.rt.mountedForkId,
      });
    }

    // Visual return-to-rack target ring when dragging a mounted fork
    const showRackRing =
      r.rt.draggingForkId !== null && r.rt.draggingForkId === r.rt.mountedForkId;
    if (showRackRing && r.rt.draggingForkId) {
      const slotPos = r.rt.forks[r.rt.draggingForkId].slotLocalPos;
      r.rt.rackSlotTargetRing.position.set(slotPos.x, 0.24, slotPos.z);
      r.rt.rackSlotTargetMat.opacity = 0.55 + Math.sin(nowSec * 9) * 0.2;
    } else {
      r.rt.rackSlotTargetMat.opacity = THREE.MathUtils.damp(
        r.rt.rackSlotTargetMat.opacity,
        0,
        12,
        dt,
      );
    }

    // Vibration envelope decay & Web Audio synchronization.
    // Việc 4: bao(t) = A0·exp(−t/τ) với A0 = F/50 và τ = 4,5·√(F/10) s
    // (τ = 4,5 s ở lực mặc định 10 N — giữ đúng tốc độ tắt dần cũ);
    // lực càng lớn biên độ đầu càng lớn và ngân càng lâu.
    if (r.rt.vibrationActive && r.rt.mountedForkId) {
      const elapsed = Math.max(0, nowSec - r.rt.vibrationStartSec);
      const tau = Math.max(0.5, r.rt.strikeDecayTauSec || 4.5);
      const rel = r.rt.decayEnabled ? Math.exp(-elapsed / tau) : 1.0;
      const env = (r.rt.strikeAmplitude0 || 1) * rel;
      r.rt.vibrationEnvelope = env;
      if (rel < 0.012) {
        r.rt.vibrationActive = false;
        r.rt.vibrationEnvelope = 0;
        acousticLabAudio.stopTone();
      } else {
        anyForkVibrating = true;
        globalActiveRack = r;
        const spec = ACOUSTIC_FORK_SPECS[r.rt.mountedForkId];
        acousticLabAudio.updateParameters(spec.frequencyHz, r.rt.muted, env);
      }
    } else {
      r.rt.vibrationEnvelope = 0;
    }

    // Position every fork smoothly (dragged, mounted on box, or parked on rack)
    _tmpMat1.copy(r.rt.scaledRoot.matrixWorld).invert();
    r.rt.scaledRoot.getWorldQuaternion(_tmpQ1);
    const invRackQuat = _tmpQ1.clone().invert();

    for (const fid of STANDARD_FORK_IDS) {
      const handle = r.rt.forks[fid];
      const fg = handle.forkGroup;

      if (r.rt.draggingForkId === fid) {
        _tmpV1.copy(r.rt.dragWorldPos).applyMatrix4(_tmpMat1);
        fg.position.x = THREE.MathUtils.damp(fg.position.x, _tmpV1.x, 24, dt);
        fg.position.y = THREE.MathUtils.damp(fg.position.y, _tmpV1.y, 24, dt);
        fg.position.z = THREE.MathUtils.damp(fg.position.z, _tmpV1.z, 24, dt);
        fg.quaternion.slerp(new THREE.Quaternion(), 1 - Math.exp(-12 * dt));
        handle.leftTinePivot.rotation.z = 0;
        handle.rightTinePivot.rotation.z = 0;
      } else if (
        r.rt.mountedForkId === fid &&
        r.rt.mountedBoxInstanceId &&
        boxMap.has(r.rt.mountedBoxInstanceId)
      ) {
        const boxEntry = boxMap.get(r.rt.mountedBoxInstanceId)!;
        boxEntry.obj.updateMatrixWorld(true);
        boxEntry.rt.socketAnchor.getWorldPosition(_tmpV1);
        _tmpV1.applyMatrix4(_tmpMat1);

        boxEntry.rt.scaledRoot.getWorldQuaternion(_tmpQ2);
        const relQuat = invRackQuat.clone().multiply(_tmpQ2);

        fg.position.x = THREE.MathUtils.damp(fg.position.x, _tmpV1.x, 18, dt);
        fg.position.y = THREE.MathUtils.damp(fg.position.y, _tmpV1.y, 18, dt);
        fg.position.z = THREE.MathUtils.damp(fg.position.z, _tmpV1.z, 18, dt);
        fg.quaternion.slerp(relQuat, 1 - Math.exp(-18 * dt));

        // Symmetric Anti-Phase Tine Vibration
        if (r.rt.vibrationActive && r.rt.vibrationEnvelope > 0.015) {
          const spec = ACOUSTIC_FORK_SPECS[fid];
          const visualOmega = (Math.min(spec.frequencyHz, 1024) / 256) * 26;
          const visualOscAngle =
            Math.sin(nowSec * visualOmega) * 0.038 * r.rt.vibrationEnvelope;
          handle.leftTinePivot.rotation.z = visualOscAngle;
          handle.rightTinePivot.rotation.z = -visualOscAngle;
        } else {
          handle.leftTinePivot.rotation.z = 0;
          handle.rightTinePivot.rotation.z = 0;
        }
      } else {
        fg.position.x = THREE.MathUtils.damp(
          fg.position.x,
          handle.slotLocalPos.x,
          16,
          dt,
        );
        fg.position.y = THREE.MathUtils.damp(
          fg.position.y,
          handle.slotLocalPos.y,
          16,
          dt,
        );
        fg.position.z = THREE.MathUtils.damp(
          fg.position.z,
          handle.slotLocalPos.z,
          16,
          dt,
        );
        fg.quaternion.slerp(new THREE.Quaternion(), 1 - Math.exp(-16 * dt));
        handle.leftTinePivot.rotation.z = 0;
        handle.rightTinePivot.rotation.z = 0;
      }
    }
  }

  if (!anyForkVibrating && acousticLabAudio.isActive()) {
    acousticLabAudio.stopTone();
  }

  // -------------------------------------------------------------------------
  // B. Update Rubber Mallets (Click Auto-Strike + Drag-Into-Fork Contact!)
  // -------------------------------------------------------------------------
  for (const m of mallets) {
    m.obj.updateMatrixWorld(true);
    m.rt.scaledRoot.updateMatrixWorld(true);
    if (m.rt.manualStrikeCooldownSec > 0) {
      m.rt.manualStrikeCooldownSec = Math.max(
        0,
        m.rt.manualStrikeCooldownSec - dt,
      );
    }

    if (m.rt.isManualDrag) {
      // Position rubber head near dragged world point so user physically swings mallet into fork!
      _tmpMat1.copy(m.rt.scaledRoot.matrixWorld).invert();
      _tmpV1.copy(m.rt.manualWorldTarget).applyMatrix4(_tmpMat1);
      // Offset pivot by -0.94 on X so the rubber ball tracks the cursor
      const goalX = _tmpV1.x - 0.94;
      const goalY = Math.max(0.22, _tmpV1.y);
      const goalZ = _tmpV1.z;
      m.rt.malletPivot.position.x = THREE.MathUtils.damp(
        m.rt.malletPivot.position.x,
        goalX,
        24,
        dt,
      );
      m.rt.malletPivot.position.y = THREE.MathUtils.damp(
        m.rt.malletPivot.position.y,
        goalY,
        24,
        dt,
      );
      m.rt.malletPivot.position.z = THREE.MathUtils.damp(
        m.rt.malletPivot.position.z,
        goalZ,
        24,
        dt,
      );
      m.rt.malletPivot.rotation.y = THREE.MathUtils.damp(
        m.rt.malletPivot.rotation.y,
        -0.18,
        14,
        dt,
      );
      m.rt.malletPivot.rotation.z = THREE.MathUtils.damp(
        m.rt.malletPivot.rotation.z,
        0.08,
        14,
        dt,
      );

      // Contact detection against every mounted fork on any Resonance Box!
      if (m.rt.manualStrikeCooldownSec <= 0) {
        m.rt.malletHead.getWorldPosition(_tmpV2);
        for (const [boxId, mounted] of boxMountedMap.entries()) {
          const boxEntry = boxMap.get(boxId);
          if (!boxEntry) continue;
          const spec = ACOUSTIC_FORK_SPECS[mounted.forkId];
          boxEntry.rt.socketAnchor.getWorldPosition(_tmpV3);
          const tineMidY =
            _tmpV3.y + (0.74 + spec.tineHeight * 0.55) * ACOUSTIC_WORLD_SCALE;
          const distXZ = Math.hypot(_tmpV2.x - _tmpV3.x, _tmpV2.z - _tmpV3.z);
          const distY = Math.abs(_tmpV2.y - tineMidY);
          if (distXZ <= 0.085 && distY <= 0.14) {
            strikeAcousticFork(mounted.rackEntry.rt, nowSec, 1.0);
            m.rt.manualStrikeCooldownSec = 0.55;
            onStrikeCallback?.(spec.label, spec.frequencyHz);
            break;
          }
        }
      }
    } else if (m.rt.isAutoStriking) {
      const boxEntry = m.rt.targetBoxInstanceId
        ? boxMap.get(m.rt.targetBoxInstanceId)
        : boxes[0];
      const mounted = boxEntry
        ? boxMountedMap.get(boxEntry.inst.instanceId)
        : undefined;

      if (!boxEntry || !mounted) {
        m.rt.isAutoStriking = false;
      } else {
        const spec = ACOUSTIC_FORK_SPECS[mounted.forkId];
        const elapsed = nowSec - m.rt.strikeStartSec;

        // Việc 4: animation vung búa khớp với lực đã nhập — lực lớn vung
        // nhanh + giơ cao hơn, lực nhỏ gõ nhẹ, chậm hơn.
        const strikeForceN =
          mounted.rackEntry.rt.strikeForceN ||
          ACOUSTIC_STRIKE_FORCE_DEFAULT_N;
        const strikeSpeedScale = THREE.MathUtils.clamp(
          Math.sqrt(
            ACOUSTIC_STRIKE_FORCE_DEFAULT_N / strikeForceN,
          ),
          0.55,
          1.6,
        );
        const windUpEnd = 0.16 * strikeSpeedScale;
        const impactAt = 0.24 * strikeSpeedScale;
        const strikeEnd = 0.25 * strikeSpeedScale;
        const recoilEnd = 0.36 * strikeSpeedScale;
        const returnEnd = 0.58 * strikeSpeedScale;
        const windUpAngle =
          -0.58 - 0.18 * (strikeForceN / ACOUSTIC_STRIKE_FORCE_MAX_N);
        const recoilDist =
          0.14 *
          (0.6 + 0.8 * (strikeForceN / ACOUSTIC_STRIKE_FORCE_MAX_N));

        // Compute strike target position in mallet's scaledRoot local space
        boxEntry.rt.scaledRoot.updateMatrixWorld(true);
        const leftTineOuterX = -(spec.uSpread + spec.tineWidth * 0.5);
        const strikeLocalBoxY = FORK_MOUNT_LOCAL_Y + 0.74 + spec.tineHeight * 0.62;
        _tmpV1
          .set(leftTineOuterX - 0.11, strikeLocalBoxY, 0)
          .applyMatrix4(boxEntry.rt.scaledRoot.matrixWorld);
        _tmpMat1.copy(m.rt.scaledRoot.matrixWorld).invert();
        _tmpV1.applyMatrix4(_tmpMat1);

        const strikePivotX = _tmpV1.x - 0.94;
        const strikePivotY = _tmpV1.y;
        const strikePivotZ = _tmpV1.z;

        if (elapsed >= impactAt && !m.rt.strikeImpactFired) {
          m.rt.strikeImpactFired = true;
          strikeAcousticFork(mounted.rackEntry.rt, nowSec, 1.0);
          onStrikeCallback?.(spec.label, spec.frequencyHz);
        }

        if (elapsed < windUpEnd) {
          const t = elapsed / windUpEnd;
          const ease = t * t * (3 - 2 * t);
          m.rt.malletPivot.position.set(
            THREE.MathUtils.lerp(m.rt.restPos.x, strikePivotX, ease),
            THREE.MathUtils.lerp(m.rt.restPos.y, strikePivotY, ease),
            THREE.MathUtils.lerp(m.rt.restPos.z, strikePivotZ, ease),
          );
          m.rt.malletPivot.rotation.y = THREE.MathUtils.lerp(
            m.rt.restRotY,
            windUpAngle,
            ease,
          );
          m.rt.malletPivot.rotation.z = THREE.MathUtils.lerp(0, 0.06, ease);
        } else if (elapsed < strikeEnd) {
          const t = (elapsed - windUpEnd) / (strikeEnd - windUpEnd);
          const ease = t * t;
          m.rt.malletPivot.position.set(strikePivotX, strikePivotY, strikePivotZ);
          m.rt.malletPivot.rotation.y = THREE.MathUtils.lerp(windUpAngle, 0.0, ease);
          m.rt.malletPivot.rotation.z = 0.06;
        } else if (elapsed < recoilEnd) {
          const t = (elapsed - strikeEnd) / (recoilEnd - strikeEnd);
          const ease = 1 - (1 - t) * (1 - t);
          m.rt.malletPivot.position.set(
            THREE.MathUtils.lerp(strikePivotX, strikePivotX - recoilDist, ease),
            strikePivotY,
            strikePivotZ,
          );
          m.rt.malletPivot.rotation.y = THREE.MathUtils.lerp(0.0, -0.56, ease);
          m.rt.malletPivot.rotation.z = 0.06;
        } else if (elapsed < returnEnd) {
          const t = (elapsed - recoilEnd) / (returnEnd - recoilEnd);
          const ease = t * t * (3 - 2 * t);
          m.rt.malletPivot.position.set(
            THREE.MathUtils.lerp(strikePivotX - recoilDist, m.rt.restPos.x, ease),
            THREE.MathUtils.lerp(strikePivotY, m.rt.restPos.y, ease),
            THREE.MathUtils.lerp(strikePivotZ, m.rt.restPos.z, ease),
          );
          m.rt.malletPivot.rotation.y = THREE.MathUtils.lerp(
            -0.56,
            m.rt.restRotY,
            ease,
          );
          m.rt.malletPivot.rotation.z = THREE.MathUtils.lerp(0.06, 0, ease);
        } else {
          m.rt.malletPivot.position.copy(m.rt.restPos);
          m.rt.malletPivot.rotation.set(0, m.rt.restRotY, 0);
          m.rt.isAutoStriking = false;
        }
      }
    } else {
      m.rt.malletPivot.position.x = THREE.MathUtils.damp(
        m.rt.malletPivot.position.x,
        m.rt.restPos.x,
        10,
        dt,
      );
      m.rt.malletPivot.position.y = THREE.MathUtils.damp(
        m.rt.malletPivot.position.y,
        m.rt.restPos.y,
        10,
        dt,
      );
      m.rt.malletPivot.position.z = THREE.MathUtils.damp(
        m.rt.malletPivot.position.z,
        m.rt.restPos.z,
        10,
        dt,
      );
      m.rt.malletPivot.rotation.y = THREE.MathUtils.damp(
        m.rt.malletPivot.rotation.y,
        m.rt.restRotY,
        10,
        dt,
      );
      m.rt.malletPivot.rotation.z = THREE.MathUtils.damp(
        m.rt.malletPivot.rotation.z,
        0,
        10,
        dt,
      );
    }
  }

  // -------------------------------------------------------------------------
  // C. Update Resonance Boxes (Stickers, Drop-Target Halo, Sound Wave Rings)
  // -------------------------------------------------------------------------
  const anyDraggingFork = racks.some((r) => r.rt.draggingForkId !== null);

  for (const b of boxes) {
    const mounted = boxMountedMap.get(b.inst.instanceId);
    const mountedForkId = mounted?.forkId ?? null;
    const stickerKey = mountedForkId ?? 'none';
    if (b.rt.lastStickerKey !== stickerKey) {
      b.rt.lastStickerKey = stickerKey;
      drawResonanceSticker(b.rt.stickerCtx, b.rt.stickerMap, mountedForkId);
    }

    // Highlight emerald socket halo when user drags any tuning fork
    if (anyDraggingFork) {
      b.rt.socketTargetMat.opacity = 0.55 + Math.sin(nowSec * 9) * 0.25;
      const pulse = 1 + Math.sin(nowSec * 9) * 0.08;
      b.rt.socketTargetRing.scale.set(pulse, pulse, 1);
    } else {
      b.rt.socketTargetMat.opacity = THREE.MathUtils.damp(
        b.rt.socketTargetMat.opacity,
        0,
        12,
        dt,
      );
    }

    // Orient SoundWaveVisualization toward nearest Microphone (or default +X)
    const isVib = Boolean(
      mounted &&
        mounted.rackEntry.rt.vibrationActive &&
        mounted.rackEntry.rt.vibrationEnvelope > 0.03,
    );
    const freqHz = mountedForkId
      ? ACOUSTIC_FORK_SPECS[mountedForkId].frequencyHz
      : 256;
    const env = mounted?.rackEntry.rt.vibrationEnvelope ?? 0;

    if (mics.length > 0 && isVib) {
      b.rt.scaledRoot.updateMatrixWorld(true);
      b.rt.socketAnchor.getWorldPosition(_tmpV1);
      mics[0].obj.getWorldPosition(_tmpV2);
      const worldYawToMic = Math.atan2(_tmpV1.z - _tmpV2.z, _tmpV2.x - _tmpV1.x);
      const boxYaw = b.inst.transform.rotationRad[1] ?? 0;
      b.rt.soundWaveGroup.rotation.y = worldYawToMic - boxYaw;
    } else {
      b.rt.soundWaveGroup.rotation.y = 0;
    }

    b.rt.soundWaveGroup.visible = b.rt.soundWaveVisible;
    const waveSpeed = 1.15 * Math.min(3.2, freqHz / 256);
    for (let i = 0; i < b.rt.waveRings.length; i++) {
      const ring = b.rt.waveRings[i];
      const mat = ring.material as THREE.MeshBasicMaterial;
      if (!isVib || !b.rt.soundWaveVisible) {
        mat.opacity = 0;
      } else {
        const cyclePhase =
          (nowSec * waveSpeed + i / b.rt.waveRings.length) % 1.0;
        ring.position.x = cyclePhase * 1.45;
        const sc = 0.5 + cyclePhase * 0.9;
        ring.scale.set(sc, sc, 1);
        mat.opacity = Math.sin(cyclePhase * Math.PI) * 0.62 * env;
        mat.color.setHex(freqHz >= 512 ? 0xfbbf24 : 0x38bdf8);
      }
    }
  }

  // -------------------------------------------------------------------------
  // D. Update Microphones (Acoustic Pickup Distance & LED Ring Glow)
  // -------------------------------------------------------------------------
  const micPickupMap = new Map<
    string,
    {
      hasMountedFork: boolean;
      forkId: AcousticForkId | null;
      forkCode: string;
      freqHz: number;
      isVibrating: boolean;
      envelope: number;
      amplitudeV: number;
      distanceM: number;
    }
  >();

  for (const m of mics) {
    m.obj.updateMatrixWorld(true);
    m.rt.headGroup.getWorldPosition(_tmpV1);

    let bestDist = 999;
    let bestBoxId: string | null = null;
    for (const [boxId] of boxMountedMap.entries()) {
      const b = boxMap.get(boxId);
      if (!b) continue;
      b.rt.socketAnchor.getWorldPosition(_tmpV2);
      const d = _tmpV1.distanceTo(_tmpV2);
      if (d < bestDist) {
        bestDist = d;
        bestBoxId = boxId;
      }
    }

    const mounted = bestBoxId ? boxMountedMap.get(bestBoxId) : undefined;
    const hasFork = Boolean(mounted);
    const forkId = mounted?.forkId ?? null;
    const spec = forkId ? ACOUSTIC_FORK_SPECS[forkId] : null;
    const isVib = Boolean(mounted && mounted.rackEntry.rt.vibrationActive);
    const rawEnv = mounted?.rackEntry.rt.vibrationEnvelope ?? 0;

    // Realistic distance attenuation: full 2.0V within 0.35m, tapering smoothly up to 1.4m
    const distAtten =
      bestDist < 0.35
        ? 1.0
        : THREE.MathUtils.clamp(1.0 / (1 + (bestDist - 0.35) * 2.2), 0.12, 1.0);
    const effectiveAmpV = 2.0 * distAtten;

    micPickupMap.set(m.inst.instanceId, {
      hasMountedFork: hasFork,
      forkId,
      forkCode: spec?.code ?? 'C4',
      freqHz: spec?.frequencyHz ?? 256,
      isVibrating: isVib,
      envelope: rawEnv,
      amplitudeV: effectiveAmpV,
      distanceM: bestDist < 900 ? bestDist : 0,
    });

    if (isVib && rawEnv > 0.02) {
      m.rt.ledRingMat.emissive.setHex(0x10b981);
      m.rt.ledRingMat.emissiveIntensity = 1.1 + 1.2 * rawEnv * distAtten;
    } else {
      m.rt.ledRingMat.emissive.setHex(0x10b981);
      m.rt.ledRingMat.emissiveIntensity = 0.55;
    }
  }

  // -------------------------------------------------------------------------
  // E. Update Coaxial BNC Cables (Auto-Connect & Live 60FPS Dynamic Routing!)
  // -------------------------------------------------------------------------
  // Track which scope receives signal from which mic
  const scopeSignalSourceMap = new Map<string, string>(); // scopeId -> micId

  for (const s of scopes) {
    s.rt.ch1PlugGroup.visible = false;
  }

  for (const c of cables) {
    c.obj.updateMatrixWorld(true);

    // Clear deleted endpoints
    if (c.rt.connectedMicInstanceId && !micMap.has(c.rt.connectedMicInstanceId)) {
      c.rt.connectedMicInstanceId = null;
    }
    if (
      c.rt.connectedScopeInstanceId &&
      !scopeMap.has(c.rt.connectedScopeInstanceId)
    ) {
      c.rt.connectedScopeInstanceId = null;
    }

    // Auto-connect seamlessly when Mic & Scope are present and user didn't unplug
    if (!c.rt.connectedMicInstanceId && !c.rt.micManuallyUnplugged && mics.length > 0) {
      c.rt.connectedMicInstanceId = mics[0].inst.instanceId;
    }
    if (
      !c.rt.connectedScopeInstanceId &&
      !c.rt.scopeManuallyUnplugged &&
      scopes.length > 0
    ) {
      c.rt.connectedScopeInstanceId = scopes[0].inst.instanceId;
    }

    const micEntry = c.rt.connectedMicInstanceId
      ? micMap.get(c.rt.connectedMicInstanceId)
      : undefined;
    const scopeEntry = c.rt.connectedScopeInstanceId
      ? scopeMap.get(c.rt.connectedScopeInstanceId)
      : undefined;

    const isDraggingPlug = c.rt.draggingEnd !== null;
    const hasActiveLink = Boolean(micEntry || scopeEntry || isDraggingPlug);

    if (micEntry && scopeEntry) {
      scopeSignalSourceMap.set(scopeEntry.inst.instanceId, micEntry.inst.instanceId);
      scopeEntry.rt.ch1PlugGroup.visible = true;
    } else if (scopeEntry) {
      scopeEntry.rt.ch1PlugGroup.visible = true;
    }

    if (hasActiveLink) {
      _tmpMat1.copy(c.obj.matrixWorld).invert();

      // Determine Mic end world pos
      if (c.rt.draggingEnd === 'mic') {
        _tmpV1.copy(c.rt.dragPlugWorldPos);
      } else if (micEntry) {
        micEntry.obj.updateMatrixWorld(true);
        micEntry.rt.cableAnchor.getWorldPosition(_tmpV1);
      } else {
        _tmpV1.set(-0.095, 0.008, 0.045).applyMatrix4(c.obj.matrixWorld);
      }

      // Determine Scope CH1 end world pos & lead
      if (c.rt.draggingEnd === 'scope') {
        _tmpV2.copy(c.rt.dragPlugWorldPos);
        _tmpV3.copy(_tmpV2).add(new THREE.Vector3(0, 0, 0.03));
      } else if (scopeEntry) {
        scopeEntry.obj.updateMatrixWorld(true);
        scopeEntry.rt.ch1CableAnchor.getWorldPosition(_tmpV2);
        scopeEntry.rt.ch1CableLead.getWorldPosition(_tmpV3);
      } else {
        _tmpV2.set(0.095, 0.008, 0.045).applyMatrix4(c.obj.matrixWorld);
        _tmpV3.copy(_tmpV2).add(new THREE.Vector3(0, 0, 0.03));
      }

      const hash = `${_tmpV1.x.toFixed(3)},${_tmpV1.y.toFixed(3)},${_tmpV1.z.toFixed(3)}|${_tmpV2.x.toFixed(3)},${_tmpV2.y.toFixed(3)},${_tmpV2.z.toFixed(3)}|${c.obj.position.x.toFixed(3)},${c.obj.position.z.toFixed(3)}`;

      if (c.rt.lastCurveHash !== hash) {
        c.rt.lastCurveHash = hash;
        const pStart = _tmpV1.clone().applyMatrix4(_tmpMat1);
        const pEnd = _tmpV2.clone().applyMatrix4(_tmpMat1);
        const pLead = _tmpV3.clone().applyMatrix4(_tmpMat1);

        // Compute natural bench-resting midpoint curve in local space
        const benchLocalY = benchSurfaceY - c.obj.position.y + 0.004;
        const mid1 = new THREE.Vector3(
          THREE.MathUtils.lerp(pStart.x, pEnd.x, 0.22),
          Math.max(benchLocalY, pStart.y * 0.45),
          THREE.MathUtils.lerp(pStart.z, pEnd.z, 0.25) + 0.075,
        );
        const mid2 = new THREE.Vector3(
          THREE.MathUtils.lerp(pStart.x, pEnd.x, 0.52),
          benchLocalY,
          Math.max(pStart.z, pEnd.z) + 0.125,
        );
        const mid3 = new THREE.Vector3(
          THREE.MathUtils.lerp(pStart.x, pEnd.x, 0.78),
          benchLocalY,
          Math.max(pStart.z, pEnd.z) + 0.115,
        );

        const curve = new THREE.CatmullRomCurve3([
          pStart,
          mid1,
          mid2,
          mid3,
          pLead,
          pEnd,
        ]);
        const newGeo = new THREE.TubeGeometry(curve, 64, 0.0034, 10, false);
        c.rt.cableMesh.geometry.dispose();
        c.rt.cableMesh.geometry = newGeo;

        c.rt.micPlugGroup.position.copy(pStart);
        c.rt.scopePlugGroup.position.copy(pEnd);
        c.rt.scopePlugGroup.visible = !scopeEntry || c.rt.draggingEnd === 'scope';
        c.rt.micPlugGroup.visible = true;
      }
    } else if (c.rt.lastCurveHash !== 'rest') {
      c.rt.lastCurveHash = 'rest';
      c.rt.cableMesh.geometry.dispose();
      c.rt.cableMesh.geometry = buildCoiledRestCableGeo();
      c.rt.micPlugGroup.position.set(-0.095, 0.007, 0.045);
      c.rt.scopePlugGroup.position.set(0.095, 0.007, 0.045);
      c.rt.micPlugGroup.visible = true;
      c.rt.scopePlugGroup.visible = true;
    }
  }

  // -------------------------------------------------------------------------
  // F. Update Oscilloscopes (Knobs, Power LED, 1024x800 Phosphor CRT Screen)
  // -------------------------------------------------------------------------
  const nowMs = nowSec * 1000;
  for (const s of scopes) {
    const connectedMicId = scopeSignalSourceMap.get(s.inst.instanceId);
    const pickup = connectedMicId ? micPickupMap.get(connectedMicId) : undefined;
    const cableConnected = Boolean(connectedMicId);

    // Đồng hồ mô phỏng chỉ chạy khi màn hình SÁNG — tức phích đã ghim VÀ
    // nguồn đã bật (đợt sửa 3.8). Rút phích hoặc tắt nguồn thì sóng đứng
    // yên ngay (màn hình đen tuyền, xem drawOscilloscopeCRT).
    const screenLit = isScopeScreenLit(s.rt.powerOn, s.rt.powerCordConnected);
    if (!s.rt.frozen && screenLit) {
      s.rt.simTimeSec += dt;
      if (pickup && pickup.hasMountedFork) {
        s.rt.frozenFreqHz = pickup.freqHz;
        s.rt.frozenEnvelope = pickup.isVibrating ? pickup.envelope : 0;
      }
    }

    // Smooth rotary knob damping
    const targetTimeKnobRot = -((s.rt.timebaseMs - LOCKED_TIMEBASE_MS) * 0.35);
    const targetGainKnobRot = -((s.rt.verticalGainV - 1.0) * 0.45);
    s.rt.timebaseKnobPivot.rotation.z = THREE.MathUtils.damp(
      s.rt.timebaseKnobPivot.rotation.z,
      targetTimeKnobRot,
      10,
      dt,
    );
    s.rt.gainKnobPivot.rotation.z = THREE.MathUtils.damp(
      s.rt.gainKnobPivot.rotation.z,
      targetGainKnobRot,
      10,
      dt,
    );

    // Đèn báo nguồn CHỈ sáng xanh khi màn hình sáng — tức phích đã ghim VÀ
    // nguồn đã bật (đợt sửa 3.8). Chưa ghim hoặc chưa bật thì đèn tắt.
    s.rt.powerLedMat.emissiveIntensity = screenLit ? 2.2 : 0.05;
    s.rt.powerLedMat.color.setHex(screenLit ? 0x22c55e : 0x334155);

    // Việc 2: công tắc tròn mặt sau xoay theo trạng thái nguồn (đồng bộ
    // nút POWER đỏ mặt trước — cùng một rt.powerOn).
    const targetRearSwitchRot = s.rt.powerOn ? 0.5 : -0.5;
    s.rt.rearPowerSwitchPivot.rotation.z = THREE.MathUtils.damp(
      s.rt.rearPowerSwitchPivot.rotation.z,
      targetRearSwitchRot,
      10,
      dt,
    );

    // Việc 2 + 6 (đợt sửa 3.8): vẽ lại dây nguồn trắng + đặt phích cắm
    // theo vị trí phích thật — ổ âm sàn độc lập, phích chỉ ghim khi người
    // dùng tự kéo tới ổ (không tự cắm theo khoảng cách nữa).
    updateScopePowerCable(
      s.obj,
      s.inst,
      s.rt,
      benchSurfaceY,
      floorOutlet?.build ?? null,
      floorOutlet?.lidOpen ?? false,
    );

    // Redraw CRT canvas smoothly (~30Hz when live, or immediately when needed)
    if (nowMs - s.rt.lastCrtDrawMs >= 30) {
      s.rt.lastCrtDrawMs = nowMs;
      drawOscilloscopeCRT(s.rt, {
        hasMountedFork: pickup?.hasMountedFork ?? false,
        forkCode: pickup?.forkCode ?? 'C4',
        freqHz: pickup?.freqHz ?? 256,
        amplitudeV: pickup?.amplitudeV ?? 2.0,
        envelope: pickup?.envelope ?? 0,
        cableConnected,
        isVibrating: pickup?.isVibrating ?? false,
      });
    }

    const freqHz = pickup?.freqHz ?? 256;
    const windowSec = (HORIZONTAL_DIVISIONS * s.rt.timebaseMs) / 1000;
    acousticTelemetryMap.set(s.inst.instanceId, {
      mountedForkId: pickup?.forkId ?? null,
      frequencyHz: freqHz,
      periodMs: freqHz > 0 ? 1000 / freqHz : 0,
      envelope: s.rt.frozen ? s.rt.frozenEnvelope : (pickup?.envelope ?? 0),
      isVibrating: pickup?.isVibrating ?? false,
      cableConnected,
      micDistanceCm: Math.round((pickup?.distanceM ?? 0) * 100),
      signalStrengthPct: Math.round(((pickup?.amplitudeV ?? 0) / 2.0) * 100),
      timebaseMs: s.rt.timebaseMs,
      timebaseLocked: s.rt.timebaseLocked,
      verticalGainV: s.rt.verticalGainV,
      cyclesVisible: freqHz * windowSec,
      powerOn: s.rt.powerOn,
      frozen: s.rt.frozen,
      powerPluggedIn: s.rt.powerCordConnected,
      decayEnabled: globalActiveRack?.rt.decayEnabled ?? racks[0]?.rt.decayEnabled ?? true,
      muted: globalActiveRack?.rt.muted ?? racks[0]?.rt.muted ?? false,
      soundWaveVisible: boxes[0]?.rt.soundWaveVisible ?? true,
      strikeForceN:
        globalActiveRack?.rt.strikeForceN ?? racks[0]?.rt.strikeForceN,
      lastStrikeForceN:
        globalActiveRack?.rt.lastStrike?.forceN ??
        racks[0]?.rt.lastStrike?.forceN,
      lastStrikeForkCode:
        globalActiveRack?.rt.lastStrike?.forkCode ??
        racks[0]?.rt.lastStrike?.forkCode,
      lastStrikeAmplitudePct:
        globalActiveRack?.rt.lastStrike?.amplitudePct ??
        racks[0]?.rt.lastStrike?.amplitudePct,
      lastStrikeLoudnessDb:
        globalActiveRack?.rt.lastStrike?.loudnessDb ??
        racks[0]?.rt.lastStrike?.loudnessDb,
      lastStrikeDecaySec:
        globalActiveRack?.rt.lastStrike?.decayTauSec ??
        racks[0]?.rt.lastStrike?.decayTauSec,
      lastStrikeRingTimeSec:
        globalActiveRack?.rt.lastStrike?.ringTimeSec ??
        racks[0]?.rt.lastStrike?.ringTimeSec,
      floorOutletLidOpen: floorOutlet?.lidOpen ?? false,
    });
  }

  // Việc 6 (đợt sửa 3.8): phích tĩnh cũ trong ổ KHÔNG dùng nữa — phích
  // cắm nguồn của dao động kí giờ là vật kéo được (powerPlugGroup của
  // từng máy, xem updateScopePowerCable), nó thay thế vị trí này khi
  // ghim. Luôn ẩn phích tĩnh để không bị hai phích chồng nhau trong ổ.
  if (floorOutlet) {
    floorOutlet.build.plugGroup.visible = false;
    // Vòng sáng gợi ý ghim: chỉ hiện khi đang kéo phích tới gần ổ 3 chân.
    floorOutlet.build.snapRing.visible = scopes.some(
      (s) => s.rt.draggingPowerPlug && s.rt.powerPlugNearSocket,
    );
  }

  // Publish live telemetry for Racks, Boxes, Mallets, Mics, Cables
  const primaryScope = scopes[0];
  const primaryBox = boxes[0];
  const primaryRack = racks[0];
  const sharedCableConnected = scopeSignalSourceMap.size > 0;

  for (const r of racks) {
    const fId = r.rt.mountedForkId;
    const freqHz = fId ? ACOUSTIC_FORK_SPECS[fId].frequencyHz : 0;
    const tb = primaryScope?.rt.timebaseMs ?? LOCKED_TIMEBASE_MS;
    acousticTelemetryMap.set(r.inst.instanceId, {
      mountedForkId: fId,
      frequencyHz: freqHz,
      periodMs: freqHz > 0 ? 1000 / freqHz : 0,
      envelope: r.rt.vibrationEnvelope,
      isVibrating: r.rt.vibrationActive,
      cableConnected: sharedCableConnected,
      micDistanceCm: 0,
      signalStrengthPct: 100,
      timebaseMs: tb,
      timebaseLocked: primaryScope?.rt.timebaseLocked ?? true,
      verticalGainV: primaryScope?.rt.verticalGainV ?? 1.0,
      cyclesVisible: (freqHz * HORIZONTAL_DIVISIONS * tb) / 1000,
      powerOn: primaryScope?.rt.powerOn ?? true,
      frozen: primaryScope?.rt.frozen ?? false,
      decayEnabled: r.rt.decayEnabled,
      muted: r.rt.muted,
      soundWaveVisible: primaryBox?.rt.soundWaveVisible ?? true,
      strikeForceN: r.rt.strikeForceN,
      lastStrikeForceN: r.rt.lastStrike?.forceN,
      lastStrikeForkCode: r.rt.lastStrike?.forkCode,
      lastStrikeAmplitudePct: r.rt.lastStrike?.amplitudePct,
      lastStrikeLoudnessDb: r.rt.lastStrike?.loudnessDb,
      lastStrikeDecaySec: r.rt.lastStrike?.decayTauSec,
      lastStrikeRingTimeSec: r.rt.lastStrike?.ringTimeSec,
    });
  }

  for (const b of boxes) {
    const mounted = boxMountedMap.get(b.inst.instanceId);
    const fId = mounted?.forkId ?? null;
    const freqHz = fId ? ACOUSTIC_FORK_SPECS[fId].frequencyHz : 0;
    const tb = primaryScope?.rt.timebaseMs ?? LOCKED_TIMEBASE_MS;
    acousticTelemetryMap.set(b.inst.instanceId, {
      mountedForkId: fId,
      frequencyHz: freqHz,
      periodMs: freqHz > 0 ? 1000 / freqHz : 0,
      envelope: mounted?.rackEntry.rt.vibrationEnvelope ?? 0,
      isVibrating: mounted?.rackEntry.rt.vibrationActive ?? false,
      cableConnected: sharedCableConnected,
      micDistanceCm: 0,
      signalStrengthPct: 100,
      timebaseMs: tb,
      timebaseLocked: primaryScope?.rt.timebaseLocked ?? true,
      verticalGainV: primaryScope?.rt.verticalGainV ?? 1.0,
      cyclesVisible: (freqHz * HORIZONTAL_DIVISIONS * tb) / 1000,
      powerOn: primaryScope?.rt.powerOn ?? true,
      frozen: primaryScope?.rt.frozen ?? false,
      decayEnabled: mounted?.rackEntry.rt.decayEnabled ?? true,
      muted: mounted?.rackEntry.rt.muted ?? false,
      soundWaveVisible: b.rt.soundWaveVisible,
      strikeForceN: mounted?.rackEntry.rt.strikeForceN,
      lastStrikeForceN: mounted?.rackEntry.rt.lastStrike?.forceN,
      lastStrikeForkCode: mounted?.rackEntry.rt.lastStrike?.forkCode,
      lastStrikeAmplitudePct: mounted?.rackEntry.rt.lastStrike?.amplitudePct,
      lastStrikeLoudnessDb: mounted?.rackEntry.rt.lastStrike?.loudnessDb,
      lastStrikeDecaySec: mounted?.rackEntry.rt.lastStrike?.decayTauSec,
      lastStrikeRingTimeSec: mounted?.rackEntry.rt.lastStrike?.ringTimeSec,
    });
  }

  for (const m of mics) {
    const pickup = micPickupMap.get(m.inst.instanceId);
    const freqHz = pickup?.freqHz ?? 0;
    acousticTelemetryMap.set(m.inst.instanceId, {
      mountedForkId: pickup?.forkId ?? null,
      frequencyHz: freqHz,
      periodMs: freqHz > 0 ? 1000 / freqHz : 0,
      envelope: pickup?.envelope ?? 0,
      isVibrating: pickup?.isVibrating ?? false,
      cableConnected: Array.from(scopeSignalSourceMap.values()).includes(
        m.inst.instanceId,
      ),
      micDistanceCm: Math.round((pickup?.distanceM ?? 0) * 100),
      signalStrengthPct: Math.round(((pickup?.amplitudeV ?? 0) / 2.0) * 100),
      timebaseMs: primaryScope?.rt.timebaseMs ?? LOCKED_TIMEBASE_MS,
      timebaseLocked: primaryScope?.rt.timebaseLocked ?? true,
      verticalGainV: primaryScope?.rt.verticalGainV ?? 1.0,
      cyclesVisible: 0,
      powerOn: true,
      frozen: false,
      decayEnabled: primaryRack?.rt.decayEnabled ?? true,
      muted: primaryRack?.rt.muted ?? false,
      soundWaveVisible: primaryBox?.rt.soundWaveVisible ?? true,
    });
  }

  for (const c of cables) {
    const connected = Boolean(
      c.rt.connectedMicInstanceId && c.rt.connectedScopeInstanceId,
    );
    acousticTelemetryMap.set(c.inst.instanceId, {
      mountedForkId: primaryRack?.rt.mountedForkId ?? null,
      frequencyHz: primaryRack?.rt.mountedForkId
        ? ACOUSTIC_FORK_SPECS[primaryRack.rt.mountedForkId].frequencyHz
        : 0,
      periodMs: 0,
      envelope: primaryRack?.rt.vibrationEnvelope ?? 0,
      isVibrating: primaryRack?.rt.vibrationActive ?? false,
      cableConnected: connected,
      micDistanceCm: 0,
      signalStrengthPct: connected ? 100 : 0,
      timebaseMs: LOCKED_TIMEBASE_MS,
      timebaseLocked: true,
      verticalGainV: 1.0,
      cyclesVisible: 0,
      powerOn: true,
      frozen: false,
      decayEnabled: true,
      muted: false,
      soundWaveVisible: true,
    });
  }

  // Búa cao su chưa có telemetry riêng trước đây: công bố lực gõ + kết quả
  // lần gõ gần nhất để nhãn nổi / bảng điều khiển của búa hiển thị được.
  for (const m of mallets) {
    const rackRt = primaryRack?.rt ?? globalActiveRack?.rt;
    acousticTelemetryMap.set(m.inst.instanceId, {
      mountedForkId: rackRt?.mountedForkId ?? null,
      frequencyHz: rackRt?.mountedForkId
        ? ACOUSTIC_FORK_SPECS[rackRt.mountedForkId].frequencyHz
        : 0,
      periodMs: 0,
      envelope: rackRt?.vibrationEnvelope ?? 0,
      isVibrating: rackRt?.vibrationActive ?? false,
      cableConnected: sharedCableConnected,
      micDistanceCm: 0,
      signalStrengthPct: 100,
      timebaseMs: LOCKED_TIMEBASE_MS,
      timebaseLocked: true,
      verticalGainV: 1.0,
      cyclesVisible: 0,
      powerOn: primaryScope?.rt.powerOn ?? true,
      frozen: false,
      decayEnabled: rackRt?.decayEnabled ?? true,
      muted: rackRt?.muted ?? false,
      soundWaveVisible: primaryBox?.rt.soundWaveVisible ?? true,
      strikeForceN: rackRt?.strikeForceN,
      lastStrikeForceN: rackRt?.lastStrike?.forceN,
      lastStrikeForkCode: rackRt?.lastStrike?.forkCode,
      lastStrikeAmplitudePct: rackRt?.lastStrike?.amplitudePct,
      lastStrikeLoudnessDb: rackRt?.lastStrike?.loudnessDb,
      lastStrikeDecaySec: rackRt?.lastStrike?.decayTauSec,
      lastStrikeRingTimeSec: rackRt?.lastStrike?.ringTimeSec,
    });
  }

  return true;
}

// ============================================================================
// 14. FLOATING 3D LABEL BADGE HELPER
// ============================================================================

export function getAcousticEquipmentLabelInfo(
  inst: SceneInstance,
  arch: string,
): {
  readoutBadge: string;
  isDigitalScale: boolean;
  interactionHint: string;
} {
  const live = acousticTelemetryMap.get(inst.instanceId);

  switch (arch) {
    case 'acoustic-fork-rack': {
      const fId = live?.mountedForkId;
      const mountedTxt = fId
        ? `Đang lắp: ${ACOUSTIC_FORK_SPECS[fId].code} (${ACOUSTIC_FORK_SPECS[fId].frequencyHz} Hz)`
        : '4 âm thoa trên giá';
      const strikeTxt = live?.lastStrikeForceN
        ? ` · Gõ ${live.lastStrikeForceN} N → ${live.lastStrikeAmplitudePct}% · ~${live.lastStrikeLoudnessDb} dB · ngân ${live.lastStrikeRingTimeSec} s`
        : ` · Lực gõ ${live?.strikeForceN ?? ACOUSTIC_STRIKE_FORCE_DEFAULT_N} N`;
      return {
        readoutBadge: `Giá 4 âm thoa · ${mountedTxt}${strikeTxt}`,
        isDigitalScale: true,
        interactionHint:
          'Kéo trực tiếp 1 thanh âm thoa (C3/C4/C5/C6) sang lỗ giữa Hộp cộng hưởng · Kéo phần giá gỗ để di chuyển giá.',
      };
    }
    case 'acoustic-resonance-box': {
      const fId = live?.mountedForkId;
      const txt = fId
        ? `${ACOUSTIC_FORK_SPECS[fId].code} · ${ACOUSTIC_FORK_SPECS[fId].frequencyHz} Hz${live?.isVibrating ? ` · ${Math.round((live.envelope ?? 0) * 100)}%` : ''}`
        : 'Trống (Chờ lắp âm thoa)';
      return {
        readoutBadge: `Hộp cộng hưởng · ${txt}`,
        isDigitalScale: true,
        interactionHint:
          'Kéo âm thoa từ Giá 4 âm thoa thả vào lỗ giữa hộp · Dùng Búa cao su gõ vào nhánh âm thoa.',
      };
    }
    case 'acoustic-rubber-mallet':
      return {
        readoutBadge: `Búa cao su · Lực gõ ${live?.strikeForceN ?? ACOUSTIC_STRIKE_FORCE_DEFAULT_N} N${live?.lastStrikeForceN ? ` · Lần gõ gần nhất: ${live.lastStrikeForkCode} ${live.lastStrikeForceN} N · ${live.lastStrikeAmplitudePct}% · ~${live.lastStrikeLoudnessDb} dB · ngân ${live.lastStrikeRingTimeSec} s` : ''}`,
        isDigitalScale: false,
        interactionHint:
          'Kéo đầu búa cao su chạm vào nhánh âm thoa đang lắp (hoặc nhấp vào búa để vung gõ) · Nhập lực gõ 1–50 N trong bảng điều khiển: lực càng lớn biên độ càng to, âm càng lớn và ngân càng lâu · Kéo đế đen để dời giá búa.',
      };
    case 'acoustic-microphone':
      return {
        readoutBadge: `Micro thu âm · ${live?.cableConnected ? 'Đã nối BNC' : 'Chưa nối cáp'}${live && live.micDistanceCm > 0 ? ` · ${live.micDistanceCm} cm` : ''}`,
        isDigitalScale: true,
        interactionHint:
          'Kéo Micro đặt vào ngàm chữ U của Giá đỡ micro hoặc dời gần/xa Hộp cộng hưởng để khảo sát biên độ thu âm.',
      };
    case 'acoustic-mic-stand':
      return {
        readoutBadge: 'Giá đỡ micro · Ngàm chữ U',
        isDigitalScale: false,
        interactionHint:
          'Kéo Micro thu âm đặt lên đỉnh ngàm chữ U để cố định hướng thu · Kéo chân đế để dời cả bộ.',
      };
    case 'acoustic-oscilloscope': {
      // Màn hình chỉ sáng khi phích đã ghim VÀ nguồn đã bật — tần số chỉ
      // hiện khi màn hình đang sáng (đợt sửa 3.8).
      const screenLit =
        live?.powerPluggedIn !== false && live?.powerOn !== false;
      const fTxt =
        live && live.cableConnected && live.mountedForkId && screenLit
          ? `f=${live.frequencyHz}Hz · T=${live.periodMs.toFixed(2)}ms`
          : live?.powerPluggedIn === false
            ? 'CHƯA CẮM ĐIỆN'
            : live?.powerOn === false
              ? 'NGUỒN TẮT'
              : live?.cableConnected
                ? '0 V · Chờ gõ búa'
                : 'CH1: Chưa nối cáp';
      return {
        readoutBadge: `Dao động kí · ${fTxt}`,
        isDigitalScale: true,
        interactionHint:
          'Kéo xoay núm đỏ VOLTS/DIV & núm xanh TIME/DIV ngay trên máy · Nhấp màn hình CRT để Giữ sóng/Đo T · Màn hình CHỈ SÁNG khi phích cắm đã ghim vào ổ điện âm sàn VÀ nguồn đã bật: kéo phích cắm trắng dưới sàn tới ổ 3 chân tròn (mở nắp đồng trước) để cấp nguồn, rồi nhấp nút POWER đỏ (mặt trước) hoặc công tắc tròn (mặt sau) để bật/tắt nguồn — chưa ghim hoặc tắt nguồn thì màn hình tối hoàn toàn · Xoay máy ra sau để xem ổ cắm AC, cầu chì T 1A/0,4A 250V, bộ chọn điện áp, cổng TRIGGER/Z-AXIS/CH1 OUT, cọc GND và nhãn CAUTION.',
      };
    }
    case 'acoustic-bnc-cable':
      return {
        readoutBadge: live?.cableConnected
          ? 'Cáp BNC → CH1 INPUT · ĐÃ NỐI'
          : 'Cáp BNC → CH1 INPUT · CHƯA NỐI',
        isDigitalScale: true,
        interactionHint:
          'Tự động nối giữa Micro thu âm và cổng CH1 INPUT · Kéo đầu giắc xanh/lục để rút ra hoặc cắm lại.',
      };
    default:
      return {
        readoutBadge: 'Thiết bị âm học',
        isDigitalScale: false,
        interactionHint: '',
      };
  }
}
