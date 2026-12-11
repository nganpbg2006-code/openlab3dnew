/**
 * Test dữ liệu catalog đợt sửa riêng sau Na+H₂O:
 *  (1) bbox lực kế lò xo STB ghi sai trục (chiều cao 0,23 m ghi nhầm vào
 *      depth) — sửa về đúng trục cho cả 3 cỡ 1N / 2,5N / 5N;
 *  (2) 2 safetyNote: nhiệt kế + giá phễu chiết (trước đây thiếu/trống —
 *      câu chữ trong báo cáo cũ thực ra thuộc về bản bán trụ thủy tinh
 *      và kính hiển vi, 2 món đó giữ nguyên).
 * Chạy bằng: npx tsx kiem-thu/du-lieu-stb-luc-ke.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Căn cứ chiều cao đúng 0,23 m: model thật trong
 * src/phong-lab-3d/luc-ke-stb-3d.ts — thân lực kế dài 2,05 units ×
 * 0,09 = 18,45 cm, tổng cả móc = 22,8 cm ≈ 0,23 m. Lực kế cũ
 * spring-dynamometer ghi đúng 0,036×0,230×0,036 làm chuẩn đối chứng.
 *
 * Hệ quả đã kiểm tra ở đây (không sửa code, chỉ dữ liệu):
 *  - Vòng xoay 360°: bán kính = clamp(max(w,d)/2 + 0,04; 0,08; 0,45) —
 *    với bbox mới là 0,08 m (mức kẹp tối thiểu), Y HỆT lực kế cũ nên
 *    vòng không bị thu nhỏ/lệch.
 *  - Nhãn bboxHeight / focus: cao 0,23 m → tâm focus ở giữa thân
 *    (0,115 m), thay vì 0,011 m như dữ liệu sai trước đây.
 *  - Luật tách va chạm (round37): minSep quả cân–lực kế STB nay
 *    ≈ 0,029 m < bán kính bắt dính móc 0,105 m — móc với tới được
 *    ngay cả khi không có nhánh bỏ qua luật tách.
 */

// --- Shim DOM tối thiểu — chỉ dùng trong test Node (giống các test khác). ---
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

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { DYNAMOMETER_HOOK_SNAP_RADIUS_M } from '../src/phong-lab-3d/luc-ke/moc';

let checks = 0;
let failures = 0;
function check(name: string, cond: boolean, detail = ''): void {
  checks++;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures++;
    console.log(`  ✗ FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const STB_SLUGS = [
  'spring-dynamometer-stb-1n',
  'spring-dynamometer-stb-2-5n',
  'spring-dynamometer-stb-5n',
] as const;

/** Bán kính vòng xoay 360° theo đúng công thức trong LabViewport3D. */
function rotationRingRadiusM(width: number, depth: number): number {
  const halfSpan = Math.max(width, depth) / 2;
  return Math.min(0.45, Math.max(0.08, halfSpan + 0.04));
}

// ---------------------------------------------------------------------------
// A. Bbox + dimensions lực kế STB
// ---------------------------------------------------------------------------
function testStbBbox(): void {
  console.log('A. Bbox + dimensions lực kế lò xo STB (1N / 2,5N / 5N):');
  for (const slug of STB_SLUGS) {
    const entry = MOCK_EQUIPMENT_ASSETS.find((a) => a.slug === slug);
    check(`${slug}: có trong catalog`, entry !== undefined);
    if (!entry) continue;
    const bb = entry.geometry.boundingBoxM;
    const dim = entry.geometry.dimensions;
    check(
      `${slug}: boundingBoxM.height ≈ 0,23 m (chiều cao ống đứng)`,
      Math.abs(bb.height - 0.23) < 0.005,
      `height=${bb.height}`,
    );
    check(
      `${slug}: boundingBoxM.depth ≈ 0,022 m (không còn 0,23 m)`,
      Math.abs(bb.depth - 0.022) < 0.002,
      `depth=${bb.depth}`,
    );
    check(
      `${slug}: boundingBoxM.width ≈ 0,024 m`,
      Math.abs(bb.width - 0.024) < 0.002,
      `width=${bb.width}`,
    );
    check(
      `${slug}: dimensions.height = 230 mm, depth = 22 mm, width = 24 mm`,
      dim.height?.value === 230 &&
        dim.depth?.value === 22 &&
        dim.widthOrDiameter?.value === 24,
      `height=${dim.height?.value} depth=${dim.depth?.value} width=${dim.widthOrDiameter?.value}`,
    );
    check(
      `${slug}: bbox khớp model thật (tổng cả móc 22,8 cm ≈ 0,23 m)`,
      bb.height >= 0.22 && bb.height <= 0.24,
      `height=${bb.height}`,
    );
    check(
      `${slug}: vòng xoay 360° = 0,08 m (mức kẹp tối thiểu, như lực kế cũ)`,
      Math.abs(rotationRingRadiusM(bb.width, bb.depth) - 0.08) < 1e-9,
      `ring=${rotationRingRadiusM(bb.width, bb.depth)}`,
    );
    check(
      `${slug}: bboxHeight cho nhãn/focus = 0,23 m (tâm focus 0,115 m)`,
      Math.abs(bb.height * 0.5 - 0.115) < 0.005,
      `focusY=${bb.height * 0.5}`,
    );
  }

  const oldDyn = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.geometry.proceduralArchetype === 'spring-dynamometer',
  );
  check(
    'Đối chứng: lực kế cũ spring-dynamometer không đổi (0,036×0,230×0,036)',
    oldDyn !== undefined &&
      Math.abs(oldDyn.geometry.boundingBoxM.width - 0.036) < 1e-9 &&
      Math.abs(oldDyn.geometry.boundingBoxM.height - 0.23) < 1e-9 &&
      Math.abs(oldDyn.geometry.boundingBoxM.depth - 0.036) < 1e-9,
  );
  if (oldDyn) {
    check(
      'Đối chứng: vòng xoay lực kế cũ cũng = 0,08 m (STB sửa xong khớp lực kế cũ)',
      Math.abs(
        rotationRingRadiusM(
          oldDyn.geometry.boundingBoxM.width,
          oldDyn.geometry.boundingBoxM.depth,
        ) - 0.08,
      ) < 1e-9,
    );
  }

  // Hệ quả luật tách va chạm (round37): minSep nay nhỏ hơn bán kính bắt dính.
  const weight = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.geometry.proceduralArchetype === 'calibration-weight',
  );
  const dynStb = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.geometry.proceduralArchetype === 'spring-dynamometer-stb-1n',
  );
  if (weight && dynStb) {
    const weightR =
      Math.max(weight.geometry.boundingBoxM.width, weight.geometry.boundingBoxM.depth) *
      0.46;
    const stbR =
      Math.max(dynStb.geometry.boundingBoxM.width, dynStb.geometry.boundingBoxM.depth) *
      0.46;
    const minSep = weightR + stbR + 0.008;
    check(
      'Hệ quả: minSep quả cân–lực kế STB ≈ 0,029 m < 0,105 m (móc với tới được)',
      minSep < DYNAMOMETER_HOOK_SNAP_RADIUS_M,
      `minSep=${minSep.toFixed(3)} m, snap=${DYNAMOMETER_HOOK_SNAP_RADIUS_M} m`,
    );
  } else {
    check('Hệ quả: tìm được quả cân chuẩn + lực kế STB 1N để tính minSep', false);
  }
}

// ---------------------------------------------------------------------------
// B. safetyNote nhiệt kế + giá phễu chiết
// ---------------------------------------------------------------------------
function testSafetyNotes(): void {
  console.log('B. safetyNote nhiệt kế + giá phễu chiết:');
  const thermometer = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.slug === 'nhiet-ke-phong-thi-nghiem-110c',
  );
  const funnelStand = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.slug === 'separatory-funnel-stand',
  );
  const microscope = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.slug === 'optical-microscope-chromosome-slide',
  );
  const slab = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.slug === 'semicircular-glass-slab-protractor',
  );

  const thNote = thermometer?.textbookRef?.safetyNote ?? '';
  check('B1. Nhiệt kế có textbookRef + safetyNote', thNote.length > 0);
  check(
    'B2. safetyNote nhiệt kế nói về nhiệt kế (dễ vỡ / giới hạn 110°C)',
    /nhiệt kế/i.test(thNote) && /110 ?°C/.test(thNote),
    thNote,
  );
  check(
    'B3. safetyNote nhiệt kế KHÔNG còn chữ của bản bán trụ thủy tinh',
    !/bản bán trụ|mặt phẳng tâm I|thuỷ tinh quang học|thủy tinh quang học/i.test(thNote),
    thNote,
  );

  const fsNote = funnelStand?.textbookRef?.safetyNote ?? '';
  check('B4. Giá phễu chiết có safetyNote', fsNote.length > 0);
  check(
    'B5. safetyNote giá phễu chiết nói về phễu chiết/khóa vòi',
    /phễu chiết/i.test(fsNote) && /khóa vòi/i.test(fsNote),
    fsNote,
  );
  check(
    'B6. safetyNote giá phễu chiết KHÔNG còn chữ lau dầu vật kính hiển vi',
    !/vật kính 100x|dầu soi|cồn 70/i.test(fsNote),
    fsNote,
  );

  const micNote = microscope?.textbookRef?.safetyNote ?? '';
  check(
    'B7. Kính hiển vi giữ nguyên safetyNote lau dầu vật kính 100x (câu đó là của nó)',
    /vật kính 100x/i.test(micNote) && /dầu soi/i.test(micNote),
    micNote,
  );
  // Bản bán trụ ĐÃ XÓA khỏi catalog theo quyết của Tran (đợt phản hồi mới
  // 04/12, mục 7) nên không còn safetyNote nào của nó để giữ nguyên.
  check(
    'B8. Bản bán trụ đã xóa khỏi catalog (không còn món semicircular-glass-slab-protractor)',
    slab === undefined,
    slab ? `vẫn còn: ${slab.slug}` : '',
  );
}

testStbBbox();
testSafetyNotes();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
