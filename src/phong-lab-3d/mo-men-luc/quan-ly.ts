import * as THREE from 'three';
import { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  ASSUMED_DEFAULTS,
  BEAM_HOLES,
  BEAM_HOLE_MAP,
  DEFAULT_VISUAL_LAYERS,
  HoleDefinition,
  MODEL_DIMENSIONS,
  MOMENLUC_WORLD_SCALE,
  MOMENT_WEIGHT_FLAT_REST_OFFSET_M,
  MomentWeightPlacement,
  PhysicsMode,
  SystemPhysicsSummary,
  VisualLayers,
  WEIGHT_BOX_LAYOUT,
  createInitialMomentWeights,
} from './dac-ta';
import {
  computeIllustrativeTargetAngle,
  computeSystemPhysics,
  normalizeMomentWeights,
} from './vat-ly';
import {
  buildMomentStandBundle,
  buildMomentWeightBoxBundle,
} from './bo-xay-dung';
import { VectorOverlayPool } from './lop-phu-vec-to';
import { computeMomentWeightDynamometerTargetPos } from '../luc-ke/moc';

export interface MomentStandRuntime {
  modelScaleRoot: THREE.Group;
  standGroup: THREE.Group;
  beamGroup: THREE.Group;
  holeTargets: Map<string, THREE.Mesh>;
  holeHighlightRings: Map<string, THREE.Mesh>;
  vectorPool: VectorOverlayPool;
  currentBeamAngleRad: number;
  currentBeamAngularVel: number;
  physicsMode: PhysicsMode;
  isObserving: boolean;
  gravityMps2: number;
  visualLayers: VisualLayers;
  lastSummary: SystemPhysicsSummary;
  lastAttachedWeights: MomentWeightPlacement[];
}

export interface MomentWeightBoxRuntime {
  modelScaleRoot: THREE.Group;
  boxGroup: THREE.Group;
  lidPivot: THREE.Group;
  latchPivot: THREE.Group;
  weightMeshes: Map<string, THREE.Group>;
  boxOpenProgress: number;
  isBoxOpen: boolean;
  weights: MomentWeightPlacement[];
  settledInBox: boolean[];
  settledHoleKey: string[];
  draggingWeightId: string | null;
  dragTargetWorldPos: THREE.Vector3;
}

export interface MomentStandTelemetry {
  summary: SystemPhysicsSummary;
  beamAngleRad: number;
  isObserving: boolean;
  physicsMode: PhysicsMode;
  gravityMps2: number;
  visualLayers: VisualLayers;
  attachedWeights: MomentWeightPlacement[];
}

const MOMENT_STAND_TELEMETRY_MAP = new Map<string, MomentStandTelemetry>();

const EMPTY_SUMMARY: SystemPhysicsSummary = {
  calculations: [],
  ccwTorqueNm: 0,
  cwTorqueNm: 0,
  netTorqueNm: 0,
  overallDirection: 'BALANCED',
  isBalanced: true,
};

export function getMomentTorqueTelemetry(
  standInstanceId: string,
): MomentStandTelemetry | undefined {
  return MOMENT_STAND_TELEMETRY_MAP.get(standInstanceId);
}

export function deleteMomentTorqueTelemetry(standInstanceId: string): void {
  MOMENT_STAND_TELEMETRY_MAP.delete(standInstanceId);
}

export function buildMomentTorqueStandModel(
  isSoftwareGl: boolean,
  maxAnisotropy: number = 8,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'moment_torque_stand_root';

  const bundle = buildMomentStandBundle(isSoftwareGl, maxAnisotropy);
  root.add(bundle.modelScaleRoot);

  const runtime: MomentStandRuntime = {
    modelScaleRoot: bundle.modelScaleRoot,
    standGroup: bundle.standGroup,
    beamGroup: bundle.beamGroup,
    holeTargets: bundle.holeTargets,
    holeHighlightRings: bundle.holeHighlightRings,
    vectorPool: bundle.vectorPool,
    currentBeamAngleRad: 0,
    currentBeamAngularVel: 0,
    physicsMode: 'learning_static',
    isObserving: true,
    gravityMps2: ASSUMED_DEFAULTS.gravityMps2,
    visualLayers: { ...DEFAULT_VISUAL_LAYERS },
    lastSummary: EMPTY_SUMMARY,
    lastAttachedWeights: [],
  };

  root.userData.momentStandRuntime = runtime;
  return root;
}

export function buildMomentWeightBoxModel(
  isSoftwareGl: boolean,
  maxAnisotropy: number = 8,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'moment_hooked_weight_box_root';

  const bundle = buildMomentWeightBoxBundle(isSoftwareGl, maxAnisotropy);
  root.add(bundle.modelScaleRoot);

  const initialWeights = createInitialMomentWeights();
  const runtime: MomentWeightBoxRuntime = {
    modelScaleRoot: bundle.modelScaleRoot,
    boxGroup: bundle.boxGroup,
    lidPivot: bundle.lidPivot,
    latchPivot: bundle.latchPivot,
    weightMeshes: bundle.weightMeshes,
    boxOpenProgress: 1,
    isBoxOpen: true,
    weights: initialWeights,
    settledInBox: initialWeights.map(() => true),
    settledHoleKey: initialWeights.map(() => ''),
    draggingWeightId: null,
    dragTargetWorldPos: new THREE.Vector3(),
  };

  bundle.latchPivot.rotation.x = -Math.PI * 0.44;
  bundle.lidPivot.rotation.x = WEIGHT_BOX_LAYOUT.openAngleRad;

  root.userData.momentWeightBoxRuntime = runtime;
  return root;
}

export function getMomentStandRuntime(
  obj: THREE.Object3D | undefined | null,
): MomentStandRuntime | null {
  if (!obj) return null;
  return (obj.userData?.momentStandRuntime as MomentStandRuntime | undefined) ?? null;
}

export function getMomentWeightBoxRuntime(
  obj: THREE.Object3D | undefined | null,
): MomentWeightBoxRuntime | null {
  if (!obj) return null;
  return (
    (obj.userData?.momentWeightBoxRuntime as MomentWeightBoxRuntime | undefined) ?? null
  );
}

export function syncMomentStandStateFromInstance(
  obj: THREE.Object3D,
  state: SceneInstance['instanceState'],
): void {
  const rt = getMomentStandRuntime(obj);
  if (!rt) return;

  rt.physicsMode =
    state.momentPhysicsMode === 'dynamic_rotational'
      ? 'dynamic_rotational'
      : 'learning_static';
  rt.isObserving = state.momentObserving !== false;
  rt.gravityMps2 =
    typeof state.momentGravityMps2 === 'number' && Number.isFinite(state.momentGravityMps2)
      ? state.momentGravityMps2
      : ASSUMED_DEFAULTS.gravityMps2;
  rt.visualLayers = {
    showForceVectors: state.momentVisualLayers?.showForceVectors ?? DEFAULT_VISUAL_LAYERS.showForceVectors,
    showLeverArms: state.momentVisualLayers?.showLeverArms ?? DEFAULT_VISUAL_LAYERS.showLeverArms,
    showTorqueArcs: state.momentVisualLayers?.showTorqueArcs ?? DEFAULT_VISUAL_LAYERS.showTorqueArcs,
    show2DDiagram: state.momentVisualLayers?.show2DDiagram ?? DEFAULT_VISUAL_LAYERS.show2DDiagram,
    showAllHoleMarkers:
      state.momentVisualLayers?.showAllHoleMarkers ?? DEFAULT_VISUAL_LAYERS.showAllHoleMarkers,
  };
}

export function syncMomentWeightBoxStateFromInstance(
  obj: THREE.Object3D,
  state: SceneInstance['instanceState'],
): void {
  const rt = getMomentWeightBoxRuntime(obj);
  if (!rt) return;

  rt.isBoxOpen = state.momentBoxOpen !== false;
  if (Array.isArray(state.momentWeights) && state.momentWeights.length === 6) {
    rt.weights = normalizeMomentWeights(state.momentWeights);
  }
}

export function getMomentHoleWorldPosition(
  standObj: THREE.Object3D,
  holeId: string,
  beamAngleRad: number,
  outWorld: THREE.Vector3,
): boolean {
  const rt = getMomentStandRuntime(standObj);
  const hole = BEAM_HOLE_MAP.get(holeId);
  if (!rt || !hole) return false;
  rt.modelScaleRoot.updateMatrixWorld(true);
  const cosA = Math.cos(beamAngleRad);
  const sinA = Math.sin(beamAngleRad);
  const localX = hole.xModel;
  const localY = hole.index === 0 ? 0 : -0.004;
  outWorld.set(
    localX * cosA - localY * sinA,
    MODEL_DIMENSIONS.pivotHeightY + localX * sinA + localY * cosA,
    0,
  );
  rt.modelScaleRoot.localToWorld(outWorld);
  return true;
}

export function findClosestMomentHoleToWorldPoint(
  worldPoint: THREE.Vector3,
  standEntries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  snapRadiusWorld: number = 0.068 * MOMENLUC_WORLD_SCALE,
): {
  standInstanceId: string;
  holeId: string;
  holeDef: HoleDefinition;
  snapWorldPos: THREE.Vector3;
} | null {
  let best: {
    standInstanceId: string;
    holeId: string;
    holeDef: HoleDefinition;
    snapWorldPos: THREE.Vector3;
    dist: number;
  } | null = null;
  const tmpPos = new THREE.Vector3();

  for (const entry of standEntries) {
    if (!entry.instance.visible) continue;
    const rt = getMomentStandRuntime(entry.object);
    if (!rt) continue;
    rt.modelScaleRoot.updateMatrixWorld(true);

    const cosA = Math.cos(rt.currentBeamAngleRad);
    const sinA = Math.sin(rt.currentBeamAngleRad);
    for (const h of BEAM_HOLES) {
      const localX = h.xModel;
      const localY = h.index === 0 ? 0 : -0.004;
      tmpPos.set(
        localX * cosA - localY * sinA,
        MODEL_DIMENSIONS.pivotHeightY + localX * sinA + localY * cosA,
        0,
      );
      rt.modelScaleRoot.localToWorld(tmpPos);
      const d = tmpPos.distanceTo(worldPoint);
      if (d <= snapRadiusWorld && (!best || d < best.dist)) {
        best = {
          standInstanceId: entry.instance.instanceId,
          holeId: h.id,
          holeDef: h,
          snapWorldPos: tmpPos.clone(),
          dist: d,
        };
      }
    }
  }

  if (!best) return null;
  return {
    standInstanceId: best.standInstanceId,
    holeId: best.holeId,
    holeDef: best.holeDef,
    snapWorldPos: best.snapWorldPos,
  };
}

const _rayStandOrigin = new THREE.Vector3();
const _rayStandNormal = new THREE.Vector3();
const _rayStandQuat = new THREE.Quaternion();
const _rayStandPlane = new THREE.Plane();
const _rayStandHit = new THREE.Vector3();
const _rayHoleTmp = new THREE.Vector3();

/**
 * Raycast against each visible stand's vertical beam plane (in that stand's local orientation)
 * so dragging a hooked weight from a box at any Z depth accurately snaps to holes A, B, O, C / L8..R8.
 */
export function findClosestMomentHoleToRay(
  ray: THREE.Ray,
  standEntries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  snapRadiusWorld: number = 0.088 * MOMENLUC_WORLD_SCALE,
): {
  standInstanceId: string;
  holeId: string;
  holeDef: HoleDefinition;
  snapWorldPos: THREE.Vector3;
} | null {
  let best: {
    standInstanceId: string;
    holeId: string;
    holeDef: HoleDefinition;
    snapWorldPos: THREE.Vector3;
    dist: number;
  } | null = null;

  for (const entry of standEntries) {
    if (!entry.instance.visible) continue;
    const rt = getMomentStandRuntime(entry.object);
    if (!rt) continue;
    rt.modelScaleRoot.updateMatrixWorld(true);

    // Beam plane passes through stand pivot (0, pivotHeightY, 0) with local normal (0, 0, 1)
    _rayStandOrigin.set(0, MODEL_DIMENSIONS.pivotHeightY, 0);
    rt.modelScaleRoot.localToWorld(_rayStandOrigin);
    rt.modelScaleRoot.getWorldQuaternion(_rayStandQuat);
    _rayStandNormal.set(0, 0, 1).applyQuaternion(_rayStandQuat).normalize();
    _rayStandPlane.setFromNormalAndCoplanarPoint(_rayStandNormal, _rayStandOrigin);

    if (!ray.intersectPlane(_rayStandPlane, _rayStandHit)) continue;

    const cosA = Math.cos(rt.currentBeamAngleRad);
    const sinA = Math.sin(rt.currentBeamAngleRad);
    for (const h of BEAM_HOLES) {
      const localX = h.xModel;
      const localY = h.index === 0 ? 0 : -0.004;
      _rayHoleTmp.set(
        localX * cosA - localY * sinA,
        MODEL_DIMENSIONS.pivotHeightY + localX * sinA + localY * cosA,
        0,
      );
      rt.modelScaleRoot.localToWorld(_rayHoleTmp);
      const d = _rayHoleTmp.distanceTo(_rayStandHit);
      if (d <= snapRadiusWorld && (!best || d < best.dist)) {
        best = {
          standInstanceId: entry.instance.instanceId,
          holeId: h.id,
          holeDef: h,
          snapWorldPos: _rayHoleTmp.clone(),
          dist: d,
        };
      }
    }
  }

  if (!best) return null;
  return {
    standInstanceId: best.standInstanceId,
    holeId: best.holeId,
    holeDef: best.holeDef,
    snapWorldPos: best.snapWorldPos,
  };
}

export interface MomentDragOverlayState {
  active: boolean;
  boxInstanceId: string | null;
  weightId: string | null;
  candidateStandId: string | null;
  candidateHoleId: string | null;
  candidateDynamometerId?: string | null;
  candidateBalanceId?: string | null;
  candidateRobervalBalanceId?: string | null;
  candidateRobervalPanSide?: 'left' | 'right' | null;
}

export interface MomentDynamometerTarget {
  instanceId: string;
  archetype: string;
  hookWorldPos: THREE.Vector3;
  yawRad: number;
  standaloneBottomOffsetM: number;
}

export interface MomentElectronicBalanceTarget {
  instanceId: string;
  panWorldPos: THREE.Vector3;
}

export interface MomentRobervalBalanceTarget {
  instanceId: string;
  leftPanWorldPos: THREE.Vector3;
  rightPanWorldPos: THREE.Vector3;
}

export interface MomentStandEntry {
  instance: SceneInstance;
  object: THREE.Object3D;
}

export interface MomentBoxEntry {
  instance: SceneInstance;
  object: THREE.Object3D;
}

const _dynWeightTargetPos = new THREE.Vector3();
const _panSlotOffsets: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.028, 0.012],
  [-0.028, 0.012],
  [0, -0.028],
  [0.024, -0.022],
  [-0.024, -0.022],
];

/**
 * Reclaim any hooked weight meshes temporarily attached to a stand (e.g. before stand disposal).
 */
export function reclaimMomentWeightsFromObject(
  targetObj: THREE.Object3D,
  boxEntries: MomentBoxEntry[],
  scene: THREE.Scene,
): void {
  const weightsFound: THREE.Group[] = [];
  targetObj.traverse((child) => {
    if (child.name.startsWith('Weight_W') && child instanceof THREE.Group) {
      weightsFound.push(child);
    }
  });
  if (weightsFound.length === 0) return;

  for (const wGrp of weightsFound) {
    let reattached = false;
    for (const box of boxEntries) {
      const bRt = getMomentWeightBoxRuntime(box.object);
      if (!bRt) continue;
      for (const [wid, ownedGrp] of bRt.weightMeshes.entries()) {
        if (ownedGrp === wGrp) {
          const idx = Math.max(0, Number(wid.slice(1)) - 1);
          const slot = WEIGHT_BOX_LAYOUT.slotCoords[idx] || WEIGHT_BOX_LAYOUT.slotCoords[0];
          bRt.modelScaleRoot.add(wGrp);
          wGrp.scale.setScalar(1);
          wGrp.rotation.set(0, 0, 0);
          wGrp.position.set(slot.x, WEIGHT_BOX_LAYOUT.weightRestPivotY, slot.z);
          reattached = true;
          break;
        }
      }
      if (reattached) break;
    }
    if (!reattached && wGrp.parent) {
      wGrp.parent.remove(wGrp);
      if (wGrp.parent === scene) {
        scene.remove(wGrp);
      }
    }
  }
}

/**
 * Dispose all 6 weight meshes owned by a weight box even if currently attached to a stand or scene.
 */
export function disposeMomentWeightBoxDetachedWeights(
  boxObj: THREE.Object3D,
  disposeFn: (obj: THREE.Object3D) => void,
): void {
  const bRt = getMomentWeightBoxRuntime(boxObj);
  if (!bRt) return;
  for (const wGrp of bRt.weightMeshes.values()) {
    if (wGrp.parent && wGrp.parent !== bRt.modelScaleRoot) {
      wGrp.parent.remove(wGrp);
      disposeFn(wGrp);
    }
  }
}

/**
 * Step all visible Moment-of-Force stands & hooked weight boxes for one animation frame.
 * Returns true if further animation frames are needed.
 */
export function stepMomentTorqueWorld(
  scene: THREE.Scene,
  standEntries: MomentStandEntry[],
  boxEntries: MomentBoxEntry[],
  dragState: MomentDragOverlayState,
  dt: number,
  dynamometerTargets: ReadonlyMap<string, MomentDynamometerTarget> = new Map(),
  electronicBalanceTargets: ReadonlyMap<string, MomentElectronicBalanceTarget> = new Map(),
  robervalBalanceTargets: ReadonlyMap<string, MomentRobervalBalanceTarget> = new Map(),
): boolean {
  let needsMoreFrames = false;
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);

  const standById = new Map<string, MomentStandEntry>();
  let firstStandId: string | null = null;
  for (const s of standEntries) {
    if (!s.instance.visible) continue;
    standById.set(s.instance.instanceId, s);
    if (!firstStandId) firstStandId = s.instance.instanceId;
  }

  // Group attached weights by stand ID across all visible boxes
  const rawWeightsByStand = new Map<string, MomentWeightPlacement[]>();
  for (const s of standById.values()) {
    rawWeightsByStand.set(s.instance.instanceId, []);
  }

  for (const box of boxEntries) {
    if (!box.instance.visible) continue;
    const bRt = getMomentWeightBoxRuntime(box.object);
    if (!bRt) continue;
    syncMomentWeightBoxStateFromInstance(box.object, box.instance.instanceState);

    for (const w of bRt.weights) {
      if (!w.isAttached || !w.holeId) continue;
      const targetStandId =
        w.attachedStandInstanceId && standById.has(w.attachedStandInstanceId)
          ? w.attachedStandInstanceId
          : firstStandId && !w.attachedStandInstanceId
            ? firstStandId
            : null;
      if (targetStandId) {
        rawWeightsByStand.get(targetStandId)?.push({
          ...w,
          attachedStandInstanceId: targetStandId,
        });
      }
    }
  }

  // Normalize stackIndex per stand+hole across all boxes
  const normalizedByStandAndBoxWeightKey = new Map<string, MomentWeightPlacement>();
  const normalizedListByStand = new Map<string, MomentWeightPlacement[]>();

  for (const [standId, list] of rawWeightsByStand.entries()) {
    // Wait: we want stable ordering matching box + W1..W6 order
    const norm = normalizeMomentWeights(list);
    normalizedListByStand.set(standId, norm);
  }

  // Build quick lookup from (boxId, weightId) -> stackIndex
  const standSlotCounters = new Map<string, number>();
  for (const box of boxEntries) {
    if (!box.instance.visible) continue;
    const bRt = getMomentWeightBoxRuntime(box.object);
    if (!bRt) continue;
    for (const w of bRt.weights) {
      if (!w.isAttached || !w.holeId) continue;
      const targetStandId =
        w.attachedStandInstanceId && standById.has(w.attachedStandInstanceId)
          ? w.attachedStandInstanceId
          : firstStandId && !w.attachedStandInstanceId
            ? firstStandId
            : null;
      if (!targetStandId) continue;
      const counterKey = `${targetStandId}::${w.holeId}`;
      const stackIdx = standSlotCounters.get(counterKey) ?? 0;
      standSlotCounters.set(counterKey, stackIdx + 1);
      normalizedByStandAndBoxWeightKey.set(`${box.instance.instanceId}::${w.id}`, {
        ...w,
        attachedStandInstanceId: targetStandId,
        stackIndex: stackIdx,
      });
    }
  }

  // Rebuild stand summaries using the exact same stack indices
  const finalWeightsPerStand = new Map<string, MomentWeightPlacement[]>();
  for (const standId of standById.keys()) {
    finalWeightsPerStand.set(standId, []);
  }
  for (const [key, item] of normalizedByStandAndBoxWeightKey.entries()) {
    void key;
    if (item.attachedStandInstanceId) {
      finalWeightsPerStand.get(item.attachedStandInstanceId)?.push(item);
    }
  }

  // Build global dynStackIndex per dynamometer and panSlotIndex per balance across all visible boxes
  const dynSlotCounters = new Map<string, number>();
  const dynStackIndexByBoxWeightKey = new Map<string, number>();
  const elecBalSlotCounters = new Map<string, number>();
  const elecBalSlotIndexByKey = new Map<string, number>();
  const robPanSlotCounters = new Map<string, number>();
  const robPanSlotIndexByKey = new Map<string, number>();
  for (const box of boxEntries) {
    if (!box.instance.visible) continue;
    const bRt = getMomentWeightBoxRuntime(box.object);
    if (!bRt) continue;
    for (const w of bRt.weights) {
      if (w.isAttached) continue;
      if (w.attachedDynamometerInstanceId) {
        if (!dynamometerTargets.has(w.attachedDynamometerInstanceId)) continue;
        const dIdx = dynSlotCounters.get(w.attachedDynamometerInstanceId) ?? 0;
        dynSlotCounters.set(w.attachedDynamometerInstanceId, dIdx + 1);
        dynStackIndexByBoxWeightKey.set(`${box.instance.instanceId}::${w.id}`, dIdx);
      } else if (w.attachedBalanceInstanceId) {
        if (!electronicBalanceTargets.has(w.attachedBalanceInstanceId)) continue;
        const bIdx = elecBalSlotCounters.get(w.attachedBalanceInstanceId) ?? 0;
        elecBalSlotCounters.set(w.attachedBalanceInstanceId, bIdx + 1);
        elecBalSlotIndexByKey.set(`${box.instance.instanceId}::${w.id}`, bIdx);
      } else if (w.attachedRobervalBalanceId && w.attachedRobervalPanSide) {
        if (!robervalBalanceTargets.has(w.attachedRobervalBalanceId)) continue;
        const rKey = `${w.attachedRobervalBalanceId}::${w.attachedRobervalPanSide}`;
        const rIdx = robPanSlotCounters.get(rKey) ?? 0;
        robPanSlotCounters.set(rKey, rIdx + 1);
        robPanSlotIndexByKey.set(`${box.instance.instanceId}::${w.id}`, rIdx);
      }
    }
  }

  // 1. Update each stand's beam physics, highlight rings & 3D vector overlays
  for (const entry of standEntries) {
    const sRt = getMomentStandRuntime(entry.object);
    if (!sRt) continue;
    syncMomentStandStateFromInstance(entry.object, entry.instance.instanceState);

    if (!entry.instance.visible) continue;
    const standId = entry.instance.instanceId;
    const attachedWeights = finalWeightsPerStand.get(standId) ?? [];
    sRt.lastAttachedWeights = attachedWeights;

    const curG = sRt.gravityMps2;
    const prevAngle = sRt.currentBeamAngleRad;
    const summary = computeSystemPhysics(attachedWeights, curG, prevAngle);

    if (!sRt.isObserving || dragState.active) {
      sRt.currentBeamAngleRad = THREE.MathUtils.damp(
        sRt.currentBeamAngleRad,
        0,
        10,
        clampedDt,
      );
      sRt.currentBeamAngularVel = 0;
      if (Math.abs(sRt.currentBeamAngleRad) > 0.0005) {
        needsMoreFrames = true;
      } else {
        sRt.currentBeamAngleRad = 0;
      }
    } else if (sRt.physicsMode === 'learning_static') {
      const horizontalSummary = computeSystemPhysics(attachedWeights, curG, 0);
      const targetAngle = computeIllustrativeTargetAngle(
        horizontalSummary.netTorqueNm,
        true,
      );
      sRt.currentBeamAngleRad = THREE.MathUtils.damp(
        sRt.currentBeamAngleRad,
        targetAngle,
        6.5,
        clampedDt,
      );
      sRt.currentBeamAngularVel = 0;
      if (Math.abs(sRt.currentBeamAngleRad - targetAngle) > 0.0005) {
        needsMoreFrames = true;
      } else {
        sRt.currentBeamAngleRad = targetAngle;
      }
    } else {
      const restoringTorque =
        -ASSUMED_DEFAULTS.beamSelfRestoringStiffness * Math.sin(sRt.currentBeamAngleRad);
      const dampingTorque = -ASSUMED_DEFAULTS.pivotDampingCoeff * sRt.currentBeamAngularVel;
      const totalTorque = summary.netTorqueNm + restoringTorque + dampingTorque;
      const alpha = totalTorque / ASSUMED_DEFAULTS.beamMomentOfInertia;

      sRt.currentBeamAngularVel += alpha * clampedDt;
      sRt.currentBeamAngleRad += sRt.currentBeamAngularVel * clampedDt;

      const maxAngle = ASSUMED_DEFAULTS.maxTiltAngleRad;
      if (sRt.currentBeamAngleRad > maxAngle) {
        sRt.currentBeamAngleRad = maxAngle;
        sRt.currentBeamAngularVel *= -0.25;
      } else if (sRt.currentBeamAngleRad < -maxAngle) {
        sRt.currentBeamAngleRad = -maxAngle;
        sRt.currentBeamAngularVel *= -0.25;
      }

      if (
        Math.abs(sRt.currentBeamAngularVel) > 0.0015 ||
        Math.abs(totalTorque) > 0.0015
      ) {
        needsMoreFrames = true;
      }
    }

    sRt.beamGroup.rotation.z = sRt.currentBeamAngleRad;

    const finalSummary = computeSystemPhysics(
      attachedWeights,
      curG,
      sRt.currentBeamAngleRad,
    );
    sRt.lastSummary = finalSummary;

    // Update hole highlight rings
    sRt.holeHighlightRings.forEach((ringMesh, holeId) => {
      const mat = ringMesh.material as THREE.MeshBasicMaterial;
      if (
        dragState.active &&
        dragState.candidateStandId === standId &&
        dragState.candidateHoleId === holeId
      ) {
        mat.opacity = 0.95;
        ringMesh.scale.setScalar(1.35);
      } else if (dragState.active) {
        const h = BEAM_HOLE_MAP.get(holeId);
        mat.opacity = h?.primaryLabel ? 0.5 : 0.24;
        ringMesh.scale.setScalar(1.0);
      } else if (mat.opacity !== 0) {
        mat.opacity = 0.0;
        ringMesh.scale.setScalar(1.0);
      }
    });

    // Update 3D vector overlays inside stand-local model space
    sRt.vectorPool.update(
      attachedWeights,
      finalSummary,
      sRt.visualLayers,
      sRt.currentBeamAngleRad,
      curG,
    );

    MOMENT_STAND_TELEMETRY_MAP.set(standId, {
      summary: finalSummary,
      beamAngleRad: sRt.currentBeamAngleRad,
      isObserving: sRt.isObserving,
      physicsMode: sRt.physicsMode,
      gravityMps2: curG,
      visualLayers: sRt.visualLayers,
      attachedWeights,
    });
  }

  // 2. Update each weight box (hinged lid kinematics & 6 hooked weights positions)
  const pivotY = MODEL_DIMENSIONS.pivotHeightY;

  for (const box of boxEntries) {
    const bRt = getMomentWeightBoxRuntime(box.object);
    if (!bRt) continue;
    syncMomentWeightBoxStateFromInstance(box.object, box.instance.instanceState);

    const targetBoxProgress = bRt.isBoxOpen ? 1 : 0;
    bRt.boxOpenProgress = THREE.MathUtils.damp(
      bRt.boxOpenProgress,
      targetBoxProgress,
      8,
      clampedDt,
    );
    if (Math.abs(bRt.boxOpenProgress - targetBoxProgress) > 0.002) {
      needsMoreFrames = true;
    } else {
      bRt.boxOpenProgress = targetBoxProgress;
    }
    const latchPhase = THREE.MathUtils.clamp(bRt.boxOpenProgress / 0.28, 0, 1);
    const lidPhase = THREE.MathUtils.clamp((bRt.boxOpenProgress - 0.12) / 0.88, 0, 1);
    bRt.latchPivot.rotation.x = -latchPhase * Math.PI * 0.44;
    bRt.lidPivot.rotation.x = lidPhase * WEIGHT_BOX_LAYOUT.openAngleRad;

    for (let i = 0; i < bRt.weights.length; i++) {
      const w = bRt.weights[i];
      const wMesh = bRt.weightMeshes.get(w.id);
      if (!wMesh) continue;

      wMesh.visible = box.instance.visible;
      if (!box.instance.visible) continue;

      const isBeingDragged =
        dragState.active &&
        dragState.boxInstanceId === box.instance.instanceId &&
        dragState.weightId === w.id;

      if (isBeingDragged) {
        bRt.settledInBox[i] = false;
        bRt.settledHoleKey[i] = '';
        delete wMesh.userData.instanceId;
        if (wMesh.parent !== scene) {
          wMesh.updateMatrixWorld(true);
          scene.attach(wMesh);
          wMesh.scale.setScalar(MOMENLUC_WORLD_SCALE);
        }
        wMesh.position.x = THREE.MathUtils.damp(
          wMesh.position.x,
          bRt.dragTargetWorldPos.x,
          25,
          clampedDt,
        );
        wMesh.position.y = THREE.MathUtils.damp(
          wMesh.position.y,
          bRt.dragTargetWorldPos.y,
          25,
          clampedDt,
        );
        wMesh.position.z = THREE.MathUtils.damp(
          wMesh.position.z,
          bRt.dragTargetWorldPos.z,
          25,
          clampedDt,
        );
        wMesh.rotation.set(0, 0, 0);
        needsMoreFrames = true;
        continue;
      }

      const normAttached = normalizedByStandAndBoxWeightKey.get(
        `${box.instance.instanceId}::${w.id}`,
      );
      const standEntry = normAttached?.attachedStandInstanceId
        ? standById.get(normAttached.attachedStandInstanceId)
        : undefined;
      const sRt = standEntry ? getMomentStandRuntime(standEntry.object) : null;
      const dynTgt =
        !normAttached && w.attachedDynamometerInstanceId
          ? dynamometerTargets.get(w.attachedDynamometerInstanceId)
          : undefined;
      const elecBalTgt =
        !normAttached && !dynTgt && w.attachedBalanceInstanceId
          ? electronicBalanceTargets.get(w.attachedBalanceInstanceId)
          : undefined;
      const robBalTgt =
        !normAttached &&
        !dynTgt &&
        !elecBalTgt &&
        w.attachedRobervalBalanceId &&
        (w.attachedRobervalPanSide === 'left' || w.attachedRobervalPanSide === 'right')
          ? robervalBalanceTargets.get(w.attachedRobervalBalanceId)
          : undefined;
      const freePos =
        !normAttached &&
        !dynTgt &&
        !elecBalTgt &&
        !robBalTgt &&
        Array.isArray(w.freeWorldPosition) &&
        w.freeWorldPosition.length === 3
          ? w.freeWorldPosition
          : null;

      if (normAttached && normAttached.holeId && standEntry && sRt) {
        bRt.settledInBox[i] = false;
        delete wMesh.userData.instanceId;
        const h = BEAM_HOLE_MAP.get(normAttached.holeId);
        if (h) {
          if (wMesh.parent !== sRt.modelScaleRoot) {
            wMesh.updateMatrixWorld(true);
            sRt.modelScaleRoot.updateMatrixWorld(true);
            sRt.modelScaleRoot.attach(wMesh);
            wMesh.scale.setScalar(1);
          }

          const cosA = Math.cos(sRt.currentBeamAngleRad);
          const sinA = Math.sin(sRt.currentBeamAngleRad);
          const localX = h.xModel;
          const localY = h.index === 0 ? 0 : -0.004;
          const hx = localX * cosA - localY * sinA;
          const hy =
            pivotY + localX * sinA + localY * cosA - normAttached.stackIndex * 0.078;
          const holeKey = `${standEntry.instance.instanceId}:${normAttached.holeId}:${normAttached.stackIndex}`;

          if (bRt.settledHoleKey[i] === holeKey) {
            wMesh.position.set(hx, hy, 0);
          } else {
            wMesh.position.x = THREE.MathUtils.damp(wMesh.position.x, hx, 20, clampedDt);
            wMesh.position.y = THREE.MathUtils.damp(wMesh.position.y, hy, 20, clampedDt);
            wMesh.position.z = THREE.MathUtils.damp(wMesh.position.z, 0, 20, clampedDt);
            if (
              Math.hypot(
                wMesh.position.x - hx,
                wMesh.position.y - hy,
                wMesh.position.z,
              ) < 0.0018
            ) {
              bRt.settledHoleKey[i] = holeKey;
              wMesh.position.set(hx, hy, 0);
            } else {
              needsMoreFrames = true;
            }
          }
          wMesh.rotation.set(0, 0, 0);
        }
      } else if (dynTgt) {
        bRt.settledInBox[i] = false;
        bRt.settledHoleKey[i] = '';
        wMesh.userData.instanceId = box.instance.instanceId;
        if (wMesh.parent !== scene) {
          wMesh.updateMatrixWorld(true);
          scene.attach(wMesh);
          wMesh.scale.setScalar(MOMENLUC_WORLD_SCALE);
        }
        const dynStackIdx =
          dynStackIndexByBoxWeightKey.get(`${box.instance.instanceId}::${w.id}`) ??
          w.dynStackIndex ??
          0;
        computeMomentWeightDynamometerTargetPos(
          dynTgt.hookWorldPos,
          dynTgt.standaloneBottomOffsetM,
          dynStackIdx,
          _dynWeightTargetPos,
        );
        const moved =
          Math.abs(wMesh.position.x - _dynWeightTargetPos.x) > 1e-4 ||
          Math.abs(wMesh.position.y - _dynWeightTargetPos.y) > 1e-4 ||
          Math.abs(wMesh.position.z - _dynWeightTargetPos.z) > 1e-4;
        wMesh.position.copy(_dynWeightTargetPos);
        wMesh.rotation.set(0, dynTgt.yawRad, 0);
        if (moved) needsMoreFrames = true;
      } else if (elecBalTgt) {
        bRt.settledInBox[i] = false;
        bRt.settledHoleKey[i] = '';
        wMesh.userData.instanceId = box.instance.instanceId;
        if (wMesh.parent !== scene) {
          wMesh.updateMatrixWorld(true);
          scene.attach(wMesh);
          wMesh.scale.setScalar(MOMENLUC_WORLD_SCALE);
        }
        const slotIdx =
          elecBalSlotIndexByKey.get(`${box.instance.instanceId}::${w.id}`) ?? 0;
        const [offX, offZ] = _panSlotOffsets[slotIdx % _panSlotOffsets.length];
        const tx = elecBalTgt.panWorldPos.x + offX;
        const ty = elecBalTgt.panWorldPos.y + MOMENT_WEIGHT_FLAT_REST_OFFSET_M;
        const tz = elecBalTgt.panWorldPos.z + offZ;
        if (
          Math.hypot(
            wMesh.position.x - tx,
            wMesh.position.y - ty,
            wMesh.position.z - tz,
          ) < 0.0015
        ) {
          wMesh.position.set(tx, ty, tz);
        } else {
          wMesh.position.x = THREE.MathUtils.damp(wMesh.position.x, tx, 22, clampedDt);
          wMesh.position.y = THREE.MathUtils.damp(wMesh.position.y, ty, 22, clampedDt);
          wMesh.position.z = THREE.MathUtils.damp(wMesh.position.z, tz, 22, clampedDt);
          needsMoreFrames = true;
        }
        wMesh.rotation.set(0, 0, 0);
      } else if (robBalTgt) {
        bRt.settledInBox[i] = false;
        bRt.settledHoleKey[i] = '';
        wMesh.userData.instanceId = box.instance.instanceId;
        if (wMesh.parent !== scene) {
          wMesh.updateMatrixWorld(true);
          scene.attach(wMesh);
          wMesh.scale.setScalar(MOMENLUC_WORLD_SCALE);
        }
        const slotIdx =
          robPanSlotIndexByKey.get(`${box.instance.instanceId}::${w.id}`) ?? 0;
        const [offX, offZ] = _panSlotOffsets[slotIdx % _panSlotOffsets.length];
        const panPos =
          w.attachedRobervalPanSide === 'left'
            ? robBalTgt.leftPanWorldPos
            : robBalTgt.rightPanWorldPos;
        const tx = panPos.x + offX * 0.78;
        const ty = panPos.y + MOMENT_WEIGHT_FLAT_REST_OFFSET_M;
        const tz = panPos.z + offZ * 0.78;
        const moved =
          Math.abs(wMesh.position.x - tx) > 1e-4 ||
          Math.abs(wMesh.position.y - ty) > 1e-4 ||
          Math.abs(wMesh.position.z - tz) > 1e-4;
        wMesh.position.set(tx, ty, tz);
        wMesh.rotation.set(0, 0, 0);
        if (moved) needsMoreFrames = true;
      } else if (freePos) {
        bRt.settledInBox[i] = false;
        bRt.settledHoleKey[i] = '';
        wMesh.userData.instanceId = box.instance.instanceId;
        if (wMesh.parent !== scene) {
          wMesh.updateMatrixWorld(true);
          scene.attach(wMesh);
          wMesh.scale.setScalar(MOMENLUC_WORLD_SCALE);
        }
        const [tx, ty, tz] = freePos;
        if (
          Math.hypot(
            wMesh.position.x - tx,
            wMesh.position.y - ty,
            wMesh.position.z - tz,
          ) < 0.0015
        ) {
          wMesh.position.set(tx, ty, tz);
        } else {
          wMesh.position.x = THREE.MathUtils.damp(wMesh.position.x, tx, 22, clampedDt);
          wMesh.position.y = THREE.MathUtils.damp(wMesh.position.y, ty, 22, clampedDt);
          wMesh.position.z = THREE.MathUtils.damp(wMesh.position.z, tz, 22, clampedDt);
          needsMoreFrames = true;
        }
        wMesh.rotation.set(0, 0, 0);
      } else {
        bRt.settledHoleKey[i] = '';
        delete wMesh.userData.instanceId;
        if (wMesh.parent !== bRt.modelScaleRoot) {
          wMesh.updateMatrixWorld(true);
          bRt.modelScaleRoot.updateMatrixWorld(true);
          bRt.modelScaleRoot.attach(wMesh);
          wMesh.scale.setScalar(1);
        }

        const slot =
          WEIGHT_BOX_LAYOUT.slotCoords[i] || WEIGHT_BOX_LAYOUT.slotCoords[0];
        const targetX = slot.x;
        const targetY = WEIGHT_BOX_LAYOUT.weightRestPivotY;
        const targetZ = slot.z;

        if (bRt.settledInBox[i]) {
          wMesh.position.set(targetX, targetY, targetZ);
        } else {
          wMesh.position.x = THREE.MathUtils.damp(
            wMesh.position.x,
            targetX,
            20,
            clampedDt,
          );
          wMesh.position.y = THREE.MathUtils.damp(
            wMesh.position.y,
            targetY,
            18,
            clampedDt,
          );
          wMesh.position.z = THREE.MathUtils.damp(
            wMesh.position.z,
            targetZ,
            20,
            clampedDt,
          );
          if (
            Math.hypot(
              wMesh.position.x - targetX,
              wMesh.position.y - targetY,
              wMesh.position.z - targetZ,
            ) < 0.0018
          ) {
            bRt.settledInBox[i] = true;
            wMesh.position.set(targetX, targetY, targetZ);
          } else {
            needsMoreFrames = true;
          }
        }
        wMesh.rotation.set(0, 0, 0);
      }
    }
  }

  return needsMoreFrames;
}
