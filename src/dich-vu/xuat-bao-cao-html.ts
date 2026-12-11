import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type {
  AssetDefinition,
  ExperimentDefinition,
  SceneInstance,
} from '../nghiep-vu/kieu-du-lieu';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
  type NeuralDeviceNode,
  type NeuralSynapseEdge,
} from '../nghiep-vu/mang-no-ron';
import {
  buildEnrichedDevices,
  buildProjectScientificFormulas,
  render2DWorkbenchSchematicOnCanvas,
  sanitizeScientificUnicodeText,
  type EnrichedDeviceItem,
  type ProjectPptxExportInput,
  type ScientificFormulaEntry,
} from './xuat-bao-cao-ppt';
import { buildProceduralEquipmentGroup } from '../phong-lab-3d/mo-hinh-dung-cu-3d';
import { OpenLabAssetLoader } from '../phong-lab-3d/bo-nap-tai-san-3d';
import { BENCH_SURFACE_Y } from '../phong-lab-3d/dong-co-moi-truong-phong-lab';
import {
  LIQUID_REACTIONS,
  TUBE_REACTIONS,
  reactionTemperatureAt,
} from '../phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';
import {
  buildStoichCardData,
  type StoichCardData,
} from '../phong-lab-3d/hoa-chat/dinh-luong';
import { vesselStoichForCard } from '../phong-lab-3d/hoa-chat/san-pham-tai-su-dung';

/**
 * ============================================================================
 * OPENLAB 3D — BỘ XUẤT BẢN DỰ ÁN THÀNH FILE HTML ĐỘC LẬP (CÁCH E)
 * ============================================================================
 * - Tạo 1 file .html duy nhất: mở bằng cách bấm đúp là đọc được báo cáo
 *   đầy đủ trên mọi trình duyệt (máy tính / điện thoại), tiếng Việt đúng
 *   100%, in ra PDF được từ trình duyệt (Ctrl+P).
 * - Nội dung: tiêu đề + tổng quan, bảng thiết bị, sơ đồ bàn 2D, phòng thí
 *   nghiệm 3D XOAY ĐƯỢC (mô hình .glb nhúng trong file + trình xem Three.js
 *   nhúng sẵn trong file — chạy offline hoàn toàn, không cần mạng), thẻ kết
 *   quả phản ứng (phương trình, chất hết/dư, pH, quỳ tím, nhiệt độ), số đo
 *   (khối lượng, thể tích, mật độ), công thức SGK, sơ đồ mạng nơ-ron.
 * - Tái dùng logic thu thập dữ liệu của bộ xuất PPT
 *   (projectPptxExporter.ts): danh sách thiết bị + công thức SGK + sơ đồ 2D.
 * - KHÔNG thay đổi bộ xuất PPT — nút PPT cũ giữ nguyên như cũ.
 *
 * Ghi chú về trình xem 3D: mã nguồn Three.js + OrbitControls + GLTFLoader
 * được nhúng trực tiếp vào file HTML (dạng base64) nên file mở offline
 * vẫn xoay/phóng to được mô hình. Nếu trình xem không khởi động được
 * (trình duyệt quá cũ, tắt JavaScript...), file vẫn hiện ảnh chụp 3D tĩnh
 * kèm dòng ghi chú — không bao giờ hiện khung 3D hỏng.
 */

/** Dữ liệu đầu vào — giống bộ xuất PPT + các phần đa phương tiện tùy chọn. */
export interface ProjectHtmlExportInput extends ProjectPptxExportInput {
  /** Ảnh chụp khung 3D (base64 PNG, KHÔNG kèm tiền tố data:). */
  sceneScreenshotPngB64?: string | null;
  /** Ảnh sơ đồ mạng nơ-ron (base64 PNG, KHÔNG kèm tiền tố data:). */
  neuralNetworkPngB64?: string | null;
  /** Mô hình cảnh 3D dạng .glb (base64, KHÔNG kèm tiền tố data:). */
  glbB64?: string | null;
}

/** Mã nguồn trình xem 3D (base64) để nhúng vào file HTML. */
export interface HtmlViewerSources {
  /** three.module.js (base64). */
  threeB64: string;
  /** OrbitControls.js (base64). */
  orbitB64: string;
  /** GLTFLoader.js (base64). */
  gltfB64: string;
  /** BufferGeometryUtils.js (base64) — GLTFLoader cần. */
  bufferGeometryUtilsB64: string;
  /** SkeletonUtils.js (base64) — GLTFLoader cần. */
  skeletonUtilsB64: string;
}

/** Một thẻ kết quả phản ứng (dạng dữ liệu thuần, không phải React). */
export interface HtmlReactionResult {
  vesselName: string;
  equation: string;
  nameVi: string;
  observations: string[];
  thermal: string;
  tempC: number;
  tempStartC: number;
  tempEndC: number;
  progressPct: number;
  done: boolean;
  stoich: StoichCardData | null;
}

/** Toàn bộ dữ liệu của báo cáo HTML (dạng thuần, test được trong Node). */
export interface HtmlReportData {
  projectTitle: string;
  experimentTitle: string;
  createdAt: string;
  exportedAt: string;
  devices: EnrichedDeviceItem[];
  formulas: ScientificFormulaEntry[];
  reactions: HtmlReactionResult[];
  measurements: {
    measuredMassG: number | null;
    initialVolumeCm3: number | null;
    finalVolumeCm3: number | null;
    objectVolumeCm3: number | null;
    densityGCm3: number | null;
  };
  /** Ảnh sơ đồ 2D (base64 PNG) — null khi không vẽ được. */
  diagramPngB64: string | null;
  /** Ảnh chụp khung 3D (base64 PNG) — null khi không có. */
  sceneScreenshotPngB64: string | null;
  /** Ảnh sơ đồ mạng nơ-ron (base64 PNG) — null khi không có. */
  neuralNetworkPngB64: string | null;
  /** Mô hình .glb (base64) — null khi không xuất được. */
  glbB64: string | null;
  /** Mã nguồn trình xem 3D — null khi không tải được (vẫn xuất file). */
  viewerSources: HtmlViewerSources | null;
  /** Ghi chú khi phần 3D không đầy đủ (để hiện trong file HTML). */
  sceneNote: string | null;
}

/* ------------------------------------------------------------------ */
/* Hàm thuần: thoát HTML, tên file, base64                            */
/* ------------------------------------------------------------------ */

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Tên file an toàn từ tiêu đề dự án (bỏ dấu tiếng Việt, chỉ giữ a-z0-9_-). */
export function slugifyProjectTitle(title: string): string {
  const slug = (title || 'Du_An_Thi_Nghiem_3D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return slug || 'Du_An_OpenLab3D';
}

/** ArrayBuffer/Uint8Array -> base64 (chia nhỏ để không tràn ngăn xếp). */
export function arrayBufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + CHUNK)),
    );
  }
  return btoa(binary);
}

/** Chuỗi UTF-8 -> base64 (an toàn với tiếng Việt). */
export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return arrayBufferToBase64(bytes);
}

/** base64 -> Uint8Array (dùng trong test để kiểm tra file .glb). */
export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* ------------------------------------------------------------------ */
/* Thẻ kết quả phản ứng (dạng dữ liệu thuần — tái dùng đúng logic của */
/* thẻ ReactionResultCard.tsx: TUBE/LIQUID_REACTIONS + stoich).        */
/* ------------------------------------------------------------------ */

export function buildReactionResults(
  instances: SceneInstance[],
  assetsMap: Map<string, AssetDefinition>,
): HtmlReactionResult[] {
  const results: HtmlReactionResult[] = [];
  for (const inst of instances) {
    if (!inst.visible) continue;
    const st = inst.instanceState;
    if (!st) continue;
    const reaction = st.vesselGasReaction ?? 'none';
    const liquidReaction = st.liquidReaction ?? 'none';
    if (reaction === 'none' && liquidReaction === 'none') continue;
    const progress = Math.max(0, Math.min(1, st.reactionProgress ?? 0));
    const spec = reaction !== 'none' ? TUBE_REACTIONS[reaction] : null;
    const liqSpec =
      !spec && liquidReaction !== 'none'
        ? LIQUID_REACTIONS[liquidReaction]
        : null;
    const chosen = spec ?? liqSpec;
    if (!chosen) continue;
    const tempC = spec
      ? reactionTemperatureAt(spec, progress)
      : (liqSpec?.tempEndC ?? 25);
    let stoich: StoichCardData | null = null;
    try {
      const vesselStoich = vesselStoichForCard(st);
      stoich = vesselStoich ? buildStoichCardData(vesselStoich) : null;
    } catch {
      stoich = null;
    }
    const asset = assetsMap.get(inst.assetId);
    results.push({
      vesselName: sanitizeScientificUnicodeText(
        inst.customLabel || asset?.name.vi || inst.assetId,
      ),
      equation: sanitizeScientificUnicodeText(chosen.equation),
      nameVi: sanitizeScientificUnicodeText(chosen.nameVi),
      observations: (chosen.observations ?? []).map((o) =>
        sanitizeScientificUnicodeText(o),
      ),
      thermal: chosen.thermal,
      tempC,
      tempStartC: spec ? spec.tempStartC : 25,
      tempEndC: chosen.tempEndC ?? 25,
      progressPct: Math.round(progress * 100),
      done: progress >= 0.999,
      stoich,
    });
  }
  return results;
}

/* ------------------------------------------------------------------ */
/* Bố cục sơ đồ mạng nơ-ron (thuần — test được trong Node).           */
/* Nhóm node theo loại thiết bị (G01..G10) xếp thành vòng tròn,       */
/* cạnh nối vẽ thẳng giữa các node.                                   */
/* ------------------------------------------------------------------ */

export interface NeuralGraphLayout {
  width: number;
  height: number;
  positions: Map<string, { x: number; y: number }>;
  edges: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  placedNodeCount: number;
  placedEdgeCount: number;
}

const NEURAL_CATEGORY_COLORS: Record<string, string> = {
  G01_DIMENSION: '#0284C7',
  G02_MASS_FORCE: '#059669',
  G03_TIME_TEMP: '#D97706',
  G04_VOLUMETRIC: '#0EA5E9',
  G05_CHEM_HEATING: '#DC2626',
  G06_OPTICS: '#7C3AED',
  G07_ELECTRICITY: '#EAB308',
  G08_MECHANICS: '#4F46E5',
  G09_BIOLOGY: '#16A34A',
  G10_FLUID_SUPPLY: '#0891B2',
};

export function neuralCategoryColor(category: string): string {
  return NEURAL_CATEGORY_COLORS[category] ?? '#64748B';
}

export function layoutNeuralGraph(
  nodes: NeuralDeviceNode[],
  edges: NeuralSynapseEdge[],
  width: number,
  height: number,
): NeuralGraphLayout {
  const positions = new Map<string, { x: number; y: number }>();
  const placedEdges: NeuralGraphLayout['edges'] = [];
  if (nodes.length === 0 || width <= 0 || height <= 0) {
    return {
      width,
      height,
      positions,
      edges: placedEdges,
      placedNodeCount: 0,
      placedEdgeCount: 0,
    };
  }
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2 - 70;
  // Nhóm node theo loại, mỗi nhóm chiếm một cung trên vòng tròn.
  const groups = new Map<string, NeuralDeviceNode[]>();
  for (const n of nodes) {
    const list = groups.get(n.category) ?? [];
    list.push(n);
    groups.set(n.category, list);
  }
  const groupKeys = [...groups.keys()];
  const total = nodes.length;
  let placed = 0;
  groupKeys.forEach((key, gi) => {
    const list = groups.get(key) ?? [];
    const groupStart = (gi / groupKeys.length) * Math.PI * 2;
    const groupSpan =
      (list.length / Math.max(1, total)) * Math.PI * 2;
    list.forEach((n, li) => {
      const angle =
        groupStart +
        (list.length <= 1 ? groupSpan / 2 : (li / (list.length - 1)) * groupSpan);
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius * 0.85;
      positions.set(n.id, { x, y });
      placed += 1;
    });
  });
  for (const e of edges) {
    const a = positions.get(e.source);
    const b = positions.get(e.target);
    if (a && b) {
      placedEdges.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
  }
  return {
    width,
    height,
    positions,
    edges: placedEdges,
    placedNodeCount: placed,
    placedEdgeCount: placedEdges.length,
  };
}

/* ------------------------------------------------------------------ */
/* Viết lại import trong mã nguồn trình xem (thuần — test được).      */
/* Các file ví dụ của Three.js dùng `from 'three'` và đường dẫn       */
/* tương đối tới utils; khi nhúng vào file HTML độc lập, các import    */
/* này phải trỏ tới blob URL tạo lúc chạy trong trình duyệt.            */
/* ------------------------------------------------------------------ */

export function rewriteViewerModuleSource(
  src: string,
  threeUrl: string,
  bufferGeometryUtilsUrl: string,
  skeletonUtilsUrl: string,
): string {
  return src
    .replace(/from\s+['"]three['"]/g, `from '${threeUrl}'`)
    .replace(
      /from\s+['"][^'"]*BufferGeometryUtils\.js['"]/g,
      `from '${bufferGeometryUtilsUrl}'`,
    )
    .replace(
      /from\s+['"][^'"]*SkeletonUtils\.js['"]/g,
      `from '${skeletonUtilsUrl}'`,
    );
}

/* ------------------------------------------------------------------ */
/* Vẽ sơ đồ 2D + sơ đồ mạng nơ-ron ra PNG base64 (chỉ chạy trong      */
/* trình duyệt — cần document/canvas; trong Node trả về null).        */
/* ------------------------------------------------------------------ */

export function renderWorkbenchDiagramPngBase64(
  devices: EnrichedDeviceItem[],
): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#071120';
    ctx.fillRect(0, 0, 1280, 720);
    render2DWorkbenchSchematicOnCanvas(ctx, 16, 16, 1248, 688, devices);
    const dataUrl = canvas.toDataURL('image/png');
    return dataUrl.split(',')[1] ?? null;
  } catch {
    return null;
  }
}

export function renderNeuralNetworkPngBase64(
  nodes: NeuralDeviceNode[] = NEURAL_DEVICE_NODES,
  edges: NeuralSynapseEdge[] = NEURAL_SYNAPSE_EDGES,
  width = 1200,
  height = 800,
): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const layout = layoutNeuralGraph(nodes, edges, width, height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#0B182E';
    ctx.fillRect(0, 0, width, height);
    // Cạnh nối
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 1;
    for (const e of layout.edges) {
      ctx.beginPath();
      ctx.moveTo(e.x1, e.y1);
      ctx.lineTo(e.x2, e.y2);
      ctx.stroke();
    }
    // Node: vòng tròn màu theo loại + từ khóa ngắn
    for (const n of nodes) {
      const p = layout.positions.get(n.id);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
      ctx.fillStyle = neuralCategoryColor(n.category);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#E0F2FE';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = n.shortKeyword || n.nameVi;
      ctx.fillText(
        label.length > 12 ? `${label.slice(0, 12)}…` : label,
        p.x,
        p.y,
      );
    }
    // Chú thích
    ctx.fillStyle = '#7DD3FC';
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      `Sơ đồ mạng nơ-ron — ${layout.placedNodeCount} thiết bị, ${layout.placedEdgeCount} mối nối`,
      16,
      28,
    );
    const dataUrl = canvas.toDataURL('image/png');
    return dataUrl.split(',')[1] ?? null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Cảnh 3D ngoại tuyến: dựng lại bàn thí nghiệm từ các instance đã    */
/* lưu (không cần khung 3D đang mở), chụp ảnh PNG + xuất .glb.        */
/* Chỉ chạy trong trình duyệt (cần WebGL + document); trong Node      */
/* trả về null một cách an toàn.                                      */
/* ------------------------------------------------------------------ */

export interface OffscreenSceneMedia {
  screenshotPngB64: string;
  glbB64: string;
  /** Số thiết bị dựng được / tổng số (để ghi chú khi có món lỗi). */
  builtCount: number;
  totalCount: number;
}

function buildOffscreenScene(
  instances: SceneInstance[],
  assetsMap: Map<string, AssetDefinition>,
): { scene: THREE.Scene; builtCount: number; totalCount: number } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef4fb);

  // Ánh sáng cho cả ảnh chụp lẫn trình xem (trình xem tự thêm đèn riêng,
  // nhưng ảnh chụp cần đèn ngay trong cảnh này).
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a97a8, 1.1);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.6);
  dir.position.set(1.5, 2.5, 1.2);
  scene.add(dir);

  // Mặt bàn gạch men + sàn tối màu để thiết bị không lơ lửng trong ảnh/mô hình.
  const benchTop = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.048, 2.52),
    new THREE.MeshStandardMaterial({ color: 0xd5dce4, roughness: 0.35 }),
  );
  benchTop.position.set(0, BENCH_SURFACE_Y - 0.024, 0);
  benchTop.name = 'ban-thi-nghiem';
  scene.add(benchTop);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 12),
    new THREE.MeshStandardMaterial({ color: 0x282d36, roughness: 0.42 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0);
  floor.name = 'san-phong';
  scene.add(floor);

  let builtCount = 0;
  const visible = instances.filter((i) => i.visible !== false);
  for (const inst of visible) {
    const asset = assetsMap.get(inst.assetId);
    if (!asset) continue;
    try {
      const group = buildProceduralEquipmentGroup(asset, true);
      const [px, py, pz] = inst.transform?.positionM ?? [0, 0, 0];
      const isFloor = inst.parentZone === 'room-floor';
      group.position.set(px, isFloor ? py : BENCH_SURFACE_Y + py, pz);
      const rot = inst.transform?.rotationRad ?? [0, 0, 0];
      group.rotation.set(rot[0] ?? 0, rot[1] ?? 0, rot[2] ?? 0);
      const scale = inst.transform?.displayScale ?? [1, 1, 1];
      group.scale.set(scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1);
      group.name = inst.customLabel || asset.name.vi || inst.assetId;
      scene.add(group);
      builtCount += 1;
    } catch {
      // Một món lỗi không làm hỏng cả bản xuất — bỏ qua món đó.
      continue;
    }
  }
  return { scene, builtCount, totalCount: visible.length };
}

/** Xuất một THREE.Scene ra .glb (base64). Dùng được cả trong Node khi
 *  scene không chứa texture (test dùng FileReader polyfill). */
export async function exportSceneToGlbBase64(
  scene: THREE.Scene,
): Promise<string> {
  const exporter = new GLTFExporter();
  const out = await exporter.parseAsync(scene, { binary: true });
  const buf =
    out instanceof ArrayBuffer
      ? out
      : (out as unknown as { buffer: ArrayBuffer }).buffer ?? out;
  return arrayBufferToBase64(buf as ArrayBuffer);
}

export async function buildOffscreenSceneMedia(
  instances: SceneInstance[],
  assetsMap: Map<string, AssetDefinition>,
): Promise<OffscreenSceneMedia | null> {
  if (typeof document === 'undefined') return null;
  let renderer: THREE.WebGLRenderer | null = null;
  // Cảnh offscreen dựng mới toàn bộ nhóm dụng cụ (geometry/material/texture
  // mới) cho mỗi lần xuất — phải dọn ở finally, nếu không mỗi lần bấm
  // "Xuất bản file HTML" là rò nguyên một cảnh GPU (app càng xuất càng chậm).
  let scene: THREE.Scene | null = null;
  try {
    const built = buildOffscreenScene(instances, assetsMap);
    scene = built.scene;
    const { builtCount, totalCount } = built;
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(1280, 720, false);

    // Đặt camera ôm trọn cảnh (tính từ hộp bao của toàn cảnh).
    const box = new THREE.Box3().setFromObject(scene);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z, 0.5);
    const camera = new THREE.PerspectiveCamera(50, 1280 / 720, 0.01, 100);
    camera.position.set(
      center.x + radius * 0.9,
      center.y + radius * 0.7,
      center.z + radius * 1.15,
    );
    camera.lookAt(center.x, Math.max(0.6, center.y), center.z);
    renderer.render(scene, camera);
    const shotUrl = canvas.toDataURL('image/png');
    const screenshotPngB64 = shotUrl.split(',')[1] ?? '';
    if (!screenshotPngB64) return null;
    const glbB64 = await exportSceneToGlbBase64(scene);
    return { screenshotPngB64, glbB64, builtCount, totalCount };
  } catch {
    return null;
  } finally {
    // Dọn cảnh offscreen SAU khi đã chụp ảnh + xuất GLB xong (cả hai đều
    // chỉ đọc dữ liệu CPU của cảnh, không cần GPU nữa).
    if (scene) {
      try {
        OpenLabAssetLoader.disposeObject3D(scene);
      } catch {
        /* bỏ qua */
      }
    }
    try {
      renderer?.dispose();
    } catch {
      /* bỏ qua */
    }
  }
}

/* ------------------------------------------------------------------ */
/* Tải mã nguồn trình xem 3D (chỉ chạy trong trình duyệt).            */
/* Dùng dynamic import ?raw để mã nguồn Three.js KHÔNG nằm trong      */
/* gói chính của app — chỉ tải khi người dùng bấm xuất HTML.           */
/* ------------------------------------------------------------------ */

export async function loadViewerSources(): Promise<HtmlViewerSources> {
  const [threeMod, orbitMod, gltfMod, bguMod, skelMod] = await Promise.all([
    // 'three?raw' = đúng file build/three.module.js (mục "." trong exports
    // của gói three) — KHÔNG dùng 'three/build/...' vì exports không mở
    // đường dẫn đó nên build sẽ lỗi.
    import('three?raw'),
    import('three/examples/jsm/controls/OrbitControls.js?raw'),
    import('three/examples/jsm/loaders/GLTFLoader.js?raw'),
    import('three/examples/jsm/utils/BufferGeometryUtils.js?raw'),
    import('three/examples/jsm/utils/SkeletonUtils.js?raw'),
  ]);
  return {
    threeB64: utf8ToBase64(threeMod.default),
    orbitB64: utf8ToBase64(orbitMod.default),
    gltfB64: utf8ToBase64(gltfMod.default),
    bufferGeometryUtilsB64: utf8ToBase64(bguMod.default),
    skeletonUtilsB64: utf8ToBase64(skelMod.default),
  };
}

/* ------------------------------------------------------------------ */
/* Lắp ráp dữ liệu báo cáo (thuần — test được trong Node).            */
/* ------------------------------------------------------------------ */

export function buildHtmlReportData(
  input: ProjectHtmlExportInput,
  media?: {
    diagramPngB64?: string | null;
    sceneScreenshotPngB64?: string | null;
    neuralNetworkPngB64?: string | null;
    glbB64?: string | null;
    viewerSources?: HtmlViewerSources | null;
    sceneNote?: string | null;
  },
): HtmlReportData {
  const devices = buildEnrichedDevices(input.instances, input.assetsMap);
  const formulas = buildProjectScientificFormulas(input, devices);
  const reactions = buildReactionResults(input.instances, input.assetsMap);
  return {
    projectTitle: input.project.title || 'Dự án Thí nghiệm Khoa học OpenLab 3D',
    experimentTitle:
      input.experiment?.title ?? 'Phòng thí nghiệm tự do',
    createdAt: input.project.createdAt || '',
    exportedAt: new Date().toLocaleString('vi-VN'),
    devices,
    formulas,
    reactions,
    measurements: {
      measuredMassG: input.measuredMassG ?? null,
      initialVolumeCm3: input.initialVolumeCm3 ?? null,
      finalVolumeCm3: input.finalVolumeCm3 ?? null,
      objectVolumeCm3: input.objectVolumeCm3 ?? null,
      densityGCm3: input.densityGCm3 ?? null,
    },
    diagramPngB64: media?.diagramPngB64 ?? null,
    sceneScreenshotPngB64:
      media?.sceneScreenshotPngB64 ?? input.sceneScreenshotPngB64 ?? null,
    neuralNetworkPngB64:
      media?.neuralNetworkPngB64 ?? input.neuralNetworkPngB64 ?? null,
    glbB64: media?.glbB64 ?? input.glbB64 ?? null,
    viewerSources: media?.viewerSources ?? null,
    sceneNote: media?.sceneNote ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Dựng file HTML (thuần — test được trong Node).                     */
/* ------------------------------------------------------------------ */

function viewerBootstrapScript(data: HtmlReportData): string {
  const v = data.viewerSources;
  if (!v || !data.glbB64) return '';
  return `<script>
(function () {
  var THREE_B64 = "${v.threeB64}";
  var ORBIT_B64 = "${v.orbitB64}";
  var GLTF_B64 = "${v.gltfB64}";
  var BGU_B64 = "${v.bufferGeometryUtilsB64}";
  var SKEL_B64 = "${v.skeletonUtilsB64}";
  var GLB_B64 = "${data.glbB64}";
  function b64ToBytes(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function b64ToText(b64) {
    return new TextDecoder().decode(b64ToBytes(b64));
  }
  function b64ToBlob(b64, type) {
    return new Blob([b64ToBytes(b64)], { type: type });
  }
  function rewrite(src, threeUrl, bguUrl, skelUrl) {
    return src
      .replace(/from\\s+['"]three['"]/g, "from '" + threeUrl + "'")
      .replace(/from\\s+['"][^'"]*BufferGeometryUtils\\.js['"]/g, "from '" + bguUrl + "'")
      .replace(/from\\s+['"][^'"]*SkeletonUtils\\.js['"]/g, "from '" + skelUrl + "'");
  }
  function showFallback(msg) {
    var fb = document.getElementById('viewer-3d-fallback');
    var wrap = document.getElementById('viewer-3d-wrap');
    var status = document.getElementById('viewer-3d-status');
    if (status) status.textContent = msg;
    if (fb) fb.style.display = 'block';
    if (wrap) wrap.style.display = 'none';
  }
  async function initViewer() {
    var status = document.getElementById('viewer-3d-status');
    try {
      var threeUrl = URL.createObjectURL(b64ToBlob(THREE_B64, 'text/javascript'));
      var bguUrl = URL.createObjectURL(new Blob([rewrite(b64ToText(BGU_B64), threeUrl, '', '')], { type: 'text/javascript' }));
      var skelUrl = URL.createObjectURL(new Blob([rewrite(b64ToText(SKEL_B64), threeUrl, '', '')], { type: 'text/javascript' }));
      var gltfUrl = URL.createObjectURL(new Blob([rewrite(b64ToText(GLTF_B64), threeUrl, bguUrl, skelUrl)], { type: 'text/javascript' }));
      var orbitUrl = URL.createObjectURL(new Blob([rewrite(b64ToText(ORBIT_B64), threeUrl, '', '')], { type: 'text/javascript' }));
      var THREE = await import(threeUrl);
      var OrbitControls = (await import(orbitUrl)).OrbitControls;
      var GLTFLoader = (await import(gltfUrl)).GLTFLoader;
      var container = document.getElementById('viewer-3d-wrap');
      if (!container) return;
      var renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(container.clientWidth, 420, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '420px';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0xeef4fb);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8a97a8, 1.2));
      var dir = new THREE.DirectionalLight(0xffffff, 1.8);
      dir.position.set(1.5, 2.5, 1.2);
      scene.add(dir);
      var camera = new THREE.PerspectiveCamera(50, container.clientWidth / 420, 0.01, 100);
      camera.position.set(1.2, 1.4, 1.8);
      var controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.target.set(0, 0.85, 0);
      var glbBytes = b64ToBytes(GLB_B64);
      var glbBuf = glbBytes.buffer.slice(glbBytes.byteOffset, glbBytes.byteOffset + glbBytes.byteLength);
      new GLTFLoader().parse(glbBuf, '', function (gltf) {
        scene.add(gltf.scene);
        var box = new THREE.Box3().setFromObject(gltf.scene);
        var center = box.getCenter(new THREE.Vector3());
        var size = box.getSize(new THREE.Vector3());
        var radius = Math.max(size.x, size.y, size.z, 0.5);
        controls.target.set(center.x, Math.max(0.6, center.y), center.z);
        camera.position.set(center.x + radius * 0.9, center.y + radius * 0.7, center.z + radius * 1.15);
        camera.lookAt(controls.target);
        if (status) status.style.display = 'none';
        var shot = document.getElementById('viewer-3d-shot');
        if (shot) shot.style.display = 'none';
        var clock = new THREE.Clock();
        (function animate() {
          requestAnimationFrame(animate);
          controls.update(clock.getDelta());
          renderer.render(scene, camera);
        })();
      }, function (err) {
        showFallback('Không mở được mô hình 3D — ảnh chụp 3D ở dưới vẫn xem được.');
      });
      window.addEventListener('resize', function () {
        camera.aspect = container.clientWidth / 420;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, 420, false);
      });
    } catch (err) {
      showFallback('Không tải được trình xem 3D (trình duyệt quá cũ hoặc đã tắt JavaScript) — ảnh chụp 3D ở dưới vẫn xem được.');
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initViewer);
  } else {
    initViewer();
  }
})();
</script>`;
}

export function buildProjectHtml(data: HtmlReportData): string {
  const esc = escapeHtml;
  const hasMeasurements =
    data.measurements.measuredMassG !== null ||
    data.measurements.initialVolumeCm3 !== null ||
    data.measurements.finalVolumeCm3 !== null ||
    data.measurements.objectVolumeCm3 !== null ||
    data.measurements.densityGCm3 !== null;
  const hasViewer = Boolean(data.viewerSources && data.glbB64);

  const deviceRows = data.devices
    .map(
      (d) => `<tr>
        <td>${d.index}</td>
        <td><strong>${esc(d.nameVi)}</strong><br><span class="muted">${esc(d.code)}</span></td>
        <td>${esc(d.categoryVi)}</td>
        <td>${esc(d.materialVi)}</td>
        <td>${esc(d.dimensionsText)}</td>
        <td>${esc(d.positionText)}</td>
      </tr>`,
    )
    .join('\n');

  const reactionCards = data.reactions
    .map((r) => {
      const stoichBlock = r.stoich
        ? `<div class="stoich">
          <div class="stoich-title">📐 Định lượng — 4 bước tính</div>
          <div>${esc(r.stoich.inputLine)}</div>
          ${r.stoich.insufficientNote ? `<div class="warn">${esc(r.stoich.insufficientNote)}</div>` : `
          <ol>
            <li><strong>Đổi ra mol:</strong> ${esc(r.stoich.step1Lines.join('; '))}</li>
            <li><strong>Chất hết / chất dư:</strong> ${esc(r.stoich.step2Line)}</li>
            <li><strong>Sản phẩm (theo chất hết):</strong> ${esc(r.stoich.step3Lines.join('; '))}</li>
            <li><strong>Chất dư:</strong> ${esc(r.stoich.step4Lines.join('; '))}</li>
          </ol>
          <div>${esc(r.stoich.phLine)}</div>
          <div>${esc(r.stoich.litmusLine)}</div>
          ${r.stoich.hints.map((h) => `<div class="hint">💡 ${esc(h)}</div>`).join('')}`}
        </div>`
        : '';
      return `<div class="rx-card">
        <div class="rx-head">🧪 ${esc(r.vesselName)} — ${r.done ? 'Đã hoàn tất' : `Đang diễn ra — ${r.progressPct}%`}</div>
        <div class="rx-eq">${esc(r.equation)}</div>
        <div class="muted">${esc(r.nameVi)}</div>
        <ul>${r.observations.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
        <div class="rx-temp">${r.thermal === 'tỏa nhiệt' ? '🔥 Tỏa nhiệt' : '🌡️ Nhiệt độ gần như không đổi'} — ${r.tempC.toFixed(0)} °C <span class="muted">(${r.tempStartC} → ${r.tempEndC} °C)</span></div>
        ${stoichBlock}
      </div>`;
    })
    .join('\n');

  const formulaItems = data.formulas
    .map(
      (f) => `<div class="formula">
        <div class="formula-title">${esc(f.title)}</div>
        <div class="formula-eq">${esc(f.formulaUnicode)}</div>
        <div class="muted">${esc(f.explanationUnicode)}</div>
      </div>`,
    )
    .join('\n');

  const measurementRows = [
    data.measurements.measuredMassG !== null
      ? `<tr><td>Khối lượng đã cân</td><td><strong>${data.measurements.measuredMassG} g</strong></td></tr>`
      : '',
    data.measurements.initialVolumeCm3 !== null
      ? `<tr><td>Thể tích ban đầu</td><td><strong>${data.measurements.initialVolumeCm3} cm³</strong></td></tr>`
      : '',
    data.measurements.finalVolumeCm3 !== null
      ? `<tr><td>Thể tích sau khi thả vật</td><td><strong>${data.measurements.finalVolumeCm3} cm³</strong></td></tr>`
      : '',
    data.measurements.objectVolumeCm3 !== null
      ? `<tr><td>Thể tích vật</td><td><strong>${data.measurements.objectVolumeCm3} cm³</strong></td></tr>`
      : '',
    data.measurements.densityGCm3 !== null
      ? `<tr><td>Mật độ (khối lượng riêng)</td><td><strong>${data.measurements.densityGCm3} g/cm³</strong></td></tr>`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const viewerSection = hasViewer
    ? `<div id="viewer-3d-status" class="viewer-status">Đang tải trình xem 3D… (xoay được sau khi tải xong)</div>
      <div id="viewer-3d-wrap" class="viewer-wrap"></div>
      <div id="viewer-3d-fallback" style="display:none">
        ${data.sceneScreenshotPngB64 ? `<img id="viewer-3d-shot" src="data:image/png;base64,${data.sceneScreenshotPngB64}" alt="Ảnh chụp khung 3D">` : '<p class="muted">Không tải được trình xem 3D — vui lòng mở lại file bằng trình duyệt mới hơn và bật JavaScript.</p>'}
      </div>
      <p class="muted">Kéo để xoay, lăn chuột để phóng to / thu nhỏ. Trên điện thoại: kéo 1 ngón để xoay, chụm 2 ngón để phóng to.</p>`
    : data.sceneScreenshotPngB64
      ? `<img src="data:image/png;base64,${data.sceneScreenshotPngB64}" alt="Ảnh chụp khung 3D">
      <p class="muted">Ảnh chụp khung 3D lúc xuất báo cáo.${data.sceneNote ? ` ${esc(data.sceneNote)}` : ''}</p>`
      : `<p class="muted">Chưa có ảnh 3D cho dự án này.${data.sceneNote ? ` ${esc(data.sceneNote)}` : ''}</p>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(data.projectTitle)} — Báo cáo OpenLab 3D</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; margin: 0; background: #eef4fb; color: #102341; line-height: 1.55; }
  .page { max-width: 960px; margin: 0 auto; padding: 20px 16px 48px; }
  header { background: linear-gradient(135deg, #1E6BFF, #0EA5E9); color: #fff; border-radius: 14px; padding: 22px 24px; }
  header h1 { margin: 0 0 6px; font-size: 26px; line-height: 1.3; }
  header p { margin: 2px 0; opacity: 0.95; }
  .toolbar { margin: 14px 0 0; display: flex; gap: 10px; flex-wrap: wrap; }
  .toolbar button { font: inherit; font-weight: 700; padding: 9px 16px; border-radius: 9px; border: 1px solid #9EC5F8; background: #fff; color: #09234C; cursor: pointer; }
  section { background: #fff; border: 1px solid #D4E6FF; border-radius: 14px; padding: 18px 20px; margin-top: 16px; }
  section h2 { margin: 0 0 12px; font-size: 19px; color: #09234C; border-bottom: 2px solid #1E6BFF; padding-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { border: 1px solid #D4E6FF; padding: 7px 9px; text-align: left; vertical-align: top; }
  th { background: #F0F7FF; }
  img { max-width: 100%; height: auto; border-radius: 10px; display: block; }
  .muted { color: #425B80; font-size: 13.5px; }
  .viewer-wrap { width: 100%; height: 420px; border-radius: 10px; overflow: hidden; background: #eef4fb; border: 1px solid #D4E6FF; }
  .viewer-status { background: #F0F7FF; border: 1px solid #9EC5F8; border-radius: 9px; padding: 9px 12px; margin-bottom: 10px; font-weight: 700; }
  .rx-card { border: 1px solid #FDE68A; background: #FFFBEB; border-radius: 12px; padding: 14px 16px; margin-bottom: 12px; }
  .rx-head { font-weight: 800; margin-bottom: 6px; }
  .rx-eq { font-family: "Consolas", monospace; font-weight: 700; font-size: 16px; color: #065F46; }
  .rx-temp { margin-top: 6px; font-weight: 700; }
  .stoich { background: #fff; border: 1px solid #FCD34D; border-radius: 10px; padding: 10px 12px; margin-top: 10px; font-size: 14px; }
  .stoich-title { font-weight: 800; color: #92400E; margin-bottom: 4px; }
  .hint { background: #FEF3C7; border-radius: 8px; padding: 6px 9px; margin-top: 6px; }
  .warn { color: #92400E; font-weight: 700; }
  .formula { border-left: 4px solid #1E6BFF; padding: 4px 0 4px 12px; margin-bottom: 14px; }
  .formula-title { font-weight: 800; }
  .formula-eq { font-family: "Consolas", monospace; font-size: 16px; color: #0B3D91; margin: 2px 0; }
  footer { text-align: center; color: #425B80; font-size: 13px; margin-top: 20px; }
  @media print {
    body { background: #fff; }
    .toolbar { display: none; }
    #viewer-3d-wrap, #viewer-3d-status { display: none !important; }
    #viewer-3d-fallback { display: block !important; }
    section { break-inside: avoid; border-color: #999; }
    header { background: #1E6BFF !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
<div class="page">
  <header>
    <h1>🧪 ${esc(data.projectTitle)}</h1>
    <p><strong>Bài thực hành:</strong> ${esc(data.experimentTitle)}</p>
    <p><strong>Ngày lưu dự án:</strong> ${esc(data.createdAt || '—')} &nbsp;·&nbsp; <strong>Ngày xuất báo cáo:</strong> ${esc(data.exportedAt)}</p>
    <p>${data.devices.length} thiết bị trên bàn · ${data.reactions.length} phản ứng đã ghi lại</p>
    <div class="toolbar">
      <button type="button" onclick="window.print()">🖨️ In trang / Lưu thành PDF</button>
    </div>
  </header>

  <section>
    <h2>1 · Danh sách thiết bị</h2>
    ${
      data.devices.length === 0
        ? '<p class="muted">Dự án hiện đang ở trạng thái bàn thí nghiệm trống.</p>'
        : `<table>
      <thead><tr><th>#</th><th>Tên thiết bị</th><th>Loại</th><th>Vật liệu</th><th>Kích thước</th><th>Vị trí trên bàn</th></tr></thead>
      <tbody>${deviceRows}</tbody>
    </table>`
    }
  </section>

  <section>
    <h2>2 · Sơ đồ bàn thí nghiệm 2D</h2>
    ${
      data.diagramPngB64
        ? `<img src="data:image/png;base64,${data.diagramPngB64}" alt="Sơ đồ bàn thí nghiệm 2D">`
        : '<p class="muted">Chưa vẽ được sơ đồ 2D cho dự án này.</p>'
    }
  </section>

  <section>
    <h2>3 · Phòng thí nghiệm 3D (xoay được)</h2>
    ${viewerSection}
  </section>

  <section>
    <h2>4 · Kết quả phản ứng</h2>
    ${
      data.reactions.length === 0
        ? '<p class="muted">Chưa có phản ứng nào được ghi lại trong dự án này.</p>'
        : reactionCards
    }
  </section>

  ${
    hasMeasurements
      ? `<section>
    <h2>5 · Số đo</h2>
    <table><tbody>${measurementRows}</tbody></table>
  </section>`
      : ''
  }

  <section>
    <h2>${hasMeasurements ? '6' : '5'} · Công thức SGK</h2>
    ${
      data.formulas.length === 0
        ? '<p class="muted">Chưa có công thức SGK cho các thiết bị trong dự án này.</p>'
        : formulaItems
    }
  </section>

  <section>
    <h2>${hasMeasurements ? '7' : '6'} · Sơ đồ mạng nơ-ron (thiết bị – bài học)</h2>
    ${
      data.neuralNetworkPngB64
        ? `<img src="data:image/png;base64,${data.neuralNetworkPngB64}" alt="Sơ đồ mạng nơ-ron">`
        : '<p class="muted">Chưa vẽ được sơ đồ mạng nơ-ron cho dự án này.</p>'
    }
  </section>

  <footer>
    Báo cáo được xuất từ OpenLab 3D — Phòng thí nghiệm ảo. Mở file này bằng trình duyệt bất kỳ, bấm “In trang / Lưu thành PDF” để nộp bài.
  </footer>
</div>
${viewerBootstrapScript(data)}
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/* Xuất file HTML (chạy trong trình duyệt).                           */
/* ------------------------------------------------------------------ */

export async function exportProjectToHtml(
  input: ProjectHtmlExportInput,
): Promise<string> {
  const devices = buildEnrichedDevices(input.instances, input.assetsMap);
  const diagramPngB64 = renderWorkbenchDiagramPngBase64(devices);
  const neuralNetworkPngB64 =
    input.neuralNetworkPngB64 ?? renderNeuralNetworkPngBase64();

  // Ảnh chụp + mô hình 3D: ưu tiên dữ liệu đã có sẵn (khi xuất từ trong
  // phòng lab), nếu không thì dựng lại cảnh từ các instance đã lưu.
  let sceneScreenshotPngB64 = input.sceneScreenshotPngB64 ?? null;
  let glbB64 = input.glbB64 ?? null;
  let sceneNote: string | null = null;
  if (!sceneScreenshotPngB64 || !glbB64) {
    const media = await buildOffscreenSceneMedia(
      input.instances,
      input.assetsMap,
    );
    if (media) {
      sceneScreenshotPngB64 = media.screenshotPngB64;
      glbB64 = media.glbB64;
      if (media.builtCount < media.totalCount) {
        sceneNote = `Đã dựng được ${media.builtCount}/${media.totalCount} thiết bị vào mô hình 3D (một số món không dựng được nên không hiện trong khung 3D).`;
      }
    } else if (!sceneScreenshotPngB64) {
      sceneNote =
        'Không tạo được ảnh/mô hình 3D trên máy này (trình duyệt không hỗ trợ WebGL hoặc đang mở file trong môi trường lạ) — các phần chữ, bảng và sơ đồ 2D vẫn đầy đủ.';
    }
  }

  // Trình xem 3D nhúng sẵn: chỉ cần khi có mô hình .glb.
  let viewerSources: HtmlViewerSources | null = null;
  if (glbB64) {
    try {
      viewerSources = await loadViewerSources();
    } catch {
      viewerSources = null;
      sceneNote =
        'Không nhúng được trình xem 3D vào file (thư viện Three.js chưa tải được) — ảnh chụp 3D tĩnh vẫn xem được trong báo cáo.';
    }
  }

  const data = buildHtmlReportData(input, {
    diagramPngB64,
    sceneScreenshotPngB64,
    neuralNetworkPngB64,
    glbB64,
    viewerSources,
    sceneNote,
  });
  const html = buildProjectHtml(data);

  const fileName = `${slugifyProjectTitle(input.project.title)}_BaoCao.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);
  return fileName;
}
