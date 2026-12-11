/**
 * Test chống đè nhãn 2D trên bàn thí nghiệm (sửa lỗi Preview 03/12).
 * Chạy bằng: npx tsx kiem-thu/nhan-chong-lap.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * BỐI CẢNH: sau khi đặt bộ Na+H₂O 14 món, các nhãn "Cân điện tử / Vật
 * rắn kim loại / Cốc đong / Bình tia / Lọ phenolphthalein" che nhau, một
 * số nhãn bị cắt ngắn. Cách cũ chỉ so từng cặp một lần với ngưỡng X cố
 * định 118 px rồi đẩy nhãn sau lên 32 px — không giải quyết được chuỗi
 * 3+ nhãn chụm lại. Test khóa lại hành vi mới của
 * resolveProjectedLabelCollisions (src/phong-lab-3d/va-cham-nhan.ts):
 * xếp theo thứ tự ưu tiên, ước lượng hộp theo độ dài chữ, dời từng nấc
 * tới khi hết va chạm, kẹp trong khung viewport.
 */

import {
  estimateProjectedLabelBox,
  resolveProjectedLabelCollisions,
  type LabelCollisionInput,
} from '../src/phong-lab-3d/va-cham-nhan';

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

function label(
  title: string,
  x: number,
  y: number,
  opts: Partial<LabelCollisionInput> = {},
): LabelCollisionInput {
  return { x, y, title, isSelected: false, isDigitalScale: false, ...opts };
}

/** Kiểm tra không có 2 hộp nhãn nào đè nhau (theo cùng cách ước lượng hộp mà resolver dùng). */
function assertNoOverlap(
  name: string,
  inputs: LabelCollisionInput[],
  resolved: { x: number; y: number }[],
  isGuideMode: boolean,
): void {
  const boxes = resolved.map((p, i) => {
    const { w, h } = estimateProjectedLabelBox(inputs[i].title, inputs[i].readoutBadge, isGuideMode);
    return { x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y - h, y1: p.y };
  });
  const overlaps: string[] = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) {
        overlaps.push(`${inputs[i].title} ↔ ${inputs[j].title}`);
      }
    }
  }
  check(name, overlaps.length === 0, overlaps.join('; '));
}

/** Bộ 14 món Na+H₂O chụm giữa bàn (mô phỏng đúng mật độ gây lỗi Preview). */
function naH2OSet(): LabelCollisionInput[] {
  const cx = 640;
  const cy = 420;
  return [
    label('Cân điện tử', cx - 90, cy, { readoutBadge: '0.50 g', isDigitalScale: true }),
    label('Vật rắn kim loại', cx - 40, cy + 8),
    label('Cốc đong', cx + 10, cy - 6),
    label('Bình tia', cx + 55, cy + 4),
    label('Lọ phenolphthalein', cx + 100, cy - 2),
    label('Chậu thủy tinh', cx - 120, cy + 14),
    label('Đĩa Petri', cx - 70, cy - 12),
    label('Dao cắt natri', cx - 10, cy + 16),
    label('Kẹp gắp kim loại', cx + 30, cy - 14),
    label('Đĩa Petri nhỏ', cx + 80, cy + 12),
    label('Giấy quỳ xanh', cx - 100, cy - 4),
    label('Giấy quỳ đỏ', cx - 55, cy + 20),
    label('Giấy pH', cx + 120, cy + 8),
    label('Đèn cồn', cx + 5, cy - 20, { readoutBadge: 'đang cháy' }),
  ];
}

function testNaH2ODensity(): void {
  console.log('A. Mật độ 14 món Na+H₂O chụm giữa bàn (1280×720):');
  const inputs = naH2OSet();
  const resolved = resolveProjectedLabelCollisions(inputs, 1280, 720, false);
  assertNoOverlap('A1. 14 nhãn không còn đè nhau', inputs, resolved, false);
  const moved = resolved.filter((p, i) => p.x !== inputs[i].x || p.y !== inputs[i].y).length;
  check('A2. Resolver thực sự dời nhãn (không giữ nguyên vị trí chồng)', moved >= 8, `moved=${moved}/14`);
  const inside = resolved.every((p, i) => {
    const { w, h } = estimateProjectedLabelBox(inputs[i].title, inputs[i].readoutBadge, false);
    return p.x - w / 2 >= 0 && p.x + w / 2 <= 1280 && p.y - h >= 0 && p.y <= 720;
  });
  check('A3. Mọi nhãn nằm gọn trong khung viewport', inside);
  // Chế độ hướng dẫn: nhãn cao hơn (thêm 2 dòng gợi ý) vẫn không đè nhau.
  const guide = resolveProjectedLabelCollisions(inputs, 1280, 720, true);
  assertNoOverlap('A4. Chế độ hướng dẫn (nhãn cao hơn) cũng không đè nhau', inputs, guide, true);
}

function testPriority(): void {
  console.log('B. Thứ tự ưu tiên:');
  const inputs = [
    label('Cân điện tử', 640, 400, { readoutBadge: '0.50 g', isDigitalScale: true }),
    label('Vật rắn kim loại', 900, 405, { isSelected: true }),
    label('Cốc đong', 645, 402),
    label('Bình tia', 635, 398),
  ];
  const resolved = resolveProjectedLabelCollisions(inputs, 1280, 720, false);
  check(
    'B1. Nhãn đang chọn giữ nguyên vị trí chiếu (ưu tiên cao nhất)',
    resolved[1].x === 900 && resolved[1].y === 405,
    `got=(${resolved[1].x}, ${resolved[1].y})`,
  );
  check(
    'B2. Nhãn có màn hình số (cân) giữ nguyên khi không đè nhãn đang chọn',
    resolved[0].x === 640 && resolved[0].y === 400,
    `got=(${resolved[0].x}, ${resolved[0].y})`,
  );
  assertNoOverlap('B3. Các nhãn còn lại dời đi, không đè nhau', inputs, resolved, false);
  // Nhãn dài: hộp ước lượng kẹp ở 240 px (tiêu đề 26 ký tự trở lên hoặc
  // hàng số đo dài), không tràn mép ngang.
  const long = [label('Lọ phenolphthalein 1% trong ethanol', 40, 300, { readoutBadge: 'pH 8,2–10,0 · dung dịch cồn 96% · dễ cháy' })];
  const longResolved = resolveProjectedLabelCollisions(long, 1280, 720, false);
  const { w } = estimateProjectedLabelBox(long[0].title, long[0].readoutBadge, false);
  check(
    'B4. Nhãn dài bị kẹp hộp 240 px và không tràn mép trái',
    w === 240 && longResolved[0].x - w / 2 >= 0,
    `w=${w} x=${longResolved[0].x}`,
  );
}

function testSparse(): void {
  console.log('C. Bàn thưa (không chồng thì không dời):');
  const inputs = [
    label('Cân điện tử', 200, 400, { readoutBadge: '0.50 g', isDigitalScale: true }),
    label('Đèn cồn', 900, 300),
    label('Chậu thủy tinh', 640, 600),
  ];
  const resolved = resolveProjectedLabelCollisions(inputs, 1280, 720, false);
  const unchanged = resolved.every((p, i) => p.x === inputs[i].x && p.y === inputs[i].y);
  check('C1. Nhãn đã tách nhau giữ nguyên vị trí', unchanged);
}

testNaH2ODensity();
testPriority();
testSparse();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
