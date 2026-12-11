import * as THREE from 'three';
import { createLabelSprite, MaterialBundle } from './vat-lieu';
import { PhysicsState, SPIGOT_FILL_LEVEL } from './vat-ly';

// World-space layout constants
export const STAND_HEIGHT = 0.68;
export const JUG_BASE_Y = STAND_HEIGHT;
export const JUG_BODY_HEIGHT = 3.35; // Cylinder height where water fills
export const JUG_NECK_Y = JUG_BASE_Y + 4.35; // World Y of top cap face (~5.03)
export const CAP_TOP_Y = JUG_BASE_Y + 4.58; // World Y of small hole center (~5.26)
export const SPIGOT_WORLD_Y = JUG_BASE_Y + 0.56; // World Y of spigot bore (~1.24)
export const SPOUT_TIP_Y = SPIGOT_WORLD_Y - 0.18; // ~1.06
export const SPOUT_TIP_Z = 1.82;

const AIR_PARTICLE_COUNT = 26;
const BUBBLE_COUNT = 14;
const STREAM_RINGS = 16;
const STREAM_RADIAL = 10;

// Reusable scratch math objects (zero per-frame GC)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _binormal = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function createArrowMesh(
  shaftLen: number,
  shaftRadius: number,
  headLen: number,
  headRadius: number,
  colorHex: number
): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.1,
    emissive: colorHex,
    emissiveIntensity: 0.18,
  });

  // Built pointing along +Y from origin (0,0,0) to (0, shaftLen + headLen, 0)
  const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 14);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.y = shaftLen / 2;
  group.add(shaft);

  const headGeo = new THREE.ConeGeometry(headRadius, headLen, 16);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.y = shaftLen + headLen / 2;
  group.add(head);

  return { group, mat };
}

export interface LabRig {
  root: THREE.Group;
  capGroup: THREE.Group;
  plugGroup: THREE.Group;
  leverPivot: THREE.Group;
  hitHoleMesh: THREE.Mesh;
  hitTapMesh: THREE.Mesh;
  capFocusAnchor: THREE.Vector3;
  spigotFocusAnchor: THREE.Vector3;
  update: (
    state: PhysicsState,
    dt: number,
    elapsed: number,
    hoveredTarget: 'hole' | 'tap' | null
  ) => void;
  dispose: () => void;
}

export function buildLabSceneRig(
  materials: MaterialBundle,
  maxAnisotropy: number
): LabRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // =========================================================================
  // 1. LAB BENCH TABLE & CONTACT SHADOWS
  // =========================================================================
  const tableTopGeo = trackGeo(new THREE.BoxGeometry(16, 0.35, 11));
  const tableTop = new THREE.Mesh(tableTopGeo, materials.labTableMat);
  tableTop.position.set(0, -0.175, 0.4);
  tableTop.receiveShadow = true;
  root.add(tableTop);

  // Clean front edge trim on lab table
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.25,
  });
  extraMaterials.push(edgeMat);
  const tableEdgeGeo = trackGeo(new THREE.BoxGeometry(16, 0.36, 0.08));
  const tableEdge = new THREE.Mesh(tableEdgeGeo, edgeMat);
  tableEdge.position.set(0, -0.18, 5.91);
  root.add(tableEdge);

  // Contact shadows under stand & cup (offset slightly in Y to prevent Z-fighting)
  const standShadowGeo = trackGeo(new THREE.PlaneGeometry(3.8, 3.8));
  const standShadow = new THREE.Mesh(standShadowGeo, materials.contactShadowMat);
  standShadow.rotation.x = -Math.PI / 2;
  standShadow.position.set(0, 0.004, 0);
  root.add(standShadow);

  const cupShadowGeo = trackGeo(new THREE.PlaneGeometry(1.5, 1.5));
  const cupShadow = new THREE.Mesh(cupShadowGeo, materials.contactShadowMat);
  cupShadow.rotation.x = -Math.PI / 2;
  cupShadow.position.set(0, 0.005, SPOUT_TIP_Z);
  root.add(cupShadow);

  // =========================================================================
  // 2. LAB RISER PEDESTAL (Multi-part stand supporting 20L bottle)
  // =========================================================================
  const standGroup = new THREE.Group();
  const standPoints = [
    new THREE.Vector2(0, 0.03),
    new THREE.Vector2(1.38, 0.03),
    new THREE.Vector2(1.42, 0.08),
    new THREE.Vector2(1.32, 0.62),
    new THREE.Vector2(1.36, 0.65),
    new THREE.Vector2(1.32, STAND_HEIGHT),
    new THREE.Vector2(0, STAND_HEIGHT),
  ];
  const standGeo = trackGeo(new THREE.LatheGeometry(standPoints, 72));
  const standMesh = new THREE.Mesh(standGeo, materials.standBaseMat);
  standMesh.castShadow = true;
  standMesh.receiveShadow = true;
  standGroup.add(standMesh);

  // Dark rubber top cushion ring
  const padRingGeo = trackGeo(new THREE.TorusGeometry(1.22, 0.032, 14, 72));
  const padRing = new THREE.Mesh(padRingGeo, materials.standPadMat);
  padRing.rotation.x = Math.PI / 2;
  padRing.position.y = STAND_HEIGHT;
  standGroup.add(padRing);

  // 4 rubber feet under stand
  const footGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 16));
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const foot = new THREE.Mesh(footGeo, materials.standPadMat);
    foot.position.set(Math.cos(angle) * 1.15, 0.02, Math.sin(angle) * 1.15);
    standGroup.add(foot);
  }
  root.add(standGroup);

  // =========================================================================
  // 3. 20L RIBBED BLUE PET WATER BOTTLE (LatheGeometry with horizontal ribs)
  // =========================================================================
  const bottleGroup = new THREE.Group();
  bottleGroup.position.y = JUG_BASE_Y;

  const profile: THREE.Vector2[] = [];
  // Bottom rounded base
  profile.push(new THREE.Vector2(0.0, 0.0));
  profile.push(new THREE.Vector2(1.08, 0.0));
  profile.push(new THREE.Vector2(1.2, 0.06));
  profile.push(new THREE.Vector2(1.25, 0.16));

  // Cylindrical wall with 5 characteristic horizontal ribs
  const wallBottom = 0.22;
  const wallTop = 3.35;
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = THREE.MathUtils.lerp(wallBottom, wallTop, t);
    // 5 smooth horizontal grooves across the barrel
    let r = 1.25;
    const ribCenters = [0.22, 0.39, 0.56, 0.73, 0.9];
    for (const c of ribCenters) {
      const dist = Math.abs(t - c);
      if (dist < 0.035) {
        const groove = Math.cos((dist / 0.035) * (Math.PI / 2));
        r -= 0.052 * groove * groove;
      }
    }
    profile.push(new THREE.Vector2(r, y));
  }

  // Tapered bottle shoulder
  profile.push(new THREE.Vector2(1.23, 3.45));
  profile.push(new THREE.Vector2(1.08, 3.66));
  profile.push(new THREE.Vector2(0.74, 3.9));
  profile.push(new THREE.Vector2(0.46, 4.1));
  profile.push(new THREE.Vector2(0.37, 4.2));
  // Neck & flange
  profile.push(new THREE.Vector2(0.37, 4.28));
  profile.push(new THREE.Vector2(0.43, 4.3));
  profile.push(new THREE.Vector2(0.43, 4.34));
  profile.push(new THREE.Vector2(0.36, 4.35));
  profile.push(new THREE.Vector2(0.36, 4.52));

  const bottleGeo = trackGeo(new THREE.LatheGeometry(profile, 96));
  const bottleMesh = new THREE.Mesh(bottleGeo, materials.jugPlasticMat);
  bottleMesh.renderOrder = 5;
  bottleGroup.add(bottleMesh);

  // Volume measurement label strip wrapped on front-right arc of bottle
  const scaleArcGeo = trackGeo(
    new THREE.CylinderGeometry(1.255, 1.255, 2.9, 48, 1, true, -0.35, 1.05)
  );
  const scaleArc = new THREE.Mesh(scaleArcGeo, materials.jugLabelMat);
  scaleArc.position.y = 1.78;
  scaleArc.renderOrder = 6;
  bottleGroup.add(scaleArc);

  root.add(bottleGroup);

  // =========================================================================
  // 4. DYNAMIC WATER VOLUME INSIDE BOTTLE
  // =========================================================================
  const waterBottomLocalY = 0.07;
  const waterCylGeo = trackGeo(new THREE.CylinderGeometry(1.185, 1.185, 1, 72));
  // Shift pivot to bottom so scale.y grows directly upward from y=0
  waterCylGeo.translate(0, 0.5, 0);
  const waterColumnMesh = new THREE.Mesh(waterCylGeo, materials.waterBodyMat);
  waterColumnMesh.position.y = JUG_BASE_Y + waterBottomLocalY;
  waterColumnMesh.renderOrder = 2;
  root.add(waterColumnMesh);

  const waterTopGeo = trackGeo(new THREE.CircleGeometry(1.185, 72));
  const waterTopMesh = new THREE.Mesh(waterTopGeo, materials.waterTopMat);
  waterTopMesh.rotation.x = -Math.PI / 2;
  waterTopMesh.renderOrder = 3;
  root.add(waterTopMesh);

  // Crisp meniscus highlight rim around water surface edge
  const meniscusGeo = trackGeo(new THREE.TorusGeometry(1.18, 0.011, 10, 72));
  const meniscusMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
  });
  extraMaterials.push(meniscusMat);
  const waterMeniscusRing = new THREE.Mesh(meniscusGeo, meniscusMat);
  waterMeniscusRing.rotation.x = Math.PI / 2;
  waterMeniscusRing.renderOrder = 4;
  root.add(waterMeniscusRing);

  // Subtle floating micro-bubbles inside bottle water
  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 10));
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.55,
    roughness: 0.1,
    clearcoat: 1.0,
  });
  extraMaterials.push(bubbleMat);
  const bubbleInstanced = new THREE.InstancedMesh(bubbleGeo, bubbleMat, BUBBLE_COUNT);
  bubbleInstanced.frustumCulled = false;
  bubbleInstanced.renderOrder = 4;
  const bubbleSeeds = Array.from({ length: BUBBLE_COUNT }, () => ({
    angle: Math.random() * Math.PI * 2,
    radius: 0.15 + Math.random() * 0.88,
    phase: Math.random(),
    speed: 0.18 + Math.random() * 0.25,
    scale: 0.6 + Math.random() * 0.8,
  }));
  root.add(bubbleInstanced);

  // =========================================================================
  // 5. TOP CAP + SMALL CENTRAL VENT HOLE + INTERACTIVE RED-ORANGE PLUG
  // =========================================================================
  const capGroup = new THREE.Group();
  capGroup.position.y = JUG_BASE_Y + 4.3; // 4.98

  // Cap profile WITH open central bore of radius 0.075!
  const capProfile = [
    new THREE.Vector2(0.41, 0.0),
    new THREE.Vector2(0.435, 0.02),
    new THREE.Vector2(0.435, 0.24),
    new THREE.Vector2(0.4, 0.28),
    new THREE.Vector2(0.085, 0.28), // Top face stops at small hole rim!
    new THREE.Vector2(0.072, 0.26), // Inner bore lip
    new THREE.Vector2(0.072, 0.14), // Bore wall going down into bottle
  ];
  const capGeo = trackGeo(new THREE.LatheGeometry(capProfile, 72));
  const capMesh = new THREE.Mesh(capGeo, materials.capPlasticMat);
  capMesh.castShadow = true;
  capGroup.add(capMesh);

  // Grip ridges around cap circumference
  const gripGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.21, 0.024));
  const gripCount = 24;
  const gripInstanced = new THREE.InstancedMesh(gripGeo, materials.capPlasticMat, gripCount);
  for (let i = 0; i < gripCount; i++) {
    const a = (i / gripCount) * Math.PI * 2;
    _dummy.position.set(Math.cos(a) * 0.432, 0.13, Math.sin(a) * 0.432);
    _dummy.rotation.set(0, -a, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    gripInstanced.setMatrixAt(i, _dummy.matrix);
  }
  gripInstanced.instanceMatrix.needsUpdate = true;
  capGroup.add(gripInstanced);

  // Highlighted rim ring around the small hole so it stands out cleanly
  const holeRimGeo = trackGeo(new THREE.TorusGeometry(0.084, 0.013, 12, 32));
  const holeRim = new THREE.Mesh(holeRimGeo, materials.capHoleRimMat);
  holeRim.rotation.x = Math.PI / 2;
  holeRim.position.y = 0.281;
  capGroup.add(holeRim);

  // Dark recessed hole interior disk (gives unmistakable dark cavity look)
  const holeBoreGeo = trackGeo(new THREE.CircleGeometry(0.072, 24));
  const holeBore = new THREE.Mesh(holeBoreGeo, materials.capHoleBoreMat);
  holeBore.rotation.x = -Math.PI / 2;
  holeBore.position.y = 0.255;
  capGroup.add(holeBore);

  // Interactive Red/Orange Rubber Plug (Nút bịt)
  const plugGroup = new THREE.Group();
  const plugProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.062, 0.0),
    new THREE.Vector2(0.078, 0.08),
    new THREE.Vector2(0.115, 0.095), // Flange shoulder resting on cap
    new THREE.Vector2(0.115, 0.13),
    new THREE.Vector2(0.06, 0.14),
    new THREE.Vector2(0.055, 0.23), // Top pull knob neck
    new THREE.Vector2(0.082, 0.25),
    new THREE.Vector2(0.076, 0.28),
    new THREE.Vector2(0.0, 0.285),
  ];
  const plugGeo = trackGeo(new THREE.LatheGeometry(plugProfile, 32));
  const plugMesh = new THREE.Mesh(plugGeo, materials.plugMat);
  plugMesh.castShadow = true;
  plugGroup.add(plugMesh);
  // Initial position (open = lifted aside)
  plugGroup.position.set(0.32, 0.44, 0.12);
  plugGroup.rotation.z = -0.35;
  capGroup.add(plugGroup);

  // Raycast proxy hitbox for toggling the small hole
  const hitHoleGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.72, 16));
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  extraMaterials.push(hitProxyMat);
  const hitHoleMesh = new THREE.Mesh(hitHoleGeo, hitProxyMat);
  hitHoleMesh.position.y = 0.3;
  hitHoleMesh.userData.interactive = 'hole';
  hitHoleMesh.layers.set(1);
  capGroup.add(hitHoleMesh);

  root.add(capGroup);

  // =========================================================================
  // 6. FRONT SPIGOT ASSEMBLY (Vòi gạt nước)
  // =========================================================================
  const spigotGroup = new THREE.Group();
  spigotGroup.position.set(0, SPIGOT_WORLD_Y, 1.21);

  // Rubber mounting flange/gasket seated flush against jug wall
  const gasketGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.18, 0.09, 24));
  const gasket = new THREE.Mesh(gasketGeo, materials.spigotGasketMat);
  gasket.rotation.x = Math.PI / 2;
  gasket.position.z = 0.02;
  spigotGroup.add(gasket);

  // Horizontal valve barrel
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.56, 24));
  const barrel = new THREE.Mesh(barrelGeo, materials.spigotBodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 0.31;
  barrel.castShadow = true;
  spigotGroup.add(barrel);

  // Vertical valve turret
  const turretGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 24));
  const turret = new THREE.Mesh(turretGeo, materials.spigotBodyMat);
  turret.position.set(0, 0.08, 0.38);
  turret.castShadow = true;
  spigotGroup.add(turret);

  // Downward spout nozzle
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.54),
    new THREE.Vector3(0, -0.04, 0.6),
    new THREE.Vector3(0, -0.18, 0.61),
  ]);
  const spoutGeo = trackGeo(new THREE.TubeGeometry(spoutCurve, 14, 0.068, 16, false));
  const spout = new THREE.Mesh(spoutGeo, materials.spigotBodyMat);
  spout.castShadow = true;
  spigotGroup.add(spout);

  // Dark inner bore of spout tip
  const spoutTipBoreGeo = trackGeo(new THREE.CircleGeometry(0.052, 16));
  const spoutTipBore = new THREE.Mesh(spoutTipBoreGeo, materials.capHoleBoreMat);
  spoutTipBore.rotation.x = Math.PI / 2;
  spoutTipBore.position.set(0, -0.181, 0.61);
  spigotGroup.add(spoutTipBore);

  // Interactive rotating Lever Handle
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, 0.2, 0.38);

  const leverCapGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.11, 0.07, 20));
  const leverCap = new THREE.Mesh(leverCapGeo, materials.spigotLeverMat);
  leverPivot.add(leverCap);

  const leverArmGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.042, 0.34));
  const leverArm = new THREE.Mesh(leverArmGeo, materials.spigotLeverMat);
  leverArm.position.set(0, 0.02, 0.16);
  leverArm.castShadow = true;
  leverPivot.add(leverArm);

  const leverTipGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.055, 0.09));
  const leverTip = new THREE.Mesh(leverTipGeo, materials.spigotLeverMat);
  leverTip.position.set(0, 0.03, 0.32);
  leverPivot.add(leverTip);

  spigotGroup.add(leverPivot);

  // Raycast hitbox for toggling tap
  const hitTapGeo = trackGeo(new THREE.BoxGeometry(0.64, 0.72, 0.92));
  const hitTapMesh = new THREE.Mesh(hitTapGeo, hitProxyMat);
  hitTapMesh.position.set(0, 0.05, 0.36);
  hitTapMesh.userData.interactive = 'tap';
  hitTapMesh.layers.set(1);
  spigotGroup.add(hitTapMesh);

  root.add(spigotGroup);

  // =========================================================================
  // 7. CLEAR GLASS CUP + RISING CUP WATER (Placed directly under spout)
  // =========================================================================
  const cupGroup = new THREE.Group();
  cupGroup.position.set(0, 0, SPOUT_TIP_Z);

  const cupProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.38, 0.03),
    new THREE.Vector2(0.45, 0.92),
    new THREE.Vector2(0.435, 0.94),
    new THREE.Vector2(0.415, 0.92),
    new THREE.Vector2(0.34, 0.085),
    new THREE.Vector2(0.0, 0.085),
  ];
  const cupGeo = trackGeo(new THREE.LatheGeometry(cupProfile, 72));
  const cupMesh = new THREE.Mesh(cupGeo, materials.cupGlassMat);
  cupMesh.renderOrder = 6;
  cupGroup.add(cupMesh);

  // Cup inner water column (tapered cylinder matching cup interior wall)
  // From y=0.086 (r=0.335) up to y=0.88 (r=0.41)
  const cupWaterGeo = trackGeo(new THREE.CylinderGeometry(0.395, 0.335, 1, 56));
  cupWaterGeo.translate(0, 0.5, 0);
  const cupWaterMesh = new THREE.Mesh(cupWaterGeo, materials.cupWaterMat);
  cupWaterMesh.position.y = 0.086;
  cupWaterMesh.scale.y = 0.001;
  cupWaterMesh.visible = false;
  cupWaterMesh.renderOrder = 3;
  cupGroup.add(cupWaterMesh);

  // Splash ripple ring on cup water surface
  const splashRingGeo = trackGeo(new THREE.TorusGeometry(0.11, 0.012, 10, 28));
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
  });
  extraMaterials.push(splashMat);
  const splashRing = new THREE.Mesh(splashRingGeo, splashMat);
  splashRing.rotation.x = Math.PI / 2;
  splashRing.renderOrder = 4;
  cupGroup.add(splashRing);

  root.add(cupGroup);

  // =========================================================================
  // 8. ZERO-ALLOCATION DYNAMIC PARABOLIC WATER STREAM
  // =========================================================================
  const streamVertCount = (STREAM_RINGS + 1) * STREAM_RADIAL;
  const streamPositions = new Float32Array(streamVertCount * 3);
  const streamNormals = new Float32Array(streamVertCount * 3);
  const streamIndices: number[] = [];
  for (let i = 0; i < STREAM_RINGS; i++) {
    for (let j = 0; j < STREAM_RADIAL; j++) {
      const nextJ = (j + 1) % STREAM_RADIAL;
      const a = i * STREAM_RADIAL + j;
      const b = (i + 1) * STREAM_RADIAL + j;
      const c = (i + 1) * STREAM_RADIAL + nextJ;
      const d = i * STREAM_RADIAL + nextJ;
      streamIndices.push(a, b, d, b, c, d);
    }
  }
  const streamGeo = trackGeo(new THREE.BufferGeometry());
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPositions, 3));
  streamGeo.setAttribute('normal', new THREE.BufferAttribute(streamNormals, 3));
  streamGeo.setIndex(streamIndices);
  const streamMesh = new THREE.Mesh(streamGeo, materials.streamMat);
  streamMesh.visible = false;
  streamMesh.renderOrder = 5;
  streamMesh.frustumCulled = false;
  root.add(streamMesh);

  // =========================================================================
  // 9. ANIMATED AIR-INFLOW PARTICLES THROUGH TOP SMALL HOLE
  // =========================================================================
  const airParticleGeo = trackGeo(new THREE.CapsuleGeometry(0.022, 0.09, 6, 10));
  const airParticleMat = new THREE.MeshBasicMaterial({
    color: 0xe0f7ff,
    transparent: true,
    opacity: 0.9,
  });
  extraMaterials.push(airParticleMat);
  const airParticles = new THREE.InstancedMesh(
    airParticleGeo,
    airParticleMat,
    AIR_PARTICLE_COUNT
  );
  airParticles.frustumCulled = false;
  airParticles.renderOrder = 8;
  airParticles.visible = false;
  const airSeeds = Array.from({ length: AIR_PARTICLE_COUNT }, (_, i) => ({
    phase: i / AIR_PARTICLE_COUNT,
    radialAngle: (i * 2.39996) % (Math.PI * 2),
    spread: 0.35 + (i % 5) * 0.14,
  }));
  root.add(airParticles);

  // =========================================================================
  // 10. 3D PRESSURE ARROWS & HIGH-DPI SPRITE CALLOUTS
  // =========================================================================
  const arrowsGroup = new THREE.Group();

  // (A) Atmospheric p0 arrows above cap (pointing down into the hole)
  const p0TopArrowL = createArrowMesh(0.44, 0.026, 0.16, 0.068, 0x0284c7);
  p0TopArrowL.group.position.set(-0.22, CAP_TOP_Y + 0.85, 0);
  p0TopArrowL.group.rotation.z = Math.PI - 0.18; // Pointing down-inward
  arrowsGroup.add(p0TopArrowL.group);

  const p0TopArrowR = createArrowMesh(0.44, 0.026, 0.16, 0.068, 0x0284c7);
  p0TopArrowR.group.position.set(0.22, CAP_TOP_Y + 0.85, 0);
  p0TopArrowR.group.rotation.z = Math.PI + 0.18;
  arrowsGroup.add(p0TopArrowR.group);

  const p0TopLabel = createLabelSprite(
    'p₀ = 101.3 kPa',
    'Khí quyển ngoài',
    'rgba(15, 23, 42, 0.94)',
    '#38bdf8',
    '#e0f2fe',
    maxAnisotropy
  );
  p0TopLabel.position.set(0, CAP_TOP_Y + 1.15, 0);
  arrowsGroup.add(p0TopLabel);

  // (B) Internal air pressure p_khí arrow inside headspace
  const pAirArrow = createArrowMesh(0.48, 0.032, 0.18, 0.082, 0x38bdf8);
  pAirArrow.group.rotation.z = Math.PI; // Downward onto water surface
  arrowsGroup.add(pAirArrow.group);

  const pAirLabel = createLabelSprite(
    'p_khí',
    null,
    'rgba(15, 23, 42, 0.94)',
    '#38bdf8',
    '#7dd3fc',
    maxAnisotropy
  );
  arrowsGroup.add(pAirLabel);

  // (C) Hydrostatic water pressure p_nước arrow inside water column
  const pWaterArrow = createArrowMesh(0.75, 0.034, 0.19, 0.086, 0x3b82f6);
  pWaterArrow.group.rotation.z = Math.PI; // Downward toward spigot level
  arrowsGroup.add(pWaterArrow.group);

  const pWaterLabel = createLabelSprite(
    'p_nước',
    null,
    'rgba(15, 23, 42, 0.94)',
    '#60a5fa',
    '#bfdbfe',
    maxAnisotropy
  );
  arrowsGroup.add(pWaterLabel);

  // (D) Outward internal pressure p_trong pushing out through spigot
  const pInsideSpigotArrow = createArrowMesh(0.48, 0.03, 0.17, 0.078, 0x10b981);
  pInsideSpigotArrow.group.position.set(0, SPIGOT_WORLD_Y, 0.65);
  pInsideSpigotArrow.group.rotation.x = Math.PI / 2; // Pointing forward (+Z)
  arrowsGroup.add(pInsideSpigotArrow.group);

  const pInsideLabel = createLabelSprite(
    'p_trong',
    null,
    'rgba(15, 23, 42, 0.94)',
    '#34d399',
    '#a7f3d0',
    maxAnisotropy
  );
  pInsideLabel.position.set(-0.72, SPIGOT_WORLD_Y + 0.34, 1.12);
  arrowsGroup.add(pInsideLabel);

  // (E) Red/Orange reverse atmospheric push p0 pushing INTO the spout mouth!
  const p0SpoutArrow = createArrowMesh(0.54, 0.036, 0.2, 0.095, 0xef4444);
  // Pointing straight UP-INWARD into the spout nozzle tip (0, SPOUT_TIP_Y, SPOUT_TIP_Z)
  p0SpoutArrow.group.position.set(0, SPOUT_TIP_Y - 0.66, SPOUT_TIP_Z + 0.02);
  arrowsGroup.add(p0SpoutArrow.group);

  const p0SpoutLabel = createLabelSprite(
    'p₀ = 101.3 kPa',
    'Đẩy ngược giữ nước',
    'rgba(28, 12, 16, 0.95)',
    '#f87171',
    '#fecaca',
    maxAnisotropy
  );
  p0SpoutLabel.position.set(0.95, SPOUT_TIP_Y - 0.35, SPOUT_TIP_Z + 0.15);
  arrowsGroup.add(p0SpoutLabel);

  root.add(arrowsGroup);

  // Smoothly damped visual animation state
  let plugOpenMix = 1.0;
  let leverOpenMix = 0.0;
  let streamAlphaMix = 0.0;
  let reverseArrowMix = 0.0;

  const update = (
    state: PhysicsState,
    dt: number,
    elapsed: number,
    hoveredTarget: 'hole' | 'tap' | null
  ) => {
    const safeDt = Math.min(dt, 0.05);

    // 1. Hover feedback via subtle emissive highlight
    materials.plugMat.emissive.setHex(hoveredTarget === 'hole' ? 0x5c1d05 : 0x000000);
    materials.capHoleRimMat.emissive.setHex(hoveredTarget === 'hole' ? 0x1d4ed8 : 0x000000);
    materials.spigotLeverMat.emissive.setHex(hoveredTarget === 'tap' ? 0x0369a1 : 0x000000);

    // 2. Smoothly animate rubber plug (open vs sealed)
    const targetPlugMix = state.holeOpen ? 1.0 : 0.0;
    plugOpenMix = THREE.MathUtils.damp(plugOpenMix, targetPlugMix, 11, safeDt);
    plugGroup.position.set(
      THREE.MathUtils.lerp(0.0, 0.32, plugOpenMix),
      THREE.MathUtils.lerp(0.2, 0.44, plugOpenMix),
      THREE.MathUtils.lerp(0.0, 0.12, plugOpenMix)
    );
    plugGroup.rotation.z = THREE.MathUtils.lerp(0.0, -0.38, plugOpenMix);

    // 3. Smoothly animate spigot lever handle (open vs closed)
    const targetLeverMix = state.tapOpen ? 1.0 : 0.0;
    leverOpenMix = THREE.MathUtils.damp(leverOpenMix, targetLeverMix, 14, safeDt);
    leverPivot.rotation.x = THREE.MathUtils.lerp(0.0, -1.12, leverOpenMix);

    // 4. Update bottle water level
    const waterLocalTopY = waterBottomLocalY + state.waterFill * (JUG_BODY_HEIGHT - 0.1);
    const waterWorldTopY = JUG_BASE_Y + waterLocalTopY;
    const waterHeight = Math.max(0.02, waterLocalTopY - waterBottomLocalY);
    waterColumnMesh.scale.y = waterHeight;

    const rippleBob = state.flowRate > 0.02 ? Math.sin(elapsed * 7) * 0.004 : 0;
    waterTopMesh.position.y = waterWorldTopY + rippleBob;
    waterMeniscusRing.position.y = waterWorldTopY + rippleBob + 0.004;

    // 5. Update gentle water micro-bubbles when flowing
    if (state.flowRate > 0.02 || state.airInflowRate > 0.05) {
      bubbleInstanced.visible = true;
      for (let i = 0; i < BUBBLE_COUNT; i++) {
        const s = bubbleSeeds[i];
        const cycle = (s.phase + elapsed * s.speed) % 1;
        const by =
          JUG_BASE_Y + waterBottomLocalY + 0.1 + cycle * Math.max(0.1, waterHeight - 0.18);
        const wobble = Math.sin(elapsed * 3 + i) * 0.03;
        _dummy.position.set(
          Math.cos(s.angle) * s.radius + wobble,
          by,
          Math.sin(s.angle) * s.radius
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(s.scale * (0.4 + 0.6 * Math.max(state.flowRate, state.airInflowRate)));
        _dummy.updateMatrix();
        bubbleInstanced.setMatrixAt(i, _dummy.matrix);
      }
      bubbleInstanced.instanceMatrix.needsUpdate = true;
    } else {
      bubbleInstanced.visible = false;
    }

    // 6. Update glass cup water level
    const maxCupWaterH = 0.78;
    const cupWaterH = state.cupFill * maxCupWaterH;
    if (cupWaterH > 0.005) {
      cupWaterMesh.visible = true;
      cupWaterMesh.scale.y = cupWaterH;
    } else {
      cupWaterMesh.visible = false;
    }

    const cupWaterSurfaceWorldY = 0.086 + cupWaterH;

    // Splash ring animation when stream hits cup water
    if (state.flowRate > 0.04) {
      const pulse = (elapsed * 2.4) % 1;
      splashRing.position.y = cupWaterSurfaceWorldY + 0.008;
      splashRing.scale.setScalar(0.5 + pulse * 1.45);
      splashMat.opacity = (1 - pulse) * 0.55 * state.flowRate;
    } else {
      splashMat.opacity = 0;
    }

    // 7. Update zero-GC dynamic parabolic water stream
    const targetStreamAlpha = state.flowRate > 0.03 ? 1.0 : 0.0;
    streamAlphaMix = THREE.MathUtils.damp(streamAlphaMix, targetStreamAlpha, 16, safeDt);

    if (state.flowRate > 0.025 && streamAlphaMix > 0.02) {
      streamMesh.visible = true;
      materials.streamMat.opacity = 0.84 * streamAlphaMix;

      const startY = SPOUT_TIP_Y;
      const startZ = SPOUT_TIP_Z;
      const endY = Math.max(0.09, cupWaterSurfaceWorldY - 0.02);
      const dropDist = Math.max(0.1, startY - endY);

      // Slight forward momentum proportional to flowRate
      const forwardPush = 0.06 * state.flowRate;
      const baseRadius = 0.012 + 0.032 * state.flowRate;

      const posAttr = streamGeo.getAttribute('position') as THREE.BufferAttribute;
      const normAttr = streamGeo.getAttribute('normal') as THREE.BufferAttribute;

      for (let i = 0; i <= STREAM_RINGS; i++) {
        const t = i / STREAM_RINGS;
        // Parabolic curve: y drops quadratically with t
        const cy = startY - dropDist * (0.25 * t + 0.75 * t * t);
        const cz = startZ + forwardPush * t;
        const cx = Math.sin(t * 10 - elapsed * 18) * 0.002 * state.flowRate;

        // Next point for tangent
        const tNext = Math.min(1, t + 0.02);
        const ny = startY - dropDist * (0.25 * tNext + 0.75 * tNext * tNext);
        const nz = startZ + forwardPush * tNext;

        _vecA.set(cx, cy, cz);
        _vecB.set(cx, ny, nz);
        _tangent.subVectors(_vecB, _vecA).normalize();
        if (_tangent.lengthSq() < 0.001) _tangent.set(0, -1, 0);

        // Compute orthogonal frame
        _binormal.crossVectors(_tangent, _up);
        if (_binormal.lengthSq() < 0.0001) {
          _binormal.set(1, 0, 0);
        } else {
          _binormal.normalize();
        }
        _normal.crossVectors(_binormal, _tangent).normalize();

        // Stream narrows slightly as it accelerates downward, with subtle traveling wave
        const wave = 1 + 0.08 * Math.sin(t * 14 - elapsed * 24);
        const r = baseRadius * (1 - 0.25 * t) * wave;

        for (let j = 0; j < STREAM_RADIAL; j++) {
          const theta = (j / STREAM_RADIAL) * Math.PI * 2;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);

          const nx = _normal.x * cosT + _binormal.x * sinT;
          const nyv = _normal.y * cosT + _binormal.y * sinT;
          const nzv = _normal.z * cosT + _binormal.z * sinT;

          const idx = i * STREAM_RADIAL + j;
          posAttr.setXYZ(idx, cx + nx * r, cy + nyv * r, cz + nzv * r);
          normAttr.setXYZ(idx, nx, nyv, nzv);
        }
      }
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    } else {
      streamMesh.visible = false;
    }

    // 8. Animate white-cyan air particles entering through small hole
    if (state.holeOpen && state.airInflowRate > 0.04) {
      airParticles.visible = true;
      airParticleMat.opacity = 0.45 + 0.45 * state.airInflowRate;

      const headspaceBottomY = waterWorldTopY + 0.14;
      const holeWorldY = CAP_TOP_Y;

      for (let i = 0; i < AIR_PARTICLE_COUNT; i++) {
        const s = airSeeds[i];
        const t = (s.phase + elapsed * (0.45 + 0.45 * state.airInflowRate)) % 1;

        let px = 0;
        let py = holeWorldY;
        let pz = 0;
        let tiltX = 0;
        let tiltZ = 0;

        if (t < 0.28) {
          // Funneling from outside above cap into the small hole
          const k = t / 0.28;
          const rOut = 0.24 * (1 - k);
          px = Math.cos(s.radialAngle) * rOut;
          pz = Math.sin(s.radialAngle) * rOut;
          py = THREE.MathUtils.lerp(holeWorldY + 0.72, holeWorldY + 0.02, k);
          tiltZ = Math.cos(s.radialAngle) * 0.28 * (1 - k);
          tiltX = -Math.sin(s.radialAngle) * 0.28 * (1 - k);
        } else if (t < 0.48) {
          // Passing straight through the small hole & bottle neck
          const k = (t - 0.28) / 0.2;
          px = Math.cos(s.radialAngle) * 0.025;
          pz = Math.sin(s.radialAngle) * 0.025;
          py = THREE.MathUtils.lerp(holeWorldY + 0.02, JUG_BASE_Y + 4.0, k);
        } else {
          // Spreading inside air headspace down toward water surface
          const k = (t - 0.48) / 0.52;
          const easeOut = 1 - (1 - k) * (1 - k);
          const rIn = s.spread * easeOut;
          px = Math.cos(s.radialAngle) * rIn;
          pz = Math.sin(s.radialAngle) * rIn;
          py = THREE.MathUtils.lerp(JUG_BASE_Y + 4.0, headspaceBottomY, k);
          tiltZ = -Math.cos(s.radialAngle) * 0.35 * easeOut;
          tiltX = Math.sin(s.radialAngle) * 0.35 * easeOut;
        }

        _dummy.position.set(px, py, pz);
        _dummy.rotation.set(tiltX, 0, tiltZ);
        const fadeScale = Math.sin(t * Math.PI);
        _dummy.scale.setScalar(0.55 + 0.65 * fadeScale);
        _dummy.updateMatrix();
        airParticles.setMatrixAt(i, _dummy.matrix);
      }
      airParticles.instanceMatrix.needsUpdate = true;
    } else {
      airParticles.visible = false;
    }

    // 9. Update 3D pressure arrows & floating labels
    arrowsGroup.visible = state.showArrows;
    if (state.showArrows) {
      // Top p0 arrows subtle hover
      const bob = Math.sin(elapsed * 2.2) * 0.04;
      p0TopArrowL.group.position.y = CAP_TOP_Y + 0.85 + bob;
      p0TopArrowR.group.position.y = CAP_TOP_Y + 0.85 + bob;

      // Internal p_khí arrow inside air headspace
      const headspaceMidY = THREE.MathUtils.lerp(
        waterWorldTopY + 0.28,
        JUG_BASE_Y + 4.05,
        0.52
      );
      pAirArrow.group.position.set(-0.36, headspaceMidY + 0.28, 0.12);
      const airScale = state.holeOpen ? 1.0 : 0.78;
      pAirArrow.group.scale.setScalar(airScale);
      pAirArrow.mat.color.setHex(state.holeOpen ? 0x0ea5e9 : 0xf59e0b);
      pAirArrow.mat.emissive.setHex(state.holeOpen ? 0x0ea5e9 : 0xf59e0b);
      pAirLabel.position.set(-0.88, headspaceMidY, 0.25);

      // Hydrostatic p_nước arrow inside water column
      const waterColumnAvailable = Math.max(0, state.waterFill - SPIGOT_FILL_LEVEL);
      const hasWaterHead = waterColumnAvailable > 0.02;
      pWaterArrow.group.visible = hasWaterHead;
      pWaterLabel.visible = hasWaterHead;
      if (hasWaterHead) {
        const wHeightFrac = THREE.MathUtils.clamp(waterColumnAvailable / 0.66, 0.25, 1.0);
        const waterMidY = THREE.MathUtils.lerp(SPIGOT_WORLD_Y + 0.15, waterWorldTopY - 0.15, 0.55);
        pWaterArrow.group.position.set(0.32, waterMidY + 0.38 * wHeightFrac, 0.24);
        pWaterArrow.group.scale.set(1, wHeightFrac, 1);
        pWaterLabel.position.set(0.92, waterMidY, 0.25);
      }

      // Internal push arrow p_trong at spigot
      const showInternalSpigot = state.tapOpen && state.waterFill > SPIGOT_FILL_LEVEL + 0.01;
      pInsideSpigotArrow.group.visible = showInternalSpigot;
      pInsideLabel.visible = showInternalSpigot;
      if (showInternalSpigot) {
        const strength = state.holeOpen ? 1.0 : Math.max(0.45, state.flowRate);
        pInsideSpigotArrow.group.scale.set(strength, strength, strength);
      }

      // CRITICAL Case 2 visual: Red/orange p0 arrow pushing backwards into spout mouth!
      const isBlockedOrStopping = !state.holeOpen && state.tapOpen;
      reverseArrowMix = THREE.MathUtils.damp(
        reverseArrowMix,
        isBlockedOrStopping ? 1.0 : 0.0,
        10,
        safeDt
      );
      const showReverse = reverseArrowMix > 0.05;
      p0SpoutArrow.group.visible = showReverse;
      p0SpoutLabel.visible = showReverse;
      if (showReverse) {
        const pushPulse = state.status === 'blocked_vacuum' ? Math.sin(elapsed * 3.5) * 0.028 : 0;
        p0SpoutArrow.group.position.y = SPOUT_TIP_Y - 0.68 + pushPulse;
        p0SpoutArrow.group.scale.setScalar(reverseArrowMix);
        p0SpoutLabel.material.opacity = reverseArrowMix;
      }
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    extraMaterials.forEach((m) => m.dispose());
    arrowsGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
  };

  return {
    root,
    capGroup,
    plugGroup,
    leverPivot,
    hitHoleMesh,
    hitTapMesh,
    capFocusAnchor: new THREE.Vector3(0, CAP_TOP_Y - 0.05, 0),
    spigotFocusAnchor: new THREE.Vector3(0, SPIGOT_WORLD_Y - 0.1, 1.5),
    update,
    dispose,
  };
}
