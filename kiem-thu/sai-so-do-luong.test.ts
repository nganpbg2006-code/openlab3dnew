/**
 * Kiểm thử hệ thống Sai số & Dung sai dụng cụ đo sát thực tế (OpenLab 3D).
 * Chạy bằng: npx tsx kiem-thu/sai-so-do-luong.test.ts
 */

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import {
  INSTRUMENT_METROLOGY_SPECS,
  OIML_R111_WEIGHT_TOLERANCE_MG,
  computeInstrumentErrorBreakdown,
  computeRelativeErrorPercent,
  computeSimulatedInstrumentReading,
  getInstrumentMetrologySpec,
  getOimlR111WeightToleranceMg,
  getOimlR76ClassIIToleranceG,
  realisticErrorSimulationStore,
} from '../src/nghiep-vu/sai-so-do-luong';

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

function approx(a: number | null | undefined, b: number, eps = 1e-6): boolean {
  if (a === null || a === undefined || !Number.isFinite(a)) return false;
  return Math.abs(a - b) <= eps;
}

function testCatalogCoverageAndNonDestructive(): void {
  console.log('1. Độ phủ 20 dụng cụ/linh kiện & bảo toàn catalog gốc:');

  check(
    'Có đúng 20 hồ sơ sai số chuẩn còn lại (sau khi xóa thước cặp, đồng hồ hiện số, vạn năng kế, giá quang học, hộp quả cân Roberval)',
    INSTRUMENT_METROLOGY_SPECS.length === 20,
    `count=${INSTRUMENT_METROLOGY_SPECS.length}`,
  );

  // Kiểm tra mapping sang các asset thật trong MOCK_EQUIPMENT_ASSETS
  const requiredAssetIds = [
    'OL3D-EQP-BAL-0001',
    'OL3D-EQP-RBL-0001',
    'OL3D-EQP-WGT-0001',
    'OL3D-EQP-CYL-0001',
    'OL3D-EQP-BKR-100',
    'OL3D-EQP-BKR-0001',
    'OL3D-EQP-OVF-0001',
    'OL3D-EQP-STW-0001',
    'OL3D-EQP-DYN-1N',
    'OL3D-EQP-DYN-2V5N',
    'OL3D-EQP-DYN-5N',
    'OL3D-EQP-THM-0001',
    'OL3D-EQP-DC-AMM-0001',
    'OL3D-EQP-DC-VOLT-0001',
    'OL3D-EQP-GLV-0001',
    'OL3D-EQP-OSC-0001',
    'OL3D-EQP-PHP-0001',
    'OL3D-EQP-CMP-0001',
    'OL3D-EQP-DC-RES-0001',
    'OL3D-EQP-DC-RHEO-0001',
  ];

  const missingAssets = requiredAssetIds.filter((id) => {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);
    return !asset || !getInstrumentMetrologySpec(asset);
  });

  check(
    'Toàn bộ 20 mã asset đo lường/linh kiện trong catalog ánh xạ đúng sang hồ sơ sai số',
    missingAssets.length === 0,
    `missing=${missingAssets.join(', ')}`,
  );

  // Kiểm tra catalog gốc không bị thay đổi số lượng hoặc các thuộc tính vật lý cơ bản
  const balanceAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-BAL-0001');
  const weightAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-WGT-0001');
  const overflowAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-OVF-0001');
  check(
    'Bảo toàn metadata gốc trong MOCK_EQUIPMENT_ASSETS (97 mục: cân 500 g, quả cân 50 g, bình tràn 250 mL)',
    MOCK_EQUIPMENT_ASSETS.length === 97 &&
      balanceAsset?.measurementMetadata?.leastCount?.value === 0.01 &&
      weightAsset?.scientificProperties?.referenceMass?.value === 50 &&
      overflowAsset?.scientificProperties?.capacity?.value === 250,
    `len=${MOCK_EQUIPMENT_ASSETS.length}`,
  );
}

function testThreeWaySeparationAndStandards(): void {
  console.log('2. Tách bạch ĐCNN ≠ Sai số SGK ≠ Dung sai chuẩn / nhà sản xuất:');

  // Cân điện tử 500g
  const balSchool = computeInstrumentErrorBreakdown('electronic-balance-500g', 25, {
    rangeKey: 'school-typical',
  });
  const balR76Low = computeInstrumentErrorBreakdown('electronic-balance-500g', 40, {
    rangeKey: 'oiml-r76-ii',
  });
  const balR76Mid = computeInstrumentErrorBreakdown('electronic-balance-500g', 120, {
    rangeKey: 'oiml-r76-ii',
  });
  const balR76High = computeInstrumentErrorBreakdown('electronic-balance-500g', 350, {
    rangeKey: 'oiml-r76-ii',
  });

  check(
    'Cân điện tử 500 g: ĐCNN 0,01 g ≠ SGK ±0,005 g ≠ School ±0,02 g',
    approx(balSchool?.leastCount, 0.01) &&
      approx(balSchool?.sgkAbsError, 0.005) &&
      approx(balSchool?.realAbsError, 0.02),
  );
  check(
    'OIML R76 cấp II (e = 0,01 g): ±0,005 g (≤50 g), ±0,01 g (50–200 g), ±0,015 g (>200 g)',
    approx(getOimlR76ClassIIToleranceG(50), 0.005) &&
      approx(getOimlR76ClassIIToleranceG(50.1), 0.01) &&
      approx(getOimlR76ClassIIToleranceG(200), 0.01) &&
      approx(getOimlR76ClassIIToleranceG(200.1), 0.015) &&
      approx(balR76Low?.realAbsError, 0.005) &&
      approx(balR76Mid?.realAbsError, 0.01) &&
      approx(balR76High?.realAbsError, 0.015),
  );

  // Cân Roberval 200g
  const roberval = computeInstrumentErrorBreakdown('roberval-balance-200g', 50);
  check(
    'Cân Roberval 200 g: độ nhạy ~0,2 g | SGK ±0,1 g | thực tế ≥ ±0,2 g',
    approx(roberval?.leastCount, 0.2) &&
      approx(roberval?.sgkAbsError, 0.1) &&
      (roberval?.realAbsError ?? 0) >= 0.2,
  );

  // Quả cân chuẩn OIML R111 (±mg)
  check(
    'Quả cân OIML R111 F2/M1/M2 (5, 10, 20, 50, 100 g) đúng bảng chuẩn ±mg',
    OIML_R111_WEIGHT_TOLERANCE_MG.F2[5] === 0.5 &&
      OIML_R111_WEIGHT_TOLERANCE_MG.F2[50] === 1.0 &&
      OIML_R111_WEIGHT_TOLERANCE_MG.F2[100] === 1.6 &&
      getOimlR111WeightToleranceMg(50, 'M1') === 3.0 &&
      getOimlR111WeightToleranceMg(100, 'M1') === 5.0 &&
      getOimlR111WeightToleranceMg(20, 'M2') === 8,
  );

  // Ống đong 100 mL & cốc đong 100/250 mL
  const cylA = computeInstrumentErrorBreakdown('graduated-cylinder-100ml', 50, {
    rangeKey: 'class-a',
  });
  const cylB = computeInstrumentErrorBreakdown('graduated-cylinder-100ml', 50, {
    rangeKey: 'class-b',
  });
  const bkr100 = computeInstrumentErrorBreakdown('beaker-100ml', 50);
  const bkr250 = computeInstrumentErrorBreakdown('beaker-250ml', 100);
  check(
    'Ống đong 100 mL: ĐCNN 1 mL, SGK ±0,5 mL, ASTM Class A ±0,50 mL / Class B ±1,00 mL',
    approx(cylA?.leastCount, 1.0) &&
      approx(cylA?.sgkAbsError, 0.5) &&
      approx(cylA?.realAbsError, 0.5) &&
      approx(cylB?.realAbsError, 1.0),
  );
  check(
    'Cốc đong 100 mL & 250 mL: dung sai ~±5% FS (±5 mL và ±12,5 mL), không dùng thay ống đong',
    approx(bkr100?.realAbsError, 5) && approx(bkr250?.realAbsError, 12.5),
  );

  // Đồng hồ bấm giây
  const stwManual = computeInstrumentErrorBreakdown('digital-stopwatch', 10, {
    rangeKey: 'manual-reaction',
  });
  const stwQuartz = computeInstrumentErrorBreakdown('digital-stopwatch', 10, {
    rangeKey: 'quartz-only',
  });
  check(
    'Đồng hồ bấm giây: ĐCNN 0,01 s | SGK ±0,005 s | thạch anh ~0,001% vs bấm tay ~0,1 s phản xạ',
    approx(stwManual?.leastCount, 0.01) &&
      approx(stwManual?.sgkAbsError, 0.005) &&
      (stwManual?.realAbsError ?? 0) >= 0.1 &&
      (stwQuartz?.realAbsError ?? 1) < 0.001,
  );

  // Lực kế 1N / 2.5N / 5N & Nhiệt kế
  const dyn1 = computeInstrumentErrorBreakdown('spring-dynamometer-1n', 0.5);
  const dyn25 = computeInstrumentErrorBreakdown('spring-dynamometer-2-5n', 1.2);
  const dyn5 = computeInstrumentErrorBreakdown('spring-dynamometer-5n', 2.5);
  const thm = computeInstrumentErrorBreakdown('liquid-thermometer', 40);
  check(
    'Lực kế 1 N / 2,5 N / 5 N: ĐCNN 0,02/0,05/0,1 | SGK ½ ĐCNN | thực tế ~±2% FS',
    approx(dyn1?.leastCount, 0.02) &&
      approx(dyn1?.sgkAbsError, 0.01) &&
      approx(dyn1?.realAbsError, 0.02) &&
      approx(dyn25?.leastCount, 0.05) &&
      approx(dyn25?.sgkAbsError, 0.025) &&
      approx(dyn25?.realAbsError, 0.05) &&
      approx(dyn5?.leastCount, 0.1) &&
      approx(dyn5?.sgkAbsError, 0.05) &&
      approx(dyn5?.realAbsError, 0.1),
  );
  check(
    'Nhiệt kế chất lỏng: ĐCNN 1 °C | SGK ±0,5 °C | thực tế điển hình ~±1 °C',
    approx(thm?.leastCount, 1.0) &&
      approx(thm?.sgkAbsError, 0.5) &&
      approx(thm?.realAbsError, 1.0),
  );

  // Ampe kế & Vôn kế cấp 2.5 toàn thang
  const amm06 = computeInstrumentErrorBreakdown('dc-ammeter-06a-3a', 0.3, { rangeKey: '0.6A' });
  const amm3 = computeInstrumentErrorBreakdown('dc-ammeter-06a-3a', 0.3, { rangeKey: '3A' });
  const volt6 = computeInstrumentErrorBreakdown('dc-voltmeter-6v-12v', 3.0, { rangeKey: '6V' });
  const volt12 = computeInstrumentErrorBreakdown('dc-voltmeter-6v-12v', 3.0, { rangeKey: '12V' });
  check(
    'Ampe kế DC cấp 2,5 FS: thang 0,6 A → ±0,015 A | thang 3 A → ±0,075 A + ghi chú TT38 1 A',
    approx(amm06?.realAbsError, 0.015) &&
      approx(amm3?.realAbsError, 0.075) &&
      amm06!.spec.modelSourceNoteVi.includes('1 A'),
  );
  check(
    'Vôn kế DC cấp 2,5 FS: thang 6 V → ±0,15 V | thang 12 V → ±0,30 V',
    approx(volt6?.realAbsError, 0.15) && approx(volt12?.realAbsError, 0.3),
  );

  // La bàn
  const cmp = computeInstrumentErrorBreakdown('magnetic-compass-stand', 30);
  check(
    'La bàn 5°: ĐCNN 5° | SGK ±2,5° | thực tế ~±2,5°',
    approx(cmp?.leastCount, 5) && approx(cmp?.realAbsError, 2.5),
  );
}

function testCategoryBoundariesAndNoFalseClaims(): void {
  console.log('3. Phân loại giấy pH, điện trở, biến trở, điện kế & minh bạch nguồn/model:');

  const phSpec = getInstrumentMetrologySpec('universal-ph-paper');
  const phBreak = computeInstrumentErrorBreakdown('universal-ph-paper', 7);
  check(
    'Giấy pH vạn năng: thang bán định lượng bậc nguyên 1 pH, KHÔNG ghi ±0,5 pH',
    phSpec?.toleranceCategory === 'semi-quantitative-scale' &&
      phSpec.leastCountValue === 1 &&
      phSpec.sgkInstrumentErrorValue === null &&
      phBreak?.sgkAbsError === null &&
      !phSpec.sgkInstrumentErrorLabel.startsWith('±0,5'),
  );

  const resGold = computeInstrumentErrorBreakdown('fixed-resistor-4band-10ohm', 10, {
    rangeKey: 'gold-5pct',
  });
  const resSilver = computeInstrumentErrorBreakdown('fixed-resistor-4band-10ohm', 10, {
    rangeKey: 'silver-10pct',
  });
  const rheo = computeInstrumentErrorBreakdown('sliding-rheostat-20ohm', 20);
  const galv = computeInstrumentErrorBreakdown('galvanometer-center-zero', 0);

  check(
    'Điện trở 10 Ω 4 vòng màu: phân loại manufacturing-tolerance (Vàng kim ±5% = ±0,5 Ω · Bạc ±10% = ±1,0 Ω)',
    resGold?.toleranceCategory === 'manufacturing-tolerance' &&
      approx(resGold?.realAbsError, 0.5) &&
      approx(resSilver?.realAbsError, 1.0) &&
      resGold?.sgkAbsError === null,
  );
  check(
    'Biến trở 20 Ω: manufacturing-tolerance (±10% = ±2 Ω), không có vạch Ω theo con chạy',
    rheo?.toleranceCategory === 'manufacturing-tolerance' &&
      rheo?.leastCount === null &&
      approx(rheo?.realAbsError, 2.0),
  );
  check(
    'Điện kế 0 ở giữa: phân loại null-indicator, không gán sai số % định lượng',
    galv?.toleranceCategory === 'null-indicator' &&
      galv?.sgkAbsError === null &&
      galv?.realAbsError === null,
  );

  const anyAutoVerified = INSTRUMENT_METROLOGY_SPECS.some(
    (s) => s.modelSourceStatus === 'verified-spec',
  );
  const anyBlanketBelow08 = INSTRUMENT_METROLOGY_SPECS.some(
    (s) =>
      s.realWorldToleranceLabel.includes('< 0,8%') ||
      s.realWorldToleranceLabel.includes('dưới 0,8%'),
  );
  check(
    'Không tự nâng trạng thái chưa rõ model thành verified-spec và không gán chung "< 0,8%"',
    !anyAutoVerified && !anyBlanketBelow08,
  );
}

function testRelativeErrorScaling(): void {
  console.log('4. Sai số tương đối δ = Δx / x tăng mạnh khi đo giá trị nhỏ:');

  // Cân điện tử: 0,5 g vs 100 g
  const deltaSmallBal = computeRelativeErrorPercent(0.02, 0.5)!;
  const deltaLargeBal = computeRelativeErrorPercent(0.02, 100)!;
  check(
    'Cân 0,5 g (δ=4%) có sai số tương đối lớn hơn hẳn cân 100 g (δ=0,02%)',
    approx(deltaSmallBal, 4.0) && approx(deltaLargeBal, 0.02) && deltaSmallBal > deltaLargeBal * 100,
  );

  // Cốc đong 250 mL: đo 10 mL (±12,5 mL => 125%)
  const bkrSmall = computeInstrumentErrorBreakdown('beaker-250ml', 10);
  const bkrFull = computeInstrumentErrorBreakdown('beaker-250ml', 250);
  check(
    'Cốc 250 mL đong 10 mL cho δ = 125% (lớn hơn rất nhiều so với 250 mL → δ = 5%)',
    approx(bkrSmall?.realRelativeErrorPercent, 125) &&
      approx(bkrFull?.realRelativeErrorPercent, 5),
  );

  // Ampe kế thang 3 A đo dòng nhỏ 0,15 A (δ = 0,075 / 0,15 = 50%) vs thang 0,6 A (0,015 / 0,15 = 10%)
  const amm3Low = computeInstrumentErrorBreakdown('dc-ammeter-06a-3a', 0.15, { rangeKey: '3A' });
  const amm06Low = computeInstrumentErrorBreakdown('dc-ammeter-06a-3a', 0.15, { rangeKey: '0.6A' });
  check(
    'Đo I = 0,15 A bằng thang 3 A (δ=50%) sai lệch gấp 5 lần thang 0,6 A (δ=10%)',
    approx(amm3Low?.realRelativeErrorPercent, 50) &&
      approx(amm06Low?.realRelativeErrorPercent, 10),
  );
}

function testSimulationToggleAndBounds(): void {
  console.log('5. Công tắc Sai số thực tế (BẬT/TẮT) an toàn ở ranh giới đọc:');

  const initialEnabled = realisticErrorSimulationStore.getState().enabled;
  check('Mặc định công tắc Sai số thực tế = TẮT (bảo toàn 100% ground truth cũ)', initialEnabled === false);

  const offRes = computeSimulatedInstrumentReading('electronic-balance-500g', 50.0, 'bal-test');
  check(
    'Khi TẮT: trả về đúng nguyên vẹn giá trị gốc (50.00 g, deviation = 0)',
    !offRes.isSimulated && offRes.displayedValue === 50.0 && offRes.appliedDeviation === 0,
  );

  try {
    realisticErrorSimulationStore.setEnabled(true);

    const balSim = computeSimulatedInstrumentReading('electronic-balance-500g', 50.0, 'bal-test');
    const balZero = computeSimulatedInstrumentReading('electronic-balance-500g', 0, 'bal-test');
    const voltSim = computeSimulatedInstrumentReading('dc-voltmeter-6v-12v', 4.5, 'volt-test', {
      rangeKey: '6V',
      minClamp: 0,
      maxClamp: 6,
    });
    const ammSim = computeSimulatedInstrumentReading('dc-ammeter-06a-3a', 0.44, 'amm-test', {
      rangeKey: '0.6A',
      minClamp: 0,
      maxClamp: 0.6,
    });
    const stwSim = computeSimulatedInstrumentReading('digital-stopwatch', 5.0, 'stw-test', {
      rangeKey: 'manual-reaction',
    });

    check(
      'Khi BẬT trên cân 50 g: độ lệch nằm gọn trong dung sai ±0,02 g và làm tròn bội số ĐCNN 0,01 g',
      balSim.isSimulated &&
        Math.abs(balSim.appliedDeviation) <= 0.0201 &&
        Math.abs(balSim.appliedDeviation) > 0 &&
        Math.abs(Math.round(balSim.displayedValue / 0.01) * 0.01 - balSim.displayedValue) < 1e-6,
      `displayed=${balSim.displayedValue} dev=${balSim.appliedDeviation}`,
    );

    check(
      'Khi BẬT nhưng vật chưa đặt (0 g): bảo toàn mốc 0 (TARE = 0,00)',
      balZero.displayedValue === 0 && balZero.appliedDeviation === 0,
    );

    check(
      'Khi BẬT trên Vôn kế 6 V (4,5 V) & Ampe kế 0,6 A (0,44 A): nằm trong biên Class 2.5 FS (±0,15 V / ±0,015 A)',
      voltSim.isSimulated &&
        Math.abs(voltSim.appliedDeviation) <= 0.151 &&
        ammSim.isSimulated &&
        Math.abs(ammSim.appliedDeviation) <= 0.021,
      `dV=${voltSim.appliedDeviation} dI=${ammSim.appliedDeviation}`,
    );

    check(
      'Khi BẬT trên Đồng hồ bấm giây bấm tay (5,00 s): cộng độ trễ phản xạ thực tế (+0,04..+0,15 s)',
      stwSim.isSimulated &&
        stwSim.appliedDeviation >= 0.04 &&
        stwSim.appliedDeviation <= 0.16,
      `displayed=${stwSim.displayedValue} dev=${stwSim.appliedDeviation}`,
    );
  } finally {
    realisticErrorSimulationStore.setEnabled(false);
  }

  check(
    'Sau khi tắt lại công tắc: trả về nguyên giá trị gốc không tồn dư biến dạng',
    computeSimulatedInstrumentReading('electronic-balance-500g', 50.0, 'bal-test').displayedValue === 50.0,
  );
}

testCatalogCoverageAndNonDestructive();
testThreeWaySeparationAndStandards();
testCategoryBoundariesAndNoFalseClaims();
testRelativeErrorScaling();
testSimulationToggleAndBounds();

console.log(`\nTổng kết sai-so-do-luong.test.ts: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  process.exit(1);
}
