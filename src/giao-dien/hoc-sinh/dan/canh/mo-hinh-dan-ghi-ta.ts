import * as THREE from 'three';
import { GUITAR_STRINGS, GuitarStringSpec } from '../du-lieu/dan-ghi-ta';
import {
  createContactShadowTexture,
  createHeadstockFaceTexture,
  createOakFloorTexture,
  createRosewoodTexture,
  createRosetteTexture,
  createSoundholeLabelTexture,
  createSpruceTopTexture,
  createStringBadgeTexture,
  createWoundStringTextures,
} from './van';

export interface AnimatedStringRig {
  spec: GuitarStringSpec;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  auraMesh: THREE.Mesh;
  auraMaterial: THREE.MeshBasicMaterial;
  hitbox: THREE.Mesh;
  badgeMesh: THREE.Mesh;
  badgeIdleTex: THREE.CanvasTexture;
  badgeActiveTex: THREE.CanvasTexture;
  /** Static geometry params for zero-GC standing wave updates */
  yStart: number;
  yEnd: number;
  xStart: number;
  xEnd: number;
  zStart: number;
  zEnd: number;
  radius: number;
  segments: number;
  radialSegments: number;
  /** Dynamic oscillation state */
  amplitude: number;
  phase: number;
  elapsedSincePluck: number;
  isVibrating: boolean;
  isHovered: boolean;
}

export interface GuitarSceneAssembly {
  root: THREE.Group;
  guitarGroup: THREE.Group;
  stringRigs: AnimatedStringRig[];
  hitboxes: THREE.Mesh[];
  pluckString: (stringId: number, force: number) => void;
  setHoveredString: (stringId: number | null) => void;
  updateStrings: (dt: number) => boolean;
  dispose: () => void;
}

const STRING_SEGMENTS = 56;
const STRING_RADIAL = 8;

/**
 * Builds the crisp classic dreadnought/OM acoustic guitar body contour matching the reference photo:
 * squared-yet-smooth shoulders, defined waist, generous balanced lower bout.
 * Soundhole sits centered at (0, 0).
 */
function createGuitarBodyShape(scaleOffset = 1): THREE.Shape {
  const s = new THREE.Shape();
  const k = scaleOffset;
  s.moveTo(0, 0.44 * k);
  // Broad classic dreadnought upper bout shoulder
  s.bezierCurveTo(0.28 * k, 0.44 * k, 0.405 * k, 0.36 * k, 0.405 * k, 0.20 * k);
  // Crisp tapered waist
  s.bezierCurveTo(0.405 * k, 0.08 * k, 0.32 * k, 0.02 * k, 0.325 * k, -0.05 * k);
  // Full sweeping lower bout
  s.bezierCurveTo(0.335 * k, -0.15 * k, 0.525 * k, -0.24 * k, 0.525 * k, -0.47 * k);
  // Rounded lower bottom curve
  s.bezierCurveTo(0.525 * k, -0.71 * k, 0.32 * k, -0.83 * k, 0, -0.83 * k);
  // Mirror left half symmetrically
  s.bezierCurveTo(-0.32 * k, -0.83 * k, -0.525 * k, -0.71 * k, -0.525 * k, -0.47 * k);
  s.bezierCurveTo(-0.525 * k, -0.24 * k, -0.335 * k, -0.15 * k, -0.325 * k, -0.05 * k);
  s.bezierCurveTo(-0.32 * k, 0.02 * k, -0.405 * k, 0.08 * k, -0.405 * k, 0.20 * k);
  s.bezierCurveTo(-0.405 * k, 0.36 * k, -0.28 * k, 0.44 * k, 0, 0.44 * k);
  return s;
}

/** Sleek classic jet-black teardrop pickguard matching the reference acoustic guitar */
function createPickguardShape(): THREE.Shape {
  const p = new THREE.Shape();
  // Starts near top-right of rosette, curves smoothly outward and down into classic teardrop lobe
  p.moveTo(0.118, 0.168);
  p.bezierCurveTo(0.22, 0.155, 0.285, 0.065, 0.325, -0.06);
  p.bezierCurveTo(0.375, -0.21, 0.365, -0.36, 0.24, -0.385);
  p.bezierCurveTo(0.155, -0.398, 0.135, -0.295, 0.148, -0.205);
  // Concave inner arc hugging the circular rosette cleanly
  p.bezierCurveTo(0.195, -0.115, 0.205, 0.045, 0.118, 0.168);
  return p;
}

/** Builds a dynamic cylinder tube BufferGeometry for a guitar string */
function createStringTubeGeometry(
  xStart: number,
  yStart: number,
  zStart: number,
  xEnd: number,
  yEnd: number,
  zEnd: number,
  radius: number,
  segments: number,
  radialSegments: number,
): THREE.BufferGeometry {
  const ringVerts = radialSegments + 1;
  const vertexCount = (segments + 1) * ringVerts;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const cx = xStart + (xEnd - xStart) * t;
    const cy = yStart + (yEnd - yStart) * t;
    const cz = zStart + (zEnd - zStart) * t;

    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * ringVerts + j;
      const angle = (j / radialSegments) * Math.PI * 2;
      const nx = Math.cos(angle);
      const nz = Math.sin(angle);

      positions[idx * 3] = cx + nx * radius;
      positions[idx * 3 + 1] = cy;
      positions[idx * 3 + 2] = cz + nz * radius;

      normals[idx * 3] = nx;
      normals[idx * 3 + 1] = 0;
      normals[idx * 3 + 2] = nz;

      uvs[idx * 2] = j / radialSegments;
      uvs[idx * 2 + 1] = t;
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = (i + 1) * ringVerts + (j + 1);
      const d = i * ringVerts + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Updates an existing string tube geometry in-place with standing-wave displacement (zero allocations) */
function updateStringTubeVertices(
  rig: AnimatedStringRig,
  lateralDisplacementFn: (t: number) => number,
  depthDisplacementFn: (t: number) => number,
): void {
  const posAttr = rig.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const ringVerts = rig.radialSegments + 1;

  for (let i = 0; i <= rig.segments; i++) {
    const t = i / rig.segments;
    const dx = lateralDisplacementFn(t);
    const dz = depthDisplacementFn(t);
    const cx = rig.xStart + (rig.xEnd - rig.xStart) * t + dx;
    const cy = rig.yStart + (rig.yEnd - rig.yStart) * t;
    const cz = rig.zStart + (rig.zEnd - rig.zStart) * t + dz;

    for (let j = 0; j <= rig.radialSegments; j++) {
      const idx = (i * ringVerts + j) * 3;
      const angle = (j / rig.radialSegments) * Math.PI * 2;
      arr[idx] = cx + Math.cos(angle) * rig.radius;
      arr[idx + 1] = cy;
      arr[idx + 2] = cz + Math.sin(angle) * rig.radius;
    }
  }
  posAttr.needsUpdate = true;
}

/** Updates the soft standing-wave motion-blur envelope ribbon around a vibrating string */
function updateAuraRibbonVertices(rig: AnimatedStringRig, envelopeAmp: number): void {
  const posAttr = rig.auraMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const segs = rig.segments;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const cx = rig.xStart + (rig.xEnd - rig.xStart) * t;
    const cy = rig.yStart + (rig.yEnd - rig.yStart) * t;
    const cz = rig.zStart + (rig.zEnd - rig.zStart) * t - 0.001;
    const halfWidth = rig.radius * 1.1 + envelopeAmp * Math.sin(Math.PI * t) * 1.15;

    const leftIdx = i * 2 * 3;
    arr[leftIdx] = cx - halfWidth;
    arr[leftIdx + 1] = cy;
    arr[leftIdx + 2] = cz;

    const rightIdx = (i * 2 + 1) * 3;
    arr[rightIdx] = cx + halfWidth;
    arr[rightIdx + 1] = cy;
    arr[rightIdx + 2] = cz;
  }
  posAttr.needsUpdate = true;
}

function createAuraRibbonGeometry(
  xStart: number,
  yStart: number,
  zStart: number,
  xEnd: number,
  yEnd: number,
  zEnd: number,
  segments: number,
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const cx = xStart + (xEnd - xStart) * t;
    const cy = yStart + (yEnd - yStart) * t;
    const cz = zStart + (zEnd - zStart) * t;
    positions[i * 6] = cx;
    positions[i * 6 + 1] = cy;
    positions[i * 6 + 2] = cz;
    positions[i * 6 + 3] = cx;
    positions[i * 6 + 4] = cy;
    positions[i * 6 + 5] = cz;
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

export function buildGuitarScene(maxAnisotropy: number): GuitarSceneAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // --- 1. Procedural PBR Textures ---
  const spruceTex = createSpruceTopTexture(maxAnisotropy);
  track(spruceTex.map);
  track(spruceTex.bumpMap);

  const rosewoodTex = createRosewoodTexture(maxAnisotropy, 'rosewood');
  track(rosewoodTex.map);
  track(rosewoodTex.bumpMap);

  const mahoganyTex = createRosewoodTexture(maxAnisotropy, 'mahogany');
  track(mahoganyTex.map);
  track(mahoganyTex.bumpMap);

  const rosetteTex = track(createRosetteTexture(maxAnisotropy));
  const headstockFaceTex = track(createHeadstockFaceTexture(maxAnisotropy));
  const woundTex = createWoundStringTextures(maxAnisotropy);
  track(woundTex.bumpMap);
  track(woundTex.roughnessMap);
  track(woundTex.coilTintMap);

  const labelTex = track(createSoundholeLabelTexture(maxAnisotropy));
  const oakTex = createOakFloorTexture(maxAnisotropy);
  track(oakTex.map);
  track(oakTex.bumpMap);
  const contactShadowTex = track(createContactShadowTexture());

  // --- 2. Calm Warm-Neutral Music Studio Backdrop (zero glare, lets guitar silhouette pop) ---
  const roomGroup = new THREE.Group();
  root.add(roomGroup);

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: oakTex.map,
      bumpMap: oakTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.72,
      metalness: 0.0,
      envMapIntensity: 0.3,
    }),
  );
  const floorGeo = track(new THREE.PlaneGeometry(16, 16));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  roomGroup.add(floorMesh);

  // Calm muted stone-beige studio wall (non-glare contrast behind light spruce top)
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9d4cb,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.2,
    }),
  );
  const backWallGeo = track(new THREE.PlaneGeometry(16, 8));
  const backWall = new THREE.Mesh(backWallGeo, wallMat);
  backWall.position.set(0, 4, -1.7);
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  // Baseboard trim
  const baseboardGeo = track(new THREE.BoxGeometry(16, 0.14, 0.04));
  const baseboardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b8266,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );
  const baseboard = new THREE.Mesh(baseboardGeo, baseboardMat);
  baseboard.position.set(0, 0.07, -1.68);
  baseboard.receiveShadow = true;
  roomGroup.add(baseboard);

  // Architectural walnut acoustic slat panel behind the guitar stand
  const slatBackingGeo = track(new THREE.BoxGeometry(2.6, 3.3, 0.025));
  const slatBackingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22252b,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  const slatBacking = new THREE.Mesh(slatBackingGeo, slatBackingMat);
  slatBacking.position.set(0, 1.79, -1.67);
  slatBacking.receiveShadow = true;
  roomGroup.add(slatBacking);

  const slatCount = 24;
  const slatGeo = track(new THREE.BoxGeometry(0.068, 3.26, 0.032));
  const slatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9d7a56,
      roughness: 0.76,
      metalness: 0.0,
      envMapIntensity: 0.25,
    }),
  );
  const slatInstanced = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    const x = -1.2 + (i / (slatCount - 1)) * 2.4;
    dummy.position.set(x, 1.79, -1.65);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slatInstanced.setMatrixAt(i, dummy.matrix);
  }
  slatInstanced.instanceMatrix.needsUpdate = true;
  slatInstanced.computeBoundingSphere();
  slatInstanced.receiveShadow = true;
  roomGroup.add(slatInstanced);

  // Soft grounding contact shadow under stand
  const shadowPlaneGeo = track(new THREE.PlaneGeometry(1.6, 1.5));
  const shadowPlaneMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.005, -0.08);
  roomGroup.add(contactShadow);

  // --- 3. Matte-Charcoal Steel & Rubber A-Frame Guitar Stand ---
  const standGroup = new THREE.Group();
  root.add(standGroup);

  const standSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2026,
      roughness: 0.52,
      metalness: 0.65,
    }),
  );
  const standRubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x121316,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );

  const legGeo = track(new THREE.CylinderGeometry(0.017, 0.017, 0.92, 16));
  const legPairs: Array<[number, number, number, number, number]> = [
    [-0.25, 0.44, -0.05, 0.24, -0.14],
    [0.25, 0.44, -0.05, 0.24, 0.14],
    [-0.25, 0.44, -0.42, -0.34, -0.14],
    [0.25, 0.44, -0.42, -0.34, 0.14],
  ];
  for (const [x, y, z, rx, rz] of legPairs) {
    const leg = new THREE.Mesh(legGeo, standSteelMat);
    leg.position.set(x, y, z);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    standGroup.add(leg);
  }

  const footBarGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 16));
  const capGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 14));
  for (const side of [-1, 1]) {
    const footBar = new THREE.Mesh(footBarGeo, standSteelMat);
    footBar.rotation.x = Math.PI / 2;
    footBar.position.set(side * 0.31, 0.024, -0.24);
    footBar.castShadow = true;
    standGroup.add(footBar);

    for (const endZ of [0.06, -0.54]) {
      const cap = new THREE.Mesh(capGeo, standRubberMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(side * 0.31, 0.024, endZ);
      standGroup.add(cap);
    }
  }

  const crossbarGeo = track(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 16));
  const crossbar = new THREE.Mesh(crossbarGeo, standSteelMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 0.87, -0.24);
  crossbar.castShadow = true;
  standGroup.add(crossbar);

  const backrestPadGeo = track(new THREE.CylinderGeometry(0.026, 0.026, 0.3, 16));
  const backrestPad = new THREE.Mesh(backrestPadGeo, standRubberMat);
  backrestPad.rotation.z = Math.PI / 2;
  backrestPad.position.set(0, 0.87, -0.24);
  standGroup.add(backrestPad);

  const cradleArmGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 16));
  const lipGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 14));
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(cradleArmGeo, standRubberMat);
    arm.rotation.x = Math.PI / 2 - 0.08;
    arm.position.set(side * 0.24, 0.25, 0.05);
    arm.castShadow = true;
    standGroup.add(arm);

    const lip = new THREE.Mesh(lipGeo, standRubberMat);
    lip.position.set(side * 0.24, 0.285, 0.21);
    lip.rotation.x = 0.2;
    standGroup.add(lip);
  }

  // --- 4. Sharp, Non-Glare PBR Acoustic Guitar matching the Reference Photo ---
  const guitarGroup = new THREE.Group();
  guitarGroup.position.set(0, 1.08, 0.07);
  guitarGroup.rotation.x = -0.105;
  root.add(guitarGroup);

  // Calibrated satin-gloss Sitka spruce top: rich warm wood, zero blown-out glare!
  const spruceTopMat = track(
    new THREE.MeshPhysicalMaterial({
      map: spruceTex.map,
      bumpMap: spruceTex.bumpMap,
      bumpScale: 0.0045,
      roughness: 0.50,
      metalness: 0.0,
      clearcoat: 0.22,
      clearcoatRoughness: 0.40,
      envMapIntensity: 0.42,
    }),
  );

  // Rich deep roasted mahogany sides & neck
  const mahoganySideMat = track(
    new THREE.MeshPhysicalMaterial({
      map: mahoganyTex.map,
      bumpMap: mahoganyTex.bumpMap,
      bumpScale: 0.005,
      roughness: 0.44,
      metalness: 0.0,
      clearcoat: 0.28,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.45,
    }),
  );

  // Deep espresso chocolate-rosewood for fretboard, bridge, and headstock sides
  const rosewoodMat = track(
    new THREE.MeshStandardMaterial({
      map: rosewoodTex.map,
      bumpMap: rosewoodTex.bumpMap,
      bumpScale: 0.005,
      roughness: 0.62,
      metalness: 0.02,
      envMapIntensity: 0.38,
    }),
  );

  const headstockFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: headstockFaceTex,
      roughness: 0.42,
      metalness: 0.04,
      envMapIntensity: 0.45,
    }),
  );

  const darkInteriorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x120b07,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  // Crisp jet-black outer body binding + cream purfling trim (signature razor-sharp silhouette)
  const blackBindingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x141312,
      roughness: 0.38,
      metalness: 0.04,
      envMapIntensity: 0.4,
    }),
  );

  const creamPurflingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6dcc8,
      roughness: 0.48,
      metalness: 0.0,
    }),
  );

  const boneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4eee0,
      roughness: 0.38,
      metalness: 0.02,
    }),
  );

  const ebonyPinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x141210,
      roughness: 0.36,
      metalness: 0.05,
    }),
  );

  // Subtle dark-chrome tuners (authentic metallic glint without harsh white blowout)
  const chromeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcad2dc,
      roughness: 0.22,
      metalness: 0.92,
      clearcoat: 0.25,
      envMapIntensity: 0.85,
    }),
  );

  const fretMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0d7e0,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 0.8,
    }),
  );

  // 4A. Guitar Body: Mahogany Shell + Crisp Black Binding + Thin Cream Purfling + Spruce Top
  const bodyShape = createGuitarBodyShape(1.0);

  // Main mahogany body shell (z = -0.255 to -0.015)
  const bodyShellGeo = track(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.005,
      bevelSegments: 3,
      curveSegments: 48,
    }),
  );
  bodyShellGeo.translate(0, 0, -0.255);
  const bodyShell = new THREE.Mesh(bodyShellGeo, mahoganySideMat);
  bodyShell.castShadow = true;
  bodyShell.receiveShadow = true;
  guitarGroup.add(bodyShell);

  // Crisp JET-BLACK outer binding edge framing the entire front and back rim (matches photo!)
  const outerBindingGeo = track(
    new THREE.ExtrudeGeometry(createGuitarBodyShape(1.007), {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.0025,
      bevelSegments: 2,
      curveSegments: 48,
    }),
  );
  outerBindingGeo.translate(0, 0, -0.018);
  const outerBinding = new THREE.Mesh(outerBindingGeo, blackBindingMat);
  guitarGroup.add(outerBinding);

  // Thin crisp cream purfling ring inside the black binding
  const purflingGeo = track(
    new THREE.ExtrudeGeometry(createGuitarBodyShape(0.992), {
      depth: 0.012,
      bevelEnabled: false,
      curveSegments: 48,
    }),
  );
  purflingGeo.translate(0, 0, -0.013);
  const purflingMesh = new THREE.Mesh(purflingGeo, creamPurflingMat);
  guitarGroup.add(purflingMesh);

  // Bookmatched Spruce Soundboard Top with circular Soundhole cleanly cut through
  const topWithHole = createGuitarBodyShape(0.985);
  const soundholeRadius = 0.146;
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, soundholeRadius, 0, Math.PI * 2, true);
  topWithHole.holes.push(holePath);

  const topPlateGeo = track(
    new THREE.ExtrudeGeometry(topWithHole, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.0018,
      bevelSize: 0.0015,
      bevelSegments: 2,
      curveSegments: 48,
    }),
  );
  const topUv = topPlateGeo.attributes.uv;
  const topPos = topPlateGeo.attributes.position;
  for (let i = 0; i < topUv.count; i++) {
    const px = topPos.getX(i);
    const py = topPos.getY(i);
    topUv.setXY(i, (px + 0.55) / 1.1, (py + 0.85) / 1.35);
  }
  topUv.needsUpdate = true;
  topPlateGeo.translate(0, 0, -0.014);

  const topPlate = new THREE.Mesh(topPlateGeo, spruceTopMat);
  topPlate.castShadow = true;
  topPlate.receiveShadow = true;
  guitarGroup.add(topPlate);

  // Dark acoustic soundhole recess + inner back wood + luthier label + cross brace
  const cavityWallGeo = track(
    new THREE.CylinderGeometry(soundholeRadius + 0.004, soundholeRadius + 0.004, 0.16, 48, 1, true),
  );
  const cavityWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f0905,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.BackSide,
    }),
  );
  const cavityWall = new THREE.Mesh(cavityWallGeo, cavityWallMat);
  cavityWall.rotation.x = Math.PI / 2;
  cavityWall.position.set(0, 0, -0.084);
  guitarGroup.add(cavityWall);

  const cavityBackGeo = track(new THREE.CircleGeometry(soundholeRadius + 0.012, 48));
  const cavityBack = new THREE.Mesh(cavityBackGeo, darkInteriorMat);
  cavityBack.position.set(0, 0, -0.15);
  guitarGroup.add(cavityBack);

  const labelGeo = track(new THREE.PlaneGeometry(0.17, 0.106));
  const labelMat = track(
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.88,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.set(0, -0.004, -0.146);
  guitarGroup.add(labelMesh);

  const braceGeo = track(new THREE.BoxGeometry(0.32, 0.018, 0.022));
  const braceMat = track(new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.88 }));
  const braceMesh = new THREE.Mesh(braceGeo, braceMat);
  braceMesh.position.set(0, 0.095, -0.055);
  guitarGroup.add(braceMesh);

  // Razor-sharp black & ivory concentric Rosette around the soundhole
  const rosetteGeo = track(new THREE.PlaneGeometry(0.415, 0.415));
  const rosetteMat = track(
    new THREE.MeshStandardMaterial({
      map: rosetteTex,
      transparent: true,
      roughness: 0.42,
      metalness: 0.02,
      envMapIntensity: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const rosetteMesh = new THREE.Mesh(rosetteGeo, rosetteMat);
  rosetteMesh.position.set(0, 0, 0.0028);
  guitarGroup.add(rosetteMesh);

  // Sleek jet-black teardrop acoustic Pickguard (matches reference photo's sharp contrast!)
  const pickguardShape = createPickguardShape();
  const pickguardGeo = track(
    new THREE.ExtrudeGeometry(pickguardShape, {
      depth: 0.0025,
      bevelEnabled: true,
      bevelThickness: 0.0008,
      bevelSize: 0.0008,
      bevelSegments: 2,
      curveSegments: 36,
    }),
  );
  const pickguardMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c0c0e,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.42,
    }),
  );
  const pickguardMesh = new THREE.Mesh(pickguardGeo, pickguardMat);
  pickguardMesh.position.set(0, 0, 0.0022);
  guitarGroup.add(pickguardMesh);

  // 4B. Deep Rosewood Belly Bridge, Crisp Bone Saddle, and 6 Black Pins with White Dots
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, -0.438, 0.002);
  guitarGroup.add(bridgeGroup);

  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-0.205, 0.04);
  bridgeShape.lineTo(0.205, 0.04);
  bridgeShape.lineTo(0.205, -0.02);
  bridgeShape.quadraticCurveTo(0.11, -0.056, 0, -0.056);
  bridgeShape.quadraticCurveTo(-0.11, -0.056, -0.205, -0.02);
  bridgeShape.closePath();

  const bridgeGeo = track(
    new THREE.ExtrudeGeometry(bridgeShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.0035,
      bevelSegments: 2,
    }),
  );
  const bridgeMesh = new THREE.Mesh(bridgeGeo, rosewoodMat);
  bridgeMesh.castShadow = true;
  bridgeMesh.receiveShadow = true;
  bridgeGroup.add(bridgeMesh);

  // White bone saddle bar (exact contact seat for strings at y = -0.415, z = 0.0365)
  const saddleGeo = track(new THREE.BoxGeometry(0.215, 0.009, 0.017));
  const saddleMesh = new THREE.Mesh(saddleGeo, boneMat);
  saddleMesh.position.set(0, 0.023, 0.029);
  saddleMesh.castShadow = true;
  bridgeGroup.add(saddleMesh);

  // 4C. Mahogany Neck, Deep Ebony Fretboard, 20 Sharp Silver Frets, Small Pearl Dots & Bone Nut
  const yNut = 1.36;
  const ySaddle = -0.415;
  const scaleLength = yNut - ySaddle;
  const yFretboardBottom = 0.165;

  const fbHalfWBottom = 0.095;
  const fbHalfWTop = 0.068;
  const fbShape = new THREE.Shape();
  fbShape.moveTo(-fbHalfWBottom, yFretboardBottom);
  fbShape.lineTo(fbHalfWBottom, yFretboardBottom);
  fbShape.lineTo(fbHalfWTop, yNut);
  fbShape.lineTo(-fbHalfWTop, yNut);
  fbShape.closePath();

  const fretboardGeo = track(
    new THREE.ExtrudeGeometry(fbShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.0016,
      bevelSize: 0.0016,
      bevelSegments: 2,
    }),
  );
  fretboardGeo.translate(0, 0, 0.004);
  const fretboardMesh = new THREE.Mesh(fretboardGeo, rosewoodMat);
  fretboardMesh.castShadow = true;
  fretboardMesh.receiveShadow = true;
  guitarGroup.add(fretboardMesh);

  // Rounded deep mahogany neck shaft strictly behind fretboard (theta ∈ [π/2, 3π/2] => z <= 0)
  const neckGeo = track(
    new THREE.CylinderGeometry(0.066, 0.084, 0.92, 20, 1, false, Math.PI / 2, Math.PI),
  );
  const neckMesh = new THREE.Mesh(neckGeo, mahoganySideMat);
  neckMesh.position.set(0, 0.90, 0.004);
  neckMesh.scale.set(1, 1, 0.62);
  neckMesh.castShadow = true;
  guitarGroup.add(neckMesh);

  const heelGeo = track(new THREE.BoxGeometry(0.145, 0.12, 0.16));
  const heelMesh = new THREE.Mesh(heelGeo, mahoganySideMat);
  heelMesh.position.set(0, 0.44, -0.075);
  guitarGroup.add(heelMesh);

  // 20 crisp nickel-silver frets (InstancedMesh)
  const fretCount = 20;
  const fretGeo = track(new THREE.CylinderGeometry(0.0028, 0.0028, 1.0, 10));
  fretGeo.rotateZ(Math.PI / 2);
  const fretInstanced = new THREE.InstancedMesh(fretGeo, fretMetalMat, fretCount);
  const fretYs: number[] = [];
  for (let n = 1; n <= fretCount; n++) {
    const fy = yNut - scaleLength * (1 - Math.pow(2, -n / 12));
    fretYs.push(fy);
    const t = (fy - yFretboardBottom) / (yNut - yFretboardBottom);
    const width = (fbHalfWBottom + (fbHalfWTop - fbHalfWBottom) * t) * 1.98;
    dummy.position.set(0, fy, 0.0246);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(width, 1, 1);
    dummy.updateMatrix();
    fretInstanced.setMatrixAt(n - 1, dummy.matrix);
  }
  fretInstanced.instanceMatrix.needsUpdate = true;
  fretInstanced.computeBoundingSphere();
  guitarGroup.add(fretInstanced);

  // Refined small pearloid inlay dots (frets 3, 5, 7, 9, 12x2, 15, 17 — matching reference photo)
  const inlayFrets = [3, 5, 7, 9, 12, 15, 17];
  const inlayPositions: Array<[number, number]> = [];
  for (const fn of inlayFrets) {
    const prevY = fn === 1 ? yNut : fretYs[fn - 2];
    const curY = fretYs[fn - 1];
    const midY = (prevY + curY) / 2;
    if (fn === 12) {
      inlayPositions.push([-0.032, midY], [0.032, midY]);
    } else {
      inlayPositions.push([0, midY]);
    }
  }
  const inlayGeo = track(new THREE.CircleGeometry(0.0068, 16));
  const inlayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f0e4,
      roughness: 0.25,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const inlayInstanced = new THREE.InstancedMesh(inlayGeo, inlayMat, inlayPositions.length);
  inlayPositions.forEach(([ix, iy], idx) => {
    dummy.position.set(ix, iy, 0.024);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    inlayInstanced.setMatrixAt(idx, dummy.matrix);
  });
  inlayInstanced.instanceMatrix.needsUpdate = true;
  inlayInstanced.computeBoundingSphere();
  guitarGroup.add(inlayInstanced);

  // Crisp white bone nut seated flush at fretboard top (strings sit cleanly at zNut = 0.032)
  const nutGeo = track(new THREE.BoxGeometry(0.142, 0.015, 0.015));
  const nutMesh = new THREE.Mesh(nutGeo, boneMat);
  nutMesh.position.set(0, yNut + 0.004, 0.025);
  guitarGroup.add(nutMesh);

  // 4D. Classic Tapered Acoustic Headstock (clean ebony front, mahogany edges, 3+3 tuners)
  const headstockGroup = new THREE.Group();
  headstockGroup.position.set(0, yNut + 0.008, 0.022);
  headstockGroup.rotation.x = -0.22;
  guitarGroup.add(headstockGroup);

  const hsShape = new THREE.Shape();
  hsShape.moveTo(-0.068, 0);
  hsShape.lineTo(0.068, 0);
  hsShape.lineTo(0.094, 0.05);
  hsShape.lineTo(0.106, 0.365);
  hsShape.lineTo(-0.106, 0.365);
  hsShape.lineTo(-0.094, 0.05);
  hsShape.closePath();

  const hsGeo = track(
    new THREE.ExtrudeGeometry(hsShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.0025,
      bevelSegments: 2,
    }),
  );
  hsGeo.translate(0, 0, -0.026);
  const headstockMesh = new THREE.Mesh(hsGeo, mahoganySideMat);
  headstockMesh.castShadow = true;
  headstockGroup.add(headstockMesh);

  // Deep ebony headstock face plate
  const hsFaceGeo = track(new THREE.ShapeGeometry(hsShape, 12));
  const hsUv = hsFaceGeo.attributes.uv;
  const hsPos = hsFaceGeo.attributes.position;
  for (let i = 0; i < hsUv.count; i++) {
    hsUv.setXY(i, (hsPos.getX(i) + 0.108) / 0.216, hsPos.getY(i) / 0.37);
  }
  hsUv.needsUpdate = true;
  const hsFaceMesh = new THREE.Mesh(hsFaceGeo, headstockFaceMat);
  hsFaceMesh.position.set(0, 0, 0.003);
  headstockGroup.add(hsFaceMesh);

  // 6 Tuning posts (3 left, 3 right) — record exact inner tangent string attachment points in guitarGroup space!
  const postRadius = 0.0085;
  const postGeo = track(new THREE.CylinderGeometry(postRadius, postRadius, 0.034, 14));
  const bushingGeo = track(new THREE.CylinderGeometry(0.0145, 0.0145, 0.006, 14));
  const shaftGeo = track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.054, 10));
  const buttonGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 16));
  const wrapRingGeo = track(new THREE.CylinderGeometry(postRadius + 0.0024, postRadius + 0.0024, 0.009, 16));

  headstockGroup.updateMatrix();
  const pegAttachInGuitar: Array<THREE.Vector3> = [];
  const pegPostLocals: Array<{ x: number; y: number; z: number; sign: number }> = [];

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const sign = sideIdx === 0 ? -1 : 1;
    for (let row = 0; row < 3; row++) {
      const py = 0.088 + row * 0.104;
      const px = sign * (0.054 + row * 0.0055);
      const wrapZ = 0.017;

      const post = new THREE.Mesh(postGeo, chromeMat);
      post.rotation.x = Math.PI / 2;
      post.position.set(px, py, 0.018);
      headstockGroup.add(post);

      const bushing = new THREE.Mesh(bushingGeo, chromeMat);
      bushing.rotation.x = Math.PI / 2;
      bushing.position.set(px, py, 0.0045);
      headstockGroup.add(bushing);

      const shaft = new THREE.Mesh(shaftGeo, chromeMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(px + sign * 0.06, py, -0.013);
      headstockGroup.add(shaft);

      // Classic oval acoustic butterbean tuner button
      const button = new THREE.Mesh(buttonGeo, chromeMat);
      button.rotation.x = Math.PI / 2;
      button.scale.set(1.25, 1.0, 0.92);
      button.position.set(px + sign * 0.098, py, -0.013);
      headstockGroup.add(button);

      // Exact inner tangent point where the string cleanly meets the inside of each post
      const innerTangentLocal = new THREE.Vector3(px - sign * (postRadius + 0.0012), py, wrapZ);
      const innerTangentGuitar = innerTangentLocal.clone().applyMatrix4(headstockGroup.matrix);
      pegAttachInGuitar.push(innerTangentGuitar);
      pegPostLocals.push({ x: px, y: py, z: wrapZ, sign });
    }
  }

  // --- 5. Six Ultra-Sharp Interactive PBR Strings (Left → Right: 6, 5, 4, 3, 2, 1) ---
  const stringRigs: AnimatedStringRig[] = [];
  const hitboxes: THREE.Mesh[] = [];

  const pinGeo = track(new THREE.CylinderGeometry(0.0075, 0.0058, 0.018, 12));
  const pinDotGeo = track(new THREE.CircleGeometry(0.0032, 10));
  const pinDotMat = track(new THREE.MeshBasicMaterial({ color: 0xf4eee0 }));
  const badgeGeo = track(new THREE.CircleGeometry(0.0205, 24));
  const hitboxMat = track(new THREE.MeshBasicMaterial({ visible: false }));

  // Exact acoustic 3+3 headstock routing:
  // Left posts: 0 (bottom-left)=String 6, 1 (mid-left)=String 5, 2 (top-left)=String 4
  // Right posts: 5 (top-right)=String 3, 4 (mid-right)=String 2, 3 (bottom-right)=String 1
  const pegMap = [0, 1, 2, 5, 4, 3];
  const upAxis = new THREE.Vector3(0, 1, 0);

  GUITAR_STRINGS.forEach((spec, idx) => {
    const frac = idx / 5;
    // Realistic acoustic string spread: clean even spacing across bridge & fretboard with clear wood margins
    const xBridge = -0.086 + frac * 0.172;
    const xNut = -0.056 + frac * 0.112;
    // Realistic low acoustic action seated cleanly on bone saddle & bone nut
    const zBridge = 0.0385 + spec.visualRadius * 0.5;
    const zNut = 0.0322 + spec.visualRadius * 0.5;

    // Ebony black bridge pin with bright white center dot
    const pin = new THREE.Mesh(pinGeo, ebonyPinMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(xBridge, -0.464, 0.028);
    guitarGroup.add(pin);

    const pinDot = new THREE.Mesh(pinDotGeo, pinDotMat);
    pinDot.position.set(xBridge, -0.464, 0.0375);
    guitarGroup.add(pinDot);

    const stringMat = track(
      new THREE.MeshPhysicalMaterial({
        color: spec.colorHex,
        map: spec.isWound ? woundTex.coilTintMap : null,
        metalness: spec.isWound ? 0.86 : 0.94,
        roughness: spec.isWound ? 0.30 : 0.18,
        bumpMap: spec.isWound ? woundTex.bumpMap : null,
        bumpScale: spec.isWound ? 0.009 : 0,
        roughnessMap: spec.isWound ? woundTex.roughnessMap : null,
        clearcoat: spec.isWound ? 0.16 : 0.35,
        envMapIntensity: 1.05,
        emissive: new THREE.Color(spec.glowHex),
        emissiveIntensity: 0.0,
      }),
    );

    // Seamless bridge-pin-to-saddle string segment using exact vector alignment
    const pinStart = new THREE.Vector3(xBridge, -0.464, 0.031);
    const saddlePt = new THREE.Vector3(xBridge, ySaddle, zBridge);
    const tailDir = new THREE.Vector3().subVectors(saddlePt, pinStart);
    const tailGeo = track(
      new THREE.CylinderGeometry(spec.visualRadius * 0.95, spec.visualRadius * 0.95, tailDir.length(), 8),
    );
    const tailMesh = new THREE.Mesh(tailGeo, stringMat);
    tailMesh.position.copy(pinStart).addScaledVector(tailDir, 0.5);
    tailMesh.quaternion.setFromUnitVectors(upAxis, tailDir.clone().normalize());
    guitarGroup.add(tailMesh);

    // Seamless nut-to-tuning-post segment in guitarGroup space (zero gap at bone nut!)
    const pegIdx = pegMap[idx];
    const nutPt = new THREE.Vector3(xNut, yNut, zNut);
    const pegPt = pegAttachInGuitar[pegIdx];
    const hsDir = new THREE.Vector3().subVectors(pegPt, nutPt);
    const hsStrGeo = track(
      new THREE.CylinderGeometry(spec.visualRadius * 0.95, spec.visualRadius * 0.95, hsDir.length(), 8),
    );
    const hsStrMesh = new THREE.Mesh(hsStrGeo, stringMat);
    hsStrMesh.position.copy(nutPt).addScaledVector(hsDir, 0.5);
    hsStrMesh.quaternion.setFromUnitVectors(upAxis, hsDir.clone().normalize());
    guitarGroup.add(hsStrMesh);

    // Subtle wrapped string collar wound around the matching tuning post
    const postLocal = pegPostLocals[pegIdx];
    const wrapCollar = new THREE.Mesh(wrapRingGeo, stringMat);
    wrapCollar.rotation.x = Math.PI / 2;
    wrapCollar.position.set(postLocal.x, postLocal.y, postLocal.z);
    headstockGroup.add(wrapCollar);

    // Playable vibrating string spanning cleanly from saddle to bone nut
    const strGeo = track(
      createStringTubeGeometry(
        xBridge,
        ySaddle,
        zBridge,
        xNut,
        yNut,
        zNut,
        spec.visualRadius,
        STRING_SEGMENTS,
        STRING_RADIAL,
      ),
    );
    const strMesh = new THREE.Mesh(strGeo, stringMat);
    strMesh.castShadow = true;
    guitarGroup.add(strMesh);

    const auraGeo = track(
      createAuraRibbonGeometry(xBridge, ySaddle, zBridge, xNut, yNut, zNut, STRING_SEGMENTS),
    );
    const auraMat = track(
      new THREE.MeshBasicMaterial({
        color: spec.glowHex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const auraMesh = new THREE.Mesh(auraGeo, auraMat);
    guitarGroup.add(auraMesh);

    // High-contrast numbered 3D circular marker right below the soundhole (6, 5, 4, 3, 2, 1)
    const badgeIdleTex = track(
      createStringBadgeTexture(spec.id, false, spec.accentColor, maxAnisotropy),
    );
    const badgeActiveTex = track(
      createStringBadgeTexture(spec.id, true, spec.accentColor, maxAnisotropy),
    );
    const badgeMat = track(
      new THREE.MeshBasicMaterial({
        map: badgeIdleTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    );
    const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
    const tBadge = (-0.315 - ySaddle) / (yNut - ySaddle);
    const xBadge = xBridge + (xNut - xBridge) * tBadge;
    badgeMesh.position.set(xBadge, -0.315, 0.02);
    guitarGroup.add(badgeMesh);

    // Generous invisible raycast cylinder on Layer 1 for effortless clicking & tapping
    const hitYStart = ySaddle - 0.03;
    const hitYEnd = 1.05;
    const hitLen = hitYEnd - hitYStart;
    const tMid = ((hitYStart + hitYEnd) / 2 - ySaddle) / (yNut - ySaddle);
    const xMid = xBridge + (xNut - xBridge) * tMid;
    const hitAngleZ = -Math.atan2(xNut - xBridge, yNut - ySaddle);

    const hitGeo = track(new THREE.CylinderGeometry(0.0168, 0.0168, hitLen, 8));
    const hitbox = new THREE.Mesh(hitGeo, hitboxMat);
    hitbox.position.set(xMid, (hitYStart + hitYEnd) / 2, zBridge + 0.002);
    hitbox.rotation.z = hitAngleZ;
    hitbox.userData.stringId = spec.id;
    hitbox.layers.set(1);
    guitarGroup.add(hitbox);
    hitboxes.push(hitbox);

    stringRigs.push({
      spec,
      mesh: strMesh,
      material: stringMat,
      auraMesh,
      auraMaterial: auraMat,
      hitbox,
      badgeMesh,
      badgeIdleTex,
      badgeActiveTex,
      yStart: ySaddle,
      yEnd: yNut,
      xStart: xBridge,
      xEnd: xNut,
      zStart: zBridge,
      zEnd: zNut,
      radius: spec.visualRadius,
      segments: STRING_SEGMENTS,
      radialSegments: STRING_RADIAL,
      amplitude: 0,
      phase: 0,
      elapsedSincePluck: 0,
      isVibrating: false,
      isHovered: false,
    });
  });

  // --- 6. Interactive Pluck & Hover API ---
  const pluckString = (stringId: number, force: number) => {
    const rig = stringRigs.find((r) => r.spec.id === stringId);
    if (!rig) return;
    const clampedForce = Math.max(0.15, Math.min(1.0, force));
    rig.amplitude = 0.006 + clampedForce * 0.032;
    rig.phase = 0;
    rig.elapsedSincePluck = 0;
    rig.isVibrating = true;

    const badgeMat = rig.badgeMesh.material as THREE.MeshBasicMaterial;
    badgeMat.map = rig.badgeActiveTex;
    badgeMat.needsUpdate = true;
    rig.badgeMesh.scale.setScalar(1.18);
  };

  const setHoveredString = (stringId: number | null) => {
    for (const rig of stringRigs) {
      const hovered = rig.spec.id === stringId;
      if (rig.isHovered !== hovered) {
        rig.isHovered = hovered;
        if (!rig.isVibrating) {
          rig.material.emissiveIntensity = hovered ? 0.35 : 0.0;
          const badgeMat = rig.badgeMesh.material as THREE.MeshBasicMaterial;
          badgeMat.map = hovered ? rig.badgeActiveTex : rig.badgeIdleTex;
          badgeMat.needsUpdate = true;
          rig.badgeMesh.scale.setScalar(hovered ? 1.12 : 1.0);
        }
      }
    }
  };

  const updateStrings = (dt: number): boolean => {
    let anyActive = false;

    for (const rig of stringRigs) {
      if (!rig.isVibrating) continue;

      rig.elapsedSincePluck += dt;
      const decay = Math.exp(-rig.spec.decayRate * rig.elapsedSincePluck);
      const currentAmp = rig.amplitude * decay;

      if (currentAmp < 0.00035 || rig.elapsedSincePluck > 3.6) {
        rig.isVibrating = false;
        rig.amplitude = 0;
        rig.material.emissiveIntensity = rig.isHovered ? 0.35 : 0.0;
        rig.auraMaterial.opacity = 0;

        updateStringTubeVertices(
          rig,
          () => 0,
          () => 0,
        );
        updateAuraRibbonVertices(rig, 0);

        const badgeMat = rig.badgeMesh.material as THREE.MeshBasicMaterial;
        badgeMat.map = rig.isHovered ? rig.badgeActiveTex : rig.badgeIdleTex;
        badgeMat.needsUpdate = true;
        rig.badgeMesh.scale.setScalar(rig.isHovered ? 1.12 : 1.0);
        continue;
      }

      anyActive = true;
      const omegaVis = rig.spec.frequency * 0.28;
      rig.phase += omegaVis * dt;

      const cos1 = Math.cos(rig.phase);
      const sin1 = Math.sin(rig.phase);
      const cos2 = Math.cos(rig.phase * 2.0 + 0.45);

      updateStringTubeVertices(
        rig,
        (t) =>
          currentAmp *
          (Math.sin(Math.PI * t) * cos1 + 0.22 * Math.sin(2 * Math.PI * t) * cos2),
        (t) => currentAmp * 0.34 * Math.sin(Math.PI * t) * sin1,
      );

      const normalizedEnergy = Math.min(1, currentAmp / 0.026);
      rig.material.emissiveIntensity = 0.2 + normalizedEnergy * 0.78;
      rig.auraMaterial.opacity = Math.min(0.42, normalizedEnergy * 0.4);
      updateAuraRibbonVertices(rig, currentAmp);
    }

    return anyActive;
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    root,
    guitarGroup,
    stringRigs,
    hitboxes,
    pluckString,
    setHoveredString,
    updateStrings,
    dispose,
  };
}
