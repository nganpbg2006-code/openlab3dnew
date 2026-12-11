/**
 * Test cảnh báo khí 3 giây (thay chặn đỏ "phải bật tủ hút").
 * Chạy bằng: npx tsx kiem-thu/canh-bao-khi.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Quyết của Tran 13:00 +07 ngày 2026-12-04: mở bình khí thì hiện cảnh báo
 * khí khoảng 3 giây rồi tự tắt, KHÔNG chặn thao tác. Kho dùng chung
 * src/phong-lab-3d/canh-bao-khi.ts; banner mount không điều kiện trong
 * LabViewport3D.
 */

import {
  clearGasWarning,
  GAS_WARNING_DURATION_MS,
  getGasWarningSnapshot,
  showGasWarning,
  subscribeGasWarning,
} from '../src/phong-lab-3d/canh-bao-khi';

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  check('G1. Thời gian hiện cảnh báo khí là 3 giây', GAS_WARNING_DURATION_MS === 3000, `got ${GAS_WARNING_DURATION_MS}`);

  check('G2. Ban đầu không có cảnh báo khí', getGasWarningSnapshot().message === null);

  let notified = 0;
  const unsubscribe = subscribeGasWarning(() => {
    notified += 1;
  });
  showGasWarning('Khí clo (Cl₂) rất độc — tránh hít phải, mở cửa thông gió.');
  check(
    'G3. showGasWarning: hiện ngay nội dung cảnh báo + báo cho subscriber',
    getGasWarningSnapshot().message ===
      'Khí clo (Cl₂) rất độc — tránh hít phải, mở cửa thông gió.' && notified >= 1,
  );

  await sleep(GAS_WARNING_DURATION_MS + 400);
  check(
    'G4. Cảnh báo tự tắt sau 3 giây (không cần bấm gì, không chặn thao tác)',
    getGasWarningSnapshot().message === null,
    `got ${JSON.stringify(getGasWarningSnapshot().message)}`,
  );

  // Gọi lại trong khi đang hiện: thay nội dung + tính lại 3 giây.
  showGasWarning('Khói P₂O₅ còn sót trong bình rất độc — tránh hít phải, mở cửa thông gió.');
  await sleep(2000);
  showGasWarning('Hơi Br₂ rất độc — tránh hít phải, mở cửa thông gió.');
  await sleep(2000);
  check(
    'G5. Gọi lại lúc đang hiện: nội dung mới vẫn hiện sau 2 giây (tính lại 3 giây)',
    getGasWarningSnapshot().message ===
      'Hơi Br₂ rất độc — tránh hít phải, mở cửa thông gió.',
    `got ${JSON.stringify(getGasWarningSnapshot().message)}`,
  );
  await sleep(1400);
  check('G6. Sau lần gọi lại, cảnh báo tắt khi đủ 3 giây kể từ lần gọi cuối', getGasWarningSnapshot().message === null);

  showGasWarning('Khí độc — tránh hít phải, mở cửa thông gió.');
  clearGasWarning();
  check('G7. clearGasWarning: tắt ngay, không chờ hết 3 giây', getGasWarningSnapshot().message === null);
  clearGasWarning();
  check('G8. clearGasWarning khi không có cảnh báo: không lỗi', getGasWarningSnapshot().message === null);

  unsubscribe();
  const notifiedBefore = notified;
  showGasWarning('Khí clo (Cl₂) rất độc — tránh hít phải, mở cửa thông gió.');
  check('G9. Hủy đăng ký: subscriber không còn nhận thông báo', notified === notifiedBefore);
  clearGasWarning();

  console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
  if (failures > 0) {
    process.exit(1);
  }
}

void main();
