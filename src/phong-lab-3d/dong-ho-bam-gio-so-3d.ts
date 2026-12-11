import * as THREE from 'three';
import type { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import {
  formatTimerReading,
  MODE_DISPLAY,
  RANGE_DISPLAY,
  TIMER_MODES,
  type PartId,
  type RangeMode,
  type TimerMode,
} from './dong-ho/mo-phong';
import { buildTimerModel, type TimerModelHandles } from './dong-ho/xay-mo-hinh-bam-gio';
import {
  buildStandalonePowerOutlet,
  buildTimerAcCordAndPlug,
  type StandalonePowerOutletHandles,
  type TimerAcCordHandles,
} from './dong-ho/xay-o-dien-nguon';
import type { StandaloneFloorOutletState } from './phong-lab-am-thanh-3d';
import { computeSimulatedInstrumentReading } from '../nghiep-vu/sai-so-do-luong';

/**
 * Scales the `dongho.git` model units (W=2.86, H=1.62, D=1.88) to real metric
 * laboratory workbench scale (~21.5 cm × 12.2 cm × 14.1 cm) while preserving
 * internal 1:1 local coordinates for cord catenary physics & outlet socket snapping.
 */
export const DIGITAL_TIMER_WORLD_SCALE = 0.075;

/** Maximum comfortable world-space cord reach (meters) between timer rear grommet and a separate 220V outlet socket */
export const DIGITAL_TIMER_MAX_CORD_REACH_M = 0.78;
/**
 * Id giả cho ổ điện âm sàn trong hệ bắt dính phích đồng hồ: ổ âm sàn
 * không phải SceneInstance trên bàn nhưng vẫn là đích ghim được (2 ổ
 * 2 chấu) khi nắp đang mở — quyết của Tran 13:00 +07 ngày 2026-12-04.
 * Dây đồng hồ dài 0.78 m + dung sai 0.08 m (ngưỡng tự rút) mới với tới
 * ổ dưới sàn nên tầm với cho ổ này là 0.86 m.
 */
export const FLOOR_OUTLET_ID = 'floor-outlet';
/**
 * SceneInstance giả cho ổ điện âm sàn (ổ cố định của phòng, không nằm
 * trong scene.instances) để đưa vào outletMap của stepDigitalTimerWorld.
 */
export const FLOOR_OUTLET_SCENE_INSTANCE: SceneInstance = {
  instanceId: FLOOR_OUTLET_ID,
  assetId: 'floor-outlet',
  assetVersion: '1.0.0',
  parentZone: 'bench-main',
  transform: {
    positionM: [0.3, 0, 0.28],
    rotationRad: [0, 0, 0],
    displayScale: [1, 1, 1],
  },
  visible: true,
  locked: true,
  labelVisible: false,
  instanceState: { outletPowerOn: true },
};
export const FLOOR_OUTLET_MAX_CORD_REACH_M = DIGITAL_TIMER_MAX_CORD_REACH_M + 0.08;

export interface PowerOutletRuntimeData {
  assemblyRoot: THREE.Group;
  outlet: StandalonePowerOutletHandles;
  masterPowerOn: boolean;
  lastAppliedMasterPower: boolean | null;
  highlightSocketIndex: number | null;
  highlightMode: 'ready' | 'snap';
  /** Hash vị trí/góc/nắp ổ lần cuối vẽ dây nối dài (để chỉ rebuild khi đổi). */
  cordHash: string;
  /** Dây nối dài đang cắm xuống ổ điện âm sàn hay đã rút (ổ kéo ra xa). */
  cordConnected: boolean;
}

export interface PowerOutletTelemetry {
  masterPowerOn: boolean;
  occupiedSockets: Array<{ socketIndex: number; timerInstanceId: string }>;
  occupiedCount: number;
}

export interface DigitalTimerRuntimeData {
  assemblyRoot: THREE.Group;
  timer: TimerModelHandles;
  acCord: TimerAcCordHandles;

  // Logical state synchronized with SceneInstance.instanceState
  acPlugged: boolean;
  connectedOutletId: string | null;
  outletPowerOn: boolean;
  powerOn: boolean;
  range: RangeMode;
  mode: TimerMode;
  elapsedTime: number;
  timerRunning: boolean;
  showLabels: boolean;
  activePart: PartId | null;
  hoveredPart: PartId | null;
  notice: string | null;

  // Kinematics & animation state
  activeSocketIndex: number;
  currentPlugProgress: number;
  isDraggingPlug: boolean;
  dragNearOutletId: string | null;
  dragNearSocketIndex: number;
  currentToggleRotX: number;
  currentKnobRotZ: number;
  currentPowerRotX: number;
  resetPressAmount: number;
  resetPressVel: number;

  // Last plugged socket target in timer assemblyRoot local space (for smooth arc retraction)
  lastTargetLocalPos: THREE.Vector3;
  lastTargetLocalQuat: THREE.Quaternion;
  hasValidTargetLocal: boolean;

  // LED texture dirty tracking to avoid redrawing canvas every frame when idle
  lastLedPowered: boolean | null;
  lastLedReading: string;
  lastLedMode: TimerMode | null;
  lastLedRange: RangeMode | null;
}

export interface DigitalTimerTelemetry {
  acPlugged: boolean;
  connectedOutletId: string | null;
  outletPowerOn: boolean;
  powerOn: boolean;
  powered: boolean;
  range: RangeMode;
  mode: TimerMode;
  elapsedTime: number;
  formattedReading: string;
  timerRunning: boolean;
  showLabels: boolean;
  activePart: PartId | null;
  notice: string | null;
  activeSocketIndex: number;
}

export interface PowerOutletWorldEntry {
  instanceId: string;
  group: THREE.Object3D;
  instance: SceneInstance;
}

export interface DigitalTimerWorldEntry {
  instanceId: string;
  group: THREE.Object3D;
  instance: SceneInstance;
}

const telemetryByInstance = new Map<string, DigitalTimerTelemetry>();
const outletTelemetryByInstance = new Map<string, PowerOutletTelemetry>();

// Scratch vectors/quaternions for zero-GC per-frame updates
const _grommetWorldPos = new THREE.Vector3();
const _grommetLocalPos = new THREE.Vector3();
const _dragLocalTarget = new THREE.Vector3();
const _sockWorldPos = new THREE.Vector3();
const _sockWorldQuat = new THREE.Quaternion();
const _sockLocalPos = new THREE.Vector3();
const _sockLocalQuat = new THREE.Quaternion();
const _assemblyWorldQuat = new THREE.Quaternion();

function computeGrommetLocalPos(
  assemblyRoot: THREE.Group,
  timer: TimerModelHandles,
  out: THREE.Vector3,
): THREE.Vector3 {
  assemblyRoot.updateWorldMatrix(true, true);
  timer.acGrommetAnchor.getWorldPosition(_grommetWorldPos);
  out.copy(_grommetWorldPos);
  assemblyRoot.worldToLocal(out);
  return out;
}

function worldTransformToAssemblyLocal(
  assemblyRoot: THREE.Group,
  worldPos: THREE.Vector3,
  worldQuat: THREE.Quaternion,
  outLocalPos: THREE.Vector3,
  outLocalQuat: THREE.Quaternion,
): void {
  assemblyRoot.updateWorldMatrix(true, false);
  outLocalPos.copy(worldPos);
  assemblyRoot.worldToLocal(outLocalPos);
  assemblyRoot.getWorldQuaternion(_assemblyWorldQuat);
  outLocalQuat.copy(_assemblyWorldQuat).invert().multiply(worldQuat);
}

/**
 * Builds the standalone Digital Timer MC964 (Đồng hồ đo thời gian hiện số Hình 1.5 SGK KHTN)
 * with its attached black AC 220V power cord and draggable 2-prong plug — WITHOUT the power strip.
 */
export function buildDigitalTimerMc964Model(isSoftwareGl = false): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'digital_timer_mc964_root';

  const assemblyRoot = new THREE.Group();
  assemblyRoot.name = 'digital_timer_mc964_assembly';
  assemblyRoot.scale.setScalar(DIGITAL_TIMER_WORLD_SCALE);
  wrapper.add(assemblyRoot);

  const maxAnisotropy = isSoftwareGl ? 1 : 8;
  const timer = buildTimerModel(maxAnisotropy, isSoftwareGl);
  const acCord = buildTimerAcCordAndPlug();

  assemblyRoot.add(timer.root);
  assemblyRoot.add(acCord.root);

  // Initialize power cord in unplugged resting position coiled neatly behind the timer
  computeGrommetLocalPos(assemblyRoot, timer, _grommetLocalPos);
  acCord.updatePlugRest(_grommetLocalPos);

  // Initialize toggle (1), knob (2), and power switch (4) orientations
  const initialRange: RangeMode = '9.999';
  const initialMode: TimerMode = 'A';
  const initialToggleRotX = -0.44;
  const initialKnobRotZ = -MODE_DISPLAY[initialMode].angleRad;
  const initialPowerRotX = 0.28;

  timer.togglePivot.rotation.x = initialToggleRotX;
  timer.knobPivot.rotation.z = initialKnobRotZ;
  timer.powerRockerPivot.rotation.x = initialPowerRotX;
  timer.ledDisplay.update(0, initialRange, false);

  const runtime: DigitalTimerRuntimeData = {
    assemblyRoot,
    timer,
    acCord,
    acPlugged: false,
    connectedOutletId: null,
    outletPowerOn: true,
    powerOn: false,
    range: initialRange,
    mode: initialMode,
    elapsedTime: 0,
    timerRunning: false,
    showLabels: true,
    activePart: '1',
    hoveredPart: null,
    notice:
      'Chưa cắm phích điện 220V — Hãy mở nắp Ổ điện âm sàn rồi kéo phích cắm 2 chân vào ổ điện.',
    activeSocketIndex: 1,
    currentPlugProgress: 0,
    isDraggingPlug: false,
    dragNearOutletId: null,
    dragNearSocketIndex: -1,
    currentToggleRotX: initialToggleRotX,
    currentKnobRotZ: initialKnobRotZ,
    currentPowerRotX: initialPowerRotX,
    resetPressAmount: 0,
    resetPressVel: 0,
    lastTargetLocalPos: new THREE.Vector3(0.45, 0.16, -2.15),
    lastTargetLocalQuat: new THREE.Quaternion(),
    hasValidTargetLocal: false,
    lastLedPowered: false,
    lastLedReading: '0.000',
    lastLedMode: initialMode,
    lastLedRange: initialRange,
  };

  wrapper.userData.digitalTimerRuntime = runtime;
  return wrapper;
}

/**
 * Builds the standalone Điện Quang 3-socket 220V AC Power Strip (Ổ điện 3 lỗ 220V)
 * with coiled white extension cord and bench AC 220V box.
 */
export function buildAcPowerStrip220vModel(isSoftwareGl = false): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'ac_power_strip_220v_root';

  const assemblyRoot = new THREE.Group();
  assemblyRoot.name = 'ac_power_strip_220v_assembly';
  assemblyRoot.scale.setScalar(DIGITAL_TIMER_WORLD_SCALE);
  wrapper.add(assemblyRoot);

  const maxAnisotropy = isSoftwareGl ? 1 : 8;
  const outlet = buildStandalonePowerOutlet(maxAnisotropy);
  outlet.setMasterPower(true);
  assemblyRoot.add(outlet.root);

  const runtime: PowerOutletRuntimeData = {
    assemblyRoot,
    outlet,
    masterPowerOn: true,
    lastAppliedMasterPower: true,
    highlightSocketIndex: null,
    highlightMode: 'ready',
    cordHash: 'init',
    cordConnected: false,
  };

  wrapper.userData.powerOutletRuntime = runtime;
  return wrapper;
}

export function getDigitalTimerRuntime(
  obj?: THREE.Object3D | null,
): DigitalTimerRuntimeData | null {
  let curr: THREE.Object3D | null | undefined = obj;
  while (curr) {
    if (curr.userData?.digitalTimerRuntime) {
      return curr.userData.digitalTimerRuntime as DigitalTimerRuntimeData;
    }
    curr = curr.parent;
  }
  return null;
}

export function getPowerOutletRuntime(
  obj?: THREE.Object3D | null,
): PowerOutletRuntimeData | null {
  let curr: THREE.Object3D | null | undefined = obj;
  while (curr) {
    if (curr.userData?.powerOutletRuntime) {
      return curr.userData.powerOutletRuntime as PowerOutletRuntimeData;
    }
    curr = curr.parent;
  }
  return null;
}

export function getDigitalTimerTelemetry(
  instanceId: string,
): DigitalTimerTelemetry | undefined {
  return telemetryByInstance.get(instanceId);
}

export function getPowerOutletTelemetry(
  instanceId: string,
): PowerOutletTelemetry | undefined {
  return outletTelemetryByInstance.get(instanceId);
}

export function triggerDigitalTimerResetSpring(
  obj?: THREE.Object3D | null,
): void {
  const rt = getDigitalTimerRuntime(obj);
  if (!rt) return;
  rt.resetPressAmount = 1.0;
  rt.resetPressVel = 0;
}

/**
 * Finds the nearest available socket across all standalone 220V power strips on the bench
 * for a given world-space drag point (used during manual 3D plug dragging).
 */
export function findNearestOutletSocketAtWorldPoint(
  worldPoint: THREE.Vector3,
  outlets: PowerOutletWorldEntry[],
  occupiedByKey: Map<string, string>,
  timerInstanceId: string,
  maxSnapDistM = 0.068,
): {
  outletId: string;
  outletGroup: THREE.Object3D;
  socketIndex: number;
  worldPos: THREE.Vector3;
  worldQuat: THREE.Quaternion;
} | null {
  let best: {
    outletId: string;
    outletGroup: THREE.Object3D;
    socketIndex: number;
    distXZ: number;
    worldPos: THREE.Vector3;
    worldQuat: THREE.Quaternion;
  } | null = null;

  for (const entry of outlets) {
    const oRt = getPowerOutletRuntime(entry.group);
    if (!oRt) continue;
    for (let s = 0; s < oRt.outlet.socketAnchors.length; s++) {
      const occupant = occupiedByKey.get(`${entry.instanceId}:${s}`);
      if (occupant && occupant !== timerInstanceId) continue;

      oRt.outlet.getSocketWorldTransform(s, _sockWorldPos, _sockWorldQuat);
      const distXZ = Math.hypot(
        worldPoint.x - _sockWorldPos.x,
        worldPoint.z - _sockWorldPos.z,
      );
      if (distXZ < maxSnapDistM && (!best || distXZ < best.distXZ)) {
        best = {
          outletId: entry.instanceId,
          outletGroup: entry.group,
          socketIndex: s,
          distXZ,
          worldPos: _sockWorldPos.clone(),
          worldQuat: _sockWorldQuat.clone(),
        };
      }
    }
  }

  return best
    ? {
        outletId: best.outletId,
        outletGroup: best.outletGroup,
        socketIndex: best.socketIndex,
        worldPos: best.worldPos,
        worldQuat: best.worldQuat,
      }
    : null;
}

/**
 * Finds the best available socket on the closest 220V power strip on the bench
 * for a digital timer when clicking "Cắm phích 220V".
 */
export function findBestAvailableOutletSocketForTimer(
  timerObj: THREE.Object3D,
  outlets: PowerOutletWorldEntry[],
  occupiedByKey: Map<string, string>,
  timerInstanceId: string,
  preferredOutletId?: string | null,
  preferredSocketIndex?: number,
): { outletId: string; socketIndex: number; distanceM: number } | null {
  const rt = getDigitalTimerRuntime(timerObj);
  if (!rt || outlets.length === 0) return null;

  rt.assemblyRoot.updateWorldMatrix(true, true);
  rt.timer.acGrommetAnchor.getWorldPosition(_grommetWorldPos);

  // Try preferred outlet + socket first if requested
  if (preferredOutletId) {
    const pref = outlets.find((o) => o.instanceId === preferredOutletId);
    const oRt = pref ? getPowerOutletRuntime(pref.group) : null;
    if (pref && oRt) {
      const candidateOrder =
        typeof preferredSocketIndex === 'number'
          ? [preferredSocketIndex, 1, 0, 2]
          : [1, 0, 2];
      const reachM =
        pref.instanceId === FLOOR_OUTLET_ID
          ? FLOOR_OUTLET_MAX_CORD_REACH_M
          : DIGITAL_TIMER_MAX_CORD_REACH_M;
      const seen = new Set<number>();
      for (const s of candidateOrder) {
        if (seen.has(s) || s < 0 || s >= oRt.outlet.socketAnchors.length) continue;
        seen.add(s);
        const occ = occupiedByKey.get(`${pref.instanceId}:${s}`);
        if (occ && occ !== timerInstanceId) continue;
        oRt.outlet.getSocketWorldTransform(s, _sockWorldPos, _sockWorldQuat);
        const distM = _grommetWorldPos.distanceTo(_sockWorldPos);
        if (distM <= reachM) {
          return { outletId: pref.instanceId, socketIndex: s, distanceM: distM };
        }
      }
    }
  }

  // Otherwise choose closest available socket across all visible outlets
  let best: { outletId: string; socketIndex: number; distanceM: number } | null =
    null;
  const preferredOrder = [1, 0, 2];
  for (const entry of outlets) {
    const oRt = getPowerOutletRuntime(entry.group);
    if (!oRt) continue;
    // Ổ âm sàn ở dưới sàn nên dây phải với xa hơn (0.86 m thay vì 0.78 m).
    const reachM =
      entry.instanceId === FLOOR_OUTLET_ID
        ? FLOOR_OUTLET_MAX_CORD_REACH_M
        : DIGITAL_TIMER_MAX_CORD_REACH_M;
    for (const s of preferredOrder) {
      if (s >= oRt.outlet.socketAnchors.length) continue;
      const occ = occupiedByKey.get(`${entry.instanceId}:${s}`);
      if (occ && occ !== timerInstanceId) continue;
      oRt.outlet.getSocketWorldTransform(s, _sockWorldPos, _sockWorldQuat);
      const distM = _grommetWorldPos.distanceTo(_sockWorldPos);
      if (distM <= reachM) {
        if (!best || distM < best.distanceM - 0.01) {
          best = { outletId: entry.instanceId, socketIndex: s, distanceM: distM };
        }
      }
    }
  }

  return best;
}

/**
 * Updates the 2-prong brass plug position and dynamic flexible black power cord
 * while the user drags the plug across the workbench in 3D, snapping to any
 * nearby free socket on any standalone Điện Quang 220V power strip.
 */
export function dragDigitalTimerAcPlugAtWorldPoint(
  timerObj: THREE.Object3D,
  worldPoint: THREE.Vector3,
  outlets: PowerOutletWorldEntry[],
  occupiedByKey: Map<string, string>,
  timerInstanceId: string,
): { nearOutletId: string | null; nearSocketIndex: number } {
  const rt = getDigitalTimerRuntime(timerObj);
  if (!rt) return { nearOutletId: null, nearSocketIndex: -1 };

  rt.isDraggingPlug = true;
  computeGrommetLocalPos(rt.assemblyRoot, rt.timer, _grommetLocalPos);

  _dragLocalTarget.copy(worldPoint);
  rt.assemblyRoot.worldToLocal(_dragLocalTarget);

  const snap = findNearestOutletSocketAtWorldPoint(
    worldPoint,
    outlets,
    occupiedByKey,
    timerInstanceId,
  );

  // Clear previous highlights on all outlets and show green snap ring on hovered socket
  for (const o of outlets) {
    const oRt = getPowerOutletRuntime(o.group);
    if (!oRt) continue;
    if (snap && o.instanceId === snap.outletId) {
      oRt.highlightSocketIndex = snap.socketIndex;
      oRt.highlightMode = 'snap';
      oRt.outlet.setSocketHighlight(snap.socketIndex, 'snap');
    } else {
      // Show subtle blue ready indicator on first free socket while user is dragging a plug
      const freeIdx = [1, 0, 2].find((s) => {
        const occ = occupiedByKey.get(`${o.instanceId}:${s}`);
        return !occ || occ === timerInstanceId;
      });
      oRt.highlightSocketIndex = freeIdx ?? null;
      oRt.highlightMode = 'ready';
      oRt.outlet.setSocketHighlight(freeIdx ?? null, 'ready');
    }
  }

  let snapLocal: { pos: THREE.Vector3; quat: THREE.Quaternion } | null = null;
  if (snap) {
    worldTransformToAssemblyLocal(
      rt.assemblyRoot,
      snap.worldPos,
      snap.worldQuat,
      _sockLocalPos,
      _sockLocalQuat,
    );
    snapLocal = { pos: _sockLocalPos, quat: _sockLocalQuat };
    rt.lastTargetLocalPos.copy(_sockLocalPos);
    rt.lastTargetLocalQuat.copy(_sockLocalQuat);
    rt.hasValidTargetLocal = true;
  }

  rt.acCord.updatePlugDragged(_dragLocalTarget, _grommetLocalPos, snapLocal);
  rt.dragNearOutletId = snap ? snap.outletId : null;
  rt.dragNearSocketIndex = snap ? snap.socketIndex : -1;

  return {
    nearOutletId: rt.dragNearOutletId,
    nearSocketIndex: rt.dragNearSocketIndex,
  };
}

export function clearAllPowerOutletHighlights(
  outlets: PowerOutletWorldEntry[],
): void {
  for (const o of outlets) {
    const oRt = getPowerOutletRuntime(o.group);
    if (!oRt) continue;
    oRt.highlightSocketIndex = null;
    oRt.outlet.setSocketHighlight(null);
  }
}

export function syncPowerOutletFromInstanceState(
  obj: THREE.Object3D,
  state?: SceneInstance['instanceState'],
): void {
  const oRt = getPowerOutletRuntime(obj);
  if (!oRt || !state) return;
  const masterOn = state.outletPowerOn !== false;
  oRt.masterPowerOn = masterOn;
  if (oRt.lastAppliedMasterPower !== masterOn) {
    oRt.outlet.setMasterPower(masterOn);
    oRt.lastAppliedMasterPower = masterOn;
  }
}

export function syncDigitalTimerFromInstanceState(
  obj: THREE.Object3D,
  state?: SceneInstance['instanceState'],
): void {
  const rt = getDigitalTimerRuntime(obj);
  if (!rt || !state) return;

  if (typeof state.timerAcPlugged === 'boolean') {
    rt.acPlugged = state.timerAcPlugged;
  }
  if (state.timerConnectedOutletId !== undefined) {
    rt.connectedOutletId = state.timerConnectedOutletId;
  }
  if (
    typeof state.timerSocketIndex === 'number' &&
    state.timerSocketIndex >= 0 &&
    state.timerSocketIndex <= 2
  ) {
    rt.activeSocketIndex = state.timerSocketIndex;
  }
  if (typeof state.timerPowerOn === 'boolean') {
    rt.powerOn = state.timerPowerOn;
  }
  if (state.timerRange === '9.999' || state.timerRange === '99.99') {
    rt.range = state.timerRange;
  }
  if (
    state.timerMode &&
    (TIMER_MODES as readonly string[]).includes(state.timerMode)
  ) {
    rt.mode = state.timerMode as TimerMode;
  }
  if (
    typeof state.timerElapsedSec === 'number' &&
    Number.isFinite(state.timerElapsedSec)
  ) {
    rt.elapsedTime = Math.max(0, state.timerElapsedSec);
  }
  if (typeof state.timerRunning === 'boolean') {
    rt.timerRunning = state.timerRunning;
  }
  if (typeof state.timerShowLabels === 'boolean') {
    rt.showLabels = state.timerShowLabels;
  }
  if (state.timerActivePart !== undefined) {
    rt.activePart = state.timerActivePart;
  }
  if (state.timerNotice !== undefined) {
    rt.notice = state.timerNotice;
  }
}

/**
 * Dây ổ cắm nối dài Điện Quang dài bao nhiêu thì vẫn cắm được tới ổ âm sàn?
 * Dây nối dài chuẩn ~1,5 m: một phần đã cuộn trên bàn làm dây dự trữ, phần
 * còn lại đi từ cuộn dây qua mép bàn, võng xuống gầm bàn rồi vào miệng ổ.
 * Với ổ âm sàn đặt lệch phải 0,30 m / lùi sau 0,28 m so với tâm bàn, dây
 * đủ dài khi ổ nối dài cách ổ âm sàn không quá ~1,1 m theo chiều ngang.
 * Vượt quá thì coi như đã rút phích: dây ẩn đi, phích ẩn theo.
 */
export const STRIP_POWER_CORD_MAX_REACH_M = 1.1;

/** Dây ổ nối dài có cắm được tới ổ âm sàn không (ổ trên bàn + đủ gần). */
export function isStripPowerCordConnected(
  stripWorldX: number,
  stripWorldY: number,
  stripWorldZ: number,
  outletWorldX: number,
  outletWorldZ: number,
  benchSurfaceY: number,
): boolean {
  if (Math.abs(stripWorldY - benchSurfaceY) > 0.05) return false;
  const dx = stripWorldX - outletWorldX;
  const dz = stripWorldZ - outletWorldZ;
  return Math.hypot(dx, dz) <= STRIP_POWER_CORD_MAX_REACH_M;
}

const _stripCordV1 = new THREE.Vector3();
const _stripCordV2 = new THREE.Vector3();
const _stripCordV3 = new THREE.Vector3();
const _stripCordQ1 = new THREE.Quaternion();
const _stripCordM1 = new THREE.Matrix4();

/**
 * Vẽ lại dây nối dài trắng của ổ Điện Quang (đợt sửa 3): từ đầu dây ở ổ
 * nối dài, cuộn dây trên bàn (giữ nguyên 2 vòng cuộn), qua mép bàn gần
 * nhất theo hướng tới ổ âm sàn, võng xuống gầm bàn rồi cắm vào cụm ổ 2
 * chân tròn của ổ âm sàn ĐỘC LẬP. Chỉ rebuild khi hash vị trí/góc/nắp ổ
 * đổi (như dây dao động kí). Khi ổ nối dài rời bàn hoặc kéo ra xa quá tầm
 * dây thì ẩn dây đi (đã rút phích).
 */
function updateStripPowerCord(
  rt: PowerOutletRuntimeData,
  benchSurfaceY: number,
  floorOutlet: StandaloneFloorOutletState | undefined,
): void {
  const stripGroup = rt.outlet.stripGroup;
  const cordMesh = rt.outlet.cordMesh;
  stripGroup.updateMatrixWorld(true);
  stripGroup.getWorldPosition(_stripCordV1);
  const stripX = _stripCordV1.x;
  const stripY = _stripCordV1.y;
  const stripZ = _stripCordV1.z;
  stripGroup.getWorldQuaternion(_stripCordQ1);
  const yaw = new THREE.Euler().setFromQuaternion(_stripCordQ1).y;
  const connected =
    floorOutlet !== undefined &&
    isStripPowerCordConnected(
      stripX,
      stripY,
      stripZ,
      floorOutlet.build.group.position.x,
      floorOutlet.build.group.position.z,
      benchSurfaceY,
    );
  const hash = connected
    ? `${stripX.toFixed(2)},${stripZ.toFixed(2)},${yaw.toFixed(2)},${floorOutlet?.lidOpen ? 'open' : 'shut'}`
    : 'disconnected';
  if (hash === rt.cordHash) {
    rt.cordConnected = connected;
    return;
  }
  rt.cordHash = hash;
  rt.cordConnected = connected;
  cordMesh.visible = connected;
  if (!connected || !floorOutlet) return;

  // Đầu dây tại cụm ổ 2 chân tròn của ổ âm sàn (tọa độ thế giới).
  floorOutlet.build.group.getWorldPosition(_stripCordV2);
  floorOutlet.build.group.getWorldQuaternion(_stripCordQ1);
  _stripCordV3
    .set(
      -0.02,
      floorOutlet.lidOpen ? 0.034 : 0.006,
      floorOutlet.lidOpen ? 0.022 : 0.075,
    )
    .applyQuaternion(_stripCordQ1)
    .add(_stripCordV2);
  const plugX = _stripCordV3.x;
  const plugY = _stripCordV3.y;
  const plugZ = _stripCordV3.z;

  // Mép bàn gần nhất theo hướng từ ổ nối dài tới ổ âm sàn (bàn 2,0 × 1,0 m).
  const dirX = plugX - stripX;
  const dirZ = plugZ - stripZ;
  const dirLen = Math.hypot(dirX, dirZ) || 1;
  const ux = dirX / dirLen;
  const uz = dirZ / dirLen;
  let tEdge = Infinity;
  if (ux > 1e-6) tEdge = Math.min(tEdge, (1 - stripX) / ux);
  else if (ux < -1e-6) tEdge = Math.min(tEdge, (-1 - stripX) / ux);
  if (uz > 1e-6) tEdge = Math.min(tEdge, (0.5 - stripZ) / uz);
  else if (uz < -1e-6) tEdge = Math.min(tEdge, (-0.5 - stripZ) / uz);
  if (!Number.isFinite(tEdge) || tEdge < 0.05) tEdge = 0.05;
  const edgeX = stripX + ux * tEdge;
  const edgeZ = stripZ + uz * tEdge;
  const topY = benchSurfaceY + 0.006;
  const underY = benchSurfaceY - 0.11;

  // Đường dây (tọa độ thế giới): cuộn dây trên bàn (theo ổ nối dài) →
  // mép bàn → võng xuống gầm bàn → cong vào miệng ổ.
  const ptsWorld: THREE.Vector3[] = [];
  for (const p of rt.outlet.cordCoilPoints) {
    ptsWorld.push(
      new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(stripGroup.matrixWorld),
    );
  }
  ptsWorld.push(
    new THREE.Vector3(edgeX - ux * 0.02, topY, edgeZ - uz * 0.02),
    new THREE.Vector3(edgeX + ux * 0.05, underY, edgeZ + uz * 0.05),
    new THREE.Vector3((plugX + edgeX) / 2, underY - 0.06, (plugZ + edgeZ) / 2),
    new THREE.Vector3(plugX, underY, plugZ),
    new THREE.Vector3(plugX, plugY, plugZ),
  );

  _stripCordM1.copy(stripGroup.matrixWorld).invert();
  const ptsLocal = ptsWorld.map((p) => p.applyMatrix4(_stripCordM1));
  const newGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(ptsLocal),
    96,
    0.035,
    12,
    false,
  );
  cordMesh.geometry.dispose();
  cordMesh.geometry = newGeo;
}

export function stepDigitalTimerWorld(
  timerEntries: DigitalTimerWorldEntry[],
  outletEntries: PowerOutletWorldEntry[],
  dt: number,
  onAutoUnplug?: (
    timerInstanceId: string,
    reason: 'removed' | 'out-of-range' | 'floor-lid-closed',
  ) => void,
  benchSurfaceY?: number,
  floorOutlet?: StandaloneFloorOutletState,
): boolean {
  let needsRender = false;
  const clampedDt = Math.min(dt, 0.1);

  // 1. Index standalone 220V power strips and sync their master switch state
  const outletMap = new Map<
    string,
    { entry: PowerOutletWorldEntry; rt: PowerOutletRuntimeData }
  >();
  const occupiedByOutlet = new Map<
    string,
    Array<{ socketIndex: number; timerInstanceId: string }>
  >();

  for (const oEntry of outletEntries) {
    const oRt = getPowerOutletRuntime(oEntry.group);
    if (!oRt) continue;
    const prevMaster = oRt.lastAppliedMasterPower;
    syncPowerOutletFromInstanceState(oEntry.group, oEntry.instance.instanceState);
    if (prevMaster !== oRt.lastAppliedMasterPower) {
      needsRender = true;
    }
    outletMap.set(oEntry.instanceId, { entry: oEntry, rt: oRt });
    occupiedByOutlet.set(oEntry.instanceId, []);
    // Đợt sửa 3: vẽ lại dây nối dài trắng xuống ổ điện âm sàn độc lập.
    if (benchSurfaceY !== undefined) {
      updateStripPowerCord(oRt, benchSurfaceY, floorOutlet);
    }
  }

  // Ổ điện âm sàn: chỉ là đích ghim được khi nắp đang MỞ (khối ổ đã bật
  // lên). Đậy nắp thì ổ biến khỏi map → đồng hồ đang cắm sẽ tự rút
  // (lý do 'floor-lid-closed'). Không đưa vào vòng lặp outletEntries
  // trên kia để không vẽ dây nối dài cho chính nó.
  if (floorOutlet?.build && floorOutlet.lidOpen) {
    const floorRt = getPowerOutletRuntime(floorOutlet.build.socketBlock);
    if (floorRt) {
      outletMap.set(FLOOR_OUTLET_ID, {
        entry: {
          instanceId: FLOOR_OUTLET_ID,
          group: floorOutlet.build.socketBlock,
          instance: FLOOR_OUTLET_SCENE_INSTANCE,
        },
        rt: floorRt,
      });
      occupiedByOutlet.set(FLOOR_OUTLET_ID, []);
    }
  }

  // Phích 2 chân trắng của ổ nối dài chỉ lộ ra khi mở nắp ổ âm sàn VÀ có
  // ít nhất một ổ nối dài đang cắm dây; đậy nắp hoặc rút hết ổ thì ẩn.
  if (floorOutlet) {
    floorOutlet.build.stripPlugGroup.visible =
      floorOutlet.lidOpen &&
      [...outletMap.values()].some((v) => v.rt.cordConnected);
  }

  const anyPlugBeingDragged = timerEntries.some(
    (te) => getDigitalTimerRuntime(te.group)?.isDraggingPlug,
  );

  // 2. Step each digital timer instance
  for (const { instanceId, group, instance } of timerEntries) {
    const rt = getDigitalTimerRuntime(group);
    if (!rt) continue;

    syncDigitalTimerFromInstanceState(group, instance.instanceState);

    // Resolve external connected outlet (if plugged)
    let connectedOutlet =
      rt.acPlugged && rt.connectedOutletId
        ? outletMap.get(rt.connectedOutletId) ?? null
        : null;

    // Fallback: if timerAcPlugged was true from a saved state without connectedOutletId, try nearest outlet in range
    if (rt.acPlugged && !connectedOutlet && !rt.connectedOutletId && outletEntries.length > 0) {
      const occMap = new Map<string, string>();
      for (const [oid, arr] of occupiedByOutlet.entries()) {
        for (const item of arr) {
          occMap.set(`${oid}:${item.socketIndex}`, item.timerInstanceId);
        }
      }
      const fallback = findBestAvailableOutletSocketForTimer(
        group,
        outletEntries,
        occMap,
        instanceId,
      );
      if (fallback) {
        rt.connectedOutletId = fallback.outletId;
        rt.activeSocketIndex = fallback.socketIndex;
        connectedOutlet = outletMap.get(fallback.outletId) ?? null;
        if (instance.instanceState) {
          instance.instanceState.timerConnectedOutletId = fallback.outletId;
          instance.instanceState.timerSocketIndex = fallback.socketIndex;
        }
      }
    }

    // Validate reach & existence of connected outlet
    if (rt.acPlugged && !rt.isDraggingPlug) {
      if (!connectedOutlet) {
        // Đậy nắp ổ âm sàn trong lúc đồng hồ đang cắm vào nó thì rút phích.
        const wasFloorOutlet = rt.connectedOutletId === FLOOR_OUTLET_ID;
        rt.acPlugged = false;
        rt.connectedOutletId = null;
        rt.timerRunning = false;
        if (instance.instanceState) {
          instance.instanceState.timerAcPlugged = false;
          instance.instanceState.timerConnectedOutletId = null;
          instance.instanceState.timerRunning = false;
        }
        onAutoUnplug?.(instanceId, wasFloorOutlet ? 'floor-lid-closed' : 'removed');
        needsRender = true;
      } else {
        // Compute distance between timer rear grommet and target socket in world space
        rt.assemblyRoot.updateWorldMatrix(true, true);
        rt.timer.acGrommetAnchor.getWorldPosition(_grommetWorldPos);
        connectedOutlet.rt.outlet.getSocketWorldTransform(
          rt.activeSocketIndex,
          _sockWorldPos,
          _sockWorldQuat,
        );
        const worldDist = _grommetWorldPos.distanceTo(_sockWorldPos);
        if (worldDist > DIGITAL_TIMER_MAX_CORD_REACH_M + 0.08) {
          rt.acPlugged = false;
          rt.connectedOutletId = null;
          rt.timerRunning = false;
          connectedOutlet = null;
          if (instance.instanceState) {
            instance.instanceState.timerAcPlugged = false;
            instance.instanceState.timerConnectedOutletId = null;
            instance.instanceState.timerRunning = false;
          }
          onAutoUnplug?.(instanceId, 'out-of-range');
          needsRender = true;
        } else {
          // Record socket occupancy & update target local transform in timer space
          occupiedByOutlet.get(connectedOutlet.entry.instanceId)?.push({
            socketIndex: rt.activeSocketIndex,
            timerInstanceId: instanceId,
          });
          worldTransformToAssemblyLocal(
            rt.assemblyRoot,
            _sockWorldPos,
            _sockWorldQuat,
            rt.lastTargetLocalPos,
            rt.lastTargetLocalQuat,
          );
          rt.hasValidTargetLocal = true;
        }
      }
    }

    rt.outletPowerOn = connectedOutlet ? connectedOutlet.rt.masterPowerOn : false;
    const powered = rt.acPlugged && rt.outletPowerOn && rt.powerOn;

    // Advance live timer counting when running and powered
    if (powered && rt.timerRunning) {
      const maxTime = rt.range === '9.999' ? 9.999 : 99.99;
      const step = rt.mode === 'T' ? clampedDt * 0.85 : clampedDt;
      rt.elapsedTime = (rt.elapsedTime + step) % maxTime;
      if (instance.instanceState) {
        instance.instanceState.timerElapsedSec = rt.elapsedTime;
      }
      needsRender = true;
    } else if (!powered && rt.timerRunning) {
      rt.timerRunning = false;
      if (instance.instanceState) {
        instance.instanceState.timerRunning = false;
      }
    }

    // 1. Animate AC Plug & Flexible Cord when not manually dragged
    if (!rt.isDraggingPlug) {
      const targetPlug = rt.acPlugged && connectedOutlet ? 1 : 0;
      const prevPlug = rt.currentPlugProgress;
      rt.currentPlugProgress = THREE.MathUtils.damp(
        rt.currentPlugProgress,
        targetPlug,
        10,
        clampedDt,
      );

      computeGrommetLocalPos(rt.assemblyRoot, rt.timer, _grommetLocalPos);
      if (rt.currentPlugProgress > 0.002 && rt.hasValidTargetLocal) {
        rt.acCord.updatePlugToTarget(
          rt.currentPlugProgress,
          rt.lastTargetLocalPos,
          rt.lastTargetLocalQuat,
          _grommetLocalPos,
        );
      } else {
        rt.currentPlugProgress = 0;
        rt.acCord.updatePlugRest(_grommetLocalPos);
      }

      if (Math.abs(rt.currentPlugProgress - prevPlug) > 0.0005) {
        needsRender = true;
      }
    } else {
      needsRender = true;
    }

    // 2. Smoothly damp Toggle Switch (1) THANG ĐO
    const targetToggleRotX = rt.range === '9.999' ? -0.44 : 0.44;
    const prevToggle = rt.currentToggleRotX;
    rt.currentToggleRotX = THREE.MathUtils.damp(
      rt.currentToggleRotX,
      targetToggleRotX,
      18,
      clampedDt,
    );
    rt.timer.togglePivot.rotation.x = rt.currentToggleRotX;
    if (Math.abs(rt.currentToggleRotX - prevToggle) > 0.0005) {
      needsRender = true;
    }

    // 3. Smoothly damp Rotary Knob (2) MODE
    const targetKnobRotZ = -MODE_DISPLAY[rt.mode].angleRad;
    const prevKnob = rt.currentKnobRotZ;
    rt.currentKnobRotZ = THREE.MathUtils.damp(
      rt.currentKnobRotZ,
      targetKnobRotZ,
      16,
      clampedDt,
    );
    rt.timer.knobPivot.rotation.z = rt.currentKnobRotZ;
    if (Math.abs(rt.currentKnobRotZ - prevKnob) > 0.0005) {
      needsRender = true;
    }

    // 4. Spring physics for Red Push-Button (3) RESET
    if (rt.resetPressAmount > 0.001 || Math.abs(rt.resetPressVel) > 0.001) {
      const stiffness = 220;
      const damping = 18;
      const force =
        -stiffness * rt.resetPressAmount - damping * rt.resetPressVel;
      rt.resetPressVel += force * clampedDt;
      rt.resetPressAmount = Math.max(
        0,
        rt.resetPressAmount + rt.resetPressVel * clampedDt,
      );
      rt.timer.resetButtonMesh.position.z =
        rt.timer.resetRestZ - rt.resetPressAmount * 0.036;
      needsRender = true;
    } else {
      rt.resetPressAmount = 0;
      rt.resetPressVel = 0;
      rt.timer.resetButtonMesh.position.z = rt.timer.resetRestZ;
    }

    // 5. Smoothly damp Rear Power Switch (4) & Neon Red Glow
    const targetPowerRotX = rt.powerOn ? -0.28 : 0.28;
    const prevPowerRot = rt.currentPowerRotX;
    rt.currentPowerRotX = THREE.MathUtils.damp(
      rt.currentPowerRotX,
      targetPowerRotX,
      18,
      clampedDt,
    );
    rt.timer.powerRockerPivot.rotation.x = rt.currentPowerRotX;
    if (Math.abs(rt.currentPowerRotX - prevPowerRot) > 0.0005) {
      needsRender = true;
    }

    const targetEmissive = powered ? 1.85 : 0.04;
    rt.timer.powerRockerMaterial.emissiveIntensity = THREE.MathUtils.damp(
      rt.timer.powerRockerMaterial.emissiveIntensity,
      targetEmissive,
      12,
      clampedDt,
    );
    rt.timer.powerGlowLight.intensity = THREE.MathUtils.damp(
      rt.timer.powerGlowLight.intensity,
      powered ? 0.65 : 0,
      12,
      clampedDt,
    );

    // 6. Highlight DIN-5 Photogate Sockets (5) based on active MODE
    const activeA =
      powered &&
      (rt.mode === 'A' ||
        rt.mode === 'A+B' ||
        rt.mode === 'A<->B' ||
        rt.mode === 'T');
    const activeB =
      powered && (rt.mode === 'B' || rt.mode === 'A+B' || rt.mode === 'A<->B');
    const activeC = powered;

    const ringA = rt.timer.socketRingA.material as THREE.MeshStandardMaterial;
    const ringB = rt.timer.socketRingB.material as THREE.MeshStandardMaterial;
    const ringC = rt.timer.socketRingC.material as THREE.MeshStandardMaterial;

    ringA.emissive.setHex(activeA ? 0x0284c7 : 0x000000);
    ringA.emissiveIntensity = activeA ? 0.35 : 0;

    ringB.emissive.setHex(activeB ? 0x0284c7 : 0x000000);
    ringB.emissiveIntensity = activeB ? 0.35 : 0;

    ringC.emissive.setHex(activeC ? 0xd97706 : 0x000000);
    ringC.emissiveIntensity = activeC ? 0.25 : 0;

    // 7. Update 4-Digit 7-Segment Red LED Canvas Texture only when changed
    const displayElapsedTime =
      !rt.timerRunning && rt.elapsedTime > 0
        ? computeSimulatedInstrumentReading(
            'digital-timer-mc964',
            rt.elapsedTime,
            instanceId,
            {
              rangeKey: rt.range === '99.99' ? '99.99s' : '9.999s',
              minClamp: 0,
              maxClamp: rt.range === '9.999' ? 9.999 : 99.99,
            },
          ).displayedValue
        : rt.elapsedTime;
    const formattedReading = formatTimerReading(displayElapsedTime, rt.range);
    if (
      rt.lastLedPowered !== powered ||
      rt.lastLedReading !== formattedReading ||
      rt.lastLedMode !== rt.mode ||
      rt.lastLedRange !== rt.range
    ) {
      rt.timer.ledDisplay.update(displayElapsedTime, rt.range, powered);
      rt.lastLedPowered = powered;
      rt.lastLedReading = formattedReading;
      rt.lastLedMode = rt.mode;
      rt.lastLedRange = rt.range;
      needsRender = true;
    }

    telemetryByInstance.set(instanceId, {
      acPlugged: rt.acPlugged,
      connectedOutletId: rt.connectedOutletId,
      outletPowerOn: rt.outletPowerOn,
      powerOn: rt.powerOn,
      powered,
      range: rt.range,
      mode: rt.mode,
      elapsedTime: rt.elapsedTime,
      formattedReading,
      timerRunning: rt.timerRunning,
      showLabels: rt.showLabels,
      activePart: rt.activePart,
      notice: rt.notice,
      activeSocketIndex: rt.activeSocketIndex,
    });
  }

  // 3. Publish outlet telemetry & clear idle highlights when no plug is being dragged
  for (const oEntry of outletEntries) {
    const info = outletMap.get(oEntry.instanceId);
    if (!info) continue;
    const occList = occupiedByOutlet.get(oEntry.instanceId) ?? [];
    if (!anyPlugBeingDragged && info.rt.highlightSocketIndex !== null) {
      info.rt.highlightSocketIndex = null;
      info.rt.outlet.setSocketHighlight(null);
    }
    outletTelemetryByInstance.set(oEntry.instanceId, {
      masterPowerOn: info.rt.masterPowerOn,
      occupiedSockets: occList,
      occupiedCount: occList.length,
    });
  }

  return needsRender;
}

export {
  formatTimerReading,
  MODE_DISPLAY,
  RANGE_DISPLAY,
  TIMER_MODES,
  type PartId,
  type RangeMode,
  type TimerMode,
};
