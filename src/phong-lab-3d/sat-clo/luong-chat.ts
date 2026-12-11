/**
 * feClStoich.ts — Tính định lượng RIÊNG cho phản ứng Dây sắt cháy trong
 * khí Clo (2Fe + 3Cl₂ → 2FeCl₃) của OpenLab 3D.
 *
 * Module thuần logic (không import three.js), ranh giới rõ ràng với code
 * hiển thị: nhận lượng chất đầu vào (gam / mL khí), trả về chất hết /
 * chất dư / sản phẩm bằng công thức tổng quát — KHÔNG hard-code theo
 * từng lượng mẫu.
 *
 * SỐ LIỆU THEO STOICHIOMETRY-SPEC.md (mục 2–4, R16):
 *  - M làm tròn theo SGK: Fe = 56, Cl₂ = 71, FeCl₃ = 162,5 g/mol.
 *  - Thể tích mol khí V_m = 24,79 L/mol (điều kiện chuẩn 25 °C, 1 bar —
 *    SGK mới; KHÔNG dùng 22,4 đktc cũ).
 *  - Bình nón 250 mL chứa đầy khí Cl₂ ở ~25 °C, 1 atm:
 *    n(Cl₂) = 0,250 / 24,79 = 0,0101 mol.
 *  - Điểm vừa đủ: m(Fe) = (2/3) × 0,0101 × 56 = 0,38 g.
 *  - Dây sắt chuẩn ~1 g → Cl₂ luôn là chất hết (cháy hết tối đa ~0,38 g
 *    Fe — hiển thị làm tròn ~0,4 g), dây cháy dở, màu vàng lục nhạt dần.
 *  - Mẩu than ~0,2 g ở đầu dây chỉ làm mồi lửa (cháy trước tạo nhiệt
 *    cho sắt cháy), KHÔNG tính vào phương trình chính.
 *  - Lớp cát lót đáy là vật liệu trơ, không tham gia phản ứng.
 *  - Sau khi phun nước hòa tan: dung dịch FeCl₃ có pH ≈ 2–3 (Fe³⁺ thủy
 *    phân mạnh — giá trị ước tính ở mức PTN, theo STOICHIOMETRY-SPEC
 *    mục 2 bước 4); quỳ tím xanh → ĐỎ.
 *
 * Module này sẽ được THAY BẰNG engine định lượng chung
 * (src/phong-lab-3d/hoa-chat/dinh-luong.ts — solveStoichiometry
 * ('fe-cl', …)) ở đợt định lượng tổng quát sắp tới; giao diện hàm
 * solveFeClStoich được thiết kế để việc thay thế chỉ đổi phần gọi hàm,
 * không đổi logic hiển thị (xem FE-CL-SPEC.md mục 5).
 */

export const FE_CL_EQUATION = '2Fe + 3Cl₂ → 2FeCl₃';

/** Khối lượng mol làm tròn theo SGK (g/mol). */
export const FE_MOLAR_MASS_G_PER_MOL = 56;
export const CL2_MOLAR_MASS_G_PER_MOL = 71;
export const FECL3_MOLAR_MASS_G_PER_MOL = 162.5;

/** Thể tích mol khí ở điều kiện chuẩn 25 °C, 1 bar (SGK mới). */
export const FE_CL_MOLAR_VOLUME_L_PER_MOL = 24.79;

/** Thể tích bình nón chứa khí clo (mL). */
export const FE_CL_FLASK_VOLUME_ML = 250;

/** Khối lượng dây sắt chuẩn trong app (g) — ước tính hợp lý theo
 *  FE-CL-SPEC.md (dây Ø ~1 mm, dài ~15 cm, cuộn lò xo dài ~3 cm;
 *  tính từ D = 7,86 g/cm³). KHÔNG phải quy định SGK (SGK không ghi
 *  số gam — thí nghiệm định tính). */
export const FE_WIRE_MASS_G = 1;

/** Khối lượng mẩu than nhỏ gắn đầu dây (g) — chỉ làm mồi lửa. */
export const FE_CHARCOAL_MASS_G = 0.2;

/** Lượng nước bình tia phun mỗi lần (mL) để hòa tan FeCl₃. */
export const FE_WATER_SPRAY_ML = 10;

/** Dung tích bình tia (mL). */
export const FE_WASH_BOTTLE_CAPACITY_ML = 250;

/** Số mol Cl₂ trong bình nón 250 mL chứa đầy ở ~25 °C, 1 atm. */
export function feCl2MolesInFlask(): number {
  return FE_CL_FLASK_VOLUME_ML / 1000 / FE_CL_MOLAR_VOLUME_L_PER_MOL;
}

/** Khối lượng dây sắt vừa đủ với bình clo 250 mL (g). */
export function feStoichiometricMassG(): number {
  return (2 / 3) * feCl2MolesInFlask() * FE_MOLAR_MASS_G_PER_MOL;
}

export type FeClLimiting = 'fe' | 'cl2' | 'exact' | 'none';

export interface FeClStoichResult {
  /** Số mol Fe đã cho vào. */
  feMoles: number;
  /** Số mol Cl₂ có trong bình. */
  cl2Moles: number;
  /** Chất hết ('none' khi chưa cho Fe vào / lượng = 0). */
  limitingId: FeClLimiting;
  /** Hai chất vừa đủ (cùng hết). */
  isExact: boolean;
  /** Số mol Fe đã phản ứng. */
  feReactedMoles: number;
  /** Khối lượng Fe đã phản ứng (g). */
  feReactedG: number;
  /** Khối lượng Fe còn dư, chưa cháy hết (g). */
  feRemainingG: number;
  /** Số mol Cl₂ đã phản ứng. */
  cl2ReactedMoles: number;
  /** Thể tích Cl₂ còn dư trong bình (mL, ở 25 °C, 1 bar). */
  cl2RemainingMl: number;
  /** Số mol FeCl₃ tạo thành. */
  feCl3Moles: number;
  /** Khối lượng FeCl₃ tạo thành (g). */
  feCl3MassG: number;
  /** Số mol phản ứng đã chạy (theo chất hết) — để viewport tỉ lệ hiệu ứng. */
  extentMoles: number;
}

/**
 * Giải định lượng tổng quát cho 2Fe + 3Cl₂ → 2FeCl₃ với BẤT KỲ lượng
 * Fe nào người dùng cho vào (bình clo luôn là 250 mL đầy):
 *  1. Đổi ra mol: n(Fe) = m / 56; n(Cl₂) = 0,250 / 24,79.
 *  2. So sánh n(Fe)/2 với n(Cl₂)/3 — thương nhỏ hơn là chất hết.
 *  3. Sản phẩm tính theo chất hết; chất dư = ban đầu − đã phản ứng.
 */
export function solveFeClStoich(feMassG: number): FeClStoichResult {
  const feMoles = Math.max(0, feMassG) / FE_MOLAR_MASS_G_PER_MOL;
  const cl2Moles = feCl2MolesInFlask();
  if (feMoles <= 0) {
    return {
      feMoles: 0,
      cl2Moles,
      limitingId: 'none',
      isExact: false,
      feReactedMoles: 0,
      feReactedG: 0,
      feRemainingG: Math.max(0, feMassG),
      cl2ReactedMoles: 0,
      cl2RemainingMl: FE_CL_FLASK_VOLUME_ML,
      feCl3Moles: 0,
      feCl3MassG: 0,
      extentMoles: 0,
    };
  }
  const feRatio = feMoles / 2;
  const cl2Ratio = cl2Moles / 3;
  const eps = 1e-12;
  let limitingId: FeClLimiting;
  if (Math.abs(feRatio - cl2Ratio) <= eps) limitingId = 'exact';
  else if (feRatio < cl2Ratio) limitingId = 'fe';
  else limitingId = 'cl2';
  const extentMoles = Math.min(feRatio, cl2Ratio);
  const feReactedMoles = extentMoles * 2;
  const cl2ReactedMoles = extentMoles * 3;
  const feCl3Moles = extentMoles * 2;
  return {
    feMoles,
    cl2Moles,
    limitingId,
    isExact: limitingId === 'exact',
    feReactedMoles,
    feReactedG: feReactedMoles * FE_MOLAR_MASS_G_PER_MOL,
    feRemainingG: (feMoles - feReactedMoles) * FE_MOLAR_MASS_G_PER_MOL,
    cl2ReactedMoles,
    cl2RemainingMl:
      (cl2Moles - cl2ReactedMoles) * FE_CL_MOLAR_VOLUME_L_PER_MOL * 1000,
    feCl3Moles,
    feCl3MassG: feCl3Moles * FECL3_MOLAR_MASS_G_PER_MOL,
    extentMoles,
  };
}

/** Kết quả thử dung dịch FeCl₃ sau khi hòa tan bằng quỳ tím. */
export interface FeCl3SolutionTest {
  /** pH ước tính ở mức PTN (Fe³⁺ thủy phân mạnh). */
  ph: number;
  /** Khoảng pH hiển thị. */
  phRange: string;
  /** Màu giấy quỳ XANH sau khi nhúng. */
  blueLitmus: 'red' | 'purple' | 'blue';
  /** Màu giấy quỳ ĐỎ sau khi nhúng. */
  redLitmus: 'red' | 'purple' | 'blue';
  /** Kết luận môi trường. */
  conclusion: string;
}

/**
 * Dung dịch FeCl₃ sau khi phun nước hòa tan: Fe³⁺ thủy phân mạnh nên
 * dung dịch có tính acid (pH ≈ 2–3 — giá trị ước tính PTN, theo
 * STOICHIOMETRY-SPEC mục 2 bước 4; không tính chính xác từ hằng số
 * thủy phân vì vượt chương trình PTN). Quỳ tím xanh → ĐỎ.
 * Lưu ý: phản ứng khí khô KHÔNG thử được bằng quỳ tím — chỉ thử được
 * SAU KHI hòa tan sản phẩm vào nước (STOICHIOMETRY-SPEC mục 6.4).
 */
export function testFeCl3Solution(): FeCl3SolutionTest {
  return {
    ph: 2.5,
    phRange: '2–3',
    blueLitmus: 'red',
    redLitmus: 'red',
    conclusion:
      'Dung dịch FeCl₃ có tính acid (pH ≈ 2–3) do ion Fe³⁺ thủy phân mạnh — quỳ tím xanh hóa đỏ.',
  };
}

/** Làm tròn hiển thị: mol 4 chữ số thập phân, gam 2 chữ số. */
export function formatFeClMoles(n: number): string {
  if (n === 0) return '0 mol';
  return `${n.toFixed(4)} mol`;
}

export function formatFeClGrams(m: number): string {
  return `${m.toFixed(2)} g`;
}
