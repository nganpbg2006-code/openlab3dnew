/**
 * Test bài mẫu "chỉ đặt dụng cụ" (quyết của Tran 13:00 +07 ngày 2026-12-04).
 * Chạy bằng: npx tsx kiem-thu/chi-dat-mau.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Bấm một bài trong menu "Chạy nhanh thí nghiệm mẫu" thì CHỈ đặt đủ bộ
 * dụng cụ của bài đó lên bàn (còn trống, dùng được thật) — KHÔNG đặt sẵn
 * hóa chất, KHÔNG chạy sẵn phản ứng. Học sinh tự làm bài từ đầu.
 * Kiểm chứng ở tầng logic: placeSampleEquipmentOnBench chỉ gọi addAsset
 * với đúng equipmentAssetIds của bài, không động chạm gì khác.
 */

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  placeSampleEquipmentOnBench,
  SAMPLE_EXPERIMENTS,
} from '../src/phong-lab-3d/hoa-chat/bo-mo-phong-phan-ung';

let checks = 0;
let failures = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const assetById = new Map(MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a]));

function testCatalogCoverage(): void {
  check('S1. Có đúng 9 bài mẫu', SAMPLE_EXPERIMENTS.length === 9, `got ${SAMPLE_EXPERIMENTS.length}`);
  check(
    'S2. Số thứ tự bài mẫu là 1..9, không trùng',
    SAMPLE_EXPERIMENTS.map((s) => s.index).join(',') === '1,2,3,4,5,6,7,8,9',
  );
  let allOk = true;
  let missing = '';
  for (const s of SAMPLE_EXPERIMENTS) {
    if (s.equipmentAssetIds.length === 0) {
      allOk = false;
      missing = `bài ${s.index} không có dụng cụ`;
      break;
    }
    for (const id of s.equipmentAssetIds) {
      const asset = assetById.get(id);
      if (!asset) {
        allOk = false;
        missing = `bài ${s.index}: ${id} không có trong catalog`;
        break;
      }
      if (asset.kind !== 'equipment') {
        allOk = false;
        missing = `bài ${s.index}: ${id} là mẫu vật, không phải dụng cụ dùng được`;
        break;
      }
    }
    if (!allOk) break;
  }
  check('S3. Mọi món trong đủ bộ đều có trong catalog và là dụng cụ thật', allOk, missing);
}

function testPlaceOnly(): void {
  for (const sample of SAMPLE_EXPERIMENTS) {
    const added: string[] = [];
    const placed = placeSampleEquipmentOnBench(sample, (assetId) => {
      added.push(assetId);
    });
    check(
      `S4.${sample.index}. Bài "${sample.title}": chỉ đặt đúng đủ bộ dụng cụ, đúng thứ tự`,
      JSON.stringify(placed) === JSON.stringify(sample.equipmentAssetIds) &&
        JSON.stringify(added) === JSON.stringify(sample.equipmentAssetIds),
      `placed=${JSON.stringify(placed)}`,
    );
    check(
      `S5.${sample.index}. Bài "${sample.title}": có cốc để làm bài`,
      sample.equipmentAssetIds.includes('OL3D-EQP-BKR-0001'),
    );
    check(
      `S6.${sample.index}. Bài "${sample.title}": có muỗng để xúc chất rắn`,
      sample.equipmentAssetIds.includes('OL3D-EQP-SPOON-0001'),
    );
  }
}

function testSpecialCases(): void {
  const znS = SAMPLE_EXPERIMENTS.find((s) => s.reaction === 'zn-s-heated');
  check(
    'S7. Bài Zn + S (cần đun): đủ bộ có đèn cồn để đun thật',
    !!znS && znS.equipmentAssetIds.includes('OL3D-EQP-ALC-0001'),
  );
  const naohWater = SAMPLE_EXPERIMENTS.find((s) => s.reaction === 'naoh-water');
  check(
    'S8. Bài NaOH + H₂O: không còn bình tia đã xóa, vẫn giữ cốc + lọ NaOH',
    !!naohWater &&
      !naohWater.equipmentAssetIds.includes('OL3D-EQP-WSB-0001') &&
      naohWater.equipmentAssetIds.includes('OL3D-EQP-BKR-0001') &&
      naohWater.equipmentAssetIds.includes('OL3D-EQP-CHM-NAOH'),
  );
  // placeSampleEquipmentOnBench là hàm thuần đặt dụng cụ: gọi 2 lần thì
  // đặt 2 lần (không có trạng thái ẩn nào "đã chạy sẵn phản ứng").
  const sample = SAMPLE_EXPERIMENTS[0];
  const added: string[] = [];
  placeSampleEquipmentOnBench(sample, (id) => added.push(id));
  placeSampleEquipmentOnBench(sample, (id) => added.push(id));
  check(
    'S9. Gọi đặt dụng cụ 2 lần: chỉ đặt dụng cụ 2 lần, không chạy sẵn gì thêm',
    added.length === sample.equipmentAssetIds.length * 2,
    `got ${added.length}`,
  );
}

testCatalogCoverage();
testPlaceOnly();
testSpecialCases();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
