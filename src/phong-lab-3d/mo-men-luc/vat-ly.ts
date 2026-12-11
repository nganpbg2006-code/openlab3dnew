import { ASSUMED_DEFAULTS, BEAM_HOLE_MAP, BEAM_HOLES } from './dac-ta';
import {
  MomentWeightPlacement,
  SystemPhysicsSummary,
  TorqueCalculationItem,
} from './dac-ta';

const HOLE_MAP = new Map(BEAM_HOLES.map((h) => [h.id, h]));

export function normalizeMomentWeights(
  items: MomentWeightPlacement[],
): MomentWeightPlacement[] {
  const countPerStandHole = new Map<string, number>();
  const countPerDynamometer = new Map<string, number>();
  return items.map((item) => {
    if (item.isAttached && item.holeId) {
      const hole = BEAM_HOLE_MAP.get(item.holeId);
      const key = `${item.attachedStandInstanceId ?? '__default__'}::${item.holeId}`;
      const stackIdx = countPerStandHole.get(key) ?? 0;
      countPerStandHole.set(key, stackIdx + 1);
      return {
        ...item,
        xFromPivotMeters: hole ? hole.xFromPivotMeters : 0,
        stackIndex: stackIdx,
        attachedDynamometerInstanceId: null,
        dynStackIndex: 0,
        freeWorldPosition: null,
        attachedBalanceInstanceId: null,
        attachedRobervalBalanceId: null,
        attachedRobervalPanSide: null,
      };
    }
    if (item.attachedDynamometerInstanceId) {
      const dynId = item.attachedDynamometerInstanceId;
      const dynStackIdx = countPerDynamometer.get(dynId) ?? 0;
      countPerDynamometer.set(dynId, dynStackIdx + 1);
      return {
        ...item,
        holeId: null,
        isAttached: false,
        attachedStandInstanceId: null,
        xFromPivotMeters: 0,
        stackIndex: 0,
        attachedDynamometerInstanceId: dynId,
        dynStackIndex: dynStackIdx,
        freeWorldPosition: null,
        attachedBalanceInstanceId: null,
        attachedRobervalBalanceId: null,
        attachedRobervalPanSide: null,
      };
    }
    if (item.attachedBalanceInstanceId) {
      return {
        ...item,
        holeId: null,
        isAttached: false,
        attachedStandInstanceId: null,
        xFromPivotMeters: 0,
        stackIndex: 0,
        attachedDynamometerInstanceId: null,
        dynStackIndex: 0,
        freeWorldPosition: null,
        attachedBalanceInstanceId: item.attachedBalanceInstanceId,
        attachedRobervalBalanceId: null,
        attachedRobervalPanSide: null,
      };
    }
    if (
      item.attachedRobervalBalanceId &&
      (item.attachedRobervalPanSide === 'left' ||
        item.attachedRobervalPanSide === 'right')
    ) {
      return {
        ...item,
        holeId: null,
        isAttached: false,
        attachedStandInstanceId: null,
        xFromPivotMeters: 0,
        stackIndex: 0,
        attachedDynamometerInstanceId: null,
        dynStackIndex: 0,
        freeWorldPosition: null,
        attachedBalanceInstanceId: null,
        attachedRobervalBalanceId: item.attachedRobervalBalanceId,
        attachedRobervalPanSide: item.attachedRobervalPanSide,
      };
    }
    if (
      Array.isArray(item.freeWorldPosition) &&
      item.freeWorldPosition.length === 3 &&
      item.freeWorldPosition.every((v) => typeof v === 'number' && Number.isFinite(v))
    ) {
      return {
        ...item,
        holeId: null,
        isAttached: false,
        attachedStandInstanceId: null,
        xFromPivotMeters: 0,
        stackIndex: 0,
        attachedDynamometerInstanceId: null,
        dynStackIndex: 0,
        freeWorldPosition: [
          item.freeWorldPosition[0],
          item.freeWorldPosition[1],
          item.freeWorldPosition[2],
        ],
        attachedBalanceInstanceId: null,
        attachedRobervalBalanceId: null,
        attachedRobervalPanSide: null,
      };
    }
    return {
      ...item,
      holeId: null,
      isAttached: false,
      attachedStandInstanceId: null,
      xFromPivotMeters: 0,
      stackIndex: 0,
      attachedDynamometerInstanceId: null,
      dynStackIndex: 0,
      freeWorldPosition: null,
      attachedBalanceInstanceId: null,
      attachedRobervalBalanceId: null,
      attachedRobervalPanSide: null,
    };
  });
}

/**
 * Pure algebraic torque computation engine (Section 5 of SPEC).
 * Formula:
 *   F = m * g  (directed straight down: F_vec = (0, -F, 0))
 *   r_x = x_from_pivot * cos(beamAngleRad) - y_local * sin(beamAngleRad)
 *   tau_z = (r x F)_z = - r_x * F
 *   d = |r_x| = perpendicular distance from O to vertical line of action
 *
 * Sign Convention:
 * - Left side (x < 0) pulling down => tau_z > 0 (Counter-Clockwise / CCW ↺)
 * - Right side (x > 0) pulling down => tau_z < 0 (Clockwise / CW ↻)
 * - At Pivot O (x = 0) => d = 0 => tau_z = 0 (No rotational effect)
 */
export function computeSystemPhysics(
  weights: MomentWeightPlacement[],
  gravityMps2: number = ASSUMED_DEFAULTS.gravityMps2,
  beamAngleRad: number = 0,
): SystemPhysicsSummary {
  const calculations: TorqueCalculationItem[] = [];
  let ccwTorqueNm = 0;
  let cwTorqueNm = 0;
  let netTorqueNm = 0;

  const safeGravity =
    Number.isFinite(gravityMps2) && gravityMps2 > 0
      ? gravityMps2
      : ASSUMED_DEFAULTS.gravityMps2;
  const safeAngleRad = Number.isFinite(beamAngleRad) ? beamAngleRad : 0;
  const cosA = Math.cos(safeAngleRad);
  const sinA = Math.sin(safeAngleRad);

  for (const w of weights) {
    if (!w.isAttached || !w.holeId) continue;
    const hole = HOLE_MAP.get(w.holeId);
    if (!hole) continue;
    const safeMassKg = Number.isFinite(w.massKg) && w.massKg > 0 ? w.massKg : 0;

    const forceN = safeMassKg * safeGravity;
    const localY = hole.index === 0 ? 0 : -0.004;
    const effectiveHorizontalX = hole.xFromPivotMeters * cosA - localY * sinA;
    const leverArmMeters = Math.abs(effectiveHorizontalX);
    const torqueNm = -effectiveHorizontalX * forceN;

    let direction: 'CCW' | 'CW' | 'ZERO' = 'ZERO';
    if (torqueNm > ASSUMED_DEFAULTS.balanceToleranceNm) {
      direction = 'CCW';
      ccwTorqueNm += torqueNm;
    } else if (torqueNm < -ASSUMED_DEFAULTS.balanceToleranceNm) {
      direction = 'CW';
      cwTorqueNm += Math.abs(torqueNm);
    }

    netTorqueNm += torqueNm;

    calculations.push({
      weightId: w.id,
      weightLabel: w.label,
      holeId: hole.id,
      holeDisplayName: hole.displayName,
      xFromPivotMeters: hole.xFromPivotMeters,
      massKg: safeMassKg,
      forceN,
      leverArmMeters,
      torqueNm,
      direction,
    });
  }

  let overallDirection: 'CCW' | 'CW' | 'BALANCED' = 'BALANCED';
  const isBalanced = Math.abs(netTorqueNm) <= ASSUMED_DEFAULTS.balanceToleranceNm;

  if (!isBalanced) {
    overallDirection = netTorqueNm > 0 ? 'CCW' : 'CW';
  }

  return {
    calculations,
    ccwTorqueNm,
    cwTorqueNm,
    netTorqueNm,
    overallDirection,
    isBalanced,
  };
}

/**
 * In Static Learning Mode (Mục 5.4 SPEC), computes a subtle illustrative tilt angle
 * purely to visually indicate rotation direction (not a real angular measurement).
 */
export function computeIllustrativeTargetAngle(
  netTorqueNm: number,
  isObserving: boolean,
): number {
  if (
    !isObserving ||
    !Number.isFinite(netTorqueNm) ||
    Math.abs(netTorqueNm) <= ASSUMED_DEFAULTS.balanceToleranceNm
  ) {
    return 0;
  }
  const normalized = Math.tanh(netTorqueNm / 0.35);
  return normalized * 0.36; // max ~20.6 deg illustrative tilt
}

export function formatDirectionLabel(dir: 'CCW' | 'CW' | 'ZERO' | 'BALANCED'): string {
  switch (dir) {
    case 'CCW':
      return 'Ngược chiều KĐH (↺ +)';
    case 'CW':
      return 'Thuận chiều KĐH (↻ -)';
    case 'ZERO':
      return 'Không gây quay (d = 0)';
    case 'BALANCED':
      return 'Cân bằng nằm ngang';
  }
}

export function formatShortDirection(dir: 'CCW' | 'CW' | 'BALANCED'): string {
  switch (dir) {
    case 'CCW':
      return 'Quay ngược KĐH (↺)';
    case 'CW':
      return 'Quay thuận KĐH (↻)';
    case 'BALANCED':
      return 'Cân bằng';
  }
}
