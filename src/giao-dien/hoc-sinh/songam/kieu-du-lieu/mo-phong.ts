export type SceneMode = 'ocean' | 'room';

export type WavePhase = 'idle' | 'outgoing' | 'returning' | 'completed';

export const SOUND_SPEED_SEA = 1500; // m/s in seawater (f > 20,000 Hz)
export const SOUND_SPEED_AIR = 340; // m/s in air at ~20°C
export const ECHO_TIME_THRESHOLD = 1 / 15; // ~0.0667 s
export const ECHO_DISTANCE_THRESHOLD = 11.35; // m (SGK KHTN 7)

export const SPEED_PRESETS = [0.1, 0.25, 0.5, 1, 2] as const;

export interface SimulationTelemetry {
  phase: WavePhase;
  /** Live stopwatch elapsed physical time (seconds) */
  elapsedTime: number;
  /** Total expected round-trip physical time (seconds) */
  totalTime: number;
  /** Exact depth (m) measured under the ship when pulse was fired or current depth */
  measuredDepth: number;
  /** Exact wall distance (m) measured in room scene */
  measuredDistance: number;
  /** Whether a distinct echo is heard in Scene 2 */
  hasEcho: boolean;
}
