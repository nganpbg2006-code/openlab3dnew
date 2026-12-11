import * as THREE from 'three';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';

export const BENT_IRON_BASE_MASS_G = 8.5;
export const BENT_IRON_TOTAL_HEIGHT_M = 0.185;
export const BENT_IRON_WIRE_RADIUS_M = 0.0022;
export const BENT_IRON_DEFAULT_SUBMERGED_M = 0.055;
export const BENT_IRON_MAX_SUBMERGED_M = 0.138;

export const FE_AGNO3_COLORLESS_HEX = '#F8FAFC';
export const FE_AGNO3_FE2_HEX = '#A8D5BA';
export const FE_AGNO3_FE3_HEX = '#C88A2B';

export type FeAgNO3RatioMode =
  | 'auto'
  | 'deficient'
  | 'exact-fe2'
  | 'intermediate'
  | 'excess-fe3';

export type FeAgNO3CaseId =
  | 'deficient'
  | 'exact-fe2'
  | 'intermediate'
  | 'exact-fe3'
  | 'excess-fe3';

export interface FeAgNO3StoichOptions {
  ironMassG?: number;
  agNO3Mmol?: number;
  ratioMode?: FeAgNO3RatioMode;
  molarRatioK?: number;
  excessAgNO3?: boolean;
}

export interface FeAgNO3StoichSummary {
  caseId: FeAgNO3CaseId;
  caseNumber: 1 | 2 | 3;
  k: number;
  nFeMol: number;
  nAgNO3Mol: number;
  reactedFeMol: number;
  excessFeMol: number;
  feNO32Mol: number;
  feNO33Mol: number;
  agMol: number;
  excessAgNO3Mol: number;
  dissolvedFeFraction: number;
  feDissolvedCompletely: boolean;
  qualitativeTag: 'Thiếu' | 'Vừa đủ' | 'Trung gian' | 'Dư';
  statusLabelVi: string;
  equationPrimary: string;
  equationSecondary?: string;
  equationDisplay: string;
  productsListVi: string[];
  explanationVi: string;
  phenomenonVi: string;
  targetColorHex: string;
  colorLabelVi: string;
}

interface CrystalSlotMeta {
  localY: number;
  baseMatrix: THREE.Matrix4;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  targetScale: THREE.Vector3;
  appearAt: number;
}

interface SheathSlotMeta {
  localY: number;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  targetScale: THREE.Vector3;
  appearAt: number;
}

interface MoundSlotMeta {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  targetScale: THREE.Vector3;
  appearAt: number;
}

interface FlecksMeta {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  phase: number;
  speed: number;
  flutterAmp: number;
  scale: number;
  rotY: number;
}

// Pre-allocated scratch math objects (zero GC in 60 FPS animation loop)
const _tmpMat4 = new THREE.Matrix4();
const _tmpVec3 = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _zeroScale = new THREE.Vector3(0, 0, 0);
const _tmpEuler = new THREE.Euler();
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpColorC = new THREE.Color();
const _tmpColorMix = new THREE.Color();

let cachedIronBumpTexture: THREE.CanvasTexture | null = null;
let cachedSilverBumpTexture: THREE.CanvasTexture | null = null;

function smoothStep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Ánh xạ chế độ định tính (Thiếu / Vừa đủ / Trung gian / Dư) hoặc tự động sang tỉ lệ mol k = n_AgNO3 / n_Fe.
 */
export function mapQualitativeModeToK(
  mode: FeAgNO3RatioMode | undefined,
  computedK: number,
  explicitK?: number,
): number {
  switch (mode) {
    case 'deficient':
      return typeof explicitK === 'number' && explicitK > 0 && explicitK < 2
        ? explicitK
        : 1.0;
    case 'exact-fe2':
      return 2.0;
    case 'intermediate':
      return typeof explicitK === 'number' && explicitK > 2 && explicitK < 3
        ? explicitK
        : 2.5;
    case 'excess-fe3':
      return typeof explicitK === 'number' && explicitK >= 3 ? explicitK : 3.5;
    case 'auto':
    default:
      if (typeof explicitK === 'number' && Number.isFinite(explicitK) && explicitK >= 0) {
        return explicitK;
      }
      return Math.max(0, computedK);
  }
}

/**
 * Nội suy màu tuyến tính giữa xanh lục nhạt Fe(II) (#A8D5BA) và vàng nâu Fe(III) (#C88A2B)
 * theo giá trị k ∈ [2, 3].
 */
export function interpolateFeAgNO3TargetCssHex(k: number): string {
  if (k <= 2) return FE_AGNO3_FE2_HEX;
  if (k >= 3) return FE_AGNO3_FE3_HEX;
  const t = THREE.MathUtils.clamp(k - 2, 0, 1);
  const c1 = new THREE.Color(FE_AGNO3_FE2_HEX);
  const c2 = new THREE.Color(FE_AGNO3_FE3_HEX);
  c1.lerp(c2, t);
  return `#${c1.getHexString().toUpperCase()}`;
}

/**
 * Giải đầy đủ bài toán tỉ lệ mol k = n_AgNO3 / n_Fe cho 3 trường hợp chuẩn hóa:
 *  - Trường hợp 1 (k <= 2): Fe + 2AgNO3 -> Fe(NO3)2 + 2Ag↓ (k < 2 còn Fe dư; k = 2 vừa đủ Fe(II))
 *  - Trường hợp 2 (2 < k < 3): Hỗn hợp Fe(NO3)2 + Fe(NO3)3 + Ag↓ (Fe tan hết)
 *  - Trường hợp 3 (k >= 3): Fe + 3AgNO3 -> Fe(NO3)3 + 3Ag↓ (k > 3 còn AgNO3 dư; Fe tan hết)
 */
export function resolveFeAgNO3Stoichiometry(
  options: FeAgNO3StoichOptions = {},
): FeAgNO3StoichSummary {
  const ironMassG = Math.max(0.01, options.ironMassG ?? BENT_IRON_BASE_MASS_G);
  const nFeMol = ironMassG / 56;
  const hasExplicitAgMmol =
    typeof options.agNO3Mmol === 'number' && Number.isFinite(options.agNO3Mmol);
  const rawAgMol = hasExplicitAgMmol ? Math.max(0, options.agNO3Mmol! / 1000) : 0;
  const computedK = nFeMol > 0 && hasExplicitAgMmol ? rawAgMol / nFeMol : options.excessAgNO3 ? 3.5 : 1.0;

  const mode = options.ratioMode ?? 'auto';
  const k = mapQualitativeModeToK(
    mode,
    computedK,
    options.molarRatioK,
  );

  // Khi người dùng chọn chế độ định tính hoặc ghi đè k, lượng AgNO3 hiệu dụng quy đổi đồng bộ theo k * nFeMol
  const nAgNO3Mol =
    mode !== 'auto' || typeof options.molarRatioK === 'number' || !hasExplicitAgMmol
      ? k * nFeMol
      : rawAgMol;

  const eps = 0.015; // Dung sai làm tròn ~0.015 quanh mốc k = 2 và k = 3

  // Trường hợp 1: k <= 2
  if (k <= 2 + eps) {
    const isExact2 = Math.abs(k - 2) <= eps;
    const effectiveK = isExact2 ? 2 : Math.max(0, Math.min(2, k));
    const reactedFeMol = isExact2 ? nFeMol : Math.min(nFeMol, nAgNO3Mol / 2);
    const excessFeMol = Math.max(0, nFeMol - reactedFeMol);
    const feNO32Mol = reactedFeMol;
    const agMol = isExact2 ? 2 * nFeMol : Math.min(nAgNO3Mol, 2 * nFeMol);
    const dissolvedFeFraction = THREE.MathUtils.clamp(effectiveK / 2, 0, 1);

    const productsListVi = isExact2
      ? [
          'Dung dịch Fe(NO₃)₂ (màu xanh lục nhạt)',
          'Kết tủa Ag↓ trắng bạc bám và lắng đáy (Fe tan hết)',
        ]
      : [
          'Dung dịch Fe(NO₃)₂ (màu xanh lục nhạt)',
          'Kết tủa Ag↓ trắng bạc bám trên bề mặt Fe và rơi nhẹ xuống đáy',
          'Fe rắn còn dư',
        ];

    return {
      caseId: isExact2 ? 'exact-fe2' : 'deficient',
      caseNumber: 1,
      k: Number(k.toFixed(3)),
      nFeMol,
      nAgNO3Mol,
      reactedFeMol,
      excessFeMol,
      feNO32Mol,
      feNO33Mol: 0,
      agMol,
      excessAgNO3Mol: 0,
      dissolvedFeFraction,
      feDissolvedCompletely: isExact2,
      qualitativeTag: isExact2 ? 'Vừa đủ' : 'Thiếu',
      statusLabelVi: isExact2
        ? 'Vừa đủ tạo Fe(II) · k = 2'
        : `Thiếu AgNO₃ · k = ${k.toFixed(2).replace('.', ',')} < 2`,
      equationPrimary: 'Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓',
      equationDisplay: 'Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓',
      productsListVi,
      explanationVi: isExact2
        ? 'Tỉ lệ mol n(AgNO₃) : n(Fe) = 2 : 1 vừa đủ. Sắt khử hoàn toàn Ag⁺ tạo muối sắt(II) nitrat Fe(NO₃)₂ và kim loại bạc.'
        : 'AgNO₃ thiếu (k < 2) nên Fe còn dư; lượng Fe dư giữ cho sản phẩm chỉ dừng ở muối sắt(II) Fe(NO₃)₂.',
      phenomenonVi: isExact2
        ? 'Mẫu sắt tan hết; lớp bạc (Ag) trắng sáng ánh kim kết tủa và rơi xuống đáy; dung dịch không màu chuyển dần sang xanh lục nhạt (#A8D5BA, độ trong suốt cao).'
        : 'Thanh sắt tan một phần; lớp kim loại trắng bạc (Ag) ánh kim bám lên bề mặt sắt và rơi nhẹ xuống đáy; dung dịch không màu chuyển dần sang xanh lục nhạt (#A8D5BA).',
      targetColorHex: FE_AGNO3_FE2_HEX,
      colorLabelVi: 'Xanh lục nhạt Fe(NO₃)₂',
    };
  }

  // Trường hợp 2: 2 < k < 3
  if (k < 3 - eps) {
    const reactedFeMol = nFeMol;
    const feNO33Mol = Math.max(0, (k - 2) * nFeMol);
    const feNO32Mol = Math.max(0, nFeMol - feNO33Mol);
    const agMol = nAgNO3Mol;
    const targetHex = interpolateFeAgNO3TargetCssHex(k);

    return {
      caseId: 'intermediate',
      caseNumber: 2,
      k: Number(k.toFixed(3)),
      nFeMol,
      nAgNO3Mol,
      reactedFeMol,
      excessFeMol: 0,
      feNO32Mol,
      feNO33Mol,
      agMol,
      excessAgNO3Mol: 0,
      dissolvedFeFraction: 1,
      feDissolvedCompletely: true,
      qualitativeTag: 'Trung gian',
      statusLabelVi: `Trung gian · 2 < k = ${k.toFixed(2).replace('.', ',')} < 3`,
      equationPrimary: 'Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓',
      equationSecondary: 'Fe(NO₃)₂ + AgNO₃ → Fe(NO₃)₃ + Ag↓ (xảy ra một phần)',
      equationDisplay:
        '1) Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓  |  2) Fe(NO₃)₂ + AgNO₃ → Fe(NO₃)₃ + Ag↓ (một phần)',
      productsListVi: [
        `Hỗn hợp dung dịch Fe(NO₃)₂ (${Math.round((3 - k) * 100)}%) và Fe(NO₃)₃ (${Math.round((k - 2) * 100)}%)`,
        'Lượng lớn kết tủa Ag↓ trắng bạc lắng đáy (Fe tan hoàn toàn)',
      ],
      explanationVi:
        'Phản ứng xảy ra theo 2 giai đoạn: đầu tiên Fe phản ứng hết với AgNO₃ tạo Fe(NO₃)₂; lượng AgNO₃ còn lại oxi hóa một phần Fe(NO₃)₂ thành Fe(NO₃)₃, tạo hỗn hợp 2 muối.',
      phenomenonVi:
        'Mẫu sắt tan hết hoàn toàn, tạo lượng lớn kết tủa trắng bạc (Ag) lắng xuống đáy bình. Dung dịch chuyển mượt từ không màu → thoáng xanh lục nhạt → vàng xanh / vàng nhạt.',
      targetColorHex: targetHex,
      colorLabelVi: k < 2.5 ? 'Vàng xanh (Fe²⁺/Fe³⁺)' : 'Vàng nhạt ánh nâu (Fe²⁺/Fe³⁺)',
    };
  }

  // Trường hợp 3: k >= 3
  const isExact3 = Math.abs(k - 3) <= eps;
  const reactedFeMol = nFeMol;
  const feNO33Mol = nFeMol;
  const agMol = 3 * nFeMol;
  const excessAgNO3Mol = isExact3 ? 0 : Math.max(0, nAgNO3Mol - 3 * nFeMol);

  return {
    caseId: isExact3 ? 'exact-fe3' : 'excess-fe3',
    caseNumber: 3,
    k: Number(k.toFixed(3)),
    nFeMol,
    nAgNO3Mol,
    reactedFeMol,
    excessFeMol: 0,
    feNO32Mol: 0,
    feNO33Mol,
    agMol,
    excessAgNO3Mol,
    dissolvedFeFraction: 1,
    feDissolvedCompletely: true,
    qualitativeTag: isExact3 ? 'Vừa đủ' : 'Dư',
    statusLabelVi: isExact3
      ? 'Vừa đủ lên Fe(III) · k = 3'
      : `Dư AgNO₃ · k = ${k.toFixed(2).replace('.', ',')} > 3`,
    equationPrimary: 'Fe + 3AgNO₃ → Fe(NO₃)₃ + 3Ag↓',
    equationSecondary:
      '1) Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓  →  2) Fe(NO₃)₂ + AgNO₃ → Fe(NO₃)₃ + Ag↓',
    equationDisplay: 'Fe + 3AgNO₃ → Fe(NO₃)₃ + 3Ag↓',
    productsListVi: isExact3
      ? [
          'Dung dịch Fe(NO₃)₃ (màu vàng nâu)',
          'Nhiều kết tủa Ag↓ trắng bạc lắng đáy (Fe tan hoàn toàn)',
        ]
      : [
          'Dung dịch Fe(NO₃)₃ (màu vàng nâu)',
          'Nhiều kết tủa Ag↓ trắng bạc lắng đáy (Fe tan hoàn toàn)',
          'AgNO₃ còn dư trong dung dịch',
        ],
    explanationVi:
      'Xảy ra 2 giai đoạn liên tiếp: do AgNO₃ dư có tính oxi hóa mạnh nên sau khi tạo Fe(NO₃)₂, AgNO₃ tiếp tục oxi hóa hết Fe(NO₃)₂ thành Fe(NO₃)₃.',
    phenomenonVi:
      'Mẫu sắt tan hết hoàn toàn, tạo nhiều kết tủa trắng bạc (Ag) lắng xuống đáy bình. Dung dịch chuyển màu mượt mà theo 2 nhịp: không màu → thoáng xanh lục nhạt → chuyển hẳn sang vàng nâu (#C88A2B).',
    targetColorHex: FE_AGNO3_FE3_HEX,
    colorLabelVi: 'Vàng nâu Fe(NO₃)₃',
  };
}

function getBrushedIronBumpTexture(): THREE.CanvasTexture {
  if (cachedIronBumpTexture) return cachedIronBumpTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y++) {
      const v = 112 + Math.floor(Math.sin(y * 1.7) * 16 + ((y * 37) % 19));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.userData.__sharedCache = true;
  cachedIronBumpTexture = tex;
  return tex;
}

function getSilverCrystalBumpTexture(): THREE.CanvasTexture {
  if (cachedSilverBumpTexture) return cachedSilverBumpTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, 128, 128);
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const r = 1.2 + rand() * 3.4;
      const lum = Math.floor(135 + rand() * 120);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.userData.__sharedCache = true;
  cachedSilverBumpTexture = tex;
  return tex;
}

function createBentIronCurve(): THREE.CatmullRomCurve3 {
  // Toàn bộ đường cong nằm gọn trong bán kính <= 0.0085 m (đường kính ~17 mm),
  // lọt êm qua cổ lọ AgNO3 (r_trong = 0.0233 m) và cốc 100ml (r_trong = 0.0232 m).
  // Đáy dưới chạm sát y = 0.0022 (cộng bán kính dây 0.0022 = yMin 0.0000).
  const pts = [
    new THREE.Vector3(-0.0046, 0.1835, 0.0),
    new THREE.Vector3(-0.0046, 0.125, 0.0),
    new THREE.Vector3(-0.0046, 0.068, 0.0),
    new THREE.Vector3(-0.0048, 0.022, 0.0),
    new THREE.Vector3(-0.0042, 0.0085, 0.0),
    new THREE.Vector3(0.0004, 0.0024, 0.0),
    new THREE.Vector3(0.0052, 0.0085, 0.0),
    new THREE.Vector3(0.0064, 0.024, 0.0),
    new THREE.Vector3(0.0062, 0.044, 0.0012),
    new THREE.Vector3(0.0044, 0.056, 0.0026),
  ];
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
}

/**
 * Dựng mô hình 3D PBR cho "Thanh sắt uốn cong (Fe)" gồm:
 * - Thân thanh sắt thẳng đứng + đầu uốn cong chữ U nhỏ gọn (cao 185 mm, rộng 16 mm)
 *   có hỗ trợ mòn/tan dần phần ngập dung dịch theo tỉ lệ mol k
 * - Lớp áo tinh thể Bạc (Ag) kết tủa dạng InstancedMesh bám dọc theo đường cong
 *   chỉ hiển thị trong vùng `localY <= submergedCutoffY` (trên mặt thoáng vẫn giữ nguyên màu xám sắt)
 * - Các hạt tinh thể Bạc li ti bong nhẹ rơi xuống và cụm kết tủa Ag lắng đáy bình
 */
export function buildBentIronRodModel(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bent_iron_rod_root';

  const ironBodyGroup = new THREE.Group();
  ironBodyGroup.name = 'body';
  group.add(ironBodyGroup);

  const curve = createBentIronCurve();
  const rodRadius = BENT_IRON_WIRE_RADIUS_M;
  const tubularSegments = 96;
  const radialSegments = 18;

  // 1. Thân sắt nguyên chất (xám sắt ánh kim, giữ nguyên trên mặt thoáng)
  const tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, rodRadius, radialSegments, false);
  const posAttr = tubeGeo.getAttribute('position') as THREE.BufferAttribute;
  const basePositions = new Float32Array(posAttr.array as Float32Array);
  const spinePositions = new Float32Array(posAttr.count * 3);
  const ringStride = radialSegments + 1;
  for (let i = 0; i <= tubularSegments; i++) {
    const center = curve.getPointAt(i / tubularSegments);
    for (let j = 0; j < ringStride; j++) {
      const idx = (i * ringStride + j) * 3;
      spinePositions[idx] = center.x;
      spinePositions[idx + 1] = center.y;
      spinePositions[idx + 2] = center.z;
    }
  }
  tubeGeo.userData.basePositions = basePositions;
  tubeGeo.userData.spinePositions = spinePositions;

  const ironMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x646b75),
    metalness: 0.88,
    roughness: 0.36,
    clearcoat: 0.16,
    clearcoatRoughness: 0.28,
    bumpMap: getBrushedIronBumpTexture(),
    bumpScale: 0.00045,
  });

  const ironMesh = new THREE.Mesh(tubeGeo, ironMat);
  ironMesh.name = 'iron_rod_mesh';
  ironMesh.castShadow = true;
  ironMesh.receiveShadow = true;
  ironBodyGroup.add(ironMesh);

  // Hai đầu bịt tròn cho đầu trên (tay cầm) và đầu móc uốn cong
  const capGeo = new THREE.SphereGeometry(rodRadius * 1.02, 14, 12);
  const topCap = new THREE.Mesh(capGeo, ironMat);
  topCap.name = 'handle';
  topCap.position.set(-0.0046, 0.1835, 0.0);
  topCap.castShadow = true;
  ironBodyGroup.add(topCap);

  // Vòng đánh dấu tay cầm nhẹ ở đỉnh thanh sắt giúp học sinh dễ nhận biết khi nhúng trong lọ nâu
  const collarGeo = new THREE.CylinderGeometry(rodRadius * 1.28, rodRadius * 1.28, 0.012, 18);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.42,
  });
  const topCollar = new THREE.Mesh(collarGeo, collarMat);
  topCollar.position.set(-0.0046, 0.174, 0.0);
  ironBodyGroup.add(topCollar);

  const tipCap = new THREE.Mesh(capGeo, ironMat);
  tipCap.name = 'iron_tip_cap';
  tipCap.position.copy(curve.getPoint(1));
  ironBodyGroup.add(tipCap);

  // 2. Vật liệu Bạc (Ag) kết tủa chuẩn PBR (#F1F5F9, metalness 0.95, roughness 0.18)
  const silverCoatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xf1f5f9),
    emissive: new THREE.Color(0x94a3b8),
    emissiveIntensity: 0.14,
    metalness: 0.95,
    roughness: 0.18,
    bumpMap: getSilverCrystalBumpTexture(),
    bumpScale: 0.0008,
  });

  // 2a. Lớp bọc sần kim loại bạc (InstancedMesh các đốt phồng dọc theo nửa dưới đường cong)
  const sheathSlots: SheathSlotMeta[] = [];
  const sheathGeo = new THREE.SphereGeometry(rodRadius * 1.22, 12, 10);
  const sheathSampleCount = 86;
  const upAxis = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < sheathSampleCount; i++) {
    const t = i / (sheathSampleCount - 1);
    const pt = curve.getPointAt(t);
    if (pt.y > BENT_IRON_MAX_SUBMERGED_M + 0.004) continue;
    const tangent = curve.getTangentAt(t).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(upAxis, tangent);
    const bulge = 1.0 + 0.18 * Math.sin(i * 2.7) + 0.1 * Math.cos(i * 4.3);
    sheathSlots.push({
      localY: pt.y,
      position: pt.clone(),
      quaternion: quat,
      targetScale: new THREE.Vector3(bulge, 1.35, bulge),
      appearAt: (i % 7) * 0.035,
    });
  }

  const silverSheathInst = new THREE.InstancedMesh(
    sheathGeo,
    silverCoatMat,
    Math.max(1, sheathSlots.length),
  );
  silverSheathInst.name = 'silver_sheath_instanced';
  silverSheathInst.castShadow = true;
  silverSheathInst.receiveShadow = true;
  silverSheathInst.frustumCulled = false;

  for (let i = 0; i < sheathSlots.length; i++) {
    _tmpMat4.compose(sheathSlots[i].position, sheathSlots[i].quaternion, _zeroScale);
    silverSheathInst.setMatrixAt(i, _tmpMat4);
  }
  silverSheathInst.instanceMatrix.needsUpdate = true;
  silverSheathInst.visible = false;
  silverSheathInst.userData.slots = sheathSlots;
  ironBodyGroup.add(silverSheathInst);

  // 2b. Tinh thể Bạc (Ag) đa diện lấp lánh bám quanh phần sắt ngập
  const crystalSlots: CrystalSlotMeta[] = [];
  const crystalGeo = new THREE.DodecahedronGeometry(0.00115, 0);
  let seed = 9137;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const crystalSampleCount = 148;
  const baseNormalRef = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < crystalSampleCount; i++) {
    const t = 0.28 + (i / (crystalSampleCount - 1)) * 0.72;
    const pt = curve.getPointAt(Math.min(1, t));
    if (pt.y > BENT_IRON_MAX_SUBMERGED_M + 0.003) continue;

    const tangent = curve.getTangentAt(Math.min(1, t)).normalize();
    const angle = rand() * Math.PI * 2;
    const orthoA = new THREE.Vector3().crossVectors(tangent, baseNormalRef);
    if (orthoA.lengthSq() < 1e-6) {
      orthoA.crossVectors(tangent, new THREE.Vector3(1, 0, 0));
    }
    orthoA.normalize();
    const orthoB = new THREE.Vector3().crossVectors(tangent, orthoA).normalize();

    const radialDir = new THREE.Vector3()
      .addScaledVector(orthoA, Math.cos(angle))
      .addScaledVector(orthoB, Math.sin(angle))
      .normalize();

    const offsetDist = rodRadius * (0.96 + rand() * 0.36);
    const pos = pt.clone().addScaledVector(radialDir, offsetDist);
    const euler = new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    const quat = new THREE.Quaternion().setFromEuler(euler);
    const sBase = 0.65 + rand() * 0.95;
    const scaleVec = new THREE.Vector3(
      sBase * (0.85 + rand() * 0.45),
      sBase * (0.85 + rand() * 0.55),
      sBase * (0.85 + rand() * 0.45),
    );
    const mat = new THREE.Matrix4().compose(pos, quat, _zeroScale);
    crystalSlots.push({
      localY: pt.y,
      baseMatrix: mat,
      position: pos,
      quaternion: quat,
      targetScale: scaleVec,
      appearAt: rand() * 0.32,
    });
  }

  const silverCrystalInst = new THREE.InstancedMesh(
    crystalGeo,
    silverCoatMat,
    Math.max(1, crystalSlots.length),
  );
  silverCrystalInst.name = 'silver_crystal_instanced';
  silverCrystalInst.castShadow = false;
  silverCrystalInst.frustumCulled = false;
  for (let i = 0; i < crystalSlots.length; i++) {
    silverCrystalInst.setMatrixAt(i, crystalSlots[i].baseMatrix);
  }
  silverCrystalInst.instanceMatrix.needsUpdate = true;
  silverCrystalInst.visible = false;
  silverCrystalInst.userData.slots = crystalSlots;
  ironBodyGroup.add(silverCrystalInst);

  // 2c. Cụm kết tủa Bạc (Ag↓) lắng ở đáy bình (tăng mạnh khi Fe tan hoàn toàn ở k >= 2)
  const moundCount = 28;
  const moundGeo = new THREE.DodecahedronGeometry(0.00145, 0);
  const moundInst = new THREE.InstancedMesh(moundGeo, silverCoatMat, moundCount);
  moundInst.name = 'silver_precipitate_mound';
  moundInst.frustumCulled = false;
  moundInst.visible = false;
  const moundSlots: MoundSlotMeta[] = [];
  for (let i = 0; i < moundCount; i++) {
    const rAngle = rand() * Math.PI * 2;
    const rDist = 0.001 + rand() * 0.0105; // Giữ < 0.013 m để lọt gọn trong cốc & lọ
    const pos = new THREE.Vector3(
      Math.cos(rAngle) * rDist,
      0.0014 + rand() * 0.0022,
      Math.sin(rAngle) * rDist,
    );
    const quat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI),
    );
    const s = 0.75 + rand() * 0.95;
    moundSlots.push({
      position: pos,
      quaternion: quat,
      targetScale: new THREE.Vector3(s * 1.15, s * 0.72, s * 1.15),
      appearAt: rand() * 0.45,
    });
    _tmpMat4.compose(pos, quat, _zeroScale);
    moundInst.setMatrixAt(i, _tmpMat4);
  }
  moundInst.instanceMatrix.needsUpdate = true;
  moundInst.userData.slots = moundSlots;
  group.add(moundInst);

  // 3. Hạt bạc li ti bong nhẹ rơi lắng xuống đáy lọ/cốc (InstancedMesh 36 hạt)
  const fleckCount = 36;
  const fleckGeo = new THREE.OctahedronGeometry(0.00085, 0);
  const fleckMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xf8fafc),
    emissive: new THREE.Color(0xcbd5e1),
    emissiveIntensity: 0.22,
    metalness: 0.95,
    roughness: 0.16,
  });
  const flecksInst = new THREE.InstancedMesh(fleckGeo, fleckMat, fleckCount);
  flecksInst.name = 'silver_flecks_instanced';
  flecksInst.frustumCulled = false;
  flecksInst.visible = false;

  const flecksMeta: FlecksMeta[] = [];
  for (let i = 0; i < fleckCount; i++) {
    const tCurve = 0.42 + rand() * 0.56;
    const pt = curve.getPointAt(Math.min(1, tCurve));
    const rAngle = rand() * Math.PI * 2;
    const endRadius = 0.002 + rand() * 0.011; // Luôn <= 0.013 m, chống xuyên thành cốc/lọ
    const startPos = new THREE.Vector3(
      pt.x + (rand() - 0.5) * 0.004,
      Math.max(0.006, pt.y),
      pt.z + (rand() - 0.5) * 0.004,
    );
    const endPos = new THREE.Vector3(
      Math.cos(rAngle) * endRadius,
      0.0012 + rand() * 0.0016,
      Math.sin(rAngle) * endRadius,
    );
    flecksMeta.push({
      startPos,
      endPos,
      phase: rand(),
      speed: 0.16 + rand() * 0.16,
      flutterAmp: 0.0008 + rand() * 0.0012,
      scale: 0.65 + rand() * 0.75,
      rotY: rand() * Math.PI * 2,
    });
    _tmpMat4.compose(startPos, _tmpQuat, _zeroScale);
    flecksInst.setMatrixAt(i, _tmpMat4);
  }
  flecksInst.instanceMatrix.needsUpdate = true;
  flecksInst.userData.flecks = flecksMeta;
  group.add(flecksInst);

  // Đảm bảo min.y của hình học >= 0 (chống xuyên mặt bàn / đáy lọ)
  const box = new THREE.Box3().setFromObject(ironBodyGroup);
  if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.00005) {
    ironBodyGroup.position.y -= box.min.y;
  }

  return group;
}

function updateIronDissolutionGeometry(
  instanceRoot: THREE.Object3D,
  progress: number,
  submergedCutoffY: number,
  k: number,
): void {
  const ironMesh = instanceRoot.getObjectByName('iron_rod_mesh') as
    | THREE.Mesh
    | undefined;
  const tipCap = instanceRoot.getObjectByName('iron_tip_cap') as
    | THREE.Mesh
    | undefined;
  if (!ironMesh || !(ironMesh.geometry instanceof THREE.BufferGeometry)) return;

  const geo = ironMesh.geometry;
  const basePos = geo.userData.basePositions as Float32Array | undefined;
  const spinePos = geo.userData.spinePositions as Float32Array | undefined;
  if (!basePos || !spinePos) return;

  const clampedP = THREE.MathUtils.clamp(progress, 0, 1);
  const fullDissolve = k >= 2 - 0.015;
  const dissolveExtent = fullDissolve
    ? smoothStep01((clampedP - 0.14) / 0.84)
    : THREE.MathUtils.clamp(k / 2, 0.12, 0.98) * smoothStep01(clampedP) * 0.42;

  const key = `${dissolveExtent.toFixed(3)}|${submergedCutoffY.toFixed(4)}|${fullDissolve ? 1 : 0}`;
  if (geo.userData.__lastDissolveKey === key) return;
  geo.userData.__lastDissolveKey = key;

  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const radialScaleSubmerged = Math.max(0, 1 - dissolveExtent);

  for (let idx = 0; idx < posAttr.count; idx++) {
    const i3 = idx * 3;
    const sy = spinePos[i3 + 1];
    if (sy > submergedCutoffY) {
      arr[i3] = basePos[i3];
      arr[i3 + 1] = basePos[i3 + 1];
      arr[i3 + 2] = basePos[i3 + 2];
    } else {
      // Tạo độ thuôn mượt quanh mặt thoáng để tránh khấc gắt
      const edgeT = THREE.MathUtils.clamp((submergedCutoffY - sy) / 0.012, 0, 1);
      const localScale = THREE.MathUtils.lerp(1, radialScaleSubmerged, edgeT);
      const sx = spinePos[i3];
      const sz = spinePos[i3 + 2];
      arr[i3] = sx + (basePos[i3] - sx) * localScale;
      arr[i3 + 1] = sy + (basePos[i3 + 1] - sy) * localScale;
      arr[i3 + 2] = sz + (basePos[i3 + 2] - sz) * localScale;
    }
  }
  posAttr.needsUpdate = true;

  if (tipCap) {
    if (tipCap.position.y <= submergedCutoffY) {
      tipCap.visible = radialScaleSubmerged > 0.03;
      tipCap.scale.setScalar(Math.max(0.01, radialScaleSubmerged));
    } else {
      tipCap.visible = true;
      tipCap.scale.setScalar(1);
    }
  }
}

function updateSilverCoatingMatrices(
  instanceRoot: THREE.Object3D,
  progress: number,
  submergedCutoffY: number,
  k: number,
  isDippedInVessel: boolean,
): void {
  const clampedP = THREE.MathUtils.clamp(progress, 0, 1);
  const cutoff = THREE.MathUtils.clamp(
    submergedCutoffY,
    0.012,
    BENT_IRON_MAX_SUBMERGED_M,
  );
  const fullDissolve = k >= 2 - 0.015;
  const lastStateKey = `${clampedP.toFixed(3)}|${cutoff.toFixed(4)}|${k.toFixed(2)}|${isDippedInVessel ? 1 : 0}`;
  if (instanceRoot.userData.__lastSilverCoatKey === lastStateKey) {
    return;
  }
  instanceRoot.userData.__lastSilverCoatKey = lastStateKey;

  // Khi k >= 2 (Fe tan hết hoàn toàn), lớp Ag bám trên phần ngập bong dần xuống đáy khi Fe biến mất
  const rodShedFactor = fullDissolve
    ? 1 - smoothStep01((clampedP - 0.62) / 0.36) * 0.92
    : 1;

  const sheathInst = instanceRoot.getObjectByName('silver_sheath_instanced') as
    | THREE.InstancedMesh
    | undefined;
  const crystalInst = instanceRoot.getObjectByName('silver_crystal_instanced') as
    | THREE.InstancedMesh
    | undefined;
  const moundInst = instanceRoot.getObjectByName('silver_precipitate_mound') as
    | THREE.InstancedMesh
    | undefined;

  if (sheathInst) {
    const slots = (sheathInst.userData.slots as SheathSlotMeta[] | undefined) ?? [];
    if (clampedP <= 0.015 || rodShedFactor <= 0.09) {
      sheathInst.visible = false;
    } else {
      sheathInst.visible = true;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (s.localY > cutoff) {
          _tmpMat4.compose(s.position, s.quaternion, _zeroScale);
          sheathInst.setMatrixAt(i, _tmpMat4);
          continue;
        }
        const localT = THREE.MathUtils.clamp(
          (clampedP - s.appearAt) / Math.max(0.2, 1 - s.appearAt),
          0,
          1,
        );
        if (localT <= 0.01) {
          _tmpMat4.compose(s.position, s.quaternion, _zeroScale);
        } else {
          const eased = 1 - Math.pow(1 - localT, 1.8);
          const grow = (0.25 + eased * 0.92) * rodShedFactor;
          _tmpScale.set(
            s.targetScale.x * grow,
            s.targetScale.y * Math.min(1.05, 0.35 + eased * 0.7) * rodShedFactor,
            s.targetScale.z * grow,
          );
          _tmpMat4.compose(s.position, s.quaternion, _tmpScale);
        }
        sheathInst.setMatrixAt(i, _tmpMat4);
      }
      sheathInst.instanceMatrix.needsUpdate = true;
    }
  }

  if (crystalInst) {
    const slots = (crystalInst.userData.slots as CrystalSlotMeta[] | undefined) ?? [];
    if (clampedP <= 0.025 || rodShedFactor <= 0.09) {
      crystalInst.visible = false;
    } else {
      crystalInst.visible = true;
      for (let i = 0; i < slots.length; i++) {
        const c = slots[i];
        if (c.localY > cutoff) {
          _tmpMat4.compose(c.position, c.quaternion, _zeroScale);
          crystalInst.setMatrixAt(i, _tmpMat4);
          continue;
        }
        const localT = THREE.MathUtils.clamp(
          (clampedP - c.appearAt) / Math.max(0.18, 1 - c.appearAt),
          0,
          1,
        );
        if (localT <= 0.01) {
          _tmpMat4.compose(c.position, c.quaternion, _zeroScale);
        } else {
          const eased = 1 - Math.pow(1 - localT, 1.75);
          const grow = (0.16 + eased * 1.15) * rodShedFactor;
          _tmpScale.copy(c.targetScale).multiplyScalar(grow);
          _tmpMat4.compose(c.position, c.quaternion, _tmpScale);
        }
        crystalInst.setMatrixAt(i, _tmpMat4);
      }
      crystalInst.instanceMatrix.needsUpdate = true;
    }
  }

  if (moundInst) {
    const slots = (moundInst.userData.slots as MoundSlotMeta[] | undefined) ?? [];
    if (!isDippedInVessel || clampedP <= 0.08) {
      moundInst.visible = false;
    } else {
      moundInst.visible = true;
      const agYieldScale = k >= 3 - 0.015 ? 1.32 : k >= 2 - 0.015 ? 1.14 : 0.62;
      for (let i = 0; i < slots.length; i++) {
        const m = slots[i];
        const localT = THREE.MathUtils.clamp(
          (clampedP - m.appearAt) / Math.max(0.25, 1 - m.appearAt),
          0,
          1,
        );
        if (localT <= 0.01) {
          _tmpMat4.compose(m.position, m.quaternion, _zeroScale);
        } else {
          const eased = smoothStep01(localT);
          _tmpScale.copy(m.targetScale).multiplyScalar(eased * agYieldScale);
          _tmpMat4.compose(m.position, m.quaternion, _tmpScale);
        }
        moundInst.setMatrixAt(i, _tmpMat4);
      }
      moundInst.instanceMatrix.needsUpdate = true;
    }
  }
}

function resolveInstanceMolarRatioK(instance: SceneInstance): number {
  const mode = instance.instanceState.ironAgNO3RatioMode ?? 'auto';
  const hasExplicitK =
    typeof instance.instanceState.ironAgNO3MolarRatioK === 'number' &&
    Number.isFinite(instance.instanceState.ironAgNO3MolarRatioK);
  const stoich = resolveFeAgNO3Stoichiometry({
    ironMassG: instance.instanceState.ironSampleMassG ?? BENT_IRON_BASE_MASS_G,
    agNO3Mmol: instance.instanceState.ironAgNO3AgMmol,
    ratioMode: mode,
    molarRatioK: hasExplicitK ? instance.instanceState.ironAgNO3MolarRatioK : undefined,
    excessAgNO3: Boolean(instance.instanceState.ironAgNO3Excess),
  });
  return stoich.k;
}

/**
 * Cập nhật trạng thái tĩnh & lớp phủ Bạc trên phần Thanh sắt uốn cong ngập dung dịch.
 * Khi rút thanh sắt ra khỏi bình, `reactionProgress` và `ironDipSubmergedHeightM` được giữ
 * nguyên để lớp bạc bám ngoài phần sắt từng ngập vẫn hiển thị rõ rệt (nếu Fe còn dư).
 */
export function applyBentIronRodStateToObject3D(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const mode = instance.instanceState.chemicalReactionMode || 'pure';
  const progress = THREE.MathUtils.clamp(
    instance.instanceState.reactionProgress ?? 0,
    0,
    1,
  );
  const submergedCutoffY = THREE.MathUtils.clamp(
    instance.instanceState.ironDipSubmergedHeightM ?? BENT_IRON_DEFAULT_SUBMERGED_M,
    0.015,
    BENT_IRON_MAX_SUBMERGED_M,
  );
  const isDippedInVessel =
    instance.instanceState.attachmentSlot === 'inside-vessel' &&
    Boolean(instance.instanceState.attachedToInstanceId);

  const effectiveProgress = mode === 'fe-agno3' || (mode === 'pure' && progress > 0.01) ? progress : 0;
  const k = resolveInstanceMolarRatioK(instance);

  updateIronDissolutionGeometry(instanceRoot, effectiveProgress, submergedCutoffY, k);
  updateSilverCoatingMatrices(
    instanceRoot,
    effectiveProgress,
    submergedCutoffY,
    k,
    isDippedInVessel,
  );

  // Hiệu ứng nung nóng / đốt sắt ngoài không khí: đỏ rực rồi xỉn màu nâu đen Fe3O4
  const ironMesh = instanceRoot.getObjectByName('iron_rod_mesh') as THREE.Mesh | undefined;
  if (ironMesh && ironMesh.material instanceof THREE.MeshPhysicalMaterial) {
    if (mode === 'o2') {
      _tmpColorA.setHex(0x646b75);
      _tmpColorB.setHex(0x271c19);
      ironMesh.material.color.lerpColors(_tmpColorA, _tmpColorB, progress);
      ironMesh.material.metalness = 0.88 - progress * 0.58;
      ironMesh.material.roughness = 0.36 + progress * 0.48;
      const heatGlow = Boolean(instance.instanceState.vesselHeating)
        ? 0.65 + 0.35 * Math.sin(progress * Math.PI)
        : Math.sin(progress * Math.PI) * 0.7;
      ironMesh.material.emissive.setHex(0xff4500);
      ironMesh.material.emissiveIntensity = heatGlow;
    } else {
      ironMesh.material.color.setHex(0x646b75);
      ironMesh.material.metalness = 0.88;
      ironMesh.material.roughness = 0.36;
      ironMesh.material.emissive.setHex(0x000000);
      ironMesh.material.emissiveIntensity = 0;
    }
  }

  const flecksInst = instanceRoot.getObjectByName('silver_flecks_instanced') as
    | THREE.InstancedMesh
    | undefined;
  if (flecksInst && (!isDippedInVessel || mode !== 'fe-agno3' || effectiveProgress <= 0.04)) {
    flecksInst.visible = false;
  }
}

/**
 * Vòng lặp 60 FPS cho Thanh sắt uốn cong:
 * - Hạ êm thanh sắt từ miệng lọ/cốc xuống ngập đầu uốn cong sau khi Smart Snap
 * - Dựng chuyển động hạt bạc li ti bong nhẹ rơi lắng xuống đáy lọ/cốc
 */
export function stepBentIronRodAnimation(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
  dt: number,
  timeSec: number,
): boolean {
  let active = false;

  // 1. Hạ êm thanh sắt xuống dung dịch sau Smart Snap
  const dipTargetY = instanceRoot.userData.bentIronDipTargetWorldY as number | undefined;
  if (typeof dipTargetY === 'number' && Number.isFinite(dipTargetY)) {
    const diff = dipTargetY - instanceRoot.position.y;
    if (Math.abs(diff) > 0.0006) {
      instanceRoot.position.y = THREE.MathUtils.damp(
        instanceRoot.position.y,
        dipTargetY,
        7.5,
        Math.min(0.05, dt),
      );
      instanceRoot.rotation.x = THREE.MathUtils.damp(instanceRoot.rotation.x, 0, 12, dt);
      instanceRoot.rotation.z = THREE.MathUtils.damp(instanceRoot.rotation.z, 0, 12, dt);
      active = true;
    } else {
      instanceRoot.position.y = dipTargetY;
      delete instanceRoot.userData.bentIronDipTargetWorldY;
    }
  }

  // 2. Hạt tinh thể bạc li ti bong nhẹ lắng xuống đáy bình
  const progress = THREE.MathUtils.clamp(
    instance.instanceState.reactionProgress ?? 0,
    0,
    1,
  );
  const mode = instance.instanceState.chemicalReactionMode || 'pure';
  const submergedCutoffY = THREE.MathUtils.clamp(
    instance.instanceState.ironDipSubmergedHeightM ?? BENT_IRON_DEFAULT_SUBMERGED_M,
    0.015,
    BENT_IRON_MAX_SUBMERGED_M,
  );
  const isDippedInVessel =
    instance.instanceState.attachmentSlot === 'inside-vessel' &&
    Boolean(instance.instanceState.attachedToInstanceId);
  const k = resolveInstanceMolarRatioK(instance);

  const flecksInst = instanceRoot.getObjectByName('silver_flecks_instanced') as
    | THREE.InstancedMesh
    | undefined;

  if (flecksInst) {
    if (!isDippedInVessel || mode !== 'fe-agno3' || progress <= 0.04) {
      flecksInst.visible = false;
    } else {
      flecksInst.visible = true;
      const flecks = (flecksInst.userData.flecks as FlecksMeta[] | undefined) ?? [];
      const densityScale = k >= 2 - 0.015 ? 1.0 : 0.72;
      const activeRatio = THREE.MathUtils.clamp(progress * 1.35 * densityScale, 0.15, 1.0);
      const settledCap = progress >= 0.99 ? 0.55 : 1.0;

      for (let i = 0; i < flecks.length; i++) {
        const f = flecks[i];
        if (f.startPos.y > submergedCutoffY + 0.004 || i / flecks.length > activeRatio) {
          _tmpMat4.compose(f.endPos, _tmpQuat, _zeroScale);
          flecksInst.setMatrixAt(i, _tmpMat4);
          continue;
        }
        const cycle = (timeSec * f.speed + f.phase) % 1;
        const fallT =
          progress >= 0.99
            ? i % 2 === 0
              ? 1.0
              : THREE.MathUtils.clamp(cycle * 1.15, 0, 1) * settledCap + (1 - settledCap)
            : THREE.MathUtils.clamp(cycle * 1.22, 0, 1);

        const easeFall = fallT < 0.85 ? fallT / 0.85 : 1.0;
        const x =
          THREE.MathUtils.lerp(f.startPos.x, f.endPos.x, easeFall) +
          Math.sin(timeSec * 3.2 + i * 1.7) * f.flutterAmp * (1 - easeFall);
        const y = THREE.MathUtils.lerp(
          Math.min(f.startPos.y, submergedCutoffY),
          f.endPos.y,
          easeFall,
        );
        const z =
          THREE.MathUtils.lerp(f.startPos.z, f.endPos.z, easeFall) +
          Math.cos(timeSec * 2.8 + i * 1.3) * f.flutterAmp * (1 - easeFall);

        _tmpVec3.set(x, y, z);
        _tmpEuler.set(timeSec * 0.9 + f.rotY, timeSec * 1.3 + f.rotY, 0);
        _tmpQuat.setFromEuler(_tmpEuler);
        const fadeOut = progress < 0.99 && fallT > 0.92 ? (1 - fallT) / 0.08 : 1.0;
        const scaleMult = k >= 2 - 0.015 ? 1.18 : 1.0;
        _tmpScale.setScalar(f.scale * scaleMult * Math.max(0.35, fadeOut));
        _tmpMat4.compose(_tmpVec3, _tmpQuat, _tmpScale);
        flecksInst.setMatrixAt(i, _tmpMat4);
      }
      flecksInst.instanceMatrix.needsUpdate = true;
      active = true;
    }
  }

  return active;
}

/**
 * Tính màu dung dịch AgNO₃ chuyển mượt theo tiến trình phản ứng và tỉ lệ mol k = n_AgNO3 / n_Fe:
 *  - k <= 2: Không màu -> xanh lục nhạt Fe²⁺ (#A8D5BA, độ trong suốt cao)
 *  - 2 < k < 3: Không màu -> thoáng xanh lục nhạt -> nội suy tuyến tính #A8D5BA ↔ #C88A2B theo (k - 2)
 *  - k >= 3: Không màu -> thoáng xanh lục nhạt -> chuyển hẳn sang vàng nâu Fe³⁺ (#C88A2B)
 */
export function computeFeAgNO3SolutionColors(
  progress: number,
  excessOrK: boolean | number,
  outBody: THREE.Color,
  outEmissive: THREE.Color,
  outCap: THREE.Color,
  outMeniscus: THREE.Color,
  explicitK?: number,
): { opacity: number; emissiveIntensity: number } {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const k =
    typeof explicitK === 'number' && Number.isFinite(explicitK)
      ? Math.max(0, explicitK)
      : typeof excessOrK === 'number' && Number.isFinite(excessOrK)
        ? Math.max(0, excessOrK)
        : excessOrK
          ? 3.5
          : 1.0;

  const eps = 0.015;
  const fe3Blend = k <= 2 + eps ? 0 : k >= 3 - eps ? 1 : THREE.MathUtils.clamp(k - 2, 0, 1);

  let greenStage: number;
  let amberStage: number;

  if (fe3Blend <= 0) {
    // Trường hợp 1 (k <= 2): chuyển mượt từ không màu -> xanh lục nhạt #A8D5BA
    greenStage = smoothStep01(p);
    amberStage = 0;
  } else if (fe3Blend < 1) {
    // Trường hợp 2 (2 < k < 3): không màu -> thoáng xanh lục nhạt -> vàng xanh/vàng nhạt (nội suy tuyến tính)
    greenStage = smoothStep01(Math.min(1, p / 0.45));
    amberStage = p > 0.45 ? smoothStep01((p - 0.45) / 0.55) * fe3Blend : 0;
  } else {
    // Trường hợp 3 (k >= 3): 2 nhịp mượt: không màu -> thoáng xanh lục nhạt -> vàng nâu #C88A2B
    greenStage = smoothStep01(Math.min(1, p / 0.35));
    amberStage = p > 0.35 ? smoothStep01((p - 0.35) / 0.65) : 0;
  }

  // Body color (#F8FAFC -> #A8D5BA -> #C88A2B)
  _tmpColorA.setHex(0xf8fafc);
  _tmpColorB.setHex(0xa8d5ba);
  _tmpColorC.setHex(0xc88a2b);
  _tmpColorMix.copy(_tmpColorA).lerp(_tmpColorB, greenStage);
  if (amberStage > 0) {
    _tmpColorMix.lerp(_tmpColorC, amberStage);
  }
  outBody.copy(_tmpColorMix);

  // Emissive subtle tint
  _tmpColorA.setHex(0x000000);
  _tmpColorB.setHex(0x2d6a4f);
  _tmpColorC.setHex(0x8a5a14);
  _tmpColorMix.copy(_tmpColorA).lerp(_tmpColorB, greenStage);
  if (amberStage > 0) {
    _tmpColorMix.lerp(_tmpColorC, amberStage);
  }
  outEmissive.copy(_tmpColorMix);

  // Surface cap
  _tmpColorA.setHex(0xffffff);
  _tmpColorB.setHex(0xcbe9d7);
  _tmpColorC.setHex(0xe2b165);
  _tmpColorMix.copy(_tmpColorA).lerp(_tmpColorB, greenStage);
  if (amberStage > 0) {
    _tmpColorMix.lerp(_tmpColorC, amberStage);
  }
  outCap.copy(_tmpColorMix);

  // Meniscus
  _tmpColorA.setHex(0xf1f5f9);
  _tmpColorB.setHex(0xdcf3e5);
  _tmpColorC.setHex(0xefca8b);
  _tmpColorMix.copy(_tmpColorA).lerp(_tmpColorB, greenStage);
  if (amberStage > 0) {
    _tmpColorMix.lerp(_tmpColorC, amberStage);
  }
  outMeniscus.copy(_tmpColorMix);

  // Độ trong suốt cao cho Fe(II) #A8D5BA, đậm vừa phải hơn khi chuyển sang Fe(III) #C88A2B
  const overallEase = smoothStep01(p);
  const opacity = 0.24 + overallEase * (0.18 + fe3Blend * 0.16);
  const emissiveIntensity = 0.03 + overallEase * (0.11 + fe3Blend * 0.05);
  return { opacity, emissiveIntensity };
}

export interface BentIronReactionReadout {
  currentMassG: number;
  depositedAgG: number;
  remainingFeG: number;
  badgeText: string;
  equationText: string;
  detailText: string;
  stoich: FeAgNO3StoichSummary;
}

export function computeBentIronReactionInfo(
  mode: string,
  progress: number,
  excessAgNO3 = false,
  options?: FeAgNO3StoichOptions,
): BentIronReactionReadout {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const baseMassG = Math.max(0.01, options?.ironMassG ?? BENT_IRON_BASE_MASS_G);
  const stoich = resolveFeAgNO3Stoichiometry({
    ironMassG: baseMassG,
    agNO3Mmol: options?.agNO3Mmol,
    ratioMode: options?.ratioMode,
    molarRatioK: options?.molarRatioK,
    excessAgNO3,
  });

  if (mode === 'fe-agno3' && p > 0.01) {
    let reactedFeG: number;
    let depositedAgG: number;
    let currentMassG: number;

    if (
      !options?.agNO3Mmol &&
      !options?.molarRatioK &&
      (!options?.ratioMode || options.ratioMode === 'auto') &&
      !excessAgNO3 &&
      Math.abs(baseMassG - BENT_IRON_BASE_MASS_G) < 0.01
    ) {
      // Giữ tương thích với thang cân thanh sắt 8.5 g mặc định (Ag bám tăng khối lượng thanh sắt)
      reactedFeG = 0.28 * p;
      depositedAgG = (reactedFeG / 56) * 2 * 108;
      currentMassG = baseMassG - reactedFeG + depositedAgG;
    } else {
      reactedFeG = stoich.reactedFeMol * 56 * p;
      depositedAgG = stoich.agMol * 108 * p;
      // Khi k < 2: Ag bám lên thanh sắt làm tăng khối lượng thanh; khi k >= 2: sắt tan hết xuống dung dịch
      currentMassG = stoich.feDissolvedCompletely
        ? Math.max(0, baseMassG - reactedFeG)
        : baseMassG - reactedFeG + depositedAgG;
    }

    const remainingFeG = Math.max(0, baseMassG - reactedFeG);

    const badgeText =
      p >= 0.99
        ? stoich.feDissolvedCompletely
          ? `Fe tan hết · ${stoich.colorLabelVi}`
          : 'Đã phủ lớp Bạc (Ag↓) · còn Fe dư'
        : `Đang phản ứng (${stoich.qualitativeTag}) · ${Math.round(p * 100)}%`;

    return {
      currentMassG: Number(currentMassG.toFixed(2)),
      depositedAgG: Number(depositedAgG.toFixed(2)),
      remainingFeG: Number(remainingFeG.toFixed(2)),
      badgeText,
      equationText: stoich.equationDisplay,
      detailText: stoich.phenomenonVi,
      stoich,
    };
  }

  return {
    currentMassG: Number(baseMassG.toFixed(2)),
    depositedAgG: 0,
    remainingFeG: Number(baseMassG.toFixed(2)),
    badgeText: `Sắt (Fe · m = ${baseMassG.toFixed(2)} g)`,
    equationText: stoich.equationDisplay,
    detailText:
      'Kéo thanh sắt uốn cong lại gần miệng lọ AgNO₃ đã mở nắp hoặc cốc chứa AgNO₃ để nhúng xuống.',
    stoich,
  };
}
