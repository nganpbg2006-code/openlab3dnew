export const P_ATM_KPA = 101.3;
export const V_TOTAL_ML = 1000;
export const INITIAL_WATER_RATIO = 0.65;
export const PUMP_STROKE_VOL_ML = 155;
export const MAX_PRESSURE_KPA = 340;
export const MIN_SPRAY_DELTA_KPA = 0.8;

export type NozzleStatusCode =
  | 'closed'
  | 'spraying_strong'
  | 'spraying_medium'
  | 'spraying_weak'
  | 'no_pressure'
  | 'empty_air_hiss'
  | 'empty';

export interface SimulationState {
  /** Normalized piston position: 0 = pushed fully down, 1 = pulled fully up */
  pistonNorm: number;
  /** Target piston position when driven by UI or drag */
  pistonTargetNorm: number;
  /** True while user is dragging the 3D pump handle directly */
  isDraggingPump: boolean;
  /** Automated single-stroke pump phase: 'idle' | 'lifting' | 'pushing' */
  autoPumpPhase: 'idle' | 'lifting' | 'pushing';
  /** Continuous auto-pumping toggle */
  continuousPump: boolean;
  /** Valve open via 3D trigger hold */
  isTriggerHeld3D: boolean;
  /** Valve open via UI hold button */
  isValveButtonHeld: boolean;
  /** Valve locked open via UI switch */
  isValveLockedOpen: boolean;
  /** Water fill ratio (0 to 1, starts at 0.65) */
  waterRatio: number;
  /** Internal air pressure in kPa */
  pressureKpa: number;
  /** Ideal gas constant * moles * T = P_kpa * V_air_ml */
  airAmountNrt: number;
  /** Normalized air trapped in cylinder during current stroke */
  cylinderAirAmount: number;
  /** Last pump injection intensity (0..1) for particle burst visuals */
  pumpPulse: number;
  /** Last pump intake intensity (0..1) */
  intakePulse: number;
  /** Current water/spray flow intensity (0..1) */
  sprayIntensity: number;
  /** Current nozzle status code */
  nozzleStatus: NozzleStatusCode;
  /** True when user attempted to spray with insufficient pressure */
  triedSprayWithoutPressure: boolean;
  /** Total pump strokes completed */
  pumpCount: number;
}

export function createInitialSimulationState(): SimulationState {
  const waterVol = V_TOTAL_ML * INITIAL_WATER_RATIO;
  const airVol = V_TOTAL_ML - waterVol;
  return {
    pistonNorm: 0.15,
    pistonTargetNorm: 0.15,
    isDraggingPump: false,
    autoPumpPhase: 'idle',
    continuousPump: false,
    isTriggerHeld3D: false,
    isValveButtonHeld: false,
    isValveLockedOpen: false,
    waterRatio: INITIAL_WATER_RATIO,
    pressureKpa: P_ATM_KPA,
    airAmountNrt: P_ATM_KPA * airVol,
    cylinderAirAmount: 0,
    pumpPulse: 0,
    intakePulse: 0,
    sprayIntensity: 0,
    nozzleStatus: 'closed',
    triedSprayWithoutPressure: false,
    pumpCount: 0,
  };
}

export function isValveOpen(state: SimulationState): boolean {
  return state.isTriggerHeld3D || state.isValveButtonHeld || state.isValveLockedOpen;
}

export function resetSimulationState(state: SimulationState): void {
  const fresh = createInitialSimulationState();
  Object.assign(state, fresh);
}

/**
 * Advances simulation physics by `dt` seconds (clamped for stability).
 */
export function stepSimulation(state: SimulationState, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  const prevPiston = state.pistonNorm;

  // Decay visual pulses
  state.pumpPulse = Math.max(0, state.pumpPulse - dt * 2.8);
  state.intakePulse = Math.max(0, state.intakePulse - dt * 3.0);

  // 1. Handle pump motion (manual drag vs auto single stroke vs continuous pump)
  if (!state.isDraggingPump) {
    if (state.autoPumpPhase === 'idle' && state.continuousPump) {
      state.autoPumpPhase = state.pistonNorm > 0.85 ? 'pushing' : 'lifting';
    }

    if (state.autoPumpPhase === 'lifting') {
      state.pistonTargetNorm = 1.0;
      const liftSpeed = 2.5;
      state.pistonNorm = Math.min(1.0, state.pistonNorm + liftSpeed * dt);
      if (state.pistonNorm >= 0.995) {
        state.pistonNorm = 1.0;
        state.autoPumpPhase = 'pushing';
      }
    } else if (state.autoPumpPhase === 'pushing') {
      state.pistonTargetNorm = 0.04;
      const pushSpeed = 3.1;
      state.pistonNorm = Math.max(0.04, state.pistonNorm - pushSpeed * dt);
      if (state.pistonNorm <= 0.045) {
        state.pistonNorm = 0.04;
        state.pumpCount += 1;
        state.autoPumpPhase = state.continuousPump ? 'lifting' : 'idle';
      }
    } else {
      // Smoothly settle toward target when idle
      state.pistonNorm += (state.pistonTargetNorm - state.pistonNorm) * Math.min(1, dt * 14);
    }
  }

  // 2. Gas compression / intake based on piston delta
  const deltaPiston = state.pistonNorm - prevPiston;
  const airVolMl = Math.max(80, V_TOTAL_ML * (1 - state.waterRatio));

  if (deltaPiston > 0.0005) {
    // Pulling UP: cylinder draws outside air at atmospheric pressure
    state.cylinderAirAmount = Math.min(
      PUMP_STROKE_VOL_ML * P_ATM_KPA,
      state.cylinderAirAmount + deltaPiston * PUMP_STROKE_VOL_ML * P_ATM_KPA * 1.15
    );
    state.intakePulse = Math.min(1, state.intakePulse + deltaPiston * 4.5);
  } else if (deltaPiston < -0.0005) {
    // Pushing DOWN: inject compressed air into the bottle chamber
    const strokeFraction = -deltaPiston;
    const injectedNrt = strokeFraction * PUMP_STROKE_VOL_ML * P_ATM_KPA * 1.08;
    const maxNrt = MAX_PRESSURE_KPA * airVolMl;
    if (state.airAmountNrt < maxNrt) {
      state.airAmountNrt = Math.min(maxNrt, state.airAmountNrt + injectedNrt);
      state.pumpPulse = Math.min(1, state.pumpPulse + strokeFraction * 6.5);
    }
    state.cylinderAirAmount = Math.max(0, state.cylinderAirAmount - injectedNrt);
  }

  // Recompute internal pressure from Boyle's law
  state.pressureKpa = state.airAmountNrt / airVolMl;

  // 3. Handle valve opening & water outflow
  const valveOpen = isValveOpen(state);
  const deltaP = state.pressureKpa - P_ATM_KPA;

  if (valveOpen) {
    if (state.waterRatio > 0.01) {
      if (deltaP > MIN_SPRAY_DELTA_KPA) {
        state.triedSprayWithoutPressure = false;
        // Bernoulli-inspired flow rate: Q ~ sqrt(deltaP)
        const maxDelta = MAX_PRESSURE_KPA - P_ATM_KPA;
        const normalizedDelta = Math.min(1, deltaP / (maxDelta * 0.78));
        state.sprayIntensity = 0.15 + 0.85 * Math.sqrt(normalizedDelta);

        // Outflow volume per second (mL/s): ~15 mL/s at low deltaP up to ~72 mL/s at high deltaP
        const flowMlPerSec = 14 + 62 * Math.sqrt(normalizedDelta);
        const drainedVolMl = flowMlPerSec * dt;
        const newWaterVolMl = Math.max(0, state.waterRatio * V_TOTAL_ML - drainedVolMl);
        state.waterRatio = newWaterVolMl / V_TOTAL_ML;

        // Air expands isothermally as water leaves -> pressure drops!
        const newAirVolMl = V_TOTAL_ML - newWaterVolMl;
        state.pressureKpa = state.airAmountNrt / newAirVolMl;

        if (state.sprayIntensity > 0.65) {
          state.nozzleStatus = 'spraying_strong';
        } else if (state.sprayIntensity > 0.32) {
          state.nozzleStatus = 'spraying_medium';
        } else {
          state.nozzleStatus = 'spraying_weak';
        }
      } else {
        // Valve open, water exists, but pressure <= p0
        state.sprayIntensity = 0;
        state.nozzleStatus = 'no_pressure';
        state.triedSprayWithoutPressure = true;
      }
    } else {
      // Bottle is empty of water
      state.waterRatio = 0;
      if (deltaP > MIN_SPRAY_DELTA_KPA) {
        // Remaining compressed air vents out
        const ventNrt = Math.min(state.airAmountNrt - P_ATM_KPA * V_TOTAL_ML, 28000 * dt);
        state.airAmountNrt = Math.max(P_ATM_KPA * V_TOTAL_ML, state.airAmountNrt - ventNrt);
        state.pressureKpa = state.airAmountNrt / V_TOTAL_ML;
        state.sprayIntensity = Math.min(0.4, (deltaP / 120) * 0.4);
        state.nozzleStatus = 'empty_air_hiss';
      } else {
        state.sprayIntensity = 0;
        state.nozzleStatus = 'empty';
      }
    }
  } else {
    state.sprayIntensity = 0;
    state.triedSprayWithoutPressure = false;
    state.nozzleStatus = 'closed';
  }
}

export function getNozzleStatusLabel(status: NozzleStatusCode): string {
  switch (status) {
    case 'closed':
      return 'Đang khóa van';
    case 'spraying_strong':
      return 'Đang phun tia mạnh';
    case 'spraying_medium':
      return 'Đang phun ổn định';
    case 'spraying_weak':
      return 'Đang phun yếu dần';
    case 'no_pressure':
      return 'Không phun (thiếu áp suất)';
    case 'empty_air_hiss':
      return 'Hết nước (đang xì khí)';
    case 'empty':
      return 'Đã hết nước';
  }
}

export function getContextualExplanation(state: SimulationState): string {
  const deltaP = state.pressureKpa - P_ATM_KPA;
  const valveOpen = isValveOpen(state);

  if (state.waterRatio <= 0.01) {
    return 'Nước trong bình đã phun hết. Nhấn "Châm đầy nước & Xả áp" để thực hiện lại thí nghiệm.';
  }

  if (valveOpen && deltaP <= MIN_SPRAY_DELTA_KPA) {
    return 'Áp suất trong bình bằng áp suất khí quyển (p_khí = p₀) nên không đủ lực đẩy nước lên ống. Hãy bơm thêm không khí vào bình!';
  }

  if (valveOpen && deltaP > MIN_SPRAY_DELTA_KPA) {
    if (deltaP > 90) {
      return 'Áp suất khí nén lớn hơn hẳn p₀ ép mạnh xuống mặt thoáng, đẩy nước dâng qua ống dẫn và phun thành tia xa. Khi nước giảm, khoang khí giãn ra làm áp suất giảm dần.';
    }
    return 'Áp suất khí trong bình đang giảm dần khi nước thoát ra ngoài (thể tích khoang khí tăng). Hãy bơm thêm khí để duy trì tia phun mạnh!';
  }

  if (state.continuousPump || state.autoPumpPhase !== 'idle' || state.isDraggingPump) {
    if (state.pistonNorm > 0.65 && state.intakePulse > 0.1) {
      return 'Kéo tay bơm lên giúp pit-tông đi lên, hút thêm không khí từ bên ngoài vào đầy ống xi lanh.';
    }
    return 'Ấn pit-tông xuống nén không khí từ ống xi lanh qua van một chiều vào khoang khí, làm p_khí tăng lên vượt p₀ và ép xuống mặt nước.';
  }

  if (state.pressureKpa >= MAX_PRESSURE_KPA - 5) {
    return 'Áp suất khí nén đã đạt mức cao an toàn. Hãy nhấn giữ cò hoặc bật "Mở van phun" để quan sát tia nước phun mạnh!';
  }

  if (deltaP > 5) {
    return `Trong bình đang có khí nén với p_khí > p₀ (+${deltaP.toFixed(1)} kPa) ép lên mặt nước. Nhấn giữ cò bóp hoặc bật "Mở van phun" để phun nước.`;
  }

  return 'Ban đầu áp suất khí trong bình bằng áp suất khí quyển (p₀ = 101.3 kPa). Hãy kéo/ấn tay bơm hoặc bấm "Bơm khí" để nén thêm không khí vào bình.';
}
