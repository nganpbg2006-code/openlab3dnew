export type SimulationPhase = 'lifting' | 'ready' | 'falling' | 'impacting' | 'rested';

export type ProcessStep = 1 | 2 | 3 | 4;

export type CameraPreset = 'overview' | 'contact' | 'underground';

export interface SimulationConfig {
  targetHeight: number; // meters above pile top (1 - 10 m)
  massKg: number; // hammer mass in kg (500 - 3000 kg)
  slowMotion: boolean; // 0.25x speed when true
  autoDrive: boolean; // continuous Lift -> Drop -> Drive cycle
  showCrossSection: boolean; // geological front cutaway at Z = 0
  showLabels: boolean; // 3D Vietnamese annotations
  soundEnabled: boolean; // Web Audio API impact & winch sounds
}

export interface TelemetryFrame {
  phase: SimulationPhase;
  activeStep: ProcessStep;
  currentHeight: number; // m above current pile top
  velocity: number; // m/s
  wtJoules: number; // Potential energy (J)
  wdJoules: number; // Kinetic energy (J)
  wTotalJoules: number; // Mechanical energy (J)
  wScaleMaxJoules: number; // Reference max energy for bar scaling (J)
  sunkCm: number; // Total sunken depth (cm)
  lastDeltaCm: number; // Sinking delta from last strike (cm)
  strikeCount: number; // Number of hammer strikes on current pile
  pileMaxed: boolean; // True if pile reached max depth
}

export interface ProjectedLabel {
  id: 'hammer' | 'pile' | 'ground' | 'height';
  x: number;
  y: number;
  visible: boolean;
  dynamicText?: string;
}

export type LabelProjectionMap = Record<ProjectedLabel['id'], ProjectedLabel>;

// Physical & geometric constants (1 Three.js unit = 1 meter)
export const PHYSICS = {
  G: 10, // m/s^2 as specified in textbook curriculum
  SOIL_RESISTANCE_N: 500_000, // 500 kN average soil resistance -> Δs = W / F_soil
  PILE_TOTAL_LENGTH: 5.0, // meters
  PILE_INITIAL_EMBED: 1.5, // meters embedded initially (top starts at Y = +3.5 m)
  PILE_MAX_EXTRA_SINK: 2.5, // max additional sinking in meters (250 cm)
  PILE_RADIUS: 0.25, // meters
  HAMMER_HEIGHT: 1.35, // meters
  HAMMER_WIDTH: 0.92, // meters
  LIFT_SPEED_MPS: 3.4, // winch lifting velocity (m/s)
  IMPACT_DURATION_S: 0.36, // driving stroke duration in real-time seconds
  SLOW_MO_FACTOR: 0.25, // 0.25x playback speed
  MIN_HEIGHT: 1,
  MAX_HEIGHT: 10,
  MIN_MASS: 500,
  MAX_MASS: 3000,
} as const;

export const INITIAL_PILE_TOP_Y = PHYSICS.PILE_TOTAL_LENGTH - PHYSICS.PILE_INITIAL_EMBED; // 3.5 m
