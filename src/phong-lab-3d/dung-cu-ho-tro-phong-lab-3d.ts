import * as THREE from 'three';
import type { ProceduralArchetype, SceneInstance } from '../nghiep-vu/kieu-du-lieu';

export type SupportToolArchetype =
  | 'test-tube-rack-6'
  | 'wooden-test-tube-clamp'
  | 'watch-glass-dish'
  | 'glass-stirring-rod'
  | 'evaporating-porcelain-dish';

export const SUPPORT_TOOL_ARCHETYPES: readonly SupportToolArchetype[] = [
  'test-tube-rack-6',
  'wooden-test-tube-clamp',
  'watch-glass-dish',
  'glass-stirring-rod',
  'evaporating-porcelain-dish',
];

export function isLabSupportToolArchetype(
  arch: ProceduralArchetype | string | undefined,
): arch is SupportToolArchetype {
  return Boolean(
    arch && SUPPORT_TOOL_ARCHETYPES.includes(arch as SupportToolArchetype),
  );
}

/**
 * Tỉ lệ quy đổi từ đơn vị mô hình gốc (1 cm = 0.058 units) sang mét chuẩn OpenLab 3D (1 cm = 0.01 m):
 * 0.01 / 0.058 = 1 / 5.8 ≈ 0.17241379 m/unit.
 */
export const SUPPORT_TOOLS_WORLD_SCALE = 1 / 5.8;

const BENCH_LIMIT_X = 2.55;
const BENCH_LIMIT_Z = 1.21;

export interface SupportToolMeta {
  archetype: SupportToolArchetype;
  order: number;
  name: string;
  shortName: string;
  material: string;
  usage: string;
  safetyNote: string;
  demoActionLabel: string;
  demoActiveHint: string;
  mouseHint: string;
}

export const SUPPORT_TOOL_METADATA: Record<SupportToolArchetype, SupportToolMeta> = {
  'test-tube-rack-6': {
    archetype: 'test-tube-rack-6',
    order: 1,
    name: 'Giá để ống nghiệm',
    shortName: 'Giá ống nghiệm',
    material:
      'Gỗ tự nhiên (240 × 70 × 85 mm, 6 lỗ Ø 21 mm, 6 cọc úp 60 mm) · 4 ống nghiệm thủy tinh 15 cm',
    usage:
      'Dùng để cắm giữ thẳng đứng các ống nghiệm thủy tinh ở hàng lỗ sau và úp ngược lên 6 cọc gỗ 60 mm phía trước cho ráo nước.',
    safetyNote:
      'Đặt giá trên mặt bàn phẳng, cắm ống nghiệm nhẹ nhàng vào lỗ Ø 21 mm hoặc úp ráo lên cọc gỗ cao 60 mm.',
    demoActionLabel: 'Minh họa đặt ống nghiệm',
    demoActiveHint:
      'Đang minh họa: Nhấc và đặt ống nghiệm gọn gàng vào lỗ Ø 21 mm trên giá gỗ.',
    mouseHint:
      'Kéo từng ống nghiệm để cắm vào 6 lỗ Ø 21 mm hoặc úp lên 6 cọc gỗ 60 mm; kéo khung giá gỗ để dời trên bàn.',
  },
  'wooden-test-tube-clamp': {
    archetype: 'wooden-test-tube-clamp',
    order: 2,
    name: 'Kẹp ống nghiệm bằng gỗ',
    shortName: 'Kẹp gỗ',
    material: 'Gỗ cứng sẫm màu, lò xo và chốt thép đàn hồi',
    usage:
      'Dùng để kẹp giữ ống nghiệm thủy tinh khi đun nóng trên ngọn lửa đèn cồn hoặc thao tác với hóa chất.',
    safetyNote:
      'Quy tắc SGK: Luôn kẹp ống nghiệm tại vị trí chuẩn 1/3 chiều dài tính từ miệng ống xuống.',
    demoActionLabel: 'Mở/khép ngàm kẹp gỗ',
    demoActiveHint: 'Đang minh họa thao tác bóp mở ngàm kẹp gỗ.',
    mouseHint:
      'Kéo kẹp gỗ lại gần ống nghiệm để tự kẹp mượt mà tại vị trí 1/3; sau khi kẹp, nhấn kéo phần cuối kẹp để nhấc ống lên và đưa vào gần đèn cồn đang cháy để hơ nghiêng.',
  },
  'watch-glass-dish': {
    archetype: 'watch-glass-dish',
    order: 3,
    name: 'Đĩa thủy tinh (mặt kính đồng hồ)',
    shortName: 'Đĩa thủy tinh',
    material: 'Thủy tinh trong suốt (n = 1.50)',
    usage:
      'Dùng để đựng một lượng nhỏ chất rắn, tinh thể khi cân, phơi khô hoặc quan sát trực tiếp màu sắc, trạng thái mẫu vật.',
    safetyNote:
      'Không đun trực tiếp đĩa thủy tinh trên ngọn lửa trần để tránh nứt vỡ do sốc nhiệt.',
    demoActionLabel: 'Rắc mẫu tinh thể quan sát',
    demoActiveHint:
      'Đang minh họa: Dùng thìa xúc rắc một ít tinh thể mẫu chất lên lòng đĩa thủy tinh.',
    mouseHint:
      'Kéo đĩa thủy tinh di chuyển trên mặt bàn hoặc đặt lên đĩa cân; bật rắc tinh thể để quan sát mẫu chất rắn.',
  },
  'glass-stirring-rod': {
    archetype: 'glass-stirring-rod',
    order: 4,
    name: 'Đũa thủy tinh',
    shortName: 'Đũa thủy tinh',
    material: 'Thủy tinh đặc dài 20 cm, hai đầu bo tròn',
    usage:
      'Dùng để khuấy đều dung dịch trong cốc, bình tam giác, ống đong hoặc dẫn dòng chất lỏng khi rót.',
    safetyNote:
      'Khuấy nhẹ tay đều đặn, tránh để đầu đũa va đập mạnh vào thành và đáy dụng cụ thủy tinh.',
    demoActionLabel: 'Xoay quan sát đũa',
    demoActiveHint: 'Đang quan sát chi tiết đũa thủy tinh 20 cm hai đầu bo tròn.',
    mouseHint:
      'Nhấp giữ chuột kéo đũa thủy tinh lại gần bất kỳ cốc/bình thí nghiệm nào để đũa tự đưa vào, sau đó di chuột qua lại để khuấy dung dịch bên trong.',
  },
  'evaporating-porcelain-dish': {
    archetype: 'evaporating-porcelain-dish',
    order: 5,
    name: 'Bát sứ',
    shortName: 'Bát sứ',
    material: 'Sứ trắng tráng men bóng có mỏ rót liền thành, chịu nhiệt',
    usage:
      'Dùng để đựng, trộn hóa chất, cô đặc dung dịch hoặc thực hiện phản ứng cần chịu nhiệt.',
    safetyNote:
      'Đặt bát sứ trên mặt phẳng hoặc kiềng/lưới tản nhiệt phù hợp khi đun nóng; dùng kẹp chuyên dụng khi bát còn nóng.',
    demoActionLabel: 'Minh họa bát sứ',
    demoActiveHint: 'Bát sứ tráng men chịu nhiệt có mỏ rót liền thành.',
    mouseHint:
      'Kéo bát sứ tự do trên mặt bàn, đặt lên cân điện tử, lên kiềng đun hoặc rót/khuấy dung dịch trực tiếp bên trong.',
  },
};

export interface SupportToolTelemetry {
  feedback: string | null;
  demoActive: boolean;
  interactiveStage: boolean;
  moveOnBench: boolean;
  lampLit: boolean;
  dishOnGauze: boolean;
  evapPct: number;
  stirDissolvePct: number;
  watchCrystalsVisible: boolean;
  clampAligned: boolean;
  clampedTubeRackId: string | null;
  clampedTubeIndex: number | null;
  clampLifted?: boolean;
  clampHeating?: boolean;
  stirringVesselId: string | null;
}

const telemetryRegistry = new Map<string, SupportToolTelemetry>();

export function getSupportToolTelemetry(
  instanceId: string,
): SupportToolTelemetry | null {
  return telemetryRegistry.get(instanceId) ?? null;
}

export interface SceneStirVesselTarget {
  instanceId: string;
  archetype: ProceduralArchetype;
  nameVi: string;
  object: THREE.Object3D;
  worldPos: THREE.Vector3;
  bottomLocalY: number;
  rimLocalY: number;
  mouthRadiusM: number;
  hasLiquid: boolean;
  liquidLevelMl: number;
}

export interface SceneTestTubeTarget {
  rackInstanceId: string;
  tubeIndex: number;
  oneThirdWorldPos: THREE.Vector3;
  mouthWorldPos: THREE.Vector3;
  tubeRadiusM: number;
  rackYawRad: number;
}

export interface SceneRackHoleTarget {
  rackInstanceId: string;
  slotIndex: number;
  baseWorldPos: THREE.Vector3;
  oneThirdWorldPos: THREE.Vector3;
  rackYawRad: number;
}

export interface SceneLitBurnerTarget {
  instanceId: string;
  burnerWorldPos: THREE.Vector3;
  flameWorldPos: THREE.Vector3;
  isHeating: boolean;
}

export interface LabSupportToolsWorldContext {
  vessels: SceneStirVesselTarget[];
  testTubes: SceneTestTubeTarget[];
  litBurners?: SceneLitBurnerTarget[];
  rackHoles?: SceneRackHoleTarget[];
  rackRuntimes?: Map<string, SupportToolRuntime>;
}

// Pre-allocated scratch math objects (zero GC inside animation / drag loops)
const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _tmpVec3 = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpQuat2 = new THREE.Quaternion();
const _tmpQuat3 = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dragHit = new THREE.Vector3();
const _planePoint = new THREE.Vector3();
const _rayPlane = new THREE.Plane(_up, 0);
const _qRotXPos90 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
const _qRotXNeg90 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

// ---------------------------------------------------------------------------
// Shared procedural textures & base materials cache (zero external assets)
// ---------------------------------------------------------------------------
interface SupportTextureSet {
  woodColorMap: THREE.CanvasTexture;
  woodBumpMap: THREE.CanvasTexture;
}

interface SupportSharedMaterials {
  woodNatural: THREE.MeshStandardMaterial;
  woodTrim: THREE.MeshStandardMaterial;
  woodClampDark: THREE.MeshStandardMaterial;
  woodClampInner: THREE.MeshStandardMaterial;
  glassClear: THREE.MeshPhysicalMaterial;
  glassRod: THREE.MeshPhysicalMaterial;
  glassWatch: THREE.MeshPhysicalMaterial;
  porcelainIvory: THREE.MeshPhysicalMaterial;
  porcelainBaseUnglazed: THREE.MeshStandardMaterial;
  steelSpring: THREE.MeshPhysicalMaterial;
  darkIron: THREE.MeshStandardMaterial;
  crystalWhite: THREE.MeshStandardMaterial;
  textures: SupportTextureSet;
}

let cachedTextures: SupportTextureSet | null = null;
const cachedSharedMaterials = new Map<boolean, SupportSharedMaterials>();

function getSupportTextures(): SupportTextureSet {
  if (cachedTextures) return cachedTextures;

  const woodColorCanvas = document.createElement('canvas');
  woodColorCanvas.width = 512;
  woodColorCanvas.height = 512;
  const wCtx = woodColorCanvas.getContext('2d')!;

  const woodBumpCanvas = document.createElement('canvas');
  woodBumpCanvas.width = 512;
  woodBumpCanvas.height = 512;
  const wbCtx = woodBumpCanvas.getContext('2d')!;

  wCtx.fillStyle = '#cfa06e';
  wCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * 512;
    const wave = Math.sin(i * 0.14) * 8 + Math.cos(i * 0.05) * 4;
    const tone = (Math.sin(i * 0.37) + 1) * 0.5;
    const r = Math.round(182 + tone * 34);
    const g = Math.round(132 + tone * 30);
    const b = Math.round(84 + tone * 24);
    wCtx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
    wCtx.lineWidth = 1 + (i % 3) * 0.7;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y + wave * 0.4);
    wCtx.stroke();

    const bumpVal = Math.round(105 + tone * 45);
    wbCtx.strokeStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
    wbCtx.lineWidth = 1.2;
    wbCtx.beginPath();
    wbCtx.moveTo(0, y);
    wbCtx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y + wave * 0.4);
    wbCtx.stroke();
  }

  for (let k = 0; k < 28; k++) {
    const y = (k * 73) % 512;
    wCtx.strokeStyle = 'rgba(130, 82, 42, 0.22)';
    wCtx.lineWidth = 2.2;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.bezierCurveTo(180, y + 12, 330, y - 10, 512, y + 3);
    wCtx.stroke();
  }

  const woodColorMap = new THREE.CanvasTexture(woodColorCanvas);
  woodColorMap.colorSpace = THREE.SRGBColorSpace;
  woodColorMap.wrapS = THREE.RepeatWrapping;
  woodColorMap.wrapT = THREE.RepeatWrapping;
  woodColorMap.anisotropy = 4;
  woodColorMap.userData.__sharedCache = true;

  const woodBumpMap = new THREE.CanvasTexture(woodBumpCanvas);
  woodBumpMap.wrapS = THREE.RepeatWrapping;
  woodBumpMap.wrapT = THREE.RepeatWrapping;
  woodBumpMap.anisotropy = 4;
  woodBumpMap.userData.__sharedCache = true;

  cachedTextures = { woodColorMap, woodBumpMap };
  return cachedTextures;
}

function getSupportSharedMaterials(
  isSoftwareGl: boolean,
): SupportSharedMaterials {
  const existing = cachedSharedMaterials.get(isSoftwareGl);
  if (existing) return existing;

  const textures = getSupportTextures();

  const woodNatural = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.008,
    roughness: 0.62,
    metalness: 0.02,
  });

  const woodTrim = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.01,
    color: new THREE.Color('#c4905b'),
    roughness: 0.78,
    metalness: 0.0,
  });

  const woodClampDark = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.018,
    color: new THREE.Color('#7a4724'),
    roughness: 0.56,
    metalness: 0.03,
    envMapIntensity: 1.05,
  });

  const woodClampInner = new THREE.MeshStandardMaterial({
    map: textures.woodColorMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.02,
    color: new THREE.Color('#4a2912'),
    roughness: 0.74,
    metalness: 0.02,
  });

  const glassClear = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e8faf6'),
    metalness: 0.04,
    roughness: 0.025,
    transmission: 0,
    transparent: true,
    opacity: 0.34,
    ior: 1.5,
    reflectivity: 0.94,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.65,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const glassRod = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d9f5f0'),
    metalness: 0.06,
    roughness: 0.04,
    transmission: 0,
    transparent: true,
    opacity: 0.56,
    ior: 1.52,
    reflectivity: 0.94,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.75,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const glassWatch = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d9f7ec'),
    metalness: 0.04,
    roughness: 0.02,
    transmission: 0,
    transparent: true,
    opacity: 0.38,
    ior: 1.5,
    reflectivity: 0.94,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.75,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const porcelainIvory = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fcfaf5'),
    roughness: 0.12,
    metalness: 0.01,
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    reflectivity: 0.9,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });

  const porcelainBaseUnglazed = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ece7db'),
    roughness: 0.88,
    metalness: 0.0,
  });

  const steelSpring = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e2e8f0'),
    metalness: 0.94,
    roughness: 0.18,
    envMapIntensity: 1.45,
  });

  const darkIron = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#334155'),
    metalness: 0.72,
    roughness: 0.45,
  });

  const crystalWhite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f8fafc'),
    roughness: 0.3,
    metalness: 0.02,
  });

  const set: SupportSharedMaterials = {
    woodNatural,
    woodTrim,
    woodClampDark,
    woodClampInner,
    glassClear,
    glassRod,
    glassWatch,
    porcelainIvory,
    porcelainBaseUnglazed,
    steelSpring,
    darkIron,
    crystalWhite,
    textures,
  };
  for (const m of [
    woodNatural,
    woodTrim,
    woodClampDark,
    woodClampInner,
    glassClear,
    glassRod,
    glassWatch,
    porcelainIvory,
    porcelainBaseUnglazed,
    steelSpring,
    darkIron,
    crystalWhite,
  ]) {
    m.userData.__sharedCache = true;
  }
  cachedSharedMaterials.set(isSoftwareGl, set);
  return set;
}

function createTestTubeGeometry(radius: number, height: number): THREE.LatheGeometry {
  const wall = 0.006;
  const pts: THREE.Vector2[] = [];
  const segs = 12;

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * (Math.PI / 2);
    const r = Math.sin(a) * (radius - wall);
    const y = radius - Math.cos(a) * (radius - wall);
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(radius - wall, height - 0.015));
  pts.push(new THREE.Vector2(radius + 0.008, height));
  pts.push(new THREE.Vector2(radius + 0.011, height - 0.005));
  pts.push(new THREE.Vector2(radius, height - 0.018));
  for (let i = segs; i >= 0; i--) {
    const a = (i / segs) * (Math.PI / 2);
    const r = Math.sin(a) * radius;
    const y = radius - Math.cos(a) * radius;
    pts.push(new THREE.Vector2(r, y));
  }

  return new THREE.LatheGeometry(pts, 32);
}

// ---------------------------------------------------------------------------
// Per-instance runtime interface
// ---------------------------------------------------------------------------
export interface SupportToolDragSession {
  instanceId: string;
  archetype: SupportToolArchetype;
  pointerId: number;
  kind: 'bench' | 'subpart';
  partTag: string;
  dragPlane: THREE.Plane;
  benchOffsetX: number;
  benchOffsetZ: number;
  startClientX: number;
  startClientY: number;
  currentClientX?: number;
  currentClientY?: number;
  hasMoved: boolean;
  feedback: string | null;
  cursor: string;
  lastSnapSoundKey: string | null;
}

export interface SupportToolEndDragResult {
  feedback: string | null;
  benchMoved?: boolean;
  sound?: 'wood-place' | 'dock-hover-snap';
}

export interface SupportToolRuntime {
  archetype: SupportToolArchetype;
  root: THREE.Group;
  scaleRoot: THREE.Group;
  demoActive: boolean;
  interactiveStage: boolean;
  moveOnBench: boolean;
  feedback: string | null;
  lastResetNonce: number;
  beginDrag: (
    hitObject: THREE.Object3D,
    raycaster: THREE.Raycaster,
    camera: THREE.Camera,
    forceBenchMove: boolean,
  ) => SupportToolDragSession | null;
  moveDrag: (
    raycaster: THREE.Raycaster,
    session: SupportToolDragSession,
    worldCtx?: LabSupportToolsWorldContext,
  ) => {
    feedback: string | null;
    snapSound?: 'dock-hover-snap' | 'ui-toggle';
  };
  endDrag: (
    session: SupportToolDragSession,
    worldCtx?: LabSupportToolsWorldContext,
  ) => SupportToolEndDragResult;
  clickPart: (hitObject: THREE.Object3D) => {
    handled: boolean;
    feedback: string | null;
    patchState?: Partial<SceneInstance['instanceState']>;
    sound?: 'ui-toggle' | 'dock-hover-snap';
  };
  syncState: (st: SceneInstance['instanceState']) => void;
  resetManual: () => void;
  step: (
    dt: number,
    elapsed: number,
    worldCtx?: LabSupportToolsWorldContext,
  ) => boolean;
  getTelemetry: () => SupportToolTelemetry;
  getUprightTestTubes?: (
    rackInstanceId: string,
    out: SceneTestTubeTarget[],
  ) => void;
  getAvailableRackHoles?: (
    rackInstanceId: string,
    out: SceneRackHoleTarget[],
    ignoreTubeIndex?: number,
  ) => void;
  setTubeExternalPose?: (
    tubeIndex: number,
    worldPos: THREE.Vector3 | null,
    worldQuat: THREE.Quaternion | null,
    dropSlot?: { slotType: 'hole' | 'peg'; slotIndex: number },
  ) => void;
  applyExternalTubePoses?: () => void;
  getResetVersion?: () => number;
}

export function getLabSupportToolRuntime(
  root: THREE.Object3D | null | undefined,
): SupportToolRuntime | null {
  if (!root) return null;
  const direct = root.userData?.labSupportRuntime as SupportToolRuntime | undefined;
  if (direct) return direct;
  for (const child of root.children) {
    const childRt = child.userData?.labSupportRuntime as SupportToolRuntime | undefined;
    if (childRt) return childRt;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Liquid Agitation Visuals on Stirred Scene Vessels (reusable, zero-GC step)
// ---------------------------------------------------------------------------
interface VesselStirVisualNodes {
  vortexGroup: THREE.Group;
  swirlOuter: THREE.Mesh;
  swirlInner: THREE.Mesh;
  swirlMatOuter: THREE.MeshBasicMaterial;
  swirlMatInner: THREE.MeshBasicMaterial;
  bubbles: THREE.InstancedMesh;
  bubbleAngles: Float32Array;
  bubbleRadii: Float32Array;
  bubbleHeights: Float32Array;
  surfaceCapBaseY: number;
  bottomLocalY: number;
  bubbleSpeedY: number;
  maxRadius: number;
  colHeight: number;
}

const vesselStirNodesCache = new WeakMap<THREE.Object3D, VesselStirVisualNodes>();
const activeStirredVessels = new Map<string, { vessel: SceneStirVesselTarget; energy: number; phase: number }>();

function ensureVesselStirNodes(vessel: SceneStirVesselTarget): VesselStirVisualNodes | null {
  const liqGroup = vessel.object.getObjectByName('liquid_surface');
  if (!liqGroup) return null;

  const cached = vesselStirNodesCache.get(liqGroup);
  if (cached) return cached;

  if (liqGroup.parent) {
    liqGroup.parent.updateWorldMatrix(true, false);
    liqGroup.parent.getWorldScale(_tmpScale);
  } else {
    _tmpScale.set(1, 1, 1);
  }
  const parentScaleX = Math.max(0.1, Math.abs(_tmpScale.x));
  const parentScaleY = Math.max(0.1, Math.abs(_tmpScale.y));

  const surfaceCap = liqGroup.getObjectByName('surface_cap');
  const surfaceCapBaseY = surfaceCap
    ? surfaceCap.position.y
    : Math.max(0.014, (vessel.rimLocalY * 0.5) / parentScaleY);
  const bottomLocalY = vessel.bottomLocalY / parentScaleY;
  const maxRadius = Math.max(0.011, (vessel.mouthRadiusM * 0.82) / parentScaleX);
  const colHeight = Math.max(0.012 / parentScaleY, surfaceCapBaseY - bottomLocalY);

  const vortexGroup = new THREE.Group();
  vortexGroup.name = 'stir_vortex_group';
  vortexGroup.visible = false;

  const swirlGeoOuter = new THREE.RingGeometry(
    maxRadius * 0.36,
    maxRadius * 0.62,
    28,
    1,
    0,
    Math.PI * 1.38,
  );
  swirlGeoOuter.rotateX(-Math.PI / 2);
  const swirlMatOuter = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const swirlOuter = new THREE.Mesh(swirlGeoOuter, swirlMatOuter);
  swirlOuter.position.y = surfaceCapBaseY + 0.0009;
  swirlOuter.renderOrder = 4;
  vortexGroup.add(swirlOuter);

  const swirlGeoInner = new THREE.RingGeometry(
    maxRadius * 0.14,
    maxRadius * 0.3,
    24,
    1,
    Math.PI * 0.45,
    Math.PI * 1.25,
  );
  swirlGeoInner.rotateX(-Math.PI / 2);
  const swirlMatInner = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const swirlInner = new THREE.Mesh(swirlGeoInner, swirlMatInner);
  swirlInner.position.y = surfaceCapBaseY + 0.001;
  swirlInner.renderOrder = 4;
  vortexGroup.add(swirlInner);

  const bubbleCount = 12;
  const bubbleGeo = new THREE.SphereGeometry(
    Math.min(0.0016 / parentScaleX, maxRadius * 0.055),
    6,
    6,
  );
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 4;
  const bubbleAngles = new Float32Array(bubbleCount);
  const bubbleRadii = new Float32Array(bubbleCount);
  const bubbleHeights = new Float32Array(bubbleCount);
  for (let i = 0; i < bubbleCount; i++) {
    bubbleAngles[i] = i * 2.39996;
    bubbleRadii[i] = (0.18 + ((i % 4) / 4) * 0.56) * maxRadius;
    bubbleHeights[i] = (0.15 + ((i * 0.29) % 0.78)) * colHeight;
  }
  vortexGroup.add(bubbles);

  liqGroup.add(vortexGroup);

  const nodes: VesselStirVisualNodes = {
    vortexGroup,
    swirlOuter,
    swirlInner,
    swirlMatOuter,
    swirlMatInner,
    bubbles,
    bubbleAngles,
    bubbleRadii,
    bubbleHeights,
    surfaceCapBaseY,
    bottomLocalY,
    bubbleSpeedY: 0.008 / parentScaleY,
    maxRadius,
    colHeight,
  };
  vesselStirNodesCache.set(liqGroup, nodes);
  return nodes;
}

function applyVesselStirEffectFrame(
  vessel: SceneStirVesselTarget,
  energy: number,
  phase: number,
): void {
  const liqGroup = vessel.object.getObjectByName('liquid_surface');
  if (!liqGroup || !liqGroup.visible) return;
  const nodes = ensureVesselStirNodes(vessel);
  if (!nodes) return;

  const clampedEnergy = THREE.MathUtils.clamp(energy, 0, 1);
  if (clampedEnergy <= 0.015) {
    nodes.vortexGroup.visible = false;
    liqGroup.rotation.x = 0;
    liqGroup.rotation.z = 0;
    const ripple = liqGroup.getObjectByName('surface_ripple');
    if (ripple) {
      ripple.scale.setScalar(1);
    }
    return;
  }

  nodes.vortexGroup.visible = true;
  nodes.swirlOuter.rotation.y = phase;
  nodes.swirlInner.rotation.y = phase * 1.45;
  nodes.swirlMatOuter.opacity = clampedEnergy * 0.68;
  nodes.swirlMatInner.opacity = clampedEnergy * 0.78;
  const vortexScale = 0.88 + 0.14 * Math.sin(phase * 2);
  nodes.swirlOuter.scale.setScalar(vortexScale);
  nodes.swirlInner.scale.setScalar(1.06 - 0.1 * Math.cos(phase * 2));

  // Gentle dynamic liquid slosh
  liqGroup.rotation.x = Math.sin(phase * 1.6) * 0.022 * clampedEnergy;
  liqGroup.rotation.z = Math.cos(phase * 1.6) * 0.022 * clampedEnergy;

  const ripple = liqGroup.getObjectByName('surface_ripple');
  if (ripple) {
    const rPulse = 1 + Math.sin(phase * 3) * 0.16 * clampedEnergy;
    ripple.scale.setScalar(rPulse);
  }

  const count = nodes.bubbleAngles.length;
  for (let i = 0; i < count; i++) {
    const a = nodes.bubbleAngles[i] + phase * (0.9 + (i % 3) * 0.25);
    const r = nodes.bubbleRadii[i] * (0.65 + 0.35 * Math.sin(phase + i));
    const yOff =
      nodes.bottomLocalY +
      0.002 +
      ((nodes.bubbleHeights[i] + phase * nodes.bubbleSpeedY) %
        Math.max(0.006, nodes.colHeight));
    _tmpVec.set(Math.cos(a) * r, yOff, Math.sin(a) * r);
    _tmpEuler.set(0, 0, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.setScalar(0.55 + clampedEnergy * 0.65);
    _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
    nodes.bubbles.setMatrixAt(i, _tmpMat);
  }
  nodes.bubbles.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// 1. Giá để ống nghiệm (6 lỗ Ø 21 mm + 6 cọc úp 60 mm + 4 ống nghiệm trống 15 cm)
// ---------------------------------------------------------------------------
function buildRackRuntime(
  root: THREE.Group,
  scaleRoot: THREE.Group,
  mats: SupportSharedMaterials,
): SupportToolRuntime {
  const bw = 0.696;
  const bd = 0.203;
  const baseThick = 0.072;

  const baseShape = new THREE.Shape();
  baseShape.moveTo(-bw + 0.016, -bd);
  baseShape.lineTo(bw - 0.016, -bd);
  baseShape.quadraticCurveTo(bw, -bd, bw, -bd + 0.016);
  baseShape.lineTo(bw, bd - 0.016);
  baseShape.quadraticCurveTo(bw, bd, bw - 0.016, bd);
  baseShape.lineTo(-bw + 0.016, bd);
  baseShape.quadraticCurveTo(-bw, bd, -bw, bd - 0.016);
  baseShape.lineTo(-bw, -bd + 0.016);
  baseShape.quadraticCurveTo(-bw, -bd, -bw + 0.016, -bd);

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: baseThick,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, mats.woodNatural);
  baseMesh.name = 'body';
  baseMesh.position.y = 0.005;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseMesh.userData.supportToolPart = 'rack-frame';
  scaleRoot.add(baseMesh);

  const backRowZ = -0.092;
  const frontPegZ = 0.105;
  const baseTopY = baseThick + 0.01; // 0.082
  const upperBarBottomY = 0.422;
  const colHeight = upperBarBottomY - baseTopY;

  const pillarPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.04, 0),
    new THREE.Vector2(0.04, 0.028),
    new THREE.Vector2(0.032, 0.036),
    new THREE.Vector2(0.04, 0.044),
    new THREE.Vector2(0.038, colHeight * 0.5),
    new THREE.Vector2(0.04, colHeight - 0.044),
    new THREE.Vector2(0.032, colHeight - 0.036),
    new THREE.Vector2(0.04, colHeight - 0.028),
    new THREE.Vector2(0.04, colHeight),
    new THREE.Vector2(0, colHeight),
  ];
  const pillarGeo = new THREE.LatheGeometry(pillarPts, 28);
  const pillarXs = [-0.585, 0.585];
  pillarXs.forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, mats.woodTrim);
    pillar.position.set(px, baseTopY, backRowZ);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    pillar.userData.supportToolPart = 'rack-frame';
    scaleRoot.add(pillar);
  });

  const holeXs = [-0.415, -0.249, -0.083, 0.083, 0.249, 0.415];
  const holeRadius = 0.061;

  const topShape = new THREE.Shape();
  const tw = 0.696;
  const td = 0.105;
  topShape.moveTo(-tw + 0.012, -td);
  topShape.lineTo(tw - 0.012, -td);
  topShape.quadraticCurveTo(tw, -td, tw, -td + 0.012);
  topShape.lineTo(tw, td - 0.012);
  topShape.quadraticCurveTo(tw, td, tw - 0.012, td);
  topShape.lineTo(-tw + 0.012, td);
  topShape.quadraticCurveTo(-tw, td, -tw, td - 0.012);
  topShape.lineTo(-tw, -td + 0.012);
  topShape.quadraticCurveTo(-tw, -td, -tw + 0.012, -td);

  holeXs.forEach((hx) => {
    const hole = new THREE.Path();
    hole.absarc(hx, 0, holeRadius, 0, Math.PI * 2, true);
    topShape.holes.push(hole);
  });

  const topDeckGeo = new THREE.ExtrudeGeometry(topShape, {
    depth: 0.062,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  topDeckGeo.rotateX(-Math.PI / 2);
  const topDeck = new THREE.Mesh(topDeckGeo, mats.woodNatural);
  topDeck.position.set(0, upperBarBottomY, backRowZ);
  topDeck.castShadow = true;
  topDeck.receiveShadow = true;
  topDeck.userData.supportToolPart = 'rack-frame';
  scaleRoot.add(topDeck);

  const tenonGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 20);
  pillarXs.forEach((px) => {
    const tenon = new THREE.Mesh(tenonGeo, mats.woodTrim);
    tenon.position.set(px, 0.49, backRowZ);
    tenon.userData.supportToolPart = 'rack-frame';
    scaleRoot.add(tenon);
  });

  const cupGeo = new THREE.TorusGeometry(0.056, 0.008, 10, 28);
  cupGeo.rotateX(Math.PI / 2);
  holeXs.forEach((hx) => {
    const cup = new THREE.Mesh(cupGeo, mats.woodTrim);
    cup.position.set(hx, baseTopY + 0.002, backRowZ);
    cup.receiveShadow = true;
    scaleRoot.add(cup);
  });

  const pegHeight = 0.348;
  const pegGeo = new THREE.CylinderGeometry(0.023, 0.026, pegHeight, 20);
  const pegCapGeo = new THREE.SphereGeometry(
    0.023,
    16,
    10,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  holeXs.forEach((hx) => {
    const peg = new THREE.Mesh(pegGeo, mats.woodTrim);
    peg.position.set(hx, baseTopY + pegHeight * 0.5, frontPegZ);
    peg.castShadow = true;
    peg.receiveShadow = true;
    peg.userData.supportToolPart = 'rack-frame';
    scaleRoot.add(peg);

    const cap = new THREE.Mesh(pegCapGeo, mats.woodTrim);
    cap.position.set(hx, baseTopY + pegHeight, frontPegZ);
    cap.userData.supportToolPart = 'rack-frame';
    scaleRoot.add(cap);
  });

  const slotRingGeo = new THREE.TorusGeometry(0.066, 0.007, 10, 28);
  slotRingGeo.rotateX(Math.PI / 2);
  const pegRingGeo = new THREE.TorusGeometry(0.042, 0.006, 10, 24);
  pegRingGeo.rotateX(Math.PI / 2);

  const holeRings: THREE.Mesh[] = [];
  const pegRings: THREE.Mesh[] = [];
  holeXs.forEach((hx) => {
    const hMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
    });
    const hRing = new THREE.Mesh(slotRingGeo, hMat);
    hRing.position.set(hx, 0.492, backRowZ);
    hRing.visible = false;
    scaleRoot.add(hRing);
    holeRings.push(hRing);

    const pMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.45,
    });
    const pRing = new THREE.Mesh(pegRingGeo, pMat);
    pRing.position.set(hx, baseTopY + pegHeight + 0.024, frontPegZ);
    pRing.visible = false;
    scaleRoot.add(pRing);
    pegRings.push(pRing);
  });

  const tubeRadius = 0.048;
  const tubeHeight = 0.87;
  const tubeGeo = createTestTubeGeometry(tubeRadius, tubeHeight);
  const grabTubeGeo = new THREE.CylinderGeometry(0.095, 0.095, tubeHeight + 0.1, 12);
  const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });

  const rackFrameHitGeo = new THREE.BoxGeometry(1.44, 0.5, 0.46);
  const rackFrameHit = new THREE.Mesh(rackFrameHitGeo, invisibleHitMat);
  rackFrameHit.position.set(0, 0.25, 0);
  rackFrameHit.userData.supportToolPart = 'rack-frame';
  rackFrameHit.userData.supportToolHitProxy = true;
  scaleRoot.add(rackFrameHit);

  interface RackTubeState {
    group: THREE.Group;
    slotType: 'hole' | 'peg';
    slotIndex: number;
    defaultSlotType: 'hole' | 'peg';
    defaultSlotIndex: number;
    dragX: number;
    dragY: number;
    dragZ: number;
    dragRotX: number;
    externalPose: {
      worldPos: THREE.Vector3;
      worldQuat: THREE.Quaternion;
    } | null;
  }

  const rackTubes: RackTubeState[] = [];
  const getSlotPose = (slotType: 'hole' | 'peg', slotIndex: number) => {
    const x = holeXs[slotIndex];
    if (slotType === 'hole') {
      return { x, y: baseTopY + 0.004, z: backRowZ, rotX: 0 };
    }
    return { x, y: baseTopY + 0.008 + tubeHeight, z: frontPegZ, rotX: Math.PI };
  };

  const tubeSpecs: Array<{ slotType: 'hole' | 'peg'; slotIndex: number }> = [
    { slotType: 'hole', slotIndex: 0 },
    { slotType: 'hole', slotIndex: 1 },
    { slotType: 'hole', slotIndex: 2 },
    { slotType: 'peg', slotIndex: 5 },
  ];

  tubeSpecs.forEach((spec, idx) => {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(tubeGeo, mats.glassClear);
    glass.castShadow = false;
    glass.renderOrder = 2;
    glass.userData.supportToolPart = 'rack-tube';
    glass.userData.tubeIndex = idx;
    g.add(glass);

    const grabHit = new THREE.Mesh(grabTubeGeo, invisibleHitMat);
    grabHit.position.y = tubeHeight * 0.5;
    grabHit.userData.supportToolPart = 'rack-tube';
    grabHit.userData.tubeIndex = idx;
    grabHit.userData.supportToolHitProxy = true;
    g.add(grabHit);

    const pose = getSlotPose(spec.slotType, spec.slotIndex);
    g.position.set(pose.x, pose.y, pose.z);
    g.rotation.x = pose.rotX;
    scaleRoot.add(g);

    rackTubes.push({
      group: g,
      slotType: spec.slotType,
      slotIndex: spec.slotIndex,
      defaultSlotType: spec.slotType,
      defaultSlotIndex: spec.slotIndex,
      dragX: pose.x,
      dragY: pose.y,
      dragZ: pose.z,
      dragRotX: pose.rotX,
      externalPose: null,
    });
  });

  let demoClock = 0;
  let draggingIdx: number | null = null;
  let hoverTargetType: 'hole' | 'peg' = 'hole';
  let hoverTargetIndex = 0;
  let demoActive = false;
  let moveOnBench = false;
  let feedback: string | null = null;
  let lastResetNonce = 0;
  let resetVersion = 0;

  const findNearestAvailableSlot = (
    lx: number,
    lz: number,
    movingIdx: number,
  ): { slotType: 'hole' | 'peg'; slotIndex: number } => {
    const preferPeg = lz > 0.012;
    const slotType: 'hole' | 'peg' = preferPeg ? 'peg' : 'hole';

    let bestIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < holeXs.length; i++) {
      const occupied = rackTubes.some(
        (t, idx) => idx !== movingIdx && t.slotType === slotType && t.slotIndex === i,
      );
      if (occupied) continue;
      const d = Math.abs(lx - holeXs[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIndex = i;
      }
    }
    return { slotType, slotIndex: bestIndex };
  };

  const updateSlotRings = (
    show: boolean,
    activeType?: 'hole' | 'peg',
    activeIdx?: number,
  ) => {
    for (let i = 0; i < holeXs.length; i++) {
      const holeBusy = rackTubes.some(
        (t, idx) => idx !== draggingIdx && t.slotType === 'hole' && t.slotIndex === i,
      );
      const pegBusy = rackTubes.some(
        (t, idx) => idx !== draggingIdx && t.slotType === 'peg' && t.slotIndex === i,
      );

      holeRings[i].visible = show && !holeBusy;
      pegRings[i].visible = show && !pegBusy;

      const hMat = holeRings[i].material as THREE.MeshBasicMaterial;
      const pMat = pegRings[i].material as THREE.MeshBasicMaterial;

      const isHoleTarget = show && activeType === 'hole' && activeIdx === i;
      const isPegTarget = show && activeType === 'peg' && activeIdx === i;

      hMat.color.setHex(isHoleTarget ? 0x2dd4bf : 0x38bdf8);
      hMat.opacity = isHoleTarget ? 0.95 : 0.35;
      holeRings[i].scale.setScalar(isHoleTarget ? 1.15 : 1);

      pMat.color.setHex(isPegTarget ? 0x2dd4bf : 0x38bdf8);
      pMat.opacity = isPegTarget ? 0.95 : 0.35;
      pegRings[i].scale.setScalar(isPegTarget ? 1.18 : 1);
    }
  };

  const runtime: SupportToolRuntime = {
    archetype: 'test-tube-rack-6',
    root,
    scaleRoot,
    get demoActive() {
      return demoActive;
    },
    get interactiveStage() {
      return true;
    },
    get moveOnBench() {
      return moveOnBench;
    },
    get feedback() {
      return feedback;
    },
    lastResetNonce,
    getUprightTestTubes: (rackInstanceId, out) => {
      scaleRoot.updateMatrixWorld(true);
      const rackYawRad = root.parent ? root.parent.rotation.y : root.rotation.y;
      rackTubes.forEach((tube, idx) => {
        if (draggingIdx === idx || tube.externalPose !== null || tube.slotType !== 'hole') {
          return;
        }
        if (Math.abs(tube.group.rotation.x) > 0.25) return;

        const oneThirdLocalY = tubeHeight - tubeHeight / 3; // 2/3 up from base = 1/3 down from mouth
        const oneThirdWorldPos = new THREE.Vector3(0, oneThirdLocalY, 0);
        tube.group.localToWorld(oneThirdWorldPos);

        const mouthWorldPos = new THREE.Vector3(0, tubeHeight, 0);
        tube.group.localToWorld(mouthWorldPos);

        out.push({
          rackInstanceId,
          tubeIndex: idx,
          oneThirdWorldPos,
          mouthWorldPos,
          tubeRadiusM: tubeRadius * SUPPORT_TOOLS_WORLD_SCALE,
          rackYawRad,
        });
      });
    },
    getAvailableRackHoles: (rackInstanceId, out, ignoreTubeIndex) => {
      scaleRoot.updateMatrixWorld(true);
      const rackYawRad = root.parent ? root.parent.rotation.y : root.rotation.y;
      const oneThirdLocalY = tubeHeight - tubeHeight / 3;
      for (let i = 0; i < holeXs.length; i++) {
        const occupied = rackTubes.some(
          (t, idx) =>
            idx !== ignoreTubeIndex &&
            t.externalPose === null &&
            t.slotType === 'hole' &&
            t.slotIndex === i,
        );
        if (occupied) continue;
        const pose = getSlotPose('hole', i);
        const baseWorldPos = new THREE.Vector3(pose.x, pose.y, pose.z);
        scaleRoot.localToWorld(baseWorldPos);
        const oneThirdWorldPos = new THREE.Vector3(
          pose.x,
          pose.y + oneThirdLocalY,
          pose.z,
        );
        scaleRoot.localToWorld(oneThirdWorldPos);
        out.push({
          rackInstanceId,
          slotIndex: i,
          baseWorldPos,
          oneThirdWorldPos,
          rackYawRad,
        });
      }
    },
    setTubeExternalPose: (tubeIndex, worldPos, worldQuat, dropSlot) => {
      const tube = rackTubes[tubeIndex];
      if (!tube) return;
      if (worldPos && worldQuat) {
        if (!tube.externalPose) {
          tube.externalPose = {
            worldPos: worldPos.clone(),
            worldQuat: worldQuat.clone(),
          };
        } else {
          tube.externalPose.worldPos.copy(worldPos);
          tube.externalPose.worldQuat.copy(worldQuat);
        }
        scaleRoot.updateMatrixWorld(true);
        _tmpVec.copy(worldPos);
        scaleRoot.worldToLocal(_tmpVec);
        tube.group.position.copy(_tmpVec);
        scaleRoot.getWorldQuaternion(_tmpQuat);
        _tmpQuat.invert().multiply(worldQuat);
        tube.group.quaternion.copy(_tmpQuat);
      } else {
        tube.externalPose = null;
        if (dropSlot) {
          tube.slotType = dropSlot.slotType;
          tube.slotIndex = dropSlot.slotIndex;
        }
      }
    },
    applyExternalTubePoses: () => {
      let hasAny = false;
      for (const tube of rackTubes) {
        if (tube.externalPose) {
          hasAny = true;
          break;
        }
      }
      if (!hasAny) return;
      scaleRoot.updateMatrixWorld(true);
      scaleRoot.getWorldQuaternion(_tmpQuat2);
      _tmpQuat2.invert();
      for (const tube of rackTubes) {
        if (!tube.externalPose) continue;
        _tmpVec.copy(tube.externalPose.worldPos);
        scaleRoot.worldToLocal(_tmpVec);
        tube.group.position.copy(_tmpVec);
        _tmpQuat.copy(_tmpQuat2).multiply(tube.externalPose.worldQuat);
        tube.group.quaternion.copy(_tmpQuat);
      }
    },
    beginDrag: (hitObject, raycaster, _camera, forceBenchMove) => {
      const tubeIdx = hitObject.userData?.tubeIndex;
      if (!forceBenchMove && !moveOnBench && typeof tubeIdx === 'number') {
        const tube = rackTubes[tubeIdx];
        if (!tube || tube.externalPose !== null) {
          return null;
        }
        draggingIdx = tubeIdx;
        tube.dragX = tube.group.position.x;
        tube.dragY = 0.68;
        tube.dragZ = tube.group.position.z;
        tube.dragRotX = tube.group.rotation.x;

        _planePoint.set(0, 0.68, 0);
        scaleRoot.localToWorld(_planePoint);
        const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
          _up,
          _planePoint,
        );

        const nearest = findNearestAvailableSlot(tube.dragX, tube.dragZ, tubeIdx);
        hoverTargetType = nearest.slotType;
        hoverTargetIndex = nearest.slotIndex;
        updateSlotRings(true, hoverTargetType, hoverTargetIndex);

        feedback =
          'Đang nhấc ống nghiệm — kéo sang lỗ Ø 21 mm hoặc cọc úp 60 mm rồi thả chuột.';
        return {
          instanceId: String(root.userData.instanceId || ''),
          archetype: 'test-tube-rack-6',
          pointerId: 0,
          kind: 'subpart',
          partTag: `tube-${tubeIdx}`,
          dragPlane,
          benchOffsetX: 0,
          benchOffsetZ: 0,
          startClientX: 0,
          startClientY: 0,
          hasMoved: false,
          feedback,
          cursor: 'grabbing',
          lastSnapSoundKey: null,
        };
      }

      const targetObj = root.parent ?? root;
      _planePoint.set(0, targetObj.position.y + 0.03, 0);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(_up, _planePoint);
      let offsetX = 0;
      let offsetZ = 0;
      if (raycaster.ray.intersectPlane(dragPlane, _dragHit)) {
        offsetX = targetObj.position.x - _dragHit.x;
        offsetZ = targetObj.position.z - _dragHit.z;
      }
      feedback = 'Đang di chuyển Giá để ống nghiệm trên mặt bàn.';
      return {
        instanceId: String(root.userData.instanceId || ''),
        archetype: 'test-tube-rack-6',
        pointerId: 0,
        kind: 'bench',
        partTag: 'rack-frame',
        dragPlane,
        benchOffsetX: offsetX,
        benchOffsetZ: offsetZ,
        startClientX: 0,
        startClientY: 0,
        hasMoved: false,
        feedback,
        cursor: 'grabbing',
        lastSnapSoundKey: null,
      };
    },
    moveDrag: (raycaster, session) => {
      if (session.kind === 'bench') {
        const targetObj = root.parent ?? root;
        if (!raycaster.ray.intersectPlane(session.dragPlane, _dragHit)) {
          return { feedback };
        }
        targetObj.position.x = THREE.MathUtils.clamp(
          _dragHit.x + session.benchOffsetX,
          -BENCH_LIMIT_X,
          BENCH_LIMIT_X,
        );
        targetObj.position.z = THREE.MathUtils.clamp(
          _dragHit.z + session.benchOffsetZ,
          -BENCH_LIMIT_Z,
          BENCH_LIMIT_Z,
        );
        return { feedback };
      }

      if (draggingIdx === null) return { feedback: null };
      if (!raycaster.ray.intersectPlane(session.dragPlane, _dragHit)) {
        return { feedback };
      }
      scaleRoot.worldToLocal(_tmpVec.copy(_dragHit));

      const lx = THREE.MathUtils.clamp(_tmpVec.x, -0.58, 0.58);
      const lz = THREE.MathUtils.clamp(_tmpVec.z, -0.22, 0.24);
      const tube = rackTubes[draggingIdx];
      tube.dragX = lx;
      tube.dragZ = lz;

      const nearest = findNearestAvailableSlot(lx, lz, draggingIdx);
      let snapSound: 'dock-hover-snap' | undefined;
      if (
        nearest.slotType !== hoverTargetType ||
        nearest.slotIndex !== hoverTargetIndex
      ) {
        hoverTargetType = nearest.slotType;
        hoverTargetIndex = nearest.slotIndex;
        snapSound = 'dock-hover-snap';
      }
      tube.dragY = hoverTargetType === 'peg' ? baseTopY + 0.22 + tubeHeight : 0.68;
      tube.dragRotX = hoverTargetType === 'peg' ? Math.PI : 0;

      updateSlotRings(true, hoverTargetType, hoverTargetIndex);
      return { feedback, snapSound };
    },
    endDrag: (session) => {
      if (session.kind === 'bench') {
        feedback = 'Đã đặt lại Giá để ống nghiệm trên mặt bàn.';
        return { feedback, benchMoved: true, sound: 'wood-place' };
      }
      if (draggingIdx === null) return { feedback: null };
      const tube = rackTubes[draggingIdx];
      tube.slotType = hoverTargetType;
      tube.slotIndex = hoverTargetIndex;
      feedback =
        hoverTargetType === 'hole'
          ? `Đã cắm ống nghiệm vào lỗ Ø 21 mm số ${hoverTargetIndex + 1}.`
          : `Đã úp ngược ống nghiệm lên cọc gỗ 60 mm số ${hoverTargetIndex + 1} cho ráo nước.`;
      draggingIdx = null;
      updateSlotRings(false);
      return { feedback, sound: 'dock-hover-snap' };
    },
    clickPart: () => ({ handled: false, feedback: null }),
    syncState: (st) => {
      demoActive = Boolean(st?.supportDemoActive);
      moveOnBench = Boolean(st?.supportMoveOnBench);
      const nonce = typeof st?.supportResetNonce === 'number' ? st.supportResetNonce : 0;
      if (nonce !== lastResetNonce) {
        lastResetNonce = nonce;
        runtime.resetManual();
      }
    },
    resetManual: () => {
      draggingIdx = null;
      resetVersion += 1;
      updateSlotRings(false);
      rackTubes.forEach((t) => {
        t.externalPose = null;
        t.slotType = t.defaultSlotType;
        t.slotIndex = t.defaultSlotIndex;
      });
      feedback = 'Đã đặt lại 4 ống nghiệm về vị trí chuẩn trên Giá gỗ.';
    },
    getResetVersion: () => resetVersion,
    step: (dt) => {
      if (demoActive) {
        demoClock = (demoClock + dt) % 4.6;
        const startX = holeXs[1];
        const targetX = holeXs[4];
        const restY = baseTopY + 0.004;
        const liftY = 0.64;

        let tx = startX;
        let ty = restY;
        let tzRot = 0;

        if (demoClock < 1.0) {
          const u = THREE.MathUtils.smoothstep(demoClock, 0, 1.0);
          tx = startX;
          ty = THREE.MathUtils.lerp(restY, liftY, u);
        } else if (demoClock < 2.0) {
          const u = THREE.MathUtils.smoothstep(demoClock, 1.0, 2.0);
          tx = THREE.MathUtils.lerp(startX, targetX, u);
          ty = liftY + Math.sin(u * Math.PI) * 0.05;
          tzRot = -Math.sin(u * Math.PI) * 0.06;
        } else if (demoClock < 2.9) {
          const u = THREE.MathUtils.smoothstep(demoClock, 2.0, 2.9);
          tx = targetX;
          ty = THREE.MathUtils.lerp(liftY, restY, u);
        } else if (demoClock < 3.6) {
          tx = targetX;
          ty = restY;
        } else if (demoClock < 4.1) {
          const u = THREE.MathUtils.smoothstep(demoClock, 3.6, 4.1);
          tx = targetX;
          ty = THREE.MathUtils.lerp(restY, liftY, u);
        } else {
          const u = THREE.MathUtils.smoothstep(demoClock, 4.1, 4.6);
          tx = THREE.MathUtils.lerp(targetX, startX, u);
          ty = THREE.MathUtils.lerp(liftY, restY, Math.pow(u, 2.4));
        }

        const movingTube = rackTubes[1];
        movingTube.group.position.x = THREE.MathUtils.damp(
          movingTube.group.position.x,
          tx,
          14,
          dt,
        );
        movingTube.group.position.y = THREE.MathUtils.damp(
          movingTube.group.position.y,
          ty,
          14,
          dt,
        );
        movingTube.group.position.z = THREE.MathUtils.damp(
          movingTube.group.position.z,
          backRowZ,
          14,
          dt,
        );
        movingTube.group.rotation.x = THREE.MathUtils.damp(
          movingTube.group.rotation.x,
          0,
          14,
          dt,
        );
        movingTube.group.rotation.z = THREE.MathUtils.damp(
          movingTube.group.rotation.z,
          tzRot,
          12,
          dt,
        );
        return true;
      }

      demoClock = 0;
      let settling = draggingIdx !== null;

      rackTubes.forEach((tube, idx) => {
        if (draggingIdx === idx) {
          tube.group.position.x = THREE.MathUtils.damp(
            tube.group.position.x,
            tube.dragX,
            18,
            dt,
          );
          tube.group.position.y = THREE.MathUtils.damp(
            tube.group.position.y,
            tube.dragY,
            16,
            dt,
          );
          tube.group.position.z = THREE.MathUtils.damp(
            tube.group.position.z,
            tube.dragZ,
            18,
            dt,
          );
          _tmpQuat.setFromEuler(_tmpEuler.set(tube.dragRotX, 0, 0));
          tube.group.quaternion.slerp(_tmpQuat, 1 - Math.exp(-14 * dt));
        } else if (tube.externalPose !== null) {
          scaleRoot.updateMatrixWorld(true);
          _tmpVec.copy(tube.externalPose.worldPos);
          scaleRoot.worldToLocal(_tmpVec);
          tube.group.position.copy(_tmpVec);
          scaleRoot.getWorldQuaternion(_tmpQuat);
          _tmpQuat.invert().multiply(tube.externalPose.worldQuat);
          tube.group.quaternion.copy(_tmpQuat);
          settling = true;
        } else {
          const pose = getSlotPose(tube.slotType, tube.slotIndex);
          tube.group.position.x = THREE.MathUtils.damp(
            tube.group.position.x,
            pose.x,
            11,
            dt,
          );
          tube.group.position.y = THREE.MathUtils.damp(
            tube.group.position.y,
            pose.y,
            11,
            dt,
          );
          tube.group.position.z = THREE.MathUtils.damp(
            tube.group.position.z,
            pose.z,
            11,
            dt,
          );
          _tmpQuat.setFromEuler(_tmpEuler.set(pose.rotX, 0, 0));
          tube.group.quaternion.slerp(_tmpQuat, 1 - Math.exp(-11 * dt));

          if (
            Math.abs(tube.group.position.x - pose.x) > 0.002 ||
            Math.abs(tube.group.position.y - pose.y) > 0.002 ||
            Math.abs(tube.group.position.z - pose.z) > 0.002 ||
            tube.group.quaternion.angleTo(_tmpQuat) > 0.004
          ) {
            settling = true;
          }
        }
      });

      return settling;
    },
    getTelemetry: () => ({
      feedback,
      demoActive,
      interactiveStage: true,
      moveOnBench,
      lampLit: false,
      dishOnGauze: false,
      evapPct: 0,
      stirDissolvePct: 0,
      watchCrystalsVisible: false,
      clampAligned: false,
      clampedTubeRackId: null,
      clampedTubeIndex: null,
      stirringVesselId: null,
    }),
  };

  return runtime;
}

// ---------------------------------------------------------------------------
// 2. Kẹp ống nghiệm bằng gỗ — CHỈ CÓ KẸP GỖ, kéo lại gần ống tự kẹp chuẩn 1/3 ống
// ---------------------------------------------------------------------------
function buildClampRuntime(
  root: THREE.Group,
  scaleRoot: THREE.Group,
  mats: SupportSharedMaterials,
): SupportToolRuntime {
  const clampAssembly = new THREE.Group();
  clampAssembly.rotation.order = 'YXZ';
  scaleRoot.add(clampAssembly);

  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(0.76, -0.032);
  lowerShape.lineTo(0.18, -0.056);
  lowerShape.lineTo(-0.34, -0.062);
  lowerShape.quadraticCurveTo(-0.365, -0.04, -0.355, -0.006);
  lowerShape.lineTo(-0.275, -0.006);
  lowerShape.quadraticCurveTo(-0.22, -0.052, -0.165, -0.006);
  lowerShape.lineTo(-0.02, -0.006);
  lowerShape.lineTo(0.14, 0.004);
  lowerShape.lineTo(0.76, -0.008);
  lowerShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.0045,
    bevelSegments: 3,
  });
  lowerGeo.translate(0, 0, -0.036);

  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.355, 0.006);
  upperShape.quadraticCurveTo(-0.365, 0.042, -0.335, 0.062);
  upperShape.lineTo(0.14, 0.064);
  upperShape.quadraticCurveTo(0.165, 0.062, 0.155, 0.042);
  upperShape.lineTo(0.085, 0.008);
  upperShape.lineTo(-0.02, 0.006);
  upperShape.lineTo(-0.165, 0.006);
  upperShape.quadraticCurveTo(-0.22, 0.052, -0.275, 0.006);
  upperShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.0045,
    bevelSegments: 3,
  });
  upperGeo.translate(0, 0, -0.036);

  const upperJawPivot = new THREE.Group();
  const upperArmMesh = new THREE.Mesh(upperGeo, mats.woodClampDark);
  upperArmMesh.name = 'body';
  upperArmMesh.castShadow = true;
  upperArmMesh.receiveShadow = true;
  upperJawPivot.add(upperArmMesh);
  clampAssembly.add(upperJawPivot);

  const lowerJawPivot = new THREE.Group();
  const lowerArmMesh = new THREE.Mesh(lowerGeo, mats.woodClampDark);
  lowerArmMesh.castShadow = true;
  lowerArmMesh.receiveShadow = true;
  lowerJawPivot.add(lowerArmMesh);
  clampAssembly.add(lowerJawPivot);

  const jawRibGeo = new THREE.CylinderGeometry(0.0036, 0.0036, 0.074, 10);
  jawRibGeo.rotateX(Math.PI / 2);
  const grooveGeo = new THREE.BoxGeometry(0.009, 0.005, 0.066);
  const springNotchGeo = new THREE.BoxGeometry(0.022, 0.008, 0.078);
  const thumbRidgeGeo = new THREE.BoxGeometry(0.018, 0.012, 0.072);

  const gripAngles = [-0.82, -0.28, 0.28, 0.82];
  gripAngles.forEach((ga) => {
    const uRib = new THREE.Mesh(jawRibGeo, mats.woodClampInner);
    uRib.position.set(-0.22 + Math.sin(ga) * 0.038, 0.012 + Math.cos(ga) * 0.024, 0);
    upperJawPivot.add(uRib);

    const lRib = new THREE.Mesh(jawRibGeo, mats.woodClampInner);
    lRib.position.set(-0.22 + Math.sin(ga) * 0.038, -0.012 - Math.cos(ga) * 0.024, 0);
    lowerJawPivot.add(lRib);
  });

  [0.04, 0.065, 0.09, 0.115].forEach((gx) => {
    const g = new THREE.Mesh(grooveGeo, mats.woodClampInner);
    g.position.set(gx, 0.065, 0);
    upperJawPivot.add(g);
  });
  const thumbStop = new THREE.Mesh(thumbRidgeGeo, mats.woodClampInner);
  thumbStop.position.set(0.142, 0.066, 0);
  upperJawPivot.add(thumbStop);

  [0.26, 0.31, 0.36, 0.41, 0.46].forEach((gx) => {
    const gTop = new THREE.Mesh(grooveGeo, mats.woodClampInner);
    gTop.position.set(gx, 0.004, 0);
    lowerJawPivot.add(gTop);
    const gBot = new THREE.Mesh(grooveGeo, mats.woodClampInner);
    gBot.position.set(gx, -0.044, 0);
    gBot.rotation.z = 0.04;
    lowerJawPivot.add(gBot);
  });

  const upperNotch = new THREE.Mesh(springNotchGeo, mats.woodClampInner);
  upperNotch.position.set(-0.082, 0.062, 0);
  upperJawPivot.add(upperNotch);
  const lowerNotch = new THREE.Mesh(springNotchGeo, mats.woodClampInner);
  lowerNotch.position.set(0.095, -0.056, 0);
  lowerJawPivot.add(lowerNotch);

  const springPts: THREE.Vector3[] = [];
  springPts.push(new THREE.Vector3(-0.082, 0.064, 0.048));
  springPts.push(new THREE.Vector3(-0.055, 0.048, 0.048));
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const angle = t * Math.PI * 5;
    const x = Math.cos(angle) * 0.025;
    const y = Math.sin(angle) * 0.025 + 0.004;
    const z = (0.5 - t) * 0.094;
    springPts.push(new THREE.Vector3(x, y, z));
  }
  springPts.push(new THREE.Vector3(0.055, -0.034, -0.048));
  springPts.push(new THREE.Vector3(0.095, -0.054, -0.048));

  const springCurve = new THREE.CatmullRomCurve3(springPts);
  const springGeo = new THREE.TubeGeometry(springCurve, 72, 0.0062, 10, false);
  const springMesh = new THREE.Mesh(springGeo, mats.steelSpring);
  springMesh.castShadow = true;
  clampAssembly.add(springMesh);

  const pinGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.098, 20);
  pinGeo.rotateX(Math.PI / 2);
  const washerGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.0045, 24);
  washerGeo.rotateX(Math.PI / 2);
  const rivetCapGeo = new THREE.SphereGeometry(0.013, 14, 10);

  const pinMesh = new THREE.Mesh(pinGeo, mats.steelSpring);
  pinMesh.position.set(0, 0.004, 0);
  clampAssembly.add(pinMesh);

  [-0.041, 0.041].forEach((wz) => {
    const washer = new THREE.Mesh(washerGeo, mats.darkIron);
    washer.position.set(0, 0.004, wz);
    clampAssembly.add(washer);
  });
  [-0.049, 0.049].forEach((cz) => {
    const cap = new THREE.Mesh(rivetCapGeo, mats.steelSpring);
    cap.position.set(0, 0.004, cz);
    cap.scale.set(1, 1, 0.55);
    clampAssembly.add(cap);
  });

  // 1/3-tube snap ring indicator attached right at the jaw groove (-0.22, 0, 0)
  const snapCueGeo = new THREE.TorusGeometry(0.056, 0.0055, 10, 28);
  const snapCueMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.9,
  });
  const snapCueRing = new THREE.Mesh(snapCueGeo, snapCueMat);
  snapCueRing.position.set(-0.22, 0, 0);
  snapCueRing.visible = false;
  clampAssembly.add(snapCueRing);

  const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });

  // Hai vùng nhận chuột riêng: ngàm kẹp phía trước & phần cuối tay cầm kẹp gỗ
  const grabJawGeo = new THREE.BoxGeometry(0.56, 0.34, 0.38);
  const grabJaw = new THREE.Mesh(grabJawGeo, invisibleHitMat);
  grabJaw.position.set(-0.14, 0, 0);
  grabJaw.userData.supportToolPart = 'clamp-jaw';
  grabJaw.userData.supportToolHitProxy = true;
  clampAssembly.add(grabJaw);

  const grabHandleGeo = new THREE.BoxGeometry(0.82, 0.32, 0.36);
  const grabHandle = new THREE.Mesh(grabHandleGeo, invisibleHitMat);
  grabHandle.position.set(0.45, -0.02, 0);
  grabHandle.userData.supportToolPart = 'clamp-handle';
  grabHandle.userData.supportToolHitProxy = true;
  clampAssembly.add(grabHandle);

  const REST_FLAT_Y = 0.056; // max rivet cap thickness along Z when rotated X = +PI/2
  const JAW_OFFSET_X = 0.22; // jaw groove center is at local (-0.22, 0, 0)
  const BENCH_IDLE_YAW = 0.25;
  const ONE_THIRD_FROM_BOTTOM_M = 0.58 * SUPPORT_TOOLS_WORLD_SCALE; // 0.10 m
  const BURNER_FLAME_TIP_OFFSET_Y = 0.118; // upper flame tip above alcohol burner base
  const HEATING_TILT_RAD = 0.8; // ~45.8 deg tilt over flame, matching standard lab posture

  const buildClampLocalQuat = (
    localYaw: number,
    tiltRad: number,
    out: THREE.Quaternion,
  ): THREE.Quaternion => {
    _tmpQuat.setFromAxisAngle(_up, localYaw);
    _tmpQuat2.setFromAxisAngle(_up, -tiltRad);
    return out.copy(_tmpQuat).multiply(_qRotXPos90).multiply(_tmpQuat2);
  };

  buildClampLocalQuat(BENCH_IDLE_YAW, 0, clampAssembly.quaternion);
  clampAssembly.position.set(0, REST_FLAT_Y, 0);

  let demoTime = 0;
  let demoActive = false;
  let moveOnBench = false;
  let isGrabbingClamp = false;
  let wasClampedAtGrabStart = false;
  let wasLiftedAtGrabStart = false;
  let isCarryingTube = false;
  let isTubeLifted = false;
  let targetLocalX = 0;
  let targetLocalY = REST_FLAT_Y;
  let targetLocalZ = 0;
  let targetYaw = BENCH_IDLE_YAW;
  let targetTiltRad = 0;
  let targetJawAngle = 0.015;
  let clampedTarget: { rackInstanceId: string; tubeIndex: number } | null = null;
  let clampedRackResetVersion = 0;
  let pendingReleaseToRack: { rackInstanceId: string; tubeIndex: number } | null = null;
  let activeBurnerId: string | null = null;
  let heatingWorldYaw: number | null = null;
  const carriedWorldPos = new THREE.Vector3();
  const dragStartCarryPos = new THREE.Vector3();
  let feedback: string | null = null;
  let lastResetNonce = 0;

  const _prevWorldPos = new THREE.Vector3();
  const _jawWorldPos = new THREE.Vector3();
  const _clampWorldQuat = new THREE.Quaternion();
  const _tubeWorldQuat = new THREE.Quaternion();
  const _tubeUpWorld = new THREE.Vector3();
  const _tubeOriginWorld = new THREE.Vector3();
  const _targetLocalQuat = new THREE.Quaternion();

  const normalizeAngleDiff = (target: number, current: number): number =>
    current + Math.atan2(Math.sin(target - current), Math.cos(target - current));

  const setRootXZPreservingAssemblyWorldPos = (newRootX: number, newRootZ: number) => {
    const targetObj = root.parent ?? root;
    if (
      Math.abs(targetObj.position.x - newRootX) < 1e-6 &&
      Math.abs(targetObj.position.z - newRootZ) < 1e-6
    ) {
      return;
    }
    clampAssembly.updateWorldMatrix(true, false);
    clampAssembly.getWorldPosition(_prevWorldPos);
    targetObj.position.x = newRootX;
    targetObj.position.z = newRootZ;
    targetObj.updateMatrixWorld(true);
    scaleRoot.worldToLocal(_prevWorldPos);
    clampAssembly.position.copy(_prevWorldPos);
  };

  const findTubeTarget = (
    worldCtx: LabSupportToolsWorldContext | undefined,
    refX: number,
    refZ: number,
    maxDistM: number,
  ): SceneTestTubeTarget | null => {
    if (!worldCtx || worldCtx.testTubes.length === 0) return null;
    let best: SceneTestTubeTarget | null = null;
    let bestDist = maxDistM;
    for (const tube of worldCtx.testTubes) {
      const d = Math.hypot(
        refX - tube.oneThirdWorldPos.x,
        refZ - tube.oneThirdWorldPos.z,
      );
      if (d < bestDist) {
        bestDist = d;
        best = tube;
      }
    }
    return best;
  };

  const findNearestLitBurner = (
    worldCtx: LabSupportToolsWorldContext | undefined,
    refX: number,
    refY: number,
    refZ: number,
  ): { burner: SceneLitBurnerTarget; distXZ: number } | null => {
    if (!worldCtx?.litBurners || worldCtx.litBurners.length === 0) return null;
    let best: SceneLitBurnerTarget | null = null;
    let bestDist = Infinity;
    for (const b of worldCtx.litBurners) {
      if (!b.isHeating) continue;
      if (refY > b.burnerWorldPos.y + 0.36) continue;
      const limit = activeBurnerId === b.instanceId ? 0.25 : 0.215;
      const d = Math.hypot(refX - b.burnerWorldPos.x, refZ - b.burnerWorldPos.z);
      if (d < limit && d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best ? { burner: best, distXZ: bestDist } : null;
  };

  const computeClampPoseFromWorldOneThird = (
    oneThirdWorldPos: THREE.Vector3,
    targetObj: THREE.Object3D,
    desiredWorldYaw: number,
    tiltRad: number,
  ) => {
    const parentYaw = targetObj.rotation.y;
    const localYaw = normalizeAngleDiff(desiredWorldYaw - parentYaw, targetYaw);
    _tmpVec.copy(oneThirdWorldPos);
    scaleRoot.worldToLocal(_tmpVec);
    buildClampLocalQuat(localYaw, tiltRad, _tmpQuat3);
    _tmpVec3.set(JAW_OFFSET_X, 0, 0).applyQuaternion(_tmpQuat3);
    return {
      lx: _tmpVec.x + _tmpVec3.x,
      ly: _tmpVec.y + _tmpVec3.y,
      lz: _tmpVec.z + _tmpVec3.z,
      yaw: localYaw,
    };
  };

  const computeTubeUpWorldDir = (
    worldYaw: number,
    tiltRad: number,
    out: THREE.Vector3,
  ) => {
    const sinT = Math.sin(tiltRad);
    return out.set(
      sinT * Math.cos(worldYaw),
      Math.cos(tiltRad),
      -sinT * Math.sin(worldYaw),
    );
  };

  const computeHeatingOneThirdWorldPos = (
    burner: SceneLitBurnerTarget,
    worldYaw: number,
    tiltRad: number,
    out: THREE.Vector3,
  ) => {
    computeTubeUpWorldDir(worldYaw, tiltRad, _tmpVec2);
    return out
      .set(
        burner.burnerWorldPos.x,
        burner.burnerWorldPos.y + BURNER_FLAME_TIP_OFFSET_Y,
        burner.burnerWorldPos.z,
      )
      .addScaledVector(_tmpVec2, ONE_THIRD_FROM_BOTTOM_M);
  };

  const releaseClampedTubeToRack = (
    worldCtx: LabSupportToolsWorldContext | undefined,
    dropSlot?: { slotType: 'hole' | 'peg'; slotIndex: number },
  ) => {
    if (clampedTarget && worldCtx?.rackRuntimes) {
      const rackRt = worldCtx.rackRuntimes.get(clampedTarget.rackInstanceId);
      rackRt?.setTubeExternalPose?.(clampedTarget.tubeIndex, null, null, dropSlot);
    }
  };

  const runtime: SupportToolRuntime = {
    archetype: 'wooden-test-tube-clamp',
    root,
    scaleRoot,
    get demoActive() {
      return demoActive;
    },
    get interactiveStage() {
      return clampedTarget !== null;
    },
    get moveOnBench() {
      return moveOnBench;
    },
    get feedback() {
      return feedback;
    },
    lastResetNonce,
    beginDrag: (_hitObject, raycaster, _camera, forceBenchMove) => {
      const targetObj = root.parent ?? root;
      const benchY = targetObj.position.y;
      const isBenchMode = forceBenchMove || moveOnBench;

      isGrabbingClamp = !isBenchMode;
      wasClampedAtGrabStart = !isBenchMode && clampedTarget !== null;
      wasLiftedAtGrabStart = !isBenchMode && isTubeLifted;
      isCarryingTube = wasClampedAtGrabStart;

      clampAssembly.updateWorldMatrix(true, false);
      _jawWorldPos.set(-JAW_OFFSET_X, 0, 0);
      clampAssembly.localToWorld(_jawWorldPos);
      if (isCarryingTube) {
        if (!isTubeLifted) {
          carriedWorldPos.copy(_jawWorldPos);
        }
        dragStartCarryPos.copy(carriedWorldPos);
      }

      const dragPlaneY = isBenchMode
        ? benchY + 0.02
        : isCarryingTube
          ? Math.max(benchY + 0.115, dragStartCarryPos.y)
          : benchY + 0.105;
      _planePoint.set(0, dragPlaneY, 0);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(_up, _planePoint);

      let offsetX = 0;
      let offsetZ = 0;
      if (raycaster.ray.intersectPlane(dragPlane, _dragHit)) {
        if (isCarryingTube) {
          offsetX = dragStartCarryPos.x - _dragHit.x;
          offsetZ = dragStartCarryPos.z - _dragHit.z;
        } else {
          offsetX = targetObj.position.x - _dragHit.x;
          offsetZ = targetObj.position.z - _dragHit.z;
        }
      }

      if (isBenchMode) {
        targetJawAngle = 0.015;
        targetTiltRad = 0;
      } else if (isCarryingTube) {
        targetJawAngle = 0.068;
        feedback =
          'Đang giữ ống nghiệm bằng kẹp gỗ — kéo lên để nhấc ra hoặc đưa lại gần đèn cồn đang cháy để hơ nghiêng.';
      } else {
        targetJawAngle = 0.21;
        targetLocalY = 0.56;
        targetTiltRad = 0;
        feedback =
          'Kéo kẹp gỗ lại gần ống nghiệm để kẹp mượt mà tại vị trí 1/3 tính từ miệng ống.';
      }

      return {
        instanceId: String(root.userData.instanceId || ''),
        archetype: 'wooden-test-tube-clamp',
        pointerId: 0,
        kind: isBenchMode ? 'bench' : 'subpart',
        partTag: String(_hitObject.userData?.supportToolPart || 'clamp-body'),
        dragPlane,
        benchOffsetX: offsetX,
        benchOffsetZ: offsetZ,
        startClientX: 0,
        startClientY: 0,
        hasMoved: false,
        feedback,
        cursor: 'grabbing',
        lastSnapSoundKey: clampedTarget
          ? `${clampedTarget.rackInstanceId}:${clampedTarget.tubeIndex}`
          : null,
      };
    },
    moveDrag: (raycaster, session, worldCtx) => {
      const targetObj = root.parent ?? root;
      const benchY = targetObj.position.y;
      if (!raycaster.ray.intersectPlane(session.dragPlane, _dragHit)) {
        return { feedback };
      }

      const benchX = THREE.MathUtils.clamp(
        _dragHit.x + session.benchOffsetX,
        -BENCH_LIMIT_X,
        BENCH_LIMIT_X,
      );
      const benchZ = THREE.MathUtils.clamp(
        _dragHit.z + session.benchOffsetZ,
        -BENCH_LIMIT_Z,
        BENCH_LIMIT_Z,
      );

      if (session.kind === 'bench') {
        releaseClampedTubeToRack(worldCtx);
        clampedTarget = null;
        isCarryingTube = false;
        isTubeLifted = false;
        activeBurnerId = null;
        heatingWorldYaw = null;
        snapCueRing.visible = false;
        setRootXZPreservingAssemblyWorldPos(benchX, benchZ);
        targetLocalX = 0;
        targetLocalY = REST_FLAT_Y;
        targetLocalZ = 0;
        targetYaw = normalizeAngleDiff(BENCH_IDLE_YAW, targetYaw);
        targetTiltRad = 0;
        targetJawAngle = 0.015;
        return { feedback };
      }

      // Nhánh 1: Kẹp đã kẹp ống nghiệm -> nhấn vào phần cuối kẹp (hoặc thân kẹp) kéo lên & di chuyển ống
      if (isCarryingTube && clampedTarget) {
        const dyScreen =
          session.startClientY - (session.currentClientY ?? session.startClientY);
        const dxScreen = Math.abs(
          (session.currentClientX ?? session.startClientX) - session.startClientX,
        );

        let desiredX = benchX;
        let desiredZ = benchZ;
        const rawHorizPull = Math.hypot(
          desiredX - dragStartCarryPos.x,
          desiredZ - dragStartCarryPos.z,
        );

        // Nếu đang nhấc thẳng lên từ lỗ giá gỗ, hạn chế trượt -Z do góc nghiêng camera
        if (
          !wasLiftedAtGrabStart &&
          dyScreen > 8 &&
          dxScreen < Math.max(28, dyScreen * 0.65) &&
          rawHorizPull < 0.14
        ) {
          desiredX = THREE.MathUtils.lerp(dragStartCarryPos.x, desiredX, 0.22);
          desiredZ = THREE.MathUtils.lerp(dragStartCarryPos.z, desiredZ, 0.22);
        }

        const horizPull = Math.hypot(
          desiredX - dragStartCarryPos.x,
          desiredZ - dragStartCarryPos.z,
        );
        const screenLiftY = THREE.MathUtils.clamp(
          dragStartCarryPos.y + dyScreen * 0.00145,
          benchY + 0.095,
          benchY + 0.36,
        );
        const lateralClearBlend = wasLiftedAtGrabStart
          ? 1
          : THREE.MathUtils.smoothstep(horizPull, 0.014, 0.068);
        const autoClearY = THREE.MathUtils.lerp(
          dragStartCarryPos.y,
          benchY + 0.18,
          lateralClearBlend,
        );
        const desiredY = Math.max(screenLiftY, autoClearY);

        if (desiredY > benchY + 0.116 || horizPull > 0.022) {
          isTubeLifted = true;
        }

        let snapSound: 'dock-hover-snap' | undefined;
        const burnerMatch = findNearestLitBurner(
          worldCtx,
          desiredX,
          desiredY,
          desiredZ,
        );

        if (burnerMatch && isTubeLifted) {
          const { burner, distXZ } = burnerMatch;
          const wasHeatingThis = activeBurnerId === burner.instanceId;
          activeBurnerId = burner.instanceId;
          if (!wasHeatingThis) {
            snapSound = 'dock-hover-snap';
          }

          const dxB = desiredX - burner.burnerWorldPos.x;
          const dzB = desiredZ - burner.burnerWorldPos.z;
          const rB = Math.hypot(dxB, dzB);
          if (rB > 0.045) {
            const approachYaw = Math.atan2(-dzB, dxB);
            if (heatingWorldYaw === null) {
              heatingWorldYaw = approachYaw;
            } else {
              heatingWorldYaw = normalizeAngleDiff(approachYaw, heatingWorldYaw);
            }
          } else if (heatingWorldYaw === null) {
            heatingWorldYaw = targetObj.rotation.y + targetYaw;
          }

          const flameLockRadius = wasHeatingThis ? 0.145 : 0.12;
          targetTiltRad = HEATING_TILT_RAD;
          targetJawAngle = 0.068;

          if (distXZ < flameLockRadius) {
            computeHeatingOneThirdWorldPos(
              burner,
              heatingWorldYaw,
              HEATING_TILT_RAD,
              carriedWorldPos,
            );
            feedback =
              '🔥 Đang hơ nóng ống nghiệm nghiêng ~46° ngay trên ngọn lửa đèn cồn!';
          } else {
            carriedWorldPos.set(
              desiredX,
              Math.max(benchY + 0.15, desiredY),
              desiredZ,
            );
            feedback =
              '🔥 Đang nghiêng ống nghiệm — đưa sát vào đầu ngọn lửa đèn cồn để đun đều!';
          }
        } else {
          activeBurnerId = null;
          heatingWorldYaw = null;
          targetTiltRad = 0;
          targetJawAngle = 0.068;
          carriedWorldPos.set(
            desiredX,
            Math.max(benchY + 0.102, desiredY),
            desiredZ,
          );
          feedback = isTubeLifted
            ? 'Đang nhấc ống nghiệm bằng kẹp gỗ — đưa lại gần đèn cồn đang cháy để hơ nghiêng hoặc đặt về Giá gỗ.'
            : 'Kéo lên hoặc kéo ngang để nhấc ống nghiệm ra khỏi giá.';
        }

        const desiredWorldYaw =
          heatingWorldYaw !== null
            ? heatingWorldYaw
            : targetObj.rotation.y + BENCH_IDLE_YAW;
        setRootXZPreservingAssemblyWorldPos(carriedWorldPos.x, carriedWorldPos.z);
        const pose = computeClampPoseFromWorldOneThird(
          carriedWorldPos,
          targetObj,
          desiredWorldYaw,
          targetTiltRad,
        );
        targetLocalX = pose.lx;
        targetLocalY = pose.ly;
        targetLocalZ = pose.lz;
        targetYaw = pose.yaw;
        snapCueRing.visible = activeBurnerId !== null;
        return { feedback, snapSound };
      }

      // Nhánh 2: Kẹp tự do đang tìm ống nghiệm đứng trên giá để kẹp mượt tại 1/3
      let testX = _dragHit.x;
      let testZ = _dragHit.z;
      _rayPlane.constant = -(benchY + 0.115);
      if (raycaster.ray.intersectPlane(_rayPlane, _tmpVec2)) {
        testX = _tmpVec2.x;
        testZ = _tmpVec2.z;
      }

      const snapThreshold = clampedTarget ? 0.175 : 0.145;
      const matched = findTubeTarget(worldCtx, testX, testZ, snapThreshold);
      const approach = !matched ? findTubeTarget(worldCtx, testX, testZ, 0.25) : null;
      let snapSound: 'dock-hover-snap' | undefined;

      if (matched) {
        const key = `${matched.rackInstanceId}:${matched.tubeIndex}`;
        if (session.lastSnapSoundKey !== key) {
          session.lastSnapSoundKey = key;
          snapSound = 'dock-hover-snap';
        }
        clampedTarget = {
          rackInstanceId: matched.rackInstanceId,
          tubeIndex: matched.tubeIndex,
        };
        clampedRackResetVersion =
          worldCtx?.rackRuntimes?.get(matched.rackInstanceId)?.getResetVersion?.() ?? 0;
        isTubeLifted = false;
        activeBurnerId = null;
        heatingWorldYaw = null;
        setRootXZPreservingAssemblyWorldPos(
          matched.oneThirdWorldPos.x,
          matched.oneThirdWorldPos.z,
        );
        const pose = computeClampPoseFromWorldOneThird(
          matched.oneThirdWorldPos,
          targetObj,
          matched.rackYawRad - Math.PI * 0.42,
          0,
        );
        targetLocalX = pose.lx;
        targetLocalY = pose.ly;
        targetLocalZ = pose.lz;
        targetYaw = pose.yaw;
        targetTiltRad = 0;
        targetJawAngle = 0.068;
        snapCueRing.visible = true;
        feedback =
          'Chuẩn 1/3 ống! Đã kẹp ống nghiệm — thả chuột rồi kéo phần cuối kẹp để nhấc lên.';
      } else {
        session.lastSnapSoundKey = null;
        clampedTarget = null;
        isTubeLifted = false;
        activeBurnerId = null;
        heatingWorldYaw = null;
        snapCueRing.visible = false;
        setRootXZPreservingAssemblyWorldPos(benchX, benchZ);
        targetLocalX = 0;
        targetLocalY = 0.56;
        targetLocalZ = 0;
        targetTiltRad = 0;
        if (approach) {
          const desiredWorldYaw = approach.rackYawRad - Math.PI * 0.42;
          targetYaw = normalizeAngleDiff(
            desiredWorldYaw - targetObj.rotation.y,
            targetYaw,
          );
          targetJawAngle = 0.23;
          feedback = 'Đưa ngàm kẹp gỗ ôm lấy thân ống nghiệm ở khoảng 1/3 từ miệng...';
        } else {
          targetYaw = normalizeAngleDiff(BENCH_IDLE_YAW, targetYaw);
          targetJawAngle = 0.19;
          feedback =
            worldCtx && worldCtx.testTubes.length > 0
              ? 'Đưa kẹp gỗ lại gần ống nghiệm trên giá để tự kẹp mượt mà đúng vạch 1/3.'
              : 'Đang di chuyển Kẹp gỗ (lấy thêm Giá để ống nghiệm để kẹp vào ống tại vị trí 1/3).';
        }
      }

      return { feedback, snapSound };
    },
    endDrag: (_session, worldCtx) => {
      isGrabbingClamp = false;
      snapCueRing.visible = false;
      const targetObj = root.parent ?? root;
      const benchY = targetObj.position.y;

      if (isCarryingTube && clampedTarget) {
        isCarryingTube = false;

        // 1. Nếu thả gần đèn cồn đang cháy -> giữ cố định tư thế hơ nghiêng trên ngọn lửa
        const burnerMatch = findNearestLitBurner(
          worldCtx,
          carriedWorldPos.x,
          carriedWorldPos.y,
          carriedWorldPos.z,
        );
        if (burnerMatch && isTubeLifted) {
          const { burner } = burnerMatch;
          activeBurnerId = burner.instanceId;
          if (heatingWorldYaw === null) {
            const dxB = carriedWorldPos.x - burner.burnerWorldPos.x;
            const dzB = carriedWorldPos.z - burner.burnerWorldPos.z;
            heatingWorldYaw =
              Math.hypot(dxB, dzB) > 0.03
                ? Math.atan2(-dzB, dxB)
                : targetObj.rotation.y + BENCH_IDLE_YAW;
          }
          targetTiltRad = HEATING_TILT_RAD;
          targetJawAngle = 0.068;
          computeHeatingOneThirdWorldPos(
            burner,
            heatingWorldYaw,
            HEATING_TILT_RAD,
            carriedWorldPos,
          );
          setRootXZPreservingAssemblyWorldPos(carriedWorldPos.x, carriedWorldPos.z);
          const pose = computeClampPoseFromWorldOneThird(
            carriedWorldPos,
            targetObj,
            heatingWorldYaw,
            HEATING_TILT_RAD,
          );
          targetLocalX = pose.lx;
          targetLocalY = pose.ly;
          targetLocalZ = pose.lz;
          targetYaw = pose.yaw;
          feedback =
            '🔥 Đang giữ nghiêng ống nghiệm ~46° trên ngọn lửa đèn cồn đang cháy!';
          return { feedback, benchMoved: true, sound: 'dock-hover-snap' };
        }

        // 2. Nếu đưa lại gần lỗ trống trên Giá để ống nghiệm và hạ thấp -> cắm lại vào Giá
        if (worldCtx?.rackHoles && carriedWorldPos.y < benchY + 0.22) {
          let bestHole: SceneRackHoleTarget | null = null;
          let bestHoleDist = 0.09;
          for (const hole of worldCtx.rackHoles) {
            if (hole.rackInstanceId !== clampedTarget.rackInstanceId) continue;
            const d = Math.hypot(
              carriedWorldPos.x - hole.oneThirdWorldPos.x,
              carriedWorldPos.z - hole.oneThirdWorldPos.z,
            );
            if (d < bestHoleDist) {
              bestHoleDist = d;
              bestHole = hole;
            }
          }
          if (bestHole) {
            releaseClampedTubeToRack(worldCtx, {
              slotType: 'hole',
              slotIndex: bestHole.slotIndex,
            });
            isTubeLifted = false;
            activeBurnerId = null;
            heatingWorldYaw = null;
            targetTiltRad = 0;
            targetJawAngle = 0.068;
            setRootXZPreservingAssemblyWorldPos(
              bestHole.oneThirdWorldPos.x,
              bestHole.oneThirdWorldPos.z,
            );
            const pose = computeClampPoseFromWorldOneThird(
              bestHole.oneThirdWorldPos,
              targetObj,
              bestHole.rackYawRad - Math.PI * 0.42,
              0,
            );
            targetLocalX = pose.lx;
            targetLocalY = pose.ly;
            targetLocalZ = pose.lz;
            targetYaw = pose.yaw;
            feedback = `Đã đặt ống nghiệm trở lại lỗ số ${bestHole.slotIndex + 1} trên Giá gỗ.`;
            return { feedback, benchMoved: true, sound: 'dock-hover-snap' };
          }
        }

        // 3. Nếu đang nhấc lên cao ở khoảng không -> giữ nguyên tư thế đang kẹp nhấc
        if (isTubeLifted) {
          activeBurnerId = null;
          heatingWorldYaw = null;
          targetTiltRad = 0;
          targetJawAngle = 0.068;
          carriedWorldPos.y = Math.max(benchY + 0.115, carriedWorldPos.y);
          setRootXZPreservingAssemblyWorldPos(carriedWorldPos.x, carriedWorldPos.z);
          const pose = computeClampPoseFromWorldOneThird(
            carriedWorldPos,
            targetObj,
            targetObj.rotation.y + BENCH_IDLE_YAW,
            0,
          );
          targetLocalX = pose.lx;
          targetLocalY = pose.ly;
          targetLocalZ = pose.lz;
          targetYaw = pose.yaw;
          feedback =
            'Đang kẹp giữ ống nghiệm ở trên cao — kéo lại gần đèn cồn đang cháy để hơ nghiêng hoặc đặt về Giá gỗ.';
          return { feedback, benchMoved: true, sound: 'dock-hover-snap' };
        }
      }

      isCarryingTube = false;

      if (clampedTarget && worldCtx) {
        const matched = worldCtx.testTubes.find(
          (t) =>
            t.rackInstanceId === clampedTarget?.rackInstanceId &&
            t.tubeIndex === clampedTarget?.tubeIndex,
        );
        if (matched) {
          setRootXZPreservingAssemblyWorldPos(
            matched.oneThirdWorldPos.x,
            matched.oneThirdWorldPos.z,
          );
          const pose = computeClampPoseFromWorldOneThird(
            matched.oneThirdWorldPos,
            targetObj,
            matched.rackYawRad - Math.PI * 0.42,
            0,
          );
          targetLocalX = pose.lx;
          targetLocalY = pose.ly;
          targetLocalZ = pose.lz;
          targetYaw = pose.yaw;
          targetTiltRad = 0;
          targetJawAngle = 0.068;
          feedback =
            'Đã kẹp chặt ống nghiệm ở đúng vị trí 1/3! Nhấn kéo phần cuối kẹp gỗ để nhấc ống lên.';
          return { feedback, benchMoved: true, sound: 'dock-hover-snap' };
        }
      }

      releaseClampedTubeToRack(worldCtx);
      clampedTarget = null;
      isTubeLifted = false;
      activeBurnerId = null;
      heatingWorldYaw = null;
      targetLocalX = 0;
      targetLocalY = REST_FLAT_Y;
      targetLocalZ = 0;
      targetYaw = normalizeAngleDiff(BENCH_IDLE_YAW, targetYaw);
      targetTiltRad = 0;
      targetJawAngle = 0.015;
      feedback = 'Đã đặt Kẹp ống nghiệm bằng gỗ xuống mặt bàn.';
      return { feedback, benchMoved: true, sound: 'wood-place' };
    },
    clickPart: () => ({ handled: false, feedback: null }),
    syncState: (st) => {
      demoActive = Boolean(st?.supportDemoActive);
      moveOnBench = Boolean(st?.supportMoveOnBench);
      const nonce = typeof st?.supportResetNonce === 'number' ? st.supportResetNonce : 0;
      if (nonce !== lastResetNonce) {
        lastResetNonce = nonce;
        runtime.resetManual();
      }
    },
    resetManual: () => {
      if (clampedTarget && isTubeLifted) {
        pendingReleaseToRack = { ...clampedTarget };
      }
      isGrabbingClamp = false;
      isCarryingTube = false;
      isTubeLifted = false;
      clampedTarget = null;
      activeBurnerId = null;
      heatingWorldYaw = null;
      snapCueRing.visible = false;
      targetLocalX = 0;
      targetLocalY = REST_FLAT_Y;
      targetLocalZ = 0;
      targetYaw = normalizeAngleDiff(BENCH_IDLE_YAW, targetYaw);
      targetTiltRad = 0;
      targetJawAngle = 0.015;
      feedback = 'Đã đặt Kẹp ống nghiệm bằng gỗ về mặt bàn.';
    },
    step: (dt, _elapsed, worldCtx) => {
      if (demoActive) {
        demoTime = (demoTime + dt) % 2.8;
        const squeeze = Math.sin((demoTime / 2.8) * Math.PI * 2) * 0.5 + 0.5;
        const jawA = THREE.MathUtils.lerp(0.015, 0.21, squeeze);
        clampAssembly.position.x = THREE.MathUtils.damp(clampAssembly.position.x, 0, 10, dt);
        clampAssembly.position.y = THREE.MathUtils.damp(clampAssembly.position.y, REST_FLAT_Y, 10, dt);
        clampAssembly.position.z = THREE.MathUtils.damp(clampAssembly.position.z, 0, 10, dt);
        buildClampLocalQuat(BENCH_IDLE_YAW, 0, _targetLocalQuat);
        clampAssembly.quaternion.slerp(_targetLocalQuat, 1 - Math.exp(-10 * dt));
        upperJawPivot.rotation.z = THREE.MathUtils.damp(upperJawPivot.rotation.z, -jawA, 14, dt);
        lowerJawPivot.rotation.z = THREE.MathUtils.damp(lowerJawPivot.rotation.z, jawA, 14, dt);
        return true;
      }

      demoTime = 0;
      const targetObj = root.parent ?? root;

      if (pendingReleaseToRack && worldCtx?.rackRuntimes) {
        const rackRt = worldCtx.rackRuntimes.get(pendingReleaseToRack.rackInstanceId);
        rackRt?.setTubeExternalPose?.(pendingReleaseToRack.tubeIndex, null, null);
        pendingReleaseToRack = null;
      }

      if (!isGrabbingClamp && clampedTarget && worldCtx) {
        if (isTubeLifted) {
          // Đang nhấc hoặc đang giữ nghiêng trên đèn cồn đang cháy
          const rackRtCheck = worldCtx.rackRuntimes?.get(clampedTarget.rackInstanceId);
          const rackWasReset =
            rackRtCheck?.getResetVersion !== undefined &&
            rackRtCheck.getResetVersion() !== clampedRackResetVersion;
          if (!rackRtCheck || rackWasReset) {
            clampedTarget = null;
            isTubeLifted = false;
            activeBurnerId = null;
            heatingWorldYaw = null;
            targetLocalX = 0;
            targetLocalY = REST_FLAT_Y;
            targetLocalZ = 0;
            targetYaw = normalizeAngleDiff(BENCH_IDLE_YAW, targetYaw);
            targetTiltRad = 0;
            targetJawAngle = 0.015;
          } else if (activeBurnerId) {
            const liveBurner = worldCtx.litBurners?.find(
              (b) => b.instanceId === activeBurnerId && b.isHeating,
            );
            if (liveBurner) {
              const yawUse = heatingWorldYaw ?? targetObj.rotation.y + BENCH_IDLE_YAW;
              targetTiltRad = HEATING_TILT_RAD;
              targetJawAngle = 0.068;
              computeHeatingOneThirdWorldPos(
                liveBurner,
                yawUse,
                HEATING_TILT_RAD,
                carriedWorldPos,
              );
              setRootXZPreservingAssemblyWorldPos(carriedWorldPos.x, carriedWorldPos.z);
              const pose = computeClampPoseFromWorldOneThird(
                carriedWorldPos,
                targetObj,
                yawUse,
                HEATING_TILT_RAD,
              );
              targetLocalX = pose.lx;
              targetLocalY = pose.ly;
              targetLocalZ = pose.lz;
              targetYaw = pose.yaw;
            } else {
              // Đèn cồn đã tắt lửa -> từ từ dựng thẳng ống nghiệm lại
              activeBurnerId = null;
              heatingWorldYaw = null;
              targetTiltRad = 0;
              carriedWorldPos.y = Math.max(targetObj.position.y + 0.135, carriedWorldPos.y);
              const pose = computeClampPoseFromWorldOneThird(
                carriedWorldPos,
                targetObj,
                targetObj.rotation.y + BENCH_IDLE_YAW,
                0,
              );
              targetLocalX = pose.lx;
              targetLocalY = pose.ly;
              targetLocalZ = pose.lz;
              targetYaw = pose.yaw;
              feedback = 'Đèn cồn đã tắt — ống nghiệm trở về tư thế thẳng đứng.';
            }
          }
        } else {
          // Đang kẹp ống đứng yên trên Giá để ống nghiệm
          const liveTube = worldCtx.testTubes.find(
            (t) =>
              t.rackInstanceId === clampedTarget?.rackInstanceId &&
              t.tubeIndex === clampedTarget?.tubeIndex,
          );
          if (liveTube) {
            setRootXZPreservingAssemblyWorldPos(
              liveTube.oneThirdWorldPos.x,
              liveTube.oneThirdWorldPos.z,
            );
            const pose = computeClampPoseFromWorldOneThird(
              liveTube.oneThirdWorldPos,
              targetObj,
              liveTube.rackYawRad - Math.PI * 0.42,
              0,
            );
            targetLocalX = pose.lx;
            targetLocalY = pose.ly;
            targetLocalZ = pose.lz;
            targetYaw = pose.yaw;
            targetTiltRad = 0;
            targetJawAngle = 0.068;
          } else {
            clampedTarget = null;
            snapCueRing.visible = false;
            targetLocalX = 0;
            targetLocalY = REST_FLAT_Y;
            targetLocalZ = 0;
            targetYaw = normalizeAngleDiff(BENCH_IDLE_YAW, targetYaw);
            targetTiltRad = 0;
            targetJawAngle = 0.015;
          }
        }
      }

      clampAssembly.position.x = THREE.MathUtils.damp(
        clampAssembly.position.x,
        targetLocalX,
        15,
        dt,
      );
      clampAssembly.position.y = THREE.MathUtils.damp(
        clampAssembly.position.y,
        targetLocalY,
        15,
        dt,
      );
      clampAssembly.position.z = THREE.MathUtils.damp(
        clampAssembly.position.z,
        targetLocalZ,
        15,
        dt,
      );

      buildClampLocalQuat(targetYaw, targetTiltRad, _targetLocalQuat);
      clampAssembly.quaternion.slerp(_targetLocalQuat, 1 - Math.exp(-13 * dt));

      upperJawPivot.rotation.z = THREE.MathUtils.damp(
        upperJawPivot.rotation.z,
        -targetJawAngle,
        14,
        dt,
      );
      lowerJawPivot.rotation.z = THREE.MathUtils.damp(
        lowerJawPivot.rotation.z,
        targetJawAngle,
        14,
        dt,
      );

      // Đồng bộ chính xác ống nghiệm đang được kẹp nhấc lên theo từng khung hình của ngàm kẹp
      if (clampedTarget && isTubeLifted && worldCtx?.rackRuntimes) {
        const rackRt = worldCtx.rackRuntimes.get(clampedTarget.rackInstanceId);
        if (rackRt?.setTubeExternalPose) {
          clampAssembly.updateMatrixWorld(true);
          _jawWorldPos.set(-JAW_OFFSET_X, 0, 0);
          clampAssembly.localToWorld(_jawWorldPos);
          clampAssembly.getWorldQuaternion(_clampWorldQuat);
          _tubeWorldQuat.copy(_clampWorldQuat).multiply(_qRotXNeg90);
          _tubeUpWorld.set(0, 1, 0).applyQuaternion(_tubeWorldQuat);
          _tubeOriginWorld
            .copy(_jawWorldPos)
            .addScaledVector(_tubeUpWorld, -ONE_THIRD_FROM_BOTTOM_M);
          rackRt.setTubeExternalPose(
            clampedTarget.tubeIndex,
            _tubeOriginWorld,
            _tubeWorldQuat,
          );
        }
      }

      return (
        isGrabbingClamp ||
        isTubeLifted ||
        Math.abs(clampAssembly.position.x - targetLocalX) > 0.0015 ||
        Math.abs(clampAssembly.position.y - targetLocalY) > 0.0015 ||
        Math.abs(clampAssembly.position.z - targetLocalZ) > 0.0015 ||
        clampAssembly.quaternion.angleTo(_targetLocalQuat) > 0.003 ||
        Math.abs(lowerJawPivot.rotation.z - targetJawAngle) > 0.003
      );
    },
    getTelemetry: () => ({
      feedback,
      demoActive,
      interactiveStage: clampedTarget !== null,
      moveOnBench,
      lampLit: false,
      dishOnGauze: false,
      evapPct: 0,
      stirDissolvePct: 0,
      watchCrystalsVisible: false,
      clampAligned: clampedTarget !== null,
      clampedTubeRackId: clampedTarget?.rackInstanceId ?? null,
      clampedTubeIndex: clampedTarget?.tubeIndex ?? null,
      clampLifted: isTubeLifted,
      clampHeating: activeBurnerId !== null,
      stirringVesselId: null,
    }),
  };

  return runtime;
}

// ---------------------------------------------------------------------------
// 3. Đĩa thủy tinh (mặt kính đồng hồ)
// ---------------------------------------------------------------------------
function buildWatchGlassRuntime(
  root: THREE.Group,
  scaleRoot: THREE.Group,
  mats: SupportSharedMaterials,
): SupportToolRuntime {
  const padGeo = new THREE.TorusGeometry(0.11, 0.009, 10, 32);
  padGeo.rotateX(Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, mats.darkIron);
  pad.position.y = 0.009;
  scaleRoot.add(pad);

  const R = 0.72;
  const maxTheta = 0.46;
  const thickness = 0.018;
  const pts: THREE.Vector2[] = [];
  const steps = 18;

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * maxTheta;
    const r = R * Math.sin(t);
    const y = R * (1 - Math.cos(t)) + thickness + 0.014;
    pts.push(new THREE.Vector2(r, y));
  }
  const rimR = R * Math.sin(maxTheta);
  const rimY = R * (1 - Math.cos(maxTheta)) + 0.014 + thickness * 0.5;
  pts.push(new THREE.Vector2(rimR + 0.008, rimY));
  for (let i = steps; i >= 0; i--) {
    const t = (i / steps) * maxTheta;
    const r = R * Math.sin(t);
    const y = R * (1 - Math.cos(t)) + 0.014;
    pts.push(new THREE.Vector2(r, y));
  }

  const glassGeo = new THREE.LatheGeometry(pts, 64);
  const glassDish = new THREE.Mesh(glassGeo, mats.glassWatch);
  glassDish.name = 'body';
  glassDish.castShadow = true;
  glassDish.renderOrder = 2;
  glassDish.userData.supportToolPart = 'watch-dish';
  scaleRoot.add(glassDish);

  const grainGeo = new THREE.OctahedronGeometry(0.012, 0);
  const demoCount = 40;
  const sprinkleCrystals = new THREE.InstancedMesh(
    grainGeo,
    mats.crystalWhite,
    demoCount,
  );
  sprinkleCrystals.frustumCulled = false;
  sprinkleCrystals.visible = false;
  for (let i = 0; i < demoCount; i++) {
    const ang = i * 2.39996;
    const targetRad = Math.sqrt(i / demoCount) * 0.095;
    const landX = Math.cos(ang) * targetRad;
    const landZ = Math.sin(ang) * targetRad;
    const landY = 0.038 + Math.max(0, 1 - targetRad / 0.1) * 0.026;
    _tmpVec.set(landX, landY, landZ);
    _tmpEuler.set(i * 0.9, i * 0.5, i * 1.3);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.setScalar(0.75 + (i % 3) * 0.2);
    _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
    sprinkleCrystals.setMatrixAt(i, _tmpMat);
  }
  sprinkleCrystals.instanceMatrix.needsUpdate = true;
  sprinkleCrystals.computeBoundingSphere();
  scaleRoot.add(sprinkleCrystals);

  const spatulaGroup = new THREE.Group();
  spatulaGroup.visible = false;
  const handleGeo = new THREE.BoxGeometry(0.32, 0.008, 0.024);
  const scoopGeo = new THREE.CylinderGeometry(
    0.026,
    0.02,
    0.075,
    16,
    1,
    false,
    0,
    Math.PI,
  );
  scoopGeo.rotateZ(Math.PI / 2);
  scoopGeo.rotateX(Math.PI / 2);
  const spatulaHandle = new THREE.Mesh(handleGeo, mats.steelSpring);
  spatulaHandle.castShadow = true;
  spatulaGroup.add(spatulaHandle);
  const spatulaScoop = new THREE.Mesh(scoopGeo, mats.steelSpring);
  spatulaScoop.position.set(-0.18, 0.005, 0);
  spatulaScoop.castShadow = true;
  spatulaGroup.add(spatulaScoop);
  spatulaGroup.position.set(0.42, 0.012, 0.06);
  spatulaGroup.rotation.y = 0.35;
  scaleRoot.add(spatulaGroup);

  const dishHitGeo = new THREE.CylinderGeometry(0.36, 0.28, 0.18, 24);
  const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const dishHit = new THREE.Mesh(dishHitGeo, invisibleHitMat);
  dishHit.position.y = 0.08;
  dishHit.userData.supportToolPart = 'watch-dish';
  dishHit.userData.supportToolHitProxy = true;
  scaleRoot.add(dishHit);

  let demoTime = 0;
  let demoActive = false;
  let watchCrystalsVisible = false;
  let moveOnBench = false;
  let isDraggingDish = false;
  let feedback: string | null = null;
  let lastResetNonce = 0;

  const setStaticCrystalPile = () => {
    for (let i = 0; i < demoCount; i++) {
      const ang = i * 2.39996;
      const targetRad = Math.sqrt(i / demoCount) * 0.095;
      const landX = Math.cos(ang) * targetRad;
      const landZ = Math.sin(ang) * targetRad;
      const landY = 0.038 + Math.max(0, 1 - targetRad / 0.1) * 0.026;
      _tmpVec.set(landX, landY, landZ);
      _tmpEuler.set(i * 0.9, i * 0.5, i * 1.3);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.setScalar(0.75 + (i % 3) * 0.2);
      _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
      sprinkleCrystals.setMatrixAt(i, _tmpMat);
    }
    sprinkleCrystals.instanceMatrix.needsUpdate = true;
  };

  const runtime: SupportToolRuntime = {
    archetype: 'watch-glass-dish',
    root,
    scaleRoot,
    get demoActive() {
      return demoActive;
    },
    get interactiveStage() {
      return watchCrystalsVisible;
    },
    get moveOnBench() {
      return moveOnBench;
    },
    get feedback() {
      return feedback;
    },
    lastResetNonce,
    beginDrag: (_hit, raycaster) => {
      const targetObj = root.parent ?? root;
      isDraggingDish = true;
      _planePoint.set(0, targetObj.position.y + 0.02, 0);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(_up, _planePoint);
      let offsetX = 0;
      let offsetZ = 0;
      if (raycaster.ray.intersectPlane(dragPlane, _dragHit)) {
        offsetX = targetObj.position.x - _dragHit.x;
        offsetZ = targetObj.position.z - _dragHit.z;
      }
      feedback = 'Đang di chuyển Đĩa thủy tinh trên mặt bàn (thả chuột để đặt xuống).';
      return {
        instanceId: String(root.userData.instanceId || ''),
        archetype: 'watch-glass-dish',
        pointerId: 0,
        kind: 'bench',
        partTag: 'watch-dish',
        dragPlane,
        benchOffsetX: offsetX,
        benchOffsetZ: offsetZ,
        startClientX: 0,
        startClientY: 0,
        hasMoved: false,
        feedback,
        cursor: 'grabbing',
        lastSnapSoundKey: null,
      };
    },
    moveDrag: (raycaster, session) => {
      if (!isDraggingDish) return { feedback };
      if (!raycaster.ray.intersectPlane(session.dragPlane, _dragHit)) {
        return { feedback };
      }
      const targetObj = root.parent ?? root;
      targetObj.position.x = THREE.MathUtils.clamp(
        _dragHit.x + session.benchOffsetX,
        -BENCH_LIMIT_X,
        BENCH_LIMIT_X,
      );
      targetObj.position.z = THREE.MathUtils.clamp(
        _dragHit.z + session.benchOffsetZ,
        -BENCH_LIMIT_Z,
        BENCH_LIMIT_Z,
      );
      scaleRoot.position.y = 0.018;
      return { feedback };
    },
    endDrag: () => {
      isDraggingDish = false;
      scaleRoot.position.y = 0;
      feedback = 'Đã đặt Đĩa thủy tinh xuống mặt bàn.';
      return { feedback, benchMoved: true, sound: 'wood-place' };
    },
    clickPart: () => ({ handled: false, feedback: null }),
    syncState: (st) => {
      demoActive = Boolean(st?.supportDemoActive);
      moveOnBench = Boolean(st?.supportMoveOnBench);
      const nextCrystals = Boolean(st?.supportWatchCrystalsVisible);
      if (nextCrystals !== watchCrystalsVisible) {
        watchCrystalsVisible = nextCrystals;
        if (nextCrystals) {
          setStaticCrystalPile();
        }
      }
      const nonce = typeof st?.supportResetNonce === 'number' ? st.supportResetNonce : 0;
      if (nonce !== lastResetNonce) {
        lastResetNonce = nonce;
        runtime.resetManual();
      }
    },
    resetManual: () => {
      isDraggingDish = false;
      watchCrystalsVisible = false;
      scaleRoot.position.y = 0;
      sprinkleCrystals.visible = false;
      spatulaGroup.visible = false;
      feedback = 'Đã dọn sạch mẫu tinh thể trên Đĩa thủy tinh.';
    },
    step: (dt) => {
      if (demoActive) {
        demoTime += dt;
        const cycle = demoTime % 4.0;
        sprinkleCrystals.visible = true;
        spatulaGroup.visible = true;

        let sx = 0.42;
        let sy = 0.012;
        let sz = 0.06;
        let rx = 0;
        let rz = 0;

        if (cycle < 1.0) {
          const u = THREE.MathUtils.smoothstep(cycle, 0, 1.0);
          sx = THREE.MathUtils.lerp(0.42, 0.22, u);
          sy = THREE.MathUtils.lerp(0.012, 0.26, u);
          sz = THREE.MathUtils.lerp(0.06, 0.0, u);
          rz = THREE.MathUtils.lerp(0, 0.14, u);
        } else if (cycle < 2.2) {
          const u = THREE.MathUtils.smoothstep(cycle, 1.0, 2.2);
          sx = 0.22 - Math.sin(u * Math.PI * 2) * 0.028;
          sy = 0.26;
          sz = 0;
          rx = Math.sin(u * Math.PI * 3) * 0.42;
          rz = 0.18;
        } else if (cycle < 3.1) {
          sx = 0.22;
          sy = 0.26;
          sz = 0;
          rz = 0.14;
        } else {
          const u = THREE.MathUtils.smoothstep(cycle, 3.1, 4.0);
          sx = THREE.MathUtils.lerp(0.22, 0.42, u);
          sy = THREE.MathUtils.lerp(0.26, 0.012, u);
          sz = THREE.MathUtils.lerp(0, 0.06, u);
          rz = THREE.MathUtils.lerp(0.14, 0, u);
        }

        spatulaGroup.position.set(sx, sy, sz);
        spatulaGroup.rotation.set(rx, 0.35, rz);

        for (let i = 0; i < demoCount; i++) {
          const startDrop = 1.0 + (i / demoCount) * 1.1;
          const fallDur = 0.35;
          const ang = i * 2.39996;
          const targetRad = Math.sqrt(i / demoCount) * 0.095;
          const landX = Math.cos(ang) * targetRad;
          const landZ = Math.sin(ang) * targetRad;
          const landY = 0.038 + Math.max(0, 1 - targetRad / 0.1) * 0.026;

          if (cycle < startDrop) {
            _tmpVec.set(sx - 0.18, sy + 0.01, sz);
            _tmpScale.setScalar(0.5);
          } else if (cycle < startDrop + fallDur) {
            const t = (cycle - startDrop) / fallDur;
            const ease = t * t;
            _tmpVec.set(
              THREE.MathUtils.lerp(sx - 0.18, landX, t),
              THREE.MathUtils.lerp(sy, landY, ease),
              THREE.MathUtils.lerp(sz, landZ, t),
            );
            _tmpScale.setScalar(0.75 + (i % 3) * 0.2);
          } else {
            _tmpVec.set(landX, landY, landZ);
            _tmpScale.setScalar(0.75 + (i % 3) * 0.2);
          }
          _tmpEuler.set(i * 0.9, i * 0.5 + cycle, i * 1.3);
          _tmpQuat.setFromEuler(_tmpEuler);
          _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
          sprinkleCrystals.setMatrixAt(i, _tmpMat);
        }
        sprinkleCrystals.instanceMatrix.needsUpdate = true;
        return true;
      }

      demoTime = 0;
      spatulaGroup.visible = false;
      sprinkleCrystals.visible = watchCrystalsVisible;
      return isDraggingDish;
    },
    getTelemetry: () => ({
      feedback,
      demoActive,
      interactiveStage: watchCrystalsVisible,
      moveOnBench,
      lampLit: false,
      dishOnGauze: false,
      evapPct: 0,
      stirDissolvePct: 0,
      watchCrystalsVisible,
      clampAligned: false,
      clampedTubeRackId: null,
      clampedTubeIndex: null,
      stirringVesselId: null,
    }),
  };

  return runtime;
}

// ---------------------------------------------------------------------------
// 4. Đũa thủy tinh (CHỈ CÓ 1 ĐŨA 20 cm) — Kéo gần các cốc thí nghiệm tự vào & khuấy dung dịch
// ---------------------------------------------------------------------------
function buildStirringRodRuntime(
  root: THREE.Group,
  scaleRoot: THREE.Group,
  mats: SupportSharedMaterials,
): SupportToolRuntime {
  const rodRadius = 0.017; // ~2.9mm radius (~5.8mm diameter), realistic borosilicate stirring rod
  const rodShaftLen = 1.126; // total length = 1.126 + 2 * 0.017 = 1.160 scale units = 20.0 cm world
  const rodGeo = new THREE.CapsuleGeometry(rodRadius, rodShaftLen, 14, 24);

  const activeRod = new THREE.Mesh(rodGeo, mats.glassRod);
  activeRod.name = 'body';
  activeRod.position.set(0, rodRadius, 0);
  activeRod.rotation.set(0, 0.16, Math.PI / 2);
  activeRod.castShadow = true;
  activeRod.renderOrder = 3;
  activeRod.userData.supportToolPart = 'stir-rod';
  scaleRoot.add(activeRod);

  // Subtle internal borosilicate core reflection so rod stays crisp over liquids & glass
  const coreGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 1.11, 10);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xf0fdfa,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const innerCore = new THREE.Mesh(coreGeo, coreMat);
  innerCore.userData.supportToolPart = 'stir-rod';
  activeRod.add(innerCore);

  // Hit proxy attached directly onto activeRod so picking works both flat on bench and upright in vessels
  const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const rodHitGeo = new THREE.CylinderGeometry(0.095, 0.095, 1.24, 12);
  const rodHit = new THREE.Mesh(rodHitGeo, invisibleHitMat);
  rodHit.userData.supportToolPart = 'stir-rod';
  rodHit.userData.supportToolHitProxy = true;
  activeRod.add(rodHit);

  let demoTime = 0;
  let demoActive = false;
  let moveOnBench = false;
  let isDraggingRod = false;
  let stirringVesselId: string | null = null;
  let targetLocalX = 0;
  let targetLocalY = rodRadius;
  let targetLocalZ = 0;
  let targetRotX = 0;
  let targetRotY = 0.16;
  let targetRotZ = Math.PI / 2;
  let prevSweepX = 0;
  let prevSweepZ = 0;
  let stirEnergy = 0;
  let stirPhase = 0;
  let stirProgress = 0;
  let feedback: string | null = null;
  let lastResetNonce = 0;

  const findNearestVessel = (
    raycaster: THREE.Raycaster,
    worldCtx: LabSupportToolsWorldContext | undefined,
    fallbackWorldX: number,
    fallbackWorldZ: number,
    currentId: string | null,
  ): SceneStirVesselTarget | null => {
    if (!worldCtx || worldCtx.vessels.length === 0) return null;
    let best: SceneStirVesselTarget | null = null;
    let bestScore = Infinity;

    for (const v of worldCtx.vessels) {
      const enterThreshold = Math.max(0.115, v.mouthRadiusM + 0.075);
      const exitThreshold = Math.max(0.175, v.mouthRadiusM + 0.125);
      const limit = v.instanceId === currentId ? exitThreshold : enterThreshold;

      let checkX = fallbackWorldX;
      let checkZ = fallbackWorldZ;
      _rayPlane.constant = -(v.worldPos.y + v.rimLocalY);
      if (raycaster.ray.intersectPlane(_rayPlane, _tmpVec2)) {
        checkX = _tmpVec2.x;
        checkZ = _tmpVec2.z;
      }

      const d = Math.hypot(checkX - v.worldPos.x, checkZ - v.worldPos.z);
      if (d < limit && d < bestScore) {
        bestScore = d;
        best = v;
      }
    }
    return best;
  };

  const computeRodPoseInVessel = (
    v: SceneStirVesselTarget,
    offsetM_X: number,
    offsetM_Z: number,
    isRestingInVessel: boolean,
  ) => {
    const safeR = Math.max(0.004, v.mouthRadiusM * 0.72);
    const radialM = Math.hypot(offsetM_X, offsetM_Z);
    const clampedX = radialM > safeR ? (offsetM_X / radialM) * safeR : offsetM_X;
    const clampedZ = radialM > safeR ? (offsetM_Z / radialM) * safeR : offsetM_Z;

    // Gentle dynamic lean around the top rim/fluid pivot
    const tiltFactor = v.mouthRadiusM < 0.022 ? 2.4 : 4.2;
    const rotZ = isRestingInVessel
      ? v.mouthRadiusM < 0.022
        ? 0.08
        : 0.24
      : THREE.MathUtils.clamp(-clampedX * tiltFactor, -0.26, 0.26);
    const rotX = isRestingInVessel
      ? 0
      : THREE.MathUtils.clamp(clampedZ * tiltFactor, -0.26, 0.26);

    const tiltMag = Math.hypot(rotX, rotZ);
    const tipClearanceBottomM = Math.max(
      v.bottomLocalY + 0.008,
      v.rimLocalY - 0.165,
    );
    const rodHalfLenM = 0.1; // 20 cm rod / 2
    const centerWorldY = v.worldPos.y + tipClearanceBottomM + rodHalfLenM * Math.cos(tiltMag);

    const targetObj = root.parent ?? root;
    const benchBaseY = targetObj.position.y;
    const localY = (centerWorldY - benchBaseY) / SUPPORT_TOOLS_WORLD_SCALE;

    const restLocalX = isRestingInVessel ? (v.mouthRadiusM * 0.36) / SUPPORT_TOOLS_WORLD_SCALE : clampedX / SUPPORT_TOOLS_WORLD_SCALE;
    const restLocalZ = isRestingInVessel ? 0 : clampedZ / SUPPORT_TOOLS_WORLD_SCALE;

    return {
      lx: restLocalX,
      ly: Math.max(rodRadius, localY),
      lz: restLocalZ,
      rx: rotX,
      ry: 0,
      rz: rotZ,
    };
  };

  const runtime: SupportToolRuntime = {
    archetype: 'glass-stirring-rod',
    root,
    scaleRoot,
    get demoActive() {
      return demoActive;
    },
    get interactiveStage() {
      return stirringVesselId !== null;
    },
    get moveOnBench() {
      return moveOnBench;
    },
    get feedback() {
      return feedback;
    },
    lastResetNonce,
    beginDrag: (_hitObject, raycaster, _camera, forceBenchMove) => {
      const targetObj = root.parent ?? root;
      const benchY = targetObj.position.y;
      _planePoint.set(0, benchY + 0.04, 0);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(_up, _planePoint);

      let offsetX = 0;
      let offsetZ = 0;
      if (raycaster.ray.intersectPlane(dragPlane, _dragHit)) {
        offsetX = targetObj.position.x - _dragHit.x;
        offsetZ = targetObj.position.z - _dragHit.z;
        prevSweepX = _dragHit.x;
        prevSweepZ = _dragHit.z;
      } else {
        prevSweepX = targetObj.position.x;
        prevSweepZ = targetObj.position.z;
      }

      isDraggingRod = true;
      if (forceBenchMove) {
        stirringVesselId = null;
      }
      if (!stirringVesselId) {
        targetLocalY = 0.52;
        targetRotX = 0;
        targetRotY = 0.16;
        targetRotZ = Math.PI / 2;
      }

      feedback =
        'Đưa đũa thủy tinh lại gần cốc/bình thí nghiệm để đũa tự nhúng vào và di chuột qua lại để khuấy.';
      return {
        instanceId: String(root.userData.instanceId || ''),
        archetype: 'glass-stirring-rod',
        pointerId: 0,
        kind: forceBenchMove ? 'bench' : 'subpart',
        partTag: 'stir-rod',
        dragPlane,
        benchOffsetX: offsetX,
        benchOffsetZ: offsetZ,
        startClientX: 0,
        startClientY: 0,
        hasMoved: false,
        feedback,
        cursor: 'grabbing',
        lastSnapSoundKey: stirringVesselId,
      };
    },
    moveDrag: (raycaster, session, worldCtx) => {
      const targetObj = root.parent ?? root;
      if (!raycaster.ray.intersectPlane(session.dragPlane, _dragHit)) {
        return { feedback };
      }

      const benchX = THREE.MathUtils.clamp(
        _dragHit.x + session.benchOffsetX,
        -BENCH_LIMIT_X,
        BENCH_LIMIT_X,
      );
      const benchZ = THREE.MathUtils.clamp(
        _dragHit.z + session.benchOffsetZ,
        -BENCH_LIMIT_Z,
        BENCH_LIMIT_Z,
      );

      if (session.kind === 'bench') {
        stirringVesselId = null;
        targetObj.position.x = benchX;
        targetObj.position.z = benchZ;
        targetLocalX = 0;
        targetLocalY = 0.52;
        targetLocalZ = 0;
        targetRotX = 0;
        targetRotY = 0.16;
        targetRotZ = Math.PI / 2;
        return { feedback };
      }

      const vessel = findNearestVessel(
        raycaster,
        worldCtx,
        benchX,
        benchZ,
        stirringVesselId,
      );

      let snapSound: 'dock-hover-snap' | undefined;

      if (vessel) {
        const enteredNew = session.lastSnapSoundKey !== vessel.instanceId;
        if (enteredNew) {
          session.lastSnapSoundKey = vessel.instanceId;
          snapSound = 'dock-hover-snap';
        }
        stirringVesselId = vessel.instanceId;

        // Place rod root XZ centered at vessel XZ so SelectionBox & ring stay aligned
        targetObj.position.x = vessel.worldPos.x;
        targetObj.position.z = vessel.worldPos.z;

        // Intersect pointer ray at vessel rim height for crisp lateral back-and-forth stirring
        _rayPlane.constant = -(vessel.worldPos.y + vessel.rimLocalY);
        let sweepWorldX = _dragHit.x;
        let sweepWorldZ = _dragHit.z;
        if (raycaster.ray.intersectPlane(_rayPlane, _tmpVec2)) {
          sweepWorldX = _tmpVec2.x;
          sweepWorldZ = _tmpVec2.z;
        }

        const relX = sweepWorldX - vessel.worldPos.x;
        const relZ = sweepWorldZ - vessel.worldPos.z;
        const stepDist = Math.hypot(sweepWorldX - prevSweepX, sweepWorldZ - prevSweepZ);
        prevSweepX = sweepWorldX;
        prevSweepZ = sweepWorldZ;

        // Scale sweep inside mouth opening cleanly
        const normalizedScale = Math.min(1, vessel.mouthRadiusM / 0.045);
        const pose = computeRodPoseInVessel(
          vessel,
          relX * (0.45 + 0.35 * normalizedScale),
          relZ * (0.45 + 0.35 * normalizedScale),
          false,
        );
        targetLocalX = pose.lx;
        targetLocalY = pose.ly;
        targetLocalZ = pose.lz;
        targetRotX = pose.rx;
        targetRotY = pose.ry;
        targetRotZ = pose.rz;

        if (stepDist > 0.0012) {
          stirEnergy = Math.min(1, stirEnergy + stepDist * 11.5);
          stirPhase += stepDist * 48;
          if (vessel.hasLiquid) {
            stirProgress = Math.min(1, stirProgress + stepDist * 0.9);
            activeStirredVessels.set(vessel.instanceId, {
              vessel,
              energy: stirEnergy,
              phase: stirPhase,
            });
          }
        }

        feedback = vessel.hasLiquid
          ? `Đang khuấy dung dịch trong ${vessel.nameVi} — di chuột qua lại để khuấy đều!`
          : `Đũa thủy tinh đã đưa vào ${vessel.nameVi} (hiện chưa có dung dịch bên trong).`;
      } else {
        session.lastSnapSoundKey = null;
        stirringVesselId = null;
        prevSweepX = _dragHit.x;
        prevSweepZ = _dragHit.z;
        targetObj.position.x = benchX;
        targetObj.position.z = benchZ;
        targetLocalX = 0;
        targetLocalY = 0.52;
        targetLocalZ = 0;
        targetRotX = 0;
        targetRotY = 0.16;
        targetRotZ = Math.PI / 2;
        feedback =
          'Đưa đũa thủy tinh lại gần cốc hoặc bình thí nghiệm để đũa tự đưa vào.';
      }

      return { feedback, snapSound };
    },
    endDrag: (_session, worldCtx) => {
      isDraggingRod = false;

      if (stirringVesselId && worldCtx) {
        const vessel = worldCtx.vessels.find(
          (v) => v.instanceId === stirringVesselId,
        );
        if (vessel) {
          const targetObj = root.parent ?? root;
          targetObj.position.x = vessel.worldPos.x;
          targetObj.position.z = vessel.worldPos.z;
          const pose = computeRodPoseInVessel(vessel, 0, 0, true);
          targetLocalX = pose.lx;
          targetLocalY = pose.ly;
          targetLocalZ = pose.lz;
          targetRotX = pose.rx;
          targetRotY = pose.ry;
          targetRotZ = pose.rz;
          feedback = `Đã đặt tựa Đũa thủy tinh bên trong ${vessel.nameVi}.`;
          return { feedback, benchMoved: true, sound: 'dock-hover-snap' };
        }
      }

      stirringVesselId = null;
      targetLocalX = 0;
      targetLocalY = rodRadius;
      targetLocalZ = 0;
      targetRotX = 0;
      targetRotY = 0.16;
      targetRotZ = Math.PI / 2;
      feedback = 'Đã đặt Đũa thủy tinh 20 cm xuống mặt bàn.';
      return { feedback, benchMoved: true, sound: 'wood-place' };
    },
    clickPart: () => ({ handled: false, feedback: null }),
    syncState: (st) => {
      demoActive = Boolean(st?.supportDemoActive);
      moveOnBench = Boolean(st?.supportMoveOnBench);
      const nonce = typeof st?.supportResetNonce === 'number' ? st.supportResetNonce : 0;
      if (nonce !== lastResetNonce) {
        lastResetNonce = nonce;
        runtime.resetManual();
      }
    },
    resetManual: () => {
      isDraggingRod = false;
      stirringVesselId = null;
      stirEnergy = 0;
      stirPhase = 0;
      stirProgress = 0;
      targetLocalX = 0;
      targetLocalY = rodRadius;
      targetLocalZ = 0;
      targetRotX = 0;
      targetRotY = 0.16;
      targetRotZ = Math.PI / 2;
      feedback = 'Đã đặt Đũa thủy tinh 20 cm về mặt bàn.';
    },
    step: (dt, _elapsed, worldCtx) => {
      if (demoActive) {
        demoTime += dt;
        activeRod.position.x = THREE.MathUtils.damp(activeRod.position.x, 0, 10, dt);
        activeRod.position.y = THREE.MathUtils.damp(
          activeRod.position.y,
          rodRadius + 0.08 + Math.sin(demoTime * 2.4) * 0.03,
          10,
          dt,
        );
        activeRod.position.z = THREE.MathUtils.damp(activeRod.position.z, 0, 10, dt);
        activeRod.rotation.x = THREE.MathUtils.damp(activeRod.rotation.x, 0, 10, dt);
        activeRod.rotation.y = demoTime * 1.1;
        activeRod.rotation.z = THREE.MathUtils.damp(
          activeRod.rotation.z,
          Math.PI / 2,
          10,
          dt,
        );
        return true;
      }

      demoTime = 0;

      // Keep resting rod tracking its vessel if the vessel moves on bench
      if (!isDraggingRod && stirringVesselId && worldCtx) {
        const vessel = worldCtx.vessels.find(
          (v) => v.instanceId === stirringVesselId,
        );
        if (vessel) {
          const targetObj = root.parent ?? root;
          targetObj.position.x = vessel.worldPos.x;
          targetObj.position.z = vessel.worldPos.z;
          const pose = computeRodPoseInVessel(vessel, 0, 0, true);
          targetLocalX = pose.lx;
          targetLocalY = pose.ly;
          targetLocalZ = pose.lz;
          targetRotX = pose.rx;
          targetRotY = pose.ry;
          targetRotZ = pose.rz;
        } else {
          stirringVesselId = null;
          targetLocalX = 0;
          targetLocalY = rodRadius;
          targetLocalZ = 0;
          targetRotX = 0;
          targetRotY = 0.16;
          targetRotZ = Math.PI / 2;
        }
      }

      // Update active stirring vortex energy & spin
      if (stirEnergy > 0.005) {
        stirPhase += dt * (4.5 + stirEnergy * 9.5);
        stirEnergy = Math.max(0, stirEnergy - dt * (isDraggingRod ? 0.85 : 1.35));
        if (stirringVesselId && worldCtx) {
          const v = worldCtx.vessels.find((item) => item.instanceId === stirringVesselId);
          if (v && v.hasLiquid) {
            activeStirredVessels.set(v.instanceId, {
              vessel: v,
              energy: stirEnergy,
              phase: stirPhase,
            });
          }
        }
      }

      activeRod.position.x = THREE.MathUtils.damp(
        activeRod.position.x,
        targetLocalX,
        18,
        dt,
      );
      activeRod.position.y = THREE.MathUtils.damp(
        activeRod.position.y,
        targetLocalY,
        16,
        dt,
      );
      activeRod.position.z = THREE.MathUtils.damp(
        activeRod.position.z,
        targetLocalZ,
        18,
        dt,
      );
      activeRod.rotation.x = THREE.MathUtils.damp(
        activeRod.rotation.x,
        targetRotX,
        14,
        dt,
      );
      activeRod.rotation.y = THREE.MathUtils.damp(
        activeRod.rotation.y,
        targetRotY,
        14,
        dt,
      );
      activeRod.rotation.z = THREE.MathUtils.damp(
        activeRod.rotation.z,
        targetRotZ,
        14,
        dt,
      );

      return (
        isDraggingRod ||
        stirEnergy > 0.015 ||
        Math.abs(activeRod.position.x - targetLocalX) > 0.002 ||
        Math.abs(activeRod.position.y - targetLocalY) > 0.002 ||
        Math.abs(activeRod.position.z - targetLocalZ) > 0.002 ||
        Math.abs(activeRod.rotation.x - targetRotX) > 0.003 ||
        Math.abs(activeRod.rotation.z - targetRotZ) > 0.003
      );
    },
    getTelemetry: () => ({
      feedback,
      demoActive,
      interactiveStage: stirringVesselId !== null,
      moveOnBench,
      lampLit: false,
      dishOnGauze: false,
      evapPct: 0,
      stirDissolvePct: Math.round(stirProgress * 100),
      watchCrystalsVisible: false,
      clampAligned: false,
      clampedTubeRackId: null,
      clampedTubeIndex: null,
      stirringVesselId,
    }),
  };

  return runtime;
}

// ---------------------------------------------------------------------------
// 5. Bát sứ (CHỈ CÓ NGUYÊN BÁT SỨ — đã xóa kiềng ba chân, lưới tản nhiệt và đèn cồn tích hợp)
// ---------------------------------------------------------------------------
function buildEvaporatingDishRuntime(
  root: THREE.Group,
  scaleRoot: THREE.Group,
  mats: SupportSharedMaterials,
): SupportToolRuntime {
  const dishGroup = new THREE.Group();
  dishGroup.position.set(0, 0, 0);
  scaleRoot.add(dishGroup);

  const dishProfile: [number, number][] = [
    [0.0001, 0.024],
    [0.055, 0.026],
    [0.11, 0.036],
    [0.16, 0.058],
    [0.202, 0.092],
    [0.232, 0.132],
    [0.25, 0.172],
    [0.256, 0.194],
    [0.262, 0.205],
    [0.271, 0.207],
    [0.28, 0.201],
    [0.284, 0.188],
    [0.273, 0.148],
    [0.248, 0.102],
    [0.208, 0.06],
    [0.158, 0.026],
    [0.118, 0.008],
    [0.102, 0.0],
    [0.082, 0.0],
    [0.0001, 0.004],
  ];

  const thetaSegs = 96;
  const profLen = dishProfile.length;
  const spoutAngle = Math.PI * 0.88;
  const spoutHalfWidth = 0.44;
  const positions = new Float32Array(profLen * thetaSegs * 3);
  const indices: number[] = [];

  for (let t = 0; t < thetaSegs; t++) {
    const theta = (t / thetaSegs) * Math.PI * 2;
    const dTheta = Math.atan2(
      Math.sin(theta - spoutAngle),
      Math.cos(theta - spoutAngle),
    );
    const u = Math.max(0, 1 - Math.abs(dTheta) / spoutHalfWidth);
    const bell = u * u * (3 - 2 * u);
    const lobe = Math.pow(bell, 1.35);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let p = 0; p < profLen; p++) {
      const [r0, y0] = dishProfile[p];
      const hBlend = THREE.MathUtils.smoothstep(y0, 0.06, 0.195);
      const r = r0 + lobe * 0.072 * Math.pow(hBlend, 1.3);
      const isInnerOrTop = p <= 9 ? 1 : 0.35;
      const y = y0 - lobe * 0.005 * Math.pow(hBlend, 2.0) * isInnerOrTop;

      const vIdx = (p * thetaSegs + t) * 3;
      positions[vIdx] = r * cosT;
      positions[vIdx + 1] = y;
      positions[vIdx + 2] = r * sinT;
    }
  }

  for (let p = 0; p < profLen - 1; p++) {
    for (let t = 0; t < thetaSegs; t++) {
      const tNext = (t + 1) % thetaSegs;
      const a = p * thetaSegs + t;
      const b = p * thetaSegs + tNext;
      const c = (p + 1) * thetaSegs + tNext;
      const d = (p + 1) * thetaSegs + t;
      indices.push(a, b, c, a, c, d);
    }
  }

  const dishGeo = new THREE.BufferGeometry();
  dishGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dishGeo.setIndex(indices);
  dishGeo.computeVertexNormals();

  const dishMesh = new THREE.Mesh(dishGeo, mats.porcelainIvory);
  dishMesh.name = 'body';
  dishMesh.castShadow = true;
  dishMesh.receiveShadow = true;
  dishMesh.userData.supportToolPart = 'evap-dish';
  dishGroup.add(dishMesh);

  const baseFootGeo = new THREE.RingGeometry(0.076, 0.102, 48);
  baseFootGeo.rotateX(Math.PI / 2);
  const baseFoot = new THREE.Mesh(baseFootGeo, mats.porcelainBaseUnglazed);
  baseFoot.position.y = 0.001;
  dishGroup.add(baseFoot);

  // Pouring lip anchor at the integrated spout for tilt-pouring
  const pouringLip = new THREE.Object3D();
  pouringLip.name = 'pouring_lip';
  pouringLip.position.set(
    Math.cos(spoutAngle) * 0.34,
    0.198,
    Math.sin(spoutAngle) * 0.34,
  );
  dishGroup.add(pouringLip);

  // Standard liquid_surface inside the porcelain dish (controlled by liquidLevelMl in scene)
  const liquidGroup = new THREE.Group();
  liquidGroup.name = 'liquid_surface';
  liquidGroup.visible = false;

  const dishWaterTopY = 0.106;
  const dishWaterTopR = 0.204;
  const dishWaterBotR = 0.105;
  const dishWaterBodyH = 0.08;
  // Nước trong đĩa bay hơi — xanh lơ đại dương 0x0284c7 theo skill nước
  const dishWaterBody = new THREE.Mesh(
    new THREE.CylinderGeometry(dishWaterTopR, dishWaterBotR, dishWaterBodyH, 40),
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0284c7,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  dishWaterBody.position.y = dishWaterTopY - dishWaterBodyH * 0.5;
  dishWaterBody.renderOrder = 2;
  liquidGroup.add(dishWaterBody);

  const surfaceCap = new THREE.Mesh(
    new THREE.CircleGeometry(dishWaterTopR * 0.99, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  surfaceCap.name = 'surface_cap';
  surfaceCap.position.y = dishWaterTopY + 0.001;
  surfaceCap.renderOrder = 3;
  liquidGroup.add(surfaceCap);

  const meniscusWall = new THREE.Mesh(
    new THREE.CylinderGeometry(
      dishWaterTopR * 1.002,
      dishWaterTopR * 0.96,
      0.01,
      36,
      1,
      true,
    ),
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  meniscusWall.name = 'meniscus_wall';
  meniscusWall.position.y = dishWaterTopY + 0.005;
  meniscusWall.renderOrder = 3;
  liquidGroup.add(meniscusWall);

  // Vòng ngấn meniscus — highlight 0x7dd3fc của nước sạch theo skill
  const meniscusRing = new THREE.Mesh(
    new THREE.RingGeometry(dishWaterTopR * 0.72, dishWaterTopR * 1.004, 36).rotateX(
      -Math.PI / 2,
    ),
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  meniscusRing.name = 'meniscus_ring';
  meniscusRing.position.y = dishWaterTopY + 0.0015;
  meniscusRing.renderOrder = 3;
  liquidGroup.add(meniscusRing);

  // Gợn sóng trên mặt nước — meniscusColor 0x004e89 của nước sạch theo skill
  const rippleRing = new THREE.Mesh(
    new THREE.RingGeometry(dishWaterTopR * 0.28, dishWaterTopR * 0.44, 32).rotateX(
      -Math.PI / 2,
    ),
    new THREE.MeshBasicMaterial({
      color: 0x004e89,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  rippleRing.name = 'surface_ripple';
  rippleRing.position.y = dishWaterTopY + 0.0018;
  rippleRing.renderOrder = 3;
  liquidGroup.add(rippleRing);

  dishGroup.add(liquidGroup);

  const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const dishHitGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.23, 20);
  const dishHit = new THREE.Mesh(dishHitGeo, invisibleHitMat);
  dishHit.position.y = 0.11;
  dishHit.userData.supportToolPart = 'evap-dish';
  dishHit.userData.supportToolHitProxy = true;
  dishGroup.add(dishHit);

  let demoActive = false;
  let moveOnBench = false;
  let feedback: string | null = null;
  let lastResetNonce = 0;

  const runtime: SupportToolRuntime = {
    archetype: 'evaporating-porcelain-dish',
    root,
    scaleRoot,
    get demoActive() {
      return demoActive;
    },
    get interactiveStage() {
      return false;
    },
    get moveOnBench() {
      return moveOnBench;
    },
    get feedback() {
      return feedback;
    },
    lastResetNonce,
    beginDrag: (_hit, raycaster) => {
      const targetObj = root.parent ?? root;
      _planePoint.set(0, targetObj.position.y + 0.02, 0);
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(_up, _planePoint);
      let offsetX = 0;
      let offsetZ = 0;
      if (raycaster.ray.intersectPlane(dragPlane, _dragHit)) {
        offsetX = targetObj.position.x - _dragHit.x;
        offsetZ = targetObj.position.z - _dragHit.z;
      }
      feedback = 'Đang di chuyển Bát sứ trên mặt bàn.';
      return {
        instanceId: String(root.userData.instanceId || ''),
        archetype: 'evaporating-porcelain-dish',
        pointerId: 0,
        kind: 'bench',
        partTag: 'evap-dish',
        dragPlane,
        benchOffsetX: offsetX,
        benchOffsetZ: offsetZ,
        startClientX: 0,
        startClientY: 0,
        hasMoved: false,
        feedback,
        cursor: 'grabbing',
        lastSnapSoundKey: null,
      };
    },
    moveDrag: (raycaster, session) => {
      if (!raycaster.ray.intersectPlane(session.dragPlane, _dragHit)) {
        return { feedback };
      }
      const targetObj = root.parent ?? root;
      targetObj.position.x = THREE.MathUtils.clamp(
        _dragHit.x + session.benchOffsetX,
        -BENCH_LIMIT_X,
        BENCH_LIMIT_X,
      );
      targetObj.position.z = THREE.MathUtils.clamp(
        _dragHit.z + session.benchOffsetZ,
        -BENCH_LIMIT_Z,
        BENCH_LIMIT_Z,
      );
      return { feedback };
    },
    endDrag: () => {
      feedback = 'Đã đặt Bát sứ xuống mặt bàn.';
      return { feedback, benchMoved: true, sound: 'wood-place' };
    },
    clickPart: () => ({ handled: false, feedback: null }),
    syncState: (st) => {
      demoActive = Boolean(st?.supportDemoActive);
      moveOnBench = Boolean(st?.supportMoveOnBench);
      const nonce = typeof st?.supportResetNonce === 'number' ? st.supportResetNonce : 0;
      if (nonce !== lastResetNonce) {
        lastResetNonce = nonce;
        runtime.resetManual();
      }
    },
    resetManual: () => {
      feedback = 'Đã đặt lại Bát sứ về trạng thái ban đầu trên mặt bàn.';
    },
    step: () => false,
    getTelemetry: () => ({
      feedback,
      demoActive,
      interactiveStage: false,
      moveOnBench,
      lampLit: false,
      dishOnGauze: false,
      evapPct: 0,
      stirDissolvePct: 0,
      watchCrystalsVisible: false,
      clampAligned: false,
      clampedTubeRackId: null,
      clampedTubeIndex: null,
      stirringVesselId: null,
    }),
  };

  return runtime;
}

// ---------------------------------------------------------------------------
// Public Builder, State Syncer & Animation Stepper
// ---------------------------------------------------------------------------
export function buildLabSupportToolGroup(
  archetype: SupportToolArchetype,
  isSoftwareGl: boolean,
): THREE.Group {
  const root = new THREE.Group();
  root.name = archetype;

  const scaleRoot = new THREE.Group();
  scaleRoot.name = `${archetype}_scale_root`;
  scaleRoot.scale.setScalar(SUPPORT_TOOLS_WORLD_SCALE);
  root.add(scaleRoot);

  const mats = getSupportSharedMaterials(isSoftwareGl);

  let runtime: SupportToolRuntime;
  switch (archetype) {
    case 'test-tube-rack-6':
      runtime = buildRackRuntime(root, scaleRoot, mats);
      break;
    case 'wooden-test-tube-clamp':
      runtime = buildClampRuntime(root, scaleRoot, mats);
      break;
    case 'watch-glass-dish':
      runtime = buildWatchGlassRuntime(root, scaleRoot, mats);
      break;
    case 'glass-stirring-rod':
      runtime = buildStirringRodRuntime(root, scaleRoot, mats);
      break;
    case 'evaporating-porcelain-dish':
      runtime = buildEvaporatingDishRuntime(root, scaleRoot, mats);
      break;
  }

  root.userData.labSupportRuntime = runtime;
  return root;
}

export function syncLabSupportToolFromInstanceState(
  root: THREE.Object3D,
  inst: SceneInstance,
): void {
  const rt = getLabSupportToolRuntime(root);
  if (!rt) return;
  rt.root.userData.instanceId = inst.instanceId;
  rt.syncState(inst.instanceState || {});
  telemetryRegistry.set(inst.instanceId, rt.getTelemetry());
}

export interface LabSupportToolWorldEntry {
  instance: SceneInstance;
  object: THREE.Group;
}

export function collectRackTestTubesWorld(
  entries: LabSupportToolWorldEntry[],
): SceneTestTubeTarget[] {
  const out: SceneTestTubeTarget[] = [];
  for (const entry of entries) {
    const rt = getLabSupportToolRuntime(entry.object);
    if (rt?.getUprightTestTubes) {
      rt.getUprightTestTubes(entry.instance.instanceId, out);
    }
  }
  return out;
}

export function collectRackRuntimesAndHolesWorld(
  entries: LabSupportToolWorldEntry[],
): {
  rackRuntimes: Map<string, SupportToolRuntime>;
  rackHoles: SceneRackHoleTarget[];
} {
  const rackRuntimes = new Map<string, SupportToolRuntime>();
  const rackHoles: SceneRackHoleTarget[] = [];
  for (const entry of entries) {
    const rt = getLabSupportToolRuntime(entry.object);
    if (rt && rt.archetype === 'test-tube-rack-6') {
      rackRuntimes.set(entry.instance.instanceId, rt);
      rt.getAvailableRackHoles?.(entry.instance.instanceId, rackHoles);
    }
  }
  return { rackRuntimes, rackHoles };
}

export function stepLabSupportToolsWorld(
  entries: LabSupportToolWorldEntry[],
  dt: number,
  elapsed: number,
  worldCtx?: LabSupportToolsWorldContext,
): boolean {
  let anyActive = false;

  if (worldCtx && (!worldCtx.rackRuntimes || !worldCtx.rackHoles)) {
    const { rackRuntimes, rackHoles } = collectRackRuntimesAndHolesWorld(entries);
    if (!worldCtx.rackRuntimes) worldCtx.rackRuntimes = rackRuntimes;
    if (!worldCtx.rackHoles) worldCtx.rackHoles = rackHoles;
  }

  for (const entry of entries) {
    const rt = getLabSupportToolRuntime(entry.object);
    if (!rt) continue;
    rt.root.userData.instanceId = entry.instance.instanceId;
    if (rt.step(dt, elapsed, worldCtx)) {
      anyActive = true;
    }
    telemetryRegistry.set(entry.instance.instanceId, rt.getTelemetry());
  }

  // Áp dụng đồng bộ tư thế ống nghiệm từ kẹp gỗ sau khi toàn bộ step đã cập nhật (tránh trễ 1 frame)
  for (const entry of entries) {
    const rt = getLabSupportToolRuntime(entry.object);
    rt?.applyExternalTubePoses?.();
  }

  for (const [vId, rec] of activeStirredVessels.entries()) {
    applyVesselStirEffectFrame(rec.vessel, rec.energy, rec.phase);
    rec.energy = Math.max(0, rec.energy - dt * 1.35);
    rec.phase += dt * (4 + rec.energy * 8);
    if (rec.energy <= 0.015) {
      applyVesselStirEffectFrame(rec.vessel, 0, rec.phase);
      activeStirredVessels.delete(vId);
    } else {
      anyActive = true;
    }
  }

  return anyActive;
}
