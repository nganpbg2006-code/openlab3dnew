export type SimulationPhase = 'aiming' | 'recoiling' | 'flying' | 'landed';

export type CameraPreset = 'overview' | 'aim' | 'bow' | 'follow' | 'target';

export interface ShotOutcome {
  hitTarget: boolean;
  distanceM: number;
  maxSpeedMs: number;
  impactSpeedMs: number;
  storedEnergyJ: number;
  penetrationCm: number;
  targetRingLabel: string;
  hitOffsetY: number;
  hitOffsetZ: number;
}

export interface PhysicsTelemetry {
  phase: SimulationPhase;
  drawCm: number; // Current bowstring deformation x in cm (0 - 60)
  stiffnessNm: number; // Equivalent bow stiffness k in N/m (100 - 500)
  aimPitchDeg: number; // Vertical aim angle (-5 to +24 deg)
  aimYawDeg: number; // Horizontal aim angle (-25 to +25 deg)
  forceN: number; // Restoring / draw force F = k * x in N
  potentialEnergyJ: number; // Wt = 0.5 * k * x^2
  kineticEnergyJ: number; // Wd = 0.5 * m * v^2
  initialEnergyJ: number; // Energy stored at moment of release
  velocityMs: number; // Current or launch speed v in m/s
  distanceM: number; // Horizontal flight distance from bow (0 - 30+ m)
  heightM: number; // Current arrow height above ground
  outcome: ShotOutcome | null;
}

export interface SimulationSettings {
  showGhostReference: boolean;
  slowMotion: boolean;
  soundEnabled: boolean;
  cameraPreset: CameraPreset;
}
