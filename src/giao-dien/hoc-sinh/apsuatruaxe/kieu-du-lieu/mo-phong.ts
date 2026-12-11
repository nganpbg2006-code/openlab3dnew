export type LiftStatus = 'insufficient' | 'balanced' | 'lifting';

export type CameraPreset = 'overview' | 'perspective25';

export interface SimulationParams {
  /** Force applied vertically onto the small piston F1 (N), range [0, 1000] */
  f1: number;
  /** Cross-sectional area ratio S2 / S1, range [5, 50] */
  areaRatio: number;
  /** Mass of the sedan on the lift (kg), range [500, 2500] */
  carMass: number;
  /** Lever mechanical advantage (1 = direct F1, 2 = lever arm per Fig 16.5) */
  leverRatio: 1 | 2;
  /** Visual magnification 3x for h2 lift so small lifts are clearly visible */
  visualMagnify3x: boolean;
  /** Show isotropic Pascal pressure vectors inside fluid */
  showPascalArrows: boolean;
  /** Show force vectors F1, F2, and weight P */
  showForceVectors: boolean;
  /** Show underground vertical cutaway cross-section (true) vs solid realistic garage floor (false) */
  showCutaway: boolean;
  /** Enable procedural hydraulic audio */
  soundEnabled: boolean;
}

export interface SimulationDerived {
  s1Cm2: number;
  s2Cm2: number;
  s1M2: number;
  s2M2: number;
  pLoadN: number;
  pressurePa: number;
  pressureKpa: number;
  f2N: number;
  fHandN: number;
  f1EquilibriumN: number;
  h1M: number;
  h2M: number;
  h1Cm: number;
  h2Cm: number;
  status: LiftStatus;
  atTopStop: boolean;
  atBottomStop: boolean;
}

export const PHYSICS_CONSTANTS = {
  G: 10, // m/s^2 (standard KHTN 8 convention)
  S1_CM2: 20, // cm^2
  S1_M2: 0.002, // m^2
  H1_MAX_M: 0.45, // 45 cm max downward stroke
  P_MAX_KPA: 1000, // Safety rating of hydraulic vessel
  DEFAULT_F1: 200,
  DEFAULT_AREA_RATIO: 25,
  DEFAULT_CAR_MASS: 1000,
} as const;
