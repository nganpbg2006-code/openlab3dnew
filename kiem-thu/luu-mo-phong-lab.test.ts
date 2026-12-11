/**
 * Test lưu / mở phòng lab 3D (file JSON) — Tran 06/12/2026.
 * Chạy bằng: npx tsx kiem-thu/luu-mo-phong-lab.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Khác với "Xuất bản file HTML" (Cách E: báo cáo + trình xem tĩnh):
 * file này lưu TOÀN BỘ cảnh lab (bàn + dụng cụ đã đặt, vị trí, góc xoay,
 * trạng thái bền theo từng instance) để mở lại sau.
 *
 * Quy tắc đã chốt:
 *  - Mã dụng cụ lạ (không có trong danh mục) → BỎ QUA món đó + báo,
 *    các món còn lại vẫn nạp bình thường, không crash.
 *  - File sai định dạng → lỗi rõ ràng bằng tiếng Việt, không crash.
 *  - Món thiếu vị trí hợp lệ / trùng id → bỏ qua món đó, không dừng cả file.
 */
import type {
  AssetDefinition,
  LabScene,
  SceneInstance,
} from '../src/nghiep-vu/kieu-du-lieu';
import {
  LAB_SCENE_FILE_KIND,
  LAB_SCENE_FILE_VERSION,
  parseLabSceneFile,
  serializeLabScene,
} from '../src/dich-vu/luu-mo-phong-lab';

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

function fakeAssetsMap(): Map<string, AssetDefinition> {
  const map = new Map<string, AssetDefinition>();
  for (const [assetId, assetVersion] of [
    ['OL3D-EQP-BKR-0001', 'v3'],
    ['OL3D-EQP-CHM-NA', 'v1'],
  ] as const) {
    map.set(assetId, { assetId, assetVersion } as unknown as AssetDefinition);
  }
  return map;
}

function fakeInstance(overrides: Record<string, unknown> = {}): SceneInstance {
  return {
    instanceId: 'inst-1',
    assetId: 'OL3D-EQP-BKR-0001',
    assetVersion: 'v3',
    parentZone: 'bench-main',
    transform: {
      positionM: [0.2, 0, -0.1],
      rotationRad: [0, 1.57, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: true,
    instanceState: { liquidLevelMl: 120, liquidSubstance: 'water' },
    ...overrides,
  } as unknown as SceneInstance;
}

function fakeScene(): LabScene {
  return {
    sceneId: 'scene-test',
    sceneRevision: 5,
    name: 'Phòng buổi chiều',
    environmentId: 'env-lab-a',
    experimentId: '',
    instances: [
      fakeInstance(),
      fakeInstance({
        instanceId: 'inst-2',
        assetId: 'OL3D-EQP-CHM-NA',
        parentZone: 'room-floor',
        transform: {
          positionM: [1.1, 0, -2.0],
          rotationRad: [0, 0, 0],
          displayScale: [1, 1, 1],
        },
        instanceState: { measuredMassG: 2.5 },
      }),
    ],
    cameraPreset: {
      position: [0, 2.2, 4.5],
      target: [0, 1.0, 0],
    },
    updatedAt: '2026-12-06T00:00:00.000Z',
  } as unknown as LabScene;
}

function testRoundTrip(): void {
  console.log('A. Lưu rồi mở lại (round-trip):');
  const assetsMap = fakeAssetsMap();
  const json = serializeLabScene(fakeScene());
  const parsed = parseLabSceneFile(json, assetsMap);
  check('A1. File JSON hợp lệ, parse đạt', parsed.ok === true);
  if (!parsed.ok) return;
  check('A2. Giữ tên phòng lab', parsed.data.name === 'Phòng buổi chiều');
  check(
    'A3. Giữ environmentId',
    parsed.data.environmentId === 'env-lab-a',
  );
  check(
    'A4. Giữ góc camera',
    parsed.data.cameraPreset?.position[1] === 2.2 &&
      parsed.data.cameraPreset?.target[2] === 0,
  );
  check('A5. Đủ 2 dụng cụ', parsed.data.instances.length === 2);
  const first = parsed.data.instances[0];
  check(
    'A6. Giữ vị trí + góc xoay món 1',
    first.transform.positionM[0] === 0.2 &&
      first.transform.rotationRad[1] === 1.57,
  );
  check(
    'A7. Giữ trạng thái bền (mực chất lỏng 120 mL)',
    (first.instanceState as { liquidLevelMl?: number }).liquidLevelMl === 120,
  );
  check(
    'A8. Giữ parentZone room-floor của món 2',
    parsed.data.instances[1].parentZone === 'room-floor',
  );
  check('A9. Không món nào bị bỏ qua', parsed.data.skippedInstanceCount === 0);
  const fileObj = JSON.parse(json) as Record<string, unknown>;
  check(
    'A10. File ghi đúng loại + phiên bản',
    fileObj.kind === LAB_SCENE_FILE_KIND &&
      fileObj.version === LAB_SCENE_FILE_VERSION,
  );
}

function testSkipsUnknownAssets(): void {
  console.log('B. Mã dụng cụ lạ thì bỏ qua, không crash:');
  const assetsMap = fakeAssetsMap();
  const scene = fakeScene();
  (scene.instances as unknown[]).push(
    fakeInstance({ instanceId: 'inst-la', assetId: 'OL3D-EQP-KHONG-CO' }),
  );
  const parsed = parseLabSceneFile(serializeLabScene(scene), assetsMap);
  check('B1. Parse vẫn đạt', parsed.ok === true);
  if (!parsed.ok) return;
  check(
    'B2. Chỉ còn 2 món hợp lệ',
    parsed.data.instances.length === 2,
    `n=${parsed.data.instances.length}`,
  );
  check(
    'B3. Báo đúng mã lạ đã bỏ qua',
    parsed.data.skippedAssetIds.includes('OL3D-EQP-KHONG-CO'),
  );
  check(
    'B4. Đếm đúng số món bỏ qua',
    parsed.data.skippedInstanceCount === 1,
    `n=${parsed.data.skippedInstanceCount}`,
  );
}

function testBadFiles(): void {
  console.log('C. File sai định dạng → lỗi tiếng Việt, không crash:');
  const assetsMap = fakeAssetsMap();
  const badJson = parseLabSceneFile('{ không phải json', assetsMap);
  check(
    'C1. JSON hỏng → lỗi',
    badJson.ok === false && badJson.error.includes('JSON'),
  );
  const wrongKind = parseLabSceneFile(
    JSON.stringify({ kind: 'thu-khac', version: 1, instances: [] }),
    assetsMap,
  );
  check(
    'C2. Sai loại file → lỗi',
    wrongKind.ok === false && wrongKind.error.includes('không phải file phòng lab'),
  );
  const wrongVersion = parseLabSceneFile(
    JSON.stringify({
      kind: LAB_SCENE_FILE_KIND,
      version: 99,
      instances: [],
    }),
    assetsMap,
  );
  check(
    'C3. Sai phiên bản → lỗi',
    wrongVersion.ok === false && wrongVersion.error.includes('không phải file phòng lab'),
  );
  const noInstances = parseLabSceneFile(
    JSON.stringify({ kind: LAB_SCENE_FILE_KIND, version: LAB_SCENE_FILE_VERSION }),
    assetsMap,
  );
  check(
    'C4. Thiếu danh sách dụng cụ → lỗi',
    noInstances.ok === false &&
      noInstances.error.includes('thiếu danh sách dụng cụ'),
  );
  const emptyOk = parseLabSceneFile(
    JSON.stringify({
      kind: LAB_SCENE_FILE_KIND,
      version: LAB_SCENE_FILE_VERSION,
      instances: [],
    }),
    assetsMap,
  );
  check(
    'C5. File rỗng hợp lệ (0 món) vẫn mở được',
    emptyOk.ok === true && emptyOk.data.instances.length === 0,
  );
}

function testBadInstances(): void {
  console.log('D. Món hỏng trong file → bỏ qua món đó, giữ món tốt:');
  const assetsMap = fakeAssetsMap();
  const raw: Record<string, unknown> = {
    kind: LAB_SCENE_FILE_KIND,
    version: LAB_SCENE_FILE_VERSION,
    name: 'Phòng lỗi',
    instances: [
      fakeInstance(),
      // Vị trí không hợp lệ (NaN không qua được JSON, dùng chuỗi thay).
      fakeInstance({
        instanceId: 'inst-xau-vi-tri',
        transform: {
          positionM: ['a', 0, 0],
          rotationRad: [0, 0, 0],
          displayScale: [1, 1, 1],
        },
      }),
      // Trùng id với món đầu.
      fakeInstance({ instanceId: 'inst-1' }),
      // parentZone lạ → về bench-main.
      fakeInstance({ instanceId: 'inst-zone-la', parentZone: 'cho-nao-do' }),
      // Thiếu assetVersion → lấy phiên bản hiện tại trong danh mục.
      fakeInstance({ instanceId: 'inst-thieu-ver', assetVersion: '' }),
    ],
  };
  const parsed = parseLabSceneFile(JSON.stringify(raw), assetsMap);
  check('D1. Parse vẫn đạt', parsed.ok === true);
  if (!parsed.ok) return;
  check(
    'D2. Giữ 4 món tốt, bỏ 1 món sai vị trí',
    parsed.data.instances.length === 4,
    `n=${parsed.data.instances.length}`,
  );
  check(
    'D3. Đếm đúng 1 món bỏ qua',
    parsed.data.skippedInstanceCount === 1,
    `n=${parsed.data.skippedInstanceCount}`,
  );
  const ids = parsed.data.instances.map((i) => i.instanceId);
  check(
    'D4. Không còn id trùng nhau',
    new Set(ids).size === ids.length,
    ids.join(','),
  );
  const zoneFixed = parsed.data.instances.find(
    (i) => i.instanceId === 'inst-zone-la',
  );
  check(
    'D5. parentZone lạ → về bench-main',
    zoneFixed?.parentZone === 'bench-main',
  );
  const verFixed = parsed.data.instances.find(
    (i) => i.instanceId === 'inst-thieu-ver',
  );
  check(
    'D6. Thiếu assetVersion → lấy phiên bản danh mục (v3)',
    verFixed?.assetVersion === 'v3',
  );
}

function testCameraPresetInvalid(): void {
  console.log('E. Góc camera hỏng thì giữ góc hiện tại (null), món vẫn nạp:');
  const assetsMap = fakeAssetsMap();
  const raw = {
    kind: LAB_SCENE_FILE_KIND,
    version: LAB_SCENE_FILE_VERSION,
    cameraPreset: { position: [0, 'cao', 0], target: [0, 0, 0] },
    instances: [fakeInstance()],
  };
  const parsed = parseLabSceneFile(JSON.stringify(raw), assetsMap);
  check('E1. Parse vẫn đạt', parsed.ok === true);
  if (!parsed.ok) return;
  check(
    'E2. cameraPreset = null (App giữ góc hiện tại)',
    parsed.data.cameraPreset === null,
  );
  check('E3. Món vẫn nạp đủ', parsed.data.instances.length === 1);
}

function main(): void {
  testRoundTrip();
  testSkipsUnknownAssets();
  testBadFiles();
  testBadInstances();
  testCameraPresetInvalid();
  console.log(`\nluu-mo-phong-lab: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

main();
