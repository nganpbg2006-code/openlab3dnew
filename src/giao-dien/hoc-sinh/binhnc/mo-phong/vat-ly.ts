export const P0_KPA = 101.3;
export const INITIAL_WATER_FILL = 0.8;
export const SPIGOT_FILL_LEVEL = 0.14;
const EFFECTIVE_HEIGHT_METERS = 0.42; // 0.66 * 0.42m ≈ 0.277m -> p_nước ≈ 2.72 kPa -> p_khí_eq ≈ 98.58 kPa

export type FlowStatus =
  | 'closed'
  | 'flowing'
  | 'trickling_stopping'
  | 'blocked_vacuum'
  | 'empty';

export interface PhysicsState {
  holeOpen: boolean;
  tapOpen: boolean;
  showArrows: boolean;
  waterFill: number; // 0.14 .. 0.80 (initial 0.80)
  cupFill: number; // 0.0 .. 0.92
  airPressureKpa: number; // p_khí in kPa (101.30 when open, ~98.5-99 when sealed & balanced)
  waterPressureKpa: number; // p_nước at spigot level
  internalPressureKpa: number; // p_trong = p_khí + p_nước
  netPressureKpa: number; // p_trong - p0
  flowRate: number; // 0.0 .. 1.0 normalized stream strength
  airInflowRate: number; // 0.0 .. 1.0 air entering through top hole
  lockedAirMolesRatio: number; // tracks sealed air product P * V
  status: FlowStatus;
}

export function createInitialPhysicsState(): PhysicsState {
  const waterFill = INITIAL_WATER_FILL;
  const waterPressureKpa = computeWaterPressureKpa(waterFill);
  return {
    holeOpen: true,
    tapOpen: false,
    showArrows: true,
    waterFill,
    cupFill: 0.0,
    airPressureKpa: P0_KPA,
    waterPressureKpa,
    internalPressureKpa: P0_KPA + waterPressureKpa,
    netPressureKpa: waterPressureKpa,
    flowRate: 0,
    airInflowRate: 0,
    lockedAirMolesRatio: P0_KPA * (1 - waterFill),
    status: 'closed',
  };
}

export function computeWaterPressureKpa(waterFill: number): number {
  const heightFraction = Math.max(0, waterFill - SPIGOT_FILL_LEVEL);
  const hMeters = heightFraction * EFFECTIVE_HEIGHT_METERS;
  // ρ * g * h in kPa (water ρ = 1000 kg/m³, g = 9.81 m/s²)
  return (1000 * 9.81 * hMeters) / 1000;
}

export function setHoleOpenState(prev: PhysicsState, holeOpen: boolean): PhysicsState {
  if (prev.holeOpen === holeOpen) return prev;
  const headspace = Math.max(0.05, 1.0 - prev.waterFill);
  return {
    ...prev,
    holeOpen,
    // Lock current P * V at the moment the hole is sealed
    lockedAirMolesRatio: holeOpen ? P0_KPA * headspace : prev.airPressureKpa * headspace,
  };
}

export function stepPhysics(prev: PhysicsState, dt: number): PhysicsState {
  const clampedDt = Math.min(dt, 0.05);
  let { waterFill, cupFill, airPressureKpa, lockedAirMolesRatio } = prev;
  const { holeOpen, tapOpen } = prev;

  const hasWaterAboveSpigot = waterFill > SPIGOT_FILL_LEVEL + 0.002;
  const headspace = Math.max(0.05, 1.0 - waterFill);

  let airInflowRate = 0;

  if (holeOpen) {
    // Open vent hole: outside atmospheric air rapidly equalizes headspace pressure to p0
    const pressureDiff = P0_KPA - airPressureKpa;
    if (Math.abs(pressureDiff) > 0.005) {
      airPressureKpa += pressureDiff * (1 - Math.exp(-8.5 * clampedDt));
      if (Math.abs(P0_KPA - airPressureKpa) < 0.01) {
        airPressureKpa = P0_KPA;
      }
    } else {
      airPressureKpa = P0_KPA;
    }
    lockedAirMolesRatio = airPressureKpa * headspace;
  } else {
    // Sealed hole: Boyle's law P * V = const
    // Map tiny headspace expansion to observable ~1.5s trickle before equilibrium
    airPressureKpa = Math.min(P0_KPA, lockedAirMolesRatio / headspace);
  }

  let waterPressureKpa = computeWaterPressureKpa(waterFill);
  let internalPressureKpa = airPressureKpa + waterPressureKpa;
  let netPressureKpa = internalPressureKpa - P0_KPA;

  let flowRate = 0;

  if (tapOpen && hasWaterAboveSpigot) {
    if (holeOpen) {
      // Case 1: Hole OPEN + Tap OPEN -> continuous strong steady stream
      const driving = Math.max(0, netPressureKpa);
      const maxDriving = computeWaterPressureKpa(INITIAL_WATER_FILL);
      flowRate = Math.min(1, Math.sqrt(driving / maxDriving));

      // Drain over ~16 seconds for good visual observation
      const drainAmount = 0.042 * flowRate * clampedDt;
      const prevFill = waterFill;
      waterFill = Math.max(SPIGOT_FILL_LEVEL, waterFill - drainAmount);
      const actualDrained = prevFill - waterFill;

      // Cup receives water proportionally (full drain fills cup to ~92%)
      cupFill = Math.min(0.92, cupFill + actualDrained * (0.92 / (INITIAL_WATER_FILL - SPIGOT_FILL_LEVEL)));

      // Air bubbles / stream enter through the top hole to replace drained water
      airInflowRate = 0.4 + 0.6 * flowRate;
    } else {
      // Case 2: Hole SEALED + Tap OPEN -> brief ~1.5s trickle, then stops completely!
      if (netPressureKpa > 0.04) {
        const maxDriving = computeWaterPressureKpa(INITIAL_WATER_FILL);
        const rawRatio = Math.max(0, netPressureKpa / maxDriving);
        flowRate = Math.min(0.68, Math.sqrt(rawRatio) * 0.72);

        // We amplify the effective Boyle expansion rate slightly so the trickle takes ~1.5s
        // and shows a visible tiny meniscus drop (~0.7% of bottle height) before stopping.
        const drainAmount = 0.0085 * flowRate * clampedDt;
        const prevFill = waterFill;
        waterFill = Math.max(SPIGOT_FILL_LEVEL, waterFill - drainAmount);
        const actualDrained = prevFill - waterFill;
        cupFill = Math.min(0.92, cupFill + actualDrained * (0.92 / (INITIAL_WATER_FILL - SPIGOT_FILL_LEVEL)));

        // Recompute Boyle's law pressure with amplified expansion factor so equilibrium
        // (p_khí + p_nước = p0) is reached smoothly in ~1.5s
        const effectiveDeltaV = (prevFill - waterFill) * 3.1;
        const newHeadspace = Math.max(0.05, 1.0 - waterFill);
        lockedAirMolesRatio = airPressureKpa * (newHeadspace - effectiveDeltaV);
        airPressureKpa = Math.max(
          P0_KPA - computeWaterPressureKpa(waterFill) - 0.01,
          lockedAirMolesRatio / newHeadspace
        );
        lockedAirMolesRatio = airPressureKpa * newHeadspace;
      } else {
        // Equilibrium reached: p_khí + p_nước = p0
        airPressureKpa = P0_KPA - waterPressureKpa;
        lockedAirMolesRatio = airPressureKpa * (1.0 - waterFill);
        flowRate = 0;
      }
    }
  } else if (holeOpen && P0_KPA - prev.airPressureKpa > 0.08) {
    // Air rushing in to equalize vacuum even if tap is closed
    airInflowRate = Math.min(1, (P0_KPA - prev.airPressureKpa) / 1.5);
  }

  waterPressureKpa = computeWaterPressureKpa(waterFill);
  internalPressureKpa = airPressureKpa + waterPressureKpa;
  netPressureKpa = internalPressureKpa - P0_KPA;

  // Determine clear pedagogical status
  let status: FlowStatus = 'closed';
  if (!hasWaterAboveSpigot) {
    status = 'empty';
  } else if (!tapOpen) {
    status = 'closed';
  } else if (holeOpen) {
    status = 'flowing';
  } else if (flowRate > 0.05) {
    status = 'trickling_stopping';
  } else {
    status = 'blocked_vacuum';
  }

  return {
    ...prev,
    waterFill,
    cupFill,
    airPressureKpa,
    waterPressureKpa,
    internalPressureKpa,
    netPressureKpa,
    flowRate,
    airInflowRate,
    lockedAirMolesRatio,
    status,
  };
}

export function getStatusExplanation(state: PhysicsState): {
  title: string;
  explanation: string;
  tone: 'neutral' | 'flowing' | 'warning' | 'blocked';
} {
  switch (state.status) {
    case 'flowing':
      return {
        title: 'Nước đang chảy đều và mạnh',
        explanation:
          'Lỗ nhỏ trên nắp mở giúp không khí bên ngoài (p₀ = 101.3 kPa) tràn vào khoang trên, giữ áp suất khí trong bình luôn bằng p₀. Tại vòi: p_trong = p₀ + p_nước > p₀ nên nước bị đẩy chảy ra liên tục.',
        tone: 'flowing',
      };
    case 'trickling_stopping':
      return {
        title: 'Nước chảy yếu dần rồi ngừng...',
        explanation:
          'Lỗ nhỏ bị bịt kín nên không khí không vào được. Nước vừa thoát ra làm thể tích khoang khí tăng lên, khiến áp suất khí trong bình p_khí giảm nhanh xuống dưới p₀.',
        tone: 'warning',
      };
    case 'blocked_vacuum':
      return {
        title: 'Nước đã ngừng chảy hoàn toàn',
        explanation:
          'Áp suất khí trong bình giảm xuống ~' +
          state.airPressureKpa.toFixed(1) +
          ' kPa đến khi p_khí + p_nước = p₀. Áp suất khí quyển p₀ ngoài miệng vòi đẩy ngược giữ chặt cột nước lại.',
        tone: 'blocked',
      };
    case 'empty':
      return {
        title: 'Mực nước đã xuống ngang vòi',
        explanation:
          'Chiều cao cột nước phía trên vòi bằng 0 (p_nước = 0 kPa), nên p_trong = p₀. Nhấn "Châm đầy lại bình" để tiếp tục thí nghiệm.',
        tone: 'neutral',
      };
    case 'closed':
    default:
      return {
        title: 'Vòi nước đang đóng',
        explanation: state.holeOpen
          ? 'Lỗ nhỏ đang mở nên p_khí = p₀ = 101.3 kPa. Hãy mở vòi nước (hoặc bấm trực tiếp vào vòi trên mô hình 3D) để quan sát dòng chảy.'
          : 'Lỗ nhỏ đang bịt kín và vòi đang đóng. Hãy thử mở vòi nước để quan sát hiện tượng nước ngừng chảy chỉ sau 1–2 giây!',
        tone: 'neutral',
      };
  }
}
