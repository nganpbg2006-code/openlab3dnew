/**
 * Test đồng hồ bấm giờ giữ nguyên thời gian khi chuyển chế độ
 * (lỗi phụ Preview vòng cuối 05/12/2026): chuyển chế độ học sinh/quản
 * trị unmount toàn bộ viewport, đồng hồ dựng lại và về 00:00 vì thời
 * gian chạy chỉ sống trong runtime (đột biến trực tiếp) mà không ghi
 * bền vào instanceState.
 *
 * Sửa: vòng lặp khung hình ghi bền timerElapsedSec vào instanceState
 * mỗi khi lệch ≥ 1 s (khung-nhin-phong-lab-3d.tsx, sau lời gọi
 * stepDigitalTimerWorld); khi viewport dựng lại,
 * syncDigitalTimerFromInstanceState khôi phục elapsedTime từ đó.
 *
 * Test này khóa nửa khôi phục: sync phải đặt lại đúng elapsedTime từ
 * instanceState (kể cả khi runtime đang ở 0 sau khi dựng lại).
 *
 * Chạy bằng: npx tsx kiem-thu/dong-ho-bam-gio-giu-thoi-gian.test.ts
 */

import * as THREE from 'three';
import {
  buildDigitalTimerMc964Model,
  getDigitalTimerRuntime,
  syncDigitalTimerFromInstanceState,
} from '../src/phong-lab-3d/dong-ho-bam-gio-so-3d';

/** Giả lập document tối thiểu để build model 3D (nhãn canvas) trong Node. */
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

function main(): void {
  console.log('Đồng hồ bấm giờ — khôi phục thời gian từ instanceState:');
  const group = buildDigitalTimerMc964Model();
  const rt = getDigitalTimerRuntime(group);
  check('A1. Model đồng hồ có runtime', rt !== null);
  if (!rt) {
    console.log(`\n${checks - failures}/${checks} kiểm tra đạt.`);
    process.exit(1);
  }

  check(
    'A2. Runtime mới dựng có elapsedTime = 0 (mô phỏng viewport dựng lại sau khi chuyển chế độ)',
    rt.elapsedTime === 0,
    `elapsedTime=${rt.elapsedTime}`,
  );

  // Ghi bền đã xảy ra trước khi chuyển chế độ: instanceState giữ 42,5 s.
  syncDigitalTimerFromInstanceState(group, {
    timerElapsedSec: 42.5,
    timerRunning: true,
  } as Parameters<typeof syncDigitalTimerFromInstanceState>[1]);
  check(
    'A3. Khôi phục từ instanceState → elapsedTime = 42,5 s (không về 00:00)',
    rt.elapsedTime === 42.5,
    `elapsedTime=${rt.elapsedTime}`,
  );
  check(
    'A4. Trạng thái đang chạy cũng được khôi phục (timerRunning = true)',
    rt.timerRunning === true,
  );

  // Không có timerElapsedSec trong state thì không đụng tới elapsedTime.
  rt.elapsedTime = 10;
  syncDigitalTimerFromInstanceState(group, {
    timerRunning: false,
  } as Parameters<typeof syncDigitalTimerFromInstanceState>[1]);
  check(
    'A5. State không có timerElapsedSec → elapsedTime giữ nguyên 10 s',
    rt.elapsedTime === 10,
    `elapsedTime=${rt.elapsedTime}`,
  );

  // Giá trị âm/vô cực không làm hỏng runtime.
  syncDigitalTimerFromInstanceState(group, {
    timerElapsedSec: -5,
  } as Parameters<typeof syncDigitalTimerFromInstanceState>[1]);
  check(
    'A6. timerElapsedSec âm → kẹp về 0, không âm',
    rt.elapsedTime === 0,
    `elapsedTime=${rt.elapsedTime}`,
  );

  console.log(`\n${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) process.exit(1);
}

main();
