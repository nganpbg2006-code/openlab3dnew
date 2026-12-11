import * as THREE from 'three';
import type { ProceduralArchetype, SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import { BENCH_SURFACE_Y } from './dong-co-moi-truong-phong-lab';
import {
  createLaserDevice,
  createOpticDevice,
  setOpticLensCracked,
  type LaserDeviceRig,
  type OpticDeviceRig,
} from './laser/luoi';
import {
  BEAM_HEIGHT_Y,
  simulateOpticsWorld,
} from './laser/truy-vet-tia';
import type {
  OpticalDeviceType,
  OpticInstanceSimulation,
  WorldLaserSource,
  WorldOpticElement,
  WorldSimulationResult,
} from './laser/kieu-du-lieu';

/**
 * Scales `laser.git` cm coordinates to OpenLab 3D workbench meters.
 * Laser box ≈ 9.3 × 7.1 cm, glass lenses ≈ 13.6 cm tall, prism side ≈ 13.0 cm.
 */
export const LASER_OPTICS_WORLD_SCALE = 0.0155;
export const LASER_WORLD_HALF_X_M = 1.17;
export const LASER_WORLD_HALF_Z_M = 0.36;

export type OpticArchetype =
  | 'optic-prism-60'
  | 'optic-lens-converging'
  | 'optic-lens-diverging'
  | 'optic-lens-plano-convex'
  | 'optic-lens-plano-concave';

export type LaserOrOpticArchetype = 'laser-3beam-source' | OpticArchetype;

export function isOpticArchetype(arch?: string): arch is OpticArchetype {
  return (
    arch === 'optic-prism-60' ||
    arch === 'optic-lens-converging' ||
    arch === 'optic-lens-diverging' ||
    arch === 'optic-lens-plano-convex' ||
    arch === 'optic-lens-plano-concave'
  );
}

export function isLaserOrOpticArchetype(arch?: string): arch is LaserOrOpticArchetype {
  return arch === 'laser-3beam-source' || isOpticArchetype(arch);
}

export function archetypeToOpticalDeviceType(arch: OpticArchetype): OpticalDeviceType {
  switch (arch) {
    case 'optic-prism-60':
      return 'prism';
    case 'optic-lens-converging':
      return 'converging';
    case 'optic-lens-diverging':
      return 'diverging';
    case 'optic-lens-plano-convex':
      return 'plano-convex';
    case 'optic-lens-plano-concave':
      return 'plano-concave';
  }
}

// Zero-GC scratch vectors
const _vec3B = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _projVec = new THREE.Vector3();

export interface LaserSourceRuntime {
  kind: 'laser-source';
  rig: LaserDeviceRig;
  beams: [boolean, boolean, boolean];
  interactionMode: 'move' | 'rotate';
  switchAngles: [number, number, number];
  hovered: boolean;
  activeDrag: 'move' | 'rotate' | null;
}

export interface OpticElementRuntime {
  kind: 'optic-element';
  type: OpticalDeviceType;
  rig: OpticDeviceRig;
  ior: number;
  showAnnotations: boolean;
  whiteDispersion: boolean;
  interactionMode: 'move' | 'rotate';
  hovered: boolean;
  activeDrag: 'move' | 'rotate' | null;
}

export interface LaserWorldRaysRuntime {
  root: THREE.Group;
  raysGroup: THREE.Group;
  guidesGroup: THREE.Group;
  unitCylGeo: THREE.CylinderGeometry;
  lastSignature: string;
  simulation: WorldSimulationResult;
  /**
   * Nhịp vẽ lại hình học tia khi đang kéo đèn/thấu kính (đợt sửa 3, việc 2):
   * rebuild toàn bộ hình học tia (dispose + tạo lại mọi cylinder/đường đứt
   * nét) mỗi lần signature đổi là phần đắt nhất khi kéo — signature đổi gần
   * như mỗi lần di chuột. Trong lúc kéo, chỉ rebuild tối đa 1 lần / 80 ms;
   * mô phỏng (tính toán tia + cảnh báo nguy hiểm) vẫn chạy mỗi lần gọi để
   * cảnh báo luôn cập nhật. Khi thả chuột, rebuild lần cuối ngay.
   */
  lastRebuildMs: number;
  pendingRebuild: boolean;
}

/** Khoảng tối thiểu giữa hai lần rebuild hình học tia khi đang kéo (ms). */
const LASER_DRAG_REBUILD_MIN_MS = 80;

export type LaserUnitTelemetry =
  | {
      kind: 'laser';
      beams: [boolean, boolean, boolean];
      interactionMode: 'move' | 'rotate';
      anyBeamHitOptic: boolean;
    }
  | {
      kind: 'optic';
      opticSim: OpticInstanceSimulation;
      interactionMode: 'move' | 'rotate';
    };

export interface ProjectedLaserOpticsCallout {
  key: string;
  text: string;
  x: number;
  y: number;
  color: string;
}

const telemetryByInstance = new Map<string, LaserUnitTelemetry>();
let latestWorldSimulation: WorldSimulationResult = {
  segments: [],
  virtualSegments: [],
  normals: [],
  angleArcs: [],
  labels: [],
  axisLines: [],
  focusMarkers: [],
  perOptic: {},
  anyBeamHitOptic: false,
};

function disposeGroupExceptShared(
  root: THREE.Object3D,
  sharedGeo?: THREE.BufferGeometry,
): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.LineLoop
    ) {
      if (obj.geometry && obj.geometry !== sharedGeo) {
        obj.geometry.dispose();
      }
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
}

function addBeamCylinder(
  unitCylGeo: THREE.CylinderGeometry,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  y: number,
  radius: number,
  colorHex: string,
  opacity: number,
  renderOrder: number,
  parent: THREE.Group,
): void {
  const dx = endX - startX;
  const dz = endZ - startZ;
  const len = Math.hypot(dx, dz);
  if (len < 0.005) return;

  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(unitCylGeo, mat);
  mesh.position.set((startX + endX) * 0.5, y, (startZ + endZ) * 0.5);
  mesh.scale.set(radius, len, radius);
  _vec3B.set(dx / len, 0, dz / len);
  mesh.quaternion.setFromUnitVectors(_upY, _vec3B);
  mesh.renderOrder = renderOrder;
  mesh.userData = { isVisualEffect: true, nonPickable: true };
  mesh.raycast = () => {};
  parent.add(mesh);
}

export function buildLaserSourceModel(isSoftwareGl = false): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'laser_3beam_source_root';

  const scaled = new THREE.Group();
  scaled.scale.setScalar(LASER_OPTICS_WORLD_SCALE);
  wrapper.add(scaled);

  const maxAniso = isSoftwareGl ? 1 : 8;
  const rig = createLaserDevice(maxAniso);
  scaled.add(rig.group);

  const runtime: LaserSourceRuntime = {
    kind: 'laser-source',
    rig,
    beams: [false, false, false],
    interactionMode: 'move',
    switchAngles: [-0.2, -0.2, -0.2],
    hovered: false,
    activeDrag: null,
  };

  wrapper.userData.laserSourceRuntime = runtime;
  return wrapper;
}

export function buildOpticElementModel(type: OpticalDeviceType): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `optic_element_${type}_root`;

  const scaled = new THREE.Group();
  scaled.scale.setScalar(LASER_OPTICS_WORLD_SCALE);
  wrapper.add(scaled);

  const rig = createOpticDevice(type);
  scaled.add(rig.group);

  const runtime: OpticElementRuntime = {
    kind: 'optic-element',
    type,
    rig,
    ior: 1.5,
    showAnnotations: false,
    whiteDispersion: false,
    interactionMode: 'move',
    hovered: false,
    activeDrag: null,
  };

  wrapper.userData.opticElementRuntime = runtime;
  return wrapper;
}

export function getLaserSourceRuntime(
  obj: THREE.Object3D | null | undefined,
): LaserSourceRuntime | null {
  if (!obj) return null;
  if (obj.userData?.laserSourceRuntime) {
    return obj.userData.laserSourceRuntime as LaserSourceRuntime;
  }
  for (const child of obj.children) {
    if (child.userData?.laserSourceRuntime) {
      return child.userData.laserSourceRuntime as LaserSourceRuntime;
    }
  }
  return null;
}

export function getOpticElementRuntime(
  obj: THREE.Object3D | null | undefined,
): OpticElementRuntime | null {
  if (!obj) return null;
  if (obj.userData?.opticElementRuntime) {
    return obj.userData.opticElementRuntime as OpticElementRuntime;
  }
  for (const child of obj.children) {
    if (child.userData?.opticElementRuntime) {
      return child.userData.opticElementRuntime as OpticElementRuntime;
    }
  }
  return null;
}

function updateUnitRingOpacity(obj: THREE.Object3D): void {
  const lRt = getLaserSourceRuntime(obj);
  if (lRt) {
    const baseRotate = lRt.interactionMode === 'rotate' ? 0.42 : 0.0;
    const op =
      lRt.activeDrag === 'rotate'
        ? 0.92
        : lRt.hovered || lRt.activeDrag === 'move'
          ? 0.62
          : baseRotate;
    lRt.rig.rotationRing.ringMat.opacity = op;
    lRt.rig.rotationRing.tickMat.opacity = op * 0.88;
    return;
  }
  const oRt = getOpticElementRuntime(obj);
  if (oRt) {
    const baseRotate = oRt.interactionMode === 'rotate' ? 0.42 : 0.0;
    const op =
      oRt.activeDrag === 'rotate'
        ? 0.92
        : oRt.hovered || oRt.activeDrag === 'move'
          ? 0.62
          : baseRotate;
    oRt.rig.rotationRing.ringMat.opacity = op;
    oRt.rig.rotationRing.tickMat.opacity = op * 0.88;
  }
}

export function syncLaserSourceFromInstanceState(
  obj: THREE.Object3D,
  state?: SceneInstance['instanceState'],
): void {
  const rt = getLaserSourceRuntime(obj);
  if (!rt || !state) return;

  if (Array.isArray(state.laserBeams) && state.laserBeams.length === 3) {
    rt.beams = [
      Boolean(state.laserBeams[0]),
      Boolean(state.laserBeams[1]),
      Boolean(state.laserBeams[2]),
    ];
  }
  if (state.laserInteractionMode === 'move' || state.laserInteractionMode === 'rotate') {
    rt.interactionMode = state.laserInteractionMode;
  }

  rt.beams.forEach((on, i) => {
    const swMat = rt.rig.switchMaterials[i];
    const apMat = rt.rig.apertureMaterials[i];
    if (on) {
      swMat.color.setHex(0xffffff);
      swMat.emissive.setHex(0x991b1b);
      swMat.emissiveIntensity = 0.28;
      apMat.color.setHex(0xff1e56);
      apMat.emissive.setHex(0xff1e56);
      apMat.emissiveIntensity = 2.0;
    } else {
      swMat.color.setHex(0x888888);
      swMat.emissive.setHex(0x000000);
      swMat.emissiveIntensity = 0;
      apMat.color.setHex(0x1e293b);
      apMat.emissive.setHex(0x000000);
      apMat.emissiveIntensity = 0;
    }
  });

  updateUnitRingOpacity(obj);
}

export function syncOpticElementFromInstanceState(
  obj: THREE.Object3D,
  state?: SceneInstance['instanceState'],
): void {
  const rt = getOpticElementRuntime(obj);
  if (!rt || !state) return;

  if (typeof state.laserOpticIor === 'number') {
    rt.ior = THREE.MathUtils.clamp(state.laserOpticIor, 1.33, 2.0);
    rt.rig.glassMaterial.ior = rt.ior;
  }
  rt.showAnnotations = false;
  if (typeof state.laserWhiteDispersion === 'boolean') {
    rt.whiteDispersion = rt.type === 'prism' && state.laserWhiteDispersion;
  }
  if (state.laserInteractionMode === 'move' || state.laserInteractionMode === 'rotate') {
    rt.interactionMode = state.laserInteractionMode;
  }

  updateUnitRingOpacity(obj);
}

export function createLaserWorldRaysRoot(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'laser_world_rays_root';
  root.position.set(0, BENCH_SURFACE_Y, 0);
  root.scale.setScalar(LASER_OPTICS_WORLD_SCALE);
  root.userData = { isVisualEffect: true, nonPickable: true };

  const raysGroup = new THREE.Group();
  raysGroup.name = 'laser_world_rays';
  raysGroup.userData = { isVisualEffect: true, nonPickable: true };
  root.add(raysGroup);

  const guidesGroup = new THREE.Group();
  guidesGroup.name = 'laser_world_guides';
  guidesGroup.userData = { isVisualEffect: true, nonPickable: true };
  root.add(guidesGroup);

  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
  const runtime: LaserWorldRaysRuntime = {
    root,
    raysGroup,
    guidesGroup,
    unitCylGeo,
    lastSignature: '',
    simulation: latestWorldSimulation,
    lastRebuildMs: 0,
    pendingRebuild: false,
  };
  root.userData.laserWorldRaysRuntime = runtime;
  return root;
}

export function disposeLaserWorldRaysRoot(root: THREE.Group): void {
  const rt = root.userData?.laserWorldRaysRuntime as LaserWorldRaysRuntime | undefined;
  if (!rt) return;
  disposeGroupExceptShared(rt.raysGroup, rt.unitCylGeo);
  disposeGroupExceptShared(rt.guidesGroup);
  rt.unitCylGeo.dispose();
  rt.raysGroup.clear();
  rt.guidesGroup.clear();
}

function rebuildWorldRaysAndGuides(
  rt: LaserWorldRaysRuntime,
  sim: WorldSimulationResult,
): void {
  disposeGroupExceptShared(rt.raysGroup, rt.unitCylGeo);
  rt.raysGroup.clear();

  for (const seg of sim.segments) {
    const isWhite = seg.color === '#F8FAFC' || seg.color === '#FFFFFF';
    addBeamCylinder(
      rt.unitCylGeo,
      seg.start.x,
      seg.start.z,
      seg.end.x,
      seg.end.z,
      BEAM_HEIGHT_Y,
      isWhite ? 0.046 : 0.04,
      seg.color,
      0.98,
      7,
      rt.raysGroup,
    );
    addBeamCylinder(
      rt.unitCylGeo,
      seg.start.x,
      seg.start.z,
      seg.end.x,
      seg.end.z,
      BEAM_HEIGHT_Y,
      isWhite ? 0.115 : 0.1,
      seg.color,
      isWhite ? 0.26 : 0.24,
      6,
      rt.raysGroup,
    );
    addBeamCylinder(
      rt.unitCylGeo,
      seg.start.x,
      seg.start.z,
      seg.end.x,
      seg.end.z,
      0.03,
      0.03,
      seg.color,
      isWhite ? 0.35 : 0.45,
      2,
      rt.raysGroup,
    );
  }

  for (const vSeg of sim.virtualSegments) {
    const pts = [
      new THREE.Vector3(vSeg.start.x, BEAM_HEIGHT_Y, vSeg.start.z),
      new THREE.Vector3(vSeg.end.x, BEAM_HEIGHT_Y, vSeg.end.z),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineDashedMaterial({
      color: 0xf472b6,
      dashSize: 0.45,
      gapSize: 0.3,
      transparent: true,
      opacity: 0.9,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    line.renderOrder = 7;
    line.userData = { isVisualEffect: true, nonPickable: true };
    line.raycast = () => {};
    rt.raysGroup.add(line);
  }

  disposeGroupExceptShared(rt.guidesGroup);
  rt.guidesGroup.clear();
}

/**
 * Thấu kính đã nứt do để quá lâu trong vùng tiêu điểm của tia laser.
 * Panel điều khiển (LaserOpticsControls) đánh dấu qua markOpticLensCracked()
 * khi tích lũy đủ 3 giây trong vùng nguy hiểm; vòng lặp render áp trạng thái
 * đó lên mặt kính 3D qua setOpticLensCracked(). Vết nứt không tự lành —
 * chỉ nút "Đặt lại" trong panel mới xóa (gọi markOpticLensCracked(id, false)).
 */
const crackedOpticInstanceIds = new Set<string>();

export function markOpticLensCracked(instanceId: string, cracked: boolean): void {
  if (cracked) crackedOpticInstanceIds.add(instanceId);
  else crackedOpticInstanceIds.delete(instanceId);
}

export function stepLaserOpticsWorld(
  worldRaysRoot: THREE.Group,
  laserEntries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  opticEntries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  dt: number,
): boolean {
  const raysRt = worldRaysRoot.userData?.laserWorldRaysRuntime as LaserWorldRaysRuntime | undefined;
  if (!raysRt) return false;

  let needsRender = false;
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);

  const worldLasers: WorldLaserSource[] = [];
  const worldOptics: WorldOpticElement[] = [];

  for (const { instance, object } of laserEntries) {
    const lRt = getLaserSourceRuntime(object);
    if (!lRt) continue;

    // Smoothly damp rocker switch angles & sync emissives
    for (let i = 0; i < 3; i++) {
      const on = lRt.beams[i];
      const targetRot = on ? 0.2 : -0.2;
      const prev = lRt.switchAngles[i];
      lRt.switchAngles[i] = THREE.MathUtils.damp(prev, targetRot, 18, clampedDt);
      if (Math.abs(lRt.switchAngles[i] - targetRot) < 0.002) {
        lRt.switchAngles[i] = targetRot;
      }
      lRt.rig.switchMeshes[i].rotation.z = lRt.switchAngles[i];
      if (Math.abs(lRt.switchAngles[i] - targetRot) > 0.004) {
        needsRender = true;
      }

      const swMat = lRt.rig.switchMaterials[i];
      const apMat = lRt.rig.apertureMaterials[i];
      if (on) {
        swMat.color.setHex(0xffffff);
        swMat.emissive.setHex(0x991b1b);
        swMat.emissiveIntensity = 0.28;
        apMat.color.setHex(0xff1e56);
        apMat.emissive.setHex(0xff1e56);
        apMat.emissiveIntensity = 2.0;
      } else {
        swMat.color.setHex(0x888888);
        swMat.emissive.setHex(0x000000);
        swMat.emissiveIntensity = 0;
        apMat.color.setHex(0x1e293b);
        apMat.emissive.setHex(0x000000);
        apMat.emissiveIntensity = 0;
      }
    }

    // Only emit beams onto the tabletop raytracer if sitting on the workbench surface
    if (Math.abs(object.position.y - BENCH_SURFACE_Y) < 0.045) {
      worldLasers.push({
        id: instance.instanceId,
        x: object.position.x / LASER_OPTICS_WORLD_SCALE,
        z: object.position.z / LASER_OPTICS_WORLD_SCALE,
        angle: -object.rotation.y,
        beams: [...lRt.beams] as [boolean, boolean, boolean],
      });
    }
  }

  for (const { instance, object } of opticEntries) {
    const oRt = getOpticElementRuntime(object);
    if (!oRt) continue;
    if (Math.abs(object.position.y - BENCH_SURFACE_Y) < 0.045) {
      worldOptics.push({
        id: instance.instanceId,
        type: oRt.type,
        x: object.position.x / LASER_OPTICS_WORLD_SCALE,
        z: object.position.z / LASER_OPTICS_WORLD_SCALE,
        angle: -object.rotation.y,
        ior: oRt.ior,
        showAnnotations: oRt.showAnnotations,
        whiteDispersion: oRt.whiteDispersion,
      });
    }
  }

  const sig = [
    ...worldLasers.map(
      (l) =>
        `L:${l.id}:${l.x.toFixed(3)}:${l.z.toFixed(3)}:${l.angle.toFixed(4)}:${l.beams.map((b) => (b ? 1 : 0)).join('')}`,
    ),
    ...worldOptics.map(
      (o) =>
        `O:${o.id}:${o.type}:${o.x.toFixed(3)}:${o.z.toFixed(3)}:${o.angle.toFixed(4)}:${o.ior.toFixed(3)}:${o.showAnnotations ? 1 : 0}:${o.whiteDispersion ? 1 : 0}`,
    ),
  ].join('|');

  if (sig !== raysRt.lastSignature) {
    raysRt.lastSignature = sig;
    // Mô phỏng luôn chạy mỗi lần signature đổi (rẻ, ~0,07 ms): cảnh báo
    // nguy hiểm + telemetry phải cập nhật ngay cả trong lúc kéo.
    const sim = simulateOpticsWorld(worldLasers, worldOptics, {
      halfW: LASER_WORLD_HALF_X_M / LASER_OPTICS_WORLD_SCALE,
      halfD: LASER_WORLD_HALF_Z_M / LASER_OPTICS_WORLD_SCALE,
    });
    raysRt.simulation = sim;
    latestWorldSimulation = sim;
    // Nhưng rebuild hình học tia (đắt: dispose + tạo lại mọi mesh) thì
    // throttle khi đang kéo đèn/thấu kính: tối đa 1 lần / 80 ms. Khi thả
    // chuột (không còn activeDrag) thì rebuild ngay để tia khớp vị trí cuối.
    const anyLaserDrag = [...laserEntries, ...opticEntries].some(({ object }) => {
      const lRt = getLaserSourceRuntime(object);
      if (lRt?.activeDrag) return true;
      const oRt = getOpticElementRuntime(object);
      return Boolean(oRt?.activeDrag);
    });
    const nowMs = performance.now();
    if (!anyLaserDrag || nowMs - raysRt.lastRebuildMs >= LASER_DRAG_REBUILD_MIN_MS) {
      raysRt.lastRebuildMs = nowMs;
      raysRt.pendingRebuild = false;
      rebuildWorldRaysAndGuides(raysRt, sim);
    } else {
      // Hoãn rebuild tới lần gọi sau (vẫn cần thêm khung hình để rebuild kịp).
      raysRt.pendingRebuild = true;
    }
    needsRender = true;
  } else if (raysRt.pendingRebuild) {
    // Signature đã ổn định nhưng còn một lần rebuild đang hoãn từ lúc kéo:
    // vẽ lại ngay để tia khớp vị trí cuối cùng.
    raysRt.pendingRebuild = false;
    raysRt.lastRebuildMs = performance.now();
    rebuildWorldRaysAndGuides(raysRt, raysRt.simulation);
    needsRender = true;
  }

  for (const { instance, object } of laserEntries) {
    const lRt = getLaserSourceRuntime(object);
    if (!lRt) continue;
    telemetryByInstance.set(instance.instanceId, {
      kind: 'laser',
      beams: [...lRt.beams] as [boolean, boolean, boolean],
      interactionMode: lRt.interactionMode,
      anyBeamHitOptic: raysRt.simulation.anyBeamHitOptic,
    });
  }

  for (const { instance, object } of opticEntries) {
    const oRt = getOpticElementRuntime(object);
    if (!oRt) continue;
    const opticSim = raysRt.simulation.perOptic[instance.instanceId];
    if (opticSim) {
      telemetryByInstance.set(instance.instanceId, {
        kind: 'optic',
        opticSim,
        interactionMode: oRt.interactionMode,
      });
    }
    // Vết nứt thấu kính (đợt sửa 2, việc 5): áp trạng thái nứt đã đánh dấu
    // lên mặt kính 3D; chỉ vẽ lại khi trạng thái vừa đổi.
    const cracked = crackedOpticInstanceIds.has(instance.instanceId);
    if ((oRt.rig.crackMeshes[0]?.visible ?? false) !== cracked) {
      setOpticLensCracked(oRt.rig, cracked);
      needsRender = true;
    }
  }

  return needsRender;
}

export function getLaserUnitTelemetry(instanceId: string): LaserUnitTelemetry | null {
  return telemetryByInstance.get(instanceId) ?? null;
}

export function getLatestWorldSimulation(): WorldSimulationResult {
  return latestWorldSimulation;
}

export function beginLaserUnitMoveDrag(
  obj: THREE.Object3D,
  worldPoint: THREE.Vector3,
): { offsetX: number; offsetZ: number } {
  const lRt = getLaserSourceRuntime(obj);
  if (lRt) lRt.activeDrag = 'move';
  const oRt = getOpticElementRuntime(obj);
  if (oRt) oRt.activeDrag = 'move';
  updateUnitRingOpacity(obj);
  return {
    offsetX: obj.position.x - worldPoint.x,
    offsetZ: obj.position.z - worldPoint.z,
  };
}

export function moveLaserUnitDrag(
  obj: THREE.Object3D,
  worldPoint: THREE.Vector3,
  offsetX: number,
  offsetZ: number,
  limitX = LASER_WORLD_HALF_X_M - 0.06,
  limitZ = LASER_WORLD_HALF_Z_M - 0.04,
): { x: number; z: number } {
  const nx = THREE.MathUtils.clamp(worldPoint.x + offsetX, -limitX, limitX);
  const nz = THREE.MathUtils.clamp(worldPoint.z + offsetZ, -limitZ, limitZ);
  obj.position.set(nx, BENCH_SURFACE_Y, nz);
  return { x: nx, z: nz };
}

export function beginLaserUnitRotateDrag(
  obj: THREE.Object3D,
  worldPoint: THREE.Vector3,
): { startPointerAngle: number; startObjRotY: number } {
  const lRt = getLaserSourceRuntime(obj);
  if (lRt) lRt.activeDrag = 'rotate';
  const oRt = getOpticElementRuntime(obj);
  if (oRt) oRt.activeDrag = 'rotate';
  updateUnitRingOpacity(obj);
  return {
    startPointerAngle: Math.atan2(worldPoint.z - obj.position.z, worldPoint.x - obj.position.x),
    startObjRotY: obj.rotation.y,
  };
}

export function rotateLaserUnitDrag(
  obj: THREE.Object3D,
  worldPoint: THREE.Vector3,
  startPointerAngle: number,
  startObjRotY: number,
): number {
  const curPointerAngle = Math.atan2(worldPoint.z - obj.position.z, worldPoint.x - obj.position.x);
  // Note: atan2(z, x) increases clockwise when viewed from +Y, while rotation.y increases counter-clockwise
  const newRotY = startObjRotY - (curPointerAngle - startPointerAngle);
  obj.rotation.y = newRotY;
  return newRotY;
}

export function endLaserUnitDrag(obj: THREE.Object3D): {
  positionM: [number, number, number];
  rotationY: number;
} {
  const lRt = getLaserSourceRuntime(obj);
  if (lRt) lRt.activeDrag = null;
  const oRt = getOpticElementRuntime(obj);
  if (oRt) oRt.activeDrag = null;
  updateUnitRingOpacity(obj);
  return {
    positionM: [
      Number(obj.position.x.toFixed(4)),
      Number(Math.max(0, obj.position.y - BENCH_SURFACE_Y).toFixed(4)),
      Number(obj.position.z.toFixed(4)),
    ],
    rotationY: Number(obj.rotation.y.toFixed(4)),
  };
}

export function setLaserUnitHover(obj: THREE.Object3D, hovered: boolean): boolean {
  const lRt = getLaserSourceRuntime(obj);
  if (lRt) {
    if (lRt.hovered === hovered) return false;
    lRt.hovered = hovered;
    updateUnitRingOpacity(obj);
    return true;
  }
  const oRt = getOpticElementRuntime(obj);
  if (oRt) {
    if (oRt.hovered === hovered) return false;
    oRt.hovered = hovered;
    updateUnitRingOpacity(obj);
    return true;
  }
  return false;
}

export function projectLaserOpticsWorldCallouts(
  worldRaysRoot: THREE.Group,
  laserEntries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  opticEntries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  camera: THREE.Camera,
  viewportW: number,
  viewportH: number,
): ProjectedLaserOpticsCallout[] {
  const raysRt = worldRaysRoot.userData?.laserWorldRaysRuntime as LaserWorldRaysRuntime | undefined;
  if (!raysRt) return [];

  worldRaysRoot.updateWorldMatrix(true, false);
  const results: ProjectedLaserOpticsCallout[] = [];

  const checkRotateBadge = (instId: string, obj: THREE.Object3D, activeDrag: 'move' | 'rotate' | null) => {
    if (activeDrag !== 'rotate') return;
    let deg = Math.round((-obj.rotation.y * 180) / Math.PI) % 360;
    if (deg < 0) deg += 360;
    _projVec.set(obj.position.x, obj.position.y + 0.032, obj.position.z);
    _projVec.project(camera);
    if (_projVec.z >= -1 && _projVec.z < 1) {
      const px = Math.round(((_projVec.x + 1) / 2) * viewportW);
      const py = Math.round(((-_projVec.y + 1) / 2) * viewportH);
      if (px >= 12 && px <= viewportW - 12 && py >= 12 && py <= viewportH - 12) {
        results.push({
          key: `rot-${instId}`,
          text: `${deg}°`,
          x: px,
          y: py,
          color: '#38BDF8',
        });
      }
    }
  };

  for (const { instance, object } of laserEntries) {
    const lRt = getLaserSourceRuntime(object);
    if (lRt) checkRotateBadge(instance.instanceId, object, lRt.activeDrag);
  }
  for (const { instance, object } of opticEntries) {
    const oRt = getOpticElementRuntime(object);
    if (oRt) checkRotateBadge(instance.instanceId, object, oRt.activeDrag);
  }

  return results;
}

export function getLaserArchetypeSymbol(arch?: ProceduralArchetype | string): string {
  switch (arch) {
    case 'laser-3beam-source':
      return '🔴';
    case 'optic-prism-60':
      return '🔺';
    case 'optic-lens-converging':
    case 'optic-lens-plano-convex':
      return '🔎';
    case 'optic-lens-diverging':
    case 'optic-lens-plano-concave':
      return '🔷';
    default:
      return '🔴';
  }
}
