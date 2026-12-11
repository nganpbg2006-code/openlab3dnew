import {
  LiftStatus,
  PHYSICS_CONSTANTS,
  SimulationDerived,
  SimulationParams,
} from '../kieu-du-lieu/mo-phong';

/**
 * Pure physics computation for Pascal's Law hydraulic press:
 * - p = F1 / S1 = F2 / S2
 * - F2 = F1 * (S2 / S1)
 * - Volume conservation: S1 * h1 = S2 * h2 => h2 = h1 * (S1 / S2)
 */
export function computeDerivedPhysics(
  params: SimulationParams,
  h1M: number,
): SimulationDerived {
  const { G, S1_CM2, S1_M2, H1_MAX_M } = PHYSICS_CONSTANTS;
  const clampedH1 = Math.max(0, Math.min(H1_MAX_M, h1M));

  const s1Cm2 = S1_CM2;
  const s2Cm2 = S1_CM2 * params.areaRatio;
  const s1M2 = S1_M2;
  const s2M2 = S1_M2 * params.areaRatio;

  const pLoadN = params.carMass * G;
  const pressurePa = params.f1 / s1M2;
  const pressureKpa = pressurePa / 1000;
  const f2N = pressurePa * s2M2;
  const fHandN = params.f1 / params.leverRatio;
  const f1EquilibriumN = pLoadN / params.areaRatio;

  const h2M = clampedH1 / params.areaRatio;
  const h1Cm = clampedH1 * 100;
  const h2Cm = h2M * 100;

  const tolerance = 5; // 5 N tolerance for balanced equilibrium detection
  let status: LiftStatus = 'insufficient';
  if (Math.abs(f2N - pLoadN) <= tolerance) {
    status = 'balanced';
  } else if (f2N > pLoadN) {
    status = 'lifting';
  }

  return {
    s1Cm2,
    s2Cm2,
    s1M2,
    s2M2,
    pLoadN,
    pressurePa,
    pressureKpa,
    f2N,
    fHandN,
    f1EquilibriumN,
    h1M: clampedH1,
    h2M,
    h1Cm,
    h2Cm,
    status,
    atTopStop: clampedH1 >= H1_MAX_M - 0.0005,
    atBottomStop: clampedH1 <= 0.0005,
  };
}

/**
 * Advances small piston stroke h1 (meters) over dt (seconds)
 * based on net force (F2 - P_load).
 */
export function stepPistonStroke(
  currentH1: number,
  params: SimulationParams,
  dt: number,
): { nextH1: number; velocityH1: number } {
  const { G, H1_MAX_M } = PHYSICS_CONSTANTS;
  const pLoadN = params.carMass * G;
  const f2N = params.f1 * params.areaRatio;
  const netForce = f2N - pLoadN;

  // Equilibrium zone (no drift)
  if (Math.abs(netForce) <= 5) {
    return { nextH1: currentH1, velocityH1: 0 };
  }

  // Convert net force into smooth educational stroke speed (m/s)
  // Normalized against load so motion feels physically weighted
  const normalizedDrive = Math.max(-1.6, Math.min(1.6, netForce / Math.max(pLoadN, 4000)));
  const maxSpeed = 0.24; // m/s
  const velocityH1 = normalizedDrive * maxSpeed;

  const rawNext = currentH1 + velocityH1 * dt;
  const nextH1 = Math.max(0, Math.min(H1_MAX_M, rawNext));
  const actualVel = dt > 0 ? (nextH1 - currentH1) / dt : 0;

  return { nextH1, velocityH1: actualVel };
}
