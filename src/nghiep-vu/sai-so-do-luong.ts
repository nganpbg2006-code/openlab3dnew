import { useEffect, useState } from 'react';
import type { AssetDefinition, ProceduralArchetype } from './kieu-du-lieu';

export type ModelVerificationStatus =
  | 'unverified-model'
  | 'class-unspecified'
  | 'nominal-only'
  | 'tt38-reference'
  | 'verified-spec';

export type ToleranceCategory =
  | 'measurement-error'
  | 'manufacturing-tolerance'
  | 'semi-quantitative-scale'
  | 'null-indicator';

export type OimlR111Class = 'F2' | 'M1' | 'M2';
export type CylinderAccuracyClass = 'unknown-class-b-ref' | 'class-a' | 'class-b';
export type BalanceToleranceProfile = 'school-typical' | 'oiml-r76-ii';
export type ResistorToleranceBand = 'gold-5pct' | 'silver-10pct';

export interface MetrologyContextOptions {
  /** Thang đo hoặc chế độ đang chọn (vd '0.6A', '3A', '6V', '12V', '9.999s', '99.99s', 'inside', 'outside', 'difference'). */
  rangeKey?: string;
  /** Khối lượng đang cân (g) cho hàm phân đoạn OIML R76 hoặc quả cân OIML R111. */
  massG?: number;
  /** Bật độ trễ phản xạ người bấm (~0,1 s) cho đồng hồ bấm giây bấm tay. */
  includeStopwatchReactionDelay?: boolean;
  /** Cấp chính xác quả cân OIML R111. */
  weightClass?: OimlR111Class;
  /** Cấp ống đong ASTM E1272. */
  cylinderClass?: CylinderAccuracyClass;
  /** Hồ sơ sai số cân điện tử (model trường học vs OIML R76 cấp II). */
  balanceProfile?: BalanceToleranceProfile;
  /** Vòng màu dung sai điện trở 4 vạch (vàng kim ±5% hoặc bạc ±10%). */
  resistorBand?: ResistorToleranceBand;
}

export interface InstrumentMetrologySpec {
  id: string;
  archetypes: ProceduralArchetype[];
  assetIds: string[];
  nameVi: string;
  unit: string;
  rangeLabel: string;
  toleranceCategory: ToleranceCategory;
  modelSourceStatus: ModelVerificationStatus;
  modelSourceStatusLabelVi: string;
  modelSourceNoteVi: string;
  /** ĐCNN / bước hiển thị nhỏ nhất (KHÔNG phải sai số). */
  leastCountValue: number | null;
  leastCountLabel: string;
  /** Sai số dụng cụ theo SGK (thường = ½ ĐCNN; null nếu không áp dụng như giấy pH, điện kế 0 ở giữa, linh kiện thụ động). */
  sgkInstrumentErrorValue: number | null;
  sgkInstrumentErrorLabel: string;
  /** Tóm tắt dung sai chuẩn / nhà sản xuất. */
  realWorldToleranceLabel: string;
  /** Quy tắc đọc chuẩn & lưu ý thực nghiệm ngắn gọn. */
  readingAndUsageNoteVi: string;
  /** Các thang đo / lựa chọn bối cảnh (nếu thiết bị có nhiều thang hoặc nhiều cấp). */
  rangeOptions?: Array<{ key: string; label: string }>;
  /** Hàm tính biên dung sai SGK tuyệt đối (±Δx_SGK) theo giá trị & bối cảnh. */
  resolveSgkAbsError?: (value: number, opts?: MetrologyContextOptions) => number | null;
  /** Hàm tính biên dung sai thực tế tuyệt đối (±Δx_real) theo giá trị & bối cảnh. */
  resolveRealAbsError?: (value: number, opts?: MetrologyContextOptions) => number | null;
  /** Hàm trả ĐCNN theo bối cảnh (vd đồng hồ hiện số 9,999 s vs 99,99 s; ampe kế 0,6 A vs 3 A). */
  resolveLeastCount?: (opts?: MetrologyContextOptions) => number | null;
}

export interface InstrumentErrorBreakdown {
  spec: InstrumentMetrologySpec;
  measuredValue: number | null;
  unit: string;
  leastCount: number | null;
  leastCountText: string;
  sgkAbsError: number | null;
  sgkAbsErrorText: string;
  sgkRelativeErrorPercent: number | null;
  sgkRelativeErrorText: string;
  realAbsError: number | null;
  realAbsErrorText: string;
  realRelativeErrorPercent: number | null;
  realRelativeErrorText: string;
  toleranceCategory: ToleranceCategory;
  modelSourceStatus: ModelVerificationStatus;
  statusBadgeText: string;
  provenanceNote: string;
  relativeErrorInsightVi: string;
}

/** Bảng dung sai quả cân OIML R111 (± mg) theo từng cấp chính xác F2, M1, M2. */
export const OIML_R111_WEIGHT_TOLERANCE_MG: Record<
  OimlR111Class,
  Record<5 | 10 | 20 | 50 | 100, number>
> = {
  F2: { 5: 0.5, 10: 0.6, 20: 0.8, 50: 1.0, 100: 1.6 },
  M1: { 5: 1.6, 10: 2.0, 20: 2.5, 50: 3.0, 100: 5.0 },
  M2: { 5: 5, 10: 6, 20: 8, 50: 10, 100: 16 },
};

export function getOimlR111WeightToleranceMg(
  nominalMassG: number,
  weightClass: OimlR111Class = 'M1',
): number {
  const table = OIML_R111_WEIGHT_TOLERANCE_MG[weightClass] ?? OIML_R111_WEIGHT_TOLERANCE_MG.M1;
  const known: Array<5 | 10 | 20 | 50 | 100> = [5, 10, 20, 50, 100];
  let nearest: 5 | 10 | 20 | 50 | 100 = 50;
  let bestDiff = Infinity;
  for (const k of known) {
    const diff = Math.abs(nominalMassG - k);
    if (diff < bestDiff) {
      bestDiff = diff;
      nearest = k;
    }
  }
  return table[nearest];
}

export function getOimlR76ClassIIToleranceG(massG: number): number {
  const m = Math.abs(massG);
  if (m <= 50) return 0.005;
  if (m <= 200) return 0.01;
  return 0.015;
}

export function getModelStatusBadgeLabelVi(status: ModelVerificationStatus): string {
  switch (status) {
    case 'unverified-model':
      return 'Tham chiếu · Chưa rõ model trên web';
    case 'class-unspecified':
      return 'Tham chiếu · Chưa rõ cấp chính xác';
    case 'nominal-only':
      return 'Thông số danh định (chưa kiểm định)';
    case 'tt38-reference':
      return 'Đối chiếu Thông tư 38/2021 (chưa rõ model)';
    case 'verified-spec':
      return 'Có thông số chuẩn công bố';
  }
}

export function formatSignedTolerance(value: number, unit: string, decimals?: number): string {
  const abs = Math.abs(value);
  const autoDecimals =
    decimals !== undefined
      ? decimals
      : abs >= 10
        ? 1
        : abs >= 1
          ? 2
          : abs >= 0.1
            ? 2
            : abs >= 0.01
              ? 3
              : abs >= 0.001
                ? 4
                : 5;
  const formatted = Number(abs.toFixed(autoDecimals)).toString().replace('.', ',');
  return `±${formatted}${unit ? ` ${unit}` : ''}`;
}

export function computeRelativeErrorPercent(
  absError: number | null | undefined,
  measuredValue: number | null | undefined,
): number | null {
  if (
    absError === null ||
    absError === undefined ||
    !Number.isFinite(absError) ||
    measuredValue === null ||
    measuredValue === undefined ||
    !Number.isFinite(measuredValue)
  ) {
    return null;
  }
  const denom = Math.abs(measuredValue);
  if (denom < 1e-9) return null;
  return (Math.abs(absError) / denom) * 100;
}

export function formatRelativeErrorPercent(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '—';
  if (pct >= 10) return `${pct.toFixed(1).replace('.', ',')}%`;
  if (pct >= 1) return `${pct.toFixed(2).replace('.', ',')}%`;
  if (pct >= 0.01) return `${pct.toFixed(2).replace('.', ',')}%`;
  return `${pct.toFixed(4).replace('.', ',')}%`;
}

/**
 * DANH MỤC 24 HỒ SƠ SAI SỐ & DUNG SAI THỰC TẾ THEO BẢNG CHUẨN
 * Tuyệt đối giữ nguyên nguyên tắc:
 * - Tách bạch ĐCNN / độ phân giải ≠ Sai số SGK ≠ Dung sai chuẩn/NSX
 * - Tính sai số tương đối δ = Δx / x (không gán chung "< 0,8%")
 * - Minh bạch nguồn & model (chưa rõ model/cấp giữ nguyên trạng thái tham chiếu)
 */
export const INSTRUMENT_METROLOGY_SPECS: InstrumentMetrologySpec[] = [
  {
    id: 'electronic-balance-500g',
    archetypes: ['electronic-balance'],
    assetIds: ['OL3D-EQP-BAL-0001'],
    nameVi: 'Cân điện tử hiện số 500 g',
    unit: 'g',
    rangeLabel: '0 – 500 g',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Chưa rõ model cụ thể và giấy chứng nhận kiểm định trên web; tách riêng thông số trường học điển hình và ngưỡng kiểm định ban đầu OIML R76 cấp II (e = 0,01 g).',
    leastCountValue: 0.01,
    leastCountLabel: '0,01 g (bước hiển thị LCD)',
    sgkInstrumentErrorValue: 0.005,
    sgkInstrumentErrorLabel: '±0,005 g (½ ĐCNN)',
    realWorldToleranceLabel:
      'Model trường học: tuyến tính ±0,02 g, lặp lại ±0,01–0,02 g · OIML R76 cấp II (e = 0,01 g): ±0,005 g (≤50 g), ±0,01 g (50–200 g), ±0,015 g (>200 g)',
    readingAndUsageNoteVi:
      'Đặt cân trên mặt phẳng ngang vững, bấm TARE về 0,00 g trước khi cân. Cân khối lượng quá nhỏ (< 1 g) khiến sai số tương đối tăng nhanh.',
    rangeOptions: [
      { key: 'school-typical', label: 'Model trường học (±0,02 g)' },
      { key: 'oiml-r76-ii', label: 'OIML R76 cấp II (e = 0,01 g)' },
    ],
    resolveSgkAbsError: () => 0.005,
    resolveRealAbsError: (val, opts) => {
      const m = Math.abs(opts?.massG ?? val);
      const profile =
        opts?.rangeKey === 'oiml-r76-ii' || opts?.balanceProfile === 'oiml-r76-ii'
          ? 'oiml-r76-ii'
          : 'school-typical';
      if (profile === 'oiml-r76-ii') {
        return getOimlR76ClassIIToleranceG(m);
      }
      return 0.02;
    },
    resolveLeastCount: () => 0.01,
  },
  {
    id: 'roberval-balance-200g',
    archetypes: ['roberval-balance'],
    assetIds: ['OL3D-EQP-RBL-0001'],
    nameVi: 'Cân Roberval 200 g',
    unit: 'g',
    rangeLabel: '0 – 200 g',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Model điển hình trong phòng thí nghiệm trường học; chưa rõ chứng chỉ kiểm định từng chiếc.',
    leastCountValue: 0.2,
    leastCountLabel: '~0,2 g (độ nhạy / vạch con mã)',
    sgkInstrumentErrorValue: 0.1,
    sgkInstrumentErrorLabel: '±0,1 g',
    realWorldToleranceLabel:
      'Sai số thực tế ~±0,2 g trở lên do độ nhạy đòn, ma sát dao cân, cân bằng kim chỉ thị và dung sai bộ quả cân đi kèm',
    readingAndUsageNoteVi:
      'Chỉnh ốc thăng bằng về vạch 0 khi 2 đĩa trống; đọc khi kim dao động đều quanh vạch giữa hoặc đứng yên.',
    resolveSgkAbsError: () => 0.1,
    resolveRealAbsError: () => 0.2,
    resolveLeastCount: () => 0.2,
  },
  {
    id: 'calibration-weights-oiml-r111',
    archetypes: ['calibration-weight'],
    assetIds: ['OL3D-EQP-WGT-0001'],
    nameVi: 'Quả cân chuẩn 50 g',
    unit: 'g',
    rangeLabel: '5 g · 10 g · 20 g · 50 g · 100 g',
    toleranceCategory: 'manufacturing-tolerance',
    modelSourceStatus: 'class-unspecified',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('class-unspecified'),
    modelSourceNoteVi:
      'Quả cân chuẩn 50 g trong catalog ghi tham chiếu cấp M1 (±3,0 mg); chưa xác nhận chứng chỉ hiệu chuẩn riêng trên web.',
    leastCountValue: null,
    leastCountLabel: 'Chuẩn khối lượng danh định (không có vạch ĐCNN)',
    sgkInstrumentErrorValue: null,
    sgkInstrumentErrorLabel: 'Theo cấp OIML R111 của quả cân',
    realWorldToleranceLabel:
      'OIML R111 (±mg): F2: 5g(±0,5) · 10g(±0,6) · 20g(±0,8) · 50g(±1,0) · 100g(±1,6) | M1: ±1,6 / ±2,0 / ±2,5 / ±3,0 / ±5,0 | M2: ±5 / ±6 / ±8 / ±10 / ±16',
    readingAndUsageNoteVi:
      'Cầm quả cân bằng nhíp gắp (tránh mồ hôi tay làm sai lệch mg). Tổng sai số phép cân Roberval cộng dồn sai số các quả cân đặt trên đĩa.',
    rangeOptions: [
      { key: 'F2', label: 'OIML R111 Cấp F2' },
      { key: 'M1', label: 'OIML R111 Cấp M1' },
      { key: 'M2', label: 'OIML R111 Cấp M2' },
    ],
    resolveSgkAbsError: () => null,
    resolveRealAbsError: (val, opts) => {
      const m = Math.abs(opts?.massG ?? (val > 0 ? val : 50));
      const cls: OimlR111Class =
        opts?.rangeKey === 'F2' || opts?.weightClass === 'F2'
          ? 'F2'
          : opts?.rangeKey === 'M2' || opts?.weightClass === 'M2'
            ? 'M2'
            : 'M1';
      return getOimlR111WeightToleranceMg(m, cls) / 1000;
    },
    resolveLeastCount: () => null,
  },
  {
    id: 'graduated-cylinder-100ml',
    archetypes: ['graduated-cylinder'],
    assetIds: ['OL3D-EQP-CYL-0001'],
    nameVi: 'Ống đong chia vạch 100 mL',
    unit: 'mL',
    rangeLabel: '10 – 100 mL',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'class-unspecified',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('class-unspecified'),
    modelSourceNoteVi:
      'Chưa xác nhận cấp A hay B dập thực tế trên vật tư trường học (hồ sơ mô phỏng tham chiếu ISO 4788 Class B ±1,00 mL / ASTM E1272 Class A ±0,50 mL, Class B ±1,00 mL).',
    leastCountValue: 1.0,
    leastCountLabel: '1 mL',
    sgkInstrumentErrorValue: 0.5,
    sgkInstrumentErrorLabel: '±0,5 mL (½ ĐCNN)',
    realWorldToleranceLabel:
      'ASTM E1272 / ISO 4788: Cấp A ±0,50 mL · Cấp B ±1,00 mL (chưa rõ cấp A/B thực tế trên web)',
    readingAndUsageNoteVi:
      'Đặt ống thẳng đứng, đặt mắt ngang đúng đáy mặt khum lõm (meniscus) của nước. Khi đo V = V₂ - V₁, sai số đọc 2 lần cộng dồn; thể tích nhỏ (< 5 mL) có δ rất lớn.',
    rangeOptions: [
      { key: 'class-b', label: 'Class B (±1,00 mL — mặc định tham chiếu)' },
      { key: 'class-a', label: 'Class A (±0,50 mL)' },
      { key: 'difference', label: 'Đo hiệu dời chỗ V₂ - V₁ (2 lần đọc)' },
    ],
    resolveSgkAbsError: (_v, opts) => (opts?.rangeKey === 'difference' ? 1.0 : 0.5),
    resolveRealAbsError: (_v, opts) => {
      if (opts?.rangeKey === 'class-a' || opts?.cylinderClass === 'class-a') return 0.5;
      if (opts?.rangeKey === 'difference') return 1.41; // √(1² + 1²) hoặc ≤2 mL cộng dồn
      return 1.0;
    },
    resolveLeastCount: () => 1.0,
  },
  {
    id: 'beaker-100ml',
    archetypes: ['beaker-bomex-100'],
    assetIds: ['OL3D-EQP-BKR-100'],
    nameVi: 'Cốc đong chia vạch 100 mL',
    unit: 'mL',
    rangeLabel: '20 – 80 mL (dung tích 100 mL)',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'tt38-reference',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('tt38-reference'),
    modelSourceNoteVi:
      'Cốc mỏ thủy tinh ghi "APPROX."; vạch chia trên cốc chỉ dùng pha chế/ước lượng định tính theo ISO 3819.',
    leastCountValue: 10,
    leastCountLabel: '10 mL (hoặc 20 mL tùy vạch in)',
    sgkInstrumentErrorValue: 5,
    sgkInstrumentErrorLabel: '±5 mL (½ ĐCNN ước lượng)',
    realWorldToleranceLabel:
      'Khoảng ±5% dung tích toàn phần (~±5 mL ở mức đầy); không thay thế ống đong/pipet',
    readingAndUsageNoteVi:
      'Nếu đong thể tích nhỏ (vd 10–20 mL) bằng cốc 100 mL, sai số tương đối vượt quá 25%–50%. Hãy rót sang ống đong khi cần đo V chính xác.',
    resolveSgkAbsError: () => 5,
    resolveRealAbsError: () => 5,
    resolveLeastCount: () => 10,
  },
  {
    id: 'beaker-250ml',
    archetypes: ['beaker-250'],
    assetIds: ['OL3D-EQP-BKR-0001'],
    nameVi: 'Cốc đong chia vạch 250 mL',
    unit: 'mL',
    rangeLabel: '50 – 250 mL',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'tt38-reference',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('tt38-reference'),
    modelSourceNoteVi:
      'Vạch chia in trên thân cốc 250 mL chỉ để ước lượng thể tích, KHÔNG dùng để đo chính xác thể tích.',
    leastCountValue: 25,
    leastCountLabel: '25 mL',
    sgkInstrumentErrorValue: 12.5,
    sgkInstrumentErrorLabel: '±12,5 mL (½ ĐCNN ước lượng)',
    realWorldToleranceLabel:
      'Khoảng ±5% dung tích toàn phần (~±12,5 mL ở mức đầy); KHÔNG dùng đo thể tích chính xác',
    readingAndUsageNoteVi:
      'Dùng để chứa, đun nóng hoặc hứng nước từ bình tràn; sau khi hứng nước tràn nên đổ sang ống đong 100 mL để đọc thể tích chính xác.',
    resolveSgkAbsError: () => 12.5,
    resolveRealAbsError: () => 12.5,
    resolveLeastCount: () => 25,
  },
  {
    id: 'overflow-can-250ml',
    archetypes: ['overflow-can'],
    assetIds: ['OL3D-EQP-OVF-0001'],
    nameVi: 'Bình tràn Eureka 250 mL (mực vòi 210 mL)',
    unit: 'mL',
    rangeLabel: 'Mực xả vòi 210 mL',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Bình tràn không có thang chia đo trực tiếp; sai số phụ thuộc lực căng bề mặt tại miệng vòi và dụng cụ hứng (ống đong/cốc).',
    leastCountValue: null,
    leastCountLabel: 'Phụ thuộc ống đong hứng nước tràn (1 mL)',
    sgkInstrumentErrorValue: 0.5,
    sgkInstrumentErrorLabel: '±0,5 mL (theo ống đong hứng)',
    realWorldToleranceLabel:
      '±1,0 – 2,0 mL do giọt đọng vòi xả, sức căng bề mặt và dung sai ống đong hứng',
    readingAndUsageNoteVi:
      'Đổ nước vừa chạm miệng vòi, chờ ngừng nhỏ giọt hoàn toàn rồi mới thả nhẹ vật ngập nước.',
    resolveSgkAbsError: () => 0.5,
    resolveRealAbsError: () => 1.5,
    resolveLeastCount: () => 1.0,
  },
  {
    id: 'digital-stopwatch',
    archetypes: ['stopwatch'],
    assetIds: ['OL3D-EQP-STW-0001'],
    nameVi: 'Đồng hồ bấm giây hiện số',
    unit: 's',
    rangeLabel: '0 – 3600 s',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Mạch thạch anh có độ ổn định rất cao (~±0,001%), nhưng thao tác bấm tay thực tế bị chi phối bởi phản xạ người bấm (~0,1 s).',
    leastCountValue: 0.01,
    leastCountLabel: '0,01 s',
    sgkInstrumentErrorValue: 0.005,
    sgkInstrumentErrorLabel: '±0,005 s (½ ĐCNN)',
    realWorldToleranceLabel:
      'Thạch anh ~±0,001% thời gian đo; bấm tay thực tế cộng thêm độ trễ phản xạ người dùng ~0,1 s',
    readingAndUsageNoteVi:
      'Khi đo khoảng thời gian ngắn (< 2 s) bằng bấm tay, độ trễ phản xạ ~0,1 s làm δ rất lớn; nên đo 5–10 chu kỳ rồi chia trung bình hoặc dùng cổng quang.',
    rangeOptions: [
      { key: 'manual-reaction', label: 'Bấm tay (kèm phản xạ ~0,1 s)' },
      { key: 'quartz-only', label: 'Chỉ sai số mạch thạch anh (~0,001%)' },
    ],
    resolveSgkAbsError: () => 0.005,
    resolveRealAbsError: (val, opts) => {
      const quartzErr = Math.max(0.0001, Math.abs(val) * 0.00001);
      const includeReaction =
        opts?.rangeKey === 'quartz-only'
          ? false
          : opts?.includeStopwatchReactionDelay !== false;
      return includeReaction ? Number((quartzErr + 0.1).toFixed(4)) : Number(quartzErr.toFixed(5));
    },
    resolveLeastCount: () => 0.01,
  },
  {
    id: 'spring-dynamometer-1n',
    archetypes: ['spring-dynamometer-stb-1n'],
    assetIds: ['OL3D-EQP-DYN-1N'],
    nameVi: 'Lực kế lò xo 1 N',
    unit: 'N',
    rangeLabel: '0 – 1,0 N',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Thông số tham chiếu lực kế giảng dạy KHTN 1 N; chưa gắn chứng nhận kiểm định riêng trên web.',
    leastCountValue: 0.02,
    leastCountLabel: '0,02 N',
    sgkInstrumentErrorValue: 0.01,
    sgkInstrumentErrorLabel: '±0,01 N (½ ĐCNN)',
    realWorldToleranceLabel: 'Khoảng ±2% toàn thang (~±0,02 N) do trễ đàn hồi lò xo và ma sát trục',
    readingAndUsageNoteVi:
      'Chỉnh kim về vạch 0 theo đúng phương đo trước khi treo vật. Tránh đo lực quá nhỏ (< 0,1 N) vì sai số tương đối vượt ±20%.',
    resolveSgkAbsError: () => 0.01,
    resolveRealAbsError: () => 0.02,
    resolveLeastCount: () => 0.02,
  },
  {
    id: 'spring-dynamometer-2-5n',
    archetypes: ['spring-dynamometer-stb-2-5n'],
    assetIds: ['OL3D-EQP-DYN-2V5N'],
    nameVi: 'Lực kế lò xo 2,5 N',
    unit: 'N',
    rangeLabel: '0 – 2,5 N',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Thông số tham chiếu lực kế giảng dạy KHTN 2,5 N; chưa gắn chứng nhận kiểm định riêng trên web.',
    leastCountValue: 0.05,
    leastCountLabel: '0,05 N',
    sgkInstrumentErrorValue: 0.025,
    sgkInstrumentErrorLabel: '±0,025 N (½ ĐCNN)',
    realWorldToleranceLabel: 'Khoảng ±2% toàn thang (~±0,05 N)',
    readingAndUsageNoteVi:
      'Đặt mắt vuông góc với bảng chia độ khi đọc, không kéo vượt quá 2,5 N để tránh giãn vĩnh viễn lò xo.',
    resolveSgkAbsError: () => 0.025,
    resolveRealAbsError: () => 0.05,
    resolveLeastCount: () => 0.05,
  },
  {
    id: 'spring-dynamometer-5n',
    archetypes: ['spring-dynamometer-stb-5n'],
    assetIds: ['OL3D-EQP-DYN-5N'],
    nameVi: 'Lực kế lò xo 5 N',
    unit: 'N',
    rangeLabel: '0 – 5,0 N',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Thông số tham chiếu lực kế giảng dạy KHTN 5 N; chưa gắn chứng nhận kiểm định riêng trên web.',
    leastCountValue: 0.1,
    leastCountLabel: '0,1 N',
    sgkInstrumentErrorValue: 0.05,
    sgkInstrumentErrorLabel: '±0,05 N (½ ĐCNN)',
    realWorldToleranceLabel: 'Khoảng ±2% toàn thang (~±0,10 N)',
    readingAndUsageNoteVi:
      'Với vật nhẹ (< 0,5 N), nên chọn lực kế 1 N thay cho 5 N để giảm sai số tương đối δ = ΔF / F.',
    resolveSgkAbsError: () => 0.05,
    resolveRealAbsError: () => 0.1,
    resolveLeastCount: () => 0.1,
  },
  {
    id: 'liquid-thermometer',
    archetypes: ['thermometer'],
    assetIds: ['OL3D-EQP-THM-0001'],
    nameVi: 'Nhiệt kế chất lỏng -10 đến 110 °C',
    unit: '°C',
    rangeLabel: '-10 °C – 110 °C',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Nhiệt kế rượu/chất lỏng trường học; sai số thực tế phụ thuộc model (thường ±0,5 đến ±1,5 °C, điển hình ±1 °C).',
    leastCountValue: 1.0,
    leastCountLabel: '1 °C',
    sgkInstrumentErrorValue: 0.5,
    sgkInstrumentErrorLabel: '±0,5 °C (½ ĐCNN)',
    realWorldToleranceLabel: 'Điển hình ~±1 °C (tùy model từ ±0,5 đến ±1,5 °C)',
    readingAndUsageNoteVi:
      'Nhúng bầu nhiệt kế ngập trong chất lỏng (không chạm đáy/thành bình đang đun), chờ cột chất lỏng ổn định rồi đọc ngang tầm mắt.',
    resolveSgkAbsError: () => 0.5,
    resolveRealAbsError: () => 1.0,
    resolveLeastCount: () => 1.0,
  },
  {
    id: 'dc-ammeter-06a-3a',
    archetypes: ['dc-ammeter'],
    assetIds: ['OL3D-EQP-DC-AMM-0001'],
    nameVi: 'Ampe kế DC 2 thang đo (0,6 A / 3 A)',
    unit: 'A',
    rangeLabel: 'Thang 0,6 A & Thang 3 A',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'tt38-reference',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('tt38-reference'),
    modelSourceNoteVi:
      'Lưu ý minh bạch: Thang 0,6 A trên web khác với thang 1 A trong Thông tư 38/2021; chưa gắn model/chứng nhận kiểm định riêng trên web.',
    leastCountValue: 0.1,
    leastCountLabel: '0,1 A (theo chuẩn thang 3 A) · 0,02 A (trên vạch thang 0,6 A)',
    sgkInstrumentErrorValue: 0.05,
    sgkInstrumentErrorLabel: '±0,05 A (½ ĐCNN 0,1 A) · ±0,01 A (thang 0,6 A chia 0,02 A)',
    realWorldToleranceLabel:
      'Cấp chính xác 2,5 toàn thang (Class 2.5 FS): thang 0,6 A → ±0,015 A · thang 3 A → ±0,075 A',
    readingAndUsageNoteVi:
      'Mắc nối tiếp đúng cực (+) (-). Luôn ước lượng dòng tối đa để chọn thang 0,6 A khi I < 0,6 A giúp giảm 5× sai số tuyệt đối.',
    rangeOptions: [
      { key: '0.6A', label: 'Thang 0,6 A (Class 2.5 FS → ±0,015 A)' },
      { key: '3A', label: 'Thang 3 A (Class 2.5 FS → ±0,075 A)' },
    ],
    resolveSgkAbsError: (_v, opts) => (opts?.rangeKey === '0.6A' ? 0.01 : 0.05),
    resolveRealAbsError: (_v, opts) => (opts?.rangeKey === '3A' ? 0.075 : 0.015),
    resolveLeastCount: (opts) => (opts?.rangeKey === '0.6A' ? 0.02 : 0.1),
  },
  {
    id: 'dc-voltmeter-6v-12v',
    archetypes: ['dc-voltmeter'],
    assetIds: ['OL3D-EQP-DC-VOLT-0001'],
    nameVi: 'Vôn kế DC 2 thang đo (6 V / 12 V)',
    unit: 'V',
    rangeLabel: 'Thang 6 V & Thang 12 V',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'tt38-reference',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('tt38-reference'),
    modelSourceNoteVi:
      'Đối chiếu cấu hình Vôn kế DC giảng dạy (cấp 2,5 toàn thang); chưa gắn chứng nhận kiểm định riêng trên web.',
    leastCountValue: 0.1,
    leastCountLabel: '0,1 V (chuẩn SGK) · 0,2 V (thang 12 V)',
    sgkInstrumentErrorValue: 0.05,
    sgkInstrumentErrorLabel: '±0,05 V (½ ĐCNN 0,1 V)',
    realWorldToleranceLabel:
      'Cấp chính xác 2,5 toàn thang (Class 2.5 FS): thang 6 V → ±0,15 V · thang 12 V → ±0,30 V',
    readingAndUsageNoteVi:
      'Mắc song song với đoạn mạch cần đo; dùng thang 6 V khi U ≤ 6 V để tăng độ chính xác gấp đôi so với thang 12 V.',
    rangeOptions: [
      { key: '6V', label: 'Thang 6 V (Class 2.5 FS → ±0,15 V)' },
      { key: '12V', label: 'Thang 12 V (Class 2.5 FS → ±0,30 V)' },
    ],
    resolveSgkAbsError: () => 0.05,
    resolveRealAbsError: (_v, opts) => (opts?.rangeKey === '12V' ? 0.3 : 0.15),
    resolveLeastCount: (opts) => (opts?.rangeKey === '12V' ? 0.2 : 0.1),
  },
  {
    id: 'galvanometer-center-zero',
    archetypes: ['galvanometer'],
    assetIds: ['OL3D-EQP-GLV-0001'],
    nameVi: 'Điện kế chỉ thị 0 ở giữa (Galvanometer)',
    unit: 'μA',
    rangeLabel: '-50 – 0 – +50 μA (chỉ thị)',
    toleranceCategory: 'null-indicator',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Chưa rõ model và nội trở thực tế trên web; vai trò chính là phát hiện dòng cảm ứng, cực tính và điểm cân bằng 0 chứ không đo định lượng chuẩn.',
    leastCountValue: 5,
    leastCountLabel: '5 μA/vạch (chỉ thị tương đối)',
    sgkInstrumentErrorValue: null,
    sgkInstrumentErrorLabel: 'Không quy thành sai số đo định lượng',
    realWorldToleranceLabel:
      'Dùng phát hiện có dòng điện, chiều dòng và điểm 0 (null detector); không thay thế ampe kế định lượng',
    readingAndUsageNoteVi:
      'Quan sát chiều lệch kim (trái/phải) để nhận biết chiều dòng điện cảm ứng và sự đổi chiều khi đưa nam châm vào/ra.',
    resolveSgkAbsError: () => null,
    resolveRealAbsError: () => null,
    resolveLeastCount: () => 5,
  },
  {
    id: 'acoustic-oscilloscope',
    archetypes: ['acoustic-oscilloscope'],
    assetIds: ['OL3D-EQP-OSC-0001'],
    nameVi: 'Dao động ký (Oscilloscope)',
    unit: 'ms / div',
    rangeLabel: '20 Hz – 20 kHz (âm học)',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Chưa rõ model cụ thể trên web; thông số ±2% trục dọc/ngang chỉ mang tính tham chiếu điển hình.',
    leastCountValue: 0.1,
    leastCountLabel: '~0,1 ô lưới chia (div) trên màn hình',
    sgkInstrumentErrorValue: null,
    sgkInstrumentErrorLabel: 'Theo bước đọc lưới ~0,1 div × hệ số Time/Div hoặc Volts/Div',
    realWorldToleranceLabel:
      'Đọc lưới ~0,1 div; tham chiếu độ chính xác khuếch đại dọc / quét ngang ~±2% (tùy model)',
    readingAndUsageNoteVi:
      'Điều chỉnh Time/Div sao cho màn hình hiển thị 2–4 chu kỳ rõ nét để giảm sai số đọc theo vạch lưới.',
    resolveSgkAbsError: () => null,
    resolveRealAbsError: (val) => (Math.abs(val) > 0 ? Number((Math.abs(val) * 0.02).toFixed(4)) : null),
    resolveLeastCount: () => 0.1,
  },
  {
    id: 'universal-ph-paper',
    archetypes: ['ph-paper-booklet', 'ph-paper-strip'],
    assetIds: ['OL3D-EQP-PHP-0001', 'OL3D-EQP-PHP-0002'],
    nameVi: 'Giấy đo pH vạn năng (pH 1–14)',
    unit: 'pH',
    rangeLabel: '1 – 14 (14 bậc màu nguyên)',
    toleranceCategory: 'semi-quantitative-scale',
    modelSourceStatus: 'nominal-only',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('nominal-only'),
    modelSourceNoteVi:
      'Thang màu chuẩn so sánh trực quan; kết quả chỉ mang tính bán định lượng theo bậc nguyên.',
    leastCountValue: 1,
    leastCountLabel: 'Bước nguyên 1 pH (thang màu 1–14)',
    sgkInstrumentErrorValue: null,
    sgkInstrumentErrorLabel: 'Thang bán định lượng từng bước nguyên 1 pH (KHÔNG ghi ±0,5 pH)',
    realWorldToleranceLabel:
      'Phép đo bán định lượng theo bậc 1 pH; chịu ảnh hưởng ánh sáng và mắt so màu (nếu cần lẻ dùng pH kế điện tử)',
    readingAndUsageNoteVi:
      'Nhúng nhanh mẩu giấy vào dung dịch và so màu ngay với bảng chuẩn 1–14 dưới ánh sáng trắng.',
    resolveSgkAbsError: () => null,
    resolveRealAbsError: () => null,
    resolveLeastCount: () => 1,
  },
  {
    id: 'magnetic-compass-stand',
    archetypes: ['compass-needle-stand'],
    assetIds: ['OL3D-EQP-CMP-0001'],
    nameVi: 'La bàn / Kim nam châm chia độ',
    unit: '°',
    rangeLabel: '0° – 360°',
    toleranceCategory: 'measurement-error',
    modelSourceStatus: 'unverified-model',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('unverified-model'),
    modelSourceNoteVi:
      'Chưa rõ model la bàn cụ thể trên web; góc lệch thực tế còn phụ thuộc độ từ thiên địa phương và vật sắt từ xung quanh.',
    leastCountValue: 5,
    leastCountLabel: '5° (vạch mặt chia điển hình)',
    sgkInstrumentErrorValue: 2.5,
    sgkInstrumentErrorLabel: 'Đọc ~±2,5° (phụ thuộc mặt chia 5°)',
    realWorldToleranceLabel:
      'Đọc trên mặt chia (~±2,5° với vạch 5°) + độ lệch từ thiên địa phương và nhiễu từ trường xung quanh',
    readingAndUsageNoteVi:
      'Đặt xa nam châm, dây dẫn mang dòng lớn và khung thép để đọc đúng hướng Bắc địa từ.',
    resolveSgkAbsError: () => 2.5,
    resolveRealAbsError: () => 2.5,
    resolveLeastCount: () => 5,
  },
  {
    id: 'fixed-resistor-4band-10ohm',
    archetypes: ['dc-resistor'],
    assetIds: ['OL3D-EQP-DC-RES-0001'],
    nameVi: 'Điện trở cố định 4 vòng màu (mẫu 10 Ω)',
    unit: 'Ω',
    rangeLabel: '5 Ω – 300 Ω (chuẩn 10 Ω)',
    toleranceCategory: 'manufacturing-tolerance',
    modelSourceStatus: 'nominal-only',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('nominal-only'),
    modelSourceNoteVi:
      'Phân loại rõ là DUNG SAI CHẾ TẠO (linh kiện thụ động theo vạch màu chuẩn IEC 60062), KHÔNG phải sai số phép đo của đồng hồ.',
    leastCountValue: null,
    leastCountLabel: 'Mã hóa bằng 4 vòng màu (không phải dụng cụ đo)',
    sgkInstrumentErrorValue: null,
    sgkInstrumentErrorLabel: 'Không có sai số đo (chỉ có dung sai chế tạo theo vạch màu)',
    realWorldToleranceLabel:
      'Dung sai chế tạo 4 vòng màu (mẫu 10 Ω): Vàng kim ±5% (9,5–10,5 Ω) · Bạc ±10% (9,0–11,0 Ω)',
    readingAndUsageNoteVi:
      'Khi đo kiểm chứng Định luật Ohm (R = U/I), giá trị thực của điện trở 10 Ω có thể nằm trong dải 9,5–10,5 Ω (vạch vàng kim ±5%) cộng hiệu ứng tăng nhiệt.',
    rangeOptions: [
      { key: 'gold-5pct', label: 'Vòng 4 Vàng kim (±5% · 9,5–10,5 Ω)' },
      { key: 'silver-10pct', label: 'Vòng 4 Bạc (±10% · 9–11 Ω)' },
    ],
    resolveSgkAbsError: () => null,
    resolveRealAbsError: (val, opts) => {
      const rNominal = Math.abs(val) > 0 ? Math.abs(val) : 10;
      const pct =
        opts?.rangeKey === 'silver-10pct' || opts?.resistorBand === 'silver-10pct'
          ? 0.1
          : 0.05;
      return Number((rNominal * pct).toFixed(3));
    },
    resolveLeastCount: () => null,
  },
  {
    id: 'sliding-rheostat-20ohm',
    archetypes: ['dc-rheostat-20'],
    assetIds: ['OL3D-EQP-DC-RHEO-0001'],
    nameVi: 'Biến trở con chạy 20 Ω – 2 A',
    unit: 'Ω',
    rangeLabel: '0 – 20 Ω (danh định)',
    toleranceCategory: 'manufacturing-tolerance',
    modelSourceStatus: 'nominal-only',
    modelSourceStatusLabelVi: getModelStatusBadgeLabelVi('nominal-only'),
    modelSourceNoteVi:
      'Biến trở con chạy là phần tử điều chỉnh, KHÔNG có thước vạch Ω cố định dọc theo con chạy; tổng trở nằm trong vùng dung sai chế tạo.',
    leastCountValue: null,
    leastCountLabel: 'Không có vạch Ω cố định theo vị trí con chạy',
    sgkInstrumentErrorValue: null,
    sgkInstrumentErrorLabel: 'Không phải dụng cụ đo trực tiếp giá trị Ω',
    realWorldToleranceLabel:
      'Tổng điện trở danh định trong khoảng ±10% (18–22 Ω cho loại 20 Ω); giá trị tại vị trí con chạy phụ thuộc tiếp xúc cơ khí',
    readingAndUsageNoteVi:
      'Để biết giá trị đang chỉnh chính xác, phải dùng Ampe kế và Vôn kế đo U, I trong mạch rồi tính R.',
    resolveSgkAbsError: () => null,
    resolveRealAbsError: (val) => Number(((Math.abs(val) > 0 ? Math.abs(val) : 20) * 0.1).toFixed(2)),
    resolveLeastCount: () => null,
  },
];

const SPEC_BY_ID = new Map<string, InstrumentMetrologySpec>();
const SPEC_BY_ASSET_ID = new Map<string, InstrumentMetrologySpec>();
const SPEC_BY_ARCHETYPE = new Map<ProceduralArchetype, InstrumentMetrologySpec>();

for (const spec of INSTRUMENT_METROLOGY_SPECS) {
  SPEC_BY_ID.set(spec.id, spec);
  for (const aid of spec.assetIds) {
    SPEC_BY_ASSET_ID.set(aid, spec);
  }
  for (const arch of spec.archetypes) {
    SPEC_BY_ARCHETYPE.set(arch, spec);
  }
}

export function getInstrumentMetrologySpec(
  assetOrKey?: AssetDefinition | ProceduralArchetype | string | null,
): InstrumentMetrologySpec | null {
  if (!assetOrKey) return null;
  if (typeof assetOrKey === 'string') {
    return (
      SPEC_BY_ID.get(assetOrKey) ??
      SPEC_BY_ASSET_ID.get(assetOrKey) ??
      SPEC_BY_ARCHETYPE.get(assetOrKey as ProceduralArchetype) ??
      null
    );
  }
  return (
    SPEC_BY_ASSET_ID.get(assetOrKey.assetId) ??
    SPEC_BY_ARCHETYPE.get(assetOrKey.geometry.proceduralArchetype) ??
    null
  );
}

export function computeInstrumentErrorBreakdown(
  assetOrKey: AssetDefinition | ProceduralArchetype | string,
  measuredValue: number | null | undefined,
  options?: MetrologyContextOptions,
): InstrumentErrorBreakdown | null {
  const spec = getInstrumentMetrologySpec(assetOrKey);
  if (!spec) return null;

  const val =
    typeof measuredValue === 'number' && Number.isFinite(measuredValue)
      ? measuredValue
      : null;

  const lc = spec.resolveLeastCount ? spec.resolveLeastCount(options) : spec.leastCountValue;
  const leastCountText =
    lc !== null
      ? `${Number(lc.toFixed(4)).toString().replace('.', ',')} ${spec.unit}`
      : spec.leastCountLabel;

  const sgkAbs =
    spec.resolveSgkAbsError && val !== null
      ? spec.resolveSgkAbsError(val, options)
      : spec.resolveSgkAbsError
        ? spec.resolveSgkAbsError(0, options)
        : spec.sgkInstrumentErrorValue;

  const sgkAbsText =
    sgkAbs !== null ? formatSignedTolerance(sgkAbs, spec.unit) : spec.sgkInstrumentErrorLabel;

  const realAbs =
    spec.resolveRealAbsError && val !== null
      ? spec.resolveRealAbsError(val, options)
      : spec.resolveRealAbsError
        ? spec.resolveRealAbsError(0, options)
        : null;

  const realAbsText =
    realAbs !== null ? formatSignedTolerance(realAbs, spec.unit) : spec.realWorldToleranceLabel;

  const sgkRel = computeRelativeErrorPercent(sgkAbs, val);
  const realRel = computeRelativeErrorPercent(realAbs, val);

  let relativeErrorInsightVi =
    'Sai số tương đối δ = (Δx / |x|) × 100% — giá trị đo càng nhỏ thì δ càng lớn.';
  if (spec.toleranceCategory === 'manufacturing-tolerance') {
    relativeErrorInsightVi =
      'Đây là dung sai chế tạo danh định của linh kiện, không phải sai số phép đo của dụng cụ.';
  } else if (spec.toleranceCategory === 'semi-quantitative-scale') {
    relativeErrorInsightVi =
      'Giấy pH đọc theo từng bậc nguyên 1–14 (bán định lượng); không áp dụng sai số nửa ĐCNN (±0,5 pH).';
  } else if (spec.toleranceCategory === 'null-indicator') {
    relativeErrorInsightVi =
      'Điện kế dùng phát hiện dòng, chiều dòng và điểm 0 cân bằng; không quy chuẩn sai số % định lượng.';
  } else if (val !== null && Math.abs(val) < 1e-9) {
    relativeErrorInsightVi =
      'Khi giá trị đo bằng 0, phép chia δ = Δx / x không xác định; đặt mẫu đo khác 0 để đánh giá δ.';
  } else if (realRel !== null && realRel > 10) {
    relativeErrorInsightVi = `Giá trị đo nhỏ khiến δ thực tế tăng lên ${formatRelativeErrorPercent(
      realRel,
    )} — nên đổi dụng cụ/thang đo nhỏ hơn để tăng độ chính xác.`;
  } else if (realRel !== null) {
    relativeErrorInsightVi = `Tại x = ${Number(val!.toFixed(3)).toString().replace('.', ',')} ${
      spec.unit
    }: δ_SGK = ${formatRelativeErrorPercent(sgkRel)} · δ_thực = ${formatRelativeErrorPercent(
      realRel,
    )}.`;
  }

  return {
    spec,
    measuredValue: val,
    unit: spec.unit,
    leastCount: lc,
    leastCountText,
    sgkAbsError: sgkAbs,
    sgkAbsErrorText: sgkAbsText,
    sgkRelativeErrorPercent: sgkRel,
    sgkRelativeErrorText: formatRelativeErrorPercent(sgkRel),
    realAbsError: realAbs,
    realAbsErrorText: realAbsText,
    realRelativeErrorPercent: realRel,
    realRelativeErrorText: formatRelativeErrorPercent(realRel),
    toleranceCategory: spec.toleranceCategory,
    modelSourceStatus: spec.modelSourceStatus,
    statusBadgeText: spec.modelSourceStatusLabelVi,
    provenanceNote: spec.modelSourceNoteVi,
    relativeErrorInsightVi,
  };
}

// ============================================================================
// CƠ CHẾ BẬT / TẮT MÔ PHỎNG SAI SỐ THỰC TẾ (KHÔNG PHÁ DỮ LIỆU GỐC)
// ============================================================================

export interface RealisticErrorSimulationSettings {
  enabled: boolean;
  includeStopwatchReactionDelay: boolean;
  balanceProfile: BalanceToleranceProfile;
  cylinderClass: CylinderAccuracyClass;
  weightClass: OimlR111Class;
  resistorBand: ResistorToleranceBand;
  seedSalt: number;
}

const STORAGE_KEY = 'openlab3d:realistic-error-sim:v1';

const DEFAULT_SETTINGS: RealisticErrorSimulationSettings = {
  enabled: false,
  includeStopwatchReactionDelay: true,
  balanceProfile: 'school-typical',
  cylinderClass: 'unknown-class-b-ref',
  weightClass: 'M1',
  resistorBand: 'gold-5pct',
  seedSalt: 1,
};

function loadInitialSettings(): RealisticErrorSimulationSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<RealisticErrorSimulationSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      includeStopwatchReactionDelay:
        parsed.includeStopwatchReactionDelay !== undefined
          ? Boolean(parsed.includeStopwatchReactionDelay)
          : true,
      balanceProfile:
        parsed.balanceProfile === 'oiml-r76-ii' ? 'oiml-r76-ii' : 'school-typical',
      cylinderClass:
        parsed.cylinderClass === 'class-a' || parsed.cylinderClass === 'class-b'
          ? parsed.cylinderClass
          : 'unknown-class-b-ref',
      weightClass:
        parsed.weightClass === 'F2' || parsed.weightClass === 'M2'
          ? parsed.weightClass
          : 'M1',
      resistorBand:
        parsed.resistorBand === 'silver-10pct' ? 'silver-10pct' : 'gold-5pct',
      seedSalt:
        typeof parsed.seedSalt === 'number' && Number.isFinite(parsed.seedSalt)
          ? Math.max(1, Math.round(parsed.seedSalt))
          : 1,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

type Listener = () => void;

class RealisticErrorSimulationStore {
  private state: RealisticErrorSimulationSettings = loadInitialSettings();
  private listeners = new Set<Listener>();

  getState(): RealisticErrorSimulationSettings {
    return this.state;
  }

  private persist(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch {
      // ignore storage quota errors
    }
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setEnabled(enabled: boolean): void {
    if (this.state.enabled === enabled) return;
    this.state = { ...this.state, enabled };
    this.persist();
    this.emit();
  }

  toggleEnabled(): void {
    this.setEnabled(!this.state.enabled);
  }

  updateSettings(patch: Partial<RealisticErrorSimulationSettings>): void {
    this.state = { ...this.state, ...patch };
    this.persist();
    this.emit();
  }

  rerollTrialSeed(): void {
    this.state = { ...this.state, seedSalt: this.state.seedSalt + 1 };
    this.persist();
    this.emit();
  }
}

export const realisticErrorSimulationStore = new RealisticErrorSimulationStore();

export function useRealisticErrorSimulation(): {
  settings: RealisticErrorSimulationSettings;
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  updateSettings: (patch: Partial<RealisticErrorSimulationSettings>) => void;
  rerollTrialSeed: () => void;
} {
  const [settings, setSettings] = useState<RealisticErrorSimulationSettings>(() =>
    realisticErrorSimulationStore.getState(),
  );

  useEffect(() => {
    return realisticErrorSimulationStore.subscribe(() => {
      setSettings(realisticErrorSimulationStore.getState());
    });
  }, []);

  return {
    settings,
    setEnabled: (enabled) => realisticErrorSimulationStore.setEnabled(enabled),
    toggleEnabled: () => realisticErrorSimulationStore.toggleEnabled(),
    updateSettings: (patch) => realisticErrorSimulationStore.updateSettings(patch),
    rerollTrialSeed: () => realisticErrorSimulationStore.rerollTrialSeed(),
  };
}

/**
 * Hàm băm tất định (deterministic PRNG) tạo số thực trong [-1, +1]
 * để mỗi lần bật mô phỏng cho ra độ lệch ổn định, không nhấp nháy từng frame 3D.
 */
function deterministicUnitSignedNoise(seedStr: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Map to [-1, +1], avoiding exact 0 so simulated deviation is visible when enabled
  const norm = ((h >>> 0) % 20001) / 10000 - 1;
  if (Math.abs(norm) < 0.28) {
    return norm >= 0 ? 0.42 : -0.42;
  }
  return norm;
}

export interface SimulatedReadingResult {
  displayedValue: number;
  groundTruthValue: number;
  appliedDeviation: number;
  isSimulated: boolean;
  leastCount: number | null;
  toleranceBound: number | null;
  relativeErrorPercent: number | null;
}

/**
 * Tính giá trị hiển thị ở ranh giới đọc/3D khi công tắc "Mô phỏng sai số thực tế" BẬT.
 * KHÔNG BAO GIỜ ghi đè lên `SceneInstance` hay `AssetDefinition` gốc.
 */
export function computeSimulatedInstrumentReading(
  assetOrKey: AssetDefinition | ProceduralArchetype | string,
  groundTruthValue: number,
  instanceId: string,
  options?: MetrologyContextOptions & {
    forceEnabled?: boolean;
    minClamp?: number;
    maxClamp?: number;
    preserveZero?: boolean;
  },
): SimulatedReadingResult {
  const settings = realisticErrorSimulationStore.getState();
  const isEnabled = options?.forceEnabled ?? settings.enabled;
  const spec = getInstrumentMetrologySpec(assetOrKey);

  if (!spec || !isEnabled || !Number.isFinite(groundTruthValue)) {
    return {
      displayedValue: groundTruthValue,
      groundTruthValue,
      appliedDeviation: 0,
      isSimulated: false,
      leastCount: spec?.leastCountValue ?? null,
      toleranceBound: null,
      relativeErrorPercent: null,
    };
  }

  const preserveZero = options?.preserveZero !== false;
  if (preserveZero && Math.abs(groundTruthValue) < 1e-9) {
    return {
      displayedValue: 0,
      groundTruthValue: 0,
      appliedDeviation: 0,
      isSimulated: true,
      leastCount: spec.resolveLeastCount ? spec.resolveLeastCount(options) : spec.leastCountValue,
      toleranceBound: null,
      relativeErrorPercent: null,
    };
  }

  const mergedOpts: MetrologyContextOptions = {
    balanceProfile: settings.balanceProfile,
    cylinderClass: settings.cylinderClass,
    weightClass: settings.weightClass,
    resistorBand: settings.resistorBand,
    includeStopwatchReactionDelay: settings.includeStopwatchReactionDelay,
    ...options,
  };

  const lc = spec.resolveLeastCount ? spec.resolveLeastCount(mergedOpts) : spec.leastCountValue;
  const toleranceBound = spec.resolveRealAbsError
    ? spec.resolveRealAbsError(groundTruthValue, mergedOpts)
    : null;

  if (toleranceBound === null || toleranceBound <= 0) {
    return {
      displayedValue: groundTruthValue,
      groundTruthValue,
      appliedDeviation: 0,
      isSimulated: false,
      leastCount: lc,
      toleranceBound: null,
      relativeErrorPercent: null,
    };
  }

  // Với đồng hồ bấm giây bấm tay, phản xạ người dùng thường trễ dương (bấm chậm 0..+0.15s)
  let rawDelta: number;
  if (
    spec.id === 'digital-stopwatch' &&
    mergedOpts.includeStopwatchReactionDelay !== false &&
    mergedOpts.rangeKey !== 'quartz-only'
  ) {
    const unitSigned = deterministicUnitSignedNoise(
      `${spec.id}:${instanceId}:${mergedOpts.rangeKey ?? 'default'}:${Math.round(
        groundTruthValue * 100,
      )}:${settings.seedSalt}`,
    );
    // Độ trễ phản xạ thực tế thường nằm trong [0.05, 0.14] s (trung bình ~0.10 s)
    rawDelta = 0.095 + unitSigned * 0.045;
  } else {
    const bucket = lc && lc > 0 ? Math.round(groundTruthValue / lc) : Math.round(groundTruthValue * 100);
    const unitSigned = deterministicUnitSignedNoise(
      `${spec.id}:${instanceId}:${mergedOpts.rangeKey ?? 'default'}:${bucket}:${settings.seedSalt}`,
    );
    rawDelta = unitSigned * toleranceBound;
  }

  let candidate = groundTruthValue + rawDelta;
  if (lc && lc > 0) {
    candidate = Math.round(candidate / lc) * lc;
    // Làm tròn số dấu phẩy động sạch theo ĐCNN
    const decimals = lc < 0.01 ? 3 : lc < 0.1 ? 2 : lc < 1 ? 2 : 1;
    candidate = Number(candidate.toFixed(decimals));
  } else {
    candidate = Number(candidate.toFixed(4));
  }

  if (typeof options?.minClamp === 'number') {
    candidate = Math.max(options.minClamp, candidate);
  }
  if (typeof options?.maxClamp === 'number') {
    candidate = Math.min(options.maxClamp, candidate);
  }

  const appliedDeviation = Number((candidate - groundTruthValue).toFixed(4));
  const relPct = computeRelativeErrorPercent(toleranceBound, candidate);

  return {
    displayedValue: candidate,
    groundTruthValue,
    appliedDeviation,
    isSimulated: true,
    leastCount: lc,
    toleranceBound,
    relativeErrorPercent: relPct,
  };
}
