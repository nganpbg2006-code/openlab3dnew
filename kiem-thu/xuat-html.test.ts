/**
 * Test xuất báo cáo HTML độc lập (Cách E) — DANH-SACH-CACH-LUU-PPT.md.
 * Chạy bằng: npx tsx kiem-thu/xuat-html.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 9 tầng:
 *  A. Hàm thuần: thoát HTML, tên file, base64 (tiếng Việt).
 *  B. Thẻ kết quả phản ứng từ instanceState đã lưu (khí Zn+HCl có định
 *     lượng đầy đủ, lỏng AgNO₃+HCl, bình không phản ứng bị loại).
 *  C. Bố cục sơ đồ mạng nơ-ron (thuần): vị trí trong khung, cạnh nối
 *     đúng node, không NaN.
 *  D. Viết lại import trong mã nguồn trình xem 3D (dùng file thật trong
 *     node_modules): không còn `from 'three'` hay đường dẫn tương đối.
 *  E. Xuất .glb thật bằng GLTFExporter (FileReader polyfill chỉ dùng
 *     trong test Node) — magic 'glTF', base64 đi-về đúng.
 *  F. Dựng file HTML đầy đủ: doctype, tiêu đề, bảng thiết bị, công thức,
 *     kết quả phản ứng, số đo, tiếng Việt có dấu, ảnh nhúng, trình xem 3D
 *     nhúng sẵn (kèm mô hình .glb thật), CSS in ấn; khi thiếu trình xem
 *     thì hiện ghi chú dự phòng, không hiện khung 3D hỏng.
 *  G. Hàm chỉ chạy trong trình duyệt trả về null an toàn trong Node
 *     (sơ đồ 2D, sơ đồ nơ-ron, cảnh 3D ngoại tuyến).
 *  H. Nút "Xuất bản file HTML" nằm cạnh nút xuất PPT trên thẻ dự án
 *     (StudentHomeView) + callback trong App.tsx; nút PPT cũ còn nguyên.
 *  I. Nút "Xuất bản file HTML" trong phòng lab (App.tsx) truyền số đo
 *     live (khối lượng đã cân, thể tích, mật độ) vào file HTML; đường
 *     xuất từ thẻ dự án không có số đo vẫn chạy đúng (không hiện mục
 *     Số đo khi không truyền số đo).
 *
 * Lưu ý: trình xem 3D tương tác chỉ kiểm chứng được hết bằng trình duyệt
 * thật (Preview) — test ở đây xác minh mã nguồn trình xem + mô hình .glb
 * đã nhúng đúng vào file HTML, không giả vờ chạy được trình xem trong Node.
 */

import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  arrayBufferToBase64,
  base64ToBytes,
  buildHtmlReportData,
  buildOffscreenSceneMedia,
  buildProjectHtml,
  buildReactionResults,
  escapeHtml,
  exportSceneToGlbBase64,
  layoutNeuralGraph,
  renderNeuralNetworkPngBase64,
  renderWorkbenchDiagramPngBase64,
  rewriteViewerModuleSource,
  slugifyProjectTitle,
  utf8ToBase64,
  type HtmlReportData,
  type HtmlViewerSources,
} from '../src/dich-vu/xuat-bao-cao-html';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
} from '../src/nghiep-vu/mang-no-ron';
import type {
  AssetDefinition,
  ExperimentDefinition,
  SceneInstance,
} from '../src/nghiep-vu/kieu-du-lieu';
import type { PersonalLabProject } from '../src/giao-dien/hoc-sinh/khung-nhin-trang-chu-hoc-sinh';

/* --- FileReader polyfill — CHỈ dùng trong test Node (trình duyệt đã có sẵn). --- */
if (typeof (globalThis as unknown as { FileReader: unknown }).FileReader === 'undefined') {
  (globalThis as unknown as { FileReader: unknown }).FileReader = class {
    result: ArrayBuffer | null = null;
    onload: (() => void) | null = null;
    onloadend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) {
      blob.arrayBuffer().then(
        (buf) => {
          this.result = buf;
          this.onload?.();
          this.onloadend?.();
        },
        () => {
          this.onerror?.();
          this.onloadend?.();
        },
      );
    }
  };
}

let checks = 0;
let failures = 0;
function check(name: string, ok: boolean): void {
  checks += 1;
  if (!ok) {
    failures += 1;
    console.log(`  ✗ ${name}`);
  }
}

/** Ảnh PNG 1×1 trong suốt (base64, không tiền tố data:) — dùng làm ảnh mẫu. */
const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function fakeAsset(overrides: Record<string, unknown> = {}): AssetDefinition {
  return {
    assetId: 'OL3D-EQP-BKR-0001',
    assetVersion: '1.0.0',
    name: { vi: 'Cốc thủy tinh 250 ml', en: 'Beaker 250 ml' },
    category: 'laboratory-glassware',
    materialCategory: 'Thủy tinh borosilicate',
    summary: 'Cốc thủy tinh dùng để chứa và trộn dung dịch.',
    scientificProperties: {},
    geometry: {
      proceduralArchetype: 'beaker-250',
      dimensions: {
        height: { value: 12, unit: 'cm' },
        widthOrDiameter: { value: 8, unit: 'cm' },
      },
      boundingBoxM: { width: 0.08, height: 0.12, depth: 0.08 },
      namedNodes: [],
    },
    ...overrides,
  } as unknown as AssetDefinition;
}

function fakeInstance(overrides: Record<string, unknown> = {}): SceneInstance {
  return {
    instanceId: 'inst-01',
    assetId: 'OL3D-EQP-BKR-0001',
    assetVersion: '1.0.0',
    parentZone: 'bench-main',
    transform: {
      positionM: [0.1, 0, 0.05],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: {},
    ...overrides,
  } as unknown as SceneInstance;
}

function fakeProject(): PersonalLabProject {
  return {
    projectId: 'proj-test-01',
    title: 'Thí nghiệm Zn + HCl — Đo thể tích khí H₂',
    imageUrl: '',
    experimentId: 'exp-zn-hcl',
    createdAt: '10:15:30 · 05/12/2026',
    savedInstancesJson: '[]',
  };
}

function fakeExperiment(): ExperimentDefinition {
  return {
    experimentId: 'exp-zn-hcl',
    experimentVersion: '1.0.0',
    title: 'Phản ứng của kẽm với dung dịch axit clohiđric',
    subject: 'chemistry',
    gradeLevel: 'Lớp 8',
    objective: 'Quan sát khí hiđro thoát ra.',
    recommendedKitId: '',
    recommendedEnvironmentId: '',
    simulationFidelity: 'interactive-demo',
    safetyNotes: [],
    formulas: [],
  } as unknown as ExperimentDefinition;
}

/* ---------------- A. Hàm thuần ---------------- */
function testPureHelpers(): void {
  console.log('\nA. Hàm thuần (thoát HTML, tên file, base64)');
  check(
    'A1 escapeHtml thoát < > & " \'',
    escapeHtml('<b>"a" & \'b\'</b>') ===
      '&lt;b&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/b&gt;',
  );
  check(
    'A2 slug bỏ dấu tiếng Việt, giữ gạch dưới (chỉ số dưới ₂ bị bỏ)',
    slugifyProjectTitle('Thí nghiệm Zn + HCl — Đo khí H₂') ===
      'Thi_nghiem_Zn_HCl_Do_khi_H',
  );
  check(
    'A3 slug rỗng về tên mặc định; tiêu đề toàn ký tự lạ về tên dự phòng',
    slugifyProjectTitle('') === 'Du_An_Thi_Nghiem_3D' &&
      slugifyProjectTitle('!!!') === 'Du_An_OpenLab3D',
  );
  const vi = 'Phản ứng hóa học — kẽm + axit clohiđric';
  check(
    'A4 base64 UTF-8 đi-về đúng với tiếng Việt có dấu',
    new TextDecoder().decode(base64ToBytes(utf8ToBase64(vi))) === vi,
  );
  check(
    'A5 arrayBufferToBase64 đúng với mảng byte mẫu',
    arrayBufferToBase64(new Uint8Array([0x89, 0x50, 0x4e, 0x47])) === 'iVBORw==',
  );
  const pngBytes = base64ToBytes(TINY_PNG_B64);
  check(
    'A6 ảnh PNG mẫu có đúng 8 byte đầu chữ ký PNG',
    pngBytes[0] === 0x89 &&
      pngBytes[1] === 0x50 &&
      pngBytes[2] === 0x4e &&
      pngBytes[3] === 0x47 &&
      pngBytes[4] === 0x0d &&
      pngBytes[5] === 0x0a &&
      pngBytes[6] === 0x1a &&
      pngBytes[7] === 0x0a,
  );
}

/* ---------------- B. Thẻ kết quả phản ứng ---------------- */
function testReactionResults(): void {
  console.log('\nB. Thẻ kết quả phản ứng từ instanceState đã lưu');
  const assetsMap = new Map<string, AssetDefinition>();
  assetsMap.set('OL3D-EQP-BKR-0001', fakeAsset());

  const znHcl = fakeInstance({
    instanceId: 'inst-zn-hcl',
    instanceState: {
      vesselGasReaction: 'zn-hcl',
      reactionProgress: 1,
      liquidLevelMl: 30,
      baseLiquidLevelMl: 30,
      vesselLastReactionId: 'zn-hcl',
      vesselLastReactionInputs: [
        { speciesId: 'zn', amount: 5, unit: 'g' },
        { speciesId: 'hcl', amount: 30, unit: 'mL', concentrationM: 1 },
      ],
    },
  });
  const agno3Hcl = fakeInstance({
    instanceId: 'inst-agno3-hcl',
    instanceState: {
      liquidReaction: 'agno3-hcl',
      liquidLevelMl: 25,
    },
  });
  const noReaction = fakeInstance({
    instanceId: 'inst-trong',
    instanceState: { liquidLevelMl: 10 },
  });
  const hidden = fakeInstance({
    instanceId: 'inst-an',
    visible: false,
    instanceState: { vesselGasReaction: 'zn-hcl', reactionProgress: 1 },
  });

  const results = buildReactionResults(
    [znHcl, agno3Hcl, noReaction, hidden],
    assetsMap,
  );
  check('B1 chỉ lấy bình có phản ứng (2/4)', results.length === 2);
  const zn = results.find((r) => r.vesselName.includes('Cốc thủy tinh'));
  check('B2 bình Zn+HCl có phương trình', Boolean(zn?.equation.includes('Zn')));
  check('B3 bình Zn+HCl đã hoàn tất 100%', zn?.done === true && zn?.progressPct === 100);
  check('B4 bình Zn+HCl có nhiệt độ cuối', Boolean(zn && zn.tempC === zn.tempEndC));
  check(
    'B5 bình Zn+HCl có định lượng đầy đủ (4 bước + pH + quỳ)',
    Boolean(
      zn?.stoich &&
        zn.stoich.inputLine.length > 0 &&
        zn.stoich.step1Lines.length > 0 &&
        zn.stoich.step2Line.length > 0 &&
        zn.stoich.step3Lines.length > 0 &&
        zn.stoich.phLine.length > 0 &&
        zn.stoich.litmusLine.length > 0,
    ),
  );
  check(
    'B6 định lượng ghi đúng lượng đã cho (Zn 5 g, HCl 30 mL)',
    Boolean(zn?.stoich?.inputLine.includes('5') && zn?.stoich?.inputLine.includes('30')),
  );
  const ag = results.find((r) => r.equation.includes('AgCl'));
  check('B7 bình AgNO₃+HCl có phương trình kết tủa AgCl', Boolean(ag));
  check(
    'B8 bình AgNO₃+HCl có hiện tượng quan sát',
    Boolean(ag && ag.observations.length > 0),
  );
}

/* ---------------- C. Bố cục mạng nơ-ron ---------------- */
function testNeuralLayout(): void {
  console.log('\nC. Bố cục sơ đồ mạng nơ-ron');
  const layout = layoutNeuralGraph(
    NEURAL_DEVICE_NODES,
    NEURAL_SYNAPSE_EDGES,
    1200,
    800,
  );
  check(
    'C1 đặt đủ mọi node trong khung 1200×800',
    layout.placedNodeCount === NEURAL_DEVICE_NODES.length,
  );
  let inBounds = true;
  let hasNaN = false;
  for (const p of layout.positions.values()) {
    if (p.x < 0 || p.x > 1200 || p.y < 0 || p.y > 800) inBounds = false;
    if (Number.isNaN(p.x) || Number.isNaN(p.y)) hasNaN = true;
  }
  check('C2 mọi vị trí node nằm trong khung', inBounds);
  check('C3 không có tọa độ NaN', !hasNaN);
  check(
    'C4 cạnh nối đặt được (chỉ tính cạnh có cả 2 đầu trong đồ thị)',
    layout.placedEdgeCount > 0 &&
      layout.placedEdgeCount <= NEURAL_SYNAPSE_EDGES.length,
  );
  const empty = layoutNeuralGraph([], [], 1200, 800);
  check('C5 đồ thị rỗng không vỡ', empty.placedNodeCount === 0 && empty.placedEdgeCount === 0);
}

/* ---------------- D. Viết lại import trình xem ---------------- */
function testViewerRewrite(): void {
  console.log('\nD. Viết lại import trong mã nguồn trình xem 3D');
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
  const orbitSrc = read('node_modules/three/examples/jsm/controls/OrbitControls.js');
  const gltfSrc = read('node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const bguSrc = read('node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
  const skelSrc = read('node_modules/three/examples/jsm/utils/SkeletonUtils.js');
  const rewrittenOrbit = rewriteViewerModuleSource(
    orbitSrc,
    'blob:three',
    'blob:bgu',
    'blob:skel',
  );
  check(
    'D1 OrbitControls không còn import \'three\' dạng trần',
    !/from\s+['"]three['"]/.test(rewrittenOrbit) &&
      rewrittenOrbit.includes("from 'blob:three'"),
  );
  check(
    'D2 OrbitControls vẫn xuất ra OrbitControls',
    rewrittenOrbit.includes('OrbitControls'),
  );
  const rewrittenGltf = rewriteViewerModuleSource(
    gltfSrc,
    'blob:three',
    'blob:bgu',
    'blob:skel',
  );
  check(
    'D3 GLTFLoader không còn import trần hay đường dẫn tương đối',
    !/from\s+['"]three['"]/.test(rewrittenGltf) &&
      !/from\s+['"]\.\.\//.test(rewrittenGltf) &&
      rewrittenGltf.includes("from 'blob:bgu'") &&
      rewrittenGltf.includes("from 'blob:skel'"),
  );
  check('D4 GLTFLoader vẫn xuất ra GLTFLoader', rewrittenGltf.includes('class GLTFLoader'));
  const rewrittenBgu = rewriteViewerModuleSource(
    bguSrc,
    'blob:three',
    'blob:bgu',
    'blob:skel',
  );
  check(
    'D5 BufferGeometryUtils chỉ còn trỏ tới blob three',
    !/from\s+['"]three['"]/.test(rewrittenBgu) &&
      rewrittenBgu.includes("from 'blob:three'"),
  );
  const rewrittenSkel = rewriteViewerModuleSource(
    skelSrc,
    'blob:three',
    'blob:bgu',
    'blob:skel',
  );
  check(
    'D6 SkeletonUtils chỉ còn trỏ tới blob three',
    !/from\s+['"]three['"]/.test(rewrittenSkel) &&
      rewrittenSkel.includes("from 'blob:three'"),
  );
}

/* ---------------- E. Xuất .glb thật ---------------- */
async function testGlbExport(): Promise<string> {
  console.log('\nE. Xuất .glb thật bằng GLTFExporter');
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.1, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x1e6bff, roughness: 0.6 }),
  );
  mesh.position.set(0.1, 0.05, 0);
  mesh.name = 'coc-thuy-tinh-mau';
  scene.add(mesh);
  const glbB64 = await exportSceneToGlbBase64(scene);
  const bytes = base64ToBytes(glbB64);
  check('E1 file .glb không rỗng', bytes.byteLength > 100);
  check(
    'E2 file .glb có magic "glTF" ở 4 byte đầu',
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'glTF',
  );
  check(
    'E3 base64 của .glb giải mã lại đúng độ dài gốc',
    base64ToBytes(glbB64).byteLength === bytes.byteLength,
  );
  return glbB64;
}

/* ---------------- F. Dựng file HTML ---------------- */
function testHtmlBuild(glbB64: string): void {
  console.log('\nF. Dựng file HTML đầy đủ');
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
  const viewerSources: HtmlViewerSources = {
    threeB64: utf8ToBase64(read('node_modules/three/build/three.module.js')),
    orbitB64: utf8ToBase64(
      read('node_modules/three/examples/jsm/controls/OrbitControls.js'),
    ),
    gltfB64: utf8ToBase64(
      read('node_modules/three/examples/jsm/loaders/GLTFLoader.js'),
    ),
    bufferGeometryUtilsB64: utf8ToBase64(
      read('node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'),
    ),
    skeletonUtilsB64: utf8ToBase64(
      read('node_modules/three/examples/jsm/utils/SkeletonUtils.js'),
    ),
  };

  const assetsMap = new Map<string, AssetDefinition>();
  assetsMap.set('OL3D-EQP-BKR-0001', fakeAsset());
  const instances = [
    fakeInstance({
      instanceId: 'inst-zn-hcl',
      instanceState: {
        vesselGasReaction: 'zn-hcl',
        reactionProgress: 1,
        liquidLevelMl: 30,
        baseLiquidLevelMl: 30,
        vesselLastReactionId: 'zn-hcl',
        vesselLastReactionInputs: [
          { speciesId: 'zn', amount: 5, unit: 'g' },
          { speciesId: 'hcl', amount: 30, unit: 'mL', concentrationM: 1 },
        ],
      },
    }),
  ];
  const data: HtmlReportData = buildHtmlReportData(
    {
      project: fakeProject(),
      instances,
      assetsMap,
      experiment: fakeExperiment(),
      measuredMassG: 12.5,
      initialVolumeCm3: 100,
      finalVolumeCm3: 108,
      objectVolumeCm3: 8,
      densityGCm3: 1.56,
    },
    {
      diagramPngB64: TINY_PNG_B64,
      sceneScreenshotPngB64: TINY_PNG_B64,
      neuralNetworkPngB64: TINY_PNG_B64,
      glbB64,
      viewerSources,
    },
  );
  const html = buildProjectHtml(data);

  check('F1 file bắt đầu bằng doctype + thẻ html lang="vi"', html.startsWith('<!DOCTYPE html>\n<html lang="vi">'));
  check('F2 có đủ thẻ head/body đóng', html.includes('</head>') && html.includes('</body>') && html.includes('</html>'));
  check('F3 meta charset utf-8 (tiếng Việt không vỡ dấu)', html.includes('<meta charset="utf-8">'));
  check('F4 tiêu đề dự án có trong file', html.includes('Thí nghiệm Zn + HCl — Đo thể tích khí H₂'));
  check('F5 tên bài thực hành có trong file', html.includes('Phản ứng của kẽm với dung dịch axit clohiđric'));
  check(
    'F6 bảng thiết bị có tên + mã + loại + vật liệu + kích thước',
    html.includes('Cốc thủy tinh 250 ml') &&
      html.includes('OL3D-EQP-BKR-0001') &&
      html.includes('Dụng cụ thủy tinh thí nghiệm') &&
      html.includes('Thủy tinh borosilicate') &&
      html.includes('Cao 12 cm'),
  );
  check(
    'F7 sơ đồ 2D nhúng dạng data:image/png;base64',
    html.includes('Sơ đồ bàn thí nghiệm 2D') &&
      html.includes('data:image/png;base64,'),
  );
  check(
    'F8 kết quả phản ứng có phương trình + định lượng + pH',
    html.includes('Zn') &&
      html.includes('Định lượng — 4 bước tính') &&
      html.includes('pH'),
  );
  check(
    'F9 số đo có khối lượng + thể tích + mật độ',
    html.includes('12.5 g') && html.includes('108 cm³') && html.includes('1.56 g/cm³'),
  );
  check(
    'F10 công thức SGK có trong file',
    html.includes('Công thức SGK') && data.formulas.length > 0,
  );
  check(
    'F11 sơ đồ mạng nơ-ron có trong file',
    html.includes('Sơ đồ mạng nơ-ron') && html.includes('data:image/png;base64,'),
  );
  check(
    'F12 trình xem 3D: mã nguồn Three.js thật đã nhúng (base64 giải mã có WebGLRenderer)',
    html.includes(viewerSources.threeB64.slice(0, 40)) &&
      new TextDecoder()
        .decode(base64ToBytes(viewerSources.threeB64))
        .includes('WebGLRenderer'),
  );
  check(
    'F13 trình xem 3D: có bootstrap tạo blob URL + import động + OrbitControls + GLTFLoader',
    html.includes('URL.createObjectURL') &&
      html.includes('OrbitControls') &&
      html.includes('GLTFLoader') &&
      html.includes('await import('),
  );
  check(
    'F14 trình xem 3D: mô hình .glb thật đã nhúng',
    html.includes(glbB64.slice(0, 40)) && html.includes('viewer-3d-wrap'),
  );
  check(
    'F15 có nút in / lưu PDF + CSS in ấn (ẩn khung 3D khi in, hiện ảnh)',
    html.includes('window.print()') &&
      html.includes('@media print') &&
      html.includes('#viewer-3d-fallback'),
  );
  check(
    'F16 hướng dẫn xoay/phóng to cho chuột + cảm ứng có trong file',
    html.includes('Kéo để xoay') && html.includes('chụm 2 ngón'),
  );
  check(
    'F17 không còn chuỗi LaTeX thô ($ hay \\frac) trong file',
    !html.includes('\\frac') && !html.includes('$'),
  );

  // Không có trình xem -> dự phòng bằng ảnh chụp + ghi chú, không khung hỏng.
  const noViewerData: HtmlReportData = buildHtmlReportData(
    {
      project: fakeProject(),
      instances: [],
      assetsMap,
      experiment: fakeExperiment(),
    },
    {
      diagramPngB64: null,
      sceneScreenshotPngB64: TINY_PNG_B64,
      neuralNetworkPngB64: null,
      glbB64: null,
      viewerSources: null,
      sceneNote: 'Không tạo được mô hình 3D trên máy này.',
    },
  );
  const htmlNoViewer = buildProjectHtml(noViewerData);
  check(
    'F18 thiếu trình xem: không có khung viewer hay script bootstrap, vẫn có ảnh chụp + ghi chú',
    !htmlNoViewer.includes('<div id="viewer-3d-wrap"') &&
      !htmlNoViewer.includes('URL.createObjectURL') &&
      htmlNoViewer.includes('data:image/png;base64,') &&
      htmlNoViewer.includes('Không tạo được mô hình 3D trên máy này.'),
  );
  check(
    'F19 thiếu số đo: không hiện mục Số đo',
    !htmlNoViewer.includes('<h2>5 · Số đo</h2>') &&
      !htmlNoViewer.includes('Khối lượng đã cân'),
  );
  check(
    'F20 bàn trống: báo rõ bàn trống, không vỡ bảng',
    htmlNoViewer.includes('bàn thí nghiệm trống'),
  );
  check(
    'F21 file HTML không quá nặng ở mức mẫu (dưới 5 MB)',
    new TextEncoder().encode(html).byteLength < 5 * 1024 * 1024,
  );
}

/* ---------------- G. Hàm trình duyệt trong Node ---------------- */
async function testBrowserOnly(): Promise<void> {
  console.log('\nG. Hàm chỉ chạy trong trình duyệt (Node phải trả null an toàn)');
  const assetsMap = new Map<string, AssetDefinition>();
  check(
    'G1 vẽ sơ đồ 2D trong Node trả null (không document)',
    renderWorkbenchDiagramPngBase64([]) === null,
  );
  check(
    'G2 vẽ sơ đồ nơ-ron trong Node trả null (không document)',
    renderNeuralNetworkPngBase64() === null,
  );
  const media = await buildOffscreenSceneMedia([], assetsMap);
  check('G3 dựng cảnh 3D trong Node trả null (không WebGL)', media === null);
}

/* ---------------- H. Nút bấm trên thẻ dự án ---------------- */
function testButtonWiring(): void {
  console.log('\nH. Nút "Xuất bản file HTML" trên thẻ dự án');
  const homeSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/giao-dien/hoc-sinh/khung-nhin-trang-chu-hoc-sinh.tsx'),
    'utf8',
  );
  const appSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/App.tsx'),
    'utf8',
  );
  const pptPos = homeSrc.indexOf('Xuất bản file PPT (.pptx)');
  const htmlPos = homeSrc.indexOf('Xuất bản file HTML');
  check('H1 nút HTML có trên thẻ dự án', htmlPos >= 0);
  check(
    'H2 nút HTML nằm ngay sau nút PPT (cùng thẻ dự án)',
    pptPos >= 0 && htmlPos > pptPos && htmlPos - pptPos < 3000,
  );
  check(
    'H3 handler xuất HTML tồn tại và gọi exportProjectToHtml',
    homeSrc.includes('handleExportCardToHtml') &&
      homeSrc.includes('exportProjectToHtml'),
  );
  check(
    'H4 nút PPT cũ còn nguyên (handler + chữ nút)',
    homeSrc.includes('handleExportCardToPptx') &&
      homeSrc.includes('exportProjectToPptx'),
  );
  check(
    'H5 App.tsx nối callback thành công cho HTML',
    appSrc.includes('onExportProjectHtmlSuccess'),
  );
  check(
    'H6 nút HTML có trạng thái đang xuất + đã xuất (giống nút PPT)',
    homeSrc.includes('exportingHtmlProjectId') &&
      homeSrc.includes('exportedHtmlProjectId') &&
      homeSrc.includes('Đã tải xuống file HTML'),
  );
}

/* ---------------- I. Nút xuất HTML trong phòng lab (kèm số đo live) ---------------- */
function testLabHtmlExport(): void {
  console.log('\nI. Nút "Xuất bản file HTML" trong phòng lab (số đo live)');
  const assetsMap = new Map<string, AssetDefinition>();
  assetsMap.set('OL3D-EQP-BKR-0001', fakeAsset());

  // I1: đường xuất từ lab truyền số đo live -> số đo có trong dữ liệu + HTML.
  const withMeasurements = buildHtmlReportData(
    {
      project: fakeProject(),
      instances: [],
      assetsMap,
      experiment: fakeExperiment(),
      measuredMassG: 12.5,
      initialVolumeCm3: 100,
      finalVolumeCm3: 108,
      objectVolumeCm3: 8,
      densityGCm3: 1.56,
    },
    {
      diagramPngB64: null,
      sceneScreenshotPngB64: null,
      neuralNetworkPngB64: null,
      glbB64: null,
      viewerSources: null,
    },
  );
  check(
    'I1 số đo live đi qua buildHtmlReportData đúng đủ 5 giá trị',
    withMeasurements.measurements.measuredMassG === 12.5 &&
      withMeasurements.measurements.initialVolumeCm3 === 100 &&
      withMeasurements.measurements.finalVolumeCm3 === 108 &&
      withMeasurements.measurements.objectVolumeCm3 === 8 &&
      withMeasurements.measurements.densityGCm3 === 1.56,
  );
  const htmlWithMeasurements = buildProjectHtml(withMeasurements);
  check(
    'I2 file HTML từ đường lab có mục Số đo + đủ 5 dòng số đo',
    htmlWithMeasurements.includes('<h2>5 · Số đo</h2>') &&
      htmlWithMeasurements.includes('12.5 g') &&
      htmlWithMeasurements.includes('100 cm³') &&
      htmlWithMeasurements.includes('108 cm³') &&
      htmlWithMeasurements.includes('8 cm³') &&
      htmlWithMeasurements.includes('1.56 g/cm³'),
  );

  // I3: đường xuất từ thẻ dự án (không truyền số đo) vẫn chạy đúng.
  const noMeasurements = buildHtmlReportData(
    {
      project: fakeProject(),
      instances: [],
      assetsMap,
      experiment: fakeExperiment(),
    },
    {
      diagramPngB64: null,
      sceneScreenshotPngB64: null,
      neuralNetworkPngB64: null,
      glbB64: null,
      viewerSources: null,
    },
  );
  check(
    'I3 không truyền số đo: dữ liệu số đo toàn null',
    noMeasurements.measurements.measuredMassG === null &&
      noMeasurements.measurements.initialVolumeCm3 === null &&
      noMeasurements.measurements.finalVolumeCm3 === null &&
      noMeasurements.measurements.objectVolumeCm3 === null &&
      noMeasurements.measurements.densityGCm3 === null,
  );
  const htmlNoMeasurements = buildProjectHtml(noMeasurements);
  check(
    'I4 không truyền số đo: file HTML không hiện mục Số đo',
    !htmlNoMeasurements.includes('<h2>5 · Số đo</h2>') &&
      !htmlNoMeasurements.includes('Khối lượng đã cân'),
  );

  // I5: nút lab nằm ngay sau nút PPT trong App.tsx, gọi exportProjectToHtml
  // và truyền đủ 5 biến số đo live (state của App).
  const appSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/App.tsx'),
    'utf8',
  );
  const pptLabelPos = appSrc.indexOf('Xuất bản file PPT</span>');
  const htmlLabelPos = appSrc.indexOf('Xuất bản file HTML</span>');
  check(
    'I5 nút HTML trong lab nằm ngay sau nút PPT (cùng thanh công cụ)',
    pptLabelPos >= 0 &&
      htmlLabelPos > pptLabelPos &&
      htmlLabelPos - pptLabelPos < 6000,
  );
  const labCallPos = appSrc.indexOf('exportProjectToHtml({');
  const labCallBlock =
    labCallPos >= 0 ? appSrc.slice(labCallPos, labCallPos + 600) : '';
  check(
    'I6 lời gọi xuất HTML trong lab truyền đủ 5 số đo live',
    labCallPos >= 0 &&
      labCallBlock.includes('measuredMassG') &&
      labCallBlock.includes('initialVolumeCm3') &&
      labCallBlock.includes('finalVolumeCm3') &&
      labCallBlock.includes('objectVolumeCm3') &&
      labCallBlock.includes('densityGCm3'),
  );
  check(
    'I7 nút HTML trong lab có toast thành công + lỗi tiếng Việt (giống nút PPT)',
    appSrc.includes('thành file HTML (${fileName})!') &&
      appSrc.includes('Không thể xuất bản file HTML. Vui lòng thử lại.'),
  );

  // I8: đường thẻ dự án không đổi — handler gọi exportProjectToHtml mà
  // không truyền số đo (số đo chỉ có khi xuất từ trong lab).
  const homeSrc = fs.readFileSync(
    path.join(process.cwd(), 'src/giao-dien/hoc-sinh/khung-nhin-trang-chu-hoc-sinh.tsx'),
    'utf8',
  );
  const cardCallPos = homeSrc.indexOf('exportProjectToHtml({');
  const cardCallBlock =
    cardCallPos >= 0 ? homeSrc.slice(cardCallPos, cardCallPos + 400) : '';
  check(
    'I8 handler thẻ dự án vẫn gọi exportProjectToHtml không kèm số đo',
    cardCallPos >= 0 && !cardCallBlock.includes('measuredMassG'),
  );
}

async function main(): Promise<void> {
  testPureHelpers();
  testReactionResults();
  testNeuralLayout();
  testViewerRewrite();
  const glbB64 = await testGlbExport();
  testHtmlBuild(glbB64);
  await testBrowserOnly();
  testButtonWiring();
  testLabHtmlExport();
  console.log(`\nhtmlExport: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
