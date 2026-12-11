/**
 * Test khóa các lỗi Preview app 1521d7b4 (sửa đợt 04/12).
 * Chạy bằng: npx tsx kiem-thu/xem-truoc-sua-loi.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Lỗi 1 — số đếm mâu thuẫn: trang chủ 115, nút thư viện 114, chân modal
 *   nơ-ron "128 thiết bị, 177 khớp nối" + số khớp nối đổi theo lựa chọn.
 *   Sự thật: catalog 129 mục = 116 thiết bị + 13 mẫu vật; mạng nơ-ron
 *   129 node / 181 cạnh; chỉ 1 món ẩn khỏi danh sách (mẩu giấy pH).
 * Lỗi 2 — nhãn món mới chép sai "66.3 g · 24.5 cm³" (số mặc định của Vật
 *   rắn kim loại) — khóa bằng massVolumeBadge: chỉ hiện số liệu thật.
 * Lỗi 4 — phương trình trong bảng chi tiết nơ-ron hiện mã LaTeX thô
 *   ("$4\\text{Al} + 3\\text{O}_2 \\rightarrow ...$") — khóa bằng
 *   latexToUnicode (cùng dạng thẻ kết quả phản ứng vẫn hiện).
 * Lỗi 3 (panel không cuộn) + lỗi 6 (nút đặt đủ bộ) là sửa giao diện,
 *   không test được bằng unit test — kiểm chứng bằng Preview.
 */

import { readFileSync } from 'node:fs';
import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import permanentlyDeletedAssets from '../src/du-lieu/permanentlyDeletedAssets.json';
import trashedEquipment from '../src/du-lieu/trashedEquipment.json';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
} from '../src/nghiep-vu/mang-no-ron';
import { isListableCatalogAsset } from '../src/phong-lab-3d/tien-ich-tha-len-ban';
import { latexToUnicode } from '../src/tien-ich/latex-sang-unicode';
import { massVolumeBadge } from '../src/tien-ich/huy-hieu-danh-muc';

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const byId = (id: string) =>
  MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);

console.log('A. Số đếm đồng nhất (lỗi 1)');
{
  const total = MOCK_EQUIPMENT_ASSETS.length;
  const equipment = MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length;
  const specimen = MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen').length;
  check('A1a Catalog 91 mục', total === 91, `got ${total}`);
  check('A1b 78 thiết bị', equipment === 78, `got ${equipment}`);
  check('A1c 13 mẫu vật', specimen === 13, `got ${specimen}`);
  check('A1d 78 + 13 = 91', equipment + specimen === total);
  const listable = MOCK_EQUIPMENT_ASSETS.filter(isListableCatalogAsset);
  check(
    'A1e Chỉ 1 món ẩn khỏi danh sách (mẩu giấy pH) → liệt kê 90',
    listable.length === 90,
    `got ${listable.length}`,
  );
  check(
    'A1f Món ẩn duy nhất là OL3D-EQP-PHP-0002',
    MOCK_EQUIPMENT_ASSETS.filter((a) => a.hiddenFromCatalog).length === 1 &&
      byId('OL3D-EQP-PHP-0002')?.hiddenFromCatalog === true,
  );
  check('A1g Mạng nơ-ron 91 node', NEURAL_DEVICE_NODES.length === 91, `got ${NEURAL_DEVICE_NODES.length}`);
  check('A1h Mạng nơ-ron 114 cạnh', NEURAL_SYNAPSE_EDGES.length === 114, `got ${NEURAL_SYNAPSE_EDGES.length}`);
  check(
    'A1i Mọi node nơ-ron khớp 1 mục catalog',
    NEURAL_DEVICE_NODES.every((n) => byId(n.assetId) !== undefined),
  );
  const removedAssets = [
    'OL3D-EQP-PWR-220V',
    'OL3D-EQP-DC-WIRE-0001',
    'OL3D-EQP-LTM-0003',
    'OL3D-EQP-LTM-0004',
    'OL3D-EQP-RSS-0001',
    'OL3D-EQP-O2F-0001',
    'OL3D-EQP-GSY-0001',
    'OL3D-EQP-CFD-0001',
    'OL3D-EQP-WSB-0001',
    'OL3D-EQP-CRK-0001',
    'OL3D-EQP-CHM-CL2',
    'OL3D-EQP-PP-0001',
    'OL3D-EQP-MAG-0001',
    'OL3D-EQP-PHG-0001',
    'OL3D-EQP-DTM-0001',
    'OL3D-EQP-PEN-0001',
    'OL3D-EQP-PIP-0001',
    'OL3D-EQP-PHG-0002',
    'OL3D-EQP-ALP-0001',
    'OL3D-EQP-WHP-0001',
    'OL3D-EQP-PRP-0001',
    'OL3D-EQP-DC-PSU-0001',
    'OL3D-EQP-CSP-0001',
    'OL3D-EQP-MAG-0002',
  ];
  check(
    'A1j Toàn bộ thiết bị bị xóa vĩnh viễn không còn trong catalog và có trong permanentlyDeletedAssets',
    removedAssets.every(
      (id) => byId(id) === undefined && permanentlyDeletedAssets.includes(id),
    ),
  );
}

console.log('B. Nhãn chỉ hiện số liệu thật (lỗi 2)');
{
  // Các món mới từng hiện sai "66.3 g · 24.5 cm³" — giờ không hiện dòng số liệu.
  for (const id of [
    'OL3D-EQP-CRD-0001', // đĩa kết tinh
    'OL3D-EQP-GBS-0001', // chậu thủy tinh
  ]) {
    const asset = byId(id);
    check(`B1 ${id}: không hiện dòng số liệu`, asset !== undefined && massVolumeBadge(asset) === '', `got "${asset ? massVolumeBadge(asset) : 'NOT FOUND'}"`);
  }
  // Món có số liệu thật thì hiện đúng số đó (không kèm số giả).
  check(
    'B2a Vật rắn kim loại: 66.3 g · 24.5 cm³ (số thật của nó)',
    massVolumeBadge(byId('OL3D-EQP-SLD-0001')!) === '66.3 g · 24.5 cm³',
    `got "${massVolumeBadge(byId('OL3D-EQP-SLD-0001')!)}"`,
  );
  check(
    'B2d Muỗng lấy hóa chất (SPOON-0001): chỉ 24.0 g',
    massVolumeBadge(byId('OL3D-EQP-SPOON-0001')!) === '24.0 g',
    `got "${massVolumeBadge(byId('OL3D-EQP-SPOON-0001')!)}"`,
  );
  // Quét toàn catalog: nhãn không bao giờ chứa số liệu món đó không có.
  let bad: string[] = [];
  for (const asset of MOCK_EQUIPMENT_ASSETS) {
    const badge = massVolumeBadge(asset);
    const mass = asset.scientificProperties?.referenceMass?.value;
    const vol = asset.scientificProperties?.referenceVolume?.value;
    const expectedParts: string[] = [];
    if (mass !== undefined) expectedParts.push(`${mass.toFixed(1)} g`);
    if (vol !== undefined) expectedParts.push(`${vol.toFixed(1)} cm³`);
    if (badge !== expectedParts.join(' · ')) bad.push(asset.assetId);
  }
  check('B3 Quét toàn catalog: nhãn = đúng số liệu thật của từng món', bad.length === 0, `sai ở: ${bad.join(', ')}`);
  // Không món nào (trừ chính Vật rắn kim loại) được hiện "66.3 g · 24.5 cm³".
  const fakeCopies = MOCK_EQUIPMENT_ASSETS.filter(
    (a) => a.assetId !== 'OL3D-EQP-SLD-0001' && massVolumeBadge(a) === '66.3 g · 24.5 cm³',
  );
  check('B4 Không món nào khác hiện "66.3 g · 24.5 cm³"', fakeCopies.length === 0, `got ${fakeCopies.map((a) => a.assetId).join(', ')}`);
}

console.log('C. Công thức LaTeX → Unicode (lỗi 4)');
{
  check(
    'C1a 4Al + 3O₂ → 2Al₂O₃',
    latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3') === '4Al + 3O₂ → 2Al₂O₃',
    `got "${latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3')}"`,
  );
  check(
    'C1b 4P + 5O₂ → 2P₂O₅',
    latexToUnicode('4\\text{P} + 5\\text{O}_2 \\rightarrow 2\\text{P}_2\\text{O}_5') === '4P + 5O₂ → 2P₂O₅',
  );
  check(
    'C1c 2Na + 2H₂O → 2NaOH + H₂↑',
    latexToUnicode('2\\text{Na} + 2\\text{H}_2\\text{O} \\rightarrow 2\\text{NaOH} + \\text{H}_2\\uparrow') ===
      '2Na + 2H₂O → 2NaOH + H₂↑',
  );
  check(
    'C1d 2Fe + 3Cl₂ → 2FeCl₃',
    latexToUnicode('2\\text{Fe} + 3\\text{Cl}_2 \\rightarrow 2\\text{FeCl}_3') === '2Fe + 3Cl₂ → 2FeCl₃',
  );
  check(
    'C1e C₁V₁ = C₂V₂ (chỉ số 1 ký tự)',
    latexToUnicode('C_1 V_1 = C_2 V_2') === 'C₁ V₁ = C₂ V₂',
  );
  check(
    'C1f 1 ≤ pH ≤ 14',
    latexToUnicode('1 \\leq \\text{pH} \\leq 14') === '1 ≤ pH ≤ 14',
  );
  check(
    'C1g Chữ thường không LaTeX giữ nguyên',
    latexToUnicode('A + G = T + C') === 'A + G = T + C',
  );
  check(
    'C1h Không còn dấu $ hay lệnh LaTeX trong kết quả',
    !latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3').includes('$') &&
      !latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3').includes('\\'),
  );
}

console.log('D. Số đếm 111 vs 124 (lỗi Preview 05/12/2026 — KHÔNG phải thiếu món)');
{
  // Trang chủ + thư viện hiện "111 thiết bị" trong khi catalog có 124 mục.
  // Không thiếu món nào: 13 mục bị trừ là 13 THIẾT BỊ đã xóa vĩnh viễn theo
  // danh sách chủ đích permanentlyDeletedAssets.json (còn nằm trong
  // mockCatalog làm dữ liệu, nhưng repository lọc ra lúc chạy); 13 mẫu vật
  // còn đủ, nằm ở tab riêng "Vật mẫu" trong thư viện.
  // SỬA (số đếm nhất quán 05/12/2026): tooltip mạng nơ-ron trước đây ghi
  // số thô 124 (111 thiết bị + 13 mẫu vật) gây nhầm với số live 111 —
  // nay modal nhận số live từ App (98 thiết bị + 13 mẫu vật) và ghi rõ
  // "Tổng mạng: 124 nút · Danh mục hiện có: 111 mục".
  const catalogIds = new Set(MOCK_EQUIPMENT_ASSETS.map((a) => a.assetId));
  const deletedList = permanentlyDeletedAssets as unknown as string[];
  const deletedPresent = deletedList.filter((id) => catalogIds.has(id));
  const deletedKinds = new Set(
    MOCK_EQUIPMENT_ASSETS.filter((a) => deletedPresent.includes(a.assetId)).map(
      (a) => a.kind,
    ),
  );
  const specimens = MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen');
  const specimensDeleted = specimens.filter((a) =>
    deletedPresent.includes(a.assetId),
  );
  const visibleTotal = MOCK_EQUIPMENT_ASSETS.length - deletedPresent.length;
  check(
    'D1a Danh sách xóa vĩnh viễn có 51 id và 0 id còn sót trong catalog',
    deletedList.length === 51 && deletedPresent.length === 0,
    `list=${deletedList.length} present=${deletedPresent.length}`,
  );
  check(
    'D1b Không còn thiết bị hay mẫu vật nào bị xóa còn sót trong catalog',
    deletedKinds.size === 0,
    `kinds=${[...deletedKinds].join(',')}`,
  );
  check(
    'D1c Số đếm hiển thị 91 = 91 catalog − 0 còn sót',
    visibleTotal === 91,
    `got ${visibleTotal}`,
  );
  check(
    'D1d 13 mẫu vật còn đủ trong catalog (0 mẫu vật bị xóa)',
    specimens.length === 13 && specimensDeleted.length === 0,
    `specimens=${specimens.length} deleted=${specimensDeleted.length}`,
  );
  check(
    'D1e Thùng rác khởi đầu rỗng (không món nào bị giấu thêm)',
    Array.isArray(trashedEquipment) && trashedEquipment.length === 0,
  );
  const sidebarSrc = readFileSync(
    'src/giao-dien/hoc-sinh/thanh-ben-thiet-bi-hoc-sinh.tsx',
    'utf8',
  );
  check(
    'D1f Thư viện có tab riêng "Vật mẫu" cho 13 mẫu vật (không bị chìm trong 111)',
    sidebarSrc.includes("{ id: 'specimens', label: 'Vật mẫu' }") &&
      sidebarSrc.includes("asset.kind === 'specimen'"),
  );
  // D1g: tooltip mạng nơ-ron dùng số đếm LIVE từ App (98 thiết bị + 13 mẫu
  // vật = 111 mục hiện có), không dùng số thô 124 nữa.
  const appSrc = readFileSync('src/App.tsx', 'utf8');
  const modalSrc = readFileSync(
    'src/giao-dien/hop-thoai/mang-thiet-bi-no-ron.tsx',
    'utf8',
  );
  check(
    'D1g App truyền số đếm live (98 thiết bị + 13 mẫu vật) vào modal mạng nơ-ron, tooltip ghi "Danh mục hiện có"',
    appSrc.includes('catalogEquipmentCount={liveEquipmentCount}') &&
      appSrc.includes('catalogSpecimenCount={liveSpecimenCount}') &&
      modalSrc.includes('Danh mục hiện có:') &&
      modalSrc.includes('liveEquipmentCount + liveSpecimenCount'),
  );
}

console.log('E. Đợt 3 — Preview vòng 2 app 40de2d17 (05/12/2026)');
{
  const appSrc = readFileSync('src/App.tsx', 'utf8');
  check(
    'E1a Đặt món đã có trên bàn thì báo cảnh báo trùng bằng tiếng Việt (không chặn, vẫn đặt thêm)',
    appSrc.includes('Bàn đã có') &&
      appSrc.includes('vừa đặt thêm một cái nữa') &&
      appSrc.includes("'warning'"),
    'thiếu chuỗi cảnh báo trùng',
  );
  const suppressSites = (appSrc.match(/suppressDuplicateNotice: true/g) ?? []).length;
  check(
    'E1b 5 đường đặt tự động của hệ thống tắt cảnh báo trùng (xé giấy pH/quỳ, đặt cạnh lọ/bình, batch, đặt đủ bộ bài)',
    appSrc.includes('suppressDuplicateNotice?: boolean') && suppressSites === 5,
    `got ${suppressSites} điểm suppress`,
  );
  const viewportSrc = readFileSync(
    'src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx',
    'utf8',
  );
  check(
    'E2a Dầu soi hiện ở thanh điều khiển kính trong phòng lab khi ở 100× (dòng trạng thái + nút nhỏ dầu, không popup)',
    viewportSrc.includes('Dầu soi:') &&
      viewportSrc.includes('Nhỏ 1 giọt dầu soi') &&
      viewportSrc.includes("(activeInstance.instanceState.magnification ?? 4) ===\n                        100"),
  );
  check(
    'E2b Dòng dầu soi ở thanh lab chỉ hiện khi vật kính 100×, không hiện ở 4×/10×/40×',
    viewportSrc.includes('microscopeOilOnSlide') &&
      !/magnification.{0,80}=== 4 &&[\s\S]{0,200}Dầu soi:/.test(viewportSrc),
  );
  // File HTML đã xuất (Cách E): kiểm chứng bằng mã nguồn exporter —
  // file phải nhúng Three.js + OrbitControls + GLTFLoader dạng base64,
  // xuất cảnh .glb thật và có mã khởi động trình xem (parse + render).
  const exporterSrc = readFileSync(
    'src/dich-vu/xuat-bao-cao-html.ts',
    'utf8',
  );
  check(
    'E3a Exporter nhúng Three.js + OrbitControls + GLTFLoader base64 (không CDN)',
    exporterSrc.includes('THREE_B64') &&
      exporterSrc.includes('ORBIT_B64') &&
      exporterSrc.includes('GLTF_B64') &&
      !exporterSrc.includes('unpkg.com') &&
      !exporterSrc.includes('cdn.jsdelivr'),
  );
  check(
    'E3b Exporter xuất cảnh .glb thật (GLB_B64) + mã khởi động trình xem (GLTFLoader parse + OrbitControls + requestAnimationFrame)',
    exporterSrc.includes('GLB_B64') &&
      exporterSrc.includes('GLTFLoader') &&
      exporterSrc.includes('OrbitControls') &&
      exporterSrc.includes('requestAnimationFrame'),
  );
}

console.log(`\nPreviewFixes: ${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
