import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  CODON_LIST,
  CODON_MAP,
  CodonEntry,
  CodonFilterMode,
  matchesCodonFilter,
  Nucleotide,
  NUCLEOTIDE_COLORS,
  NUCLEOTIDES,
} from './du-lieu-codon';
import {
  createAxisLabelTexture,
  createBrushedMetalTexture,
  createFooterLegendTexture,
  createHeaderPlaqueTexture,
  createKeycapFaceTexture,
  createNucleotideBlockTexture,
  createWallDropShadowTexture,
} from './van-codon';

/**
 * Right-wall mounting constants beside PeriodicTableWall3D:
 * PeriodicTableWall3D spans Z = -2.135 .. +1.635 (height ~2.677m, center Y = 2.28).
 * CodonWall3D has local width 16.0 and height 14.58 -> at scale 0.184:
 * Width = 2.944 m, Height = 2.683 m (matches PeriodicTableWall3D height!).
 * Mounted at Z = +3.42 -> spans Z = +1.948 .. +4.892 (0.31 m clean gap beside Periodic Table).
 */
export const CODON_WALL_SCALE = 0.184;
export const CODON_WALL_BOARD_W = 16.0;
export const CODON_WALL_BOARD_H = 14.58;
export const CODON_WALL_REAR_OFFSET = 0.78;
export const CODON_WALL_POS_X = 6.95 - CODON_WALL_REAR_OFFSET * CODON_WALL_SCALE;
export const CODON_WALL_POS_Y = 2.28;
export const CODON_WALL_POS_Z = 3.42;

const KEY_W = 2.42;
const KEY_H = 0.51;
const KEY_D = 0.28;
const SUB_GAP_Y = 0.075;
const CELL_PAD = 0.14;
const MAJOR_CELL_W = KEY_W + CELL_PAD;
const MAJOR_CELL_H = 4 * KEY_H + 3 * SUB_GAP_Y + CELL_PAD;
const MAJOR_GAP_X = 0.18;
const MAJOR_GAP_Y = 0.18;
const GRID_W = 4 * MAJOR_CELL_W + 3 * MAJOR_GAP_X;
const GRID_H = 4 * MAJOR_CELL_H + 3 * MAJOR_GAP_Y;

const KEY_REST_Z = 0.18;
const KEY_HOVER_Z = 0.215;
const KEY_PRESS_Z = 0.065;
const KEY_SYNONYM_Z = 0.205;
const KEY_DIM_Z = 0.125;

export interface CodonKeyUserData {
  isCodonKey: true;
  codon: string;
}

export interface CodonWallHandle {
  group: THREE.Group;
  keyMeshes: THREE.Mesh[];
  boardInteractiveMeshes: THREE.Object3D[];
  raycastKey: (raycaster: THREE.Raycaster) => { codon: string; distance: number } | null;
  setHoveredCodon: (codon: string | null) => boolean;
  setHoveredMesh: (mesh: THREE.Mesh | null) => string | null;
  getHoveredCodon: () => string | null;
  setSelectedCodon: (codon: string | null, focusPulse?: boolean) => void;
  setFilterMode: (mode: CodonFilterMode) => void;
  stepAnimation: (dt: number) => boolean;
  getKeyWorldCenter: (codon: string, out: THREE.Vector3) => boolean;
  getBoardWorldCenter: (out: THREE.Vector3) => void;
  dispose: () => void;
}

interface KeycapRig {
  entry: CodonEntry;
  group: THREE.Group;
  capMesh: THREE.Mesh;
  faceMesh: THREE.Mesh;
  capMat: THREE.MeshPhysicalMaterial;
  faceMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  dimColor: THREE.Color;
  currentZ: number;
  velocityZ: number;
  targetZ: number;
  currentGlow: number;
  targetGlow: number;
  currentDim: number;
  targetDim: number;
}

interface AxisBlockRig {
  group: THREE.Group;
  bodyMat: THREE.MeshPhysicalMaterial;
  faceMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  currentZ: number;
  targetZ: number;
  currentGlow: number;
  targetGlow: number;
}

const _tmpColor = new THREE.Color();
const _whiteColor = new THREE.Color('#FFFFFF');
const _selectGlowColor = new THREE.Color('#38BDF8');
const _synonymGlowColor = new THREE.Color('#FDE047');
const _localHitVec = new THREE.Vector3();
const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => {};

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const radius = Math.min(r, hw, hh);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  return shape;
}

function createNormalizedRoundedPlate(w: number, h: number, r: number): THREE.ShapeGeometry {
  const shape = createRoundedRectShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, 8);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = (x + w / 2) / w;
    uvs[i * 2 + 1] = (y + h / 2) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function getMajorColX(colMajor: number): number {
  return -GRID_W / 2 + MAJOR_CELL_W / 2 + colMajor * (MAJOR_CELL_W + MAJOR_GAP_X);
}

function getMajorRowY(rowMajor: number): number {
  return GRID_H / 2 - MAJOR_CELL_H / 2 - rowMajor * (MAJOR_CELL_H + MAJOR_GAP_Y);
}

function getKeyY(rowMajor: number, subRow: number): number {
  const cellCenterY = getMajorRowY(rowMajor);
  const totalKeysH = 4 * KEY_H + 3 * SUB_GAP_Y;
  const topKeyCenterY = cellCenterY + totalKeysH / 2 - KEY_H / 2;
  return topKeyCenterY - subRow * (KEY_H + SUB_GAP_Y);
}

export function buildCodonWall3D(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): CodonWallHandle {
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, maxAnisotropy || 4);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'codon_genetic_wall_group';
  rootGroup.position.set(CODON_WALL_POS_X, CODON_WALL_POS_Y, CODON_WALL_POS_Z);
  rootGroup.rotation.y = -Math.PI / 2;
  rootGroup.scale.setScalar(CODON_WALL_SCALE);

  const boardGroup = new THREE.Group();
  // Shift inner board center (+0.85) down by -0.85 so outer wall group is vertically centered on PeriodicTableWall3D
  const gridTop = GRID_H / 2;
  const gridBottom = -GRID_H / 2;
  const gridLeft = -GRID_W / 2;
  const gridRight = GRID_W / 2;

  const nu1W = 0.78;
  const nu1X = gridLeft - 0.16 - nu1W / 2;
  const nu1TitleW = 0.72;
  const nu1TitleX = nu1X - nu1W / 2 - 0.14 - nu1TitleW / 2;

  const nu3W = 0.62;
  const nu3X = gridRight + 0.16 + nu3W / 2;
  const nu3TitleW = 0.72;
  const nu3TitleX = nu3X + nu3W / 2 + 0.14 + nu3TitleW / 2;

  const nu2H = 0.64;
  const nu2Y = gridTop + 0.16 + nu2H / 2;
  const nu2TitleH = 0.52;
  const nu2TitleY = nu2Y + nu2H / 2 + 0.12 + nu2TitleH / 2;

  const headerH = 0.88;
  const headerY = nu2TitleY + nu2TitleH / 2 + 0.18 + headerH / 2;
  const footerH = 0.64;
  const footerY = gridBottom - 0.22 - footerH / 2;

  const boardW = CODON_WALL_BOARD_W;
  const topEdge = headerY + headerH / 2 + 0.56;
  const bottomEdge = footerY - footerH / 2 - 0.5;
  const boardH = topEdge - bottomEdge;
  const boardCenterY = (topEdge + bottomEdge) / 2;
  boardGroup.position.set(0, -boardCenterY, 0);
  rootGroup.add(boardGroup);

  const disposables: Array<{ dispose: () => void }> = [];
  const keyMeshes: THREE.Mesh[] = [];
  const boardInteractiveMeshes: THREE.Object3D[] = [];
  const keysMap = new Map<string, KeycapRig>();
  const nu1Blocks = new Map<Nucleotide, AxisBlockRig>();
  const nu2Blocks = new Map<Nucleotide, AxisBlockRig>();
  const nu3Blocks = new Map<string, AxisBlockRig>();

  // 1. Soft Wall Drop Shadow Plane
  const shadowTex = createWallDropShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(boardW + 2.4, boardH + 2.4);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(0.08, boardCenterY - 0.22, -0.75);
  shadowMesh.raycast = NOOP_RAYCAST;
  boardGroup.add(shadowMesh);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  // 2. Rear Wall Standoffs
  const standoffGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.34, 24);
  standoffGeo.rotateX(Math.PI / 2);
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: '#E2E8F0',
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.25,
  });
  const darkBoltMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    metalness: 0.8,
    roughness: 0.3,
  });
  disposables.push(standoffGeo, chromeMat, darkBoltMat);

  const cornerCoords: Array<[number, number]> = [
    [-boardW / 2 + 0.52, topEdge - 0.52],
    [boardW / 2 - 0.52, topEdge - 0.52],
    [-boardW / 2 + 0.52, bottomEdge + 0.52],
    [boardW / 2 - 0.52, bottomEdge + 0.52],
  ];

  // 3. Outer Brushed Obsidian Metallic Chassis Frame
  const brushedTex = createBrushedMetalTexture(maxAniso);
  const frameShape = createRoundedRectShape(boardW, boardH, 0.38);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 4,
    curveSegments: 12,
  });
  const frameMat = new THREE.MeshPhysicalMaterial({
    map: brushedTex,
    color: '#17202E',
    metalness: 0.78,
    roughness: 0.34,
    clearcoat: 0.2,
    clearcoatRoughness: 0.32,
  });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.position.set(0, boardCenterY, -0.42);
  frameMesh.castShadow = !isSoftwareGl;
  frameMesh.receiveShadow = true;
  frameMesh.raycast = NOOP_RAYCAST;
  boardGroup.add(frameMesh);
  disposables.push(brushedTex, frameGeo, frameMat);

  // 4. Machined Silver Aluminum Inner Trim Ring
  const outerTrimShape = createRoundedRectShape(boardW - 0.38, boardH - 0.38, 0.28);
  const innerHole = new THREE.Path();
  const hw = (boardW - 0.56) / 2;
  const hh = (boardH - 0.56) / 2;
  const hr = 0.22;
  innerHole.moveTo(-hw + hr, -hh);
  innerHole.lineTo(hw - hr, -hh);
  innerHole.quadraticCurveTo(hw, -hh, hw, -hh + hr);
  innerHole.lineTo(hw, hh - hr);
  innerHole.quadraticCurveTo(hw, hh, hw - hr, hh);
  innerHole.lineTo(-hw + hr, hh);
  innerHole.quadraticCurveTo(-hw, hh, -hw, hh - hr);
  innerHole.lineTo(-hw, -hh + hr);
  innerHole.quadraticCurveTo(-hw, -hh, -hw + hr, -hh);
  outerTrimShape.holes.push(innerHole);

  const trimGeo = new THREE.ExtrudeGeometry(outerTrimShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: '#CBD5E1',
    metalness: 0.9,
    roughness: 0.22,
    clearcoat: 0.25,
  });
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.set(0, boardCenterY, 0.01);
  trimMesh.receiveShadow = true;
  trimMesh.raycast = NOOP_RAYCAST;
  boardGroup.add(trimMesh);
  disposables.push(trimGeo, trimMat);

  // 5. 4 Corner Mounting Bolts
  const washerGeo = new THREE.CylinderGeometry(0.24, 0.25, 0.035, 24);
  washerGeo.rotateX(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(0.16, 0.175, 0.11, 24);
  capGeo.rotateX(Math.PI / 2);
  const hexSocketGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 6);
  hexSocketGeo.rotateX(Math.PI / 2);
  disposables.push(washerGeo, capGeo, hexSocketGeo);

  for (const [bx, by] of cornerCoords) {
    const rearSpacer = new THREE.Mesh(standoffGeo, darkBoltMat);
    rearSpacer.position.set(bx, by, -0.61);
    rearSpacer.raycast = NOOP_RAYCAST;
    boardGroup.add(rearSpacer);

    const boltGroup = new THREE.Group();
    boltGroup.position.set(bx, by, 0.02);
    const washer = new THREE.Mesh(washerGeo, darkBoltMat);
    washer.position.z = 0.018;
    washer.raycast = NOOP_RAYCAST;
    boltGroup.add(washer);
    const cap = new THREE.Mesh(capGeo, chromeMat);
    cap.position.z = 0.085;
    cap.raycast = NOOP_RAYCAST;
    boltGroup.add(cap);
    const hexSocket = new THREE.Mesh(hexSocketGeo, darkBoltMat);
    hexSocket.position.z = 0.135;
    hexSocket.raycast = NOOP_RAYCAST;
    boltGroup.add(hexSocket);
    boardGroup.add(boltGroup);
  }

  // 6. Recessed Dark Matte Switch Well Backplate
  const wellGeo = createNormalizedRoundedPlate(boardW - 0.62, boardH - 0.62, 0.18);
  const wellMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.82,
    metalness: 0.18,
  });
  const wellMesh = new THREE.Mesh(wellGeo, wellMat);
  wellMesh.position.set(0, boardCenterY, 0.025);
  wellMesh.receiveShadow = true;
  wellMesh.raycast = NOOP_RAYCAST;
  boardGroup.add(wellMesh);
  disposables.push(wellGeo, wellMat);

  // Fast 2-triangle hit planes for O(1) raycasting (board + 64-codon grid)
  const hitPlaneMat = new THREE.MeshBasicMaterial({ visible: false });
  const boardHitPlaneGeo = new THREE.PlaneGeometry(boardW, boardH);
  const boardHitPlane = new THREE.Mesh(boardHitPlaneGeo, hitPlaneMat);
  boardHitPlane.position.set(0, boardCenterY, 0.04);
  boardHitPlane.userData.isCodonBoard = true;
  boardGroup.add(boardHitPlane);
  boardInteractiveMeshes.push(boardHitPlane);

  const gridHitPlaneGeo = new THREE.PlaneGeometry(GRID_W, GRID_H);
  const gridHitPlane = new THREE.Mesh(gridHitPlaneGeo, hitPlaneMat);
  gridHitPlane.position.set(0, 0, KEY_REST_Z + KEY_D / 2 + 0.01);
  boardGroup.add(gridHitPlane);
  disposables.push(hitPlaneMat, boardHitPlaneGeo, gridHitPlaneGeo);

  // 7. 4x4 Major Cell Grid Divider Ribs & Wells
  const ribMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    metalness: 0.65,
    roughness: 0.38,
  });
  const cellWellMat = new THREE.MeshStandardMaterial({
    color: '#0B1120',
    roughness: 0.88,
    metalness: 0.12,
  });
  const cellWellGeo = createNormalizedRoundedPlate(MAJOR_CELL_W, MAJOR_CELL_H, 0.12);
  disposables.push(ribMat, cellWellMat, cellWellGeo);

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const cx = getMajorColX(c);
      const cy = getMajorRowY(r);
      const cellMesh = new THREE.Mesh(cellWellGeo, cellWellMat);
      cellMesh.position.set(cx, cy, 0.032);
      cellMesh.receiveShadow = true;
      cellMesh.raycast = NOOP_RAYCAST;
      boardGroup.add(cellMesh);
    }
  }

  const vRibGeo = new THREE.BoxGeometry(0.055, GRID_H + 0.06, 0.06);
  const hRibGeo = new THREE.BoxGeometry(GRID_W + 0.06, 0.055, 0.06);
  disposables.push(vRibGeo, hRibGeo);

  for (let i = 1; i < 4; i++) {
    const rx = gridLeft + i * MAJOR_CELL_W + (i - 0.5) * MAJOR_GAP_X;
    const vRib = new THREE.Mesh(vRibGeo, ribMat);
    vRib.position.set(rx, 0, 0.05);
    vRib.raycast = NOOP_RAYCAST;
    boardGroup.add(vRib);

    const ry = gridTop - i * MAJOR_CELL_H - (i - 0.5) * MAJOR_GAP_Y;
    const hRib = new THREE.Mesh(hRibGeo, ribMat);
    hRib.position.set(0, ry, 0.05);
    hRib.raycast = NOOP_RAYCAST;
    boardGroup.add(hRib);
  }

  // 8. Top Header & Bottom Footer Legend Plaques
  const headerW = 14.2;
  const headerFaceW = headerW - 0.08;
  const headerFaceH = headerH - 0.08;
  const headerTex = createHeaderPlaqueTexture(headerFaceW, headerFaceH, maxAniso);
  const headerBodyGeo = new RoundedBoxGeometry(headerW, headerH, 0.12, 3, 0.03);
  const headerBodyMat = new THREE.MeshPhysicalMaterial({
    color: '#1E293B',
    metalness: 0.72,
    roughness: 0.34,
  });
  const headerBody = new THREE.Mesh(headerBodyGeo, headerBodyMat);
  headerBody.position.set(0, headerY, 0.08);
  headerBody.raycast = NOOP_RAYCAST;
  boardGroup.add(headerBody);

  const headerFaceGeo = createNormalizedRoundedPlate(headerFaceW, headerFaceH, 0.05);
  const headerFaceMat = new THREE.MeshStandardMaterial({
    map: headerTex,
    roughness: 0.62,
    metalness: 0.04,
    envMapIntensity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const headerFace = new THREE.Mesh(headerFaceGeo, headerFaceMat);
  headerFace.position.set(0, headerY, 0.142);
  headerFace.raycast = NOOP_RAYCAST;
  boardGroup.add(headerFace);
  disposables.push(headerTex, headerBodyGeo, headerBodyMat, headerFaceGeo, headerFaceMat);

  const footerW = 14.2;
  const footerTex = createFooterLegendTexture(footerW, footerH, maxAniso);
  const footerFaceGeo = createNormalizedRoundedPlate(footerW, footerH, 0.08);
  const footerFaceMat = new THREE.MeshStandardMaterial({
    map: footerTex,
    roughness: 0.64,
    metalness: 0.04,
    envMapIntensity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const footerFace = new THREE.Mesh(footerFaceGeo, footerFaceMat);
  footerFace.position.set(0, footerY, 0.06);
  footerFace.raycast = NOOP_RAYCAST;
  boardGroup.add(footerFace);
  disposables.push(footerTex, footerFaceGeo, footerFaceMat);

  // 9. 3 Axis Title Plaques (Nu thứ nhất | Nu thứ hai | Nu thứ ba)
  const axisBackingMat = new THREE.MeshPhysicalMaterial({
    color: '#1E293B',
    metalness: 0.65,
    roughness: 0.36,
  });
  disposables.push(axisBackingMat);

  const addAxisTitle = (
    label: string,
    orientation: 'horizontal' | 'vertical-left' | 'vertical-right',
    w: number,
    h: number,
    x: number,
    y: number,
  ) => {
    const bodyGeo = new RoundedBoxGeometry(w, h, 0.12, 3, 0.03);
    const bodyMesh = new THREE.Mesh(bodyGeo, axisBackingMat);
    bodyMesh.position.set(x, y, 0.085);
    bodyMesh.raycast = NOOP_RAYCAST;
    boardGroup.add(bodyMesh);

    const faceW = w - 0.04;
    const faceH = h - 0.04;
    const tex = createAxisLabelTexture(label, orientation, faceW, faceH, maxAniso);
    const geo = createNormalizedRoundedPlate(faceW, faceH, 0.05);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.64,
      metalness: 0.0,
      envMapIntensity: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, 0.147);
    mesh.raycast = NOOP_RAYCAST;
    boardGroup.add(mesh);
    disposables.push(bodyGeo, tex, geo, mat);
  };

  addAxisTitle('Nu thứ nhất', 'vertical-left', nu1TitleW, GRID_H, nu1TitleX, 0);
  addAxisTitle('Nu thứ hai', 'horizontal', GRID_W, nu2TitleH, 0, nu2TitleY);
  addAxisTitle('Nu thứ ba', 'vertical-right', nu3TitleW, GRID_H, nu3TitleX, 0);

  // 10. Crosshair Coordinate Guide Rails
  const rowGuideMat = new THREE.MeshBasicMaterial({
    color: '#2DD4BF',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const colGuideMat = new THREE.MeshBasicMaterial({
    color: '#A78BFA',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const subRowGuideMat = new THREE.MeshBasicMaterial({
    color: '#FBBF24',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const rowGuideGeo = new THREE.PlaneGeometry(GRID_W + 0.34, MAJOR_CELL_H + 0.08);
  const colGuideGeo = new THREE.PlaneGeometry(MAJOR_CELL_W + 0.08, GRID_H + 0.34);
  const subRowGuideGeo = new THREE.PlaneGeometry(GRID_W + 0.34, KEY_H + 0.06);

  const rowGuideMesh = new THREE.Mesh(rowGuideGeo, rowGuideMat);
  rowGuideMesh.position.set(0, 0, 0.036);
  rowGuideMesh.raycast = NOOP_RAYCAST;
  boardGroup.add(rowGuideMesh);

  const colGuideMesh = new THREE.Mesh(colGuideGeo, colGuideMat);
  colGuideMesh.position.set(0, 0, 0.037);
  colGuideMesh.raycast = NOOP_RAYCAST;
  boardGroup.add(colGuideMesh);

  const subRowGuideMesh = new THREE.Mesh(subRowGuideGeo, subRowGuideMat);
  subRowGuideMesh.position.set(0, 0, 0.038);
  subRowGuideMesh.raycast = NOOP_RAYCAST;
  boardGroup.add(subRowGuideMesh);

  disposables.push(
    rowGuideMat,
    colGuideMat,
    subRowGuideMat,
    rowGuideGeo,
    colGuideGeo,
    subRowGuideGeo,
  );

  // 11. 3D Raised Nucleotide Coordinate Blocks (Nu1, Nu2, Nu3)
  const largeNuTextures: Record<Nucleotide, THREE.CanvasTexture> = {
    U: createNucleotideBlockTexture('U', 'large', maxAniso),
    C: createNucleotideBlockTexture('C', 'large', maxAniso),
    A: createNucleotideBlockTexture('A', 'large', maxAniso),
    G: createNucleotideBlockTexture('G', 'large', maxAniso),
  };
  const compactNuTextures: Record<Nucleotide, THREE.CanvasTexture> = {
    U: createNucleotideBlockTexture('U', 'compact', maxAniso),
    C: createNucleotideBlockTexture('C', 'compact', maxAniso),
    A: createNucleotideBlockTexture('A', 'compact', maxAniso),
    G: createNucleotideBlockTexture('G', 'compact', maxAniso),
  };
  Object.values(largeNuTextures).forEach((t) => disposables.push(t));
  Object.values(compactNuTextures).forEach((t) => disposables.push(t));

  const buildAxisBlock = (
    base: Nucleotide,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    faceTex: THREE.CanvasTexture,
  ): AxisBlockRig => {
    const palette = NUCLEOTIDE_COLORS[base];
    const baseColor = new THREE.Color(palette.hex);
    const group = new THREE.Group();
    group.position.set(x, y, 0.14);

    const ledGeo = new RoundedBoxGeometry(w + 0.08, h + 0.08, 0.06, 2, 0.03);
    const ledMat = new THREE.MeshStandardMaterial({
      color: palette.hex,
      emissive: palette.hex,
      emissiveIntensity: 0.08,
      roughness: 0.3,
      metalness: 0.1,
    });
    const ledMesh = new THREE.Mesh(ledGeo, ledMat);
    ledMesh.position.set(x, y, 0.055);
    ledMesh.raycast = NOOP_RAYCAST;
    boardGroup.add(ledMesh);

    const bodyGeo = new RoundedBoxGeometry(w, h, d, 3, 0.045);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      emissive: baseColor.clone(),
      emissiveIntensity: 0.04,
      roughness: 0.36,
      metalness: 0.08,
      clearcoat: 0.2,
      clearcoatRoughness: 0.35,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.raycast = NOOP_RAYCAST;
    group.add(bodyMesh);

    const plateSize = Math.min(w - 0.06, h - 0.06, 0.68);
    const faceGeo = createNormalizedRoundedPlate(plateSize, plateSize, 0.06);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      emissive: baseColor.clone(),
      emissiveIntensity: 0.04,
      roughness: 0.64,
      metalness: 0.0,
      envMapIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = d / 2 + 0.002;
    faceMesh.raycast = NOOP_RAYCAST;
    group.add(faceMesh);

    boardGroup.add(group);
    disposables.push(ledGeo, ledMat, bodyGeo, bodyMat, faceGeo, faceMat);

    return {
      group,
      bodyMat,
      faceMat,
      ledMat,
      currentZ: 0.14,
      targetZ: 0.14,
      currentGlow: 0,
      targetGlow: 0,
    };
  };

  NUCLEOTIDES.forEach((base, rowIdx) => {
    nu1Blocks.set(
      base,
      buildAxisBlock(base, nu1W, MAJOR_CELL_H - 0.06, 0.22, nu1X, getMajorRowY(rowIdx), largeNuTextures[base]),
    );
  });

  NUCLEOTIDES.forEach((base, colIdx) => {
    nu2Blocks.set(
      base,
      buildAxisBlock(base, MAJOR_CELL_W - 0.06, nu2H, 0.22, getMajorColX(colIdx), nu2Y, largeNuTextures[base]),
    );
  });

  for (let r = 0; r < 4; r++) {
    NUCLEOTIDES.forEach((base, subIdx) => {
      nu3Blocks.set(
        `${r}-${subIdx}`,
        buildAxisBlock(base, nu3W, KEY_H, 0.22, nu3X, getKeyY(r, subIdx), compactNuTextures[base]),
      );
    });
  }

  // 12. 64 Interactive Mechanical 3D Keycaps
  const sharedKeyBodyGeo = new RoundedBoxGeometry(KEY_W, KEY_H, KEY_D, 4, 0.052);
  const sharedKeyFaceGeo = createNormalizedRoundedPlate(KEY_W - 0.06, KEY_H - 0.05, 0.045);
  const sharedLedCollarGeo = new RoundedBoxGeometry(KEY_W + 0.075, KEY_H + 0.068, 0.06, 2, 0.035);
  disposables.push(sharedKeyBodyGeo, sharedKeyFaceGeo, sharedLedCollarGeo);

  for (const entry of CODON_LIST) {
    const x = getMajorColX(entry.colMajor);
    const y = getKeyY(entry.rowMajor, entry.subRow);
    const baseColor = new THREE.Color(entry.keyColor);
    const dimColor = baseColor.clone().multiplyScalar(0.28);

    const ledMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      emissive: '#000000',
      emissiveIntensity: 0,
      roughness: 0.35,
      metalness: 0.15,
    });
    const ledCollar = new THREE.Mesh(sharedLedCollarGeo, ledMat);
    ledCollar.position.set(x, y, 0.052);
    ledCollar.raycast = NOOP_RAYCAST;
    boardGroup.add(ledCollar);

    const keyGroup = new THREE.Group();
    keyGroup.position.set(x, y, KEY_REST_Z);

    const capMat = new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.16,
      clearcoatRoughness: 0.38,
      emissive: '#000000',
      emissiveIntensity: 0,
    });
    const capMesh = new THREE.Mesh(sharedKeyBodyGeo, capMat);
    capMesh.userData = { isCodonKey: true, codon: entry.codon } satisfies CodonKeyUserData;
    capMesh.raycast = NOOP_RAYCAST;
    keyGroup.add(capMesh);

    const faceTex = createKeycapFaceTexture(entry, KEY_W - 0.06, KEY_H - 0.05, maxAniso);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      color: '#FFFFFF',
      roughness: 0.5,
      metalness: 0.0,
      envMapIntensity: 0.14,
      emissive: '#000000',
      emissiveIntensity: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const faceMesh = new THREE.Mesh(sharedKeyFaceGeo, faceMat);
    faceMesh.position.z = KEY_D / 2 + 0.002;
    faceMesh.userData = { isCodonKey: true, codon: entry.codon } satisfies CodonKeyUserData;
    faceMesh.raycast = NOOP_RAYCAST;
    keyGroup.add(faceMesh);

    boardGroup.add(keyGroup);
    keyMeshes.push(faceMesh);
    disposables.push(ledMat, capMat, faceTex, faceMat);

    keysMap.set(entry.codon, {
      entry,
      group: keyGroup,
      capMesh,
      faceMesh,
      capMat,
      faceMat,
      ledMat,
      baseColor,
      dimColor,
      currentZ: KEY_REST_Z,
      velocityZ: 0,
      targetZ: KEY_REST_Z,
      currentGlow: 0,
      targetGlow: 0,
      currentDim: 0,
      targetDim: 0,
    });
  }

  // 13. Lightweight Highlight Frames (PlaneGeometry + EdgesGeometry) for zero-redraw Hover & Selection
  const hoverHighlightGroup = new THREE.Group();
  hoverHighlightGroup.visible = false;
  const hoverBoxGeo = new THREE.BoxGeometry(KEY_W + 0.08, KEY_H + 0.06, 0.032);
  const hoverEdgesGeo = new THREE.EdgesGeometry(hoverBoxGeo);
  const hoverEdgesMat = new THREE.LineBasicMaterial({
    color: '#E0F2FE',
    transparent: true,
    opacity: 0.95,
  });
  const hoverEdgesMesh = new THREE.LineSegments(hoverEdgesGeo, hoverEdgesMat);
  hoverEdgesMesh.raycast = NOOP_RAYCAST;
  hoverHighlightGroup.add(hoverEdgesMesh);

  const hoverPlaneGeo = new THREE.PlaneGeometry(KEY_W + 0.04, KEY_H + 0.03);
  const hoverPlaneMat = new THREE.MeshBasicMaterial({
    color: '#E0F2FE',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const hoverPlaneMesh = new THREE.Mesh(hoverPlaneGeo, hoverPlaneMat);
  hoverPlaneMesh.position.z = 0.017;
  hoverPlaneMesh.raycast = NOOP_RAYCAST;
  hoverHighlightGroup.add(hoverPlaneMesh);
  boardGroup.add(hoverHighlightGroup);

  const selectHighlightGroup = new THREE.Group();
  selectHighlightGroup.visible = false;
  const selectBoxGeo = new THREE.BoxGeometry(KEY_W + 0.11, KEY_H + 0.085, 0.042);
  const selectEdgesGeo = new THREE.EdgesGeometry(selectBoxGeo);
  const selectEdgesMat = new THREE.LineBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 1.0,
  });
  const selectEdgesMesh = new THREE.LineSegments(selectEdgesGeo, selectEdgesMat);
  selectEdgesMesh.raycast = NOOP_RAYCAST;
  selectHighlightGroup.add(selectEdgesMesh);

  const selectPlaneGeo = new THREE.PlaneGeometry(KEY_W + 0.06, KEY_H + 0.045);
  const selectPlaneMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const selectPlaneMesh = new THREE.Mesh(selectPlaneGeo, selectPlaneMat);
  selectPlaneMesh.position.z = 0.022;
  selectPlaneMesh.raycast = NOOP_RAYCAST;
  selectHighlightGroup.add(selectPlaneMesh);
  boardGroup.add(selectHighlightGroup);

  disposables.push(
    hoverBoxGeo,
    hoverEdgesGeo,
    hoverEdgesMat,
    hoverPlaneGeo,
    hoverPlaneMat,
    selectBoxGeo,
    selectEdgesGeo,
    selectEdgesMat,
    selectPlaneGeo,
    selectPlaneMat,
  );

  let selectedCodon: string | null = 'AUG';
  let hoveredCodon: string | null = null;
  let filterMode: CodonFilterMode = 'all';

  const updateGuideRails = (activeCoordEntry: CodonEntry | null, isHoverActive: boolean) => {
    if (activeCoordEntry) {
      const opacityBoost = isHoverActive ? 0.22 : 0.12;
      rowGuideMesh.position.y = getMajorRowY(activeCoordEntry.rowMajor);
      rowGuideMat.color.set(NUCLEOTIDE_COLORS[activeCoordEntry.first].hex);
      rowGuideMat.opacity = opacityBoost * 0.75;

      colGuideMesh.position.x = getMajorColX(activeCoordEntry.colMajor);
      colGuideMat.color.set(NUCLEOTIDE_COLORS[activeCoordEntry.second].hex);
      colGuideMat.opacity = opacityBoost * 0.75;

      subRowGuideMesh.position.y = getKeyY(activeCoordEntry.rowMajor, activeCoordEntry.subRow);
      subRowGuideMat.color.set(NUCLEOTIDE_COLORS[activeCoordEntry.third].hex);
      subRowGuideMat.opacity = opacityBoost * 1.15;
    } else {
      rowGuideMat.opacity = 0;
      colGuideMat.opacity = 0;
      subRowGuideMat.opacity = 0;
    }
  };

  const updateHighlightFrames = () => {
    if (hoveredCodon) {
      const rig = keysMap.get(hoveredCodon);
      if (rig) {
        hoverHighlightGroup.position.set(
          rig.group.position.x,
          rig.group.position.y,
          rig.currentZ + KEY_D / 2 + 0.018,
        );
        hoverHighlightGroup.visible = true;
      } else {
        hoverHighlightGroup.visible = false;
      }
    } else {
      hoverHighlightGroup.visible = false;
    }

    if (selectedCodon) {
      const rig = keysMap.get(selectedCodon);
      if (rig) {
        selectHighlightGroup.position.set(
          rig.group.position.x,
          rig.group.position.y,
          rig.currentZ + KEY_D / 2 + 0.02,
        );
        selectHighlightGroup.visible = true;
      } else {
        selectHighlightGroup.visible = false;
      }
    } else {
      selectHighlightGroup.visible = false;
    }

    const selectedEntry = selectedCodon ? CODON_MAP[selectedCodon] : null;
    const activeCoordEntry = hoveredCodon ? CODON_MAP[hoveredCodon] : selectedEntry;
    updateGuideRails(activeCoordEntry, hoveredCodon != null);
  };

  const recomputeVisualTargets = () => {
    const selectedEntry = selectedCodon ? CODON_MAP[selectedCodon] : null;

    for (const rig of keysMap.values()) {
      const isSelected = rig.entry.codon === selectedCodon;
      const isSynonym =
        !isSelected &&
        selectedEntry != null &&
        selectedEntry.synonyms.includes(rig.entry.codon);
      const passesFilter = matchesCodonFilter(rig.entry, filterMode);

      if (isSelected) {
        rig.targetZ = KEY_PRESS_Z;
        rig.targetGlow = 1.0;
        rig.targetDim = 0.0;
      } else if (isSynonym && passesFilter) {
        rig.targetZ = KEY_SYNONYM_Z;
        rig.targetGlow = 0.55;
        rig.targetDim = 0.0;
      } else if (!passesFilter) {
        rig.targetZ = KEY_DIM_Z;
        rig.targetGlow = 0.0;
        rig.targetDim = 1.0;
      } else {
        rig.targetZ = KEY_REST_Z;
        rig.targetGlow = 0.0;
        rig.targetDim = 0.0;
      }
    }

    for (const [base, rig] of nu1Blocks.entries()) {
      const active = selectedEntry?.first === base;
      rig.targetZ = active ? 0.225 : 0.14;
      rig.targetGlow = active ? 1.0 : 0.0;
    }

    for (const [base, rig] of nu2Blocks.entries()) {
      const active = selectedEntry?.second === base;
      rig.targetZ = active ? 0.225 : 0.14;
      rig.targetGlow = active ? 1.0 : 0.0;
    }

    for (const [key, rig] of nu3Blocks.entries()) {
      const activeKey = selectedEntry
        ? `${selectedEntry.rowMajor}-${selectedEntry.subRow}`
        : '';
      const active = key === activeKey;
      rig.targetZ = active ? 0.225 : 0.14;
      rig.targetGlow = active ? 1.0 : 0.0;
    }

    updateHighlightFrames();
  };

  recomputeVisualTargets();

  const applyHoverCodon = (nextCodon: string | null): boolean => {
    const normalized = nextCodon && CODON_MAP[nextCodon] ? nextCodon : null;
    if (normalized === hoveredCodon) return false;
    hoveredCodon = normalized;
    updateHighlightFrames();
    return true;
  };

  const raycastKey = (
    raycaster: THREE.Raycaster,
  ): { codon: string; distance: number } | null => {
    const hits = raycaster.intersectObject(gridHitPlane, false);
    if (hits.length === 0) return null;
    _localHitVec.copy(hits[0].point);
    boardGroup.worldToLocal(_localHitVec);
    const lx = _localHitVec.x;
    const ly = _localHitVec.y;

    const colSpan = MAJOR_CELL_W + MAJOR_GAP_X;
    const colFloat = (lx + GRID_W / 2) / colSpan;
    const colMajor = Math.floor(colFloat);
    if (colMajor < 0 || colMajor > 3) return null;
    const cellCenterX = getMajorColX(colMajor);
    if (Math.abs(lx - cellCenterX) > KEY_W / 2 + 0.03) return null;

    const rowSpan = MAJOR_CELL_H + MAJOR_GAP_Y;
    const rowFloat = (GRID_H / 2 - ly) / rowSpan;
    const rowMajor = Math.floor(rowFloat);
    if (rowMajor < 0 || rowMajor > 3) return null;

    const totalKeysH = 4 * KEY_H + 3 * SUB_GAP_Y;
    const topKeyTopY = getMajorRowY(rowMajor) + totalKeysH / 2;
    const subSpan = KEY_H + SUB_GAP_Y;
    const subRow = Math.floor((topKeyTopY - ly) / subSpan);
    if (subRow < 0 || subRow > 3) return null;
    const keyCenterY = getKeyY(rowMajor, subRow);
    if (Math.abs(ly - keyCenterY) > KEY_H / 2 + 0.025) return null;

    const codon = `${NUCLEOTIDES[rowMajor]}${NUCLEOTIDES[colMajor]}${NUCLEOTIDES[subRow]}`;
    if (!CODON_MAP[codon]) return null;
    return { codon, distance: hits[0].distance };
  };

  return {
    group: rootGroup,
    keyMeshes,
    boardInteractiveMeshes,
    raycastKey,
    setHoveredCodon(codon: string | null): boolean {
      return applyHoverCodon(codon);
    },
    setHoveredMesh(mesh: THREE.Mesh | null): string | null {
      const nextCodon = (mesh?.userData as CodonKeyUserData | undefined)?.codon ?? null;
      applyHoverCodon(nextCodon);
      return hoveredCodon;
    },
    getHoveredCodon(): string | null {
      return hoveredCodon;
    },
    setSelectedCodon(codon: string | null, focusPulse = false): void {
      if (codon && !CODON_MAP[codon]) return;
      selectedCodon = codon;
      if (codon) {
        const rig = keysMap.get(codon);
        if (rig) {
          rig.velocityZ = -3.4;
          if (focusPulse) {
            rig.currentZ = Math.min(rig.currentZ, KEY_REST_Z - 0.03);
          }
        }
      }
      recomputeVisualTargets();
    },
    setFilterMode(mode: CodonFilterMode): void {
      if (filterMode === mode) return;
      filterMode = mode;
      recomputeVisualTargets();
    },
    stepAnimation(dt: number): boolean {
      let stillAnimating = false;
      const clampedDt = Math.min(dt, 0.05);
      const selectedEntry = selectedCodon ? CODON_MAP[selectedCodon] : null;
      const stiffness = 240;
      const damping = 24;
      const smoothLerp = 1 - Math.exp(-14 * clampedDt);

      for (const rig of keysMap.values()) {
        const disp = rig.targetZ - rig.currentZ;
        if (Math.abs(disp) > 0.0004 || Math.abs(rig.velocityZ) > 0.002) {
          const accel = disp * stiffness - rig.velocityZ * damping;
          rig.velocityZ += accel * clampedDt;
          rig.currentZ += rig.velocityZ * clampedDt;
          rig.group.position.z = rig.currentZ;
          if (rig.entry.codon === selectedCodon) {
            selectHighlightGroup.position.z = rig.currentZ + KEY_D / 2 + 0.02;
          }
          if (rig.entry.codon === hoveredCodon) {
            hoverHighlightGroup.position.z = rig.currentZ + KEY_D / 2 + 0.018;
          }
          stillAnimating = true;
        } else if (rig.currentZ !== rig.targetZ) {
          rig.currentZ = rig.targetZ;
          rig.velocityZ = 0;
          rig.group.position.z = rig.targetZ;
          if (rig.entry.codon === selectedCodon) {
            selectHighlightGroup.position.z = rig.targetZ + KEY_D / 2 + 0.02;
          }
          if (rig.entry.codon === hoveredCodon) {
            hoverHighlightGroup.position.z = rig.targetZ + KEY_D / 2 + 0.018;
          }
        }

        let matChanged = false;
        if (Math.abs(rig.targetGlow - rig.currentGlow) > 0.003) {
          rig.currentGlow += (rig.targetGlow - rig.currentGlow) * smoothLerp;
          matChanged = true;
          stillAnimating = true;
        } else if (rig.currentGlow !== rig.targetGlow) {
          rig.currentGlow = rig.targetGlow;
          matChanged = true;
        }

        if (Math.abs(rig.targetDim - rig.currentDim) > 0.003) {
          rig.currentDim += (rig.targetDim - rig.currentDim) * smoothLerp;
          matChanged = true;
          stillAnimating = true;
        } else if (rig.currentDim !== rig.targetDim) {
          rig.currentDim = rig.targetDim;
          matChanged = true;
        }

        if (matChanged) {
          const isSelected = rig.entry.codon === selectedCodon;
          const isSynonym =
            !isSelected &&
            selectedEntry != null &&
            selectedEntry.synonyms.includes(rig.entry.codon);

          _tmpColor.copy(rig.baseColor).lerp(rig.dimColor, rig.currentDim * 0.85);
          rig.capMat.color.copy(_tmpColor);
          const faceBright = 1 - rig.currentDim * 0.64;
          rig.faceMat.color.setRGB(faceBright, faceBright, faceBright);

          if (isSelected) {
            rig.ledMat.color.copy(_selectGlowColor);
            rig.ledMat.emissive.copy(_selectGlowColor);
            rig.ledMat.emissiveIntensity = rig.currentGlow * 2.1;
            rig.capMat.emissive.copy(_selectGlowColor);
            rig.capMat.emissiveIntensity = rig.currentGlow * 0.14;
            rig.faceMat.emissive.copy(_whiteColor);
            rig.faceMat.emissiveIntensity = rig.currentGlow * 0.08;
          } else if (isSynonym && rig.currentGlow > 0.05) {
            rig.ledMat.color.copy(_synonymGlowColor);
            rig.ledMat.emissive.copy(_synonymGlowColor);
            rig.ledMat.emissiveIntensity = rig.currentGlow * 1.65;
            rig.capMat.emissive.copy(_synonymGlowColor);
            rig.capMat.emissiveIntensity = rig.currentGlow * 0.12;
            rig.faceMat.emissive.copy(_synonymGlowColor);
            rig.faceMat.emissiveIntensity = rig.currentGlow * 0.06;
          } else {
            rig.ledMat.color.set('#1E293B');
            rig.ledMat.emissive.set('#000000');
            rig.ledMat.emissiveIntensity = 0;
            rig.capMat.emissiveIntensity = 0;
            rig.faceMat.emissiveIntensity = 0;
          }
        }
      }

      const stepAxisMap = (map: Map<string, AxisBlockRig>) => {
        for (const rig of map.values()) {
          if (Math.abs(rig.targetZ - rig.currentZ) > 0.0005) {
            rig.currentZ += (rig.targetZ - rig.currentZ) * smoothLerp;
            rig.group.position.z = rig.currentZ;
            stillAnimating = true;
          } else if (rig.currentZ !== rig.targetZ) {
            rig.currentZ = rig.targetZ;
            rig.group.position.z = rig.targetZ;
          }

          if (Math.abs(rig.targetGlow - rig.currentGlow) > 0.004) {
            rig.currentGlow += (rig.targetGlow - rig.currentGlow) * smoothLerp;
            rig.bodyMat.emissiveIntensity = 0.04 + rig.currentGlow * 0.42;
            rig.faceMat.emissiveIntensity = 0.03 + rig.currentGlow * 0.25;
            rig.ledMat.emissiveIntensity = 0.08 + rig.currentGlow * 2.1;
            stillAnimating = true;
          } else if (rig.currentGlow !== rig.targetGlow) {
            rig.currentGlow = rig.targetGlow;
            rig.bodyMat.emissiveIntensity = 0.04 + rig.currentGlow * 0.42;
            rig.faceMat.emissiveIntensity = 0.03 + rig.currentGlow * 0.25;
            rig.ledMat.emissiveIntensity = 0.08 + rig.currentGlow * 2.1;
          }
        }
      };

      stepAxisMap(nu1Blocks as Map<string, AxisBlockRig>);
      stepAxisMap(nu2Blocks as Map<string, AxisBlockRig>);
      stepAxisMap(nu3Blocks);

      return stillAnimating;
    },
    getKeyWorldCenter(codon: string, out: THREE.Vector3): boolean {
      const rig = keysMap.get(codon);
      if (!rig) return false;
      rootGroup.updateMatrixWorld(true);
      rig.faceMesh.getWorldPosition(out);
      return true;
    },
    getBoardWorldCenter(out: THREE.Vector3): void {
      out.set(CODON_WALL_POS_X, CODON_WALL_POS_Y, CODON_WALL_POS_Z);
    },
    dispose(): void {
      disposables.forEach((d) => d.dispose());
    },
  };
}
