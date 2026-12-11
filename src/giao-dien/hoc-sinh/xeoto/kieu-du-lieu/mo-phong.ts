export type ViewZone = 'overview' | 'engine' | 'catalyst';

export type GasStreamFilter = 'all' | 'co' | 'nox';

export type PlaybackStatus = 'initial' | 'playing' | 'paused';

export type CarDisplayMode = 'solid' | 'xray' | 'hidden';

export type NarrationChapterId = 'overview' | 'engine' | 'why' | 'catalyst' | 'nox';

export interface SimulationState {
  zone: ViewZone;
  playbackStatus: PlaybackStatus;
  gasStream: GasStreamFilter;
  carMode: CarDisplayMode;
  showCutaway: boolean;
  showShell: boolean;
  showLabels: boolean;
  showArrows: boolean;
  engineRpm: number; // 1000 .. 4500 RPM
  oxygenLevel: number; // 0 .. 100 (0 = Thiếu O2 / Nhiều CO, 100 = Đủ O2 / Ít CO)
  engineSoundEnabled: boolean;
  uiSoundEnabled: boolean;
}

export interface LabelAnchorConfig {
  id: string;
  text: string;
  subtext?: string;
  tone: 'neutral' | 'engine' | 'catalyst' | 'co' | 'co2' | 'nox' | 'n2';
  clickable?: boolean;
}
