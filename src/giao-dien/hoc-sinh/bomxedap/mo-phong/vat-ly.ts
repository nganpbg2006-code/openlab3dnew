export type TireSizeId = 'small' | 'standard' | 'mtb';

export interface TirePreset {
  id: TireSizeId;
  label: string;
  shortLabel: string;
  volume: number; // Normalized to full cylinder stroke volume V0 = 1.0
  description: string;
}

export const TIRE_PRESETS: Record<TireSizeId, TirePreset> = {
  small: {
    id: 'small',
    label: 'Lốp xe đạp nhỏ',
    shortLabel: 'Lốp nhỏ (3V₀)',
    volume: 3.0,
    description: 'Thể tích nhỏ (3·V₀) — áp suất tăng nhanh sau mỗi nhịp bơm.',
  },
  standard: {
    id: 'standard',
    label: 'Lốp tiêu chuẩn',
    shortLabel: 'Tiêu chuẩn (5V₀)',
    volume: 5.0,
    description: 'Thể tích trung bình (5·V₀) — tăng xấp xỉ +0,19 atm mỗi nhịp bơm đầy.',
  },
  mtb: {
    id: 'mtb',
    label: 'Lốp địa hình lớn',
    shortLabel: 'Lốp lớn (8V₀)',
    volume: 8.0,
    description: 'Thể tích lớn (8·V₀) — cần nhiều nhịp bơm hơn để đạt cùng áp suất.',
  },
};

export const P0_ATM = 1.0; // Atmospheric pressure (atm)
export const ATM_TO_KPA = 101.325;
export const Y_MIN = 0.05; // Bottom dead space (5% of stroke)
export const Y_MAX = 1.0; // Top of stroke
export const P_WARN_ATM = 3.2; // Ideal/high pressure indicator threshold
export const P_MAX_SAFE = 4.0; // Safety overpressure lock threshold
const EPS_PRESSURE = 0.003;

export type PumpPhase =
  | 'idle'
  | 'intake'
  | 'compressing'
  | 'exhaust'
  | 'overpressure';

export interface PressureSample {
  t: number;
  pPump: number;
  pTire: number;
}

export interface SimulationState {
  yPiston: number; // [0.05, 1.0]
  vPiston: number; // units / second (+ up, - down)
  vPump: number; // normalized volume (= yPiston)
  nPump: number; // normalized moles in cylinder (p * V)
  pPump: number; // instant cylinder pressure (atm)
  vTire: number; // normalized tire volume
  nTire: number; // normalized moles in tire
  pTire: number; // tire pressure (atm)
  inletValveOpen: boolean;
  outletValveOpen: boolean;
  inletFlow: number; // instant airflow rate entering cylinder
  outletFlow: number; // instant airflow rate entering tire
  strokeCount: number;
  overpressured: boolean;
  phase: PumpPhase;
  tireSizeId: TireSizeId;
  timeElapsed: number;
  history: PressureSample[];
  // Internal cycle tracking
  _reachedHigh: boolean;
  _lastSampleTime: number;
}

export function createInitialState(
  tireSizeId: TireSizeId = 'standard'
): SimulationState {
  const vTire = TIRE_PRESETS[tireSizeId].volume;
  const yPiston = Y_MIN;
  const nPump = P0_ATM * yPiston;
  const nTire = P0_ATM * vTire;
  return {
    yPiston,
    vPiston: 0,
    vPump: yPiston,
    nPump,
    pPump: P0_ATM,
    vTire,
    nTire,
    pTire: P0_ATM,
    inletValveOpen: false,
    outletValveOpen: false,
    inletFlow: 0,
    outletFlow: 0,
    strokeCount: 0,
    overpressured: false,
    phase: 'idle',
    tireSizeId,
    timeElapsed: 0,
    history: [{ t: 0, pPump: P0_ATM, pTire: P0_ATM }],
    _reachedHigh: false,
    _lastSampleTime: 0,
  };
}

export function clampPistonY(y: number): number {
  return Math.max(Y_MIN, Math.min(Y_MAX, y));
}

/**
 * Advances the isothermal bicycle pump gas model for a single timestep.
 * Strictly enforces Boyle's law (p * V = n) in the cylinder and ideal gas
 * accumulation (p_tire = n_tire / V_tire) inside the constant-volume tire.
 */
export function stepPumpSimulation(
  state: SimulationState,
  targetY: number,
  dt: number
): SimulationState {
  const safeDt = Math.max(0.001, Math.min(dt, 0.1));
  const prevY = state.yPiston;
  let nextY = clampPistonY(targetY);

  // If overpressured, lock further downward pushing while still allowing upward pull or reset
  if (state.overpressured && nextY < prevY) {
    nextY = prevY;
  }

  const dy = nextY - prevY;
  const rawV = dy / safeDt;
  // Smooth velocity slightly when moving, snap cleanly to 0 when stationary
  const isMoving = Math.abs(dy) > 1e-5;
  const vPiston = isMoving ? rawV : 0;

  const vPump = nextY;
  let nPump = state.nPump;
  let nTire = state.nTire;
  let pPump = state.pPump;
  let pTire = state.pTire;
  let inletValveOpen = false;
  let outletValveOpen = false;
  let inletFlow = 0;
  let outletFlow = 0;
  let overpressured = state.overpressured;

  if (isMoving) {
    const pTemp = nPump / vPump;

    if (pTemp < P0_ATM - EPS_PRESSURE) {
      // Phase 1: Pulling piston up -> p_pump < p_0 -> inlet valve opens
      inletValveOpen = true;
      outletValveOpen = false;
      const prevNPump = nPump;
      pPump = P0_ATM;
      nPump = P0_ATM * vPump;
      inletFlow = Math.max(0, (nPump - prevNPump) / safeDt);
    } else if (pTemp > pTire + EPS_PRESSURE) {
      // Phase 2b: Pushing down & cylinder pressure exceeds tire pressure -> outlet valve opens
      inletValveOpen = false;
      outletValveOpen = true;
      let pEq = (nPump + nTire) / (vPump + state.vTire);
      if (pEq >= P_MAX_SAFE) {
        pEq = P_MAX_SAFE;
        overpressured = true;
      }
      const prevNTire = nTire;
      pPump = pEq;
      pTire = pEq;
      nPump = pEq * vPump;
      nTire = pEq * state.vTire;
      outletFlow = Math.max(0, (nTire - prevNTire) / safeDt);
    } else {
      // Phase 2a: Compressing trapped air before reaching p_tire (or releasing pressure slightly)
      inletValveOpen = false;
      outletValveOpen = false;
      pPump = pTemp;
    }
  } else {
    // Stationary mid-stroke: both one-way flap valves close, trapped air holds pressure
    inletValveOpen = false;
    outletValveOpen = false;
    pPump = nPump / vPump;
  }

  // Track complete pump cycles
  let reachedHigh = state._reachedHigh;
  let strokeCount = state.strokeCount;
  if (nextY >= 0.72) {
    reachedHigh = true;
  }
  if (reachedHigh && nextY <= 0.16 && outletValveOpen) {
    strokeCount += 1;
    reachedHigh = false;
  }

  let phase: PumpPhase = 'idle';
  if (overpressured) {
    phase = 'overpressure';
  } else if (inletValveOpen) {
    phase = 'intake';
  } else if (outletValveOpen) {
    phase = 'exhaust';
  } else if (isMoving && dy < 0) {
    phase = 'compressing';
  } else if (pPump > P0_ATM + 0.05) {
    phase = 'compressing';
  }

  const timeElapsed = state.timeElapsed + safeDt;
  let history = state.history;
  let lastSampleTime = state._lastSampleTime;

  // Record chart points smoothly when moving or at slow heartbeat intervals
  const sampleInterval = isMoving ? 0.06 : 0.45;
  if (timeElapsed - lastSampleTime >= sampleInterval) {
    const nextSample: PressureSample = {
      t: timeElapsed,
      pPump,
      pTire,
    };
    const maxPoints = 140;
    if (history.length >= maxPoints) {
      history = [...history.slice(history.length - maxPoints + 1), nextSample];
    } else {
      history = [...history, nextSample];
    }
    lastSampleTime = timeElapsed;
  }

  return {
    ...state,
    yPiston: nextY,
    vPiston,
    vPump,
    nPump,
    pPump,
    nTire,
    pTire,
    inletValveOpen,
    outletValveOpen,
    inletFlow,
    outletFlow,
    strokeCount,
    overpressured,
    phase,
    timeElapsed,
    history,
    _reachedHigh: reachedHigh,
    _lastSampleTime: lastSampleTime,
  };
}

export function formatAtm(atm: number): string {
  return atm.toFixed(2);
}

export function formatKpa(atm: number): string {
  return (atm * ATM_TO_KPA).toFixed(1);
}

export function getPressureLevel(
  pTire: number
): 'normal' | 'optimal' | 'danger' {
  if (pTire >= P_MAX_SAFE - 0.02) return 'danger';
  if (pTire >= P_WARN_ATM) return 'optimal';
  return 'normal';
}
