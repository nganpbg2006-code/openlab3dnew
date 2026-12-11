/**
 * Test bỏ panel "Hộp quả nặng & Lỗ treo" (đợt 2026-12-04, việc 4 — Tran
 * 15:24 +07). Chạy bằng: npx tsx kiem-thu/hop-qua-can-bang.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Tran: quả nặng chỉ cần LẤY RA ĐƯỢC và DÙNG ĐƯỢC, không cần hiện thông tin
 * ở dưới. Bỏ tab/panel + 6 thẻ Quả #1–#6 + ô "Đang chọn" + nút "Gắn nhanh
 * vào". Thí nghiệm mô-men lực vẫn làm được NHƯ THỰC TẾ: kéo trực tiếp quả
 * nặng trong 3D thả vào lỗ A/B/O/C trên thanh → mô-men tính đúng; lấy quả
 * xuống được.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  computeSystemPhysics,
  normalizeMomentWeights,
} from '../src/phong-lab-3d/mo-men-luc/vat-ly';
import type { MomentWeightPlacement } from '../src/phong-lab-3d/mo-men-luc/dac-ta';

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

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

function readSrc(rel: string): string {
  // Test chạy từ thư mục gốc repo (npx tsx kiem-thu/...).
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
}

function placement(
  id: string,
  holeId: string | null,
  attached: boolean,
  massKg = 0.1,
): MomentWeightPlacement {
  return {
    id,
    label: `Quả nặng ${id}`,
    massKg,
    holeId,
    isAttached: attached,
    attachedStandInstanceId: attached ? 'stand-1' : null,
    xFromPivotMeters: 0,
    stackIndex: 0,
  };
}

// ---------------------------------------------------------------------------
// A. Panel đã bỏ: không còn tab/thẻ/ô/nút chọn quả trong component
// ---------------------------------------------------------------------------
function testPanelRemoved(): void {
  console.log('A. Panel "Hộp quả nặng & Lỗ treo" đã bỏ khỏi giao diện:');
  const src = readSrc('src/giao-dien/khung-nhin/dieu-khien-mo-men-luc.tsx');
  check('A1. Không còn thẻ "Quả nặng #1..#6"', !src.includes('Quả nặng #'));
  check('A2. Không còn ô "Đang chọn:"', !src.includes('Đang chọn:'));
  check('A3. Không còn nút "Gắn nhanh vào"', !src.includes('Gắn nhanh vào'));
  check(
    'A4. Chỉ còn 2 tab "Bảng thông số" và "Tham số & Camera" (không còn tab hộp quả)',
    src.includes("useState<'table' | 'params'>") && !src.includes("'weights'"),
    'tabs=table|params',
  );
  check(
    'A5. Chữ hướng dẫn tab Bảng không còn nhắc "chọn lỗ ở tab bên cạnh"',
    !src.includes('chọn lỗ ở tab bên cạnh'),
  );
  const viewport = readSrc('src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx');
  check(
    'A6. Đường kéo-thả 3D còn nguyên (momentHoleRefsMap / candidateHoleId)',
    viewport.includes('momentHoleRefsMap') && viewport.includes('candidateHoleId'),
  );
  check(
    'A7. Trạng thái quả đang treo bằng kéo-thả còn nguyên (momentSelectedWeightId)',
    viewport.includes('momentSelectedWeightId'),
  );
}

// ---------------------------------------------------------------------------
// B. Mô-men tính đúng khi treo quả bằng kéo thả 3D (không cần panel)
// ---------------------------------------------------------------------------
function testMomentPhysics(): void {
  console.log('B. Treo quả bằng kéo thả 3D → mô-men tính đúng:');
  // P = m·g = 0,1 × 9,8 = 0,98 N; lỗ A cách trục 0,30 m → M = 0,294 N·m.
  const oneAtA = computeSystemPhysics([placement('W1', 'A', true)]);
  check(
    'B1. 1 quả (0,98 N) treo lỗ A (d = 0,30 m) → M = 0,294 N·m ngược chiều kim đồng hồ',
    approx(oneAtA.netTorqueNm, 0.294, 0.001) &&
      oneAtA.overallDirection === 'CCW' &&
      approx(oneAtA.calculations[0]?.leverArmMeters ?? 0, 0.3, 0.001),
    `M=${oneAtA.netTorqueNm.toFixed(3)}`,
  );
  const oneAtC = computeSystemPhysics([placement('W1', 'C', true)]);
  check(
    'B2. 1 quả treo lỗ C (bên phải trục) → M = 0,294 N·m cùng chiều kim đồng hồ',
    approx(oneAtC.netTorqueNm, -0.294, 0.001) && oneAtC.overallDirection === 'CW',
    `M=${oneAtC.netTorqueNm.toFixed(3)}`,
  );
  const balanced = computeSystemPhysics([
    placement('W1', 'A', true),
    placement('W2', 'C', true),
  ]);
  check(
    'B3. 1 quả lỗ A + 1 quả lỗ C → cân bằng (M tổng = 0)',
    balanced.isBalanced && approx(balanced.netTorqueNm, 0, 0.001),
    `M=${balanced.netTorqueNm.toFixed(4)}`,
  );
  const twoAtB = computeSystemPhysics([
    placement('W1', 'B', true),
    placement('W2', 'B', true),
  ]);
  check(
    'B4. 2 quả chồng lỗ B (d = 0,15 m) → M = 2 × 0,147 = 0,294 N·m',
    approx(twoAtB.netTorqueNm, 0.294, 0.001) && twoAtB.calculations.length === 2,
    `M=${twoAtB.netTorqueNm.toFixed(3)}`,
  );
  const atPivot = computeSystemPhysics([placement('W1', 'O', true)]);
  check(
    'B5. Quả treo đúng trục O (d = 0) → không gây mô-men',
    approx(atPivot.netTorqueNm, 0, 0.001) && atPivot.isBalanced,
  );
  const takenDown = computeSystemPhysics([
    placement('W1', 'A', true),
    placement('W2', 'C', false),
  ]);
  check(
    'B6. Lấy quả xuống (không treo) → không tính mô-men nữa',
    takenDown.calculations.length === 1 && approx(takenDown.netTorqueNm, 0.294, 0.001),
    `items=${takenDown.calculations.length}`,
  );
  const normalized = normalizeMomentWeights([placement('W1', 'A', true)]);
  check(
    'B7. Treo vào lỗ A thì cánh tay đòn suy ra đúng 0,30 m',
    approx(normalized[0]?.xFromPivotMeters ?? 0, -0.3, 0.001),
    `x=${normalized[0]?.xFromPivotMeters}`,
  );
}

async function main(): Promise<void> {
  testPanelRemoved();
  testMomentPhysics();
  console.log(`\nweightBoxPanel: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
