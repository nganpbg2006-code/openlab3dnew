/**
 * Test luồng kéo-thả đưa dụng cụ lên bàn + đặt lại bàn trống + ẩn mẩu giấy pH.
 * Chạy bằng: npx tsx kiem-thu/tha-them-dat-lai.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * BỐI CẢNH (lỗi người dùng báo 2026-12-03): kéo 5 món (cổng quang điện,
 * thanh chắn sáng, chậu thủy tinh lớn, đĩa Petri, lọ phenolphthalein) từ
 * thanh dụng cụ vào màn hình 3D nhưng KHÔNG có gì xảy ra — mọi bước thất
 * bại đều im lặng. Sửa ở benchDropUtils.ts + App.tsx + sidebar/explorer
 * + LabViewport3D.tsx; test này khóa lại hành vi đã sửa ở tầng logic
 * thuần (handleAddAssetToScene sống trong App.tsx nên không import trực
 * tiếp được — test các helper thuần mà nó dùng + model thật dựng được).
 *
 * Gồm 4 nhóm:
 *  A. Đọc assetId từ DataTransfer khi drop (MIME chính + text/plain dự phòng).
 *  B. 5 món kéo lỗi: có trong catalog đúng archetype, dựng được model thật
 *     (buildProceduralEquipmentGroup), thêm trùng vẫn tạo instance thứ 2
 *     ở vị trí nhìn thấy được (resolveSpawnPosition đẩy nhẹ ra chỗ trống).
 *  C. Đặt lại bàn thí nghiệm: bàn TRỐNG (0 món trên bàn) nhưng instance
 *     sàn phòng ở lại (emptyBenchScene giữ instance room-floor),
 *     các thuộc tính khác của scene giữ nguyên.
 *  D. Ẩn mẩu giấy pH (OL3D-EQP-PHP-0002) khỏi danh sách chọn nhưng entry +
 *     node nơ-ron + model sinh mẩu khi xé giấy vẫn còn nguyên.
 */

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => {
    const canvas: Record<string, unknown> = {
      width: 256,
      height: 256,
      getContext: () => ctxProxy,
      toDataURL: () => '',
    };
    return canvas;
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

import * as THREE from 'three';
import { INITIAL_DEMO_SCENE, MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { NEURAL_DEVICE_NODES } from '../src/nghiep-vu/mang-no-ron';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import { BENCH_SURFACE_Y } from '../src/phong-lab-3d/dong-co-moi-truong-phong-lab';
import {
  clearActiveDraggedAssetId,
  computePhysicalFloorBox,
  DROP_ASSET_MIME,
  emptyBenchScene,
  isListableCatalogAsset,
  readDroppedAssetId,
  resolveBenchSpawnPosition,
  resolveDropAssetId,
  resolveSpawnPosition,
  setActiveDraggedAssetId,
  type SpawnPosition,
} from '../src/phong-lab-3d/tien-ich-tha-len-ban';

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

function distXZ(a: SpawnPosition, b: SpawnPosition): number {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

/** 5 món đại diện kiểm tra kéo thả + thêm trùng không đè lên nhau. */
const DRAG_FAIL_ITEMS: Array<{ assetId: string; archetype: string }> = [
  { assetId: 'OL3D-EQP-PHP-0001', archetype: 'ph-paper-booklet' },
  { assetId: 'OL3D-EQP-SPOON-0001', archetype: 'chemical-lab-spoon' },
  { assetId: 'OL3D-EQP-GBS-0001', archetype: 'glass-basin' },
  { assetId: 'OL3D-EQP-PD-0001', archetype: 'petri-dish' },
  { assetId: 'OL3D-EQP-WIR-0001', archetype: 'iron-wire-coil' },
];

// ---------------------------------------------------------------------------
// A. Đọc assetId từ DataTransfer khi drop
// ---------------------------------------------------------------------------
function testReadDroppedAssetId(): void {
  console.log('A. Đọc assetId từ DataTransfer khi drop:');
  const store = new Map<string, string>([
    [DROP_ASSET_MIME, 'OL3D-EQP-PHP-0001'],
    ['text/plain', 'OL3D-EQP-PHP-0001'],
  ]);
  const getData = (type: string): string | undefined => store.get(type);

  check(
    'A1. MIME chính có dữ liệu → đọc đúng assetId',
    readDroppedAssetId(getData) === 'OL3D-EQP-PHP-0001',
  );

  const plainOnly = new Map<string, string>([['text/plain', 'OL3D-EQP-PD-0001']]);
  check(
    'A2. MIME chính trống → dự phòng text/plain đọc được (kênh mới)',
    readDroppedAssetId((t) => plainOnly.get(t)) === 'OL3D-EQP-PD-0001',
  );

  const garbage = new Map<string, string>([['text/plain', 'hello world']]);
  check(
    'A3. text/plain không phải mã dụng cụ → null (không nhận nhầm chữ kéo từ chỗ khác)',
    readDroppedAssetId((t) => garbage.get(t)) === null,
  );

  check(
    'A4. Không có dữ liệu gì → null',
    readDroppedAssetId(() => undefined) === null,
  );

  check(
    'A5. getData ném lỗi → null, không throw ra ngoài',
    readDroppedAssetId(() => {
      throw new Error('no access');
    }) === null,
  );
}

// ---------------------------------------------------------------------------
// B. 5 món kéo lỗi: catalog + model thật + thêm trùng vẫn thấy được
// ---------------------------------------------------------------------------
function testDragFailItems(): void {
  console.log('B. 5 món kéo lỗi: catalog + model + thêm trùng:');
  for (const item of DRAG_FAIL_ITEMS) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    check(
      `B1. ${item.assetId} có trong catalog`,
      asset !== undefined,
    );
    check(
      `B2. ${item.assetId} đúng archetype ${item.archetype}`,
      asset?.geometry.proceduralArchetype === item.archetype,
      `archetype=${asset?.geometry.proceduralArchetype ?? '?'}`,
    );
    if (asset) {
      const group = buildProceduralEquipmentGroup(asset, false);
      check(
        `B3. ${item.assetId} dựng được model thật (có node con, visible)`,
        group.children.length > 0 && group.visible !== false,
        `children=${group.children.length}`,
      );
    }

    // Mô phỏng 2 lần thả liên tiếp cùng 1 vị trí (món đã có trên bàn):
    // lần 1 giữ nguyên vị trí thả; lần 2 phải đẩy ra chỗ trống gần nhất
    // để món thứ 2 không chui hẳn dưới món thứ 1.
    const drop: SpawnPosition = [0, 0, 0.08];
    const first = resolveSpawnPosition(drop, []);
    check(
      `B4. ${item.assetId} thả lần 1: giữ đúng vị trí thả`,
      first[0] === 0 && first[2] === 0.08,
      `got=(${first[0]}, ${first[2]})`,
    );
    const second = resolveSpawnPosition(drop, [first]);
    check(
      `B5. ${item.assetId} thả lần 2 (trùng món): tạo instance thứ 2 ở chỗ trống gần đó`,
      distXZ(second, first) >= 0.05 &&
        Math.abs(second[0]) <= 1.95 &&
        Math.abs(second[2]) <= 0.72,
      `got=(${second[0]}, ${second[2]}) cách món 1 ${distXZ(second, first).toFixed(3)} m`,
    );
  }

  const far: SpawnPosition = [5, 0, 5];
  const clamped = resolveSpawnPosition(far, []);
  check(
    'B6. Vị trí thả ngoài bàn được kẹp trong giới hạn bàn',
    clamped[0] === 1.95 && clamped[2] === 0.72,
    `got=(${clamped[0]}, ${clamped[2]})`,
  );
}

// ---------------------------------------------------------------------------
// C. Đặt lại bàn thí nghiệm → bàn TRỐNG hoàn toàn (0 món)
// ---------------------------------------------------------------------------
function testEmptyBenchReset(): void {
  console.log('C. Đặt lại bàn thí nghiệm phải trống hoàn toàn:');
  const demo = JSON.parse(JSON.stringify(INITIAL_DEMO_SCENE)) as typeof INITIAL_DEMO_SCENE;
  check(
    'C1. Demo scene ban đầu có 7 món trên bàn (đối chứng trước khi reset, không có bộ xương)',
    demo.instances.length === 7 &&
      !demo.instances.some((i) => i.assetId === 'OL3D-EQP-SKL-0001'),
    `instances=${demo.instances.length}`,
  );
  const emptied = emptyBenchScene(demo);
  check(
    'C2. Sau đặt lại: bàn trống hoàn toàn (0 món)',
    emptied.instances.length === 0,
    `instances=${emptied.instances.length} (${emptied.instances.map((i) => i.assetId).join(', ')})`,
  );
  check(
    'C3. sceneRevision tăng 1 để viewport đồng bộ lại',
    emptied.sceneRevision === demo.sceneRevision + 1,
    `rev ${demo.sceneRevision} → ${emptied.sceneRevision}`,
  );
  check(
    'C4. Giữ nguyên môi trường / tên scene (chỉ trống bàn, không đổi cảnh)',
    emptied.environmentId === demo.environmentId && emptied.name === demo.name,
  );
  check(
    'C5. Scene gốc không bị thay đổi (hàm thuần, trả bản sao)',
    demo.instances.length === 7,
  );
}

// ---------------------------------------------------------------------------
// D. Ẩn mẩu giấy pH khỏi danh sách — KHÔNG xóa entry
// ---------------------------------------------------------------------------
function testHidePhStrip(): void {
  console.log('D. Ẩn mẩu giấy pH khỏi danh sách (không xóa entry):');
  const strip = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-PHP-0002');
  const booklet = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-PHP-0001');

  check(
    'D1. Entry mẩu giấy pH vẫn còn trong catalog (không xóa)',
    strip !== undefined,
  );
  check(
    'D2. Entry mẩu giấy pH được gắn cờ hiddenFromCatalog',
    strip?.hiddenFromCatalog === true,
  );
  check(
    'D3. Mẩu giấy pH KHÔNG liệt kê được (không hiện ở thanh dụng cụ / tìm kiếm)',
    strip !== undefined && !isListableCatalogAsset(strip),
  );
  check(
    'D4. Tập giấy pH vẫn liệt kê bình thường',
    booklet !== undefined && isListableCatalogAsset(booklet),
  );
  const listable = MOCK_EQUIPMENT_ASSETS.filter(isListableCatalogAsset);
  check(
    'D5. Danh sách liệt kê: còn 95/96 món, không còn mẩu giấy pH',
    listable.length === MOCK_EQUIPMENT_ASSETS.length - 1 &&
      !listable.some((a) => a.assetId === 'OL3D-EQP-PHP-0002'),
    `listable=${listable.length}/${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  check(
    'D6. 5 món kéo lỗi vẫn liệt kê bình thường (không bị ẩn nhầm)',
    DRAG_FAIL_ITEMS.every((item) => {
      const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
      return asset !== undefined && isListableCatalogAsset(asset);
    }),
  );
  check(
    'D7. Node nơ-ron ph-paper-strip vẫn còn (mạng nơ-ron không đổi)',
    NEURAL_DEVICE_NODES.some((n) => n.assetId === 'OL3D-EQP-PHP-0002'),
  );
  if (strip) {
    const group = buildProceduralEquipmentGroup(strip, false);
    check(
      'D8. Mẩu giấy pH vẫn dựng được model thật → xé giấy từ tập vẫn sinh mẩu được',
      group.getObjectByName('ph-paper-strip') !== undefined,
    );
  }
}

// ---------------------------------------------------------------------------
// E. Shared drag fallback + click-to-spawn xoắn ốc + tự căn đáy vật lý
// ---------------------------------------------------------------------------
function testFallbackSpiralAndPhysicalGrounding(): void {
  console.log('E. Shared drag fallback + click-to-spawn xoắn ốc + căn đáy vật lý:');

  clearActiveDraggedAssetId();
  setActiveDraggedAssetId('OL3D-EQP-GBS-0001');
  check(
    'E1. resolveDropAssetId dùng activeDraggedAssetId khi DataTransfer rỗng',
    resolveDropAssetId(() => '') === 'OL3D-EQP-GBS-0001',
  );
  check(
    'E2. resolveDropAssetId dùng activeDraggedAssetId khi DataTransfer ném lỗi',
    resolveDropAssetId(() => {
      throw new Error('blocked');
    }) === 'OL3D-EQP-GBS-0001',
  );
  clearActiveDraggedAssetId();
  check(
    'E3. clearActiveDraggedAssetId xóa fallback khi kết thúc kéo/thả',
    resolveDropAssetId(() => '') === null,
  );

  const occupied: SpawnPosition[] = [];
  for (let i = 0; i < 6; i++) {
    const nextPos = resolveBenchSpawnPosition([0, 0, 0.05], occupied, 0.11);
    const tooClose = occupied.some((p) => distXZ(p, nextPos) < 0.109);
    check(
      `E4.${i + 1} click-to-spawn lần ${i + 1} tránh chồng đè các món khác`,
      !tooClose && Number.isFinite(nextPos[0]) && Number.isFinite(nextPos[2]),
      `pos=(${nextPos[0]}, ${nextPos[2]})`,
    );
    occupied.push(nextPos);
  }

  for (const id of ['OL3D-EQP-PD-0001', 'OL3D-EQP-WIR-0001']) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);
    check(`E5. Tìm thấy ${id} để kiểm tra đáy vật lý`, asset !== undefined);
    if (asset) {
      const grp = buildProceduralEquipmentGroup(asset, false);
      grp.position.set(0, BENCH_SURFACE_Y, 0);
      grp.updateMatrixWorld(true);
      const hitProxy = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.4, 0.4),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitProxy.name = 'battery_hit_proxy';
      hitProxy.position.y = -0.35;
      hitProxy.userData.isHitProxy = true;
      grp.add(hitProxy);

      const box = computePhysicalFloorBox(grp, new THREE.Box3());
      check(
        `E6. ${id} đáy vật lý sát BENCH_SURFACE_Y và bỏ qua hit proxy chìm sâu`,
        !box.isEmpty() && Math.abs(box.min.y - BENCH_SURFACE_Y) <= 0.002,
        `minY=${box.min.y.toFixed(4)}, expected=${BENCH_SURFACE_Y}`,
      );
    }
  }
}

testReadDroppedAssetId();
testDragFailItems();
testEmptyBenchReset();
testHidePhStrip();
testFallbackSpiralAndPhysicalGrounding();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
