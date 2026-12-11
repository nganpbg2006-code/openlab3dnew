import { ShotOutcome } from '../kieu-du-lieu/mo-phong';

export const PHYSICS_CONSTANTS = {
  ARROW_MASS_KG: 0.036, // 36 g carbon target arrow
  GRAVITY: 9.81, // m/s^2
  LAUNCH_ELEVATION_DEG: 4.0, // Default upward aim angle in degrees
  MIN_PITCH_DEG: -10,
  MAX_PITCH_DEG: 32,
  MIN_YAW_DEG: -25,
  MAX_YAW_DEG: 25,
  BOW_HEIGHT_M: 1.45, // Pivot height of arrow rest above ground
  BRACE_X_M: -0.22, // Undistorted bowstring X position relative to riser (X = 0)
  ARROW_LENGTH_M: 0.86, // Total arrow length
  TARGET_X_M: 18.0, // Distance to circular archery target
  TARGET_CENTER_Y_M: 1.45, // Center height of bullseye
  TARGET_RADIUS_M: 0.85, // Outer radius of target boss
  MAX_DRAW_CM: 60, // Max pull displacement 60 cm
  MIN_STIFFNESS_NM: 100,
  MAX_STIFFNESS_NM: 500,
  RECOIL_DURATION_S: 0.048, // Spring snap-back time
  SLOW_MOTION_SCALE: 0.16, // Time dilation factor when Slow-Motion is active
} as const;

export const LAUNCH_ANGLE_RAD =
  (PHYSICS_CONSTANTS.LAUNCH_ELEVATION_DEG * Math.PI) / 180;

export function computeDrawForceN(stiffnessNm: number, drawCm: number): number {
  const xM = drawCm / 100;
  return stiffnessNm * xM;
}

export function computeElasticPotentialJ(
  stiffnessNm: number,
  drawCm: number
): number {
  const xM = drawCm / 100;
  return 0.5 * stiffnessNm * xM * xM;
}

export function computeExitVelocityMs(
  stiffnessNm: number,
  drawCm: number
): number {
  const wt = computeElasticPotentialJ(stiffnessNm, drawCm);
  return Math.sqrt((2 * wt) / PHYSICS_CONSTANTS.ARROW_MASS_KG);
}

export function computeKineticEnergyJ(speedMs: number): number {
  return 0.5 * PHYSICS_CONSTANTS.ARROW_MASS_KG * speedMs * speedMs;
}

export function classifyTargetRing(radialOffsetM: number): string {
  const ratio = radialOffsetM / PHYSICS_CONSTANTS.TARGET_RADIUS_M;
  if (ratio <= 0.18) return 'Hồng tâm (10 điểm)';
  if (ratio <= 0.36) return 'Vòng vàng (9 điểm)';
  if (ratio <= 0.56) return 'Vòng đỏ (7–8 điểm)';
  if (ratio <= 0.78) return 'Vòng xanh (5–6 điểm)';
  return 'Vòng ngoài (1–4 điểm)';
}

export function computePenetrationCm(kineticEnergyJ: number): number {
  return Math.min(24, Math.max(3.5, 3.0 + kineticEnergyJ * 0.23));
}

export function createTargetOutcome(
  hitOffsetY: number,
  hitOffsetZ: number,
  impactSpeedMs: number,
  storedEnergyJ: number
): ShotOutcome {
  const ke = computeKineticEnergyJ(impactSpeedMs);
  const radialOffset = Math.hypot(hitOffsetY, hitOffsetZ);
  return {
    hitTarget: true,
    distanceM: PHYSICS_CONSTANTS.TARGET_X_M,
    maxSpeedMs: computeExitVelocityMsFromEnergy(storedEnergyJ),
    impactSpeedMs,
    storedEnergyJ,
    penetrationCm: computePenetrationCm(ke),
    targetRingLabel: classifyTargetRing(radialOffset),
    hitOffsetY,
    hitOffsetZ,
  };
}

export function createGroundOutcome(
  distanceM: number,
  impactSpeedMs: number,
  storedEnergyJ: number
): ShotOutcome {
  return {
    hitTarget: false,
    distanceM,
    maxSpeedMs: computeExitVelocityMsFromEnergy(storedEnergyJ),
    impactSpeedMs,
    storedEnergyJ,
    penetrationCm: 0,
    targetRingLabel: 'Chưa trúng bia (chạm cỏ)',
    hitOffsetY: 0,
    hitOffsetZ: 0,
  };
}

function computeExitVelocityMsFromEnergy(energyJ: number): number {
  return Math.sqrt((2 * Math.max(0, energyJ)) / PHYSICS_CONSTANTS.ARROW_MASS_KG);
}
