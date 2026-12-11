/**
 * Kiểm thử tích hợp Bảng Dãy Hoạt Động Hóa Học 3D treo tường sau bên trái bảng xanh:
 * Chạy bằng: npx tsx kiem-thu/day-hoat-dong.test.ts
 */

import {
  ACTIVITY_GROUPS,
  MNEMONIC_TOKENS,
  predictReaction,
  REACTIVITY_ELEMENTS,
} from '../src/phong-lab-3d/day-hoat-dong/du-lieu-day-hoat-dong';
import {
  BOARD_CANVAS_HEIGHT,
  BOARD_CANVAS_WIDTH,
  getBoardHitRegions,
  hitTestBoardUV,
} from '../src/phong-lab-3d/day-hoat-dong/van-day-hoat-dong';
import {
  REACTIVITY_BOARD_H,
  REACTIVITY_BOARD_W,
  REACTIVITY_WALL_POS_X,
  REACTIVITY_WALL_POS_Y,
  REACTIVITY_WALL_POS_Z,
} from '../src/phong-lab-3d/day-hoat-dong/tuong-day-hoat-dong-3d';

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

function main(): void {
  console.log('1. Kiểm tra dữ liệu Dãy hoạt động hóa học KHTN 9:');
  check(
    'Có đúng 12 nguyên tố theo thứ tự K -> Au',
    REACTIVITY_ELEMENTS.map((e) => e.id).join(',') ===
      'K,Na,Ca,Mg,Al,Zn,Fe,Pb,H,Cu,Ag,Au',
  );
  check('Có đúng 3 nhóm hoạt động (strong, medium, weak)', ACTIVITY_GROUPS.length === 3);
  check(
    'Câu mẹo nhớ nhanh đủ 12 ánh xạ nguyên tố',
    MNEMONIC_TOKENS.filter((t) => t.elementId !== null).length === 12,
  );
  check(
    'Dự đoán phản ứng Fe + CuSO4 đúng có phản ứng',
    predictReaction('Fe', 'cuso4').reacts === true,
  );
  check(
    'Dự đoán phản ứng Cu + HCl đúng không phản ứng',
    predictReaction('Cu', 'acid').reacts === false,
  );

  console.log('2. Kiểm tra UV hit-testing trên mặt bảng:');
  const regions = getBoardHitRegions();
  check('Có 12 vùng thẻ + 3 vùng nhóm = 15 vùng tương tác', regions.length === 15);
  for (const reg of regions) {
    const u = (reg.x + reg.w / 2) / BOARD_CANVAS_WIDTH;
    const v = 1 - (reg.y + reg.h / 2) / BOARD_CANVAS_HEIGHT;
    const hit = hitTestBoardUV(u, v);
    check(
      `UV center của ${reg.kind}:${reg.id} trúng chính xác`,
      hit?.kind === reg.kind && hit?.id === reg.id,
      `got ${hit?.kind}:${hit?.id}`,
    );
  }

  console.log('3. Kiểm tra vị trí treo tường sau bên trái bảng xanh:');
  const leftEdgeX = REACTIVITY_WALL_POS_X - REACTIVITY_BOARD_W / 2;
  const rightEdgeX = REACTIVITY_WALL_POS_X + REACTIVITY_BOARD_W / 2;
  const blackboardLeftX = -2.4;
  const roomLeftWallX = -6.95;
  check(
    `Mép phải bảng (${rightEdgeX.toFixed(2)}m) nằm bên trái bảng xanh (${blackboardLeftX}m) và không đè lên bảng xanh`,
    rightEdgeX < blackboardLeftX - 0.25,
  );
  check(
    `Mép trái bảng (${leftEdgeX.toFixed(2)}m) cách góc tường trái (${roomLeftWallX}m) an toàn`,
    leftEdgeX > roomLeftWallX + 0.25,
  );
  check(
    `Tâm Y (${REACTIVITY_WALL_POS_Y}m) ngang hàng bảng xanh, chiều cao ${REACTIVITY_BOARD_H}m, Z=${REACTIVITY_WALL_POS_Z}m sát tường sau`,
    REACTIVITY_WALL_POS_Y === 2.0 && REACTIVITY_WALL_POS_Z > -3.75 && REACTIVITY_WALL_POS_Z < -3.6,
  );

  console.log(`\ndayHoatDong: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) process.exitCode = 1;
}

main();
