/**
 * Test bộ Giấy chỉ thị pH vạn năng (pH 1–14).
 * Chạy bằng: npx tsx kiem-thu/giay-ph.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 2 tầng:
 *  A. Test thuần logic: phPaperEngine — tính pH từ THÀNH PHẦN dung dịch
 *     (số mol đương lượng acid/base/Cu²⁺/Br₂, trừ acid bị Zn/CaCO₃ tiêu
 *     thụ, bẫy OH⁻ bởi Cu²⁺/Br₂), bảng màu chuẩn 1–14, cơ chế so màu.
 *  B. Test tích hợp qua model thật: PhPaper3D (tập giấy gập đôi có bản lề,
 *     mẩu giấy rời loang màu 0,8 s, Br₂ tẩy trắng) + catalog
 *     OL3D-EQP-PHP-0001/0002 + buildProceduralEquipmentGroup.
 */

import * as THREE from 'three';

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

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  PH_PAPER_STRIP_COUNT,
  applyPhPaperBookletState,
  buildPhPaperBookletModel,
  buildPhPaperStripModel,
  computePhStripDipPose,
  phChartCellLocalPosition,
  stepPhPaperBookletAnimation,
  stepPhPaperStripAnimation,
} from '../src/phong-lab-3d/3d-giay-ph';
import {
  PH_BLEACHED_HEX,
  PH_CHART_CELLS,
  PH_STRIP_YELLOW_HEX,
  classifyPh,
  measurePipetteLiquid,
  measureSolutionPh,
  phToChartColor,
  phToNearestCell,
  pourEquivalents,
} from '../src/phong-lab-3d/giay-ph/dong-co';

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

function fakeInstance(state: Record<string, unknown>): SceneInstance {
  return {
    instanceId: 'test-ph-paper',
    instanceState: state,
  } as unknown as SceneInstance;
}

function tipHex(strip: THREE.Group): string {
  const tip = strip.getObjectByName('ph_strip_tip') as THREE.Mesh;
  return `#${(tip.material as THREE.MeshBasicMaterial).color
    .getHexString()
    .toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// A. Logic thuần: tính pH từ thành phần dung dịch + bảng màu chuẩn
// ---------------------------------------------------------------------------
function testPhEngine(): void {
  console.log('A. Tính pH từ thành phần dung dịch (phPaperEngine):');

  // Acid mạnh 1 M → pH ≈ 1 (thang giấy bắt đầu từ 1).
  const hcl = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 30,
    acidMmol: 30,
  });
  check('A1. HCl 1 M (30 mL, 30 mmol H⁺) → pH ≈ 1, đỏ cam #D9531E, ô 1, Acid', hcl.ph === 1 && hcl.colorHex === '#D9531E' && hcl.nearestCell === 1 && hcl.env === 'acid' && hcl.phLabel === 'pH ≈ 1', `ph=${hcl.ph} color=${hcl.colorHex} cell=${hcl.nearestCell}`);

  const h2so4 = measureSolutionPh({
    liquid: 'h2so4',
    liquidMl: 30,
    acidMmol: 60,
  });
  check('A2. H₂SO₄ 1 M (30 mL, 60 mmol H⁺ — 2 đương lượng) → pH ≈ 1, ô 1, Acid', h2so4.ph === 1 && h2so4.nearestCell === 1 && h2so4.env === 'acid', `ph=${h2so4.ph}`);

  // CuSO₄ 10% → pH ≈ 4–5 (thủy phân Cu²⁺).
  const cuso4 = measureSolutionPh({
    liquid: 'cuso4',
    liquidMl: 30,
    cuMmol: 20.7,
  });
  check('A3. CuSO₄ 10% (30 mL) → pH ≈ 4,5, cam vàng, ô 4–5, Acid yếu', approx(cuso4.ph, 4.5) && (cuso4.nearestCell === 4 || cuso4.nearestCell === 5) && cuso4.env === 'acid', `ph=${cuso4.ph} cell=${cuso4.nearestCell}`);

  // Nước cất → pH = 7.
  const water = measureSolutionPh({ liquid: 'water', liquidMl: 30 });
  check('A4. Nước cất → pH = 7, vàng ô-liu #C4A819, ô 7, Trung tính', water.ph === 7 && water.colorHex === '#C4A819' && water.nearestCell === 7 && water.env === 'neutral' && water.phLabel === 'pH = 7', `ph=${water.ph} color=${water.colorHex}`);

  // NaOH dung dịch 0,1 M → pH 13; NaOH rắn hòa tan → pH ≈ 14.
  const naohLiq = measureSolutionPh({
    liquid: 'naoh',
    liquidMl: 30,
    baseMmol: 3,
  });
  check('A5. NaOH 0,1 M (30 mL, 3 mmol OH⁻) → pH 13, ô 13, Base mạnh', naohLiq.ph === 13 && naohLiq.nearestCell === 13 && naohLiq.env === 'base', `ph=${naohLiq.ph}`);

  const naohSolid = measureSolutionPh({
    liquid: 'water',
    liquidMl: 30,
    baseMmol: 125,
  });
  check('A6. NaOH rắn 5 g tan trong 30 mL nước (125 mmol OH⁻) → pH ≈ 14, tím đậm #331B36, ô 14', naohSolid.ph === 14 && naohSolid.colorHex === '#331B36' && naohSolid.nearestCell === 14 && naohSolid.phLabel === 'pH ≈ 14', `ph=${naohSolid.ph} color=${naohSolid.colorHex}`);

  // Trung hòa vừa đủ → pH = 7; dư base → kiềm; dư acid → acid.
  const neutral = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 330,
    acidMmol: 30,
    baseMmol: 30,
    liquidReaction: 'naoh-hcl',
  });
  check('A7. Trung hòa vừa đủ: 30 mmol H⁺ + 30 mmol OH⁻ → pH = 7', neutral.ph === 7 && neutral.env === 'neutral', `ph=${neutral.ph}`);

  const excessBase = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 430,
    acidMmol: 30,
    baseMmol: 40,
    liquidReaction: 'naoh-hcl',
  });
  check('A8. Dư base: 30 mmol H⁺ + 40 mmol OH⁻ (430 mL) → pH ≈ 12,4, ô 12, Base', approx(excessBase.ph, 12.37, 0.05) && excessBase.nearestCell === 12 && excessBase.env === 'base', `ph=${excessBase.ph.toFixed(2)}`);

  const excessAcid = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 130,
    acidMmol: 30,
    baseMmol: 10,
    liquidReaction: 'naoh-hcl',
  });
  check('A9. Dư acid: 30 mmol H⁺ + 10 mmol OH⁻ (130 mL) → pH ≈ 1 (kẹp thang), Acid', excessAcid.ph === 1 && excessAcid.env === 'acid', `ph=${excessAcid.ph}`);

  // Br₂: pH ≈ 3,5 + tẩy màu; NaOH khử hết Br₂ thì hết tẩy màu.
  const br2 = measureSolutionPh({
    liquid: 'br2',
    liquidMl: 30,
    br2Mmol: 6.3,
  });
  check('A10. Nước Br₂ 1 M (30 mL) → pH ≈ 3,5 + tẩy màu (bleaching)', approx(br2.ph, 3.5) && br2.bleaching === true && br2.env === 'acid', `ph=${br2.ph} bleach=${br2.bleaching}`);

  const br2Neutralized = measureSolutionPh({
    liquid: 'br2',
    liquidMl: 230,
    br2Mmol: 6.3,
    baseMmol: 20,
  });
  check('A11. Br₂ + dư NaOH (2NaOH + Br₂ → NaBr + NaBrO): Br₂ hết → không tẩy màu, pH ≈ 12,5', br2Neutralized.bleaching === false && approx(br2Neutralized.ph, 12.5, 0.05) && br2Neutralized.env === 'base', `ph=${br2Neutralized.ph.toFixed(2)} bleach=${br2Neutralized.bleaching}`);

  // Cu²⁺ bẫy OH⁻: NaOH ít vào CuSO₄ → OH⁻ hết thành Cu(OH)₂↓, pH vẫn 4,5.
  const cuTrap = measureSolutionPh({
    liquid: 'cuso4',
    liquidMl: 40,
    cuMmol: 20.7,
    baseMmol: 1,
  });
  check('A12. CuSO₄ + ít NaOH: OH⁻ bị Cu²⁺ bẫy hết (Cu(OH)₂↓) → pH vẫn ≈ 4,5, không về 7', approx(cuTrap.ph, 4.5) && cuTrap.env === 'acid', `ph=${cuTrap.ph}`);

  // Zn tiêu thụ acid: gần hết → ZnCl₂ thủy phân pH ≈ 5; CaCO₃ hết acid → pH 7.
  const znDone = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 30,
    acidMmol: 30,
    gasReaction: 'zn-hcl',
    reactionProgress: 1,
    solidReactedG: 0.98,
    solidType: 'zn',
  });
  check('A13. Zn + HCl phản ứng gần xong (0,98 g Zn đã tan, hết H⁺) → ZnCl₂ thủy phân, pH ≈ 5', approx(znDone.ph, 5) && znDone.env === 'acid', `ph=${znDone.ph}`);

  const znMid = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 30,
    acidMmol: 30,
    gasReaction: 'zn-hcl',
    reactionProgress: 0.3,
    solidReactedG: 0.3,
    solidType: 'zn',
  });
  check('A14. Zn + HCl đang phản ứng (mới tan 0,3 g Zn) → acid còn nhiều, pH ≈ 1', znMid.ph === 1 && znMid.env === 'acid', `ph=${znMid.ph}`);

  const caco3Done = measureSolutionPh({
    liquid: 'hcl',
    liquidMl: 30,
    acidMmol: 30,
    gasReaction: 'caco3-hcl',
    reactionProgress: 1,
    solidReactedG: 1.5,
    solidType: 'caco3',
  });
  check('A15. CaCO₃ + HCl phản ứng xong (1,5 g CaCO₃ đã tan, hết H⁺) → CaCl₂ trung tính, pH = 7', caco3Done.ph === 7 && caco3Done.env === 'neutral', `ph=${caco3Done.ph}`);

  // Fallback khi chưa có số mol theo dõi (bình đặt mẫu cũ): suy từ dung dịch.
  const fallbackHcl = measureSolutionPh({ liquid: 'hcl', liquidMl: 30 });
  check('A16. Fallback: bình chỉ có liquidSubstance hcl (không có số mol) → pH ≈ 1', fallbackHcl.ph === 1, `ph=${fallbackHcl.ph}`);
  const fallbackAgno3 = measureSolutionPh({ liquid: 'agno3', liquidMl: 30 });
  check('A17. Fallback: AgNO₃ 0,1 M → pH ≈ 5,5 (thủy phân rất nhẹ)', approx(fallbackAgno3.ph, 5.5), `ph=${fallbackAgno3.ph}`);

  // Đương lượng mol khi rót (mmol / mL).
  check('A18. pourEquivalents: HCl 1, H₂SO₄ 2, NaOH 0,1, CuSO₄ 0,69, Br₂ 0,21 mmol/mL', approx(pourEquivalents('hcl', 20).acid, 20) && approx(pourEquivalents('h2so4', 20).acid, 40) && approx(pourEquivalents('naoh', 20).base, 2) && approx(pourEquivalents('cuso4', 20).cu, 13.8) && approx(pourEquivalents('br2', 20).br2, 4.2));

  // Bảng màu chuẩn + phân loại.
  check('A19. Bảng chuẩn có đủ 14 ô đúng mã hex ảnh mẫu (pH 1 #D9531E, pH 7 #C4A819, pH 14 #331B36)', PH_CHART_CELLS.length === 14 && PH_CHART_CELLS[0].hex === '#D9531E' && PH_CHART_CELLS[6].hex === '#C4A819' && PH_CHART_CELLS[13].hex === '#331B36');
  check('A20. phToChartColor: pH 1 → #D9531E, pH 7 → #C4A819, pH 14 → #331B36; pH 4,5 nội suy giữa ô 4 và ô 5', phToChartColor(1) === '#D9531E' && phToChartColor(7) === '#C4A819' && phToChartColor(14) === '#331B36' && phToChartColor(4.5) !== '#EB8C1E' && phToChartColor(4.5) !== '#F5B041');
  check('A21. phToNearestCell: 1 → 1, 7 → 7, 13,6 → 14, 0,4 → 1 (kẹp thang)', phToNearestCell(1) === 1 && phToNearestCell(7) === 7 && phToNearestCell(13.6) === 14 && phToNearestCell(0.4) === 1);
  check('A22. classifyPh: 3 → Acid, 7 → Trung tính, 12 → Base/Kiềm', classifyPh(3).env === 'acid' && classifyPh(7).env === 'neutral' && classifyPh(12).env === 'base');
  check('A23. Màu tẩy trắng của Br₂ là trắng ngà #F5F0DC, giấy chưa dùng vàng #FACC15', PH_BLEACHED_HEX === '#F5F0DC' && PH_STRIP_YELLOW_HEX === '#FACC15');

  // Đo từ pipette (dung dịch tinh khiết).
  const pipHcl = measurePipetteLiquid('hcl', 5);
  check('A24. Pipette HCl 1 M (5 mL) → pH ≈ 1', pipHcl.ph === 1 && pipHcl.env === 'acid');
  const pipNaoh = measurePipetteLiquid('naoh', 5);
  check('A25. Pipette NaOH 0,1 M (5 mL) → pH 13', pipNaoh.ph === 13 && pipNaoh.env === 'base');
}

// ---------------------------------------------------------------------------
// B. Tích hợp qua model thật
// ---------------------------------------------------------------------------
function testIntegration(): void {
  console.log('B. Model 3D + catalog + animation giấy pH:');
  const bookletAsset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-PHP-0001',
  );
  const stripAsset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-PHP-0002',
  );
  check('B1. Catalog có tập giấy pH (OL3D-EQP-PHP-0001, archetype ph-paper-booklet)', bookletAsset?.geometry.proceduralArchetype === 'ph-paper-booklet', `arch=${bookletAsset?.geometry.proceduralArchetype}`);
  check('B2. Catalog có mẩu giấy pH rời (OL3D-EQP-PHP-0002, archetype ph-paper-strip)', stripAsset?.geometry.proceduralArchetype === 'ph-paper-strip', `arch=${stripAsset?.geometry.proceduralArchetype}`);
  check('B3. Catalog có đúng 97 mục (84 thiết bị + 13 mẫu vật)', MOCK_EQUIPMENT_ASSETS.length === 97 && MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 84, `count=${MOCK_EQUIPMENT_ASSETS.length}`);
  check('B4. Lọ NaOH rắn và lọ H₂SO₄ cũ vẫn còn trong catalog (không bị thay thế)', MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-NAOH') && MOCK_EQUIPMENT_ASSETS.some((a) => a.assetId === 'OL3D-EQP-CHM-H2SO4'));

  // Tập giấy: đủ 6 mẩu, có bảng màu + ghim bạc + khung khoanh sáng (ẩn).
  const booklet = buildPhPaperBookletModel();
  check('B5. buildPhPaperBookletModel dựng tập giấy (root ph-paper-booklet, trang trái bản lề, bảng màu, ghim bạc)', booklet.getObjectByName('ph-paper-booklet') !== undefined && booklet.getObjectByName('ph_booklet_left_page') !== undefined && booklet.getObjectByName('ph_booklet_chart') !== undefined && booklet.getObjectByName('ph_booklet_staple') !== undefined);
  const strips = Array.from({ length: PH_PAPER_STRIP_COUNT }, (_, i) =>
    booklet.getObjectByName(`ph_booklet_strip_${i}`),
  );
  check(`B6. Tập giấy có đủ ${PH_PAPER_STRIP_COUNT} mẩu giấy vàng (xấp giấy)`, strips.every((s) => s !== undefined));
  const hl = booklet.getObjectByName('ph_chart_highlight');
  check('B7. Khung khoanh sáng ô pH có sẵn nhưng ẩn mặc định', hl !== undefined && hl.visible === false);

  // Đồng bộ trạng thái: còn 3 mẩu → 3 mẩu sau ẩn; khoanh sáng ô 7.
  applyPhPaperBookletState(
    booklet,
    fakeInstance({ phStripsLeft: 3, phMatchCell: 7, phMatchHighlight: true }),
  );
  const visibleStrips = strips.filter((s) => s?.visible).length;
  check('B8. applyPhPaperBookletState: phStripsLeft = 3 → chỉ 3 mẩu giấy hiện', visibleStrips === 3, `visible=${visibleStrips}`);
  const hlAfter = booklet.getObjectByName('ph_chart_highlight');
  const cell7 = phChartCellLocalPosition(7);
  check('B9. applyPhPaperBookletState: khoanh sáng ô 7 → khung hiện, đặt đúng tâm ô 7', hlAfter !== undefined && hlAfter.visible === true && approx(hlAfter.position.x, cell7.x, 0.001) && approx(hlAfter.position.z, cell7.z, 0.001), `pos=(${hlAfter?.position.x.toFixed(4)}, ${hlAfter?.position.z.toFixed(4)}) cell7=(${cell7.x.toFixed(4)}, ${cell7.z.toFixed(4)})`);

  // Bản lề: gấp → mở mượt (góc nội suy về 0 sau ~2 giây 60 FPS).
  const booklet2 = buildPhPaperBookletModel();
  const leftPage = booklet2.getObjectByName('ph_booklet_left_page');
  const closedInst = fakeInstance({ phPaperOpen: false });
  for (let i = 0; i < 60; i++) {
    stepPhPaperBookletAnimation(booklet2, closedInst, 0.016);
  }
  check('B10. Tập giấy gấp lại: bản lề xoay về π (trang trái gấp lên trên trang phải)', leftPage !== undefined && Math.abs(leftPage.rotation.z - Math.PI) < 0.05, `rotZ=${leftPage?.rotation.z.toFixed(3)}`);
  const openInst = fakeInstance({ phPaperOpen: true });
  for (let i = 0; i < 120; i++) {
    stepPhPaperBookletAnimation(booklet2, openInst, 0.016);
  }
  check('B11. Bấm mở tập giấy: bản lề xoay mượt về 0 (mở phẳng 14 cm)', leftPage !== undefined && Math.abs(leftPage.rotation.z) < 0.05, `rotZ=${leftPage?.rotation.z.toFixed(3)}`);

  // Mẩu giấy rời: loang màu 0,8 s + Br₂ tẩy trắng.
  const strip = buildPhPaperStripModel();
  check('B12. buildPhPaperStripModel dựng mẩu giấy 5 × 0,8 cm (root + đầu nhúng riêng)', strip.getObjectByName('ph-paper-strip') !== undefined && strip.getObjectByName('ph_strip_tip') !== undefined);
  check('B13. Mẩu giấy chưa đo: đầu giấy giữ màu vàng #FACC15', tipHex(strip) === '#FACC15', `tip=${tipHex(strip)}`);
  const measuredInst = fakeInstance({
    phStripState: 'measured',
    phMeasuredColorHex: '#D9531E',
    phMeasuredAtSec: 100,
    phBleaching: false,
  });
  stepPhPaperStripAnimation(strip, measuredInst, 100.4);
  const midHex = tipHex(strip);
  check('B14. Loang màu mượt: sau 0,4 s màu đầu giấy ở giữa vàng và đỏ cam (chưa tới màu đích)', midHex !== '#FACC15' && midHex !== '#D9531E', `tip=${midHex}`);
  stepPhPaperStripAnimation(strip, measuredInst, 100.9);
  check('B15. Sau 0,8 s: đầu giấy đạt đúng màu đỏ cam #D9531E (pH ≈ 1)', tipHex(strip) === '#D9531E', `tip=${tipHex(strip)}`);

  const bleachInst = fakeInstance({
    phStripState: 'measured',
    phMeasuredColorHex: '#E67E22',
    phMeasuredAtSec: 100,
    phBleaching: true,
  });
  const strip2 = buildPhPaperStripModel();
  stepPhPaperStripAnimation(strip2, bleachInst, 100.9);
  check('B16. Br₂: sau 0,9 s giấy vẫn cam (chưa tẩy — tẩy bắt đầu sau ~1 s)', tipHex(strip2) === '#E67E22', `tip=${tipHex(strip2)}`);
  stepPhPaperStripAnimation(strip2, bleachInst, 103.5);
  check('B17. Br₂: sau ~3,5 s giấy nhạt dần tới trắng ngà #F5F0DC (tẩy màu)', tipHex(strip2) === '#F5F0DC', `tip=${tipHex(strip2)}`);

  // Vị trí ô màu trên bảng: ô 1 ở góc trên-trái, ô 14 ở góc dưới-phải.
  const c1 = phChartCellLocalPosition(1);
  const c14 = phChartCellLocalPosition(14);
  check('B18. Tọa độ ô màu: ô 1 ở trái-trên, ô 14 ở phải-dưới (đúng bố cục 2 hàng ảnh mẫu)', c1.x < c14.x && c1.z > c14.z, `c1=(${c1.x.toFixed(3)}, ${c1.z.toFixed(3)}) c14=(${c14.x.toFixed(3)}, ${c14.z.toFixed(3)})`);

  // Catalog → buildProceduralEquipmentGroup dựng đúng model.
  if (bookletAsset) {
    const group = buildProceduralEquipmentGroup(bookletAsset, false);
    check('B19. Catalog → buildProceduralEquipmentGroup dựng đúng tập giấy pH', group.getObjectByName('ph-paper-booklet') !== undefined);
  }
  if (stripAsset) {
    const group = buildProceduralEquipmentGroup(stripAsset, false);
    check('B20. Catalog → buildProceduralEquipmentGroup dựng đúng mẩu giấy pH rời', group.getObjectByName('ph-paper-strip') !== undefined);
  }
}

testPhEngine();
testIntegration();
testDipPoseAndBrightness();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}

// ---------------------------------------------------------------------------
// C. Nhúng giấy vào dung dịch + mặt giấy sáng (đợt sửa 2026-12-04, việc 4+5)
// ---------------------------------------------------------------------------
function testDipPoseAndBrightness(): void {
  console.log('C. Nhúng giấy vào trong dung dịch + mặt giấy sáng, rõ:');

  // C1. Cốc miệng rộng (beaker 250: miệng ~60 mm, mặt lỏng 30 mm):
  // đầu giấy ngập 8 mm dưới mặt lỏng, dải nghiêng vừa miệng.
  const beaker = computePhStripDipPose({
    mouthDiameterM: 0.06,
    liquidSurfaceYM: 0.03,
    vesselBottomYM: 0.003,
  });
  check(
    'C1. Cốc miệng rộng: đầu giấy ngập 8 mm dưới mặt lỏng (tip = mặt − 8 mm)',
    approx(beaker.tipYM, 0.022, 0.0005) && beaker.tipYM < 0.03,
    `tipYM=${beaker.tipYM.toFixed(4)}`,
  );
  check(
    'C2. Cốc miệng rộng: góc nghiêng trong khoảng cho phép (0,17–1,4 rad)',
    beaker.tiltRadZ >= 0.17 && beaker.tiltRadZ <= 1.4,
    `tilt=${beaker.tiltRadZ.toFixed(3)} rad`,
  );

  // C3. Ống nghiệm miệng hẹp (~16 mm): đầu giấy vẫn ngập dưới mặt lỏng,
  // dải nghiêng dốc hơn cốc miệng rộng (vừa miệng hẹp).
  const tube = computePhStripDipPose({
    mouthDiameterM: 0.016,
    liquidSurfaceYM: 0.06,
    vesselBottomYM: 0.003,
  });
  check(
    'C3. Ống nghiệm miệng hẹp: đầu giấy vẫn ngập 8 mm dưới mặt lỏng, nghiêng dốc hơn cốc',
    approx(tube.tipYM, 0.052, 0.0005) && tube.tiltRadZ > beaker.tiltRadZ,
    `tipYM=${tube.tipYM.toFixed(4)} tilt=${tube.tiltRadZ.toFixed(3)} rad`,
  );

  // C4. Dung dịch nông (đĩa Petri, màng lỏng ~1,1 mm): đầu giấy kẹp ở
  // sát đáy (đáy + 1 mm), vẫn ngập trong màng lỏng, không nổi trên mặt.
  const dish = computePhStripDipPose({
    mouthDiameterM: 0.09,
    liquidSurfaceYM: 0.0041,
    vesselBottomYM: 0.003,
  });
  check(
    'C4. Đĩa Petri (lỏng nông ~1 mm): đầu giấy chạm sát đáy, vẫn ngập dưới mặt lỏng',
    approx(dish.tipYM, 0.004, 0.0005) && dish.tipYM < 0.0041,
    `tipYM=${dish.tipYM.toFixed(4)}`,
  );

  // C5. Kịch bản Tran báo: nhấp mẩu giấy vào cốc có dung dịch → tâm giấy
  // nằm DƯỚI miệng cốc (giấy ở trong lòng cốc), đầu giấy ngập dưới mặt
  // lỏng — không còn nằm trên miệng/mặt cốc như trước.
  const cupRimYM = 0.09;
  check(
    'C5. Nhấp giấy vào cốc: tâm giấy nằm dưới miệng cốc (trong lòng cốc) và đầu giấy ngập dưới mặt lỏng',
    beaker.centerYM < cupRimYM && beaker.tipYM < 0.03,
    `centerYM=${beaker.centerYM.toFixed(4)} rim=${cupRimYM} tipYM=${beaker.tipYM.toFixed(4)}`,
  );

  // C6. Mặt giấy sáng: thân + đầu giấy dùng vật liệu không chịu ánh sáng
  // (MeshBasicMaterial, toneMapped = false) — màu hiển thị đúng hex bảng
  // màu, không bị tối/mờ bởi bóng đổ hay ánh sáng phòng lab.
  const strip = buildPhPaperStripModel();
  const tip = strip.getObjectByName('ph_strip_tip') as THREE.Mesh;
  const body = strip.getObjectByName('ph_strip_body') as THREE.Mesh;
  const tipMat = tip.material as THREE.MeshBasicMaterial;
  const bodyMat = body.material as THREE.MeshBasicMaterial;
  check(
    'C6. Đầu giấy dùng MeshBasicMaterial (không chịu ánh sáng), toneMapped = false',
    tipMat instanceof THREE.MeshBasicMaterial && tipMat.toneMapped === false,
    `type=${(tipMat as THREE.Material).type} toneMapped=${tipMat.toneMapped}`,
  );
  check(
    'C7. Thân giấy dùng MeshBasicMaterial (không chịu ánh sáng), toneMapped = false',
    bodyMat instanceof THREE.MeshBasicMaterial && bodyMat.toneMapped === false,
    `type=${(bodyMat as THREE.Material).type} toneMapped=${bodyMat.toneMapped}`,
  );

  // C8. Xấp giấy trong tập cũng sáng: mẩu giấy trên cùng dùng cùng vật liệu.
  const booklet = buildPhPaperBookletModel();
  const bookletStrip = booklet.getObjectByName('ph_booklet_strip_0') as THREE.Mesh | undefined;
  const bookletMat = bookletStrip?.material as THREE.MeshBasicMaterial | undefined;
  check(
    'C8. Mẩu giấy trong tập dùng MeshBasicMaterial, toneMapped = false',
    bookletMat instanceof THREE.MeshBasicMaterial && bookletMat.toneMapped === false,
    `type=${bookletMat?.type} toneMapped=${bookletMat?.toneMapped}`,
  );

  // C9. Màu tối nhất bảng (pH 14, tím đậm #331B36) sau khi loang vẫn giữ
  // đúng hex chuẩn — vật liệu không nhân tối màu (đọc rõ khi so bảng).
  const darkInst = fakeInstance({
    phStripState: 'measured',
    phMeasuredColorHex: '#331B36',
    phMeasuredAtSec: 100,
    phBleaching: false,
  });
  const strip2 = buildPhPaperStripModel();
  stepPhPaperStripAnimation(strip2, darkInst, 100.9);
  check(
    'C9. Sau 0,8 s nhúng pH 14: đầu giấy đạt đúng #331B36 (màu chuẩn, không bị tối thêm)',
    tipHex(strip2) === '#331B36',
    `tip=${tipHex(strip2)}`,
  );
}
