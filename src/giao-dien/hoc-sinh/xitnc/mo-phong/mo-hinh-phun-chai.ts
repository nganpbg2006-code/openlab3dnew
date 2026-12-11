import * as THREE from 'three';
import { P_ATM_KPA, MAX_PRESSURE_KPA, SimulationState } from './vat-ly';
import { createBottleScaleTexture } from './van';

export interface LabelAnchor {
  id: 'tay_bom' | 'pit_tong' | 'ong_xi_lanh' | 'ong_nuoc' | 'van' | 'voi_phun';
  label: string;
  description: string;
  anchor: THREE.Object3D;
}

export interface SprayerModelHandles {
  root: THREE.Group;
  pumpHitTargets: THREE.Object3D[];
  valveHitTargets: THREE.Object3D[];
  pumpHandleGroup: THREE.Group;
  triggerGroup: THREE.Group;
  labelAnchors: LabelAnchor[];
  update: (state: SimulationState, dt: number, elapsed: number, showArrows: boolean) => void;
  setHighlight: (target: 'pump' | 'trigger' | null) => void;
  dispose: () => void;
}

const BOTTLE_BASE_WATER_Y = 0.12;
const BOTTLE_MAX_WATER_H = 1.96; // 100% fill reaches y = 2.08
const PISTON_MIN_Y = 1.56;
const PISTON_MAX_Y = 2.66;
const PISTON_ROD_LEN = 1.58;
const NOZZLE_TIP_POS = new THREE.Vector3(1.20, 2.88, 0);

const AIR_PARTICLE_COUNT = 140;
const TUBE_FLOW_COUNT = 18;
const SPRAY_PARTICLE_COUNT = 260;

// Reusable scratch objects (zero per-frame allocations)
const _dummy = new THREE.Object3D();
const _tempVec = new THREE.Vector3();
const _tempColor = new THREE.Color();
const _colorLowP = new THREE.Color(0x7dd3fc);
const _colorHighP = new THREE.Color(0x38bdf8);
const _colorSpray = new THREE.Color(0xbae6fd);
const _colorMist = new THREE.Color(0xf1f5f9);

interface AirParticle {
  angle: number;
  radius: number;
  yNorm: number;
  vAngle: number;
  vY: number;
  vRad: number;
}

interface SprayDrop {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export function createSprayerModel(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): SprayerModelHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // =========================================================================
  // 1. TRANSPARENT BOTTLE BODY (LatheGeometry, bottom-center at y = 0)
  // =========================================================================
  const bottlePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.84, 0.0),
    new THREE.Vector2(0.95, 0.04),
    new THREE.Vector2(0.97, 0.14),
    new THREE.Vector2(0.96, 2.02),
    new THREE.Vector2(0.91, 2.20),
    new THREE.Vector2(0.75, 2.37),
    new THREE.Vector2(0.50, 2.50),
    new THREE.Vector2(0.35, 2.58),
    new THREE.Vector2(0.35, 2.74),
  ];
  const bottleGeo = track(new THREE.LatheGeometry(bottlePoints, 64));
  // Crisp optical PET wall (no blurry offscreen transmission render pass -> locked 60 FPS & razor-sharp interior)
  const bottleBackMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      envMapIntensity: 1.15,
      side: THREE.BackSide,
    })
  );
  const bottleBackMesh = new THREE.Mesh(bottleGeo, bottleBackMat);
  bottleBackMesh.renderOrder = 2;
  root.add(bottleBackMesh);

  const bottleMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      ior: 1.52,
      reflectivity: 1.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.19 : 0.21,
      depthWrite: false,
      envMapIntensity: 1.85,
      side: THREE.FrontSide,
    })
  );
  const bottleMesh = new THREE.Mesh(bottleGeo, bottleMat);
  bottleMesh.renderOrder = 14;
  bottleMesh.castShadow = false;
  bottleMesh.receiveShadow = false;
  root.add(bottleMesh);

  // Crisp silhouette rim ring at bottle base & shoulder for transparent legibility
  const baseRimGeo = track(new THREE.TorusGeometry(0.95, 0.016, 12, 56));
  baseRimGeo.rotateX(Math.PI / 2);
  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.68,
    })
  );
  const baseRimMesh = new THREE.Mesh(baseRimGeo, rimMat);
  baseRimMesh.position.y = 0.04;
  root.add(baseRimMesh);

  // Subtle internal floor disc so bottle sits solidly on bench
  const innerFloorGeo = track(new THREE.CylinderGeometry(0.93, 0.93, 0.06, 48));
  const innerFloorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.18,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  const innerFloorMesh = new THREE.Mesh(innerFloorGeo, innerFloorMat);
  innerFloorMesh.position.y = 0.06;
  innerFloorMesh.renderOrder = 2;
  root.add(innerFloorMesh);

  // Volume Graduation Scale on front-left wall
  const scaleTex = track(createBottleScaleTexture(maxAnisotropy));
  const scaleGeo = track(new THREE.CylinderGeometry(0.964, 0.964, 1.9, 40, 1, true));
  const scaleMat = track(
    new THREE.MeshBasicMaterial({
      map: scaleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const scaleMesh = new THREE.Mesh(scaleGeo, scaleMat);
  scaleMesh.position.y = 1.08;
  scaleMesh.rotation.y = Math.PI * 0.86;
  scaleMesh.renderOrder = 15;
  root.add(scaleMesh);

  // =========================================================================
  // 2. WATER VOLUME (Light blue liquid + animated surface meniscus)
  // =========================================================================
  const waterGeo = track(new THREE.CylinderGeometry(0.905, 0.905, 1, 48));
  waterGeo.translate(0, 0.5, 0);
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.12,
      metalness: 0.0,
      clearcoat: 0.6,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      envMapIntensity: 1.0,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = BOTTLE_BASE_WATER_Y;
  waterMesh.renderOrder = 4;
  root.add(waterMesh);

  const meniscusGeo = track(new THREE.CircleGeometry(0.905, 48));
  meniscusGeo.rotateX(-Math.PI / 2);
  const meniscusMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.25,
    })
  );
  const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscusMesh.renderOrder = 5;
  root.add(meniscusMesh);

  // =========================================================================
  // 3. GREEN CAP, MANIFOLD HEAD, CURVED HANDLE & TRIGGER VALVE
  // =========================================================================
  const greenPlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.38,
      metalness: 0.04,
    })
  );
  const darkGreenMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  const triggerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.34,
      metalness: 0.05,
    })
  );

  // Screw collar around bottle neck
  const collarPoints = [
    new THREE.Vector2(0.33, 2.50),
    new THREE.Vector2(0.41, 2.50),
    new THREE.Vector2(0.42, 2.56),
    new THREE.Vector2(0.41, 2.75),
    new THREE.Vector2(0.38, 2.79),
    new THREE.Vector2(0.19, 2.79),
  ];
  const collarGeo = track(new THREE.LatheGeometry(collarPoints, 48));
  const collarMesh = new THREE.Mesh(collarGeo, darkGreenMat);
  collarMesh.castShadow = true;
  root.add(collarMesh);

  // Fluted grip ribs around the green screw collar
  const ribGeo = track(new THREE.BoxGeometry(0.025, 0.20, 0.03));
  const ribInstanced = new THREE.InstancedMesh(ribGeo, greenPlasticMat, 18);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    _dummy.position.set(Math.cos(a) * 0.415, 2.63, Math.sin(a) * 0.415);
    _dummy.rotation.set(0, -a, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    ribInstanced.setMatrixAt(i, _dummy.matrix);
  }
  ribInstanced.instanceMatrix.needsUpdate = true;
  root.add(ribInstanced);

  // Main upper manifold housing
  const headShape = new THREE.Shape();
  headShape.moveTo(-0.46, 2.74);
  headShape.lineTo(0.42, 2.74);
  headShape.quadraticCurveTo(0.48, 2.74, 0.48, 2.82);
  headShape.lineTo(0.45, 2.98);
  headShape.quadraticCurveTo(0.43, 3.04, 0.35, 3.04);
  headShape.lineTo(-0.42, 3.04);
  headShape.quadraticCurveTo(-0.50, 3.04, -0.50, 2.94);
  headShape.lineTo(-0.50, 2.82);
  headShape.quadraticCurveTo(-0.50, 2.74, -0.46, 2.74);

  const headGeo = track(
    new THREE.ExtrudeGeometry(headShape, {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 4,
    })
  );
  headGeo.translate(0, 0, -0.19);
  const headMesh = new THREE.Mesh(headGeo, greenPlasticMat);
  headMesh.castShadow = true;
  root.add(headMesh);

  // Curved ergonomic handle on the left (-X)
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.38, 2.88, 0),
    new THREE.Vector3(-0.92, 2.80, 0),
    new THREE.Vector3(-1.20, 2.38, 0),
    new THREE.Vector3(-1.14, 1.82, 0),
    new THREE.Vector3(-0.88, 1.56, 0),
  ]);
  const handleGeo = track(new THREE.TubeGeometry(handleCurve, 36, 0.095, 16, false));
  const handleMesh = new THREE.Mesh(handleGeo, greenPlasticMat);
  handleMesh.castShadow = true;
  root.add(handleMesh);

  const handleEndGeo = track(new THREE.SphereGeometry(0.095, 16, 16));
  const handleEndMesh = new THREE.Mesh(handleEndGeo, greenPlasticMat);
  handleEndMesh.position.set(-0.88, 1.56, 0);
  handleEndMesh.castShadow = true;
  root.add(handleEndMesh);

  // Trigger / Valve Lever above the left handle
  const triggerGroup = new THREE.Group();
  triggerGroup.position.set(-0.44, 3.01, 0);
  root.add(triggerGroup);

  const leverShape = new THREE.Shape();
  leverShape.moveTo(0, -0.03);
  leverShape.lineTo(-0.46, 0.06);
  leverShape.quadraticCurveTo(-0.54, 0.07, -0.53, 0.14);
  leverShape.quadraticCurveTo(-0.51, 0.19, -0.42, 0.17);
  leverShape.lineTo(0.02, 0.06);
  leverShape.closePath();

  const leverGeo = track(
    new THREE.ExtrudeGeometry(leverShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3,
    })
  );
  leverGeo.translate(0, 0, -0.07);
  const leverMesh = new THREE.Mesh(leverGeo, triggerMat);
  leverMesh.castShadow = true;
  triggerGroup.add(leverMesh);

  // Trigger pivot pin
  const pinGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 16));
  pinGeo.rotateX(Math.PI / 2);
  const pinMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 })
  );
  const pinMesh = new THREE.Mesh(pinGeo, pinMat);
  triggerGroup.add(pinMesh);

  // Valve indicator stem visible on top-right of valve block
  const valveStemGeo = track(new THREE.CylinderGeometry(0.048, 0.048, 0.16, 16));
  const valveStemMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 })
  );
  const valveStemMesh = new THREE.Mesh(valveStemGeo, valveStemMat);
  valveStemMesh.position.set(0.24, 3.06, 0);
  root.add(valveStemMesh);

  // Invisible raycast-safe hitboxes (colorWrite: false + depthWrite: false ensures 100% raycast reliability)
  const hitboxMat = track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    })
  );
  const triggerHitGeo = track(new THREE.BoxGeometry(0.85, 0.52, 0.52));
  const triggerHitbox = new THREE.Mesh(triggerHitGeo, hitboxMat);
  triggerHitbox.position.set(-0.68, 3.06, 0);
  root.add(triggerHitbox);

  const valveStemHitGeo = track(new THREE.BoxGeometry(0.45, 0.42, 0.48));
  const valveStemHitbox = new THREE.Mesh(valveStemHitGeo, hitboxMat);
  valveStemHitbox.position.set(0.22, 2.98, 0);
  root.add(valveStemHitbox);

  // =========================================================================
  // 4. COPPER / ORANGE SPRAY NOZZLE (Right side +X)
  // =========================================================================
  const copperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.26,
      metalness: 0.84,
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.22,
      metalness: 0.88,
    })
  );

  const nozzleGroup = new THREE.Group();
  nozzleGroup.position.set(0.44, 2.88, 0);
  root.add(nozzleGroup);

  const nutGeo = track(new THREE.CylinderGeometry(0.115, 0.115, 0.12, 8));
  nutGeo.rotateZ(-Math.PI / 2);
  const nutMesh = new THREE.Mesh(nutGeo, brassMat);
  nutMesh.position.x = 0.06;
  nutMesh.castShadow = true;
  nozzleGroup.add(nutMesh);

  const barrelGeo = track(new THREE.CylinderGeometry(0.052, 0.082, 0.48, 24));
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, copperMat);
  barrelMesh.position.x = 0.35;
  barrelMesh.castShadow = true;
  nozzleGroup.add(barrelMesh);

  const tipGeo = track(new THREE.CylinderGeometry(0.086, 0.066, 0.16, 24));
  tipGeo.rotateZ(-Math.PI / 2);
  const tipMesh = new THREE.Mesh(tipGeo, brassMat);
  tipMesh.position.x = 0.66;
  tipMesh.castShadow = true;
  nozzleGroup.add(tipMesh);

  const orificeGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16));
  orificeGeo.rotateZ(-Math.PI / 2);
  const orificeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 })
  );
  const orificeMesh = new THREE.Mesh(orificeGeo, orificeMat);
  orificeMesh.position.x = 0.74;
  nozzleGroup.add(orificeMesh);

  // =========================================================================
  // 5. PUMP CYLINDER (Ống xi lanh trong suốt) + PISTON + YELLOW T-HANDLE
  // =========================================================================
  // Transparent inner cylinder extending down into middle of bottle
  const cylOuterGeo = track(new THREE.CylinderGeometry(0.165, 0.165, 1.48, 32, 1, true));
  const cylMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const cylMesh = new THREE.Mesh(cylOuterGeo, cylMat);
  cylMesh.position.y = 2.18; // spans 1.44 to 2.92
  cylMesh.renderOrder = 8;
  root.add(cylMesh);

  // Cylinder bottom check-valve housing
  const checkValveRingGeo = track(new THREE.CylinderGeometry(0.17, 0.145, 0.10, 24));
  const checkValveRingMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.1 })
  );
  const checkValveRingMesh = new THREE.Mesh(checkValveRingGeo, checkValveRingMat);
  checkValveRingMesh.position.y = 1.44;
  checkValveRingMesh.renderOrder = 7;
  root.add(checkValveRingMesh);

  // Small visible check-valve ball inside bottom of cylinder
  const checkBallGeo = track(new THREE.SphereGeometry(0.048, 16, 16));
  const checkBallMat = track(
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.1 })
  );
  const checkBallMesh = new THREE.Mesh(checkBallGeo, checkBallMat);
  checkBallMesh.position.y = 1.44;
  checkBallMesh.renderOrder = 6;
  root.add(checkBallMesh);

  // Piston + Rod + Yellow T-handle Group (moves vertically with pistonNorm)
  const pumpHandleGroup = new THREE.Group();
  root.add(pumpHandleGroup);

  const steelRodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.92,
    })
  );
  const pistonDiscMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.25,
    })
  );
  const rubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const yellowHandleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.05,
    })
  );

  // Piston head at local y = 0
  const pistonHeadGeo = track(new THREE.CylinderGeometry(0.136, 0.136, 0.08, 28));
  const pistonHeadMesh = new THREE.Mesh(pistonHeadGeo, pistonDiscMat);
  pistonHeadMesh.renderOrder = 7;
  pumpHandleGroup.add(pistonHeadMesh);

  const oRingGeo = track(new THREE.TorusGeometry(0.134, 0.02, 12, 32));
  oRingGeo.rotateX(Math.PI / 2);
  const oRingMesh = new THREE.Mesh(oRingGeo, rubberMat);
  oRingMesh.renderOrder = 7;
  pumpHandleGroup.add(oRingMesh);

  // Piston shaft extending upward to T-handle
  const rodGeo = track(new THREE.CylinderGeometry(0.036, 0.036, PISTON_ROD_LEN, 16));
  const rodMesh = new THREE.Mesh(rodGeo, steelRodMat);
  rodMesh.position.y = PISTON_ROD_LEN / 2 + 0.03;
  rodMesh.castShadow = true;
  pumpHandleGroup.add(rodMesh);

  // Yellow T-handle bar at local y = PISTON_ROD_LEN + 0.05
  const tBarY = PISTON_ROD_LEN + 0.05;
  const tStemGeo = track(new THREE.CylinderGeometry(0.068, 0.055, 0.18, 20));
  const tStemMesh = new THREE.Mesh(tStemGeo, yellowHandleMat);
  tStemMesh.position.y = tBarY - 0.05;
  tStemMesh.castShadow = true;
  pumpHandleGroup.add(tStemMesh);

  const tCrossGeo = track(new THREE.CylinderGeometry(0.072, 0.072, 1.12, 24));
  tCrossGeo.rotateZ(Math.PI / 2);
  const tCrossMesh = new THREE.Mesh(tCrossGeo, yellowHandleMat);
  tCrossMesh.position.y = tBarY + 0.04;
  tCrossMesh.castShadow = true;
  pumpHandleGroup.add(tCrossMesh);

  const tCapGeo = track(new THREE.SphereGeometry(0.072, 16, 16));
  const tCapL = new THREE.Mesh(tCapGeo, yellowHandleMat);
  tCapL.position.set(-0.56, tBarY + 0.04, 0);
  const tCapR = new THREE.Mesh(tCapGeo, yellowHandleMat);
  tCapR.position.set(0.56, tBarY + 0.04, 0);
  pumpHandleGroup.add(tCapL, tCapR);

  // Invisible enlarged hitbox around yellow T-handle for effortless dragging
  const pumpHitGeo = track(new THREE.BoxGeometry(1.48, 0.65, 0.58));
  const pumpHandleHitbox = new THREE.Mesh(pumpHitGeo, hitboxMat);
  pumpHandleHitbox.position.y = tBarY + 0.04;
  pumpHandleGroup.add(pumpHandleHitbox);

  // =========================================================================
  // 6. WATER DIP TUBE (Ống nước bên phải + Đầu lọc màu vàng)
  // =========================================================================
  const waterTubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.56, 0.28, 0),
    new THREE.Vector3(0.56, 1.40, 0),
    new THREE.Vector3(0.50, 2.25, 0),
    new THREE.Vector3(0.24, 2.86, 0),
  ]);
  const waterTubeGeo = track(new THREE.TubeGeometry(waterTubeCurve, 44, 0.048, 16, false));
  const waterTubeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.14,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  const waterTubeMesh = new THREE.Mesh(waterTubeGeo, waterTubeMat);
  waterTubeMesh.renderOrder = 6;
  root.add(waterTubeMesh);

  // Yellow bottom strainer/filter head
  const filterBodyGeo = track(new THREE.CylinderGeometry(0.088, 0.072, 0.16, 20));
  const filterMesh = new THREE.Mesh(filterBodyGeo, yellowHandleMat);
  filterMesh.position.set(0.56, 0.21, 0);
  filterMesh.renderOrder = 5;
  root.add(filterMesh);

  const filterRingGeo = track(new THREE.TorusGeometry(0.082, 0.014, 10, 20));
  filterRingGeo.rotateX(Math.PI / 2);
  const filterRingMesh = new THREE.Mesh(filterRingGeo, pistonDiscMat);
  filterRingMesh.position.set(0.56, 0.21, 0);
  filterRingMesh.renderOrder = 5;
  root.add(filterRingMesh);

  // =========================================================================
  // 7. VISUALIZATIONS: AIR MOLECULES, PRESSURE ARROWS, TUBE FLOW, SPRAY JET
  // =========================================================================
  // 7A. Air particles inside air chamber
  const airDotGeo = track(new THREE.SphereGeometry(0.025, 10, 10));
  const airDotMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
    })
  );
  const airInstanced = new THREE.InstancedMesh(airDotGeo, airDotMat, AIR_PARTICLE_COUNT);
  airInstanced.frustumCulled = false;
  airInstanced.renderOrder = 9;
  root.add(airInstanced);

  const airParticles: AirParticle[] = Array.from({ length: AIR_PARTICLE_COUNT }, () => ({
    angle: Math.random() * Math.PI * 2,
    radius: 0.24 + Math.random() * 0.60,
    yNorm: Math.random(),
    vAngle: (Math.random() - 0.5) * 2.2,
    vY: (Math.random() - 0.5) * 1.4,
    vRad: (Math.random() - 0.5) * 0.45,
  }));

  // 7B. Pressure arrows above water surface & flow arrows along water tube
  const arrowsGroup = new THREE.Group();
  root.add(arrowsGroup);

  const arrowShaftGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 10));
  const arrowHeadGeo = track(new THREE.ConeGeometry(0.05, 0.11, 12));
  const pressureArrowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    })
  );
  const flowArrowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    })
  );

  const downwardArrows: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const aGroup = new THREE.Group();
    const shaft = new THREE.Mesh(arrowShaftGeo, pressureArrowMat);
    shaft.position.y = 0.12;
    const head = new THREE.Mesh(arrowHeadGeo, pressureArrowMat);
    head.rotation.x = Math.PI; // point downward (-Y)
    head.position.y = -0.04;
    aGroup.add(shaft, head);
    const theta = (i / 6) * Math.PI * 2 + 0.3;
    aGroup.position.set(Math.cos(theta) * 0.54, 1.7, Math.sin(theta) * 0.54);
    aGroup.renderOrder = 9;
    arrowsGroup.add(aGroup);
    downwardArrows.push(aGroup);
  }

  // 3 upward flow arrows along the right water tube
  const tubeUpArrows: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const uGroup = new THREE.Group();
    const shaft = new THREE.Mesh(arrowShaftGeo, flowArrowMat);
    shaft.position.y = -0.10;
    const head = new THREE.Mesh(arrowHeadGeo, flowArrowMat);
    head.position.y = 0.06;
    uGroup.add(shaft, head);
    uGroup.position.set(0.71, 0.72 + i * 0.58, 0.08);
    uGroup.renderOrder = 9;
    arrowsGroup.add(uGroup);
    tubeUpArrows.push(uGroup);
  }

  // 7C. Animated water beads rising inside the water tube
  const tubeBeadGeo = track(new THREE.SphereGeometry(0.035, 10, 10));
  const tubeBeadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9,
    })
  );
  const tubeBeadInstanced = new THREE.InstancedMesh(tubeBeadGeo, tubeBeadMat, TUBE_FLOW_COUNT);
  tubeBeadInstanced.frustumCulled = false;
  tubeBeadInstanced.renderOrder = 7;
  root.add(tubeBeadInstanced);
  let tubeFlowPhase = 0;

  // 7D. Water Spray Jet & Mist Particles emerging from Copper Nozzle
  const sprayGeo = track(new THREE.SphereGeometry(0.032, 8, 8));
  const sprayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
    })
  );
  const sprayInstanced = new THREE.InstancedMesh(sprayGeo, sprayMat, SPRAY_PARTICLE_COUNT);
  sprayInstanced.frustumCulled = false;
  sprayInstanced.renderOrder = 16;
  root.add(sprayInstanced);

  const sprayDrops: SprayDrop[] = Array.from({ length: SPRAY_PARTICLE_COUNT }, () => ({
    active: false,
    x: NOZZLE_TIP_POS.x,
    y: NOZZLE_TIP_POS.y,
    z: NOZZLE_TIP_POS.z,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    scale: 1,
  }));
  let sprayCursor = 0;
  let sprayEmitAccum = 0;

  // =========================================================================
  // 8. 3D LABEL ANCHORS (Attached to parts so Pit-tông moves dynamically!)
  // =========================================================================
  const anchorTayBom = new THREE.Object3D();
  anchorTayBom.position.set(0.45, tBarY + 0.08, 0);
  pumpHandleGroup.add(anchorTayBom);

  const anchorPitTong = new THREE.Object3D();
  anchorPitTong.position.set(-0.15, 0.0, 0);
  pumpHandleGroup.add(anchorPitTong);

  const anchorXiLanh = new THREE.Object3D();
  anchorXiLanh.position.set(-0.18, 2.04, 0);
  root.add(anchorXiLanh);

  const anchorOngNuoc = new THREE.Object3D();
  anchorOngNuoc.position.set(0.58, 0.88, 0);
  root.add(anchorOngNuoc);

  const anchorVan = new THREE.Object3D();
  anchorVan.position.set(-0.68, 3.12, 0);
  root.add(anchorVan);

  const anchorVoiPhun = new THREE.Object3D();
  anchorVoiPhun.position.set(1.06, 2.96, 0);
  root.add(anchorVoiPhun);

  const labelAnchors: LabelAnchor[] = [
    {
      id: 'tay_bom',
      label: 'Tay bơm',
      description: 'Kéo lên / ấn xuống để hút và nén không khí',
      anchor: anchorTayBom,
    },
    {
      id: 'pit_tong',
      label: 'Pit-tông',
      description: 'Trượt kín trong ống xi lanh để nén khí',
      anchor: anchorPitTong,
    },
    {
      id: 'ong_xi_lanh',
      label: 'Ống xi lanh',
      description: 'Khoang bơm đưa không khí qua van 1 chiều vào bình',
      anchor: anchorXiLanh,
    },
    {
      id: 'ong_nuoc',
      label: 'Ống nước',
      description: 'Dẫn nước từ sát đáy bình lên vòi phun',
      anchor: anchorOngNuoc,
    },
    {
      id: 'van',
      label: 'Van',
      description: 'Mở thông ống nước với vòi phun khi bóp cò',
      anchor: anchorVan,
    },
    {
      id: 'voi_phun',
      label: 'Vòi phun',
      description: 'Tạo tia/sương nước mịn thoát ra ngoài',
      anchor: anchorVoiPhun,
    },
  ];

  // =========================================================================
  // 9. PER-FRAME UPDATE FUNCTION (Zero allocations)
  // =========================================================================
  function update(
    state: SimulationState,
    dt: number,
    elapsed: number,
    showArrows: boolean
  ): void {
    // A. Piston & T-handle Y position
    const pistonY = THREE.MathUtils.lerp(PISTON_MIN_Y, PISTON_MAX_Y, state.pistonNorm);
    pumpHandleGroup.position.y = pistonY;

    // Check-valve ball lifts slightly when injecting compressed air
    checkBallMesh.position.y = 1.44 - state.pumpPulse * 0.045;

    // B. Trigger rotation & valve stem lift
    const valveOpen = state.isTriggerHeld3D || state.isValveButtonHeld || state.isValveLockedOpen;
    const targetTriggerRot = valveOpen ? 0.28 : 0.0;
    triggerGroup.rotation.z = THREE.MathUtils.damp(
      triggerGroup.rotation.z,
      targetTriggerRot,
      18,
      dt
    );
    valveStemMesh.position.y = 3.06 + (valveOpen ? 0.05 : 0);

    // C. Water level & meniscus ripple
    const waterH = Math.max(0.005, state.waterRatio * BOTTLE_MAX_WATER_H);
    waterMesh.visible = state.waterRatio > 0.006;
    meniscusMesh.visible = state.waterRatio > 0.006;
    waterMesh.scale.y = waterH;
    const waterTopY = BOTTLE_BASE_WATER_Y + waterH;
    meniscusMesh.position.y = waterTopY;

    // Gentle slosh/ripple when pumping or spraying
    const rippleAmp = 0.008 + state.pumpPulse * 0.035 + state.sprayIntensity * 0.015;
    meniscusMesh.rotation.x = Math.PI * 0.0 + Math.sin(elapsed * 5.2) * rippleAmp;
    meniscusMesh.rotation.z = Math.cos(elapsed * 4.4) * rippleAmp;

    // D. Air chamber particles
    const pressureRatio = THREE.MathUtils.clamp(
      (state.pressureKpa - P_ATM_KPA) / (MAX_PRESSURE_KPA - P_ATM_KPA),
      0,
      1
    );
    const activeAirCount = Math.floor(28 + pressureRatio * (AIR_PARTICLE_COUNT - 28));
    const airBottomY = Math.min(2.34, waterTopY + 0.06);
    const airTopY = 2.42;
    const airSpeedMult = 0.7 + pressureRatio * 2.4 + state.pumpPulse * 1.8;

    _tempColor.copy(_colorLowP).lerp(_colorHighP, pressureRatio);

    for (let i = 0; i < AIR_PARTICLE_COUNT; i++) {
      const p = airParticles[i];
      if (i >= activeAirCount || airTopY <= airBottomY) {
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        airInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.angle += p.vAngle * airSpeedMult * dt;
      p.yNorm += p.vY * airSpeedMult * dt;
      p.radius += p.vRad * airSpeedMult * dt;

      if (p.yNorm < 0) {
        p.yNorm = 0;
        p.vY = Math.abs(p.vY);
      } else if (p.yNorm > 1) {
        p.yNorm = 1;
        p.vY = -Math.abs(p.vY);
      }
      if (p.radius < 0.23) {
        p.radius = 0.23;
        p.vRad = Math.abs(p.vRad);
      } else if (p.radius > 0.82) {
        p.radius = 0.82;
        p.vRad = -Math.abs(p.vRad);
      }

      const py = THREE.MathUtils.lerp(airBottomY, airTopY, p.yNorm);
      // Taper radius smoothly near shoulder (y > 2.05)
      const shoulderFactor = py > 2.05 ? Math.max(0.38, 1 - (py - 2.05) * 1.15) : 1;
      const pr = Math.min(p.radius, 0.82 * shoulderFactor);

      _dummy.position.set(Math.cos(p.angle) * pr, py, Math.sin(p.angle) * pr);
      _dummy.scale.setScalar(0.85 + pressureRatio * 0.45);
      _dummy.updateMatrix();
      airInstanced.setMatrixAt(i, _dummy.matrix);
      airInstanced.setColorAt(i, _tempColor);
    }
    airInstanced.instanceMatrix.needsUpdate = true;
    if (airInstanced.instanceColor) airInstanced.instanceColor.needsUpdate = true;

    // E. Pressure & Flow Arrows
    const showDownArrows = showArrows && pressureRatio > 0.025 && state.waterRatio > 0.01;
    arrowsGroup.visible = showArrows;
    const arrowScale = 0.45 + pressureRatio * 0.75;
    const bob = Math.sin(elapsed * 5.0) * 0.03;

    for (let i = 0; i < downwardArrows.length; i++) {
      const a = downwardArrows[i];
      a.visible = showDownArrows;
      if (showDownArrows) {
        a.position.y = Math.min(2.26, waterTopY + 0.26) + bob;
        a.scale.set(0.85 + pressureRatio * 0.3, arrowScale, 0.85 + pressureRatio * 0.3);
      }
    }

    const showTubeArrows = showArrows && state.sprayIntensity > 0.05 && state.waterRatio > 0.01;
    for (let i = 0; i < tubeUpArrows.length; i++) {
      const u = tubeUpArrows[i];
      u.visible = showTubeArrows;
      if (showTubeArrows) {
        const flowOffset = ((elapsed * (1.2 + state.sprayIntensity * 1.8) + i * 0.33) % 1) * 0.35;
        u.position.y = 0.55 + i * 0.62 + flowOffset;
        u.scale.setScalar(0.7 + state.sprayIntensity * 0.35);
      }
    }

    // F. Water beads moving UP inside the right dip tube
    if (state.sprayIntensity > 0.04 && state.waterRatio > 0.01) {
      tubeBeadInstanced.visible = true;
      tubeFlowPhase = (tubeFlowPhase + dt * (0.65 + state.sprayIntensity * 1.45)) % 1;
      for (let i = 0; i < TUBE_FLOW_COUNT; i++) {
        const t = (tubeFlowPhase + i / TUBE_FLOW_COUNT) % 1;
        waterTubeCurve.getPointAt(t, _tempVec);
        _dummy.position.copy(_tempVec);
        _dummy.scale.setScalar(0.75 + state.sprayIntensity * 0.35);
        _dummy.updateMatrix();
        tubeBeadInstanced.setMatrixAt(i, _dummy.matrix);
      }
      tubeBeadInstanced.instanceMatrix.needsUpdate = true;
    } else {
      tubeBeadInstanced.visible = false;
    }

    // G. Water Spray Stream & Mist from Nozzle
    const isHissing = state.nozzleStatus === 'empty_air_hiss';
    if (state.sprayIntensity > 0.02) {
      const emitRate = isHissing ? 60 : 120 + state.sprayIntensity * 150;
      sprayEmitAccum += emitRate * dt;
      const toEmit = Math.min(18, Math.floor(sprayEmitAccum));
      sprayEmitAccum -= toEmit;

      const jetSpeed = isHissing
        ? 3.0 + state.sprayIntensity * 3.0
        : 2.2 + state.sprayIntensity * 5.8;
      const spread = isHissing ? 0.42 : 0.09 + (1 - state.sprayIntensity) * 0.05;

      for (let k = 0; k < toEmit; k++) {
        const drop = sprayDrops[sprayCursor];
        sprayCursor = (sprayCursor + 1) % SPRAY_PARTICLE_COUNT;
        drop.active = true;
        drop.x = NOZZLE_TIP_POS.x;
        drop.y = NOZZLE_TIP_POS.y;
        drop.z = NOZZLE_TIP_POS.z;
        drop.vx = jetSpeed * (0.88 + Math.random() * 0.24);
        drop.vy = (Math.random() - 0.35) * jetSpeed * spread + 0.28 * state.sprayIntensity;
        drop.vz = (Math.random() - 0.5) * jetSpeed * spread;
        drop.life = 0;
        drop.maxLife = isHissing ? 0.45 : 1.35;
        drop.scale = isHissing ? 1.2 + Math.random() * 0.9 : 0.65 + Math.random() * 0.65;
      }
    }

    const sprayColor = isHissing ? _colorMist : _colorSpray;
    const gravity = isHissing ? 0.8 : 9.4;

    for (let i = 0; i < SPRAY_PARTICLE_COUNT; i++) {
      const drop = sprayDrops[i];
      if (!drop.active) {
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        sprayInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      drop.life += dt;
      if (drop.life >= drop.maxLife) {
        drop.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        sprayInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      drop.vy -= gravity * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.z += drop.vz * dt;

      // Bounce/splash slightly on the laboratory tabletop (y = 0.02)
      if (drop.y <= 0.02) {
        drop.y = 0.02;
        drop.vy = Math.abs(drop.vy) * 0.22;
        drop.vx *= 0.45;
        drop.vz += (Math.random() - 0.5) * 0.4;
        drop.life += dt * 3.5;
      }

      const fade = 1 - drop.life / drop.maxLife;
      const baseScale = drop.scale * (0.45 + 0.55 * fade);
      _dummy.position.set(drop.x, drop.y, drop.z);
      if (!isHissing && drop.y > 0.04) {
        _tempVec.set(drop.x + drop.vx, drop.y + drop.vy, drop.z + drop.vz);
        _dummy.lookAt(_tempVec);
        _dummy.scale.set(baseScale * 0.65, baseScale * 0.65, baseScale * 1.95);
      } else {
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(baseScale);
      }
      _dummy.updateMatrix();
      sprayInstanced.setMatrixAt(i, _dummy.matrix);
      sprayInstanced.setColorAt(i, sprayColor);
    }
    sprayInstanced.instanceMatrix.needsUpdate = true;
    if (sprayInstanced.instanceColor) sprayInstanced.instanceColor.needsUpdate = true;
  }

  function setHighlight(target: 'pump' | 'trigger' | null): void {
    yellowHandleMat.emissive.setHex(target === 'pump' ? 0x854d0e : 0x000000);
    yellowHandleMat.emissiveIntensity = target === 'pump' ? 0.55 : 0;
    triggerMat.emissive.setHex(target === 'trigger' ? 0x166534 : 0x000000);
    triggerMat.emissiveIntensity = target === 'trigger' ? 0.65 : 0;
    valveStemMat.emissive.setHex(target === 'trigger' ? 0x92400e : 0x000000);
    valveStemMat.emissiveIntensity = target === 'trigger' ? 0.55 : 0;
  }

  function dispose(): void {
    for (const item of disposables) {
      item.dispose();
    }
  }

  const pumpHitTargets: THREE.Object3D[] = [
    pumpHandleHitbox,
    tCrossMesh,
    tStemMesh,
    tCapL,
    tCapR,
    rodMesh,
  ];
  const valveHitTargets: THREE.Object3D[] = [
    triggerHitbox,
    valveStemHitbox,
    leverMesh,
    pinMesh,
    valveStemMesh,
  ];

  return {
    root,
    pumpHitTargets,
    valveHitTargets,
    pumpHandleGroup,
    triggerGroup,
    labelAnchors,
    update,
    setHighlight,
    dispose,
  };
}
