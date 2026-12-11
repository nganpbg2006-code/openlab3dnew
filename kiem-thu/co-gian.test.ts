/**
 * Test chất lượng render tự điều chỉnh theo thiết bị + hằng số responsive.
 * Chạy bằng: npx tsx kiem-thu/co-gian.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Yêu cầu của Tran 14:07–14:08 +07 ngày 2026-12-04: app phải chạy tốt
 * trên điện thoại/máy tính bảng/laptop — giao diện co giãn mọi kích cỡ
 * màn hình (360/390/430 px, dọc + ngang), nút đủ to để bấm bằng ngón tay,
 * giữ mượt 60 FPS cả trên máy yếu (tự hạ độ phân giải render / tắt bóng
 * đổ khi khung hình chậm).
 */

import {
  createQualityGovernor,
  getDeviceQualityTier,
  GOVERNOR_FAST_FRAME_MS,
  GOVERNOR_SLOW_FRAME_MS,
  MIN_TOUCH_TARGET_PX,
  PHONE_BREAKPOINT_PX,
  PIXEL_RATIO_STEPS,
  QUALITY_MAX_PIXEL_RATIO,
  TABLET_BREAKPOINT_PX,
} from '../src/phong-lab-3d/thich-ung-chat-luong';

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

function testTiers(): void {
  check(
    'R1. Render phần mềm (software GL): mức thấp',
    getDeviceQualityTier({ isSoftwareGl: true, isCoarsePointer: false, screenWidth: 1920 }) === 'low',
  );
  check(
    'R2. Điện thoại cảm ứng màn nhỏ (390 px): bắt đầu ở mức trung bình để giữ 60 FPS',
    getDeviceQualityTier({ isSoftwareGl: false, isCoarsePointer: true, screenWidth: 390 }) === 'medium',
  );
  check(
    'R3. Điện thoại cảm ứng màn nhỏ 360 px: mức trung bình',
    getDeviceQualityTier({ isSoftwareGl: false, isCoarsePointer: true, screenWidth: 360 }) === 'medium',
  );
  check(
    'R4. Máy tính bảng cảm ứng màn 820 px: mức cao (không bị giới hạn bởi màn nhỏ)',
    getDeviceQualityTier({ isSoftwareGl: false, isCoarsePointer: true, screenWidth: 820 }) === 'high',
  );
  check(
    'R5. Máy yếu (4 CPU): mức thấp',
    getDeviceQualityTier({ isSoftwareGl: false, isCoarsePointer: false, hardwareConcurrency: 4, screenWidth: 1440 }) === 'low',
  );
  check(
    'R6. Máy ít RAM (4 GB): mức thấp',
    getDeviceQualityTier({ isSoftwareGl: false, isCoarsePointer: false, deviceMemory: 4, screenWidth: 1440 }) === 'low',
  );
  check(
    'R7. Laptop/desktop mạnh: mức cao',
    getDeviceQualityTier({ isSoftwareGl: false, isCoarsePointer: false, hardwareConcurrency: 8, deviceMemory: 8, screenWidth: 1440 }) === 'high',
  );
  check(
    'R8. Trần pixelRatio: thấp 1.25, trung bình 1.5, cao 2',
    QUALITY_MAX_PIXEL_RATIO.low === 1.25 && QUALITY_MAX_PIXEL_RATIO.medium === 1.5 && QUALITY_MAX_PIXEL_RATIO.high === 2,
  );
  check(
    'R9. Các nấc pixelRatio của governor đi từ cao xuống thấp: 2 → 1.5 → 1.25 → 1',
    JSON.stringify([...PIXEL_RATIO_STEPS]) === '[2,1.5,1.25,1]',
  );
}

function feedFrames(
  governor: ReturnType<typeof createQualityGovernor>,
  frameMs: number,
  count: number,
  startMs: number,
): ('down' | 'up' | null)[] {
  const actions: ('down' | 'up' | null)[] = [];
  for (let i = 0; i < count; i++) {
    actions.push(governor.observeFrame(frameMs, startMs + i * frameMs));
  }
  return actions;
}

function testGovernor(): void {
  // Máy chậm (khung hình 30 ms ~ 33 FPS): hạ dần 2 → 1.5 → 1.25 → 1 rồi tắt bóng đổ.
  const slow = createQualityGovernor(2);
  check('R10. Governor bắt đầu ở nấc cao nhất (pixelRatio 2)', slow.currentPixelRatio() === 2);
  const slowActions = feedFrames(slow, 30, 400, 0);
  const downs = slowActions.filter((a) => a === 'down').length;
  check('R11. Khung hình chậm liên tục: governor hạ chất lượng nhiều lần', downs >= 3, `got ${downs} lần hạ`);
  check('R12. Sau nhiều khung hình chậm: pixelRatio về 1 và bóng đổ tắt', slow.currentPixelRatio() === 1 && slow.shadowsOff());

  // Máy nhanh (khung hình 10 ms ~ 100 FPS): giữ nguyên mức cao, không hạ.
  const fast = createQualityGovernor(2);
  const fastActions = feedFrames(fast, 10, 200, 0);
  check(
    'R13. Khung hình nhanh: governor không hạ chất lượng',
    fastActions.filter((a) => a === 'down').length === 0 && fast.currentPixelRatio() === 2 && !fast.shadowsOff(),
  );

  // Máy chậm rồi nhanh trở lại: tăng dần lại (cần 3 cửa sổ nhanh liên tiếp).
  const recover = createQualityGovernor(2);
  feedFrames(recover, 30, 400, 0);
  check('R14. Máy chậm: đã hạ xuống nấc thấp', recover.currentPixelRatio() === 1);
  const upActions = feedFrames(recover, 10, 700, 100000);
  const ups = upActions.filter((a) => a === 'up').length;
  check('R15. Máy nhanh trở lại: governor tăng chất lượng lại', ups >= 1, `got ${ups} lần tăng`);
  check('R16. Sau khi nhanh trở lại: bóng đổ bật lại', !recover.shadowsOff());

  // Khung hình ở mức vừa (20 ms ~ 50 FPS): không hạ cũng không tăng.
  const mid = createQualityGovernor(2);
  const midActions = feedFrames(mid, 20, 200, 0);
  check(
    'R17. Khung hình vừa (20 ms): governor đứng yên',
    midActions.filter((a) => a !== null).length === 0 && mid.currentPixelRatio() === 2,
  );

  check('R18. Ngưỡng chậm là 24 ms (~dưới 42 FPS)', GOVERNOR_SLOW_FRAME_MS === 24);
  check('R19. Ngưỡng nhanh là 14 ms (~trên 70 FPS)', GOVERNOR_FAST_FRAME_MS === 14);
}

function testTouchAndBreakpoints(): void {
  check('R20. Nút bấm tối thiểu 40 px để bấm bằng ngón tay', MIN_TOUCH_TARGET_PX === 40);
  check('R21. Ngưỡng điện thoại là 768 px', PHONE_BREAKPOINT_PX === 768);
  check('R22. Ngưỡng máy tính bảng là 1200 px', TABLET_BREAKPOINT_PX === 1200);
  // Mọi kích cỡ điện thoại Tran nêu (360/390/430 px) đều dưới ngưỡng 768.
  check(
    'R23. Điện thoại 360/390/430 px đều được tính là điện thoại',
    [360, 390, 430].every((w) => w < PHONE_BREAKPOINT_PX),
  );
}

testTiers();
testGovernor();
testTouchAndBreakpoints();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
