import * as THREE from 'three';
import {
  SHELF_2_TOP_Y,
  WALL_SHELF_SURFACE_CLEARANCE_M,
} from '../ke-go-treo-tuong-3d';
import {
  BASE_TO_PART_ID,
  DNA_BASE_COMPLEMENT,
  DNA_SEQUENCE_LEFT,
  PART_COLORS,
  RNA_CODONS,
  RNA_SEQUENCE,
  SHELF_MOLECULAR_MAP,
  type MolecularPartId,
  type ShelfMolecularKind,
} from './du-lieu-dna-rna-ke';

export interface ShelfMolecularHitUserData {
  shelfMolecularKind: ShelfMolecularKind;
  partId?: MolecularPartId;
  codonIndex?: number;
}

export interface ShelfMolecularUpdateOptions {
  selectedKind: ShelfMolecularKind | null;
  hoveredKind: ShelfMolecularKind | null;
  selectedPart: MolecularPartId | null;
  hoveredPart: MolecularPartId | null;
  selectedCodonIndex: number | null;
  showCodons: boolean;
  autoRotate: boolean;
}

export interface ShelfMolecularGalleryHandle {
  group: THREE.Group;
  stationRoots: Record<ShelfMolecularKind, THREE.Group>;
  partInteractiveMeshes: THREE.Object3D[];
  standHitProxies: THREE.Mesh[];
  getStationWorldCenter: (kind: ShelfMolecularKind, out: THREE.Vector3) => boolean;
  update: (dt: number, options: ShelfMolecularUpdateOptions) => void;
  dispose: () => void;
}

/**
 * Tỉ lệ đồng nhất khi đưa 2 mô hình trưng bày DNA & RNA từ repo DNA_RNA lên kệ tầng 2:
 * - Chiều sâu đế gốc = 1.05 m -> sau scale 0.22 = 0.231 m (nằm gọn trong bề sâu kệ 0.28 m, cách tường > 2.4 cm).
 * - Chiều ngang đế gốc = 2.10 m -> sau scale 0.22 = 0.462 m.
 * - Tổng chiều cao ~ 2.77 m -> sau scale 0.22 ≈ 0.61 m (cao từ 2.302 m lên 2.91 m, ngang phần trên bảng đen).
 */
export const SHELF_MOLECULAR_SCALE = 0.22;

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _measureBox = new THREE.Box3();
const _centerTmp = new THREE.Vector3();
const _colorTmp = new THREE.Color();

function orientCylinderMatrix(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  target: THREE.Matrix4,
) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  _mid.addVectors(a, b).multiplyScalar(0.5);
  if (len > 1e-5) {
    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_up, _dir);
  } else {
    _quat.identity();
  }
  _scale.set(radius, len, radius);
  target.compose(_mid, _quat, _scale);
}

function createPartMaterial(
  hex: string,
  isPhosphorus = false,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness: isPhosphorus ? 0.28 : 0.34,
    metalness: isPhosphorus ? 0.16 : 0.08,
    emissive: new THREE.Color(hex),
    emissiveIntensity: 0,
  });
}

function createStandLegendTexture(opts: {
  title: string;
  maxAnisotropy: number;
  leftItems: { label: string; sublabel?: string; color: string }[];
  rightItems: { label: string; sublabel?: string; color: string }[];
}): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#6B7280';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, width - 44, height - 44);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(34, 34, width - 68, height - 68);

  const drawPlate = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.18)';
    ctx.lineWidth = 3;
    ctx.stroke();
  };

  drawPlate(54, 62, 830, 770);
  drawPlate(1164, 62, 830, 770);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('BASE NITƠ (ĐƠN PHÂN)', 92, 112);
  ctx.fillText('KHUNG ĐƯỜNG – PHOSPHATE', 1202, 112);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(92, 144);
  ctx.lineTo(846, 144);
  ctx.moveTo(1202, 144);
  ctx.lineTo(1956, 144);
  ctx.stroke();

  const leftStartY = 235;
  const leftStepY = 165;
  opts.leftItems.forEach((item, idx) => {
    const cy = leftStartY + idx * leftStepY;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(88, cy - 42, 196, 84, 14);
    ctx.fill();

    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(318, cy - (item.sublabel ? 12 : 0), 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(item.label, 344, cy - (item.sublabel ? 14 : 0));

    if (item.sublabel) {
      ctx.fillStyle = '#F9A8D4';
      ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(item.sublabel, 344, cy + 24);
    }
  });

  const rightYs = [320, 600];
  opts.rightItems.forEach((item, idx) => {
    const cy = rightYs[idx] ?? 320 + idx * 260;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(1292, cy, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(1386, cy - (item.sublabel ? 14 : 0), 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(item.label, 1412, cy - (item.sublabel ? 16 : 0));

    if (item.sublabel) {
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(item.sublabel, 1412, cy + 24);
    }
  });

  // Title banner along bottom edge of stand base
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(54, 862, width - 108, 108, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(opts.title, width / 2, 916);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(16, opts.maxAnisotropy || 1);
  texture.needsUpdate = true;
  return texture;
}

function createCodonBadgeTexture(
  index: number,
  triplet: string,
  aminoAcid: string,
  role: 'start' | 'amino' | 'stop',
  maxAnisotropy: number,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const accent =
    role === 'start' ? '#10B981' : role === 'stop' ? '#F59E0B' : '#38BDF8';

  ctx.clearRect(0, 0, 512, 192);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 492, 172, 22);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(26, 26, 70, 140, 14);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 44px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${index + 1}`, 61, 96);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 54px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(triplet, 122, 68);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(aminoAcid, 122, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy || 1);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.52)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.24)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface StandAssemblyResult {
  standGroup: THREE.Group;
  standTopY: number;
  spindleTopY: number;
  width: number;
  depth: number;
  disposables: { dispose: () => void }[];
}

function createDisplayStand(
  title: string,
  leftItems: {
    label: string;
    sublabel?: string;
    color: string;
    partId: MolecularPartId;
  }[],
  rightItems: {
    label: string;
    sublabel?: string;
    color: string;
    partId: MolecularPartId;
    radius: number;
  }[],
  partMaterials: Partial<Record<MolecularPartId, THREE.MeshStandardMaterial>>,
  interactiveMeshes: THREE.Object3D[],
  kind: ShelfMolecularKind,
  maxAnisotropy: number,
  enableShadows: boolean,
): StandAssemblyResult {
  const disposables: { dispose: () => void }[] = [];
  const standGroup = new THREE.Group();
  standGroup.name = `shelf_mol_stand_${kind}`;

  const width = 2.1;
  const depth = 1.05;
  const boxHeight = 0.135;
  const footHeight = 0.014;

  const footGeo = new THREE.BoxGeometry(width - 0.04, footHeight, depth - 0.04);
  const footMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.88,
    metalness: 0.05,
  });
  const footMesh = new THREE.Mesh(footGeo, footMat);
  footMesh.name = `shelf_mol_foot_${kind}`;
  footMesh.position.y = footHeight / 2;
  footMesh.castShadow = enableShadows;
  footMesh.receiveShadow = enableShadows;
  footMesh.userData = { shelfMolecularKind: kind } satisfies ShelfMolecularHitUserData;
  standGroup.add(footMesh);
  interactiveMeshes.push(footMesh);
  disposables.push(footGeo, footMat);

  const boxGeo = new THREE.BoxGeometry(width, boxHeight, depth);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.7,
    metalness: 0.08,
  });
  const boxMesh = new THREE.Mesh(boxGeo, boxMat);
  boxMesh.name = `shelf_mol_box_${kind}`;
  boxMesh.position.y = footHeight + boxHeight / 2;
  boxMesh.castShadow = enableShadows;
  boxMesh.receiveShadow = enableShadows;
  boxMesh.userData = { shelfMolecularKind: kind } satisfies ShelfMolecularHitUserData;
  standGroup.add(boxMesh);
  interactiveMeshes.push(boxMesh);
  disposables.push(boxGeo, boxMat);

  const standTopY = footHeight + boxHeight;

  const legendTex = createStandLegendTexture({
    title,
    maxAnisotropy,
    leftItems: leftItems.map((i) => ({
      label: i.label,
      sublabel: i.sublabel,
      color: i.color,
    })),
    rightItems: rightItems.map((i) => ({
      label: i.label,
      sublabel: i.sublabel,
      color: i.color,
    })),
  });
  if (legendTex) disposables.push(legendTex);

  const legendGeo = new THREE.PlaneGeometry(width - 0.02, depth - 0.02);
  legendGeo.rotateX(-Math.PI / 2);
  const legendMat = new THREE.MeshStandardMaterial({
    color: legendTex ? 0xffffff : 0x475569,
    map: legendTex ?? undefined,
    roughness: 0.65,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const legendMesh = new THREE.Mesh(legendGeo, legendMat);
  legendMesh.name = `molecular_stand_legend_${kind}`;
  legendMesh.position.y = standTopY + 0.0012;
  legendMesh.receiveShadow = enableShadows;
  legendMesh.userData = {
    shelfMolecularKind: kind,
  } satisfies ShelfMolecularHitUserData;
  standGroup.add(legendMesh);
  interactiveMeshes.push(legendMesh);
  disposables.push(legendGeo, legendMat);

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.3,
    metalness: 0.12,
  });
  const collarGeo = new THREE.CylinderGeometry(0.115, 0.13, 0.028, 32);
  const collarMesh = new THREE.Mesh(collarGeo, whiteMat);
  collarMesh.position.y = standTopY + 0.014;
  collarMesh.castShadow = enableShadows;
  collarMesh.receiveShadow = enableShadows;
  standGroup.add(collarMesh);

  const spindleHeight = 2.58;
  const spindleGeo = new THREE.CylinderGeometry(0.028, 0.028, spindleHeight, 24);
  const spindleMesh = new THREE.Mesh(spindleGeo, whiteMat);
  spindleMesh.position.y = standTopY + spindleHeight / 2;
  spindleMesh.castShadow = enableShadows;
  spindleMesh.userData = {
    shelfMolecularKind: kind,
  } satisfies ShelfMolecularHitUserData;
  standGroup.add(spindleMesh);
  interactiveMeshes.push(spindleMesh);

  const finialGeo = new THREE.SphereGeometry(0.042, 20, 16);
  const finialMesh = new THREE.Mesh(finialGeo, whiteMat);
  finialMesh.position.y = standTopY + spindleHeight;
  finialMesh.castShadow = enableShadows;
  standGroup.add(finialMesh);
  disposables.push(whiteMat, collarGeo, spindleGeo, finialGeo);

  // Physical 3D interactive legend samples on top surface of the gray base
  const sampleBarGeo = new THREE.CapsuleGeometry(0.024, 0.12, 8, 16);
  sampleBarGeo.rotateZ(Math.PI / 2);
  disposables.push(sampleBarGeo);

  const leftStartPy = 235;
  const leftStepPy = 165;
  const sampleLeftPx = 186;
  const leftX = (sampleLeftPx / 2048 - 0.5) * (width - 0.02);

  leftItems.forEach((item, idx) => {
    const mat = partMaterials[item.partId];
    if (!mat) return;
    const py = leftStartPy + idx * leftStepPy;
    const z = (py / 1024 - 0.5) * (depth - 0.02);
    const mesh = new THREE.Mesh(sampleBarGeo, mat);
    mesh.position.set(leftX, standTopY + 0.028, z);
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    mesh.userData = {
      shelfMolecularKind: kind,
      partId: item.partId,
    } satisfies ShelfMolecularHitUserData;
    standGroup.add(mesh);
    interactiveMeshes.push(mesh);
  });

  const rightPx = 1292;
  const rightX = (rightPx / 2048 - 0.5) * (width - 0.02);
  const rightPys = [320, 600];
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.4,
    metalness: 0.5,
  });
  const pinGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.03, 16);
  disposables.push(pinMat, pinGeo);

  rightItems.forEach((item, idx) => {
    const mat = partMaterials[item.partId];
    if (!mat) return;
    const py = rightPys[idx] ?? 320 + idx * 280;
    const z = (py / 1024 - 0.5) * (depth - 0.02);
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set(rightX, standTopY + 0.015, z);
    standGroup.add(pin);

    const sphereGeo = new THREE.SphereGeometry(item.radius, 24, 20);
    disposables.push(sphereGeo);
    const sphereMesh = new THREE.Mesh(sphereGeo, mat);
    sphereMesh.position.set(rightX, standTopY + 0.028 + item.radius * 0.85, z);
    sphereMesh.castShadow = enableShadows;
    sphereMesh.receiveShadow = enableShadows;
    sphereMesh.userData = {
      shelfMolecularKind: kind,
      partId: item.partId,
    } satisfies ShelfMolecularHitUserData;
    standGroup.add(sphereMesh);
    interactiveMeshes.push(sphereMesh);
  });

  return {
    standGroup,
    standTopY,
    spindleTopY: standTopY + spindleHeight,
    width,
    depth,
    disposables,
  };
}

interface InternalStation {
  kind: ShelfMolecularKind;
  root: THREE.Group;
  rotorGroup: THREE.Group;
  codonGroup?: THREE.Group;
  codonArcMaterials: THREE.MeshStandardMaterial[];
  codonSprites: THREE.Sprite[];
  partMaterials: Partial<Record<MolecularPartId, THREE.MeshStandardMaterial>>;
  hitProxy: THREE.Mesh;
  disposables: { dispose: () => void }[];
}

function buildDnaShelfStation(
  maxAnisotropy: number,
  enableShadows: boolean,
  partInteractiveMeshes: THREE.Object3D[],
): InternalStation {
  const disposables: { dispose: () => void }[] = [];
  const partMaterials: Partial<Record<MolecularPartId, THREE.MeshStandardMaterial>> = {
    deoxyribose: createPartMaterial(PART_COLORS.deoxyribose),
    phosphate: createPartMaterial(PART_COLORS.phosphate, true),
    adenine: createPartMaterial(PART_COLORS.adenine),
    thymine: createPartMaterial(PART_COLORS.thymine),
    guanine: createPartMaterial(PART_COLORS.guanine),
    cytosine: createPartMaterial(PART_COLORS.cytosine),
  };
  Object.values(partMaterials).forEach((m) => m && disposables.push(m));

  const root = new THREE.Group();
  root.name = 'shelf_mol_station_dna';

  const stand = createDisplayStand(
    'MÔ HÌNH CẤU TRÚC KHÔNG GIAN DNA (XOẮN KÉP)',
    [
      { label: 'ADENINE (A)', color: PART_COLORS.adenine, partId: 'adenine' },
      {
        label: 'THYMINE (T)',
        sublabel: 'Đặc trưng DNA',
        color: PART_COLORS.thymine,
        partId: 'thymine',
      },
      { label: 'GUANINE (G)', color: PART_COLORS.guanine, partId: 'guanine' },
      { label: 'CYTOSINE (C)', color: PART_COLORS.cytosine, partId: 'cytosine' },
    ],
    [
      {
        label: 'ĐƯỜNG DEOXYRIBOSE',
        sublabel: '(C₅H₁₀O₄)',
        color: PART_COLORS.deoxyribose,
        partId: 'deoxyribose',
        radius: 0.052,
      },
      {
        label: 'NHÓM PHOSPHATE',
        sublabel: '(-PO₄)',
        color: PART_COLORS.phosphate,
        partId: 'phosphate',
        radius: 0.036,
      },
    ],
    partMaterials,
    partInteractiveMeshes,
    'dna',
    maxAnisotropy,
    enableShadows,
  );
  root.add(stand.standGroup);
  disposables.push(...stand.disposables);

  const rotorGroup = new THREE.Group();
  rotorGroup.name = 'shelf_dna_rotor_group';
  root.add(rotorGroup);

  const count = DNA_SEQUENCE_LEFT.length;
  const startY = stand.standTopY + 0.25;
  const endY = stand.spindleTopY - 0.18;
  const stepY = (endY - startY) / (count - 1);
  const helixRadius = 0.44;
  const stepAngle = (Math.PI * 2) / 10;

  const sugarGeo = new THREE.SphereGeometry(0.064, 22, 18);
  const phosphateGeo = new THREE.SphereGeometry(0.042, 18, 14);
  const halfRungGeo = new THREE.CylinderGeometry(
    0.025,
    0.025,
    helixRadius - 0.055,
    16,
  );
  halfRungGeo.rotateZ(Math.PI / 2);
  disposables.push(sugarGeo, phosphateGeo, halfRungGeo);

  const strandA_Sugars: THREE.Vector3[] = [];
  const strandB_Sugars: THREE.Vector3[] = [];
  const strandA_Phosphates: THREE.Vector3[] = [];
  const strandB_Phosphates: THREE.Vector3[] = [];

  for (let i = 0; i < count; i++) {
    const baseL = DNA_SEQUENCE_LEFT[i];
    const baseR = DNA_BASE_COMPLEMENT[baseL];
    const partL = BASE_TO_PART_ID[baseL];
    const partR = BASE_TO_PART_ID[baseR];

    const angleA = i * stepAngle;
    const angleB = angleA + Math.PI;
    const y = startY + i * stepY;

    const posA = new THREE.Vector3(
      Math.cos(angleA) * helixRadius,
      y,
      Math.sin(angleA) * helixRadius,
    );
    const posB = new THREE.Vector3(
      Math.cos(angleB) * helixRadius,
      y,
      Math.sin(angleB) * helixRadius,
    );
    strandA_Sugars.push(posA);
    strandB_Sugars.push(posB);

    const sugarA = new THREE.Mesh(sugarGeo, partMaterials.deoxyribose!);
    sugarA.position.copy(posA);
    sugarA.castShadow = enableShadows;
    sugarA.userData = {
      shelfMolecularKind: 'dna',
      partId: 'deoxyribose',
    } satisfies ShelfMolecularHitUserData;

    const sugarB = new THREE.Mesh(sugarGeo, partMaterials.deoxyribose!);
    sugarB.position.copy(posB);
    sugarB.castShadow = enableShadows;
    sugarB.userData = {
      shelfMolecularKind: 'dna',
      partId: 'deoxyribose',
    } satisfies ShelfMolecularHitUserData;

    rotorGroup.add(sugarA, sugarB);
    partInteractiveMeshes.push(sugarA, sugarB);

    if (i < count - 1) {
      const pAngA = angleA + stepAngle * 0.5;
      const pAngB = angleB + stepAngle * 0.5;
      const pY = y + stepY * 0.5;
      const pRad = helixRadius * 1.05;

      const pPosA = new THREE.Vector3(
        Math.cos(pAngA) * pRad,
        pY,
        Math.sin(pAngA) * pRad,
      );
      const pPosB = new THREE.Vector3(
        Math.cos(pAngB) * pRad,
        pY,
        Math.sin(pAngB) * pRad,
      );
      strandA_Phosphates.push(pPosA);
      strandB_Phosphates.push(pPosB);

      const pMeshA = new THREE.Mesh(phosphateGeo, partMaterials.phosphate!);
      pMeshA.position.copy(pPosA);
      pMeshA.castShadow = enableShadows;
      pMeshA.userData = {
        shelfMolecularKind: 'dna',
        partId: 'phosphate',
      } satisfies ShelfMolecularHitUserData;

      const pMeshB = new THREE.Mesh(phosphateGeo, partMaterials.phosphate!);
      pMeshB.position.copy(pPosB);
      pMeshB.castShadow = enableShadows;
      pMeshB.userData = {
        shelfMolecularKind: 'dna',
        partId: 'phosphate',
      } satisfies ShelfMolecularHitUserData;

      rotorGroup.add(pMeshA, pMeshB);
      partInteractiveMeshes.push(pMeshA, pMeshB);
    }

    const halfOffset = (helixRadius - 0.055) * 0.5 + 0.022;
    const rungL = new THREE.Mesh(halfRungGeo, partMaterials[partL]!);
    rungL.position.set(
      Math.cos(angleA) * halfOffset,
      y,
      Math.sin(angleA) * halfOffset,
    );
    rungL.rotation.y = -angleA;
    rungL.castShadow = enableShadows;
    rungL.userData = {
      shelfMolecularKind: 'dna',
      partId: partL,
    } satisfies ShelfMolecularHitUserData;

    const rungR = new THREE.Mesh(halfRungGeo, partMaterials[partR]!);
    rungR.position.set(
      Math.cos(angleB) * halfOffset,
      y,
      Math.sin(angleB) * halfOffset,
    );
    rungR.rotation.y = -angleB;
    rungR.castShadow = enableShadows;
    rungR.userData = {
      shelfMolecularKind: 'dna',
      partId: partR,
    } satisfies ShelfMolecularHitUserData;

    rotorGroup.add(rungL, rungR);
    partInteractiveMeshes.push(rungL, rungR);
  }

  const bondSegments: { a: THREE.Vector3; b: THREE.Vector3; radius: number }[] =
    [];
  for (let i = 0; i < count - 1; i++) {
    bondSegments.push({
      a: strandA_Sugars[i],
      b: strandA_Phosphates[i],
      radius: 0.015,
    });
    bondSegments.push({
      a: strandA_Phosphates[i],
      b: strandA_Sugars[i + 1],
      radius: 0.015,
    });
    bondSegments.push({
      a: strandB_Sugars[i],
      b: strandB_Phosphates[i],
      radius: 0.015,
    });
    bondSegments.push({
      a: strandB_Phosphates[i],
      b: strandB_Sugars[i + 1],
      radius: 0.015,
    });
  }

  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const bondMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.45,
  });
  const bondInstanced = new THREE.InstancedMesh(
    unitCylGeo,
    bondMat,
    bondSegments.length,
  );
  bondInstanced.castShadow = enableShadows;
  bondSegments.forEach((seg, idx) => {
    orientCylinderMatrix(seg.a, seg.b, seg.radius, _mat4);
    bondInstanced.setMatrixAt(idx, _mat4);
  });
  bondInstanced.instanceMatrix.needsUpdate = true;
  bondInstanced.computeBoundingSphere();
  rotorGroup.add(bondInstanced);
  disposables.push(unitCylGeo, bondMat);

  // Invisible bounding hit proxy covering the whole DNA display stand for easy clicking
  const hitGeo = new THREE.BoxGeometry(
    stand.width * 1.04,
    stand.spindleTopY + 0.14,
    stand.depth * 1.08,
  );
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.name = 'shelf_mol_hit_dna';
  hitProxy.position.y = (stand.spindleTopY + 0.14) / 2;
  hitProxy.userData = {
    shelfMolecularKind: 'dna',
  } satisfies ShelfMolecularHitUserData;
  root.add(hitProxy);
  disposables.push(hitGeo, hitMat);

  return {
    kind: 'dna',
    root,
    rotorGroup,
    codonArcMaterials: [],
    codonSprites: [],
    partMaterials,
    hitProxy,
    disposables,
  };
}

function buildRnaShelfStation(
  maxAnisotropy: number,
  enableShadows: boolean,
  partInteractiveMeshes: THREE.Object3D[],
): InternalStation {
  const disposables: { dispose: () => void }[] = [];
  const partMaterials: Partial<Record<MolecularPartId, THREE.MeshStandardMaterial>> = {
    ribose: createPartMaterial(PART_COLORS.ribose),
    phosphate: createPartMaterial(PART_COLORS.phosphate, true),
    adenine: createPartMaterial(PART_COLORS.adenine),
    uracil: createPartMaterial(PART_COLORS.uracil),
    guanine: createPartMaterial(PART_COLORS.guanine),
    cytosine: createPartMaterial(PART_COLORS.cytosine),
  };
  Object.values(partMaterials).forEach((m) => m && disposables.push(m));

  const root = new THREE.Group();
  root.name = 'shelf_mol_station_rna';

  const stand = createDisplayStand(
    'MÔ HÌNH CẤU TRÚC KHÔNG GIAN RNA (MẠCH ĐƠN)',
    [
      { label: 'ADENINE (A)', color: PART_COLORS.adenine, partId: 'adenine' },
      {
        label: 'URACIL (U)',
        sublabel: 'Đặc trưng RNA',
        color: PART_COLORS.uracil,
        partId: 'uracil',
      },
      { label: 'GUANINE (G)', color: PART_COLORS.guanine, partId: 'guanine' },
      { label: 'CYTOSINE (C)', color: PART_COLORS.cytosine, partId: 'cytosine' },
    ],
    [
      {
        label: 'ĐƯỜNG RIBOSE',
        sublabel: '(C₅H₁₀O₅)',
        color: PART_COLORS.ribose,
        partId: 'ribose',
        radius: 0.052,
      },
      {
        label: 'NHÓM PHOSPHATE',
        sublabel: '(-PO₄)',
        color: PART_COLORS.phosphate,
        partId: 'phosphate',
        radius: 0.036,
      },
    ],
    partMaterials,
    partInteractiveMeshes,
    'rna',
    maxAnisotropy,
    enableShadows,
  );
  root.add(stand.standGroup);
  disposables.push(...stand.disposables);

  const rotorGroup = new THREE.Group();
  rotorGroup.name = 'shelf_rna_rotor_group';
  root.add(rotorGroup);

  const count = RNA_SEQUENCE.length;
  const startY = stand.standTopY + 0.24;
  const endY = stand.spindleTopY - 0.18;
  const stepY = (endY - startY) / (count - 1);
  const helixRadius = 0.44;
  const stepAngle = (Math.PI * 2) / 10;

  const riboseGeo = new THREE.SphereGeometry(0.066, 24, 20);
  const phosphateGeo = new THREE.SphereGeometry(0.044, 20, 16);
  const purineGeo = new THREE.CapsuleGeometry(0.028, 0.255, 8, 16);
  purineGeo.rotateZ(Math.PI / 2);
  const pyrimidineGeo = new THREE.CapsuleGeometry(0.028, 0.205, 8, 16);
  pyrimidineGeo.rotateZ(Math.PI / 2);
  disposables.push(riboseGeo, phosphateGeo, purineGeo, pyrimidineGeo);

  const ribosePositions: THREE.Vector3[] = [];
  const phosphatePositions: THREE.Vector3[] = [];
  const baseAttachPoints: { sugar: THREE.Vector3; baseMid: THREE.Vector3 }[] = [];

  for (let i = 0; i < count; i++) {
    const baseChar = RNA_SEQUENCE[i];
    const partId = BASE_TO_PART_ID[baseChar];
    const angle = i * stepAngle;
    const y = startY + i * stepY;

    const sx = Math.cos(angle) * helixRadius;
    const sz = Math.sin(angle) * helixRadius;
    const sugarPos = new THREE.Vector3(sx, y, sz);
    ribosePositions.push(sugarPos);

    const riboseMesh = new THREE.Mesh(riboseGeo, partMaterials.ribose!);
    riboseMesh.position.copy(sugarPos);
    riboseMesh.castShadow = enableShadows;
    riboseMesh.receiveShadow = enableShadows;
    riboseMesh.userData = {
      shelfMolecularKind: 'rna',
      partId: 'ribose',
    } satisfies ShelfMolecularHitUserData;
    rotorGroup.add(riboseMesh);
    partInteractiveMeshes.push(riboseMesh);

    const pAngle = angle + stepAngle * 0.5;
    const pY = y + stepY * 0.5;
    const pRadius = helixRadius * 1.05;
    if (i < count - 1) {
      const pPos = new THREE.Vector3(
        Math.cos(pAngle) * pRadius,
        pY,
        Math.sin(pAngle) * pRadius,
      );
      phosphatePositions.push(pPos);
      const pMesh = new THREE.Mesh(phosphateGeo, partMaterials.phosphate!);
      pMesh.position.copy(pPos);
      pMesh.castShadow = enableShadows;
      pMesh.receiveShadow = enableShadows;
      pMesh.userData = {
        shelfMolecularKind: 'rna',
        partId: 'phosphate',
      } satisfies ShelfMolecularHitUserData;
      rotorGroup.add(pMesh);
      partInteractiveMeshes.push(pMesh);
    } else {
      const leadAngle = -stepAngle * 0.45;
      const leadY = startY - stepY * 0.45;
      const pPos = new THREE.Vector3(
        Math.cos(leadAngle) * pRadius,
        leadY,
        Math.sin(leadAngle) * pRadius,
      );
      phosphatePositions.unshift(pPos);
      const pMesh = new THREE.Mesh(phosphateGeo, partMaterials.phosphate!);
      pMesh.position.copy(pPos);
      pMesh.castShadow = enableShadows;
      pMesh.receiveShadow = enableShadows;
      pMesh.userData = {
        shelfMolecularKind: 'rna',
        partId: 'phosphate',
      } satisfies ShelfMolecularHitUserData;
      rotorGroup.add(pMesh);
      partInteractiveMeshes.push(pMesh);
    }

    const isPurine = baseChar === 'A' || baseChar === 'G';
    const barLength = isPurine ? 0.255 : 0.205;
    const radialStart = helixRadius - 0.055;
    const centerRadius = radialStart - barLength * 0.5;
    const basePos = new THREE.Vector3(
      Math.cos(angle) * centerRadius,
      y,
      Math.sin(angle) * centerRadius,
    );
    const baseMesh = new THREE.Mesh(
      isPurine ? purineGeo : pyrimidineGeo,
      partMaterials[partId]!,
    );
    baseMesh.position.copy(basePos);
    baseMesh.rotation.y = -angle;
    baseMesh.castShadow = enableShadows;
    baseMesh.receiveShadow = enableShadows;
    baseMesh.userData = {
      shelfMolecularKind: 'rna',
      partId,
    } satisfies ShelfMolecularHitUserData;
    rotorGroup.add(baseMesh);
    partInteractiveMeshes.push(baseMesh);

    const baseOuterTip = new THREE.Vector3(
      Math.cos(angle) * (radialStart + 0.015),
      y,
      Math.sin(angle) * (radialStart + 0.015),
    );
    baseAttachPoints.push({ sugar: sugarPos, baseMid: baseOuterTip });
  }

  const bondSegments: { a: THREE.Vector3; b: THREE.Vector3; radius: number }[] =
    [];
  bondSegments.push({
    a: phosphatePositions[0],
    b: ribosePositions[0],
    radius: 0.016,
  });
  for (let i = 0; i < count - 1; i++) {
    bondSegments.push({
      a: ribosePositions[i],
      b: phosphatePositions[i + 1],
      radius: 0.016,
    });
    bondSegments.push({
      a: phosphatePositions[i + 1],
      b: ribosePositions[i + 1],
      radius: 0.016,
    });
  }
  for (const item of baseAttachPoints) {
    bondSegments.push({ a: item.sugar, b: item.baseMid, radius: 0.014 });
  }

  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const bondMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.45,
  });
  const bondInstanced = new THREE.InstancedMesh(
    unitCylGeo,
    bondMat,
    bondSegments.length,
  );
  bondInstanced.castShadow = enableShadows;
  bondSegments.forEach((seg, idx) => {
    orientCylinderMatrix(seg.a, seg.b, seg.radius, _mat4);
    bondInstanced.setMatrixAt(idx, _mat4);
  });
  bondInstanced.instanceMatrix.needsUpdate = true;
  bondInstanced.computeBoundingSphere();
  rotorGroup.add(bondInstanced);
  disposables.push(unitCylGeo, bondMat);

  // Codon highlight arcs + floating 3D badges (shown only when user toggles on)
  const codonGroup = new THREE.Group();
  codonGroup.name = 'shelf_rna_codon_overlay';
  codonGroup.visible = false;
  rotorGroup.add(codonGroup);

  const codonArcMaterials: THREE.MeshStandardMaterial[] = [];
  const codonSprites: THREE.Sprite[] = [];

  RNA_CODONS.forEach((codon) => {
    const i0 = codon.index * 3;
    const i1 = i0 + 1;
    const accentHex =
      codon.role === 'start'
        ? 0x10b981
        : codon.role === 'stop'
          ? 0xf59e0b
          : 0x38bdf8;

    const arcPoints: THREE.Vector3[] = [];
    const subSteps = 14;
    for (let s = 0; s <= subSteps; s++) {
      const t = s / subSteps;
      const idxFloat = i0 + t * 2;
      const ang = idxFloat * stepAngle;
      const yy = startY + idxFloat * stepY;
      const rr = helixRadius + 0.125;
      arcPoints.push(new THREE.Vector3(Math.cos(ang) * rr, yy, Math.sin(ang) * rr));
    }

    const arcCurve = new THREE.CatmullRomCurve3(arcPoints);
    const arcGeo = new THREE.TubeGeometry(arcCurve, 28, 0.017, 10, false);
    const arcMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.userData = {
      shelfMolecularKind: 'rna',
      codonIndex: codon.index,
    } satisfies ShelfMolecularHitUserData;
    codonGroup.add(arcMesh);
    codonArcMaterials.push(arcMat);
    partInteractiveMeshes.push(arcMesh);
    disposables.push(arcGeo, arcMat);

    const capGeo = new THREE.SphereGeometry(0.024, 12, 10);
    const capStart = new THREE.Mesh(capGeo, arcMat);
    capStart.position.copy(arcPoints[0]);
    const capEnd = new THREE.Mesh(capGeo, arcMat);
    capEnd.position.copy(arcPoints[arcPoints.length - 1]);
    codonGroup.add(capStart, capEnd);
    disposables.push(capGeo);

    const midAngle = i1 * stepAngle;
    const midY = startY + i1 * stepY;
    const badgeRadius = helixRadius + 0.18;
    const badgeTex = createCodonBadgeTexture(
      codon.index,
      codon.triplet,
      codon.aminoAcid,
      codon.role,
      maxAnisotropy,
    );
    if (badgeTex) disposables.push(badgeTex);

    const spriteMat = new THREE.SpriteMaterial({
      map: badgeTex ?? undefined,
      color: badgeTex ? 0xffffff : accentHex,
      transparent: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(
      Math.cos(midAngle) * badgeRadius,
      midY,
      Math.sin(midAngle) * badgeRadius,
    );
    sprite.scale.set(0.38, 0.142, 1);
    sprite.userData = {
      shelfMolecularKind: 'rna',
      codonIndex: codon.index,
    } satisfies ShelfMolecularHitUserData;
    codonGroup.add(sprite);
    codonSprites.push(sprite);
    partInteractiveMeshes.push(sprite);
    disposables.push(spriteMat);
  });

  const hitGeo = new THREE.BoxGeometry(
    stand.width * 1.04,
    stand.spindleTopY + 0.14,
    stand.depth * 1.08,
  );
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.name = 'shelf_mol_hit_rna';
  hitProxy.position.y = (stand.spindleTopY + 0.14) / 2;
  hitProxy.userData = {
    shelfMolecularKind: 'rna',
  } satisfies ShelfMolecularHitUserData;
  root.add(hitProxy);
  disposables.push(hitGeo, hitMat);

  return {
    kind: 'rna',
    root,
    rotorGroup,
    codonGroup,
    codonArcMaterials,
    codonSprites,
    partMaterials,
    hitProxy,
    disposables,
  };
}

/**
 * Dựng bộ 2 mô hình DNA (xoắn kép) & RNA (mạch đơn) trưng bày trên KỆ TRÊN (Tầng 2, Y = 2.30 m)
 * của Kệ Gỗ Treo Tường bên phải bảng đen.
 * - Đặt chạm khít mặt kệ tầng 2 (box.min.y === SHELF_2_TOP_Y + 0.002).
 * - Không đính bảng chú thích mép kệ.
 * - Chỉ hiển thị bảng nguyên lý hoạt động & thông tin khi người dùng nhấn vào mô hình.
 */
export function buildShelfDnaRnaGallery3D(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): ShelfMolecularGalleryHandle {
  const enableShadows = !isSoftwareGl;
  const group = new THREE.Group();
  group.name = 'shelf_dna_rna_gallery_group';
  group.userData = { isShelfDnaRnaGallery: true };

  const partInteractiveMeshes: THREE.Object3D[] = [];
  const standHitProxies: THREE.Mesh[] = [];
  const allDisposables: { dispose: () => void }[] = [];

  const dnaStation = buildDnaShelfStation(
    maxAnisotropy,
    enableShadows,
    partInteractiveMeshes,
  );
  const rnaStation = buildRnaShelfStation(
    maxAnisotropy,
    enableShadows,
    partInteractiveMeshes,
  );

  const stations: Record<ShelfMolecularKind, InternalStation> = {
    dna: dnaStation,
    rna: rnaStation,
  };
  const stationRoots: Record<ShelfMolecularKind, THREE.Group> = {
    dna: dnaStation.root,
    rna: rnaStation.root,
  };

  const shadowTex = createContactShadowTexture();
  if (shadowTex) allDisposables.push(shadowTex);
  const shadowGeo = new THREE.PlaneGeometry(
    2.1 * SHELF_MOLECULAR_SCALE * 1.12,
    1.05 * SHELF_MOLECULAR_SCALE * 1.15,
  );
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex ?? undefined,
    color: shadowTex ? 0xffffff : 0x020617,
    transparent: true,
    opacity: shadowTex ? 0.42 : 0.18,
    depthWrite: false,
  });
  allDisposables.push(shadowGeo, shadowMat);

  (['dna', 'rna'] as ShelfMolecularKind[]).forEach((kind) => {
    const st = stations[kind];
    const meta = SHELF_MOLECULAR_MAP[kind];

    st.root.scale.setScalar(SHELF_MOLECULAR_SCALE);
    st.root.position.set(meta.posX, SHELF_2_TOP_Y, meta.posZ);
    st.root.updateMatrixWorld(true);

    // Đo Box3 thực tế (bỏ qua hitProxy) để đáy đế chạm khít mặt kệ tầng 2 tại Y = 2.302 m
    st.hitProxy.visible = false;
    _measureBox.setFromObject(st.root);
    st.hitProxy.visible = true;

    const targetMinY = SHELF_2_TOP_Y + WALL_SHELF_SURFACE_CLEARANCE_M;
    const dy = targetMinY - _measureBox.min.y;
    st.root.position.y += dy;
    st.root.updateMatrixWorld(true);

    group.add(st.root);
    standHitProxies.push(st.hitProxy);
    allDisposables.push(...st.disposables);

    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.name = `shelf_mol_shadow_${kind}`;
    shadowMesh.position.set(meta.posX, SHELF_2_TOP_Y + 0.0009, meta.posZ);
    shadowMesh.raycast = () => {};
    group.add(shadowMesh);
  });

  function update(dt: number, options: ShelfMolecularUpdateOptions) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    (['dna', 'rna'] as ShelfMolecularKind[]).forEach((kind, idx) => {
      const st = stations[kind];
      const isSelectedKind = options.selectedKind === kind;
      const isHoveredKind = options.hoveredKind === kind;

      if (options.autoRotate) {
        const speed = isSelectedKind ? 0.56 : 0.34;
        st.rotorGroup.rotation.y +=
          speed * safeDt * (idx === 0 ? 1 : -1);
      }

      if (st.codonGroup) {
        st.codonGroup.visible =
          options.showCodons && (isSelectedKind || options.selectedKind === null);
      }

      (Object.keys(st.partMaterials) as MolecularPartId[]).forEach((pid) => {
        const mat = st.partMaterials[pid];
        if (!mat) return;
        const isPartSelected = isSelectedKind && options.selectedPart === pid;
        const isPartHovered =
          (isHoveredKind || isSelectedKind) && options.hoveredPart === pid;

        const targetEmissive = isPartSelected
          ? 0.52
          : isPartHovered
            ? 0.28
            : isSelectedKind
              ? 0.08
              : isHoveredKind
                ? 0.12
                : 0.0;
        mat.emissiveIntensity = THREE.MathUtils.damp(
          mat.emissiveIntensity,
          targetEmissive,
          10,
          safeDt,
        );
      });

      if (kind === 'rna') {
        st.codonArcMaterials.forEach((arcMat, cIdx) => {
          const activeCodon = options.selectedCodonIndex === cIdx;
          arcMat.emissiveIntensity = activeCodon ? 1.15 : 0.45;
          arcMat.opacity = activeCodon ? 1.0 : 0.88;
        });
        st.codonSprites.forEach((sprite, cIdx) => {
          const activeCodon = options.selectedCodonIndex === cIdx;
          const targetSx = activeCodon ? 0.44 : 0.38;
          const targetSy = activeCodon ? 0.165 : 0.142;
          sprite.scale.x = THREE.MathUtils.damp(
            sprite.scale.x,
            targetSx,
            10,
            safeDt,
          );
          sprite.scale.y = THREE.MathUtils.damp(
            sprite.scale.y,
            targetSy,
            10,
            safeDt,
          );
        });
      }

      // Nhấn nhẹ tỷ lệ khối được rê chuột / chọn trên kệ
      const targetScale = isSelectedKind
        ? SHELF_MOLECULAR_SCALE * 1.035
        : isHoveredKind
          ? SHELF_MOLECULAR_SCALE * 1.02
          : SHELF_MOLECULAR_SCALE;
      const nextScale = THREE.MathUtils.damp(
        st.root.scale.x,
        targetScale,
        10,
        safeDt,
      );
      if (Math.abs(nextScale - st.root.scale.x) > 1e-5) {
        const meta = SHELF_MOLECULAR_MAP[kind];
        st.root.scale.setScalar(nextScale);
        // Giữ đáy đế cố định tại mặt kệ tầng 2 (y = 2.302 m) khi zoom nhẹ
        st.root.position.y = SHELF_2_TOP_Y + WALL_SHELF_SURFACE_CLEARANCE_M;
        _colorTmp.set(meta.accentHex); // chạm không cấp phát mới
      }
    });
  }

  function getStationWorldCenter(
    kind: ShelfMolecularKind,
    out: THREE.Vector3,
  ): boolean {
    const st = stations[kind];
    if (!st) return false;
    st.root.updateMatrixWorld(true);
    _centerTmp.set(0, 1.35, 0);
    st.root.localToWorld(_centerTmp);
    out.copy(_centerTmp);
    return true;
  }

  return {
    group,
    stationRoots,
    partInteractiveMeshes,
    standHitProxies,
    getStationWorldCenter,
    update,
    dispose: () => {
      allDisposables.forEach((d) => d.dispose());
    },
  };
}
