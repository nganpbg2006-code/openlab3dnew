export const TIRE_RIM_RADIUS = 0.90;
export const TIRE_INNER_SEAT_R = 0.95;
export const TIRE_WALL_THICKNESS = 0.085;
export const TIRE_GROUND_PAD_Y = 0.16;

export interface TireSliceProfile {
  rInner: number;
  rOuter: number;
  rMid: number;
  halfRadial: number;
  halfDepthZ: number;
  bottomWeight: number;
}

/**
 * Computes the physical radial & sidewall profile of the bicycle tire at wheel angle `phi`
 * for `inflation` in [0, 1] (0 = flat/deflated 1.00 atm, 1 = fully inflated & taut ~3.8-4.0 atm).
 * Engineered for unmistakable visual progression:
 *  - Flat (0): thin collapsed tube, visible sag folds, heavy bottom flat-spot squashed near rim, wide cheek bulge.
 *  - Full (1): 3x thicker plump circular tube, taut smooth contour, wheel lifted clearly off flat spot.
 */
export function computeTireProfileAtAngle(
  phi: number,
  inflation: number,
  pulse = 0
): TireSliceProfile {
  const inf = Math.max(0, Math.min(1, inflation));
  // Ease out slightly so even the first 1-2 pump strokes show immediate visible swelling
  const visualInf = Math.pow(inf, 0.82);
  const deflated = 1 - visualInf;

  // Bottom contact patch weight (peaks at phi = -PI/2 -> sin(phi) = -1)
  const sinPhi = Math.sin(phi);
  const bottomWeight = Math.pow(Math.max(0, -sinPhi), 3.6);

  // Pronounced deflated rubber sag/folds around the upper & side casing when flat; vanishes completely as pressure builds
  const wrinkleWave =
    0.5 +
    0.32 * Math.sin(phi * 6 + 0.5) +
    0.18 * Math.cos(phi * 11 - 0.8);
  const wrinkle = deflated * 0.082 * wrinkleWave * (1 - bottomWeight * 0.7);

  // Radial thickness swells dramatically from collapsed flat (0.24) to big plump full tire (0.82)
  const baseRadialThickness = 0.24 + visualInf * 0.58 + pulse * 0.042;

  // Flat-tire bottom squash: when deflated, weight pushes the rim almost down to the pad
  const flatSpotSquash = deflated * 0.165 * bottomWeight;

  const radialThickness = Math.max(
    0.075,
    baseRadialThickness - flatSpotSquash - wrinkle
  );

  const rInner = TIRE_INNER_SEAT_R;
  const rOuter = rInner + radialThickness;
  const rMid = (rInner + rOuter) * 0.5;
  const halfRadial = (rOuter - rInner) * 0.5;

  // Sidewall Z-depth: pinched thin around upper wheel when flat, flares wide at the squashed bottom footprint,
  // then rounds out into a fat, pressurized cylindrical tube when full
  const baseDepth = 0.15 + visualInf * 0.37 + pulse * 0.028;
  const bottomBulgeZ = deflated * 0.22 * bottomWeight;
  const halfDepthZ = baseDepth + bottomBulgeZ;

  return {
    rInner,
    rOuter,
    rMid,
    halfRadial,
    halfDepthZ,
    bottomWeight,
  };
}

/**
 * Exact Y world coordinate of the wheel center so the bottom of the tire
 * always rests flush on the laboratory contact pad as it lifts during inflation.
 */
export function computeWheelCenterY(inflation: number, pulse = 0): number {
  const bottomSlice = computeTireProfileAtAngle(-Math.PI / 2, inflation, pulse);
  return TIRE_GROUND_PAD_Y + bottomSlice.rOuter;
}

export function getInflationLabel(inflation: number, overpressured: boolean): string {
  if (overpressured) return 'Quá áp!';
  if (inflation < 0.12) return 'Xẹp thiếu hơi';
  if (inflation < 0.42) return 'Hơi non';
  if (inflation < 0.78) return 'Đang đầy dần';
  return 'Căng đầy';
}
