import * as THREE from 'three';
import {
  BEAM_HOLES,
  MODEL_DIMENSIONS,
  MOMENLUC_WORLD_SCALE,
  WEIGHT_BOX_LAYOUT,
  createInitialMomentWeights,
} from './dac-ta';
import { VectorOverlayPool, createVectorOverlayPool } from './lop-phu-vec-to';

export interface BeamBuildResult {
  beamGroup: THREE.Group;
  beamDragTargets: THREE.Object3D[];
  holeTargets: Map<string, THREE.Mesh>;
  holeHighlightRings: Map<string, THREE.Mesh>;
}

export interface WeightBoxBuildResult {
  boxGroup: THREE.Group;
  lidPivot: THREE.Group;
  latchPivot: THREE.Group;
  boxHitTargets: THREE.Object3D[];
}

export interface MomentStandBuiltBundle {
  modelScaleRoot: THREE.Group;
  standGroup: THREE.Group;
  beamGroup: THREE.Group;
  beamDragTargets: THREE.Object3D[];
  holeTargets: Map<string, THREE.Mesh>;
  holeHighlightRings: Map<string, THREE.Mesh>;
  vectorPool: VectorOverlayPool;
}

export interface MomentWeightBoxBuiltBundle {
  modelScaleRoot: THREE.Group;
  boxGroup: THREE.Group;
  lidPivot: THREE.Group;
  latchPivot: THREE.Group;
  boxHitTargets: THREE.Object3D[];
  weightMeshes: Map<string, THREE.Group>;
}

function createRoundedRectShape(
  width: number,
  height: number,
  radius: number,
): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

/**
 * High-sharpness CanvasTexture for the perforated beam scale strip (A, B, O, C & ruler ticks)
 */
function createBeamScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(100, 116, 139, 0.25)');
  grad.addColorStop(0.1, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.9, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(1, 'rgba(100, 116, 139, 0.3)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const centerX = canvas.width / 2;
  const pxPerUnit = canvas.width / MODEL_DIMENSIONS.beamLength;

  // Sub-ticks between adjacent holes
  const minX = BEAM_HOLES[0].xModel;
  const maxX = BEAM_HOLES[BEAM_HOLES.length - 1].xModel;
  const subStep = MODEL_DIMENSIONS.holeSpacing / 5;
  for (let xm = minX; xm <= maxX + 1e-5; xm += subStep) {
    const xPx = centerX + xm * pxPerUnit;
    ctx.beginPath();
    ctx.moveTo(xPx, 5);
    ctx.lineTo(xPx, 18);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  BEAM_HOLES.forEach((hole) => {
    const xPx = centerX + hole.xModel * pxPerUnit;
    const isPrimary = Boolean(hole.primaryLabel);

    ctx.beginPath();
    ctx.moveTo(xPx, 4);
    ctx.lineTo(xPx, isPrimary ? 48 : 30);
    ctx.strokeStyle =
      hole.primaryLabel === 'O'
        ? '#b45309'
        : hole.primaryLabel === 'C'
          ? '#0369a1'
          : isPrimary
            ? '#0f172a'
            : '#475569';
    ctx.lineWidth = isPrimary ? 4.5 : 2.2;
    ctx.stroke();

    if (hole.primaryLabel) {
      const boxW = 46;
      const boxH = 52;
      const boxY = 52;
      ctx.fillStyle =
        hole.primaryLabel === 'O'
          ? '#fef3c7'
          : hole.primaryLabel === 'C'
            ? '#e0f2fe'
            : '#e2e8f0';
      ctx.strokeStyle =
        hole.primaryLabel === 'O'
          ? '#d97706'
          : hole.primaryLabel === 'C'
            ? '#0284c7'
            : '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(xPx - boxW / 2, boxY, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 40px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle =
        hole.primaryLabel === 'O'
          ? '#b45309'
          : hole.primaryLabel === 'C'
            ? '#0369a1'
            : '#0f172a';
      ctx.fillText(hole.primaryLabel, xPx, boxY + boxH / 2 + 1);
    } else {
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#475569';
      ctx.fillText(`${Math.abs(hole.index)}`, xPx, canvas.height - 13);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.7)');
  grad.addColorStop(0.5, 'rgba(2, 6, 23, 0.32)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStippleBumpTexture(size = 128, repeat = 3): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  let seed = 1337;
  for (let i = 0; i < size * size; i++) {
    seed = (seed * 16807) % 2147483647;
    const v = 96 + (seed % 110);
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

function createTurnedBrassBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 0; y < 256; y += 2) {
    const shade = 112 + Math.round(Math.sin(y * 0.55) * 18 + ((y * 37) % 19));
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 128, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createHardwoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c3317';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 10 + Math.cos(y * 0.31) * 5;
    const r = Math.min(255, Math.max(0, 92 + wave));
    const g = Math.min(255, Math.max(0, 50 + wave * 0.6));
    const b = Math.min(255, Math.max(0, 24 + wave * 0.3));
    ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    ctx.fillRect(0, y, 256, 2);
  }

  ctx.fillStyle = 'rgba(30, 14, 5, 0.22)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 89) % 256;
    const y = (i * 53) % 256;
    const w = 24 + (i % 40);
    ctx.fillRect(x, y, w, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createBoxNameplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#b45309');
  grad.addColorStop(0.5, '#f59e0b');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 3;
  ctx.strokeRect(7, 7, 498, 82);

  [
    [17, 17],
    [495, 17],
    [17, 79],
    [495, 79],
  ].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#451a03';
    ctx.fill();
  });

  ctx.fillStyle = '#1c0f02';
  ctx.font = '800 27px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HỘP QUẢ NẶNG THÍ NGHIỆM', 256, 37);

  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText('6 × 100g · BỘ CÂN BẰNG MÔMEN', 256, 67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createFoamDeckTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 512, 384);

  for (let i = 0; i < 2000; i++) {
    const x = (i * 113) % 512;
    const y = (i * 227 + Math.floor(i / 11) * 17) % 384;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 492, 364);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createWeightBandTexture(
  index: number,
  bandHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bandHex;
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 0, 256, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(0, 60, 256, 4);

  [64, 192].forEach((cx) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(cx - 28, 10, 56, 44, 9);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${index + 1}`, cx, 33);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Build the Laboratory Stand (P02) & Pivot Axle Assembly (P03)
 */
export function buildLaboratoryStand(
  isSoftwareGl: boolean,
  _maxAnisotropy: number = 8,
): THREE.Group {
  const standGroup = new THREE.Group();
  standGroup.name = 'LaboratoryStand_P02';

  const ironBump = createStippleBumpTexture(128, 4);

  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.35,
    bumpMap: ironBump,
    bumpScale: 0.001,
  });
  castIronMat.userData.ownsTexture = true;

  const rubberFootMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.94,
    metalness: 0.05,
  });

  const chromeRodMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.14,
    metalness: 0.94,
    envMapIntensity: 1.35,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.88,
    envMapIntensity: 1.25,
  });

  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.72,
  });

  const baseShape = new THREE.Shape();
  const bw = 0.22;
  const bd = 0.15;
  baseShape.moveTo(-bw, -bd);
  baseShape.lineTo(bw, -bd);
  baseShape.lineTo(bw * 0.82, bd);
  baseShape.lineTo(-bw * 0.82, bd);
  baseShape.closePath();

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, castIronMat);
  baseMesh.position.set(0, 0.006, -0.055);
  baseMesh.castShadow = !isSoftwareGl;
  baseMesh.receiveShadow = !isSoftwareGl;
  standGroup.add(baseMesh);

  const footGeo = new THREE.CylinderGeometry(0.018, 0.021, 0.008, 16);
  const footOffsets = [
    [-0.17, 0.004, -0.17],
    [0.17, 0.004, -0.17],
    [-0.14, 0.004, 0.06],
    [0.14, 0.004, 0.06],
  ];
  footOffsets.forEach(([fx, fy, fz]) => {
    const foot = new THREE.Mesh(footGeo, rubberFootMat);
    foot.position.set(fx, fy, fz);
    standGroup.add(foot);
  });

  const collarGeo = new THREE.CylinderGeometry(0.028, 0.036, 0.045, 24);
  const collarMesh = new THREE.Mesh(collarGeo, darkAnodizedMat);
  collarMesh.position.set(0, 0.045, -0.055);
  collarMesh.castShadow = !isSoftwareGl;
  standGroup.add(collarMesh);

  const ringGeo = new THREE.CylinderGeometry(0.031, 0.031, 0.01, 24);
  const ringMesh = new THREE.Mesh(ringGeo, brassMat);
  ringMesh.position.set(0, 0.068, -0.055);
  standGroup.add(ringMesh);

  const postHeight = MODEL_DIMENSIONS.standPostHeight;
  const postGeo = new THREE.CylinderGeometry(0.014, 0.014, postHeight, 24);
  const postMesh = new THREE.Mesh(postGeo, chromeRodMat);
  postMesh.position.set(0, postHeight / 2 + 0.03, -0.055);
  postMesh.castShadow = !isSoftwareGl;
  standGroup.add(postMesh);

  const capGeo = new THREE.SphereGeometry(0.015, 20, 12);
  const capMesh = new THREE.Mesh(capGeo, brassMat);
  capMesh.position.set(0, postHeight + 0.03, -0.055);
  standGroup.add(capMesh);

  const pivotY = MODEL_DIMENSIONS.pivotHeightY;
  const clampShape = createRoundedRectShape(0.054, 0.054, 0.006);
  const clampGeo = new THREE.ExtrudeGeometry(clampShape, {
    depth: 0.054,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  clampGeo.translate(0, 0, -0.027);
  const clampMesh = new THREE.Mesh(clampGeo, darkAnodizedMat);
  clampMesh.position.set(0, pivotY, -0.048);
  clampMesh.castShadow = !isSoftwareGl;
  standGroup.add(clampMesh);

  const screwStemGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.03, 16);
  screwStemGeo.rotateX(Math.PI / 2);
  const screwStem = new THREE.Mesh(screwStemGeo, chromeRodMat);
  screwStem.position.set(0, pivotY, -0.085);
  standGroup.add(screwStem);

  const knobGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.013, 20);
  knobGeo.rotateX(Math.PI / 2);
  const knobMesh = new THREE.Mesh(knobGeo, brassMat);
  knobMesh.position.set(0, pivotY, -0.102);
  standGroup.add(knobMesh);

  const axleGeo = new THREE.CylinderGeometry(0.0058, 0.0058, 0.075, 24);
  axleGeo.rotateX(Math.PI / 2);
  const axleMesh = new THREE.Mesh(axleGeo, chromeRodMat);
  axleMesh.position.set(0, pivotY, -0.012);
  standGroup.add(axleMesh);

  const washerGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.0025, 24);
  washerGeo.rotateX(Math.PI / 2);
  const washerMesh = new THREE.Mesh(washerGeo, chromeRodMat);
  washerMesh.position.set(0, pivotY, 0.0125);
  standGroup.add(washerMesh);

  const frontNutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.007, 6);
  frontNutGeo.rotateX(Math.PI / 2);
  const frontNut = new THREE.Mesh(frontNutGeo, brassMat);
  frontNut.position.set(0, pivotY, 0.017);
  standGroup.add(frontNut);

  standGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.momentSubPart = 'stand-beam';
    }
  });

  return standGroup;
}

/**
 * Build the Rigid Perforated Plastic Beam (P01) with 17 equidistant through-holes (P05)
 */
export function buildPerforatedBeam(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): BeamBuildResult {
  const beamGroup = new THREE.Group();
  beamGroup.name = 'PerforatedPlasticBeam_P01';
  beamGroup.position.set(0, MODEL_DIMENSIONS.pivotHeightY, 0);

  const length = MODEL_DIMENSIONS.beamLength;
  const halfL = length / 2;
  const height = MODEL_DIMENSIONS.beamWidth;
  const halfH = height / 2;
  const depth = MODEL_DIMENSIONS.beamThickness;
  const cornerR = 0.012;

  const beamShape = new THREE.Shape();
  beamShape.moveTo(-halfL + cornerR, -halfH);
  beamShape.lineTo(halfL - cornerR, -halfH);
  beamShape.quadraticCurveTo(halfL, -halfH, halfL, -halfH + cornerR);
  beamShape.lineTo(halfL, halfH - cornerR);
  beamShape.quadraticCurveTo(halfL, halfH, halfL - cornerR, halfH);
  beamShape.lineTo(-halfL + cornerR, halfH);
  beamShape.quadraticCurveTo(-halfL, halfH, -halfL, halfH - cornerR);
  beamShape.lineTo(-halfL, -halfH + cornerR);
  beamShape.quadraticCurveTo(-halfL, -halfH, -halfL + cornerR, -halfH);

  BEAM_HOLES.forEach((h) => {
    const holePath = new THREE.Path();
    holePath.absarc(
      h.xModel,
      h.index === 0 ? 0 : -0.004,
      MODEL_DIMENSIONS.holeRadius,
      0,
      Math.PI * 2,
      false,
    );
    beamShape.holes.push(holePath);
  });

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 3,
    curveSegments: 24,
  };

  const beamGeo = new THREE.ExtrudeGeometry(beamShape, extrudeSettings);
  beamGeo.translate(0, 0, -depth / 2);

  const beamPlasticMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.05,
  });

  const beamMesh = new THREE.Mesh(beamGeo, beamPlasticMat);
  beamMesh.castShadow = !isSoftwareGl;
  beamMesh.receiveShadow = !isSoftwareGl;
  beamMesh.userData.momentSubPart = 'stand-beam';
  beamGroup.add(beamMesh);

  const scaleTex = createBeamScaleTexture(maxAnisotropy);
  const scalePlaneGeo = new THREE.PlaneGeometry(length * 0.96, height * 0.39);
  const scalePlaneMat = new THREE.MeshStandardMaterial({
    map: scaleTex,
    roughness: 0.35,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  scalePlaneMat.userData.ownsTexture = true;
  const frontScaleMesh = new THREE.Mesh(scalePlaneGeo, scalePlaneMat);
  frontScaleMesh.position.set(0, halfH * 0.49, depth / 2 + 0.0023);
  frontScaleMesh.userData.momentSubPart = 'stand-beam';
  beamGroup.add(frontScaleMesh);

  const beamDragTargets: THREE.Object3D[] = [beamMesh, frontScaleMesh];

  const primaryEyeletMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.22,
    metalness: 0.88,
  });
  const secondaryEyeletMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.32,
    metalness: 0.78,
  });
  const pivotEyeletMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.2,
    metalness: 0.9,
  });

  const eyeletGeo = new THREE.TorusGeometry(
    MODEL_DIMENSIONS.holeRadius + 0.0012,
    0.0016,
    12,
    24,
  );
  const highlightRingGeo = new THREE.RingGeometry(
    MODEL_DIMENSIONS.holeRadius + 0.002,
    MODEL_DIMENSIONS.holeRadius + 0.0095,
    28,
  );
  const hitTargetGeo = new THREE.SphereGeometry(MODEL_DIMENSIONS.holeSpacing * 0.48, 10, 10);
  const hitTargetMat = new THREE.MeshBasicMaterial({ visible: false });

  const holeTargets = new Map<string, THREE.Mesh>();
  const holeHighlightRings = new Map<string, THREE.Mesh>();

  BEAM_HOLES.forEach((h) => {
    const holeY = h.index === 0 ? 0 : -0.004;
    const mat =
      h.primaryLabel === 'O'
        ? pivotEyeletMat
        : h.primaryLabel
          ? primaryEyeletMat
          : secondaryEyeletMat;

    const frontEyelet = new THREE.Mesh(eyeletGeo, mat);
    frontEyelet.position.set(h.xModel, holeY, depth / 2 + 0.0016);
    frontEyelet.userData.momentSubPart = 'stand-beam';
    beamGroup.add(frontEyelet);

    const backEyelet = new THREE.Mesh(eyeletGeo, mat);
    backEyelet.position.set(h.xModel, holeY, -depth / 2 - 0.0016);
    backEyelet.userData.momentSubPart = 'stand-beam';
    beamGroup.add(backEyelet);

    const ringMat = new THREE.MeshBasicMaterial({
      color: h.primaryLabel === 'O' ? 0x38bdf8 : 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthTest: false,
    });
    const highlightRing = new THREE.Mesh(highlightRingGeo, ringMat);
    highlightRing.position.set(h.xModel, holeY, depth / 2 + 0.0042);
    highlightRing.renderOrder = 20;
    highlightRing.userData.nonPickable = true;
    highlightRing.userData.isVisualEffect = true;
    beamGroup.add(highlightRing);
    holeHighlightRings.set(h.id, highlightRing);

    const hitMesh = new THREE.Mesh(hitTargetGeo, hitTargetMat);
    hitMesh.position.set(h.xModel, holeY, 0);
    hitMesh.userData = {
      momentSubPart: 'beam-hole',
      holeId: h.id,
      nonPickable: true,
    };
    beamGroup.add(hitMesh);
    holeTargets.set(h.id, hitMesh);
  });

  return {
    beamGroup,
    beamDragTargets,
    holeTargets,
    holeHighlightRings,
  };
}

/**
 * Build the Realistic Openable/Closable & Movable Hinged 2x3 Weight Storage Box
 * Centered at (0, 0, 0) in local box space so OpenLab's 'base-center' bench placement works cleanly.
 */
export function buildWeightBox(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): WeightBoxBuildResult {
  const boxGroup = new THREE.Group();
  boxGroup.name = 'HingedWeightBox';
  boxGroup.position.set(0, 0, 0);

  const {
    width,
    depth,
    baseHeight,
    lidHeight,
    wallThickness,
    wellFloorY,
    slotCoords,
  } = WEIGHT_BOX_LAYOUT;

  const woodTex = createHardwoodTexture(maxAnisotropy);
  const foamColorTex = createFoamDeckTexture(maxAnisotropy);
  const foamBump = createStippleBumpTexture(128, 3);
  const nameplateTex = createBoxNameplateTexture(maxAnisotropy);

  const hardwoodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.3,
    metalness: 0.06,
    envMapIntensity: 1.15,
  });
  hardwoodMat.userData.ownsTexture = true;

  const foamMat = new THREE.MeshStandardMaterial({
    map: foamColorTex,
    bumpMap: foamBump,
    bumpScale: 0.0008,
    roughness: 0.92,
    metalness: 0.02,
  });
  foamMat.userData.ownsTexture = true;

  const wellInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.95,
    metalness: 0.04,
  });

  const brassHardwareMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.2,
    metalness: 0.9,
    envMapIntensity: 1.3,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.2,
  });

  const rubberFootMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.94,
    metalness: 0.04,
  });

  const boxHitTargets: THREE.Object3D[] = [];
  const tagBoxPart = (obj: THREE.Object3D, isLidOrLatch: boolean) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.momentSubPart = isLidOrLatch ? 'box-lid' : 'box-body';
      }
    });
    boxHitTargets.push(obj);
  };

  // 1. Four Anti-Slip Rubber Corner Feet
  const footGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.004, 16);
  const fx = width / 2 - 0.02;
  const fz = depth / 2 - 0.02;
  [
    [-fx, 0.002, -fz],
    [fx, 0.002, -fz],
    [-fx, 0.002, fz],
    [fx, 0.002, fz],
  ].forEach(([x, y, z]) => {
    const foot = new THREE.Mesh(footGeo, rubberFootMat);
    foot.position.set(x, y, z);
    foot.userData.momentSubPart = 'box-body';
    boxGroup.add(foot);
  });

  // 2. Hardwood Lower Box Shell
  const floorThickness = 0.008;
  const baseFloorShape = createRoundedRectShape(width, depth, 0.01);
  const baseFloorGeo = new THREE.ExtrudeGeometry(baseFloorShape, {
    depth: floorThickness,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  baseFloorGeo.rotateX(-Math.PI / 2);
  const baseFloorMesh = new THREE.Mesh(baseFloorGeo, hardwoodMat);
  baseFloorMesh.position.set(0, 0.004, 0);
  baseFloorMesh.castShadow = !isSoftwareGl;
  baseFloorMesh.receiveShadow = !isSoftwareGl;
  boxGroup.add(baseFloorMesh);
  tagBoxPart(baseFloorMesh, false);

  const wallOuterShape = createRoundedRectShape(width, depth, 0.01);
  const innerHolePath = createRoundedRectShape(
    width - wallThickness * 2,
    depth - wallThickness * 2,
    0.005,
  );
  wallOuterShape.holes.push(innerHolePath);

  const wallHeight = baseHeight - 0.008;
  const wallGeo = new THREE.ExtrudeGeometry(wallOuterShape, {
    depth: wallHeight,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: 0.0018,
    bevelSegments: 2,
  });
  wallGeo.rotateX(-Math.PI / 2);
  const wallMesh = new THREE.Mesh(wallGeo, hardwoodMat);
  wallMesh.position.set(0, 0.008, 0);
  wallMesh.castShadow = !isSoftwareGl;
  wallMesh.receiveShadow = !isSoftwareGl;
  boxGroup.add(wallMesh);
  tagBoxPart(wallMesh, false);

  // 3. Matte Charcoal EVA Foam Insert with 6 Cylindrical Wells
  const foamW = width - wallThickness * 2 - 0.002;
  const foamD = depth - wallThickness * 2 - 0.002;
  const foamTopY = baseHeight - 0.007;
  const foamThickness = foamTopY - wellFloorY;

  const foamShape = createRoundedRectShape(foamW, foamD, 0.004);
  slotCoords.forEach((slot) => {
    const hole = new THREE.Path();
    hole.absarc(slot.x, -slot.z, 0.0285, 0, Math.PI * 2, false);
    foamShape.holes.push(hole);
  });

  const foamGeo = new THREE.ExtrudeGeometry(foamShape, {
    depth: foamThickness,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.001,
    bevelSegments: 2,
    curveSegments: 24,
  });
  foamGeo.rotateX(-Math.PI / 2);
  const foamMesh = new THREE.Mesh(foamGeo, foamMat);
  foamMesh.position.set(0, wellFloorY, 0);
  foamMesh.receiveShadow = !isSoftwareGl;
  boxGroup.add(foamMesh);
  tagBoxPart(foamMesh, false);

  const wellCupGeo = new THREE.CylinderGeometry(0.0285, 0.0285, 0.002, 24);
  const wellRimGeo = new THREE.TorusGeometry(0.029, 0.0012, 10, 28);
  wellRimGeo.rotateX(Math.PI / 2);
  const centerBoreGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.006, 16);

  slotCoords.forEach((slot, idx) => {
    const lx = slot.x;
    const lz = slot.z;

    const cup = new THREE.Mesh(wellCupGeo, wellInteriorMat);
    cup.position.set(lx, wellFloorY - 0.001, lz);
    cup.userData.momentSubPart = 'box-body';
    boxGroup.add(cup);

    const bore = new THREE.Mesh(centerBoreGeo, rubberFootMat);
    bore.position.set(lx, wellFloorY - 0.003, lz);
    bore.userData.momentSubPart = 'box-body';
    boxGroup.add(bore);

    const rim = new THREE.Mesh(wellRimGeo, darkTrimMat);
    rim.position.set(lx, foamTopY + 0.001, lz);
    rim.userData.momentSubPart = 'box-body';
    boxGroup.add(rim);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 96;
    labelCanvas.height = 36;
    const lctx = labelCanvas.getContext('2d')!;
    lctx.fillStyle = '#141923';
    lctx.fillRect(0, 0, 96, 36);
    lctx.fillStyle = '#94a3b8';
    lctx.font = '700 22px "JetBrains Mono", monospace';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText(`#${idx + 1}`, 48, 18);
    const lTex = new THREE.CanvasTexture(labelCanvas);
    lTex.colorSpace = THREE.SRGBColorSpace;
    lTex.anisotropy = Math.min(4, maxAnisotropy);
    const lMat = new THREE.MeshBasicMaterial({
      map: lTex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    lMat.userData.ownsTexture = true;
    const labelPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.009), lMat);
    labelPlane.rotation.x = -Math.PI / 2;
    labelPlane.position.set(lx, foamTopY + 0.0018, lz + 0.0345);
    labelPlane.userData.momentSubPart = 'box-body';
    boxGroup.add(labelPlane);
  });

  // 4. Lower Front Brass Catch Stud
  const catchPlateGeo = new THREE.BoxGeometry(0.032, 0.016, 0.004);
  const catchPlate = new THREE.Mesh(catchPlateGeo, brassHardwareMat);
  catchPlate.position.set(0, baseHeight - 0.014, depth / 2 + 0.002);
  boxGroup.add(catchPlate);
  tagBoxPart(catchPlate, false);

  const catchStudGeo = new THREE.CylinderGeometry(0.0035, 0.0035, 0.007, 14);
  catchStudGeo.rotateX(Math.PI / 2);
  const catchStud = new THREE.Mesh(catchStudGeo, brassHardwareMat);
  catchStud.position.set(0, baseHeight - 0.014, depth / 2 + 0.006);
  catchStud.userData.momentSubPart = 'box-body';
  boxGroup.add(catchStud);

  // 5. Two Brushed Brass Rear Barrel Hinges
  const hingeZ = -depth / 2;
  const hingeOffsetsX = [-width * 0.28, width * 0.28];
  const hingeLeafGeo = new THREE.BoxGeometry(0.028, 0.014, 0.003);
  const hingeBarrelGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 0.03, 16);
  hingeBarrelGeo.rotateZ(Math.PI / 2);

  hingeOffsetsX.forEach((hx) => {
    const lowerLeaf = new THREE.Mesh(hingeLeafGeo, brassHardwareMat);
    lowerLeaf.position.set(hx, baseHeight - 0.008, hingeZ - 0.0018);
    lowerLeaf.userData.momentSubPart = 'box-body';
    boxGroup.add(lowerLeaf);

    const barrel = new THREE.Mesh(hingeBarrelGeo, brassHardwareMat);
    barrel.position.set(hx, baseHeight, hingeZ - 0.002);
    barrel.userData.momentSubPart = 'box-body';
    boxGroup.add(barrel);
  });

  // 6. Hinged Lid Pivot Group
  const lidPivot = new THREE.Group();
  lidPivot.name = 'WeightBoxLidPivot';
  lidPivot.position.set(0, baseHeight, hingeZ);
  boxGroup.add(lidPivot);

  const lidCenterZ = depth / 2;

  const lidFrameShape = createRoundedRectShape(width, depth, 0.01);
  const lidInnerWallHole = createRoundedRectShape(
    width - wallThickness * 2,
    depth - wallThickness * 2,
    0.005,
  );
  lidFrameShape.holes.push(lidInnerWallHole);

  const lidWallGeo = new THREE.ExtrudeGeometry(lidFrameShape, {
    depth: lidHeight - 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: 0.0018,
    bevelSegments: 2,
  });
  lidWallGeo.rotateX(-Math.PI / 2);
  const lidWallMesh = new THREE.Mesh(lidWallGeo, hardwoodMat);
  lidWallMesh.position.set(0, 0.001, lidCenterZ);
  lidWallMesh.castShadow = !isSoftwareGl;
  lidPivot.add(lidWallMesh);
  tagBoxPart(lidWallMesh, true);

  const topBezelShape = createRoundedRectShape(width, depth, 0.01);
  const winW = width - 0.048;
  const winD = depth - 0.048;
  const windowCutout = createRoundedRectShape(winW, winD, 0.006);
  topBezelShape.holes.push(windowCutout);

  const topBezelGeo = new THREE.ExtrudeGeometry(topBezelShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0018,
    bevelSize: 0.0018,
    bevelSegments: 2,
  });
  topBezelGeo.rotateX(-Math.PI / 2);
  const topBezelMesh = new THREE.Mesh(topBezelGeo, hardwoodMat);
  topBezelMesh.position.set(0, lidHeight - 0.008, lidCenterZ);
  topBezelMesh.castShadow = !isSoftwareGl;
  lidPivot.add(topBezelMesh);
  tagBoxPart(topBezelMesh, true);

  // Fast single-pass optical acrylic window (zero extra transmission render pass -> locked 60 FPS!)
  const acrylicMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.06,
    metalness: 0.12,
    transparent: true,
    opacity: 0.22,
    envMapIntensity: 1.8,
    depthWrite: false,
  });
  const acrylicGeo = new THREE.BoxGeometry(winW + 0.004, 0.003, winD + 0.004);
  const acrylicMesh = new THREE.Mesh(acrylicGeo, acrylicMat);
  acrylicMesh.position.set(0, lidHeight - 0.0045, lidCenterZ);
  acrylicMesh.renderOrder = 12;
  lidPivot.add(acrylicMesh);
  tagBoxPart(acrylicMesh, true);

  hingeOffsetsX.forEach((hx) => {
    const upperLeaf = new THREE.Mesh(hingeLeafGeo, brassHardwareMat);
    upperLeaf.position.set(hx, 0.008, -0.0018);
    upperLeaf.userData.momentSubPart = 'box-lid';
    lidPivot.add(upperLeaf);
  });

  const plateGeo = new THREE.BoxGeometry(0.115, 0.022, 0.0028);
  const plateMat = new THREE.MeshStandardMaterial({
    map: nameplateTex,
    roughness: 0.28,
    metalness: 0.72,
  });
  plateMat.userData.ownsTexture = true;
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0, lidHeight * 0.56, depth + 0.0018);
  lidPivot.add(plateMesh);
  tagBoxPart(plateMesh, true);

  // 7. Articulated Front Brass Toggle Latch
  const latchPivot = new THREE.Group();
  latchPivot.name = 'WeightBoxFrontLatchPivot';
  latchPivot.position.set(0, 0.004, depth + 0.003);
  lidPivot.add(latchPivot);

  const claspBodyGeo = new THREE.BoxGeometry(0.026, 0.024, 0.004);
  const claspBody = new THREE.Mesh(claspBodyGeo, brassHardwareMat);
  claspBody.position.set(0, -0.009, 0.002);
  latchPivot.add(claspBody);
  tagBoxPart(claspBody, true);

  const claspLipGeo = new THREE.BoxGeometry(0.026, 0.004, 0.009);
  const claspLip = new THREE.Mesh(claspLipGeo, brassHardwareMat);
  claspLip.position.set(0, -0.02, 0.0045);
  latchPivot.add(claspLip);
  tagBoxPart(claspLip, true);

  return {
    boxGroup,
    lidPivot,
    latchPivot,
    boxHitTargets,
  };
}

/**
 * Build a Hooked Slotted Weight (P04 & P06) — crisp PBR with turned-brass bump & #1..#6 badge
 */
export function buildHookedWeightMesh(
  weightId: string,
  index: number,
  isSoftwareGl: boolean,
  maxAnisotropy: number = 8,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Weight_${weightId}`;

  const radius = MODEL_DIMENSIONS.weightDiameter * 0.46;
  const bodyH = MODEL_DIMENSIONS.weightHeight * 0.72;

  const turnedBump = createTurnedBrassBumpTexture(maxAnisotropy);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.2,
    metalness: 0.88,
    envMapIntensity: 1.35,
    bumpMap: turnedBump,
    bumpScale: 0.00045,
  });
  brassMat.userData.ownsTexture = true;

  const bandColors = ['#0284c7', '#059669', '#d97706', '#7c3aed', '#e11d48', '#0d9488'];
  const bandTex = createWeightBandTexture(
    index,
    bandColors[index % bandColors.length],
    maxAnisotropy,
  );
  const bandMat = new THREE.MeshStandardMaterial({
    map: bandTex,
    roughness: 0.42,
    metalness: 0.18,
  });
  bandMat.userData.ownsTexture = true;

  const steelHookMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.15,
    metalness: 0.94,
    envMapIntensity: 1.3,
  });

  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.005, -0.008),
    new THREE.Vector3(0, 0.004, -0.004),
    new THREE.Vector3(0, 0.005, 0.002),
    new THREE.Vector3(0, -0.002, 0.008),
    new THREE.Vector3(0, -0.014, 0.002),
    new THREE.Vector3(0, -0.024, 0),
  ]);
  const hookGeo = new THREE.TubeGeometry(hookCurve, 24, 0.0022, 10, false);
  const hookMesh = new THREE.Mesh(hookGeo, steelHookMat);
  group.add(hookMesh);

  const collarGeo = new THREE.CylinderGeometry(0.0065, 0.0085, 0.007, 24);
  const collarMesh = new THREE.Mesh(collarGeo, steelHookMat);
  collarMesh.position.set(0, -0.026, 0);
  group.add(collarMesh);

  const lathePoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.85, 0),
    new THREE.Vector2(radius, 0.003),
    new THREE.Vector2(radius, bodyH * 0.39),
    new THREE.Vector2(radius * 0.88, bodyH * 0.43),
    new THREE.Vector2(radius * 0.88, bodyH * 0.57),
    new THREE.Vector2(radius, bodyH * 0.61),
    new THREE.Vector2(radius, bodyH - 0.003),
    new THREE.Vector2(radius * 0.85, bodyH),
    new THREE.Vector2(0, bodyH),
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePoints, 36);
  const bodyTopY = -0.029;
  const bodyMesh = new THREE.Mesh(bodyGeo, brassMat);
  bodyMesh.position.set(0, bodyTopY - bodyH, 0);
  bodyMesh.castShadow = !isSoftwareGl;
  bodyMesh.receiveShadow = !isSoftwareGl;
  group.add(bodyMesh);

  const bandGeo = new THREE.CylinderGeometry(
    radius * 0.92,
    radius * 0.92,
    bodyH * 0.16,
    28,
  );
  bandGeo.rotateY(Math.PI / 2);
  const bandMesh = new THREE.Mesh(bandGeo, bandMat);
  bandMesh.position.set(0, bodyTopY - bodyH * 0.5, 0);
  group.add(bandMesh);

  const bottomY = bodyTopY - bodyH;
  const bottomLoopGeo = new THREE.TorusGeometry(0.0055, 0.0018, 10, 20);
  const bottomLoop = new THREE.Mesh(bottomLoopGeo, steelHookMat);
  bottomLoop.position.set(0, bottomY - 0.005, 0);
  group.add(bottomLoop);

  const hitGeo = new THREE.CylinderGeometry(radius * 1.25, radius * 1.25, 0.09, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.set(0, -0.044, 0);
  hitMesh.userData.momentWeightHitProxy = true;
  group.add(hitMesh);

  group.userData.momentSubPart = 'weight-item';
  group.userData.momentWeightId = weightId;

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.momentSubPart = 'weight-item';
      child.userData.momentWeightId = weightId;
    }
  });

  return group;
}

/**
 * Contact shadow disc for stand or box (tagged contact_shadow so raycaster ignores it)
 */
function buildMomentContactShadow(w: number, d: number): THREE.Mesh {
  const contactShadowTex = createContactShadowTexture();
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mat.userData.ownsTexture = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'contact_shadow';
  mesh.userData.nonPickable = true;
  return mesh;
}

/**
 * Build split Asset 1: Giá đỡ (thí nghiệm momen lực) (`moment-torque-stand`)
 */
export function buildMomentStandBundle(
  isSoftwareGl: boolean,
  maxAnisotropy: number = 8,
): MomentStandBuiltBundle {
  const modelScaleRoot = new THREE.Group();
  modelScaleRoot.name = 'MomentStandScaleRoot';
  modelScaleRoot.scale.setScalar(MOMENLUC_WORLD_SCALE);

  const shadow = buildMomentContactShadow(0.62, 0.44);
  shadow.position.set(0, 0.0015, -0.055);
  modelScaleRoot.add(shadow);

  const standGroup = buildLaboratoryStand(isSoftwareGl, maxAnisotropy);
  modelScaleRoot.add(standGroup);

  const { beamGroup, beamDragTargets, holeTargets, holeHighlightRings } =
    buildPerforatedBeam(isSoftwareGl, maxAnisotropy);
  modelScaleRoot.add(beamGroup);

  const vectorPool = createVectorOverlayPool();
  vectorPool.root.traverse((n) => {
    n.userData.nonPickable = true;
    n.userData.isVisualEffect = true;
  });
  modelScaleRoot.add(vectorPool.root);

  return {
    modelScaleRoot,
    standGroup,
    beamGroup,
    beamDragTargets,
    holeTargets,
    holeHighlightRings,
    vectorPool,
  };
}

/**
 * Build split Asset 2: Hộp quả nặng (có móc treo) (`moment-hooked-weight-box`)
 */
export function buildMomentWeightBoxBundle(
  isSoftwareGl: boolean,
  maxAnisotropy: number = 8,
): MomentWeightBoxBuiltBundle {
  const modelScaleRoot = new THREE.Group();
  modelScaleRoot.name = 'MomentWeightBoxScaleRoot';
  modelScaleRoot.scale.setScalar(MOMENLUC_WORLD_SCALE);

  const shadow = buildMomentContactShadow(0.36, 0.26);
  shadow.position.set(0, 0.0015, 0);
  modelScaleRoot.add(shadow);

  const { boxGroup, lidPivot, latchPivot, boxHitTargets } = buildWeightBox(
    isSoftwareGl,
    maxAnisotropy,
  );
  modelScaleRoot.add(boxGroup);

  const initialWeights = createInitialMomentWeights();
  const weightMeshes = new Map<string, THREE.Group>();
  initialWeights.forEach((w, idx) => {
    const wGroup = buildHookedWeightMesh(w.id, idx, isSoftwareGl, maxAnisotropy);
    const slot = WEIGHT_BOX_LAYOUT.slotCoords[idx] || WEIGHT_BOX_LAYOUT.slotCoords[0];
    wGroup.position.set(slot.x, WEIGHT_BOX_LAYOUT.weightRestPivotY, slot.z);
    modelScaleRoot.add(wGroup);
    weightMeshes.set(w.id, wGroup);
  });

  return {
    modelScaleRoot,
    boxGroup,
    lidPivot,
    latchPivot,
    boxHitTargets,
    weightMeshes,
  };
}
