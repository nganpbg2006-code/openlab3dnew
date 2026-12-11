import * as THREE from 'three';
import {
  DYNAMO_DIM,
  LAB_STAND_DIM,
  type DynamometerId,
  type DynamometerSpec,
} from './cau-hinh';
import { HelicalSpring } from './lo-xo-xoan-oc';
import { createScaleFaceplateTexture } from './van';

export type DynamometerPlacement = 'table' | 'draggingBody' | 'hanging';

export interface SharedDynamometerMaterials {
  acrylicMat: THREE.MeshPhysicalMaterial;
  yellowCapMat: THREE.MeshStandardMaterial;
  yellowCoreMat: THREE.MeshStandardMaterial;
  inoxMat: THREE.MeshStandardMaterial;
  pullRodMat: THREE.MeshStandardMaterial;
  springSteelMat: THREE.MeshStandardMaterial;
  slotInteriorMat: THREE.MeshStandardMaterial;
  invisibleHitMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export interface DynamometerInstance {
  id: DynamometerId;
  spec: DynamometerSpec;
  rootGroup: THREE.Group;
  movingGroup: THREE.Group;
  bodyHitBox: THREE.Mesh;
  grabHitBox: THREE.Mesh;
  focusHitBox: THREE.Mesh;
  bottomHookMat: THREE.MeshStandardMaterial;
  redRingMat: THREE.MeshStandardMaterial;
  spring: HelicalSpring;

  placement: DynamometerPlacement;
  hungSlotIndex: number | null;
  restPos: THREE.Vector3;
  dragGoalPos: THREE.Vector3;
  dragGoalRotX: number;
  dragGoalRotZ: number;
  swayZ: number;
  swayVelZ: number;
  swayX: number;
  swayVelX: number;
  hangGlideT: number;

  extension: number;
  targetExtension: number;
  velocity: number;
  isDragging: boolean;
  dragStartExtension: number;
  dragStartLocalY: number;

  getForce: () => number;
  setTargetForce: (forceN: number, snap?: boolean) => void;
  setHovered: (hovered: boolean) => void;
  setBodyHovered: (hovered: boolean) => void;
  snapToSlot: (slotIndex: number, impulseVelZ?: number) => void;
  returnToTable: () => void;
  getTopHookAssemblyPos: (out: THREE.Vector3) => THREE.Vector3;
  stepTransform: (dt: number) => boolean;
  stepPhysics: (dt: number, holdForce: boolean) => boolean;
  dispose: () => void;
}

export function createSharedDynamometerMaterials(): SharedDynamometerMaterials {
  const acrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    depthWrite: false,
    envMapIntensity: 1.5,
    side: THREE.FrontSide,
  });

  const yellowCapMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.26,
    metalness: 0.04,
    envMapIntensity: 0.9,
  });

  const yellowCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.32,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });

  const slotInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x452d03,
    roughness: 0.72,
    metalness: 0.05,
    envMapIntensity: 0.25,
  });

  const inoxMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.16,
    envMapIntensity: 1.55,
  });

  const pullRodMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.25,
  });

  const springSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.5,
  });

  const invisibleHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  return {
    acrylicMat,
    yellowCapMat,
    yellowCoreMat,
    inoxMat,
    pullRodMat,
    springSteelMat,
    slotInteriorMat,
    invisibleHitMat,
    dispose: () => {
      acrylicMat.dispose();
      yellowCapMat.dispose();
      yellowCoreMat.dispose();
      inoxMat.dispose();
      pullRodMat.dispose();
      springSteelMat.dispose();
      slotInteriorMat.dispose();
      invisibleHitMat.dispose();
    },
  };
}

function createTopHookGeometry(): THREE.TubeGeometry {
  const pts = [
    new THREE.Vector3(0, 0.78, 0),
    new THREE.Vector3(0, 0.89, 0),
    new THREE.Vector3(0.01, 0.94, 0),
    new THREE.Vector3(0.065, 0.99, 0),
    new THREE.Vector3(0.082, 1.07, 0),
    new THREE.Vector3(0.038, 1.14, 0),
    new THREE.Vector3(-0.035, 1.145, 0),
    new THREE.Vector3(-0.082, 1.09, 0),
    new THREE.Vector3(-0.072, 1.02, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
  return new THREE.TubeGeometry(curve, 44, 0.0115, 12, false);
}

function createBottomHookGeometry(): THREE.TubeGeometry {
  const pts = [
    new THREE.Vector3(0, -0.83, 0),
    new THREE.Vector3(0, -0.92, 0),
    new THREE.Vector3(-0.025, -0.96, 0),
    new THREE.Vector3(-0.076, -1.01, 0),
    new THREE.Vector3(-0.08, -1.085, 0),
    new THREE.Vector3(-0.03, -1.142, 0),
    new THREE.Vector3(0.045, -1.14, 0),
    new THREE.Vector3(0.088, -1.085, 0),
    new THREE.Vector3(0.078, -1.015, 0),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
  return new THREE.TubeGeometry(curve, 44, 0.0115, 12, false);
}

function createEndCapGeometry(isTop: boolean): THREE.LatheGeometry {
  const rOut = DYNAMO_DIM.TUBE_RADIUS + 0.005;
  const rTube = DYNAMO_DIM.TUBE_RADIUS - 0.004;
  const rHole = isTop ? 0.014 : 0.02;
  const dir = isTop ? 1 : -1;
  const base = isTop
    ? DYNAMO_DIM.TUBE_HEIGHT / 2 - 0.045
    : -DYNAMO_DIM.TUBE_HEIGHT / 2 + 0.045;

  const profile = [
    new THREE.Vector2(rHole, base - dir * 0.015),
    new THREE.Vector2(rTube, base - dir * 0.015),
    new THREE.Vector2(rTube, base + dir * 0.015),
    new THREE.Vector2(rOut, base + dir * 0.018),
    new THREE.Vector2(rOut, base + dir * 0.048),
    new THREE.Vector2(rOut - 0.01, base + dir * 0.058),
    new THREE.Vector2(rHole + 0.006, base + dir * 0.058),
    new THREE.Vector2(rHole, base + dir * 0.045),
    new THREE.Vector2(rHole, base - dir * 0.015),
  ];
  if (!isTop) {
    profile.reverse();
  }
  return new THREE.LatheGeometry(profile, 40);
}

function createSolidDCoreGeometry(height: number): THREE.ExtrudeGeometry {
  const r = DYNAMO_DIM.CORE_RADIUS;
  const zFront = DYNAMO_DIM.FACE_Z - 0.001;
  const halfW = DYNAMO_DIM.FACE_HALF_W;
  const aStart = Math.atan2(-zFront, halfW);
  const aEnd = Math.PI - aStart;

  const shape = new THREE.Shape();
  shape.moveTo(halfW, -zFront);
  const steps = 40;
  for (let i = 1; i <= steps; i++) {
    const a = aStart + (i / steps) * (aEnd - aStart);
    shape.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  shape.lineTo(halfW, -zFront);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createSlottedDCoreGeometry(height: number): THREE.ExtrudeGeometry {
  const r = DYNAMO_DIM.CORE_RADIUS;
  const zFront = DYNAMO_DIM.FACE_Z - 0.001;
  const zBack = 0.025;
  const halfW = DYNAMO_DIM.FACE_HALF_W;
  const slotHalfW = DYNAMO_DIM.SLOT_HALF_W;
  const aStart = Math.atan2(-zFront, halfW);
  const aEnd = Math.PI - aStart;

  const shape = new THREE.Shape();
  shape.moveTo(halfW, -zFront);
  const steps = 40;
  for (let i = 1; i <= steps; i++) {
    const a = aStart + (i / steps) * (aEnd - aStart);
    shape.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  shape.lineTo(-slotHalfW, -zFront);
  shape.lineTo(-slotHalfW, zBack);
  shape.lineTo(slotHalfW, zBack);
  shape.lineTo(slotHalfW, -zFront);
  shape.lineTo(halfW, -zFront);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createScaleFaceplateGeometry(): THREE.ShapeGeometry {
  const {
    FACE_HALF_W,
    FACE_WIDTH,
    HEADER_TOP,
    SCALE_BOTTOM,
    FACE_HEIGHT,
    SLOT_HALF_W,
    SLOT_TOP,
    SLOT_BOTTOM,
  } = DYNAMO_DIM;

  const outer = new THREE.Shape();
  outer.moveTo(-FACE_HALF_W, SCALE_BOTTOM);
  outer.lineTo(FACE_HALF_W, SCALE_BOTTOM);
  outer.lineTo(FACE_HALF_W, HEADER_TOP);
  outer.lineTo(-FACE_HALF_W, HEADER_TOP);
  outer.closePath();

  const slotHole = new THREE.Path();
  slotHole.moveTo(-SLOT_HALF_W, SLOT_BOTTOM);
  slotHole.lineTo(-SLOT_HALF_W, SLOT_TOP);
  slotHole.lineTo(SLOT_HALF_W, SLOT_TOP);
  slotHole.lineTo(SLOT_HALF_W, SLOT_BOTTOM);
  slotHole.closePath();
  outer.holes.push(slotHole);

  const geo = new THREE.ShapeGeometry(outer, 1);
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const u = (x + FACE_HALF_W) / FACE_WIDTH;
    const v = (y - SCALE_BOTTOM) / FACE_HEIGHT;
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;
  return geo;
}

export function createDynamometerUnit(
  spec: DynamometerSpec,
  shared: SharedDynamometerMaterials,
  maxAnisotropy: number,
  options?: { standalone?: boolean },
): DynamometerInstance {
  const isStandalone = Boolean(options?.standalone);
  const restPos = isStandalone
    ? new THREE.Vector3(0, LAB_STAND_DIM.TABLE_REST_Y, 0)
    : new THREE.Vector3(
        spec.xPosition,
        LAB_STAND_DIM.TABLE_REST_Y,
        LAB_STAND_DIM.TABLE_REST_Z,
      );

  // Start neatly lying flat on the lab benchtop with scale facing UP (+Y)
  const rootGroup = new THREE.Group();
  rootGroup.position.copy(restPos);
  rootGroup.rotation.set(-Math.PI / 2, 0, 0);

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Outer crystal-clear acrylic tube
  const tubeGeo = new THREE.CylinderGeometry(
    DYNAMO_DIM.TUBE_RADIUS,
    DYNAMO_DIM.TUBE_RADIUS,
    DYNAMO_DIM.TUBE_HEIGHT - 0.06,
    64,
    1,
    true,
  );
  const tubeMesh = new THREE.Mesh(tubeGeo, shared.acrylicMat);
  tubeMesh.renderOrder = 10;
  tubeMesh.castShadow = false;
  tubeMesh.receiveShadow = false;
  rootGroup.add(tubeMesh);
  disposables.push(tubeGeo);

  // 2. Top & bottom yellow plastic end caps + bottom inox bushing
  const instanceCapMat = shared.yellowCapMat.clone();
  disposables.push(instanceCapMat);

  const topCapGeo = createEndCapGeometry(true);
  const topCapMesh = new THREE.Mesh(topCapGeo, instanceCapMat);
  topCapMesh.castShadow = true;
  topCapMesh.receiveShadow = true;
  rootGroup.add(topCapMesh);
  disposables.push(topCapGeo);

  const botCapGeo = createEndCapGeometry(false);
  const botCapMesh = new THREE.Mesh(botCapGeo, instanceCapMat);
  botCapMesh.castShadow = true;
  botCapMesh.receiveShadow = true;
  rootGroup.add(botCapMesh);
  disposables.push(botCapGeo);

  const bushingGeo = new THREE.TorusGeometry(0.015, 0.005, 12, 24);
  bushingGeo.rotateX(Math.PI / 2);
  const bushingMesh = new THREE.Mesh(bushingGeo, shared.inoxMat);
  bushingMesh.position.y = -DYNAMO_DIM.TUBE_HEIGHT / 2 - 0.012;
  rootGroup.add(bushingMesh);
  disposables.push(bushingGeo);

  // 3. Top stationary stainless suspension hook & collar nut
  const topHookGeo = createTopHookGeometry();
  const topHookMesh = new THREE.Mesh(topHookGeo, shared.inoxMat);
  topHookMesh.castShadow = true;
  rootGroup.add(topHookMesh);
  disposables.push(topHookGeo);

  const topNutGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.018, 20);
  const topNutMesh = new THREE.Mesh(topNutGeo, shared.inoxMat);
  topNutMesh.position.y = DYNAMO_DIM.TUBE_HEIGHT / 2 + 0.016;
  rootGroup.add(topNutMesh);
  disposables.push(topNutGeo);

  // 4. D-shaped yellow inner core
  const upperCoreH = DYNAMO_DIM.HEADER_TOP - DYNAMO_DIM.SLOT_TOP;
  const upperCoreGeo = createSolidDCoreGeometry(upperCoreH);
  const upperCoreMesh = new THREE.Mesh(upperCoreGeo, shared.yellowCoreMat);
  upperCoreMesh.position.y = DYNAMO_DIM.SLOT_TOP;
  upperCoreMesh.castShadow = true;
  upperCoreMesh.receiveShadow = true;
  rootGroup.add(upperCoreMesh);
  disposables.push(upperCoreGeo);

  const slotCoreH = DYNAMO_DIM.SLOT_TOP - DYNAMO_DIM.SLOT_BOTTOM;
  const slotCoreGeo = createSlottedDCoreGeometry(slotCoreH);
  const slotCoreMesh = new THREE.Mesh(slotCoreGeo, shared.yellowCoreMat);
  slotCoreMesh.position.y = DYNAMO_DIM.SLOT_BOTTOM;
  slotCoreMesh.castShadow = true;
  slotCoreMesh.receiveShadow = true;
  rootGroup.add(slotCoreMesh);
  disposables.push(slotCoreGeo);

  const lowerCoreH = DYNAMO_DIM.SLOT_BOTTOM - DYNAMO_DIM.SCALE_BOTTOM;
  const lowerCoreGeo = createSolidDCoreGeometry(lowerCoreH);
  const lowerCoreMesh = new THREE.Mesh(lowerCoreGeo, shared.yellowCoreMat);
  lowerCoreMesh.position.y = DYNAMO_DIM.SCALE_BOTTOM;
  lowerCoreMesh.castShadow = true;
  lowerCoreMesh.receiveShadow = true;
  rootGroup.add(lowerCoreMesh);
  disposables.push(lowerCoreGeo);

  const slotBackGeo = new THREE.PlaneGeometry(DYNAMO_DIM.SLOT_HALF_W * 2 - 0.001, slotCoreH);
  const slotBackMesh = new THREE.Mesh(slotBackGeo, shared.slotInteriorMat);
  slotBackMesh.position.set(0, (DYNAMO_DIM.SLOT_TOP + DYNAMO_DIM.SLOT_BOTTOM) / 2, -0.0242);
  rootGroup.add(slotBackMesh);
  disposables.push(slotBackGeo);

  // 5. Flat Front Yellow Scale Faceplate (1024x4096 crisp STB texture)
  const faceplateTex = createScaleFaceplateTexture(spec, maxAnisotropy);
  const faceplateMat = new THREE.MeshStandardMaterial({
    map: faceplateTex,
    roughness: 0.44,
    metalness: 0.01,
    envMapIntensity: 0.22,
  });
  const faceplateGeo = createScaleFaceplateGeometry();
  const faceplateMesh = new THREE.Mesh(faceplateGeo, faceplateMat);
  faceplateMesh.position.z = DYNAMO_DIM.FACE_Z;
  faceplateMesh.receiveShadow = true;
  rootGroup.add(faceplateMesh);
  disposables.push(faceplateTex, faceplateMat, faceplateGeo);

  // 6. 3D Helical Steel Spring visible inside the central viewing slot
  const spring = new HelicalSpring(
    spec.coils,
    spec.helixRadius,
    spec.wireRadius,
    shared.springSteelMat,
    14,
    12,
  );
  spring.update(DYNAMO_DIM.SPRING_TOP_Y, DYNAMO_DIM.Y_ZERO + 0.004);
  rootGroup.add(spring.mesh);
  disposables.push(spring);

  // 7. Moving Assembly (Red Indicator + Pull Wire + Bottom Load Hook)
  const movingGroup = new THREE.Group();
  rootGroup.add(movingGroup);

  const redRingMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.24,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
  });
  disposables.push(redRingMat);

  const pistonGeo = new THREE.CylinderGeometry(0.0165, 0.0165, 0.007, 24);
  const pistonMesh = new THREE.Mesh(pistonGeo, redRingMat);
  pistonMesh.position.y = DYNAMO_DIM.Y_ZERO;
  movingGroup.add(pistonMesh);
  disposables.push(pistonGeo);

  const connectorDepth = DYNAMO_DIM.FACE_Z + 0.001;
  const connectorGeo = new THREE.BoxGeometry(0.011, 0.0046, connectorDepth);
  const connectorMesh = new THREE.Mesh(connectorGeo, redRingMat);
  connectorMesh.position.set(0, DYNAMO_DIM.Y_ZERO, connectorDepth / 2);
  movingGroup.add(connectorMesh);
  disposables.push(connectorGeo);

  const pointerGeo = new THREE.BoxGeometry(0.07, 0.0048, 0.0026);
  const pointerMesh = new THREE.Mesh(pointerGeo, redRingMat);
  pointerMesh.position.set(0.008, DYNAMO_DIM.Y_ZERO, DYNAMO_DIM.FACE_Z + 0.0018);
  movingGroup.add(pointerMesh);
  disposables.push(pointerGeo);

  const rodLength = DYNAMO_DIM.Y_ZERO - -0.84;
  const rodGeo = new THREE.CylinderGeometry(0.0036, 0.0036, rodLength, 14);
  const rodMesh = new THREE.Mesh(rodGeo, shared.pullRodMat);
  rodMesh.position.y = (DYNAMO_DIM.Y_ZERO + -0.84) / 2;
  movingGroup.add(rodMesh);
  disposables.push(rodGeo);

  const bottomHookMat = shared.inoxMat.clone();
  disposables.push(bottomHookMat);
  const botHookGeo = createBottomHookGeometry();
  const botHookMesh = new THREE.Mesh(botHookGeo, bottomHookMat);
  botHookMesh.castShadow = true;
  botHookMesh.userData = { dynStbAction: 'pullHook', dynamometerId: spec.id };
  movingGroup.add(botHookMesh);
  disposables.push(botHookGeo);

  // Zone 1: Yellow tube body hit-box (for grabbing, lifting, hanging, or unhooking)
  // Vùng bấm rộng quanh thân lực kế (đợt sửa 3.1, việc 4): thân Acrylic thật
  // chỉ rộng ~2,4 cm nên bấm trực tiếp rất dễ trượt — hitbox này mới là
  // vùng bấm thiết kế, phải được pick (cờ dynamometerHitProxy để
  // isPreciselyPickableHit cho qua dù vật liệu vô hình opacity 0).
  const bodyHitGeo = new THREE.CylinderGeometry(0.145, 0.145, 1.84, 14);
  const bodyHitBox = new THREE.Mesh(bodyHitGeo, shared.invisibleHitMat);
  bodyHitBox.position.y = 0.13;
  bodyHitBox.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id, role: 'body', dynamometerHitProxy: true };
  rootGroup.add(bodyHitBox);
  disposables.push(bodyHitGeo);

  // Zone 2: Bottom stainless load hook hit-box (active when hanging on the stand)
  const grabHitGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.62, 16);
  const grabHitBox = new THREE.Mesh(grabHitGeo, shared.invisibleHitMat);
  grabHitBox.position.y = -1.12;
  grabHitBox.userData = { dynStbAction: 'pullHook', dynamometerId: spec.id, role: 'hook' };
  movingGroup.add(grabHitBox);
  disposables.push(grabHitGeo);

  // Full-body hit-box for camera focus
  const focusHitGeo = new THREE.CylinderGeometry(0.15, 0.15, 2.25, 12);
  const focusHitBox = new THREE.Mesh(focusHitGeo, shared.invisibleHitMat);
  focusHitBox.position.y = 0.0;
  focusHitBox.userData = { dynamometerId: spec.id, role: 'focus' };
  focusHitBox.raycast = () => {};
  rootGroup.add(focusHitBox);
  disposables.push(focusHitGeo);

  // Tag visible meshes so clicking anywhere on the yellow body also triggers dragBody
  topCapMesh.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id };
  botCapMesh.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id };
  faceplateMesh.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id };
  upperCoreMesh.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id };
  slotCoreMesh.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id };
  lowerCoreMesh.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id };
  tubeMesh.userData = { dynStbAction: 'dragBody', dynamometerId: spec.id };

  const _localHookPos = new THREE.Vector3(0, LAB_STAND_DIM.HOOK_PIVOT_Y, 0);

  const instance: DynamometerInstance = {
    id: spec.id,
    spec,
    rootGroup,
    movingGroup,
    bodyHitBox,
    grabHitBox,
    focusHitBox,
    bottomHookMat,
    redRingMat,
    spring,
    placement: 'table',
    hungSlotIndex: null,
    restPos,
    dragGoalPos: restPos.clone(),
    dragGoalRotX: -Math.PI / 2,
    dragGoalRotZ: 0,
    swayZ: 0,
    swayVelZ: 0,
    swayX: 0,
    swayVelX: 0,
    hangGlideT: 1,
    extension: 0,
    targetExtension: 0,
    velocity: 0,
    isDragging: false,
    dragStartExtension: 0,
    dragStartLocalY: 0,

    getForce: () => (instance.extension / DYNAMO_DIM.L_SCALE) * spec.maxForce,

    setTargetForce: (forceN: number, snap = false) => {
      const clampedForce = THREE.MathUtils.clamp(forceN, 0, spec.maxForce);
      const nextExt = (clampedForce / spec.maxForce) * DYNAMO_DIM.L_SCALE;
      instance.targetExtension = nextExt;
      if (snap) {
        instance.extension = nextExt;
        instance.velocity = 0;
        movingGroup.position.y = -nextExt;
        spring.update(DYNAMO_DIM.SPRING_TOP_Y, DYNAMO_DIM.Y_ZERO + 0.004 - nextExt);
      }
    },

    setHovered: (hovered: boolean) => {
      if (hovered) {
        bottomHookMat.emissive.setHex(0xf59e0b);
        bottomHookMat.emissiveIntensity = 0.28;
        redRingMat.emissive.setHex(0xef4444);
        redRingMat.emissiveIntensity = 0.22;
      } else {
        bottomHookMat.emissive.setHex(0x000000);
        bottomHookMat.emissiveIntensity = 0.0;
        redRingMat.emissive.setHex(0x000000);
        redRingMat.emissiveIntensity = 0.0;
      }
    },

    setBodyHovered: (hovered: boolean) => {
      if (hovered) {
        instanceCapMat.emissive.setHex(0x10b981);
        instanceCapMat.emissiveIntensity = 0.22;
      } else {
        instanceCapMat.emissive.setHex(0x000000);
        instanceCapMat.emissiveIntensity = 0.0;
      }
    },

    snapToSlot: (slotIndex: number, impulseVelZ = 0) => {
      instance.placement = 'hanging';
      instance.hungSlotIndex = slotIndex;
      instance.hangGlideT = 0;
      const clampedImp = THREE.MathUtils.clamp(impulseVelZ, -2.4, 2.4);
      instance.swayZ = THREE.MathUtils.clamp(rootGroup.rotation.z, -0.35, 0.35);
      instance.swayVelZ = clampedImp !== 0 ? clampedImp : 0.72;
      instance.swayX = THREE.MathUtils.clamp(rootGroup.rotation.x * 0.25, -0.25, 0.25);
      instance.swayVelX = 0.35;
    },

    returnToTable: () => {
      instance.placement = 'table';
      instance.hungSlotIndex = null;
      instance.isDragging = false;
      instance.targetExtension = 0;
      instance.swayZ = 0;
      instance.swayVelZ = 0;
      instance.swayX = 0;
      instance.swayVelX = 0;
    },

    getTopHookAssemblyPos: (out: THREE.Vector3) => {
      rootGroup.updateMatrix();
      out.copy(_localHookPos).applyMatrix4(rootGroup.matrix);
      return out;
    },

    stepTransform: (dt: number) => {
      const clampedDt = Math.min(dt, 0.04);
      const prevPx = rootGroup.position.x;
      const prevPy = rootGroup.position.y;
      const prevPz = rootGroup.position.z;
      const prevRx = rootGroup.rotation.x;
      const prevRz = rootGroup.rotation.z;

      if (instance.placement === 'table') {
        const lambda = 9.5;
        rootGroup.position.x = THREE.MathUtils.damp(rootGroup.position.x, instance.restPos.x, lambda, clampedDt);
        rootGroup.position.y = THREE.MathUtils.damp(rootGroup.position.y, instance.restPos.y, lambda, clampedDt);
        rootGroup.position.z = THREE.MathUtils.damp(rootGroup.position.z, instance.restPos.z, lambda, clampedDt);
        rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, -Math.PI / 2, lambda, clampedDt);
        rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, 0, lambda, clampedDt);
        rootGroup.rotation.z = THREE.MathUtils.damp(rootGroup.rotation.z, 0, lambda, clampedDt);
      } else if (instance.placement === 'draggingBody') {
        const posLambda = 20.0;
        const rotLambda = 13.0;
        rootGroup.position.x = THREE.MathUtils.damp(rootGroup.position.x, instance.dragGoalPos.x, posLambda, clampedDt);
        rootGroup.position.y = THREE.MathUtils.damp(rootGroup.position.y, instance.dragGoalPos.y, posLambda, clampedDt);
        rootGroup.position.z = THREE.MathUtils.damp(rootGroup.position.z, instance.dragGoalPos.z, posLambda, clampedDt);
        rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, instance.dragGoalRotX, rotLambda, clampedDt);
        rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, 0, rotLambda, clampedDt);
        rootGroup.rotation.z = THREE.MathUtils.damp(rootGroup.rotation.z, instance.dragGoalRotZ, rotLambda, clampedDt);
      } else if (instance.placement === 'hanging' && instance.hungSlotIndex !== null) {
        const slotX = isStandalone ? 0 : LAB_STAND_DIM.HANG_SLOTS_X[instance.hungSlotIndex];
        const hangY = isStandalone ? LAB_STAND_DIM.HOOK_PIVOT_Y : LAB_STAND_DIM.RING_HANG_Y;
        const hangZ = isStandalone ? 0 : LAB_STAND_DIM.CROSSBAR_Z;
        const pivot = LAB_STAND_DIM.HOOK_PIVOT_Y;

        const omegaSq = 34.0;
        const dampC = 3.6;
        const subSteps = 2;
        const subDt = clampedDt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          const accZ = -omegaSq * instance.swayZ - dampC * instance.swayVelZ;
          instance.swayVelZ += accZ * subDt;
          instance.swayZ += instance.swayVelZ * subDt;

          const accX = -omegaSq * instance.swayX - dampC * instance.swayVelX;
          instance.swayVelX += accX * subDt;
          instance.swayX += instance.swayVelX * subDt;
        }
        if (Math.abs(instance.swayZ) < 1e-4 && Math.abs(instance.swayVelZ) < 1e-4) {
          instance.swayZ = 0;
          instance.swayVelZ = 0;
        }
        if (Math.abs(instance.swayX) < 1e-4 && Math.abs(instance.swayVelX) < 1e-4) {
          instance.swayX = 0;
          instance.swayVelX = 0;
        }

        const goalX = slotX + pivot * Math.sin(instance.swayZ);
        const goalY = hangY - pivot * Math.cos(instance.swayZ) * Math.cos(instance.swayX);
        const goalZ = hangZ - pivot * Math.sin(instance.swayX);

        const snapLambda = 16.0;
        rootGroup.position.x = THREE.MathUtils.damp(rootGroup.position.x, goalX, snapLambda, clampedDt);
        rootGroup.position.y = THREE.MathUtils.damp(rootGroup.position.y, goalY, snapLambda, clampedDt);
        rootGroup.position.z = THREE.MathUtils.damp(rootGroup.position.z, goalZ, snapLambda, clampedDt);
        rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, instance.swayX, snapLambda, clampedDt);
        rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, 0, snapLambda, clampedDt);
        rootGroup.rotation.z = THREE.MathUtils.damp(rootGroup.rotation.z, instance.swayZ, snapLambda, clampedDt);
      }

      return (
        Math.abs(rootGroup.position.x - prevPx) > 1e-4 ||
        Math.abs(rootGroup.position.y - prevPy) > 1e-4 ||
        Math.abs(rootGroup.position.z - prevPz) > 1e-4 ||
        Math.abs(rootGroup.rotation.x - prevRx) > 1e-4 ||
        Math.abs(rootGroup.rotation.z - prevRz) > 1e-4
      );
    },

    stepPhysics: (dt: number, holdForce: boolean) => {
      const clampedDt = Math.min(dt, 0.04);
      let changed = false;

      if (instance.isDragging) {
        const prev = instance.extension;
        instance.extension = THREE.MathUtils.clamp(instance.targetExtension, 0, DYNAMO_DIM.L_SCALE);
        instance.velocity = 0;
        changed = Math.abs(instance.extension - prev) > 1e-5;
      } else {
        const target = holdForce ? instance.targetExtension : 0;
        const diff = instance.extension - target;
        if (Math.abs(diff) > 1e-4 || Math.abs(instance.velocity) > 1e-4) {
          const subSteps = 3;
          const subDt = clampedDt / subSteps;
          for (let s = 0; s < subSteps; s++) {
            const xDiff = instance.extension - target;
            const accel = -spec.recoilStiffness * xDiff - spec.recoilDamping * instance.velocity;
            instance.velocity += accel * subDt;
            instance.extension += instance.velocity * subDt;
            if (instance.extension < 0) {
              instance.extension = 0;
              instance.velocity = -instance.velocity * 0.22;
              if (Math.abs(instance.velocity) < 0.04) instance.velocity = 0;
            } else if (instance.extension > DYNAMO_DIM.L_SCALE) {
              instance.extension = DYNAMO_DIM.L_SCALE;
              instance.velocity = 0;
            }
          }
          changed = true;
        } else if (instance.extension !== target) {
          instance.extension = target;
          instance.velocity = 0;
          changed = true;
        }
      }

      if (changed) {
        movingGroup.position.y = -instance.extension;
        spring.update(DYNAMO_DIM.SPRING_TOP_Y, DYNAMO_DIM.Y_ZERO + 0.004 - instance.extension);
      }
      return changed;
    },

    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };

  return instance;
}
