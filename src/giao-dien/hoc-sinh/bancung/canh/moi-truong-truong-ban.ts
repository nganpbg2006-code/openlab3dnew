import * as THREE from 'three';
import { PHYSICS_CONSTANTS } from '../vat-ly/cung';
import {
  createDistancePlaqueTexture,
  createGrassTexture,
  createRadialShadowTexture,
  createTargetFaceTexture,
  createWoodGrainTexture,
} from './van';

export interface RangeEnvironment {
  group: THREE.Group;
  targetHitGroup: THREE.Group;
  triggerTargetImpact: (intensity: number) => void;
  update: (delta: number) => void;
  updateTrajectoryTrail: (points: THREE.Vector3[]) => void;
  clearTrajectoryTrail: () => void;
  updateAimPreview: (
    points: THREE.Vector3[],
    count: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    hitOnTarget: boolean
  ) => void;
  clearAimPreview: () => void;
  dispose: () => void;
}

export function createRangeEnvironment(maxAnisotropy: number): RangeEnvironment {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // --- 0. Soft Bright Horizon Sky Dome ---
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d')!;
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#2c6eb5'); // Deep zenith blue
  skyGrad.addColorStop(0.38, '#5aa2e0'); // Mid sky
  skyGrad.addColorStop(0.50, '#cce6fa'); // Soft bright horizon glow
  skyGrad.addColorStop(0.56, '#dceef9');
  skyGrad.addColorStop(1.0, '#2a5f2b');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 4, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDomeGeo = new THREE.SphereGeometry(125, 28, 18);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  group.add(skyDome);
  disposables.push(skyTex, skyDomeGeo, skyDomeMat);

  // --- 1. Sunlit Grass Field ---
  const grassTex = createGrassTexture(maxAnisotropy);
  disposables.push(grassTex);

  const groundGeo = new THREE.PlaneGeometry(140, 140);
  const groundMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.92,
    metalness: 0.0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  disposables.push(groundGeo, groundMat);

  // Shooting lane mat / trimmed turf strip (0 m to 31 m)
  const laneGeo = new THREE.PlaneGeometry(34, 2.6);
  const laneMat = new THREE.MeshStandardMaterial({
    color: '#225724',
    roughness: 0.88,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const laneMesh = new THREE.Mesh(laneGeo, laneMat);
  laneMesh.rotation.x = -Math.PI / 2;
  laneMesh.position.set(15.5, 0.01, 0);
  laneMesh.receiveShadow = true;
  group.add(laneMesh);
  disposables.push(laneGeo, laneMat);

  // Shooting pad under test stand at X = 0
  const padGeo = new THREE.CylinderGeometry(1.15, 1.2, 0.03, 32);
  const padMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.78,
    metalness: 0.12,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(-0.25, 0.015, 0);
  padMesh.receiveShadow = true;
  group.add(padMesh);
  disposables.push(padGeo, padMat);

  // --- 2. Distance Ruler Lines & Plaques (0 m to 30 m) ---
  const lineWhiteMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const minorTickGeo = new THREE.PlaneGeometry(0.035, 1.4);
  const majorTickGeo = new THREE.PlaneGeometry(0.075, 2.5);
  disposables.push(lineWhiteMat, minorTickGeo, majorTickGeo);

  const minorTicks = new THREE.InstancedMesh(minorTickGeo, lineWhiteMat, 31);
  const majorTicks = new THREE.InstancedMesh(majorTickGeo, lineWhiteMat, 7);
  const dummy = new THREE.Object3D();
  let minorIdx = 0;
  let majorIdx = 0;

  for (let m = 0; m <= 30; m++) {
    dummy.position.set(m, 0.02, 0);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    if (m % 5 === 0) {
      majorTicks.setMatrixAt(majorIdx++, dummy.matrix);
    } else {
      minorTicks.setMatrixAt(minorIdx++, dummy.matrix);
    }
  }
  minorTicks.count = minorIdx;
  majorTicks.count = majorIdx;
  minorTicks.instanceMatrix.needsUpdate = true;
  majorTicks.instanceMatrix.needsUpdate = true;
  minorTicks.computeBoundingSphere();
  majorTicks.computeBoundingSphere();
  group.add(minorTicks, majorTicks);

  // Yardage plaque stands at 0, 5, 10, 15, 18 (bia), 20, 25, 30 m
  const postMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.6,
    metalness: 0.4,
  });
  const plaqueGeo = new THREE.PlaneGeometry(0.95, 0.48);
  const plaquePostGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8);
  disposables.push(postMat, plaqueGeo, plaquePostGeo);

  const plaqueMeters = [0, 5, 10, 15, 18, 20, 25, 30];
  plaqueMeters.forEach((m) => {
    const tex = createDistancePlaqueTexture(m, maxAnisotropy);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.4,
      side: THREE.DoubleSide,
    });
    disposables.push(tex, mat);

    const markerGroup = new THREE.Group();
    markerGroup.position.set(m, 0, 1.58);

    const post = new THREE.Mesh(plaquePostGeo, postMat);
    post.position.y = 0.17;
    post.castShadow = true;
    markerGroup.add(post);

    const plaque = new THREE.Mesh(plaqueGeo, mat);
    plaque.position.set(0, 0.36, 0);
    plaque.rotation.x = -0.35; // Tilted slightly upward for camera readability
    plaque.castShadow = true;
    markerGroup.add(plaque);

    group.add(markerGroup);
  });

  // --- 3. Composite Circular Archery Target at X = 18 m ---
  const targetStandRoot = new THREE.Group();
  targetStandRoot.position.set(PHYSICS_CONSTANTS.TARGET_X_M, 0, 0);
  group.add(targetStandRoot);

  const woodTex = createWoodGrainTexture(maxAnisotropy, '#643515');
  const easelWoodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.68,
    metalness: 0.04,
  });
  disposables.push(woodTex, easelWoodMat);

  // Soft contact shadow disc under target
  const shadowTex = createRadialShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.60,
  });
  const targetShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.55), shadowMat);
  targetShadow.rotation.x = -Math.PI / 2;
  targetShadow.position.set(0.18, 0.02, 0);
  targetStandRoot.add(targetShadow);
  disposables.push(shadowTex, shadowMat);

  // 3-legged wooden easel stand (grounded at y = 0)
  const legGeo = new THREE.BoxGeometry(0.08, 2.25, 0.08);
  disposables.push(legGeo);

  const frontLeftLeg = new THREE.Mesh(legGeo, easelWoodMat);
  frontLeftLeg.position.set(-0.08, 1.05, -0.58);
  frontLeftLeg.rotation.x = -0.18;
  frontLeftLeg.rotation.z = -0.12;
  frontLeftLeg.castShadow = true;

  const frontRightLeg = new THREE.Mesh(legGeo, easelWoodMat);
  frontRightLeg.position.set(-0.08, 1.05, 0.58);
  frontRightLeg.rotation.x = 0.18;
  frontRightLeg.rotation.z = -0.12;
  frontRightLeg.castShadow = true;

  const rearLeg = new THREE.Mesh(legGeo, easelWoodMat);
  rearLeg.position.set(0.68, 1.02, 0);
  rearLeg.rotation.z = 0.34;
  rearLeg.castShadow = true;

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 1.35), easelWoodMat);
  crossBeam.position.set(-0.02, 0.62, 0);
  crossBeam.castShadow = true;

  targetStandRoot.add(frontLeftLeg, frontRightLeg, rearLeg, crossBeam);

  // Target boss + face inside targetHitGroup for impact recoil wobble
  const targetHitGroup = new THREE.Group();
  targetHitGroup.position.set(0, PHYSICS_CONSTANTS.TARGET_CENTER_Y_M, 0);
  targetStandRoot.add(targetHitGroup);

  const strawMat = new THREE.MeshStandardMaterial({
    color: '#b89252',
    roughness: 0.9,
    metalness: 0.0,
  });
  const targetRadius = PHYSICS_CONSTANTS.TARGET_RADIUS_M;
  const bossGeo = new THREE.CylinderGeometry(targetRadius, targetRadius, 0.24, 48);
  const bossMesh = new THREE.Mesh(bossGeo, strawMat);
  bossMesh.rotation.z = Math.PI / 2;
  bossMesh.position.x = 0.12;
  bossMesh.castShadow = true;
  bossMesh.receiveShadow = true;
  targetHitGroup.add(bossMesh);

  const targetFaceTex = createTargetFaceTexture(maxAnisotropy);
  const targetFaceMat = new THREE.MeshStandardMaterial({
    map: targetFaceTex,
    roughness: 0.65,
    metalness: 0.02,
  });
  const faceGeo = new THREE.CircleGeometry(targetRadius * 0.98, 48);
  const faceMesh = new THREE.Mesh(faceGeo, targetFaceMat);
  faceMesh.rotation.y = -Math.PI / 2; // Faces -X toward the bow
  faceMesh.position.x = -0.002;
  faceMesh.receiveShadow = true;
  targetHitGroup.add(faceMesh);
  disposables.push(strawMat, bossGeo, targetFaceTex, targetFaceMat, faceGeo);

  // --- 4. Outdoor Perimeter Multi-Tiered Rounded-Canopy Trees & Fence (InstancedMesh) ---
  const treePositions: Array<{ x: number; z: number; s: number }> = [];
  for (let i = 0; i < 36; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const x = -8 + ((i * 1.55) % 52);
    const z = side * (10.5 + ((i * 7) % 13));
    const s = 0.88 + ((i * 13) % 10) * 0.032;
    treePositions.push({ x, z, s });
  }
  for (let z = -12; z <= 12; z += 3.4) {
    treePositions.push({ x: 39 + Math.abs(z) * 0.35, z, s: 1.05 + (Math.abs(z) % 3) * 0.1 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.23, 1.9, 8);
  trunkGeo.translate(0, 0.95, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c381b', roughness: 0.9 });

  const foliageBaseGeo = new THREE.IcosahedronGeometry(1.15, 1);
  foliageBaseGeo.scale(1.05, 0.82, 1.05);
  const foliageSubGeo = new THREE.IcosahedronGeometry(0.82, 1);
  foliageSubGeo.scale(1.08, 0.85, 1.08);
  const foliageTopGeo = new THREE.IcosahedronGeometry(0.68, 1);
  foliageTopGeo.scale(1.0, 0.9, 1.0);

  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.86,
    flatShading: false,
  });
  disposables.push(
    trunkGeo,
    trunkMat,
    foliageBaseGeo,
    foliageSubGeo,
    foliageTopGeo,
    canopyMat
  );

  const count = treePositions.length;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const canopyBase = new THREE.InstancedMesh(foliageBaseGeo, canopyMat, count);
  const canopySide = new THREE.InstancedMesh(foliageSubGeo, canopyMat, count);
  const canopyTop = new THREE.InstancedMesh(foliageTopGeo, canopyMat, count);
  trunks.castShadow = true;
  canopyBase.castShadow = true;
  canopySide.castShadow = true;
  canopyTop.castShadow = true;

  const treeColor = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    const rotY = idx * 1.1;
    dummy.position.set(tp.x, 0, tp.z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    // Tier 1: Wide lower crown
    dummy.position.set(tp.x, 2.35 * tp.s, tp.z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    canopyBase.setMatrixAt(idx, dummy.matrix);

    // Tier 2: Offset side foliage cluster
    const offX = Math.cos(rotY) * 0.45 * tp.s;
    const offZ = Math.sin(rotY) * 0.45 * tp.s;
    dummy.position.set(tp.x + offX, 2.85 * tp.s, tp.z + offZ);
    dummy.rotation.set(0, rotY + 0.7, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    canopySide.setMatrixAt(idx, dummy.matrix);

    // Tier 3: Soft upper rounded top
    dummy.position.set(tp.x - offX * 0.45, 3.45 * tp.s, tp.z - offZ * 0.45);
    dummy.rotation.set(0, rotY + 1.4, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    canopyTop.setMatrixAt(idx, dummy.matrix);

    const g1 = 0.30 + (idx % 5) * 0.04;
    treeColor.setRGB(0.09 + (idx % 3) * 0.02, g1, 0.11);
    canopyBase.setColorAt(idx, treeColor);

    treeColor.setRGB(0.11 + (idx % 3) * 0.02, g1 + 0.05, 0.13);
    canopySide.setColorAt(idx, treeColor);

    treeColor.setRGB(0.13 + (idx % 3) * 0.02, g1 + 0.09, 0.14);
    canopyTop.setColorAt(idx, treeColor);
  });

  [trunks, canopyBase, canopySide, canopyTop].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  });
  if (canopyBase.instanceColor) canopyBase.instanceColor.needsUpdate = true;
  if (canopySide.instanceColor) canopySide.instanceColor.needsUpdate = true;
  if (canopyTop.instanceColor) canopyTop.instanceColor.needsUpdate = true;
  group.add(trunks, canopyBase, canopySide, canopyTop);

  // Wooden range fence posts along Z = -4.8 m and +4.8 m
  const fenceGeo = new THREE.CylinderGeometry(0.06, 0.065, 0.85, 8);
  fenceGeo.translate(0, 0.425, 0);
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#8c6239', roughness: 0.85 });
  disposables.push(fenceGeo, fenceMat);

  const fencePosts = new THREE.InstancedMesh(fenceGeo, fenceMat, 24);
  let fIdx = 0;
  for (let x = -2; x <= 31; x += 3) {
    [-4.8, 4.8].forEach((z) => {
      if (fIdx < 24) {
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        fencePosts.setMatrixAt(fIdx++, dummy.matrix);
      }
    });
  }
  fencePosts.count = fIdx;
  fencePosts.instanceMatrix.needsUpdate = true;
  fencePosts.computeBoundingSphere();
  group.add(fencePosts);

  // --- 5. Parabolic Flight Trajectory Trail ---
  const MAX_TRAIL_PTS = 180;
  const trailPositions = new Float32Array(MAX_TRAIL_PTS * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setDrawRange(0, 0);
  const trailMat = new THREE.LineBasicMaterial({
    color: '#f97316',
    transparent: true,
    opacity: 0.82,
  });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  trailLine.frustumCulled = false;
  group.add(trailLine);
  disposables.push(trailGeo, trailMat);

  // --- 6. Live Ballistic Aim Preview Arc & Predicted Impact Ring ---
  const MAX_PREVIEW_PTS = 120;
  const previewPositions = new Float32Array(MAX_PREVIEW_PTS * 3);
  const previewGeo = new THREE.BufferGeometry();
  previewGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(previewPositions, 3)
  );
  previewGeo.setDrawRange(0, 0);
  const previewMat = new THREE.LineDashedMaterial({
    color: '#34d399',
    dashSize: 0.25,
    gapSize: 0.18,
    transparent: true,
    opacity: 0.65,
  });
  const previewLine = new THREE.Line(previewGeo, previewMat);
  previewLine.frustumCulled = false;
  group.add(previewLine);

  const impactRingGeo = new THREE.RingGeometry(0.045, 0.075, 28);
  const impactRingMat = new THREE.MeshBasicMaterial({
    color: '#10b981',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const impactRingMesh = new THREE.Mesh(impactRingGeo, impactRingMat);
  impactRingMesh.visible = false;
  group.add(impactRingMesh);

  const impactDotGeo = new THREE.CircleGeometry(0.022, 18);
  const impactDotMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    side: THREE.DoubleSide,
  });
  const impactDotMesh = new THREE.Mesh(impactDotGeo, impactDotMat);
  impactDotMesh.position.z = 0.002;
  impactRingMesh.add(impactDotMesh);
  disposables.push(
    previewGeo,
    previewMat,
    impactRingGeo,
    impactRingMat,
    impactDotGeo,
    impactDotMat
  );

  // Target impact spring wobble state
  let wobbleAngle = 0;
  let wobbleVel = 0;

  function triggerTargetImpact(intensity: number) {
    wobbleVel = -intensity * 1.4;
  }

  function update(delta: number) {
    if (Math.abs(wobbleAngle) > 0.0001 || Math.abs(wobbleVel) > 0.0001) {
      const springK = 140;
      const damp = 12;
      const accel = -springK * wobbleAngle - damp * wobbleVel;
      wobbleVel += accel * delta;
      wobbleAngle += wobbleVel * delta;
      targetHitGroup.rotation.z = wobbleAngle;
    } else {
      targetHitGroup.rotation.z = 0;
    }
  }

  function updateTrajectoryTrail(points: THREE.Vector3[]) {
    const count = Math.min(points.length, MAX_TRAIL_PTS);
    const attr = trailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      attr.setXYZ(i, points[i].x, points[i].y, points[i].z);
    }
    attr.needsUpdate = true;
    trailGeo.setDrawRange(0, count);
  }

  function clearTrajectoryTrail() {
    trailGeo.setDrawRange(0, 0);
  }

  function updateAimPreview(
    points: THREE.Vector3[],
    count: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    hitOnTarget: boolean
  ) {
    const used = Math.min(count, MAX_PREVIEW_PTS);
    const attr = previewGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < used; i++) {
      attr.setXYZ(i, points[i].x, points[i].y, points[i].z);
    }
    attr.needsUpdate = true;
    previewGeo.setDrawRange(0, used);
    if (used >= 2) {
      previewLine.computeLineDistances();
    }

    if (used >= 2) {
      impactRingMesh.visible = true;
      if (hitOnTarget) {
        impactRingMesh.position.set(hitX - 0.015, hitY, hitZ);
        impactRingMesh.rotation.set(0, -Math.PI / 2, 0);
        impactRingMat.color.set('#22c55e');
      } else {
        impactRingMesh.position.set(hitX, 0.035, hitZ);
        impactRingMesh.rotation.set(-Math.PI / 2, 0, 0);
        impactRingMat.color.set('#f59e0b');
      }
    } else {
      impactRingMesh.visible = false;
    }
  }

  function clearAimPreview() {
    previewGeo.setDrawRange(0, 0);
    impactRingMesh.visible = false;
  }

  return {
    group,
    targetHitGroup,
    triggerTargetImpact,
    update,
    updateTrajectoryTrail,
    clearTrajectoryTrail,
    updateAimPreview,
    clearAimPreview,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
