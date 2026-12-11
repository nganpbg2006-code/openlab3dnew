import * as THREE from 'three';
import { LAUNCH_ANGLE_RAD, PHYSICS_CONSTANTS } from '../vat-ly/cung';
import {
  createRadialShadowTexture,
  createRulerScaleTexture,
  createWoodGrainTexture,
} from './van';

const LIMB_SEGMENTS = 28;
const CROSS_VERTS = 4; // Rectangular beveled ribbon cross-section (4 corners per ring)

// Pre-allocated math helpers (Zero GC in update loop)
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _binormal = new THREE.Vector3(0, 0, 1);
const _upVec = new THREE.Vector3(0, 1, 0);
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _colorLow = new THREE.Color('#0284c7');
const _colorMid = new THREE.Color('#f59e0b');
const _colorHigh = new THREE.Color('#dc2626');
const _tempColor = new THREE.Color();

function evaluateCubicBezier(
  t: number,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  out: THREE.Vector3
) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  out.set(
    uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    uuu * p0.z + 3 * uu * t * p1.z + 3 * u * tt * p2.z + ttt * p3.z
  );
}

function createLimbRibbonGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const vertexCount = (LIMB_SEGMENTS + 1) * CROSS_VERTS;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  for (let i = 0; i <= LIMB_SEGMENTS; i++) {
    const t = i / LIMB_SEGMENTS;
    for (let j = 0; j < CROSS_VERTS; j++) {
      const idx = i * CROSS_VERTS + j;
      uvs[idx * 2] = j / CROSS_VERTS;
      uvs[idx * 2 + 1] = t;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < LIMB_SEGMENTS; i++) {
    for (let j = 0; j < CROSS_VERTS; j++) {
      const nextJ = (j + 1) % CROSS_VERTS;
      const a = i * CROSS_VERTS + j;
      const b = i * CROSS_VERTS + nextJ;
      const c = (i + 1) * CROSS_VERTS + nextJ;
      const d = (i + 1) * CROSS_VERTS + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Cap tip
  const tipStart = LIMB_SEGMENTS * CROSS_VERTS;
  indices.push(tipStart, tipStart + 1, tipStart + 2, tipStart, tipStart + 2, tipStart + 3);

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function updateLimbRibbonGeometry(
  geo: THREE.BufferGeometry,
  signY: 1 | -1,
  drawRatio: number,
  outTip: THREE.Vector3
) {
  // Base pocket at y = ±0.265, x = 0
  _p0.set(0, 0.265 * signY, 0);

  // Recurve control points smoothly bend backward as drawRatio increases
  const bendX = drawRatio;
  _p1.set(-0.04 - 0.08 * bendX, (0.48 - 0.015 * bendX) * signY, 0);
  _p2.set(-0.24 - 0.14 * bendX, (0.68 - 0.045 * bendX) * signY, 0);
  _p3.set(-0.22 - 0.21 * bendX, (0.86 - 0.085 * bendX) * signY, 0);

  outTip.copy(_p3);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;

  for (let i = 0; i <= LIMB_SEGMENTS; i++) {
    const t = i / LIMB_SEGMENTS;
    evaluateCubicBezier(t, _p0, _p1, _p2, _p3, _mid);

    // Numerical tangent for frame
    const tNext = Math.min(1, t + 0.01);
    const tPrev = Math.max(0, t - 0.01);
    evaluateCubicBezier(tNext, _p0, _p1, _p2, _p3, _dir);
    evaluateCubicBezier(tPrev, _p0, _p1, _p2, _p3, _tangent);
    _tangent.subVectors(_dir, _tangent).normalize();

    // Normal in XY plane perpendicular to tangent
    _normal.crossVectors(_tangent, _binormal).normalize();

    // Taper width (Z) and thickness (normal) from pocket to tip
    const halfWidthZ = THREE.MathUtils.lerp(0.023, 0.009, t);
    const halfThick = THREE.MathUtils.lerp(0.0085, 0.0045, t);

    const offsets = [
      [-halfThick, -halfWidthZ],
      [halfThick, -halfWidthZ],
      [halfThick, halfWidthZ],
      [-halfThick, halfWidthZ],
    ];

    for (let j = 0; j < CROSS_VERTS; j++) {
      const idx = (i * CROSS_VERTS + j) * 3;
      const [offN, offZ] = offsets[j];
      arr[idx] = _mid.x + _normal.x * offN;
      arr[idx + 1] = _mid.y + _normal.y * offN;
      arr[idx + 2] = _mid.z + offZ;
    }
  }

  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

export function createArrowAssembly(): THREE.Group {
  const group = new THREE.Group();
  const len = PHYSICS_CONSTANTS.ARROW_LENGTH_M;

  // 1. Nock notch at x = 0
  const nockMat = new THREE.MeshStandardMaterial({
    color: '#f97316',
    roughness: 0.35,
    metalness: 0.1,
  });
  const nockMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.0075, 0.026, 12),
    nockMat
  );
  nockMesh.rotation.z = -Math.PI / 2;
  nockMesh.position.x = 0.013;
  group.add(nockMesh);

  // 2. Slender carbon shaft
  const shaftMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.32,
    metalness: 0.35,
  });
  const shaftLen = len - 0.06;
  const shaftMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0062, 0.0062, shaftLen, 14),
    shaftMat
  );
  shaftMesh.rotation.z = -Math.PI / 2;
  shaftMesh.position.x = 0.015 + shaftLen / 2;
  shaftMesh.castShadow = true;
  group.add(shaftMesh);

  // 3. Machined steel conical field point tip
  const tipMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.92,
    roughness: 0.18,
  });
  const tipMesh = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.055, 16), tipMat);
  tipMesh.rotation.z = -Math.PI / 2;
  tipMesh.position.x = len - 0.025;
  tipMesh.castShadow = true;
  group.add(tipMesh);

  // 4. Three angled fletching vanes
  const vaneShape = new THREE.Shape();
  vaneShape.moveTo(0, 0);
  vaneShape.lineTo(0.085, 0);
  vaneShape.lineTo(0.095, 0.024);
  vaneShape.lineTo(0.018, 0.018);
  vaneShape.closePath();

  const vaneGeo = new THREE.ExtrudeGeometry(vaneShape, {
    depth: 0.0022,
    bevelEnabled: false,
  });
  const redVaneMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    roughness: 0.55,
    metalness: 0.05,
  });
  const whiteVaneMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.5,
    metalness: 0.05,
  });

  for (let i = 0; i < 3; i++) {
    const vane = new THREE.Mesh(vaneGeo, i === 0 ? whiteVaneMat : redVaneMat);
    const angle = (i * Math.PI * 2) / 3;
    const holder = new THREE.Group();
    holder.position.x = 0.036;
    holder.rotation.x = angle;
    vane.position.y = 0.0055;
    vane.position.z = -0.0011;
    holder.add(vane);
    group.add(holder);
  }

  return group;
}

const _worldQuat = new THREE.Quaternion();

export interface BowRig {
  rootGroup: THREE.Group; // Positioned at (0, 0, 0)
  bowYawGroup: THREE.Group; // Positioned at (0, BOW_HEIGHT_M, 0), rotates in Y (yaw)
  bowPivot: THREE.Group; // Child of bowYawGroup, rotates in Z (pitch)
  arrowMesh: THREE.Group; // Positioned in world space
  gripHitProxy: THREE.Mesh; // Raycast target for pulling string
  aimHitProxy: THREE.Mesh; // Raycast target near arrowhead for pitching arrow up/down
  updateBowState: (
    drawCm: number,
    forceN: number,
    energyRatio: number,
    stringVibrationOffsetX: number,
    showGhost: boolean,
    isHovered: boolean,
    isDragging: boolean,
    arrowAttached: boolean,
    aimYawDeg?: number,
    aimPitchDeg?: number,
    isAimTipHovered?: boolean,
    isAimTipDragging?: boolean
  ) => void;
  getNockWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getBraceWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getArrowRestWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getLaunchDirection: (out: THREE.Vector3) => THREE.Vector3;
  getAimCameraPoints: (
    outCamPos: THREE.Vector3,
    outTarget: THREE.Vector3
  ) => void;
  dispose: () => void;
}

export function createBowRig(maxAnisotropy: number): BowRig {
  const rootGroup = new THREE.Group();
  const bowYawGroup = new THREE.Group();
  bowYawGroup.position.set(0, PHYSICS_CONSTANTS.BOW_HEIGHT_M, 0);
  rootGroup.add(bowYawGroup);

  const bowPivot = new THREE.Group();
  bowPivot.rotation.z = LAUNCH_ANGLE_RAD;
  bowYawGroup.add(bowPivot);

  const disposables: Array<{ dispose: () => void }> = [];

  // --- 1. Experimental Test Stand (Grounded at y = 0) ---
  const standGroup = new THREE.Group();
  rootGroup.add(standGroup);

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.55,
    metalness: 0.72,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.24,
    metalness: 0.88,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.9,
    metalness: 0.05,
  });
  disposables.push(ironMat, steelMat, rubberMat);

  // Soft contact shadow disc under bow test stand
  const standShadowTex = createRadialShadowTexture();
  const standShadowMat = new THREE.MeshBasicMaterial({
    map: standShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.58,
  });
  const standShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.85, 1.45),
    standShadowMat
  );
  standShadow.rotation.x = -Math.PI / 2;
  standShadow.position.set(-0.28, 0.018, 0);
  standGroup.add(standShadow);
  disposables.push(standShadowTex, standShadowMat);

  // H-Frame heavy base
  const baseSpine = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.14), ironMat);
  baseSpine.position.set(-0.32, 0.045, 0);
  baseSpine.castShadow = true;
  baseSpine.receiveShadow = true;
  standGroup.add(baseSpine);

  [-0.74, 0.10].forEach((xPos) => {
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.74), ironMat);
    crossBar.position.set(xPos, 0.045, 0);
    crossBar.castShadow = true;
    crossBar.receiveShadow = true;
    standGroup.add(crossBar);

    [-0.33, 0.33].forEach((zPos) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.025, 16), rubberMat);
      foot.position.set(xPos, 0.0125, zPos);
      standGroup.add(foot);
    });
  });

  // Main vertical steel column
  const columnH = PHYSICS_CONSTANTS.BOW_HEIGHT_M - 0.16;
  const columnMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.038, columnH, 24),
    steelMat
  );
  columnMesh.position.set(0, 0.06 + columnH / 2, 0);
  columnMesh.castShadow = true;
  standGroup.add(columnMesh);

  // Locking collar & clamp cradle gripping riser
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.08, 20), ironMat);
  collar.position.set(0, columnH + 0.02, 0);
  standGroup.add(collar);

  const clampJaw = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.14, 0.085), ironMat);
  clampJaw.position.set(0, -0.11, 0);
  clampJaw.castShadow = true;
  bowYawGroup.add(clampJaw);

  // Horizontal graduated 0-60 cm ruler rail mounted alongside draw path
  const rulerTex = createRulerScaleTexture(maxAnisotropy);
  disposables.push(rulerTex);
  const rulerMat = new THREE.MeshStandardMaterial({
    map: rulerTex,
    roughness: 0.35,
    metalness: 0.25,
  });
  disposables.push(rulerMat);

  // Ruler spans X from -0.87 m to -0.17 m (0.70 m wide, matching padX in canvas!)
  const rulerBar = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.125, 0.018), rulerMat);
  rulerBar.position.set(-0.52, -0.22, -0.16);
  bowPivot.add(rulerBar);

  // Support bracket connecting ruler to riser clamp
  const rulerBracket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.17), ironMat);
  rulerBracket.position.set(-0.20, -0.22, -0.08);
  bowPivot.add(rulerBracket);

  // Sliding pointer needle on ruler synced with drawCm
  const pointerMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    roughness: 0.3,
    metalness: 0.2,
  });
  disposables.push(pointerMat);
  const rulerPointer = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 12), pointerMat);
  rulerPointer.position.set(PHYSICS_CONSTANTS.BRACE_X_M, -0.14, -0.15);
  rulerPointer.rotation.z = Math.PI;
  bowPivot.add(rulerPointer);

  // --- 2. Sculpted Bow Riser (Tay cầm cung) ---
  const woodTex = createWoodGrainTexture(maxAnisotropy, '#4c2610');
  disposables.push(woodTex);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.4,
    metalness: 0.06,
  });
  const pocketMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.24,
    metalness: 0.85,
  });
  disposables.push(woodMat, pocketMat);

  const riserShape = new THREE.Shape();
  riserShape.moveTo(-0.025, -0.27);
  riserShape.lineTo(0.036, -0.27);
  riserShape.quadraticCurveTo(0.05, -0.14, 0.024, -0.04);
  riserShape.lineTo(0.018, 0.06);
  riserShape.quadraticCurveTo(0.048, 0.15, 0.036, 0.27);
  riserShape.lineTo(-0.025, 0.27);
  riserShape.quadraticCurveTo(-0.01, 0.1, -0.028, 0);
  riserShape.quadraticCurveTo(-0.01, -0.12, -0.025, -0.27);

  const riserGeo = new THREE.ExtrudeGeometry(riserShape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
  riserGeo.translate(0, 0, -0.019);
  const riserMesh = new THREE.Mesh(riserGeo, woodMat);
  riserMesh.castShadow = true;
  bowPivot.add(riserMesh);
  disposables.push(riserGeo);

  // Upper & lower machined aluminum limb pockets
  [-0.255, 0.255].forEach((yPos) => {
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.046, 0.052), pocketMat);
    pocket.position.set(0.004, yPos, 0);
    pocket.castShadow = true;
    bowPivot.add(pocket);
  });

  // Arrow rest shelf
  const restShelf = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.01, 0.028), steelMat);
  restShelf.position.set(0.022, -0.012, 0.018);
  bowPivot.add(restShelf);

  // Archery Sight Pin Ring (Vòng ngắm trên tay cầm cung)
  const sightBar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.012, 0.012), ironMat);
  sightBar.position.set(0.045, 0.045, 0.03);
  bowPivot.add(sightBar);

  const sightRingMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.3,
    metalness: 0.7,
  });
  const sightRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 10, 24), sightRingMat);
  sightRing.rotation.y = Math.PI / 2;
  sightRing.position.set(0.085, 0.045, 0.032);
  bowPivot.add(sightRing);

  const sightDotMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
  const sightDot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 10, 10), sightDotMat);
  sightDot.position.set(0.085, 0.045, 0.032);
  bowPivot.add(sightDot);
  disposables.push(sightRingMat, sightDotMat);

  // --- 3. Active Elastic Limbs (Uốn cong đàn hồi + Phát sáng theo Wt) ---
  const upperLimbGeo = createLimbRibbonGeometry();
  const lowerLimbGeo = createLimbRibbonGeometry();
  disposables.push(upperLimbGeo, lowerLimbGeo);

  const activeLimbMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.25,
    metalness: 0.28,
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.08,
  });
  disposables.push(activeLimbMat);

  const upperLimbMesh = new THREE.Mesh(upperLimbGeo, activeLimbMat);
  const lowerLimbMesh = new THREE.Mesh(lowerLimbGeo, activeLimbMat);
  upperLimbMesh.castShadow = true;
  lowerLimbMesh.castShadow = true;
  bowPivot.add(upperLimbMesh, lowerLimbMesh);

  // --- 4. Ghost Undistorted Reference Bow + Dashed Vertical String (Hình 2.4) ---
  const ghostGroup = new THREE.Group();
  bowPivot.add(ghostGroup);

  const ghostUpperGeo = createLimbRibbonGeometry();
  const ghostLowerGeo = createLimbRibbonGeometry();
  const dummyTip = new THREE.Vector3();
  const ghostUpperTip = new THREE.Vector3();
  const ghostLowerTip = new THREE.Vector3();
  updateLimbRibbonGeometry(ghostUpperGeo, 1, 0, ghostUpperTip);
  updateLimbRibbonGeometry(ghostLowerGeo, -1, 0, ghostLowerTip);

  const ghostLimbMat = new THREE.MeshBasicMaterial({
    color: '#e2e8f0',
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
  });
  const ghostWireMat = new THREE.MeshBasicMaterial({
    color: '#f8fafc',
    wireframe: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  disposables.push(ghostUpperGeo, ghostLowerGeo, ghostLimbMat, ghostWireMat);

  const ghostUpperSolid = new THREE.Mesh(ghostUpperGeo, ghostLimbMat);
  const ghostLowerSolid = new THREE.Mesh(ghostLowerGeo, ghostLimbMat);
  const ghostUpperWire = new THREE.Mesh(ghostUpperGeo, ghostWireMat);
  const ghostLowerWire = new THREE.Mesh(ghostLowerGeo, ghostWireMat);
  ghostGroup.add(ghostUpperSolid, ghostLowerSolid, ghostUpperWire, ghostLowerWire);

  // Crisp 3D dashed vertical reference string at undistorted position (x = 0)
  const dashMat = new THREE.MeshBasicMaterial({
    color: '#f8fafc',
    transparent: true,
    opacity: 0.92,
  });
  const dashSegGeo = new THREE.CylinderGeometry(0.0036, 0.0036, 0.048, 8);
  const dashCount = 21;
  const dashStartY = ghostLowerTip.y + 0.04;
  const dashEndY = ghostUpperTip.y - 0.04;
  for (let i = 0; i < dashCount; i++) {
    const t = i / (dashCount - 1);
    const dash = new THREE.Mesh(dashSegGeo, dashMat);
    dash.position.set(
      PHYSICS_CONSTANTS.BRACE_X_M,
      THREE.MathUtils.lerp(dashStartY, dashEndY, t),
      0
    );
    ghostGroup.add(dash);
  }
  disposables.push(dashMat, dashSegGeo);

  // Two-headed yellow/orange Delta-x deformation measurement arrow
  const deltaGroup = new THREE.Group();
  ghostGroup.add(deltaGroup);

  const deltaMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: new THREE.Color('#ea580c'),
    emissiveIntensity: 0.52,
    roughness: 0.3,
    metalness: 0.1,
  });
  const deltaShaftGeo = new THREE.CylinderGeometry(0.0048, 0.0048, 1, 10);
  const deltaConeGeo = new THREE.ConeGeometry(0.015, 0.044, 14);
  const deltaTickGeo = new THREE.BoxGeometry(0.004, 0.105, 0.004);
  disposables.push(deltaMat, deltaShaftGeo, deltaConeGeo, deltaTickGeo);

  const deltaY = -0.108;
  const deltaZ = 0.042;
  const deltaShaft = new THREE.Mesh(deltaShaftGeo, deltaMat);
  deltaShaft.rotation.z = Math.PI / 2;

  const deltaLeftCone = new THREE.Mesh(deltaConeGeo, deltaMat);
  deltaLeftCone.rotation.z = Math.PI / 2; // Points -X

  const deltaRightCone = new THREE.Mesh(deltaConeGeo, deltaMat);
  deltaRightCone.rotation.z = -Math.PI / 2; // Points +X

  const deltaTickRight = new THREE.Mesh(deltaTickGeo, deltaMat);
  deltaTickRight.position.set(PHYSICS_CONSTANTS.BRACE_X_M, deltaY + 0.042, deltaZ);

  const deltaTickLeft = new THREE.Mesh(deltaTickGeo, deltaMat);
  deltaTickLeft.position.set(PHYSICS_CONSTANTS.BRACE_X_M, deltaY + 0.042, deltaZ);

  // Crisp Delta-x cm label attached under the two-headed arrow
  const deltaCanvas = document.createElement('canvas');
  deltaCanvas.width = 256;
  deltaCanvas.height = 80;
  const deltaCtx = deltaCanvas.getContext('2d')!;
  const deltaTex = new THREE.CanvasTexture(deltaCanvas);
  deltaTex.colorSpace = THREE.SRGBColorSpace;
  deltaTex.anisotropy = maxAnisotropy;
  const deltaSpriteMat = new THREE.SpriteMaterial({
    map: deltaTex,
    transparent: true,
    depthTest: false,
  });
  const deltaLabelSprite = new THREE.Sprite(deltaSpriteMat);
  deltaLabelSprite.scale.set(0.32, 0.10, 1);
  deltaLabelSprite.renderOrder = 5;
  disposables.push(deltaTex, deltaSpriteMat);

  let lastRenderedDeltaCm = -1;
  function updateDeltaLabel(cmRounded: number) {
    if (cmRounded === lastRenderedDeltaCm) return;
    lastRenderedDeltaCm = cmRounded;
    deltaCtx.clearRect(0, 0, 256, 80);
    deltaCtx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    deltaCtx.beginPath();
    deltaCtx.roundRect(14, 10, 228, 60, 14);
    deltaCtx.fill();
    deltaCtx.lineWidth = 3;
    deltaCtx.strokeStyle = '#fbbf24';
    deltaCtx.stroke();
    deltaCtx.fillStyle = '#fde047';
    deltaCtx.font = '700 30px "JetBrains Mono", monospace';
    deltaCtx.textAlign = 'center';
    deltaCtx.textBaseline = 'middle';
    deltaCtx.fillText(`Δx = ${cmRounded} cm`, 128, 41);
    deltaTex.needsUpdate = true;
  }

  deltaGroup.add(
    deltaShaft,
    deltaLeftCone,
    deltaRightCone,
    deltaTickRight,
    deltaTickLeft,
    deltaLabelSprite
  );

  // --- 5. Active Bowstring & Glowing Draw Grip ---
  const stringMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.35,
    metalness: 0.1,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.18,
  });
  const stringSegGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 1, 10);
  const upperStringMesh = new THREE.Mesh(stringSegGeo, stringMat);
  const lowerStringMesh = new THREE.Mesh(stringSegGeo, stringMat);
  bowPivot.add(upperStringMesh, lowerStringMesh);
  disposables.push(stringMat, stringSegGeo);

  const gripGroup = new THREE.Group();
  bowPivot.add(gripGroup);

  const gripMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.2,
  });
  const gripSphere = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 20), gripMat);
  gripGroup.add(gripSphere);

  const gripRingMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.75,
  });
  const gripRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0055, 10, 32), gripRingMat);
  gripGroup.add(gripRing);

  // Invisible larger proxy sphere on layer 1 for effortless pointer/touch grabbing
  const proxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const gripHitProxy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), proxyMat);
  gripHitProxy.layers.enable(1);
  gripGroup.add(gripHitProxy);
  disposables.push(gripMat, gripRingMat, proxyMat);

  // --- 6. Elastic Restoring Force Vector Arrow (Mũi tên lực đàn hồi F) ---
  const forceArrowGroup = new THREE.Group();
  bowPivot.add(forceArrowGroup);

  const forceMat = new THREE.MeshStandardMaterial({
    color: '#10b981',
    emissive: new THREE.Color('#059669'),
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const forceShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 12), forceMat);
  forceShaft.rotation.z = -Math.PI / 2;
  forceShaft.position.x = 0.5;
  const forceHead = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.085, 16), forceMat);
  forceHead.rotation.z = -Math.PI / 2;
  forceHead.position.x = 1.04;
  forceArrowGroup.add(forceShaft, forceHead);
  disposables.push(forceMat);

  // --- 7. Composite Arrow & Direct Arrowhead Aim Handle ---
  const arrowMesh = createArrowAssembly();
  rootGroup.add(arrowMesh);

  const aimHandleGroup = new THREE.Group();
  bowPivot.add(aimHandleGroup);

  const aimRingMat = new THREE.MeshBasicMaterial({
    color: '#10b981',
    transparent: true,
    opacity: 0.55,
  });
  const aimRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.0045, 10, 28),
    aimRingMat
  );
  aimRingMesh.rotation.y = Math.PI / 2;
  aimHandleGroup.add(aimRingMesh);

  const aimHitProxy = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), proxyMat);
  aimHitProxy.layers.enable(1);
  aimHandleGroup.add(aimHitProxy);
  disposables.push(aimRingMat);

  // Temp vectors for string segment alignment
  const upperTip = new THREE.Vector3();
  const lowerTip = new THREE.Vector3();
  const nockLocal = new THREE.Vector3();

  function positionStringSegment(
    seg: THREE.Mesh,
    a: THREE.Vector3,
    b: THREE.Vector3
  ) {
    _mid.addVectors(a, b).multiplyScalar(0.5);
    _dir.subVectors(b, a);
    const len = _dir.length();
    _dir.normalize();
    _quat.setFromUnitVectors(_upVec, _dir);
    seg.position.copy(_mid);
    seg.quaternion.copy(_quat);
    seg.scale.set(1, len, 1);
  }

  function updateBowState(
    drawCm: number,
    forceN: number,
    energyRatio: number,
    stringVibrationOffsetX: number,
    showGhost: boolean,
    isHovered: boolean,
    isDragging: boolean,
    arrowAttached: boolean,
    aimYawDeg = 0,
    aimPitchDeg: number = PHYSICS_CONSTANTS.LAUNCH_ELEVATION_DEG,
    isAimTipHovered = false,
    isAimTipDragging = false
  ) {
    bowYawGroup.rotation.y = -THREE.MathUtils.degToRad(aimYawDeg);
    bowPivot.rotation.z = THREE.MathUtils.degToRad(aimPitchDeg);
    bowYawGroup.updateMatrixWorld(true);

    const drawRatio = THREE.MathUtils.clamp(
      drawCm / PHYSICS_CONSTANTS.MAX_DRAW_CM,
      0,
      1
    );
    const drawM = drawCm / 100;

    // Bend limbs smoothly
    updateLimbRibbonGeometry(upperLimbGeo, 1, drawRatio, upperTip);
    updateLimbRibbonGeometry(lowerLimbGeo, -1, drawRatio, lowerTip);

    // Limb energy glow (sky blue -> amber -> orange)
    if (energyRatio < 0.45) {
      _tempColor.lerpColors(_colorLow, _colorMid, energyRatio / 0.45);
    } else {
      _tempColor.lerpColors(_colorMid, _colorHigh, (energyRatio - 0.45) / 0.55);
    }
    activeLimbMat.emissive.copy(_tempColor);
    activeLimbMat.emissiveIntensity = 0.06 + energyRatio * 0.85;

    // Nock point (includes recoil vibration offset if just released)
    const nockX = PHYSICS_CONSTANTS.BRACE_X_M - drawM + stringVibrationOffsetX;
    nockLocal.set(nockX, 0, 0);

    positionStringSegment(upperStringMesh, upperTip, nockLocal);
    positionStringSegment(lowerStringMesh, nockLocal, lowerTip);

    // Ruler sliding needle
    rulerPointer.position.x = THREE.MathUtils.clamp(
      PHYSICS_CONSTANTS.BRACE_X_M - drawM,
      -0.82,
      PHYSICS_CONSTANTS.BRACE_X_M
    );

    // Glowing draw grip feedback
    gripGroup.position.copy(nockLocal);
    if (isDragging) {
      gripMat.color.set('#f59e0b');
      gripMat.emissive.set('#ea580c');
      gripMat.emissiveIntensity = 1.25;
      gripRingMat.color.set('#fde68a');
      gripGroup.scale.setScalar(1.22);
    } else if (isHovered) {
      gripMat.color.set('#38bdf8');
      gripMat.emissive.set('#0284c7');
      gripMat.emissiveIntensity = 1.1;
      gripRingMat.color.set('#e0f2fe');
      gripGroup.scale.setScalar(1.15);
    } else {
      gripMat.color.set('#38bdf8');
      gripMat.emissive.set('#0284c7');
      gripMat.emissiveIntensity = 0.7;
      gripRingMat.color.set('#bae6fd');
      gripGroup.scale.setScalar(1.0);
    }

    // Ghost reference visibility & two-headed yellow/orange Delta-x measurement arrow
    ghostGroup.visible = showGhost;
    if (showGhost) {
      const span = PHYSICS_CONSTANTS.BRACE_X_M - nockX;
      if (span > 0.025) {
        deltaGroup.visible = true;
        const midX = (PHYSICS_CONSTANTS.BRACE_X_M + nockX) * 0.5;
        const shaftLen = Math.max(0.005, span - 0.072);
        deltaShaft.scale.set(1, shaftLen, 1);
        deltaShaft.position.set(midX, deltaY, deltaZ);
        deltaLeftCone.position.set(nockX + 0.022, deltaY, deltaZ);
        deltaRightCone.position.set(
          PHYSICS_CONSTANTS.BRACE_X_M - 0.022,
          deltaY,
          deltaZ
        );
        deltaTickLeft.position.set(nockX, deltaY + 0.044, deltaZ);
        deltaTickRight.position.set(
          PHYSICS_CONSTANTS.BRACE_X_M,
          deltaY + 0.044,
          deltaZ
        );
        deltaLabelSprite.position.set(midX, deltaY - 0.058, deltaZ + 0.01);
        updateDeltaLabel(Math.round(drawCm));
      } else {
        deltaGroup.visible = false;
      }
    }

    // Elastic restoring force vector arrow
    if (forceN > 2 && arrowAttached) {
      forceArrowGroup.visible = true;
      forceArrowGroup.position.set(nockX, 0.085, 0);
      const arrowLen = THREE.MathUtils.clamp(0.14 + (forceN / 300) * 0.52, 0.14, 0.72);
      forceShaft.scale.set(1, arrowLen, 1);
      forceShaft.position.x = arrowLen * 0.5;
      forceHead.position.x = arrowLen + 0.035;
      forceMat.color.copy(_tempColor);
      forceMat.emissive.copy(_tempColor);
    } else {
      forceArrowGroup.visible = false;
    }

    // Attach arrow to nock point when aiming/recoiling & sync arrowhead pitch handle
    if (arrowAttached) {
      arrowMesh.position.copy(nockLocal);
      bowPivot.localToWorld(arrowMesh.position);
      bowPivot.getWorldQuaternion(_worldQuat);
      arrowMesh.quaternion.copy(_worldQuat);

      aimHandleGroup.visible = true;
      aimHandleGroup.position.set(
        nockLocal.x + PHYSICS_CONSTANTS.ARROW_LENGTH_M - 0.04,
        0,
        0
      );
      if (isAimTipDragging) {
        aimRingMat.color.set('#f59e0b');
        aimRingMat.opacity = 0.95;
        aimHandleGroup.scale.setScalar(1.25);
      } else if (isAimTipHovered) {
        aimRingMat.color.set('#34d399');
        aimRingMat.opacity = 0.92;
        aimHandleGroup.scale.setScalar(1.18);
      } else {
        aimRingMat.color.set('#10b981');
        aimRingMat.opacity = 0.42;
        aimHandleGroup.scale.setScalar(1.0);
      }
    } else {
      aimHandleGroup.visible = false;
    }
  }

  function getNockWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    out.copy(gripGroup.position);
    return bowPivot.localToWorld(out);
  }

  function getBraceWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    out.set(PHYSICS_CONSTANTS.BRACE_X_M, 0, 0);
    return bowPivot.localToWorld(out);
  }

  function getArrowRestWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    out.set(0, 0, 0);
    return bowPivot.localToWorld(out);
  }

  function getLaunchDirection(out: THREE.Vector3): THREE.Vector3 {
    out.set(1, 0, 0);
    bowPivot.getWorldQuaternion(_worldQuat);
    return out.applyQuaternion(_worldQuat).normalize();
  }

  function getAimCameraPoints(
    outCamPos: THREE.Vector3,
    outTarget: THREE.Vector3
  ) {
    // Over-the-nock archer sight view: perfectly parallel in pitch & converging at 18m target plane
    outCamPos.set(-1.32, 0.095, 0.09);
    bowPivot.localToWorld(outCamPos);

    outTarget.set(18.0, 0.095, 0.0);
    bowPivot.localToWorld(outTarget);
  }

  // Initialize at rest
  updateLimbRibbonGeometry(upperLimbGeo, 1, 0, dummyTip);
  updateLimbRibbonGeometry(lowerLimbGeo, -1, 0, dummyTip);
  updateBowState(0, 0, 0, 0, true, false, false, true);

  return {
    rootGroup,
    bowYawGroup,
    bowPivot,
    arrowMesh,
    gripHitProxy,
    aimHitProxy,
    updateBowState,
    getNockWorldPosition,
    getBraceWorldPosition,
    getArrowRestWorldPosition,
    getLaunchDirection,
    getAimCameraPoints,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
