import * as THREE from 'three';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  BEAM_KIT_MAX_CORD_REACH_M,
  CORD_REST_ANCHOR,
  INITIAL_RAY_BOX_POS,
  KIT_DRAG_LIMITS,
  KIT_GROUND_OFFSET,
  KIT_LOCAL_TOP_Y,
  PAPER_BOTTOM_Y,
  PAPER_CENTER_X,
  PAPER_CENTER_Z,
  PAPER_DEPTH,
  PAPER_THICKNESS,
  PAPER_WIDTH,
  PLATE_REST_POSES,
  RAY_BOX_HEIGHT,
  RAY_BOX_LENGTH,
  RAY_BOX_WIDTH,
  resolveSlitMode,
  type BeamSlitMode,
  type BeamSlitPlateId,
} from './du-lieu';
import { createLightBeamSystem, type LightBeamSystem } from './he-thong-tia-sang';
import { createBeamKitTextures, type BeamKitTextureSet } from './ket-cau-3d';
import {
  FLOOR_OUTLET_ID,
  FLOOR_OUTLET_SCENE_INSTANCE,
  findNearestOutletSocketAtWorldPoint,
  getPowerOutletRuntime,
  syncPowerOutletFromInstanceState,
  type PowerOutletRuntimeData,
  type PowerOutletWorldEntry,
} from '../dong-ho-bam-gio-so-3d';
import type { StandaloneFloorOutletState } from '../phong-lab-am-thanh-3d';

interface SlitPlateInternal {
  id: BeamSlitPlateId;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  localBottomOffset: number;
  localCenterY: number;
  restPos: THREE.Vector3;
  restYaw: number;
  targetPos: THREE.Vector3;
  targetYaw: number;
  setHighlight: (hovered: boolean, installed: boolean) => void;
  dispose: () => void;
}

interface SlitTrayInternal {
  root: THREE.Group;
  trayBoundsXZ: { minX: number; maxX: number; minZ: number; maxZ: number };
  getSlotFloorLocalPos: (id: BeamSlitPlateId, out: THREE.Vector3) => THREE.Vector3;
  getTrayYaw: () => number;
  setSlotSnapHighlight: (highlightedId: BeamSlitPlateId | null) => void;
  dispose: () => void;
}

interface AcPlugInternal {
  plugGroup: THREE.Group;
  plugAnchor: THREE.Object3D;
  plugCordTail: THREE.Object3D;
  plugHitMesh: THREE.Mesh;
  setHighlight: (hovered: boolean, plugged: boolean) => void;
  dispose: () => void;
}

interface RayBoxInternal {
  root: THREE.Group;
  dragProxy: THREE.Mesh;
  switchHitMesh: THREE.Mesh;
  switchLeverPivot: THREE.Group;
  rotationHandle: THREE.Mesh;
  snapRing: THREE.Mesh;
  bulbMesh: THREE.Mesh;
  grommetAnchor: THREE.Object3D;
  powerCordMesh: THREE.Mesh;
  slotLocalPos: THREE.Vector3;
  apertureLocalX: number;
  setPowerVisual: (
    powerLevel: number,
    snapActive: boolean,
    rotateHover: boolean,
    switchHover: boolean,
    switchLevel?: number,
  ) => void;
  updateCordToTail: (tailLocalPos: THREE.Vector3, tailDirLocal: THREE.Vector3) => void;
  dispose: () => void;
}

export interface NarrowWideBeamKitRuntime {
  assemblyRoot: THREE.Group;
  rayBox: RayBoxInternal;
  acPlug: AcPlugInternal;
  slitTray: SlitTrayInternal;
  slitPlates: Record<BeamSlitPlateId, SlitPlateInternal>;
  beamSystem: LightBeamSystem;
  paperMesh: THREE.Mesh;
  textures: BeamKitTextureSet;
  acPlugged: boolean;
  connectedOutletId: string | null;
  activeSocketIndex: number;
  outletPowerOn: boolean;
  lampOn: boolean;
  installedPlate: BeamSlitPlateId | null;
  fanVariant: 'divergent' | 'convergent';
  darkMode: boolean;
  showRayDiagram: boolean;
  powerLevel: number;
  switchLevel: number;
  darkModeLevel: number;
  currentPlugProgress: number;
  isDraggingPlug: boolean;
  dragNearOutletId: string | null;
  dragNearSocketIndex: number;
  hasValidTargetLocal: boolean;
  lastTargetLocalPos: THREE.Vector3;
  lastTargetLocalQuat: THREE.Quaternion;
  dragLocalTargetPos: THREE.Vector3;
  dragSnapLocalPos: THREE.Vector3 | null;
  dragSnapLocalQuat: THREE.Quaternion | null;
  lastCordSig: string;
  snapPreview: boolean;
  hoveredSwitch: boolean;
  hoveredRotate: boolean;
  hoveredPlug: boolean;
  hoveredPlate: BeamSlitPlateId | null;
  draggingPlateId: BeamSlitPlateId | null;
  dispose: () => void;
}

export interface NarrowWideBeamKitTelemetry {
  acPlugged: boolean;
  connectedOutletId: string | null;
  outletPowerOn: boolean;
  powered: boolean;
  lampOn: boolean;
  installedPlate: BeamSlitPlateId | null;
  fanVariant: 'divergent' | 'convergent';
  mode: BeamSlitMode;
  boxAngleDeg: number;
  darkMode: boolean;
  showRayDiagram: boolean;
  paperVertCount: number;
  arrowVertCount: number;
}

const telemetryByInstance = new Map<string, NarrowWideBeamKitTelemetry>();
const SLOT_ORDER: BeamSlitPlateId[] = ['single', 'parallel', 'fan'];
const SLOT_SPACING = 0.025;
const SLOT_OFFSET_X: Record<BeamSlitPlateId, number> = {
  single: -SLOT_SPACING,
  parallel: 0,
  fan: SLOT_SPACING,
};

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function buildSlitPlateGeometry(id: BeamSlitPlateId): THREE.ExtrudeGeometry {
  const PLATE_W = 0.061;
  const PLATE_H = 0.068;
  const PLATE_T = 0.0028;
  const hw = PLATE_W / 2;
  const hh = PLATE_H / 2;
  const shape = new THREE.Shape();

  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(0.015, hh);
  shape.lineTo(0.013, hh + 0.011);
  shape.lineTo(-0.013, hh + 0.011);
  shape.lineTo(-0.015, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const addSlitHole = (centerX: number, halfWidth: number, bottomY: number, topY: number) => {
    const hole = new THREE.Path();
    hole.moveTo(centerX - halfWidth, bottomY);
    hole.lineTo(centerX + halfWidth, bottomY);
    hole.lineTo(centerX + halfWidth, topY);
    hole.lineTo(centerX - halfWidth, topY);
    hole.closePath();
    shape.holes.push(hole);
  };

  if (id === 'single') {
    addSlitHole(0, 0.0014, -hh + 0.003, hh - 0.009);
  } else if (id === 'parallel') {
    addSlitHole(-0.014, 0.0013, -hh + 0.003, hh - 0.010);
    addSlitHole(0, 0.0013, -hh + 0.003, hh - 0.010);
    addSlitHole(0.014, 0.0013, -hh + 0.003, hh - 0.010);
  } else {
    addSlitHole(0, 0.017, -hh + 0.003, hh - 0.010);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: PLATE_T,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.00035,
    bevelThickness: 0.00035,
  });
  geo.center();
  return geo;
}

function createSlitTrayInternal(
  trayLabelMap: THREE.Texture,
  contactShadowMap: THREE.Texture,
): SlitTrayInternal {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const TRAY_X = -0.31;
  const TRAY_Z = 0.22;
  const TRAY_YAW = 0.14;
  const TRAY_W = 0.094;
  const TRAY_D = 0.094;
  const BASE_FLOOR_H = 0.005;
  const SLOT_WALL_H = 0.011;
  const SLOT_WIDTH_X = 0.004;
  const SLOT_LEN_Z = 0.063;
  const SLOT_CENTER_Z = -0.008;

  const root = new THREE.Group();
  root.name = 'SlitStorageTray';

  const visualGroup = new THREE.Group();
  root.add(visualGroup);

  const trayBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.55,
      metalness: 0.32,
    }),
  );
  const slotFloorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
      metalness: 0.08,
    }),
  );
  const labelMat = track(
    new THREE.MeshStandardMaterial({
      map: trayLabelMap,
      roughness: 0.42,
      metalness: 0.1,
    }),
  );

  // Soft contact shadow underneath tray
  const shadowMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(TRAY_W * 1.32, TRAY_D * 1.32)),
    track(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    ),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.0001;
  shadowMesh.userData.nonPickable = true;
  visualGroup.add(shadowMesh);

  // Solid rounded bottom base slab
  const baseShape = createRoundedRectShape(TRAY_W, TRAY_D, 0.007);
  const baseGeo = track(
    new THREE.ExtrudeGeometry(baseShape, {
      depth: BASE_FLOOR_H,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.0008,
      bevelThickness: 0.0008,
    }),
  );
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, trayBodyMat);
  baseMesh.position.y = 0.0008;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  visualGroup.add(baseMesh);

  // Dark inner recess strips along bottom of the 3 slots
  const pocketStripGeo = track(
    new THREE.BoxGeometry(SLOT_WIDTH_X + 0.0006, 0.0008, SLOT_LEN_Z),
  );
  for (const id of SLOT_ORDER) {
    const strip = new THREE.Mesh(pocketStripGeo, slotFloorMat);
    strip.position.set(SLOT_OFFSET_X[id], BASE_FLOOR_H + 0.0012, SLOT_CENTER_Z);
    visualGroup.add(strip);
  }

  // Upper tray block with 3 parallel vertical slot cutouts
  const topShape = createRoundedRectShape(TRAY_W, TRAY_D, 0.007);
  for (const id of SLOT_ORDER) {
    const cx = SLOT_OFFSET_X[id];
    const hw = SLOT_WIDTH_X / 2;
    const minZ = SLOT_CENTER_Z - SLOT_LEN_Z / 2;
    const maxZ = SLOT_CENTER_Z + SLOT_LEN_Z / 2;
    const syMin = -maxZ;
    const syMax = -minZ;

    const hole = new THREE.Path();
    hole.moveTo(cx - hw, syMin);
    hole.lineTo(cx + hw, syMin);
    hole.lineTo(cx + hw, syMax);
    hole.lineTo(cx - hw, syMax);
    hole.closePath();
    topShape.holes.push(hole);
  }

  const topGeo = track(
    new THREE.ExtrudeGeometry(topShape, {
      depth: SLOT_WALL_H,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.0006,
      bevelThickness: 0.0006,
    }),
  );
  topGeo.rotateX(-Math.PI / 2);
  const topMesh = new THREE.Mesh(topGeo, trayBodyMat);
  topMesh.position.y = BASE_FLOOR_H + 0.0012;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  visualGroup.add(topMesh);

  // Front label strip along +Z edge
  const labelW = 0.09;
  const labelD = 0.017;
  const labelPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(labelW, labelD)), labelMat);
  labelPlate.rotation.x = -Math.PI / 2;
  labelPlate.position.set(
    0,
    BASE_FLOOR_H + SLOT_WALL_H + 0.002,
    TRAY_D / 2 - labelD / 2 - 0.0025,
  );
  labelPlate.receiveShadow = true;
  visualGroup.add(labelPlate);

  // Per-slot Smart Snap highlight outlines
  const slotGlowMats = {} as Record<BeamSlitPlateId, THREE.MeshBasicMaterial>;
  const slotGlowMeshes = {} as Record<BeamSlitPlateId, THREE.Mesh>;
  const glowPlaneGeo = track(
    new THREE.PlaneGeometry(SLOT_WIDTH_X + 0.006, SLOT_LEN_Z + 0.006),
  );
  const topSurfaceY = BASE_FLOOR_H + SLOT_WALL_H + 0.0021;

  for (const id of SLOT_ORDER) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(glowPlaneGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(SLOT_OFFSET_X[id], topSurfaceY, SLOT_CENTER_Z);
    mesh.visible = false;
    mesh.userData.nonPickable = true;
    visualGroup.add(mesh);
    slotGlowMats[id] = mat;
    slotGlowMeshes[id] = mesh;
  }

  // Ground tray cleanly onto KIT_LOCAL_TOP_Y + KIT_GROUND_OFFSET via Box3
  visualGroup.updateMatrixWorld(true);
  const trayBox = new THREE.Box3().setFromObject(visualGroup);
  const yShift = KIT_LOCAL_TOP_Y + KIT_GROUND_OFFSET - trayBox.min.y;
  visualGroup.position.y += yShift;

  root.position.set(TRAY_X, 0, TRAY_Z);
  root.rotation.y = TRAY_YAW;
  root.updateMatrixWorld(true);

  const slotFloorLocalY = BASE_FLOOR_H + 0.0016 + yShift;
  const _localSlot = new THREE.Vector3();

  const getSlotFloorLocalPos = (id: BeamSlitPlateId, out: THREE.Vector3): THREE.Vector3 => {
    root.updateMatrix();
    _localSlot.set(SLOT_OFFSET_X[id], slotFloorLocalY, SLOT_CENTER_Z);
    return out.copy(_localSlot).applyMatrix4(root.matrix);
  };

  const setSlotSnapHighlight = (highlightedId: BeamSlitPlateId | null) => {
    for (const id of SLOT_ORDER) {
      const active = id === highlightedId;
      slotGlowMeshes[id].visible = active;
      slotGlowMats[id].opacity = active ? 0.55 : 0.0;
    }
  };

  const localBox = new THREE.Box3().setFromObject(root);
  const trayBoundsXZ = {
    minX: localBox.min.x - 0.012,
    maxX: localBox.max.x + 0.012,
    minZ: localBox.min.z - 0.012,
    maxZ: localBox.max.z + 0.012,
  };

  return {
    root,
    trayBoundsXZ,
    getSlotFloorLocalPos,
    getTrayYaw: () => TRAY_YAW,
    setSlotSnapHighlight,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

function createSlitPlatesInternal(
  slitIcons: Record<BeamSlitPlateId, THREE.Texture>,
  tray: SlitTrayInternal,
): Record<BeamSlitPlateId, SlitPlateInternal> {
  const result = {} as Record<BeamSlitPlateId, SlitPlateInternal>;
  const _slotFloorPos = new THREE.Vector3();
  const PLATE_H = 0.068;
  const PLATE_W = 0.061;
  const PLATE_T = 0.0028;

  SLOT_ORDER.forEach((id) => {
    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const root = new THREE.Group();
    root.name = `SlitPlate_${id}`;

    const visualGroup = new THREE.Group();
    root.add(visualGroup);

    const plateMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.62,
        metalness: 0.18,
      }),
    );

    const plateGeo = track(buildSlitPlateGeometry(id));
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.rotation.y = Math.PI / 2;
    plateMesh.castShadow = true;
    plateMesh.receiveShadow = true;
    plateMesh.userData.beamKitAction = 'dragPlate';
    plateMesh.userData.beamKitPlateId = id;
    visualGroup.add(plateMesh);

    if (id === 'fan') {
      const opticMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          roughness: 0.08,
          metalness: 0.0,
          transparent: true,
          opacity: 0.48,
          ior: 1.5,
          clearcoat: 1.0,
          depthWrite: false,
        }),
      );
      const opticPane = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.0018, PLATE_H - 0.018, 0.032)),
        opticMat,
      );
      opticPane.position.set(0, -0.003, 0);
      opticPane.userData.beamKitAction = 'dragPlate';
      opticPane.userData.beamKitPlateId = id;
      visualGroup.add(opticPane);
    }

    const badgeMat = track(
      new THREE.MeshStandardMaterial({
        map: slitIcons[id],
        roughness: 0.45,
        metalness: 0.1,
      }),
    );
    const badgeGeo = track(new THREE.PlaneGeometry(0.024, 0.011));
    const badgeFront = new THREE.Mesh(badgeGeo, badgeMat);
    badgeFront.rotation.y = Math.PI / 2;
    badgeFront.position.set(PLATE_T / 2 + 0.0006, PLATE_H / 2 + 0.0008, 0);
    badgeFront.userData.beamKitAction = 'dragPlate';
    badgeFront.userData.beamKitPlateId = id;
    visualGroup.add(badgeFront);

    const badgeBack = new THREE.Mesh(badgeGeo, badgeMat);
    badgeBack.rotation.y = -Math.PI / 2;
    badgeBack.position.set(-PLATE_T / 2 - 0.0006, PLATE_H / 2 + 0.0008, 0);
    badgeBack.userData.beamKitAction = 'dragPlate';
    badgeBack.userData.beamKitPlateId = id;
    visualGroup.add(badgeBack);

    visualGroup.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(visualGroup);
    const localCenterY = (box.max.y + box.min.y) / 2;
    const localBottomOffset = -box.min.y;

    const hitMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.014, PLATE_H + 0.01, PLATE_W + 0.008)),
      track(
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    hitMesh.position.set(0, 0.005, 0);
    hitMesh.name = `SlitHit_${id}`;
    hitMesh.userData.beamKitAction = 'dragPlate';
    hitMesh.userData.beamKitPlateId = id;
    hitMesh.userData.beamKitHitProxy = true;
    visualGroup.add(hitMesh);

    tray.getSlotFloorLocalPos(id, _slotFloorPos);
    const restPos = new THREE.Vector3(
      _slotFloorPos.x,
      _slotFloorPos.y + localBottomOffset,
      _slotFloorPos.z,
    );
    const restYaw = tray.getTrayYaw();

    root.position.copy(restPos);
    root.rotation.y = restYaw;

    const setHighlight = (hovered: boolean, installed: boolean) => {
      plateMat.emissive.setHex(hovered ? 0x0ea5e9 : installed ? 0x0f172a : 0x000000);
      plateMat.emissiveIntensity = hovered ? 0.35 : installed ? 0.15 : 0.0;
    };

    result[id] = {
      id,
      root,
      hitMesh,
      localBottomOffset,
      localCenterY,
      restPos,
      restYaw,
      targetPos: restPos.clone(),
      targetYaw: restYaw,
      setHighlight,
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  });

  return result;
}

function createRayBoxInternal(contactShadowMap: THREE.Texture): RayBoxInternal {
  const root = new THREE.Group();
  root.name = 'RayBoxRoot';

  const visualGroup = new THREE.Group();
  root.add(visualGroup);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const housingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.65,
      metalness: 0.12,
    }),
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.42,
      metalness: 0.45,
    }),
  );
  const railMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.28,
      metalness: 0.72,
    }),
  );
  const rubberFootMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const reflectorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.15,
      metalness: 0.92,
    }),
  );
  const lensMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.34,
      ior: 1.52,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  const bulbMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.0,
      roughness: 0.2,
      metalness: 0.05,
    }),
  );
  const interiorGlowMaterial = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const switchBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.55,
      metalness: 0.2,
    }),
  );
  const switchRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.08,
      roughness: 0.35,
      metalness: 0.08,
    }),
  );

  const L = RAY_BOX_LENGTH; // 0.14
  const H = RAY_BOX_HEIGHT; // 0.07
  const W = RAY_BOX_WIDTH; // 0.07
  const footH = 0.003;
  const wallT = 0.004;

  // 1. Soft radial contact shadow
  const contactShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(L * 1.45, W * 1.65)),
    track(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    ),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.0001, 0);
  contactShadow.userData.nonPickable = true;
  visualGroup.add(contactShadow);

  // 2. Four anti-slip rubber feet
  const footGeo = track(new THREE.CylinderGeometry(0.0055, 0.0065, footH, 16));
  const footPositions: [number, number][] = [
    [-L / 2 + 0.014, -W / 2 + 0.012],
    [-L / 2 + 0.014, W / 2 - 0.012],
    [L / 2 - 0.016, -W / 2 + 0.012],
    [L / 2 - 0.016, W / 2 - 0.012],
  ];
  for (const [fx, fz] of footPositions) {
    const foot = new THREE.Mesh(footGeo, rubberFootMat);
    foot.position.set(fx, footH / 2, fz);
    foot.castShadow = true;
    foot.userData.beamKitAction = 'dragBox';
    visualGroup.add(foot);
  }

  // 3. Hollow-front chassis
  const bodyCenterY = footH + (H - footH) / 2;
  const shellH = H - footH;

  const basePlate = new THREE.Mesh(track(new THREE.BoxGeometry(L, wallT, W)), housingMat);
  basePlate.position.set(0, footH + wallT / 2, 0);
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  basePlate.userData.beamKitAction = 'dragBox';
  visualGroup.add(basePlate);

  const rearWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(wallT, shellH, W)),
    housingMat,
  );
  rearWall.position.set(-L / 2 + wallT / 2, bodyCenterY, 0);
  rearWall.castShadow = true;
  rearWall.receiveShadow = true;
  rearWall.userData.beamKitAction = 'dragBox';
  visualGroup.add(rearWall);

  const sideGeo = track(new THREE.BoxGeometry(L - wallT, shellH, wallT));
  const leftWall = new THREE.Mesh(sideGeo, housingMat);
  leftWall.position.set(wallT / 2, bodyCenterY, -W / 2 + wallT / 2);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  leftWall.userData.beamKitAction = 'dragBox';
  visualGroup.add(leftWall);

  const rightWall = new THREE.Mesh(sideGeo, housingMat);
  rightWall.position.set(wallT / 2, bodyCenterY, W / 2 - wallT / 2);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  rightWall.userData.beamKitAction = 'dragBox';
  visualGroup.add(rightWall);

  const topCoverFront = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.056, wallT, W)),
    housingMat,
  );
  topCoverFront.position.set(L / 2 - 0.028, H - wallT / 2, 0);
  topCoverFront.castShadow = true;
  topCoverFront.userData.beamKitAction = 'dragBox';
  visualGroup.add(topCoverFront);

  const topCoverRear = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.044, wallT, W)),
    housingMat,
  );
  topCoverRear.position.set(-L / 2 + 0.022, H - wallT / 2, 0);
  topCoverRear.castShadow = true;
  topCoverRear.userData.beamKitAction = 'dragBox';
  visualGroup.add(topCoverRear);

  const sideTopTrimGeo = track(new THREE.BoxGeometry(0.04, wallT, 0.011));
  const topLeftTrim = new THREE.Mesh(sideTopTrimGeo, housingMat);
  topLeftTrim.position.set(-0.006, H - wallT / 2, -W / 2 + 0.0055);
  topLeftTrim.userData.beamKitAction = 'dragBox';
  visualGroup.add(topLeftTrim);

  const topRightTrim = new THREE.Mesh(sideTopTrimGeo, housingMat);
  topRightTrim.position.set(-0.006, H - wallT / 2, W / 2 - 0.0055);
  topRightTrim.userData.beamKitAction = 'dragBox';
  visualGroup.add(topRightTrim);

  const louverGeo = track(new THREE.BoxGeometry(0.0032, 0.0035, W - 0.024));
  for (let i = 0; i < 5; i++) {
    const slat = new THREE.Mesh(louverGeo, trimMat);
    slat.position.set(-0.02 + i * 0.007, H - wallT / 2 + 0.0005, 0);
    slat.castShadow = true;
    slat.userData.beamKitAction = 'dragBox';
    visualGroup.add(slat);
  }

  const ventGlowPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.036, W - 0.026)),
    interiorGlowMaterial,
  );
  ventGlowPlane.rotation.x = -Math.PI / 2;
  ventGlowPlane.position.set(-0.006, H - wallT - 0.001, 0);
  ventGlowPlane.userData.nonPickable = true;
  visualGroup.add(ventGlowPlane);

  // 4. Interior Lamp Chamber: Reflector, Bulb, Collimating Lens
  const reflector = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.01, 0.018, 24, 1, true)),
    reflectorMat,
  );
  reflector.rotation.z = -Math.PI / 2;
  reflector.position.set(-0.022, bodyCenterY, 0);
  visualGroup.add(reflector);

  const bulbSocket = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.006, 0.007, 0.012, 16)),
    railMat,
  );
  bulbSocket.rotation.z = -Math.PI / 2;
  bulbSocket.position.set(-0.032, bodyCenterY, 0);
  visualGroup.add(bulbSocket);

  const bulbMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0095, 20, 16)),
    bulbMaterial,
  );
  bulbMesh.position.set(-0.016, bodyCenterY, 0);
  visualGroup.add(bulbMesh);

  const interiorLight = new THREE.PointLight(0xfef3c7, 0, 0.25, 2);
  interiorLight.position.set(0.015, bodyCenterY, 0);
  visualGroup.add(interiorLight);

  const frontGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.003, shellH - 0.012, W - 0.016)),
    lensMat,
  );
  frontGlass.position.set(L / 2 - 0.012, bodyCenterY, 0);
  visualGroup.add(frontGlass);

  // 5. Front Slit Plate Slot Rails
  const railX = L / 2 + 0.0015;
  const railHeight = shellH + 0.002;
  const railGeo = track(new THREE.BoxGeometry(0.007, railHeight, 0.006));

  const frontLeftRail = new THREE.Mesh(railGeo, railMat);
  frontLeftRail.position.set(railX, bodyCenterY, -W / 2 + 0.003);
  frontLeftRail.castShadow = true;
  visualGroup.add(frontLeftRail);

  const frontRightRail = new THREE.Mesh(railGeo, railMat);
  frontRightRail.position.set(railX, bodyCenterY, W / 2 - 0.003);
  frontRightRail.castShadow = true;
  visualGroup.add(frontRightRail);

  const frontBottomLip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.008, 0.004, W)),
    railMat,
  );
  frontBottomLip.position.set(railX, footH + 0.002, 0);
  visualGroup.add(frontBottomLip);

  const slotGlowMaterial = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const snapRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.036, 0.044, 32)),
    slotGlowMaterial,
  );
  snapRing.rotation.y = Math.PI / 2;
  snapRing.position.set(railX + 0.006, bodyCenterY, 0);
  snapRing.visible = false;
  snapRing.userData.nonPickable = true;
  visualGroup.add(snapRing);

  // 6. Red Rocker Power Switch on top-rear (direct click!)
  const switchGroup = new THREE.Group();
  switchGroup.position.set(-L / 2 + 0.022, H + 0.0015, 0.016);
  visualGroup.add(switchGroup);

  const switchHousing = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.004, 0.012)),
    switchBaseMat,
  );
  switchHousing.userData.beamKitAction = 'toggleSwitch';
  switchGroup.add(switchHousing);

  const switchLeverPivot = new THREE.Group();
  switchLeverPivot.position.set(0, 0.0025, 0);
  switchGroup.add(switchLeverPivot);

  const switchRocker = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.006, 0.0085)),
    switchRedMat,
  );
  switchRocker.position.set(0, 0.002, 0);
  switchRocker.castShadow = true;
  switchRocker.userData.beamKitAction = 'toggleSwitch';
  switchLeverPivot.add(switchRocker);

  const switchHitMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.034, 0.026, 0.028)),
    track(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    ),
  );
  switchHitMesh.position.set(0, 0.008, 0);
  switchHitMesh.name = 'RayBoxSwitchHit';
  switchHitMesh.userData.beamKitAction = 'toggleSwitch';
  switchHitMesh.userData.beamKitHitProxy = true;
  switchGroup.add(switchHitMesh);

  // 7. Rear strain relief grommet
  const grommet = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0045, 0.0055, 0.012, 12)),
    rubberFootMat,
  );
  grommet.rotation.z = Math.PI / 2;
  grommet.position.set(-L / 2 - 0.005, footH + 0.014, -0.014);
  visualGroup.add(grommet);

  const grommetAnchor = new THREE.Object3D();
  grommetAnchor.position.set(-L / 2 - 0.011, footH + 0.014, -0.014);
  visualGroup.add(grommetAnchor);

  // 8. Invisible Drag Proxy covering chassis (keeps min.y above 0.002)
  const dragProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(L - 0.006, H - 0.002, W + 0.008)),
    track(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    ),
  );
  dragProxy.position.set(-0.004, H / 2 + 0.001, 0);
  dragProxy.name = 'RayBoxDragProxy';
  dragProxy.userData.beamKitAction = 'dragBox';
  dragProxy.userData.beamKitHitProxy = true;
  visualGroup.add(dragProxy);

  // 9. Sleek Rotation Handle Ring around Ray Box
  const rotationHandleMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const rotationHandle = new THREE.Mesh(
    track(new THREE.RingGeometry(0.092, 0.108, 48)),
    rotationHandleMat,
  );
  rotationHandle.rotation.x = -Math.PI / 2;
  rotationHandle.position.set(0, 0.0005, 0);
  rotationHandle.name = 'RayBoxRotateHandle';
  rotationHandle.userData.beamKitAction = 'rotateBox';
  rotationHandle.userData.beamKitHitProxy = true;
  visualGroup.add(rotationHandle);

  // Ground cleanly via Box3 onto KIT_LOCAL_TOP_Y + KIT_GROUND_OFFSET
  visualGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(visualGroup);
  const yShift = KIT_LOCAL_TOP_Y + KIT_GROUND_OFFSET - box.min.y;
  visualGroup.position.y += yShift;

  // 10. Black insulated AC power cord (connects to 2-prong plug)
  const cordMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const initialCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.018, -0.014),
    new THREE.Vector3(-0.31, 0.008, -0.06),
    new THREE.Vector3(-0.35, 0.005, -0.12),
    new THREE.Vector3(CORD_REST_ANCHOR.x, 0.008, CORD_REST_ANCHOR.z),
  ]);
  const powerCordMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(initialCurve, 28, 0.0026, 8, false)),
    cordMat,
  );
  powerCordMesh.castShadow = false;
  powerCordMesh.userData.beamKitAction = 'dragPlug';

  const slotLocalPos = new THREE.Vector3(railX, footH + 0.004 + yShift, 0);
  const apertureLocalX = railX + 0.002;

  const _grommetKit = new THREE.Vector3();
  const _mid1 = new THREE.Vector3();
  const _mid2 = new THREE.Vector3();
  const _mid3 = new THREE.Vector3();
  const _anchorApproach = new THREE.Vector3();
  const _tailPt = new THREE.Vector3();
  const _cordCtrlPts = [
    _grommetKit,
    _mid1,
    _mid2,
    _mid3,
    _anchorApproach,
    _tailPt,
  ];
  const _backDir = new THREE.Vector3();
  const _tailDir = new THREE.Vector3();

  const updateCordToTail = (tailLocalPos: THREE.Vector3, tailDirLocal: THREE.Vector3) => {
    root.updateMatrix();
    _grommetKit
      .set(-L / 2 - 0.011, footH + 0.014 + yShift, -0.014)
      .applyMatrix4(root.matrix);
    _backDir.set(-1, 0, 0).applyQuaternion(root.quaternion).normalize();
    _tailDir.copy(tailDirLocal).normalize();

    const cordFloorY = KIT_LOCAL_TOP_Y + 0.0048;
    _mid1.copy(_grommetKit).addScaledVector(_backDir, 0.042);
    _mid1.y = Math.max(cordFloorY + 0.002, _grommetKit.y - 0.004);

    if (tailLocalPos.y < -0.06) {
      // Routing cleanly off the bench edge down to the floor outlet
      _anchorApproach.copy(tailLocalPos).addScaledVector(_tailDir, 0.045);
      const dx = tailLocalPos.x - _mid1.x;
      const dz = tailLocalPos.z - _mid1.z;
      const distXZ = Math.max(0.001, Math.hypot(dx, dz));
      const ux = dx / distXZ;
      const uz = dz / distXZ;
      const benchEdgeDist = Math.min(0.28, distXZ * 0.45);
      _mid2.set(
        _mid1.x + ux * benchEdgeDist,
        cordFloorY,
        _mid1.z + uz * benchEdgeDist,
      );
      _mid3.set(
        THREE.MathUtils.lerp(_mid2.x, _anchorApproach.x, 0.58),
        Math.min(-0.14, THREE.MathUtils.lerp(_mid2.y, _anchorApproach.y, 0.62)),
        THREE.MathUtils.lerp(_mid2.z, _anchorApproach.z, 0.58),
      );
    } else {
      _anchorApproach.copy(tailLocalPos).addScaledVector(_tailDir, 0.025);
      _anchorApproach.y = Math.max(cordFloorY, _anchorApproach.y);

      _mid2.lerpVectors(_mid1, _anchorApproach, 0.36);
      _mid2.y = cordFloorY;
      _mid2.z -= 0.016;

      _mid3.lerpVectors(_mid1, _anchorApproach, 0.72);
      _mid3.y = cordFloorY;
      _mid3.z -= 0.008;
    }

    _tailPt.copy(tailLocalPos);
    const curve = new THREE.CatmullRomCurve3(
      _cordCtrlPts,
      false,
      'catmullrom',
      0.45,
    );

    const oldGeo = powerCordMesh.geometry;
    powerCordMesh.geometry = new THREE.TubeGeometry(curve, 36, 0.0026, 8, false);
    oldGeo.dispose();
  };

  const setPowerVisual = (
    powerLevel: number,
    snapActive: boolean,
    rotateHover: boolean,
    switchHover: boolean,
    switchLevel = powerLevel,
  ) => {
    bulbMaterial.emissiveIntensity = powerLevel * 5.2;
    interiorGlowMaterial.opacity = powerLevel * 0.52;
    interiorLight.intensity = powerLevel * 0.65;
    switchLeverPivot.rotation.z = THREE.MathUtils.lerp(0.24, -0.24, switchLevel);
    switchRedMat.emissiveIntensity = (switchHover ? 0.5 : 0.08) + powerLevel * 0.45;

    snapRing.visible = snapActive;
    slotGlowMaterial.opacity = snapActive ? 0.85 : 0.0;

    rotationHandleMat.opacity = rotateHover ? 0.72 : 0.26;
    rotationHandleMat.color.setHex(rotateHover ? 0x38bdf8 : 0x0284c7);
  };

  return {
    root,
    dragProxy,
    switchHitMesh,
    switchLeverPivot,
    rotationHandle,
    snapRing,
    bulbMesh,
    grommetAnchor,
    powerCordMesh,
    slotLocalPos,
    apertureLocalX,
    setPowerVisual,
    updateCordToTail,
    dispose: () => {
      powerCordMesh.geometry.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}

function createAcPlugInternal(): AcPlugInternal {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const plugGroup = new THREE.Group();
  plugGroup.name = 'RayBoxAcPlug';

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe0b64c,
      roughness: 0.22,
      metalness: 0.92,
    }),
  );
  const darkSlotMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.6,
      metalness: 0.2,
    }),
  );
  const plugBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.52,
      metalness: 0.12,
    }),
  );
  const plugGripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.7,
      metalness: 0.08,
    }),
  );

  // Two flat brass blades matching FLOOR_OUTLET_SOCKETS spacing (±0.0065 m)
  const prongGeo = track(new THREE.BoxGeometry(0.002, 0.017, 0.0056));
  const holeGeo = track(new THREE.CylinderGeometry(0.001, 0.001, 0.0024, 10)).rotateZ(
    Math.PI / 2,
  );
  for (const side of [-1, 1]) {
    const px = side * 0.0065;
    const prong = new THREE.Mesh(prongGeo, brassMat);
    prong.position.set(px, -0.0082, 0);
    prong.castShadow = false;
    plugGroup.add(prong);

    const pinHole = new THREE.Mesh(holeGeo, darkSlotMat);
    pinHole.position.set(px, -0.0125, 0);
    plugGroup.add(pinHole);
  }

  // Molded 2-prong plug head
  const plugBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.028, 0.0135, 0.018)),
    plugBodyMat,
  );
  plugBase.position.set(0, 0.00675, 0);
  plugBase.castShadow = false;
  plugGroup.add(plugBase);

  const flange = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.031, 0.0034, 0.02)),
    plugGripMat,
  );
  flange.position.set(0, 0.014, 0);
  flange.castShadow = false;
  plugGroup.add(flange);

  const bootCore = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0038, 0.0072, 0.024, 14)),
    plugBodyMat,
  );
  bootCore.position.set(0, 0.027, 0);
  bootCore.castShadow = false;
  plugGroup.add(bootCore);

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const rad = THREE.MathUtils.lerp(0.0076, 0.0044, t);
    const rib = new THREE.Mesh(
      track(new THREE.TorusGeometry(rad, 0.0008, 8, 16)).rotateX(Math.PI / 2),
      plugGripMat,
    );
    rib.position.set(0, 0.018 + t * 0.017, 0);
    plugGroup.add(rib);
  }

  const plugCordTail = new THREE.Object3D();
  plugCordTail.position.set(0, 0.039, 0);
  plugGroup.add(plugCordTail);

  const plugAnchor = new THREE.Object3D();
  plugAnchor.position.set(0, 0.015, 0);
  plugGroup.add(plugAnchor);

  const plugHitMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.032, 0.058, 0.028)),
    track(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    ),
  );
  plugHitMesh.name = 'RayBoxAcPlugHit';
  plugHitMesh.position.set(0, 0.012, 0);
  plugHitMesh.userData.beamKitAction = 'dragPlug';
  plugHitMesh.userData.beamKitHitProxy = true;
  plugGroup.add(plugHitMesh);

  plugGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.beamKitAction = 'dragPlug';
    }
  });

  const setHighlight = (hovered: boolean, plugged: boolean) => {
    plugBodyMat.emissive.setHex(hovered ? 0x0ea5e9 : plugged ? 0x064e3b : 0x000000);
    plugBodyMat.emissiveIntensity = hovered ? 0.42 : plugged ? 0.12 : 0.0;
  };

  return {
    plugGroup,
    plugAnchor,
    plugCordTail,
    plugHitMesh,
    setHighlight,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// Pre-allocated scratch helpers for zero-GC updates and world<->kit conversions
const _kitInvMat = new THREE.Matrix4();
const _kitInvQuat = new THREE.Quaternion();
const _kitLocalPt = new THREE.Vector3();
const _slotLocalPt = new THREE.Vector3();
const _grommetWorldPos = new THREE.Vector3();
const _sockWorldPos = new THREE.Vector3();
const _sockWorldQuat = new THREE.Quaternion();
const _sockLocalPos = new THREE.Vector3();
const _sockLocalQuat = new THREE.Quaternion();
const _dragLocalPt = new THREE.Vector3();
const _dragGrommetLocal = new THREE.Vector3();
const _dragQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 0.24, -0.35));
const _unpluggedLocalPos = new THREE.Vector3(
  CORD_REST_ANCHOR.x,
  CORD_REST_ANCHOR.y,
  CORD_REST_ANCHOR.z,
);
const _unpluggedLocalQuat = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0, 0.22, -Math.PI / 2),
);
const _plugTailLocal = new THREE.Vector3();
const _plugTailDirLocal = new THREE.Vector3();

function worldTransformToAssemblyLocal(
  assemblyRoot: THREE.Group,
  worldPos: THREE.Vector3,
  worldQuat: THREE.Quaternion,
  outPos: THREE.Vector3,
  outQuat: THREE.Quaternion,
): void {
  assemblyRoot.updateWorldMatrix(true, false);
  _kitInvMat.copy(assemblyRoot.matrixWorld).invert();
  outPos.copy(worldPos).applyMatrix4(_kitInvMat);

  assemblyRoot.getWorldQuaternion(_kitInvQuat);
  _kitInvQuat.invert();
  outQuat.copy(_kitInvQuat).multiply(worldQuat);
}

function syncPlugAndCordInternal(rt: NarrowWideBeamKitRuntime): void {
  const plug = rt.acPlug.plugGroup;

  if (rt.isDraggingPlug) {
    if (rt.dragSnapLocalPos && rt.dragSnapLocalQuat) {
      plug.position.set(
        THREE.MathUtils.lerp(rt.dragLocalTargetPos.x, rt.dragSnapLocalPos.x, 0.58),
        rt.dragSnapLocalPos.y + 0.022,
        THREE.MathUtils.lerp(rt.dragLocalTargetPos.z, rt.dragSnapLocalPos.z, 0.58),
      );
      plug.quaternion.slerp(rt.dragSnapLocalQuat, 0.42);
    } else {
      plug.position.copy(rt.dragLocalTargetPos);
      plug.quaternion.slerp(_dragQuat, 0.3);
    }
  } else if (rt.currentPlugProgress > 0.002 && rt.hasValidTargetLocal) {
    const p = THREE.MathUtils.clamp(rt.currentPlugProgress, 0, 1);
    const arcLift = p < 0.995 ? Math.sin(p * Math.PI) * 0.038 : 0;
    plug.position.lerpVectors(_unpluggedLocalPos, rt.lastTargetLocalPos, p);
    plug.position.y += arcLift;
    plug.quaternion.slerpQuaternions(_unpluggedLocalQuat, rt.lastTargetLocalQuat, p);
  } else {
    plug.position.copy(_unpluggedLocalPos);
    plug.quaternion.copy(_unpluggedLocalQuat);
  }

  _plugTailLocal
    .copy(rt.acPlug.plugCordTail.position)
    .applyQuaternion(plug.quaternion)
    .add(plug.position);
  _plugTailDirLocal.set(0, 1, 0).applyQuaternion(plug.quaternion).normalize();

  const sig = `${rt.rayBox.root.position.x.toFixed(4)},${rt.rayBox.root.position.z.toFixed(4)},${rt.rayBox.root.rotation.y.toFixed(4)}|${_plugTailLocal.x.toFixed(4)},${_plugTailLocal.y.toFixed(4)},${_plugTailLocal.z.toFixed(4)},${_plugTailDirLocal.y.toFixed(3)}`;
  if (sig !== rt.lastCordSig) {
    rt.lastCordSig = sig;
    rt.rayBox.updateCordToTail(_plugTailLocal, _plugTailDirLocal);
  }
}

function syncPlateTargetsInternal(rt: NarrowWideBeamKitRuntime, instantInstalled: boolean) {
  rt.rayBox.root.updateMatrix();
  _slotLocalPt.copy(rt.rayBox.slotLocalPos).applyMatrix4(rt.rayBox.root.matrix);

  SLOT_ORDER.forEach((id) => {
    const p = rt.slitPlates[id];
    if (rt.draggingPlateId === id) return;
    if (rt.installedPlate === id) {
      p.targetPos.set(_slotLocalPt.x, _slotLocalPt.y + p.localBottomOffset, _slotLocalPt.z);
      p.targetYaw = rt.rayBox.root.rotation.y;
      if (instantInstalled) {
        p.root.position.copy(p.targetPos);
        p.root.rotation.y = p.targetYaw;
      }
    } else {
      p.targetPos.copy(p.restPos);
      p.targetYaw = p.restYaw;
      if (instantInstalled) {
        p.root.position.copy(p.targetPos);
        p.root.rotation.y = p.targetYaw;
      }
    }
  });
}

function updateKitVisualsInternal(rt: NarrowWideBeamKitRuntime, dt: number): boolean {
  let needsMoreFrames = false;
  const safeDt = Math.min(Math.max(dt, 0), 0.05);

  const targetSwitch = rt.lampOn ? 1 : 0;
  if (Math.abs(rt.switchLevel - targetSwitch) > 0.002) {
    rt.switchLevel = THREE.MathUtils.damp(rt.switchLevel, targetSwitch, 18, safeDt);
    needsMoreFrames = true;
  } else {
    rt.switchLevel = targetSwitch;
  }

  const powered = rt.acPlugged && rt.outletPowerOn && rt.lampOn;
  const targetPower = powered ? 1 : 0;
  if (Math.abs(rt.powerLevel - targetPower) > 0.002) {
    rt.powerLevel = THREE.MathUtils.damp(rt.powerLevel, targetPower, 18, safeDt);
    needsMoreFrames = true;
  } else {
    rt.powerLevel = targetPower;
  }

  const targetDark = rt.darkMode ? 1 : 0;
  if (Math.abs(rt.darkModeLevel - targetDark) > 0.002) {
    rt.darkModeLevel = THREE.MathUtils.damp(rt.darkModeLevel, targetDark, 8, safeDt);
    needsMoreFrames = true;
  } else {
    rt.darkModeLevel = targetDark;
  }

  rt.rayBox.setPowerVisual(
    rt.powerLevel,
    rt.snapPreview,
    rt.hoveredRotate,
    rt.hoveredSwitch,
    rt.switchLevel,
  );
  rt.acPlug.setHighlight(rt.hoveredPlug, rt.acPlugged);
  syncPlugAndCordInternal(rt);

  syncPlateTargetsInternal(rt, false);
  SLOT_ORDER.forEach((id) => {
    const p = rt.slitPlates[id];
    const isHovered = rt.hoveredPlate === id;
    const isInstalled = rt.installedPlate === id;
    p.setHighlight(isHovered, isInstalled);

    if (rt.draggingPlateId !== id) {
      if (isInstalled) {
        p.root.position.copy(p.targetPos);
        p.root.rotation.y = p.targetYaw;
      } else {
        const dist = p.root.position.distanceTo(p.targetPos);
        const yawDiff = Math.abs(p.root.rotation.y - p.targetYaw);
        if (dist > 0.001 || yawDiff > 0.004) {
          p.root.position.x = THREE.MathUtils.damp(p.root.position.x, p.targetPos.x, 14, safeDt);
          p.root.position.y = THREE.MathUtils.damp(p.root.position.y, p.targetPos.y, 14, safeDt);
          p.root.position.z = THREE.MathUtils.damp(p.root.position.z, p.targetPos.z, 14, safeDt);
          p.root.rotation.y = THREE.MathUtils.damp(p.root.rotation.y, p.targetYaw, 14, safeDt);
          needsMoreFrames = true;
        } else {
          p.root.position.copy(p.targetPos);
          p.root.rotation.y = p.targetYaw;
        }
      }
    }
  });

  const mode = resolveSlitMode(rt.installedPlate, rt.fanVariant);
  rt.beamSystem.update(
    rt.rayBox.root,
    rt.rayBox.apertureLocalX,
    mode,
    rt.powerLevel,
    rt.darkModeLevel,
    rt.showRayDiagram,
  );

  return needsMoreFrames;
}

export function buildNarrowWideBeamKitModel(isSoftwareGl = false): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'narrow-wide-beam-kit';

  const textures = createBeamKitTextures(isSoftwareGl ? 1 : 8);

  // 1. White A3 Observation Paper laid flat on the bench (zero Z-fighting)
  const paperGeo = new THREE.BoxGeometry(PAPER_WIDTH, PAPER_THICKNESS, PAPER_DEPTH);
  const paperMat = new THREE.MeshStandardMaterial({
    map: textures.paperMap,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const paperMesh = new THREE.Mesh(paperGeo, paperMat);
  paperMesh.name = 'ObservationPaperA3';
  paperMesh.position.set(PAPER_CENTER_X, PAPER_BOTTOM_Y + PAPER_THICKNESS / 2, PAPER_CENTER_Z);
  paperMesh.receiveShadow = true;
  wrapper.add(paperMesh);

  // 2. Ray Box Assembly & Realistic 2-Prong AC Plug
  const rayBox = createRayBoxInternal(textures.contactShadowMap);
  rayBox.root.position.set(INITIAL_RAY_BOX_POS.x, 0, INITIAL_RAY_BOX_POS.z);
  rayBox.root.rotation.y = INITIAL_RAY_BOX_POS.yaw;
  wrapper.add(rayBox.root);
  wrapper.add(rayBox.powerCordMesh);

  const acPlug = createAcPlugInternal();
  acPlug.plugGroup.position.copy(_unpluggedLocalPos);
  acPlug.plugGroup.quaternion.copy(_unpluggedLocalQuat);
  wrapper.add(acPlug.plugGroup);

  // 3. 3-Slot Slit Plate Storage Tray
  const slitTray = createSlitTrayInternal(textures.trayLabelMap, textures.contactShadowMap);
  wrapper.add(slitTray.root);

  // 4. 3 Slit Plates
  const slitPlates = createSlitPlatesInternal(textures.slitIcons, slitTray);
  SLOT_ORDER.forEach((id) => {
    wrapper.add(slitPlates[id].root);
  });

  // 5. Real-time Clipped Light Beam & Textbook Arrow Diagram System
  const beamSystem = createLightBeamSystem(textures.lightBeamMap);
  wrapper.add(beamSystem.group);

  const runtime: NarrowWideBeamKitRuntime = {
    assemblyRoot: wrapper,
    rayBox,
    acPlug,
    slitTray,
    slitPlates,
    beamSystem,
    paperMesh,
    textures,
    acPlugged: false,
    connectedOutletId: null,
    activeSocketIndex: 0,
    outletPowerOn: false,
    lampOn: false,
    installedPlate: 'single',
    fanVariant: 'divergent',
    darkMode: false,
    showRayDiagram: false,
    powerLevel: 0,
    switchLevel: 0,
    darkModeLevel: 0,
    currentPlugProgress: 0,
    isDraggingPlug: false,
    dragNearOutletId: null,
    dragNearSocketIndex: -1,
    hasValidTargetLocal: false,
    lastTargetLocalPos: _unpluggedLocalPos.clone(),
    lastTargetLocalQuat: _unpluggedLocalQuat.clone(),
    dragLocalTargetPos: _unpluggedLocalPos.clone(),
    dragSnapLocalPos: null,
    dragSnapLocalQuat: null,
    lastCordSig: '',
    snapPreview: false,
    hoveredSwitch: false,
    hoveredRotate: false,
    hoveredPlug: false,
    hoveredPlate: null,
    draggingPlateId: null,
    dispose: () => {
      paperGeo.dispose();
      paperMat.dispose();
      beamSystem.dispose();
      acPlug.dispose();
      rayBox.dispose();
      slitTray.dispose();
      slitPlates.single.dispose();
      slitPlates.parallel.dispose();
      slitPlates.fan.dispose();
      textures.dispose();
    },
  };

  syncPlugAndCordInternal(runtime);
  syncPlateTargetsInternal(runtime, true);
  updateKitVisualsInternal(runtime, 0);

  wrapper.userData.narrowWideBeamKitRuntime = runtime;
  return wrapper;
}

export function getNarrowWideBeamKitRuntime(
  obj?: THREE.Object3D | null,
): NarrowWideBeamKitRuntime | null {
  if (!obj) return null;
  if (obj.userData?.narrowWideBeamKitRuntime) {
    return obj.userData.narrowWideBeamKitRuntime as NarrowWideBeamKitRuntime;
  }
  for (const child of obj.children) {
    if (child.userData?.narrowWideBeamKitRuntime) {
      return child.userData.narrowWideBeamKitRuntime as NarrowWideBeamKitRuntime;
    }
  }
  return null;
}

export function getNarrowWideBeamKitTelemetry(
  instanceId: string,
): NarrowWideBeamKitTelemetry | null {
  return telemetryByInstance.get(instanceId) ?? null;
}

export function syncNarrowWideBeamKitFromInstanceState(
  obj: THREE.Object3D,
  state?: SceneInstance['instanceState'],
): void {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt || !state) return;

  if (typeof state.beamKitAcPlugged === 'boolean') {
    rt.acPlugged = state.beamKitAcPlugged;
  }
  if (state.beamKitConnectedOutletId !== undefined) {
    rt.connectedOutletId = state.beamKitConnectedOutletId;
  }
  if (
    typeof state.beamKitSocketIndex === 'number' &&
    state.beamKitSocketIndex >= 0 &&
    state.beamKitSocketIndex <= 2
  ) {
    rt.activeSocketIndex = state.beamKitSocketIndex;
  }
  rt.lampOn = state.beamKitLampOn === true;
  rt.installedPlate =
    state.beamKitInstalledPlate === null ||
    state.beamKitInstalledPlate === 'single' ||
    state.beamKitInstalledPlate === 'parallel' ||
    state.beamKitInstalledPlate === 'fan'
      ? state.beamKitInstalledPlate
      : 'single';
  rt.fanVariant = state.beamKitFanVariant === 'convergent' ? 'convergent' : 'divergent';
  rt.darkMode = Boolean(state.beamKitDarkMode);
  rt.showRayDiagram = Boolean(state.beamKitShowRayDiagram);

  if (typeof state.beamKitBoxAngleDeg === 'number') {
    const rad = THREE.MathUtils.degToRad(state.beamKitBoxAngleDeg);
    if (Math.abs(rt.rayBox.root.rotation.y - rad) > 0.002) {
      rt.rayBox.root.rotation.y = rad;
    }
  }
  if (
    typeof state.beamKitBoxPosX === 'number' &&
    typeof state.beamKitBoxPosZ === 'number'
  ) {
    const clampedX = THREE.MathUtils.clamp(
      state.beamKitBoxPosX,
      KIT_DRAG_LIMITS.minX,
      KIT_DRAG_LIMITS.maxX,
    );
    const clampedZ = THREE.MathUtils.clamp(
      state.beamKitBoxPosZ,
      KIT_DRAG_LIMITS.minZ,
      KIT_DRAG_LIMITS.maxZ,
    );
    if (
      Math.abs(rt.rayBox.root.position.x - clampedX) > 0.0005 ||
      Math.abs(rt.rayBox.root.position.z - clampedZ) > 0.0005
    ) {
      rt.rayBox.root.position.set(clampedX, 0, clampedZ);
    }
  }

  updateKitVisualsInternal(rt, 0);
}

export function findBestAvailableOutletSocketForBeamKit(
  kitObj: THREE.Object3D,
  outlets: PowerOutletWorldEntry[],
  occupiedByKey: Map<string, string>,
  kitInstanceId: string,
  preferredOutletId?: string | null,
  preferredSocketIndex?: number,
): { outletId: string; socketIndex: number; distanceM: number } | null {
  const rt = getNarrowWideBeamKitRuntime(kitObj);
  if (!rt || outlets.length === 0) return null;

  rt.assemblyRoot.updateWorldMatrix(true, true);
  rt.rayBox.grommetAnchor.getWorldPosition(_grommetWorldPos);

  if (preferredOutletId) {
    const pref = outlets.find((o) => o.instanceId === preferredOutletId);
    const oRt = pref ? getPowerOutletRuntime(pref.group) : null;
    if (pref && oRt) {
      const candidateOrder =
        typeof preferredSocketIndex === 'number'
          ? [preferredSocketIndex, 0, 1, 2]
          : [0, 1, 2];
      const seen = new Set<number>();
      for (const s of candidateOrder) {
        if (seen.has(s) || s < 0 || s >= oRt.outlet.socketAnchors.length) continue;
        seen.add(s);
        const occ = occupiedByKey.get(`${pref.instanceId}:${s}`);
        if (occ && occ !== kitInstanceId) continue;
        oRt.outlet.getSocketWorldTransform(s, _sockWorldPos, _sockWorldQuat);
        const distM = _grommetWorldPos.distanceTo(_sockWorldPos);
        if (distM <= BEAM_KIT_MAX_CORD_REACH_M) {
          return { outletId: pref.instanceId, socketIndex: s, distanceM: distM };
        }
      }
    }
  }

  let best: { outletId: string; socketIndex: number; distanceM: number } | null = null;
  const preferredOrder = [1, 0, 2];
  for (const entry of outlets) {
    const oRt = getPowerOutletRuntime(entry.group);
    if (!oRt) continue;
    for (const s of preferredOrder) {
      if (s >= oRt.outlet.socketAnchors.length) continue;
      const occ = occupiedByKey.get(`${entry.instanceId}:${s}`);
      if (occ && occ !== kitInstanceId) continue;
      oRt.outlet.getSocketWorldTransform(s, _sockWorldPos, _sockWorldQuat);
      const distM = _grommetWorldPos.distanceTo(_sockWorldPos);
      if (distM <= BEAM_KIT_MAX_CORD_REACH_M) {
        if (!best || distM < best.distanceM - 0.01) {
          best = { outletId: entry.instanceId, socketIndex: s, distanceM: distM };
        }
      }
    }
  }

  return best;
}

export function dragBeamKitAcPlugAtWorldPoint(
  kitObj: THREE.Object3D,
  worldPoint: THREE.Vector3,
  outlets: PowerOutletWorldEntry[],
  occupiedByKey: Map<string, string>,
  kitInstanceId: string,
): { nearOutletId: string | null; nearSocketIndex: number } {
  const rt = getNarrowWideBeamKitRuntime(kitObj);
  if (!rt) return { nearOutletId: null, nearSocketIndex: -1 };

  rt.isDraggingPlug = true;
  worldToKitLocal(rt, worldPoint, _dragLocalPt);

  rt.rayBox.root.updateMatrix();
  _dragGrommetLocal.copy(rt.rayBox.grommetAnchor.position).applyMatrix4(rt.rayBox.root.matrix);

  const relX = _dragLocalPt.x - _dragGrommetLocal.x;
  const relY = _dragLocalPt.y - _dragGrommetLocal.y;
  const relZ = _dragLocalPt.z - _dragGrommetLocal.z;
  const dist = Math.hypot(relX, relY, relZ);
  if (dist > BEAM_KIT_MAX_CORD_REACH_M && dist > 1e-5) {
    const k = BEAM_KIT_MAX_CORD_REACH_M / dist;
    _dragLocalPt.set(
      _dragGrommetLocal.x + relX * k,
      _dragGrommetLocal.y + relY * k,
      _dragGrommetLocal.z + relZ * k,
    );
  }
  rt.dragLocalTargetPos.copy(_dragLocalPt);

  const snap = findNearestOutletSocketAtWorldPoint(
    worldPoint,
    outlets,
    occupiedByKey,
    kitInstanceId,
    0.095,
  );

  for (const o of outlets) {
    const oRt = getPowerOutletRuntime(o.group);
    if (!oRt) continue;
    if (snap && o.instanceId === snap.outletId) {
      oRt.highlightSocketIndex = snap.socketIndex;
      oRt.highlightMode = 'snap';
      oRt.outlet.setSocketHighlight(snap.socketIndex, 'snap');
    } else {
      const freeIdx = [1, 0, 2].find((s) => {
        const occ = occupiedByKey.get(`${o.instanceId}:${s}`);
        return !occ || occ === kitInstanceId;
      });
      oRt.highlightSocketIndex = freeIdx ?? null;
      oRt.highlightMode = 'ready';
      oRt.outlet.setSocketHighlight(freeIdx ?? null, 'ready');
    }
  }

  if (snap) {
    worldTransformToAssemblyLocal(
      rt.assemblyRoot,
      snap.worldPos,
      snap.worldQuat,
      _sockLocalPos,
      _sockLocalQuat,
    );
    rt.dragSnapLocalPos = _sockLocalPos.clone();
    rt.dragSnapLocalQuat = _sockLocalQuat.clone();
    rt.lastTargetLocalPos.copy(_sockLocalPos);
    rt.lastTargetLocalQuat.copy(_sockLocalQuat);
    rt.hasValidTargetLocal = true;
  } else {
    rt.dragSnapLocalPos = null;
    rt.dragSnapLocalQuat = null;
  }

  rt.dragNearOutletId = snap ? snap.outletId : null;
  rt.dragNearSocketIndex = snap ? snap.socketIndex : -1;
  syncPlugAndCordInternal(rt);

  return {
    nearOutletId: rt.dragNearOutletId,
    nearSocketIndex: rt.dragNearSocketIndex,
  };
}

export function stepNarrowWideBeamKitWorld(
  entries: Array<{ instance: SceneInstance; object: THREE.Object3D }>,
  dt: number,
  outletEntries: PowerOutletWorldEntry[] = [],
  onAutoUnplug?: (
    instanceId: string,
    reason: 'removed' | 'out-of-range' | 'floor-lid-closed',
  ) => void,
  floorOutlet?: StandaloneFloorOutletState,
): boolean {
  let anyAnimating = false;
  const clampedDt = Math.min(Math.max(dt, 0), 0.1);

  const outletMap = new Map<
    string,
    { entry: PowerOutletWorldEntry; rt: PowerOutletRuntimeData }
  >();
  for (const oEntry of outletEntries) {
    const oRt = getPowerOutletRuntime(oEntry.group);
    if (!oRt) continue;
    syncPowerOutletFromInstanceState(oEntry.group, oEntry.instance.instanceState);
    outletMap.set(oEntry.instanceId, { entry: oEntry, rt: oRt });
  }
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
    }
  }

  for (const { instance, object } of entries) {
    const rt = getNarrowWideBeamKitRuntime(object);
    if (!rt) continue;

    syncNarrowWideBeamKitFromInstanceState(object, instance.instanceState);

    let connectedOutlet =
      rt.acPlugged && rt.connectedOutletId
        ? outletMap.get(rt.connectedOutletId) ?? null
        : null;

    if (rt.acPlugged && !rt.isDraggingPlug) {
      if (!connectedOutlet) {
        const wasFloor = rt.connectedOutletId === FLOOR_OUTLET_ID;
        rt.acPlugged = false;
        rt.connectedOutletId = null;
        if (instance.instanceState) {
          instance.instanceState.beamKitAcPlugged = false;
          instance.instanceState.beamKitConnectedOutletId = null;
        }
        onAutoUnplug?.(
          instance.instanceId,
          wasFloor ? 'floor-lid-closed' : 'removed',
        );
        anyAnimating = true;
      } else {
        rt.assemblyRoot.updateWorldMatrix(true, true);
        rt.rayBox.grommetAnchor.getWorldPosition(_grommetWorldPos);
        connectedOutlet.rt.outlet.getSocketWorldTransform(
          rt.activeSocketIndex,
          _sockWorldPos,
          _sockWorldQuat,
        );
        const worldDist = _grommetWorldPos.distanceTo(_sockWorldPos);
        if (worldDist > BEAM_KIT_MAX_CORD_REACH_M + 0.08) {
          rt.acPlugged = false;
          rt.connectedOutletId = null;
          connectedOutlet = null;
          if (instance.instanceState) {
            instance.instanceState.beamKitAcPlugged = false;
            instance.instanceState.beamKitConnectedOutletId = null;
          }
          onAutoUnplug?.(instance.instanceId, 'out-of-range');
          anyAnimating = true;
        } else {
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

    if (!rt.isDraggingPlug) {
      const targetPlug = rt.acPlugged && connectedOutlet ? 1 : 0;
      const prevPlug = rt.currentPlugProgress;
      rt.currentPlugProgress = THREE.MathUtils.damp(
        rt.currentPlugProgress,
        targetPlug,
        12,
        clampedDt,
      );
      if (Math.abs(rt.currentPlugProgress - targetPlug) < 0.002) {
        rt.currentPlugProgress = targetPlug;
      }
      if (Math.abs(rt.currentPlugProgress - prevPlug) > 0.0005) {
        anyAnimating = true;
      }
    } else {
      anyAnimating = true;
    }

    if (updateKitVisualsInternal(rt, clampedDt)) {
      anyAnimating = true;
    }

    const mode = resolveSlitMode(rt.installedPlate, rt.fanVariant);
    const powered = rt.acPlugged && rt.outletPowerOn && rt.lampOn;
    telemetryByInstance.set(instance.instanceId, {
      acPlugged: rt.acPlugged,
      connectedOutletId: rt.connectedOutletId,
      outletPowerOn: rt.outletPowerOn,
      powered,
      lampOn: rt.lampOn,
      installedPlate: rt.installedPlate,
      fanVariant: rt.fanVariant,
      mode,
      boxAngleDeg: Math.round(THREE.MathUtils.radToDeg(rt.rayBox.root.rotation.y)),
      darkMode: rt.darkMode,
      showRayDiagram: rt.showRayDiagram,
      paperVertCount: rt.beamSystem.getPaperVertCount(),
      arrowVertCount: rt.beamSystem.getArrowVertCount(),
    });
  }
  return anyAnimating;
}

function worldToKitLocal(
  rt: NarrowWideBeamKitRuntime,
  worldPt: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  rt.assemblyRoot.updateWorldMatrix(true, false);
  _kitInvMat.copy(rt.assemblyRoot.matrixWorld).invert();
  return out.copy(worldPt).applyMatrix4(_kitInvMat);
}

export function computeBeamKitBoxMoveOffset(
  obj: THREE.Object3D,
  worldHitPt: THREE.Vector3,
): { offsetX: number; offsetZ: number } {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return { offsetX: 0, offsetZ: 0 };
  worldToKitLocal(rt, worldHitPt, _kitLocalPt);
  return {
    offsetX: rt.rayBox.root.position.x - _kitLocalPt.x,
    offsetZ: rt.rayBox.root.position.z - _kitLocalPt.z,
  };
}

export function moveBeamKitRayBoxToWorldPoint(
  obj: THREE.Object3D,
  worldHitPt: THREE.Vector3,
  offsetLocalX: number,
  offsetLocalZ: number,
): { x: number; z: number } | null {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return null;
  worldToKitLocal(rt, worldHitPt, _kitLocalPt);

  let nx = THREE.MathUtils.clamp(
    _kitLocalPt.x + offsetLocalX,
    KIT_DRAG_LIMITS.minX,
    KIT_DRAG_LIMITS.maxX,
  );
  let nz = THREE.MathUtils.clamp(
    _kitLocalPt.z + offsetLocalZ,
    KIT_DRAG_LIMITS.minZ,
    KIT_DRAG_LIMITS.maxZ,
  );

  // Keep Ray Box clear of Slit Storage Tray footprint
  const tb = rt.slitTray.trayBoundsXZ;
  const boxHalfX = 0.075;
  const boxHalfZ = 0.042;
  if (
    nx - boxHalfX < tb.maxX &&
    nx + boxHalfX > tb.minX &&
    nz + boxHalfZ > tb.minZ &&
    nz - boxHalfZ < tb.maxZ
  ) {
    const pushRight = tb.maxX + boxHalfX - nx;
    const pushBack = nz - (tb.minZ - boxHalfZ);
    if (pushBack < pushRight) {
      nz = tb.minZ - boxHalfZ;
    } else {
      nx = tb.maxX + boxHalfX;
    }
  }

  rt.rayBox.root.position.set(nx, 0, nz);
  syncPlugAndCordInternal(rt);
  syncPlateTargetsInternal(rt, true);
  updateKitVisualsInternal(rt, 0);
  return { x: Number(nx.toFixed(4)), z: Number(nz.toFixed(4)) };
}

export function computeBeamKitRotateAngle(
  obj: THREE.Object3D,
  worldHitPt: THREE.Vector3,
): number {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return 0;
  worldToKitLocal(rt, worldHitPt, _kitLocalPt);
  return Math.atan2(
    -(_kitLocalPt.z - rt.rayBox.root.position.z),
    _kitLocalPt.x - rt.rayBox.root.position.x,
  );
}

export function rotateBeamKitRayBoxToAngle(
  obj: THREE.Object3D,
  nextYaw: number,
): number {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return 0;
  rt.rayBox.root.rotation.y = nextYaw;
  syncPlugAndCordInternal(rt);
  syncPlateTargetsInternal(rt, true);
  updateKitVisualsInternal(rt, 0);
  return Math.round(THREE.MathUtils.radToDeg(nextYaw));
}

export function computeBeamKitPlateMoveOffset(
  obj: THREE.Object3D,
  plateId: BeamSlitPlateId,
  worldHitPt: THREE.Vector3,
): { offsetX: number; offsetZ: number } {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return { offsetX: 0, offsetZ: 0 };
  worldToKitLocal(rt, worldHitPt, _kitLocalPt);
  const plate = rt.slitPlates[plateId];
  return {
    offsetX: plate.root.position.x - _kitLocalPt.x,
    offsetZ: plate.root.position.z - _kitLocalPt.z,
  };
}

export function dragBeamKitPlateAtWorldPoint(
  obj: THREE.Object3D,
  plateId: BeamSlitPlateId,
  worldHitPt: THREE.Vector3,
  offsetLocalX: number,
  offsetLocalZ: number,
  hasMovedPastThreshold: boolean,
): { nearBoxSlot: boolean; nearTraySlot: boolean; detachedNow: boolean } {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return { nearBoxSlot: false, nearTraySlot: false, detachedNow: false };

  let detachedNow = false;
  rt.draggingPlateId = plateId;
  if (hasMovedPastThreshold && rt.installedPlate === plateId) {
    rt.installedPlate = null;
    detachedNow = true;
  }

  worldToKitLocal(rt, worldHitPt, _kitLocalPt);
  const plate = rt.slitPlates[plateId];
  const nx = THREE.MathUtils.clamp(_kitLocalPt.x + offsetLocalX, -0.44, 0.44);
  const nz = THREE.MathUtils.clamp(_kitLocalPt.z + offsetLocalZ, -0.3, 0.3);

  plate.root.position.set(
    nx,
    KIT_LOCAL_TOP_Y + KIT_GROUND_OFFSET + plate.localBottomOffset + 0.008,
    nz,
  );

  rt.rayBox.root.updateMatrix();
  _slotLocalPt.copy(rt.rayBox.slotLocalPos).applyMatrix4(rt.rayBox.root.matrix);

  const snapDist = Math.hypot(nx - _slotLocalPt.x, nz - _slotLocalPt.z);
  const nearBoxSlot = snapDist < 0.092;
  const trayDist = Math.hypot(nx - plate.restPos.x, nz - plate.restPos.z);
  const nearTraySlot = !nearBoxSlot && trayDist < 0.095;

  if (nearBoxSlot) {
    plate.root.rotation.y = rt.rayBox.root.rotation.y;
    rt.slitTray.setSlotSnapHighlight(null);
  } else if (nearTraySlot) {
    plate.root.rotation.y = plate.restYaw;
    rt.slitTray.setSlotSnapHighlight(plateId);
  } else {
    plate.root.rotation.y = plate.restYaw;
    rt.slitTray.setSlotSnapHighlight(null);
  }

  rt.snapPreview = nearBoxSlot;
  updateKitVisualsInternal(rt, 0);
  return { nearBoxSlot, nearTraySlot, detachedNow };
}

export function finishBeamKitPlateDrag(
  obj: THREE.Object3D,
  plateId: BeamSlitPlateId,
  moved: boolean,
): { nextInstalledPlate: BeamSlitPlateId | null; snappedToBox: boolean } {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return { nextInstalledPlate: null, snappedToBox: false };

  const plate = rt.slitPlates[plateId];
  let snappedToBox = false;

  if (!moved) {
    const next = rt.installedPlate === plateId ? null : plateId;
    rt.installedPlate = next;
    snappedToBox = next === plateId;
  } else {
    rt.rayBox.root.updateMatrix();
    _slotLocalPt.copy(rt.rayBox.slotLocalPos).applyMatrix4(rt.rayBox.root.matrix);
    const snapDist = Math.hypot(
      plate.root.position.x - _slotLocalPt.x,
      plate.root.position.z - _slotLocalPt.z,
    );
    if (snapDist < 0.092) {
      rt.installedPlate = plateId;
      snappedToBox = true;
    } else if (rt.installedPlate === plateId) {
      rt.installedPlate = null;
    }
  }

  rt.draggingPlateId = null;
  rt.snapPreview = false;
  rt.slitTray.setSlotSnapHighlight(null);
  syncPlateTargetsInternal(rt, false);
  updateKitVisualsInternal(rt, 0);
  return { nextInstalledPlate: rt.installedPlate, snappedToBox };
}

export function resetNarrowWideBeamKitPose(obj: THREE.Object3D): void {
  const rt = getNarrowWideBeamKitRuntime(obj);
  if (!rt) return;
  rt.rayBox.root.position.set(INITIAL_RAY_BOX_POS.x, 0, INITIAL_RAY_BOX_POS.z);
  rt.rayBox.root.rotation.y = INITIAL_RAY_BOX_POS.yaw;
  syncPlugAndCordInternal(rt);
  syncPlateTargetsInternal(rt, true);
  updateKitVisualsInternal(rt, 0);
}

export function disposeNarrowWideBeamKit(obj: THREE.Object3D): void {
  const rt = getNarrowWideBeamKitRuntime(obj);
  rt?.dispose();
}
