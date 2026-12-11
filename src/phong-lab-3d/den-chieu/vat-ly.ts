export type BeamType = 'parallel' | 'converging' | 'diverging';

export const OPTICS = {
  /** Focal length of the converging glass lens (cm) */
  FOCAL_LENGTH_CM: 4.0,
  /** Minimum distance from LED bulb to lens (cm) — diverging limit */
  D_MIN_CM: 2.2,
  /** Maximum distance from LED bulb to lens (cm) — converging limit */
  D_MAX_CM: 7.2,
  /** Tolerance around d = f considered parallel (cm) */
  PARALLEL_TOLERANCE_CM: 0.08,
  /** Magnetic snap zone when user drags near d = f (cm) */
  SNAP_ZONE_CM: 0.16,
  /** Lamp barrel length (cm) */
  BARREL_LENGTH_CM: 15.0,
  /** Lamp barrel outer radius (cm) */
  BARREL_RADIUS_CM: 2.0,
  /** Clear optical aperture radius at the front lens (cm) */
  LENS_APERTURE_RADIUS_CM: 1.58,
  /** Optical axis height above the bench surface (cm) */
  OPTICAL_AXIS_Y_CM: 6.2,
  /** Length of the simulated beam along +X from the lens plane (cm) */
  BEAM_LENGTH_CM: 28.0,
  /** Minimum physical waist radius at focal convergence (due to finite LED die) */
  MIN_WAIST_RADIUS_CM: 0.12,
} as const;

export const BEAM_PRESETS: Record<BeamType, { d: number; shortLabel: string; fullTitle: string }> = {
  parallel: {
    d: 4.0,
    shortLabel: 'a) Song song',
    fullTitle: 'a) Chùm sáng song song',
  },
  converging: {
    d: 5.6,
    shortLabel: 'b) Hội tụ',
    fullTitle: 'b) Chùm sáng hội tụ',
  },
  diverging: {
    d: 2.8,
    shortLabel: 'c) Phân kì',
    fullTitle: 'c) Chùm sáng phân kì',
  },
};

export interface OpticalState {
  /** Distance from LED bulb to converging lens (cm) */
  d: number;
  /** Beam regime classification */
  beamType: BeamType;
  /** Title shown in the HUD */
  title: string;
  /** Comparison formula string (d = f, d > f, d < f) */
  comparison: string;
  /** Concise Vietnamese physical explanation */
  explanation: string;
  /**
   * Distance from lens (x = 0) to convergence point (cm), positive when converging,
   * negative (virtual image behind lens) when diverging, null when parallel.
   */
  convergenceDistance: number | null;
  /** Slope factor k = (1/d - 1/f). Radial height at x is r(x) = r0 * (1 + k * x) */
  slopeFactor: number;
}

export function clampBulbDistance(d: number): number {
  return Math.max(OPTICS.D_MIN_CM, Math.min(OPTICS.D_MAX_CM, d));
}

export function applyFocalSnap(d: number): number {
  const clamped = clampBulbDistance(d);
  if (Math.abs(clamped - OPTICS.FOCAL_LENGTH_CM) <= OPTICS.SNAP_ZONE_CM) {
    return OPTICS.FOCAL_LENGTH_CM;
  }
  return clamped;
}

export function computeOpticalState(rawD: number): OpticalState {
  const d = clampBulbDistance(rawD);
  const f = OPTICS.FOCAL_LENGTH_CM;
  const diff = d - f;

  if (Math.abs(diff) <= OPTICS.PARALLEL_TOLERANCE_CM) {
    return {
      d,
      beamType: 'parallel',
      title: 'a) Chùm sáng song song',
      comparison: 'd = f',
      explanation:
        'Bóng đèn nằm đúng tại tiêu điểm F của thấu kính hội tụ. Các tia sáng ló ra song song nhau, tạo dải sáng có bề rộng không đổi.',
      convergenceDistance: null,
      slopeFactor: 0,
    };
  }

  const slopeFactor = 1 / d - 1 / f;
  const dPrime = (d * f) / (d - f);

  if (diff > 0) {
    const focusNote =
      dPrime <= OPTICS.BEAM_LENGTH_CM
        ? `Chùm sáng thu hẹp dần, giao nhau tại điểm hội tụ cách thấu kính ${dPrime.toFixed(1)} cm rồi loe rộng trở lại.`
        : 'Bóng đèn nằm ngoài tiêu điểm F nên chùm sáng thu hẹp dần và hội tụ tại một điểm ở xa phía trước thấu kính.';
    return {
      d,
      beamType: 'converging',
      title: 'b) Chùm sáng hội tụ',
      comparison: 'd > f',
      explanation: focusNote,
      convergenceDistance: dPrime,
      slopeFactor,
    };
  }

  return {
    d,
    beamType: 'diverging',
    title: 'c) Chùm sáng phân kì',
    comparison: 'd < f',
    explanation:
      'Bóng đèn nằm gần thấu kính hơn tiêu điểm F. Các tia sáng ló ra loe rộng dần ngay khi rời khỏi thấu kính.',
    convergenceDistance: dPrime,
    slopeFactor,
  };
}

/**
 * Signed radial position of a marginal ray starting at height r0 at the lens (x = 0).
 * For converging beams, sign flips cleanly after x = d' (ray crossover).
 */
export function rayHeightAt(x: number, r0: number, slopeFactor: number): number {
  return r0 * (1 + slopeFactor * x);
}

/**
 * Physical volumetric envelope radius at distance x >= 0 from the lens.
 * Smoothly enforces a small physical waist near convergence so the beam never pinches to zero pixels.
 */
export function beamEnvelopeRadiusAt(x: number, slopeFactor: number): number {
  const ideal = Math.abs(OPTICS.LENS_APERTURE_RADIUS_CM * (1 + slopeFactor * x));
  const waist = OPTICS.MIN_WAIST_RADIUS_CM;
  return Math.sqrt(ideal * ideal + waist * waist) - waist * 0.15;
}
