/**
 * stoichiometry.ts — Engine ĐỊNH LƯỢNG tổng quát cho mọi thí nghiệm
 * hóa học của OpenLab 3D (đợt định lượng, theo STOICHIOMETRY-SPEC.md).
 *
 * Module thuần logic (không import three.js) để test được bằng
 * `npx tsx kiem-thu/dinh-luong.test.ts`.
 *
 * PHƯƠNG PHÁP (SGK, 4 bước — mục 2 của đặc tả):
 *  1. Viết + cân bằng phương trình (hệ số = tỉ lệ SỐ MOL).
 *  2. Đổi mọi lượng nhập ra SỐ MOL: n = m/M (rắn), n = C_M × V
 *     (dung dịch), n = V/24,79 (khí ở điều kiện chuẩn 25 °C, 1 bar —
 *     SGK mới; KHÔNG dùng 22,4 đktc cũ).
 *  3. Tìm chất hết / chất dư: so sánh n_A/a với n_B/b (a, b là hệ số);
 *     thương nhỏ hơn là chất hết; mọi sản phẩm tính theo chất hết.
 *  4. Đổi mol ra đại lượng cần: m = n×M, V_khí = n×24,79,
 *     pH = −log[H⁺] (dư acid) hoặc 14 + log[OH⁻] (dư base).
 *
 * NGUYÊN TẮC VÀNG (G1–G7, mục 0 của đặc tả): mọi hàm nhận số mol
 * (hoặc gam/mL/nồng độ) làm tham số và tính bằng công thức tổng quát —
 * CẤM hard-code theo lượng mẫu. Số mol hiển thị 4 chữ số thập phân,
 * khối lượng 2 chữ số, thể tích khí số nguyên mL.
 *
 * LƯU Ý VỀ SỐ LIỆU: M làm tròn theo SGK (mục 3 của đặc tả).
 * hoachatData.ts giữ M chính xác cho thẻ thông tin — không sửa file đó.
 * Br₂ dùng 0,21 M (bão hòa thực tế), KHÔNG dùng nhãn "1 M" trên lọ
 * (quyết định (a) §9.2). H₂SO₄ tính 2 đương lượng H⁺ (quyết định (d)).
 * Nhiệt độ cuối phản ứng GIỮ NGUYÊN hằng số trong đợt này (quyết định
 * (h)); engine trả về `extentMoles` để đợt sau tính nhiệt lượng.
 *
 * GIỚI HẠN: engine này KHÔNG viết lại naClEngine / feClStoich —
 * hai engine đó đã tính đúng theo chuẩn 24,79. Engine chung chỉ nối
 * vào các phản ứng hoachat R1–R14 + giấy quỳ + thẻ kết quả, và phải
 * cho kết quả NHẤT QUÁN với chúng ở R15/R16 (test kiểm chứng chéo).
 */

import type {
  LiquidReactionId,
  TubeLiquidId,
  TubeReactionId,
  TubeSolidId,
} from './bo-mo-phong-phan-ung';
import type { PhSolutionInput } from '../giay-ph/dong-co';

/* ------------------------------------------------------------------ */
/* Hằng số (SGK)                                                       */
/* ------------------------------------------------------------------ */

/** Thể tích mol khí ở điều kiện chuẩn 25 °C, 1 bar (SGK mới). */
export const MOLAR_VOLUME_L_PER_MOL = 24.79;

/** Nồng độ mol các dung dịch trong app (mol/L) — dùng khi đổi mL ra mol. */
export const SOLUTION_MOLARITY_M: Record<string, number> = {
  hcl: 1,
  h2so4: 1,
  cuso4: 0.69, // CuSO₄ 10% ≈ 0,69 M (D ≈ 1,10 g/cm³)
  br2: 0.21, // Nước bromine bão hòa thực tế ~0,21 M (nhãn lọ ghi "1 M" là SGK minh họa)
  naoh: 0.1, // Lọ dung dịch NaOH 0,1 M
  agno3: 0.1,
  hno3: 1, // HNO₃ tạo thành từ R13 (AgNO₃ + HCl vừa đủ) — acid mạnh 1 đương lượng H⁺
  'cu-no3-2': 0.1,
  'fe-no3-2': 0.1,
  'fe-no3-3': 0.1,
  'zn-no3-2': 0.1,
  h2o: 55.56, // Nước tinh khiết 1000 g/L ÷ 18 g/mol (dùng cho R19 Na + H₂O)
};

/** Thể tích bình nón chứa khí Cl₂ (mL) — dùng chung R15/R16. */
export const CL2_FLASK_VOLUME_ML = 250;

/** Sai số tương đối cho "vừa đủ": các hàng "vừa đủ" trong đặc tả dùng
 *  số làm tròn (VD: 0,97 g Zn thay vì 0,975 g; 0,46 g Na thay vì
 *  0,4639 g) nên hai tỉ lệ mol chênh nhau < 1% vẫn tính là vừa đủ. */
export const EXACT_TOLERANCE_REL = 0.01;

/* ------------------------------------------------------------------ */
/* Bảng phản ứng (dữ liệu — không phải logic rẽ nhánh theo lượng)     */
/* ------------------------------------------------------------------ */

export type StoichPhase = 'solid' | 'solution' | 'gas' | 'solvent' | 'aqueous';

export interface StoichSpecies {
  id: string;
  formula: string;
  /** M theo bảng mục 3 (SGK làm tròn). */
  molarMass: number;
  /** Hệ số trong phương trình đã cân bằng. */
  coefficient: number;
  phase: StoichPhase;
  /** Đương lượng H⁺ trên mỗi mol khi tính pH từ lượng dư
   *  (H₂SO₄ = 2; các acid khác = 1; không ghi = 0). */
  hEqPerMol?: number;
  /** Nhãn hiển thị lượng nhập (VD: 'HCl 1 M', 'CuSO₄ 10%'). */
  inputLabel?: string;
}

export type StoichPhMode = 'from-excess' | 'salt-hydrolysis' | 'none-dry';

export interface StoichReactionDef {
  id: string;
  equation: string;
  nameVi: string;
  reactants: StoichSpecies[];
  products: StoichSpecies[];
  /** 'reaction' = phản ứng có chất hết/dư; 'dissolution' = hòa tan
   *  (NaOH + H₂O — không có chất hết theo tỉ lệ mol). */
  kind: 'reaction' | 'dissolution';
  phMode: StoichPhMode;
  /** pH tra cứu khi vừa đủ và muối thủy phân (mục 2, bước 4);
   *  null nếu không áp dụng (hòa tan / phản ứng khô). */
  phAtEquivalence: number | null;
  /** Sản phẩm acid mạnh hòa tan (R13 HNO₃): H⁺ của nó tính thêm
   *  vào dung dịch sau phản ứng. */
  acidProduct?: { id: string; hEqPerMol: number };
  /** Sản phẩm base mạnh hòa tan (R19 NaOH): OH⁻ của nó tính thêm
   *  vào dung dịch sau phản ứng (đối xứng acidProduct). */
  baseProduct?: { id: string; ohEqPerMol: number };
  /** pH khi chất thứ hai dư (R14: AgNO₃ dư → 5,5 do Ag⁺ thủy phân nhẹ;
   *  còn lại → phAtEquivalence = 4 do Cu²⁺). */
  phWhenSecondExcess?: number;
  /** Ghi chú hiển thị trên thẻ kết quả (VD: H₂SO₄ tính 2 H⁺). */
  noteVi?: string;
}

const S = (
  id: string,
  formula: string,
  molarMass: number,
  coefficient: number,
  phase: StoichPhase,
  extra?: Partial<Pick<StoichSpecies, 'hEqPerMol' | 'inputLabel'>>,
): StoichSpecies => ({ id, formula, molarMass, coefficient, phase, ...extra });

export const STOICH_REACTIONS: Record<string, StoichReactionDef> = {
  'zn-hcl': {
    id: 'zn-hcl',
    equation: 'Zn + 2HCl → ZnCl₂ + H₂↑',
    nameVi: 'Kẽm tác dụng với dung dịch hydrochloric acid',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('hcl', 'HCl', 36.5, 2, 'solution', { hEqPerMol: 1, inputLabel: 'HCl 1 M' }),
    ],
    products: [
      S('zncl2', 'ZnCl₂', 136, 1, 'aqueous'),
      S('h2', 'H₂', 2, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 5,
  },
  'zn-h2so4': {
    id: 'zn-h2so4',
    equation: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑',
    nameVi: 'Kẽm tác dụng với dung dịch sulfuric acid loãng',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 1, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ 1 M' }),
    ],
    products: [
      S('znso4', 'ZnSO₄', 161, 1, 'aqueous'),
      S('h2', 'H₂', 2, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 5,
    noteVi: 'H₂SO₄ loãng ở mức PTN tính 2 đương lượng H⁺ / 1 phân tử (SGK).',
  },
  'caco3-hcl': {
    id: 'caco3-hcl',
    equation: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑',
    nameVi: 'Calcium carbonate tác dụng với dung dịch hydrochloric acid',
    reactants: [
      S('caco3', 'CaCO₃', 100, 1, 'solid'),
      S('hcl', 'HCl', 36.5, 2, 'solution', { hEqPerMol: 1, inputLabel: 'HCl 1 M' }),
    ],
    products: [
      S('cacl2', 'CaCl₂', 111, 1, 'aqueous'),
      S('h2o', 'H₂O', 18, 1, 'aqueous'),
      S('co2', 'CO₂', 44, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'caco3-h2so4': {
    id: 'caco3-h2so4',
    equation: 'CaCO₃ + H₂SO₄ → CaSO₄↓ + CO₂↑ + H₂O',
    nameVi: 'Calcium carbonate tác dụng với dung dịch sulfuric acid loãng',
    reactants: [
      S('caco3', 'CaCO₃', 100, 1, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 1, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ 1 M' }),
    ],
    products: [
      S('caso4', 'CaSO₄', 136, 1, 'solid'),
      S('h2o', 'H₂O', 18, 1, 'aqueous'),
      S('co2', 'CO₂', 44, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
    noteVi: 'CaSO₄ ít tan nên phản ứng dừng dần khi lớp CaSO₄ phủ bề mặt CaCO₃ (trong thực tế).',
  },
  'zn-cuso4': {
    id: 'zn-cuso4',
    equation: 'Zn + CuSO₄ → ZnSO₄ + Cu↓',
    nameVi: 'Kẽm đẩy đồng ra khỏi dung dịch copper(II) sulfate',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('cuso4', 'CuSO₄', 160, 1, 'solution', { inputLabel: 'CuSO₄ 10%' }),
    ],
    products: [
      S('znso4', 'ZnSO₄', 161, 1, 'aqueous'),
      S('cu', 'Cu', 64, 1, 'solid'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 5,
    noteVi: 'Độ nhạt màu xanh lam tỉ lệ với lượng Cu²⁺ còn lại trong dung dịch.',
  },
  'zn-br2': {
    id: 'zn-br2',
    equation: 'Zn + Br₂ → ZnBr₂',
    nameVi: 'Kẽm tác dụng với dung dịch bromine',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('br2', 'Br₂', 160, 1, 'solution', { inputLabel: 'Br₂' }),
    ],
    products: [S('znbr2', 'ZnBr₂', 225, 1, 'aqueous')],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 5,
    noteVi: 'Nước bromine bão hòa thực tế ~0,21 M (nhãn lọ "1 M" là SGK minh họa).',
  },
  'zn-s-heated': {
    id: 'zn-s-heated',
    equation: 'Zn + S —(t°)→ ZnS',
    nameVi: 'Kẽm tác dụng với lưu huỳnh khi đun nóng',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('s', 'S', 32, 1, 'solid'),
    ],
    products: [S('zns', 'ZnS', 97, 1, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Phản ứng khô — không có dung dịch nên không thử được bằng quỳ tím / giấy pH.',
  },
  'naoh-water': {
    id: 'naoh-water',
    equation: 'NaOH (rắn) → Na⁺ + OH⁻',
    nameVi: 'Sodium hydroxide tan trong nước (tỏa nhiệt mạnh)',
    reactants: [
      S('naoh', 'NaOH', 40, 1, 'solid'),
      S('h2o', 'H₂O', 18, 0, 'solvent'),
    ],
    products: [S('naoh-dissolved', 'NaOH (tan)', 40, 1, 'aqueous')],
    kind: 'dissolution',
    phMode: 'from-excess',
    phAtEquivalence: null,
    noteVi: 'Hòa tan không có "chất hết" theo tỉ lệ mol — nước là dung môi; lượng NaOH quyết định nồng độ và pH.',
  },
  'naoh-cuso4': {
    id: 'naoh-cuso4',
    equation: '2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄',
    nameVi: 'Sodium hydroxide tác dụng với copper(II) sulfate',
    reactants: [
      S('naoh', 'NaOH', 40, 2, 'solid'),
      S('cuso4', 'CuSO₄', 160, 1, 'solution', { inputLabel: 'CuSO₄ 10%' }),
    ],
    products: [
      S('cuoh2', 'Cu(OH)₂', 98, 1, 'solid'),
      S('na2so4', 'Na₂SO₄', 142, 1, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
    noteVi: 'OH⁻ bị Cu²⁺ "bẫy" trước (2 OH⁻ kết tủa 1 Cu²⁺) rồi mới làm tăng pH.',
  },
  'naoh-hcl': {
    id: 'naoh-hcl',
    equation: 'NaOH + HCl → NaCl + H₂O',
    nameVi: 'Phản ứng trung hòa sodium hydroxide – hydrochloric acid',
    reactants: [
      S('naoh', 'NaOH', 40, 1, 'solid'),
      S('hcl', 'HCl', 36.5, 1, 'solution', { hEqPerMol: 1, inputLabel: 'HCl 1 M' }),
    ],
    products: [
      S('nacl', 'NaCl', 58.5, 1, 'aqueous'),
      S('h2o', 'H₂O', 18, 1, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'naoh-h2so4': {
    id: 'naoh-h2so4',
    equation: '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O',
    nameVi: 'Phản ứng trung hòa sodium hydroxide – sulfuric acid',
    reactants: [
      S('naoh', 'NaOH', 40, 2, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 1, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ 1 M' }),
    ],
    products: [
      S('na2so4', 'Na₂SO₄', 142, 1, 'aqueous'),
      S('h2o', 'H₂O', 18, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
    noteVi: 'Tỉ lệ mol trung hòa là 2 : 1 (1 mol H₂SO₄ cần 2 mol NaOH) — không phải 1 : 1 như HCl.',
  },
  'naoh-br2': {
    id: 'naoh-br2',
    equation: '2NaOH + Br₂ → NaBr + NaBrO + H₂O',
    nameVi: 'Sodium hydroxide làm mất màu dung dịch bromine',
    reactants: [
      S('naoh', 'NaOH', 40, 2, 'solid'),
      S('br2', 'Br₂', 160, 1, 'solution', { inputLabel: 'Br₂' }),
    ],
    products: [
      S('nabr', 'NaBr', 103, 1, 'aqueous'),
      S('nabro', 'NaBrO', 119, 1, 'aqueous'),
      S('h2o', 'H₂O', 18, 1, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 10.5,
    noteVi: 'Vừa đủ không có nghĩa pH = 7 ở đây — NaBrO là muối của acid yếu nên dung dịch có tính base (pH ≈ 10–11).',
  },
  'naoh-agno3': {
    id: 'naoh-agno3',
    equation: '2NaOH + 2AgNO₃ → Ag₂O↓ + 2NaNO₃ + H₂O',
    nameVi: 'Sodium hydroxide rắn tác dụng với dung dịch silver nitrate',
    reactants: [
      S('naoh', 'NaOH', 40, 2, 'solid'),
      S('agno3', 'AgNO₃', 170, 2, 'solution', { inputLabel: 'AgNO₃ 0,1 M' }),
    ],
    products: [
      S('ag2o', 'Ag₂O', 232, 1, 'solid'),
      S('nano3', 'NaNO₃', 85, 2, 'aqueous'),
      S('h2o', 'H₂O', 18, 1, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
    phWhenSecondExcess: 5.5,
    noteVi:
      'AgOH chỉ là chất trung gian không bền (2AgOH → Ag₂O↓ + H₂O ngay ở nhiệt độ phòng) — kết tủa thật là Ag₂O màu nâu đen, KHÔNG phải trắng. Nhiệt tỏa ra chủ yếu do viên NaOH rắn hòa tan (25 → 40 °C, theo đặc tả NaOH). AgNO₃ dư → pH ≈ 5,5 do Ag⁺ thủy phân nhẹ (như R14).',
  },
  'agno3-hcl': {
    id: 'agno3-hcl',
    equation: 'AgNO₃ + HCl → AgCl↓ + HNO₃',
    nameVi: 'Silver nitrate tác dụng với hydrochloric acid',
    reactants: [
      S('agno3', 'AgNO₃', 170, 1, 'solution', { inputLabel: 'AgNO₃ 0,1 M' }),
      S('hcl', 'HCl', 36.5, 1, 'solution', { hEqPerMol: 1, inputLabel: 'HCl 1 M' }),
    ],
    products: [
      S('agcl', 'AgCl', 143.5, 1, 'solid'),
      S('hno3', 'HNO₃', 63, 1, 'aqueous', { hEqPerMol: 1 }),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: null,
    acidProduct: { id: 'hno3', hEqPerMol: 1 },
    noteVi: 'Vừa đủ vẫn có pH ≈ 1 vì sản phẩm HNO₃ là acid mạnh — "vừa đủ" của phản ứng kết tủa không có nghĩa trung tính.',
  },
  'agno3-br2': {
    id: 'agno3-br2',
    equation: 'Br₂ + H₂O + AgNO₃ → AgBr↓ + HBrO + HNO₃',
    nameVi: 'Dung dịch bromine tác dụng với dung dịch silver nitrate',
    reactants: [
      S('agno3', 'AgNO₃', 170, 1, 'solution', { inputLabel: 'AgNO₃ 0,1 M' }),
      S('br2', 'Br₂', 160, 1, 'solution', { inputLabel: 'Br₂' }),
      S('h2o', 'H₂O', 18, 0, 'solvent'),
    ],
    products: [
      S('agbr', 'AgBr', 188, 1, 'solid'),
      S('hbro', 'HBrO', 97, 1, 'aqueous'),
      S('hno3', 'HNO₃', 63, 1, 'aqueous', { hEqPerMol: 1 }),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: null,
    acidProduct: { id: 'hno3', hEqPerMol: 1 },
    noteVi: 'Màu nâu đỏ của dung dịch bromine nhạt dần, xuất hiện kết tủa vàng nhạt AgBr↓ và tạo acid mạnh HNO₃.',
  },
  'agno3-h2so4-conc': {
    id: 'agno3-h2so4-conc',
    equation: '2AgNO₃ + H₂SO₄ (đặc) → Ag₂SO₄↓ + 2HNO₃',
    nameVi: 'Silver nitrate tác dụng với dung dịch H₂SO₄ đặc',
    reactants: [
      S('agno3', 'AgNO₃', 170, 2, 'solution', { inputLabel: 'AgNO₃ 0,1 M' }),
      S('h2so4', 'H₂SO₄', 98, 1, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ đặc (98%)' }),
    ],
    products: [
      S('ag2so4', 'Ag₂SO₄', 312, 1, 'solid'),
      S('hno3', 'HNO₃', 63, 2, 'aqueous', { hEqPerMol: 1 }),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: null,
    acidProduct: { id: 'hno3', hEqPerMol: 1 },
    noteVi: 'Ở nồng độ cao/đặc xuất hiện vẩn đục trắng Ag₂SO₄ ít tan (khác với H₂SO₄ loãng trong suốt).',
  },
  'cu-agno3': {
    id: 'cu-agno3',
    equation: 'Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓',
    nameVi: 'Đồng đẩy bạc ra khỏi dung dịch silver nitrate',
    reactants: [
      S('cu', 'Cu', 64, 1, 'solid'),
      S('agno3', 'AgNO₃', 170, 2, 'solution', { inputLabel: 'AgNO₃ 0,1 M' }),
    ],
    products: [
      S('cu-no3-2', 'Cu(NO₃)₂', 188, 1, 'aqueous'),
      S('ag', 'Ag', 108, 2, 'solid'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 4,
    phWhenSecondExcess: 5.5,
    noteVi: 'Dây đồng chuẩn 3,00 g; Ag bám quanh dây (màu xám bạc).',
  },
  'fe-agno3': {
    id: 'fe-agno3',
    equation: 'Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓',
    nameVi: 'Sắt đẩy bạc ra khỏi dung dịch silver nitrate',
    reactants: [
      S('fe', 'Fe', 56, 1, 'solid'),
      S('agno3', 'AgNO₃', 170, 2, 'solution', { inputLabel: 'AgNO₃ 0,1 M' }),
    ],
    products: [
      S('fe-no3-2', 'Fe(NO₃)₂', 180, 1, 'aqueous'),
      S('fe-no3-3', 'Fe(NO₃)₃', 242, 1, 'aqueous'),
      S('ag', 'Ag', 108, 2, 'solid'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 4.5,
    phWhenSecondExcess: 2.5,
    noteVi:
      'Tỉ lệ k = n(AgNO₃)/n(Fe): k ≤ 2 tạo Fe(NO₃)₂ + Ag↓ (xanh lục nhạt #A8D5BA); 2 < k < 3 tạo hỗn hợp Fe(NO₃)₂ + Fe(NO₃)₃ + Ag↓; k ≥ 3 oxi hóa hết lên Fe(NO₃)₃ + Ag↓ (vàng nâu #C88A2B).',
  },
  'na-cl': {
    id: 'na-cl',
    equation: '2Na + Cl₂ → 2NaCl',
    nameVi: 'Natri cháy trong khí chlorine tạo muối ăn',
    reactants: [
      S('na', 'Na', 23, 2, 'solid'),
      S('cl2', 'Cl₂', 71, 1, 'gas', { inputLabel: 'Cl₂ (bình 250 mL)' }),
    ],
    products: [S('nacl', 'NaCl', 58.5, 2, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Phản ứng khí khô — không thử được bằng quỳ tím; hòa tan NaCl sau đó → pH = 7. Mẩu chuẩn 0,5 g hơi dư so với điểm vừa đủ 0,46 g.',
  },
  'fe-cl': {
    id: 'fe-cl',
    equation: '2Fe + 3Cl₂ → 2FeCl₃',
    nameVi: 'Dây sắt cháy trong khí chlorine tạo iron(III) chloride',
    reactants: [
      S('fe', 'Fe', 56, 2, 'solid'),
      S('cl2', 'Cl₂', 71, 3, 'gas', { inputLabel: 'Cl₂ (bình 250 mL)' }),
    ],
    products: [S('fecl3', 'FeCl₃', 162.5, 2, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Phản ứng khí khô — không thử được bằng quỳ tím; sau khi phun nước hòa tan → dung dịch FeCl₃ pH ≈ 2–3. Điểm vừa đủ 0,38 g Fe (tính bằng 24,79 L/mol).',
  },
  'hno3-naoh': {
    id: 'hno3-naoh',
    equation: 'HNO₃ + NaOH → NaNO₃ + H₂O',
    nameVi: 'Nitric acid trung hòa bằng sodium hydroxide (R20 — tái sử dụng)',
    reactants: [
      S('hno3', 'HNO₃', 63, 1, 'solution', { hEqPerMol: 1, inputLabel: 'HNO₃ (từ R13 vừa đủ)' }),
      S('naoh', 'NaOH', 40, 1, 'solution', { inputLabel: 'NaOH 0,1 M' }),
    ],
    products: [
      S('nano3', 'NaNO₃', 85, 1, 'aqueous'),
      S('h2o', 'H₂O', 18, 1, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
    noteVi: 'Trung hòa 1:1. Acid HNO₃ là sản phẩm của R13 (AgNO₃ + HCl vừa đủ) — tái sử dụng sản phẩm (đợt tái sử dụng, R20).',
  },
  'fecl3-naoh': {
    id: 'fecl3-naoh',
    equation: 'FeCl₃ + 3NaOH → Fe(OH)₃↓ + 3NaCl',
    nameVi: 'Iron(III) chloride tác dụng với sodium hydroxide (R21 — tái sử dụng)',
    reactants: [
      S('fecl3', 'FeCl₃', 162.5, 1, 'solution', { inputLabel: 'FeCl₃ (tự điều chế từ R16)' }),
      S('naoh', 'NaOH', 40, 3, 'solution', { inputLabel: 'NaOH 0,1 M' }),
    ],
    products: [
      S('feoh3', 'Fe(OH)₃', 107, 1, 'solid'),
      S('nacl', 'NaCl', 58.5, 3, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
    noteVi: 'Tỉ lệ 1:3. Kết tủa nâu đỏ Fe(OH)₃. FeCl₃ dư → dung dịch còn FeCl₃ (pH ≈ 2–3); NaOH dư → dung dịch còn NaOH (pH > 7). Tái sử dụng sản phẩm (đợt tái sử dụng, R21).',
  },
  'nacl-water': {
    id: 'nacl-water',
    equation: 'NaCl (r) → NaCl (dd)',
    nameVi: 'Natri chloride tan trong nước',
    reactants: [
      S('nacl', 'NaCl', 58.5, 1, 'solid'),
      S('h2o', 'H₂O', 18, 0, 'solvent'),
    ],
    products: [S('nacl', 'NaCl', 58.5, 1, 'aqueous')],
    kind: 'dissolution',
    phMode: 'from-excess',
    phAtEquivalence: 7,
    noteVi: 'Hòa tan không có "chất hết" theo tỉ lệ mol — nước là dung môi; NaCl tạo thành từ R15 hòa tan lại trong nước (đợt tái sử dụng).',
  },
  'fecl3-water': {
    id: 'fecl3-water',
    equation: 'FeCl₃ (r) → FeCl₃ (dd)',
    nameVi: 'Iron(III) chloride tan trong nước',
    reactants: [
      S('fecl3', 'FeCl₃', 162.5, 1, 'solid'),
      S('h2o', 'H₂O', 18, 0, 'solvent'),
    ],
    products: [S('fecl3', 'FeCl₃', 162.5, 1, 'aqueous')],
    kind: 'dissolution',
    phMode: 'from-excess',
    phAtEquivalence: 2.5,
    noteVi: 'Hòa tan không có "chất hết" theo tỉ lệ mol — nước là dung môi; FeCl₃ tạo thành từ R16 hòa tan lại trong nước (phun nước 10 mL) → dung dịch nâu đỏ pH ≈ 2–3 (đợt tái sử dụng).',
  },
  'na-h2o': {
    id: 'na-h2o',
    equation: '2Na + 2H₂O → 2NaOH + H₂↑',
    nameVi: 'Natri tác dụng với nước tạo sodium hydroxide và khí hydrogen',
    reactants: [
      S('na', 'Na', 23, 2, 'solid'),
      S('h2o', 'H₂O', 18, 2, 'solvent', {
        inputLabel: 'Nước (chậu 500 mL / đĩa Petri ~20 mL)',
      }),
    ],
    products: [
      S('naoh', 'NaOH', 40, 2, 'aqueous'),
      S('h2', 'H₂', 2, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: null,
    baseProduct: { id: 'naoh', ohEqPerMol: 1 },
    noteVi:
      'pH tính từ nồng độ NaOH tạo thành (base mạnh, pH = 14 + log[OH⁻]) — không dùng phAtEquivalence cố định vì pH phụ thuộc lượng Na và thể tích nước. OH⁻ đến từ sản phẩm NaOH (qua baseProduct), KHÔNG phải từ chất dư. Nước nhập bằng mL, đổi ra mol bằng nồng độ nước tinh khiết 55,56 M (1000/18). Trong chậu 500 mL, nước LUÔN dư, Na LUÔN hết — điểm vừa đủ 0,39 mL nước / 0,5 g Na chỉ đạt được trên giấy lọc thấm nước (SGK).',
  },
  'al-o2': {
    id: 'al-o2',
    equation: '4Al + 3O₂ → 2Al₂O₃',
    nameVi: 'Bột nhôm cháy trong không khí tạo nhôm oxit',
    reactants: [
      S('al', 'Al', 27, 4, 'solid', {
        inputLabel: 'Bột nhôm (lọ Liberty Scientific A01060, nhập số gam rồi nhấn OK)',
      }),
      S('o2', 'O₂', 32, 3, 'gas', {
        inputLabel: 'Khí oxi (không khí mở hoặc bình cầu O₂ 250 mL)',
      }),
    ],
    products: [S('al2o3', 'Al₂O₃', 102, 2, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi:
      'Bột nhôm cháy với ngọn lửa vàng cam sáng chói, gốc hơi xanh, tia lửa trắng bắn tung (SGK Hóa 9 Bài 18 + Hóa 12 Bài 27, CHỈ định tính — không quy định số gam). Khối nhôm đặc không cháy (màng Al₂O₃ bảo vệ) — chỉ bột nhôm mịn mới cháy. ΔH = −3351,4 kJ/phản ứng (2 mol Al₂O₃; ΔH_f Al₂O₃ = −1675,7 kJ/mol) → 0,5 g Al cháy hết cho 0,94 g Al₂O₃ và tỏa 15,5 kJ; 2 g → 3,78 g Al₂O₃, 62,1 kJ. Trong không khí mở O₂ dư vô hạn nên Al luôn là chất hết; trong bình O₂ 250 mL, O₂ là chất hết — điểm vừa đủ 0,36 g Al. R17 (đợt đốt cháy Al + P, AL-O2-SPEC.md).',
  },
  'p-o2': {
    id: 'p-o2',
    equation: '4P + 5O₂ → 2P₂O₅',
    nameVi: 'Phosphor đỏ cháy trong khí oxygen tạo điphotpho pentaoxit',
    reactants: [
      S('p', 'P', 31, 4, 'solid', {
        inputLabel: 'Phosphor đỏ (lọ Johnson Fine Chemicals, nhập số gam rồi nhấn OK)',
      }),
      S('o2', 'O₂', 32, 5, 'gas', {
        inputLabel: 'O₂ tinh khiết (bình 250 mL)',
      }),
    ],
    products: [S('p2o5', 'P₂O₅', 142, 2, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi:
      'Phản ứng khô — không thử được bằng quỳ tím trực tiếp; sau khi phun nước: P₂O₅ + 3H₂O → 2H₃PO₄, dung dịch pH ≈ 1–2, quỳ xanh → đỏ. Điểm vừa đủ 0,25 g P cho bình O₂ 250 mL. SGK Hóa 8 Bài 24.',
  },
  'zn-agno3': {
    id: 'zn-agno3',
    equation: 'Zn + 2AgNO₃ → Zn(NO₃)₂ + 2Ag↓',
    nameVi: 'Kẽm đẩy bạc ra khỏi dung dịch silver nitrate',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('agno3', 'AgNO₃', 170, 2, 'solution', { inputLabel: 'AgNO₃ 0,1 M' }),
    ],
    products: [
      S('zn-no3-2', 'Zn(NO₃)₂', 189, 1, 'aqueous'),
      S('ag', 'Ag', 108, 2, 'solid'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 5,
    phWhenSecondExcess: 5.5,
    noteVi: 'Kẽm tan dần, bạc trắng xám ánh kim bám quanh kẽm và lắng đáy; dung dịch không màu.',
  },
  'fe-s-heated': {
    id: 'fe-s-heated',
    equation: 'Fe + S —(t°)→ FeS',
    nameVi: 'Sắt tác dụng với lưu huỳnh khi đun nóng',
    reactants: [
      S('fe', 'Fe', 56, 1, 'solid'),
      S('s', 'S', 32, 1, 'solid'),
    ],
    products: [S('fes', 'FeS', 88, 1, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Phản ứng khô tỏa nhiệt mạnh — khối chất phát sáng đỏ rực ngay cả khi tắt đèn cồn, tạo FeS đen xám.',
  },
  'cu-s-heated': {
    id: 'cu-s-heated',
    equation: 'Cu + S —(t°)→ CuS',
    nameVi: 'Đồng tác dụng với lưu huỳnh khi đun nóng',
    reactants: [
      S('cu', 'Cu', 64, 1, 'solid'),
      S('s', 'S', 32, 1, 'solid'),
    ],
    products: [S('cus', 'CuS', 96, 1, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Lưu huỳnh nóng chảy phản ứng với đồng tạo lớp CuS màu đen bám trên dây đồng.',
  },
  's-o2': {
    id: 's-o2',
    equation: 'S + O₂ —(t°)→ SO₂↑',
    nameVi: 'Đốt bột lưu huỳnh ngoài không khí',
    reactants: [
      S('s', 'S', 32, 1, 'solid'),
      S('o2', 'O₂', 32, 1, 'gas', { inputLabel: 'O₂ (không khí, dư)' }),
    ],
    products: [S('so2', 'SO₂', 64, 1, 'gas')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Cháy với ngọn lửa màu xanh nhạt; khí SO₂ sinh ra không màu, mùi hắc và độc.',
  },
  'p-o2-air': {
    id: 'p-o2-air',
    equation: '4P + 5O₂ —(t°)→ 2P₂O₅',
    nameVi: 'Đốt bột phosphorus đỏ ngoài không khí',
    reactants: [
      S('p', 'P', 31, 4, 'solid'),
      S('o2', 'O₂', 32, 5, 'gas', { inputLabel: 'O₂ (không khí, dư)' }),
    ],
    products: [S('p2o5', 'P₂O₅', 142, 2, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Cháy sáng rực, tạo khói trắng dày đặc P₂O₅ bay lên và bám trắng thành bình.',
  },
  'cu-o2': {
    id: 'cu-o2',
    equation: '2Cu + O₂ —(t°)→ 2CuO',
    nameVi: 'Đốt nóng vòng dây đồng ngoài không khí',
    reactants: [
      S('cu', 'Cu', 64, 2, 'solid'),
      S('o2', 'O₂', 32, 1, 'gas', { inputLabel: 'O₂ (không khí, dư)' }),
    ],
    products: [S('cuo', 'CuO', 80, 2, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Dây đồng nóng đỏ và phủ lớp oxit CuO màu đen.',
  },
  'fe-o2': {
    id: 'fe-o2',
    equation: '3Fe + 2O₂ —(t°)→ Fe₃O₄',
    nameVi: 'Đốt nóng thanh sắt ngoài không khí',
    reactants: [
      S('fe', 'Fe', 56, 3, 'solid'),
      S('o2', 'O₂', 32, 2, 'gas', { inputLabel: 'O₂ (không khí, dư)' }),
    ],
    products: [S('fe3o4', 'Fe₃O₄', 232, 1, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Sắt nóng đỏ rực, bề mặt xỉn sang nâu đen Fe₃O₄.',
  },
  'zn-o2': {
    id: 'zn-o2',
    equation: '2Zn + O₂ —(t°)→ 2ZnO',
    nameVi: 'Đốt nóng viên kẽm ngoài không khí',
    reactants: [
      S('zn', 'Zn', 65, 2, 'solid'),
      S('o2', 'O₂', 32, 1, 'gas', { inputLabel: 'O₂ (không khí, dư)' }),
    ],
    products: [S('zno', 'ZnO', 81, 2, 'solid')],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Kẽm nóng chảy, cháy sáng nhẹ và phủ lớp bột trắng ZnO.',
  },
  'caco3-heated': {
    id: 'caco3-heated',
    equation: 'CaCO₃ —(t° cao)→ CaO + CO₂↑',
    nameVi: 'Nhiệt phân đá vôi / canxi cacbonat',
    reactants: [S('caco3', 'CaCO₃', 100, 1, 'solid')],
    products: [
      S('cao', 'CaO', 56, 1, 'solid'),
      S('co2', 'CO₂', 44, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Cần nhiệt độ rất cao ~900 °C; nếu đun bằng đèn cồn thường phản ứng xảy ra rất yếu.',
  },
  'agno3-heated': {
    id: 'agno3-heated',
    equation: '2AgNO₃ —(t°)→ 2Ag + 2NO₂↑ + O₂↑',
    nameVi: 'Cô cạn rồi nung mạnh dung dịch bạc nitrat',
    reactants: [S('agno3', 'AgNO₃', 170, 2, 'solution', { inputLabel: 'AgNO₃ 0,1 M' })],
    products: [
      S('ag', 'Ag', 108, 2, 'solid'),
      S('no2', 'NO₂', 46, 2, 'gas'),
      S('o2', 'O₂', 32, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'none-dry',
    phAtEquivalence: null,
    noteVi: 'Nước bay hơi để lại muối khan, nung mạnh sinh khí nâu đỏ độc hại NO₂ và cặn bạc xám Ag.',
  },
  'fe-hcl': {
    id: 'fe-hcl',
    equation: 'Fe + 2HCl → FeCl₂ + H₂↑',
    nameVi: 'Sắt tác dụng với dung dịch hydrochloric acid',
    reactants: [
      S('fe', 'Fe', 56, 1, 'solid'),
      S('hcl', 'HCl', 36.5, 2, 'solution', { hEqPerMol: 1, inputLabel: 'HCl 1 M' }),
    ],
    products: [
      S('fecl2', 'FeCl₂', 127, 1, 'aqueous'),
      S('h2', 'H₂', 2, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 4.5,
  },
  'fe-h2so4': {
    id: 'fe-h2so4',
    equation: 'Fe + H₂SO₄ → FeSO₄ + H₂↑',
    nameVi: 'Sắt tác dụng với dung dịch sulfuric acid loãng',
    reactants: [
      S('fe', 'Fe', 56, 1, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 1, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ 1 M' }),
    ],
    products: [
      S('feso4', 'FeSO₄', 152, 1, 'aqueous'),
      S('h2', 'H₂', 2, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 4.5,
  },
  'fe-cuso4': {
    id: 'fe-cuso4',
    equation: 'Fe + CuSO₄ → FeSO₄ + Cu↓',
    nameVi: 'Sắt đẩy đồng ra khỏi dung dịch copper(II) sulfate',
    reactants: [
      S('fe', 'Fe', 56, 1, 'solid'),
      S('cuso4', 'CuSO₄', 160, 1, 'solution', { inputLabel: 'CuSO₄ 10%' }),
    ],
    products: [
      S('feso4', 'FeSO₄', 152, 1, 'aqueous'),
      S('cu', 'Cu', 64, 1, 'solid'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 4.5,
  },
  'fe-br2': {
    id: 'fe-br2',
    equation: '2Fe + 3Br₂ → 2FeBr₃',
    nameVi: 'Sắt tác dụng với dung dịch bromine',
    reactants: [
      S('fe', 'Fe', 56, 2, 'solid'),
      S('br2', 'Br₂', 160, 3, 'solution', { inputLabel: 'Br₂' }),
    ],
    products: [
      S('febr3', 'FeBr₃', 296, 2, 'aqueous'),
      S('febr2', 'FeBr₂', 216, 0, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 2.5,
    noteVi: 'Nếu Br₂ dư: 2Fe + 3Br₂ → 2FeBr₃ (vàng nâu). Nếu Fe dư: Fe + Br₂ → FeBr₂ (xanh lục nhạt).',
  },
  'cu-br2': {
    id: 'cu-br2',
    equation: 'Cu + Br₂ → CuBr₂',
    nameVi: 'Đồng tác dụng với dung dịch bromine',
    reactants: [
      S('cu', 'Cu', 64, 1, 'solid'),
      S('br2', 'Br₂', 160, 1, 'solution', { inputLabel: 'Br₂' }),
    ],
    products: [S('cubr2', 'CuBr₂', 224, 1, 'aqueous')],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 4.5,
  },
  'p-br2': {
    id: 'p-br2',
    equation: '2P + 5Br₂ + 8H₂O → 2H₃PO₄ + 10HBr',
    nameVi: 'Phosphorus đỏ tác dụng với dung dịch bromine',
    reactants: [
      S('p', 'P', 31, 2, 'solid'),
      S('br2', 'Br₂', 160, 5, 'solution', { inputLabel: 'Br₂' }),
      S('h2o', 'H₂O', 18, 0, 'solvent'),
    ],
    products: [
      S('h3po4', 'H₃PO₄', 98, 2, 'aqueous'),
      S('hbr', 'HBr', 81, 10, 'aqueous', { hEqPerMol: 1 }),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: null,
    acidProduct: { id: 'hbr', hEqPerMol: 1 },
  },
  'naoh-br2-heated': {
    id: 'naoh-br2-heated',
    equation: '3Br₂ + 6NaOH —(t°)→ 5NaBr + NaBrO₃ + 3H₂O',
    nameVi: 'Sodium hydroxide tác dụng với dung dịch bromine khi đun nóng',
    reactants: [
      S('naoh', 'NaOH', 40, 6, 'solid'),
      S('br2', 'Br₂', 160, 3, 'solution', { inputLabel: 'Br₂' }),
    ],
    products: [
      S('nabr', 'NaBr', 103, 5, 'aqueous'),
      S('nabro3', 'NaBrO₃', 151, 1, 'aqueous'),
      S('h2o', 'H₂O', 18, 3, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'cu-h2so4-conc': {
    id: 'cu-h2so4-conc',
    equation: 'Cu + 2H₂SO₄ (đặc) —(t°)→ CuSO₄ + SO₂↑ + 2H₂O',
    nameVi: 'Đồng tác dụng với H₂SO₄ đặc nóng',
    reactants: [
      S('cu', 'Cu', 64, 1, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 2, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ đặc (98%)' }),
    ],
    products: [
      S('cuso4', 'CuSO₄', 160, 1, 'aqueous'),
      S('so2', 'SO₂', 64, 1, 'gas'),
      S('h2o', 'H₂O', 18, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 4.5,
    noteVi: 'Giải phóng khí SO₂ mùi hắc độc hại; dung dịch chuyển xanh lam CuSO₄.',
  },
  'fe-h2so4-conc': {
    id: 'fe-h2so4-conc',
    equation: '2Fe + 6H₂SO₄ (đặc) —(t°)→ Fe₂(SO₄)₃ + 3SO₂↑ + 6H₂O',
    nameVi: 'Sắt tác dụng với H₂SO₄ đặc nóng',
    reactants: [
      S('fe', 'Fe', 56, 2, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 6, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ đặc (98%)' }),
    ],
    products: [
      S('fe2-so4-3', 'Fe₂(SO₄)₃', 400, 1, 'aqueous'),
      S('feso4', 'FeSO₄', 152, 0, 'aqueous'),
      S('so2', 'SO₂', 64, 3, 'gas'),
      S('h2o', 'H₂O', 18, 6, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 2.5,
    noteVi: 'Nếu Fe dư so với lượng H₂SO₄ đặc (k = n(H₂SO₄)/n(Fe) ≤ 2), tạo FeSO₄ xanh lục nhạt.',
  },
  'zn-h2so4-conc': {
    id: 'zn-h2so4-conc',
    equation: 'Zn + 2H₂SO₄ (đặc) → ZnSO₄ + SO₂↑ + 2H₂O',
    nameVi: 'Kẽm tác dụng với H₂SO₄ đặc',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 2, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ đặc (98%)' }),
    ],
    products: [
      S('znso4', 'ZnSO₄', 161, 1, 'aqueous'),
      S('so2', 'SO₂', 64, 1, 'gas'),
      S('h2o', 'H₂O', 18, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 5,
  },
  's-h2so4-conc': {
    id: 's-h2so4-conc',
    equation: 'S + 2H₂SO₄ (đặc) —(t°)→ 3SO₂↑ + 2H₂O',
    nameVi: 'Lưu huỳnh tác dụng với H₂SO₄ đặc nóng',
    reactants: [
      S('s', 'S', 32, 1, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 2, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ đặc (98%)' }),
    ],
    products: [
      S('so2', 'SO₂', 64, 3, 'gas'),
      S('h2o', 'H₂O', 18, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'p-h2so4-conc': {
    id: 'p-h2so4-conc',
    equation: '2P + 5H₂SO₄ (đặc) —(t°)→ 2H₃PO₄ + 5SO₂↑ + 2H₂O',
    nameVi: 'Phosphorus đỏ tác dụng với H₂SO₄ đặc nóng',
    reactants: [
      S('p', 'P', 31, 2, 'solid'),
      S('h2so4', 'H₂SO₄', 98, 5, 'solution', { hEqPerMol: 2, inputLabel: 'H₂SO₄ đặc (98%)' }),
    ],
    products: [
      S('h3po4', 'H₃PO₄', 98, 2, 'aqueous'),
      S('so2', 'SO₂', 64, 5, 'gas'),
      S('h2o', 'H₂O', 18, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 2,
  },
  'naoh-hno3': {
    id: 'naoh-hno3',
    equation: 'NaOH + HNO₃ → NaNO₃ + H₂O',
    nameVi: 'Sodium hydroxide rắn trung hòa nitric acid',
    reactants: [
      S('naoh', 'NaOH', 40, 1, 'solid'),
      S('hno3', 'HNO₃', 63, 1, 'solution', { hEqPerMol: 1, inputLabel: 'HNO₃' }),
    ],
    products: [
      S('nano3', 'NaNO₃', 85, 1, 'aqueous'),
      S('h2o', 'H₂O', 18, 1, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'naoh-fecl3': {
    id: 'naoh-fecl3',
    equation: '3NaOH + FeCl₃ → Fe(OH)₃↓ + 3NaCl',
    nameVi: 'Sodium hydroxide rắn tác dụng với iron(III) chloride',
    reactants: [
      S('naoh', 'NaOH', 40, 3, 'solid'),
      S('fecl3', 'FeCl₃', 162.5, 1, 'solution', { inputLabel: 'FeCl₃' }),
    ],
    products: [
      S('feoh3', 'Fe(OH)₃', 107, 1, 'solid'),
      S('nacl', 'NaCl', 58.5, 3, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'naoh-cuno32': {
    id: 'naoh-cuno32',
    equation: '2NaOH + Cu(NO₃)₂ → Cu(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với copper(II) nitrate',
    reactants: [
      S('naoh', 'NaOH', 40, 2, 'solution', { inputLabel: 'NaOH' }),
      S('cu-no3-2', 'Cu(NO₃)₂', 188, 1, 'solution', { inputLabel: 'Cu(NO₃)₂' }),
    ],
    products: [
      S('cuoh2', 'Cu(OH)₂', 98, 1, 'solid'),
      S('nano3', 'NaNO₃', 85, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'naoh-feno32': {
    id: 'naoh-feno32',
    equation: '2NaOH + Fe(NO₃)₂ → Fe(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với iron(II) nitrate',
    reactants: [
      S('naoh', 'NaOH', 40, 2, 'solution', { inputLabel: 'NaOH' }),
      S('fe-no3-2', 'Fe(NO₃)₂', 180, 1, 'solution', { inputLabel: 'Fe(NO₃)₂' }),
    ],
    products: [
      S('feoh2', 'Fe(OH)₂', 90, 1, 'solid'),
      S('nano3', 'NaNO₃', 85, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'naoh-feno33': {
    id: 'naoh-feno33',
    equation: '3NaOH + Fe(NO₃)₃ → Fe(OH)₃↓ + 3NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với iron(III) nitrate',
    reactants: [
      S('naoh', 'NaOH', 40, 3, 'solution', { inputLabel: 'NaOH' }),
      S('fe-no3-3', 'Fe(NO₃)₃', 242, 1, 'solution', { inputLabel: 'Fe(NO₃)₃' }),
    ],
    products: [
      S('feoh3', 'Fe(OH)₃', 107, 1, 'solid'),
      S('nano3', 'NaNO₃', 85, 3, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  'naoh-znno32': {
    id: 'naoh-znno32',
    equation: '2NaOH + Zn(NO₃)₂ → Zn(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với zinc nitrate',
    reactants: [
      S('naoh', 'NaOH', 40, 2, 'solution', { inputLabel: 'NaOH' }),
      S('zn-no3-2', 'Zn(NO₃)₂', 189, 1, 'solution', { inputLabel: 'Zn(NO₃)₂' }),
    ],
    products: [
      S('znoh2', 'Zn(OH)₂', 99, 1, 'solid'),
      S('nano3', 'NaNO₃', 85, 2, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 7,
  },
  's-br2-heated': {
    id: 's-br2-heated',
    equation: 'S + 3Br₂ + 4H₂O —(t°)→ H₂SO₄ + 6HBr',
    nameVi: 'Lưu huỳnh tác dụng với dung dịch bromine khi đun nóng lâu',
    reactants: [
      S('s', 'S', 32, 1, 'solid'),
      S('br2', 'Br₂', 160, 3, 'solution', { inputLabel: 'Br₂' }),
    ],
    products: [
      S('h2so4', 'H₂SO₄', 98, 1, 'aqueous'),
      S('hbr', 'HBr', 81, 6, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 1.5,
    acidProduct: { id: 'hbr', hEqPerMol: 1 },
    noteVi: 'Khi đun nóng lâu, S tan chậm và nước bromine nhạt màu dần tạo hỗn hợp axit H₂SO₄ + HBr.',
  },
  'zn-naoh-aq': {
    id: 'zn-naoh-aq',
    equation: 'Zn + 2NaOH + 2H₂O → Na₂[Zn(OH)₄] + H₂↑',
    nameVi: 'Kẽm tác dụng với dung dịch kiềm NaOH',
    reactants: [
      S('zn', 'Zn', 65, 1, 'solid'),
      S('naoh', 'NaOH', 40, 2, 'solution', { inputLabel: 'NaOH' }),
    ],
    products: [
      S('na2-zn-oh4', 'Na₂[Zn(OH)₄]', 179, 1, 'aqueous'),
      S('h2', 'H₂', 2, 1, 'gas'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 10.5,
    noteVi: 'Zn chỉ tác dụng với NaOH trong môi trường nước (dung dịch kiềm); trộn Zn khô + NaOH khô ở nhiệt độ thường không phản ứng.',
  },
  's-naoh-heated': {
    id: 's-naoh-heated',
    equation: '3S + 6NaOH —(t°)→ 2Na₂S + Na₂SO₃ + 3H₂O',
    nameVi: 'Lưu huỳnh tác dụng với dung dịch NaOH khi đun nóng',
    reactants: [
      S('s', 'S', 32, 3, 'solid'),
      S('naoh', 'NaOH', 40, 6, 'solution', { inputLabel: 'NaOH' }),
    ],
    products: [
      S('na2s', 'Na₂S', 78, 2, 'aqueous'),
      S('na2so3', 'Na₂SO₃', 126, 1, 'aqueous'),
    ],
    kind: 'reaction',
    phMode: 'from-excess',
    phAtEquivalence: 11,
    noteVi: 'Chỉ xảy ra khi đun nóng; bột S tan dần tạo dung dịch màu vàng cam (Na₂S + Na₂SO₃).',
  },
};

/** pH ước tính (PTN) của dung dịch sau khi hòa tan sản phẩm phản ứng khí. */
export const DISSOLVED_PRODUCT_PH: Record<string, number> = {
  'na-cl': 7, // NaCl tan → trung tính
  'fe-cl': 2.5, // FeCl₃ tan → Fe³⁺ thủy phân mạnh, pH ≈ 2–3
};

/* ------------------------------------------------------------------ */
/* Hàm giải tổng quát (mục 5.3)                                        */
/* ------------------------------------------------------------------ */

export interface StoichInputAmount {
  speciesId: string;
  /** Lượng người dùng nhập, đơn vị gốc. */
  amount: number;
  unit: 'g' | 'mL' | 'mol';
  /** Nồng độ mol (bắt buộc khi unit = 'mL' và chất là dung dịch). */
  concentrationM?: number;
  /** Thể tích mol khí (chỉ khi chất là khí và nhập bằng thể tích) —
   *  mặc định 24,79 L/mol. */
  molarVolumeL?: number;
}

export interface StoichAmountResult {
  moles: number;
  grams: number;
  /** Thể tích (mL) nếu là khí ở 25 °C, 1 bar. */
  ml?: number;
}

export interface StoichSolution {
  reactionId: string;
  equation: string;
  /** Số mol từng chất đã nhập (sau khi đổi đơn vị). */
  inputMoles: Record<string, number>;
  /** Lượng nhập gốc (để thẻ kết quả hiện đúng số người dùng nhập). */
  inputs: StoichInputAmount[];
  /** Chất hết (null khi chưa cho đủ chất để phản ứng, hoặc lượng = 0).
   *  Khi vừa đủ (isExact), limitingId = chất thứ nhất trong phương trình. */
  limitingId: string | null;
  /** Thiếu một chất (lượng = 0) nên chưa phản ứng được. */
  insufficient: boolean;
  /** Chất dư: mol còn lại + gam (khí: thêm thể tích mL). */
  excess: Record<string, StoichAmountResult>;
  /** Sản phẩm: mol + gam (khí: thêm thể tích mL ở 25 °C, 1 bar). */
  products: Record<string, StoichAmountResult>;
  /** Số mol từng chất đã phản ứng. */
  reactedMoles: Record<string, number>;
  /** Vừa đủ hay không (hai chất cùng hết, trong sai số 1%). */
  isExact: boolean;
  /** Số mol phản ứng đã chạy (theo chất hết) — để viewport tỉ lệ
   *  hiệu ứng và để đợt sau tính nhiệt lượng. */
  extentMoles: number;
}

function speciesMolarMass(def: StoichReactionDef, speciesId: string): number {
  const sp =
    def.reactants.find((r) => r.id === speciesId) ??
    def.products.find((p) => p.id === speciesId);
  if (!sp) throw new Error(`Không có chất "${speciesId}" trong phản ứng ${def.id}`);
  return sp.molarMass;
}

/** Đổi một lượng nhập ra số mol (mục 2, bước 2). */
export function inputToMoles(
  def: StoichReactionDef,
  input: StoichInputAmount,
): number {
  const amount = Number.isFinite(input.amount) ? Math.max(0, input.amount) : 0;
  if (amount === 0) return 0;
  if (input.unit === 'mol') return amount;
  const sp =
    def.reactants.find((r) => r.id === input.speciesId) ??
    def.products.find((p) => p.id === input.speciesId);
  if (!sp) throw new Error(`Không có chất "${input.speciesId}" trong phản ứng ${def.id}`);
  if (input.unit === 'g') {
    if (!Number.isFinite(sp.molarMass) || sp.molarMass <= 0) return 0;
    return amount / sp.molarMass;
  }
  // unit === 'mL'
  if (sp.phase === 'gas') {
    const vm =
      input.molarVolumeL !== undefined && Number.isFinite(input.molarVolumeL) && input.molarVolumeL > 0
        ? input.molarVolumeL
        : MOLAR_VOLUME_L_PER_MOL;
    return amount / 1000 / vm;
  }
  const rawC =
    input.concentrationM ?? SOLUTION_MOLARITY_M[input.speciesId] ?? 0;
  const c = Number.isFinite(rawC) ? Math.max(0, rawC) : 0;
  return c * (amount / 1000);
}

function toAmountResult(
  def: StoichReactionDef,
  speciesId: string,
  moles: number,
): StoichAmountResult {
  const sp =
    def.reactants.find((r) => r.id === speciesId) ??
    def.products.find((p) => p.id === speciesId);
  const grams = moles * (sp?.molarMass ?? 0);
  const out: StoichAmountResult = { moles, grams };
  if (sp?.phase === 'gas') {
    out.ml = moles * MOLAR_VOLUME_L_PER_MOL * 1000;
  }
  return out;
}

/**
 * Giải định lượng tổng quát cho BẤT KỲ lượng nhập nào (mục 2, bước 2–3):
 *  1. Đổi mọi inputs ra mol.
 *  2. Với mỗi chất phản ứng, tính n_i / hệ số_i — thương nhỏ nhất là
 *     chất hết; nếu thiếu một chất (mol = 0) thì chưa phản ứng được.
 *  3. extentMoles = n_chất hết / hệ số_chất hết; chất dư = ban đầu −
 *     đã phản ứng; sản phẩm tính theo chất hết.
 * Không làm tròn trung gian — chỉ làm tròn khi hiển thị.
 */
export function solveStoichiometry(
  reactionId: string,
  inputs: StoichInputAmount[],
): StoichSolution {
  const def = STOICH_REACTIONS[reactionId];
  if (!def) throw new Error(`Không có phản ứng định lượng "${reactionId}"`);
  const inputMoles: Record<string, number> = {};
  for (const inp of inputs) {
    inputMoles[inp.speciesId] =
      (inputMoles[inp.speciesId] ?? 0) + inputToMoles(def, inp);
  }
  // Các chất phản ứng có hệ số > 0 (bỏ dung môi H₂O hệ số 0 của R8).
  const active = def.reactants.filter((r) => r.coefficient > 0);
  const ratios = active.map((r) => ({
    id: r.id,
    ratio: (inputMoles[r.id] ?? 0) / r.coefficient,
    moles: inputMoles[r.id] ?? 0,
  }));
  const insufficient = ratios.some((r) => r.moles <= 0);

  const empty: StoichSolution = {
    reactionId,
    equation: def.equation,
    inputMoles,
    inputs,
    limitingId: null,
    insufficient,
    excess: {},
    products: {},
    reactedMoles: {},
    isExact: false,
    extentMoles: 0,
  };
  if (insufficient) {
    // Chưa đủ chất: không phản ứng, chất đã cho giữ nguyên làm chất dư
    // (để thẻ kết quả vẫn hiện được lượng đã cho vào).
    for (const r of active) {
      empty.excess[r.id] = toAmountResult(def, r.id, inputMoles[r.id] ?? 0);
    }
    return empty;
  }

  if (def.kind === 'dissolution') {
    // Hòa tan: toàn bộ chất rắn tan hết (độ tan đủ lớn ở lượng PTN);
    // không có chất hết theo tỉ lệ mol. Chất rắn là chất phản ứng pha
    // 'solid' đầu tiên (NaOH cho R8, NaCl/FeCl₃ cho tái sử dụng).
    const solidReactant = active.find((r) => r.phase === 'solid') ?? active[0];
    const solidMoles = inputMoles[solidReactant.id] ?? 0;
    const extent = solidMoles;
    const products: Record<string, StoichAmountResult> = {};
    for (const p of def.products) {
      products[p.id] = toAmountResult(def, p.id, extent * p.coefficient);
    }
    return {
      ...empty,
      limitingId: null,
      insufficient: false,
      excess: {},
      products,
      reactedMoles: { [solidReactant.id]: solidMoles },
      isExact: false,
      extentMoles: extent,
    };
  }

  // Đặc thù Fe + AgNO3 theo 3 trường hợp tỉ lệ mol k = n(AgNO3) / n(Fe)
  if (reactionId === 'fe-agno3') {
    const nFe = inputMoles['fe'] ?? 0;
    const nAg = inputMoles['agno3'] ?? 0;
    const k = nFe > 0 ? nAg / nFe : 0;
    const isExact2 = Math.abs(k - 2) / 2 <= EXACT_TOLERANCE_REL;
    const isExact3 = Math.abs(k - 3) / 3 <= EXACT_TOLERANCE_REL;

    if (k < 2 || isExact2) {
      const extent = isExact2 ? nFe : nAg / 2;
      return {
        reactionId,
        equation: 'Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓',
        inputMoles,
        inputs,
        limitingId: isExact2 ? 'fe' : 'agno3',
        insufficient: false,
        excess: {
          fe: toAmountResult(def, 'fe', isExact2 ? 0 : Math.max(0, nFe - extent)),
          agno3: toAmountResult(def, 'agno3', 0),
        },
        products: {
          'fe-no3-2': toAmountResult(def, 'fe-no3-2', extent),
          ag: toAmountResult(def, 'ag', isExact2 ? 2 * nFe : nAg),
        },
        reactedMoles: {
          fe: isExact2 ? nFe : extent,
          agno3: nAg,
        },
        isExact: isExact2,
        extentMoles: extent,
      };
    }

    if (k < 3 && !isExact3) {
      const fe3Mol = Math.max(0, nAg - 2 * nFe);
      const fe2Mol = Math.max(0, nFe - fe3Mol);
      return {
        reactionId,
        equation:
          '1) Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓  |  2) Fe(NO₃)₂ + AgNO₃ → Fe(NO₃)₃ + Ag↓ (một phần)',
        inputMoles,
        inputs,
        limitingId: 'fe',
        insufficient: false,
        excess: {
          fe: toAmountResult(def, 'fe', 0),
          agno3: toAmountResult(def, 'agno3', 0),
        },
        products: {
          'fe-no3-2': toAmountResult(def, 'fe-no3-2', fe2Mol),
          'fe-no3-3': toAmountResult(def, 'fe-no3-3', fe3Mol),
          ag: toAmountResult(def, 'ag', nAg),
        },
        reactedMoles: {
          fe: nFe,
          agno3: nAg,
        },
        isExact: false,
        extentMoles: nFe,
      };
    }

    const reactedAg = isExact3 ? nAg : 3 * nFe;
    const excessAg = isExact3 ? 0 : Math.max(0, nAg - 3 * nFe);
    return {
      reactionId,
      equation: 'Fe + 3AgNO₃ → Fe(NO₃)₃ + 3Ag↓',
      inputMoles,
      inputs,
      limitingId: 'fe',
      insufficient: false,
      excess: {
        fe: toAmountResult(def, 'fe', 0),
        agno3: toAmountResult(def, 'agno3', excessAg),
      },
      products: {
        'fe-no3-3': toAmountResult(def, 'fe-no3-3', nFe),
        ag: toAmountResult(def, 'ag', isExact3 ? nAg : 3 * nFe),
      },
      reactedMoles: {
        fe: nFe,
        agno3: reactedAg,
      },
      isExact: isExact3,
      extentMoles: nFe,
    };
  }

  // Đặc thù Fe + Br2: nếu Br2 dư (k >= 1.5) → FeBr3; nếu Fe dư (k <= 1) → FeBr2; trung gian → hỗn hợp FeBr2 + FeBr3
  if (reactionId === 'fe-br2') {
    const nFe = inputMoles['fe'] ?? 0;
    const nBr2 = inputMoles['br2'] ?? 0;
    const k = nFe > 0 ? nBr2 / nFe : 0;
    const isExact1 = Math.abs(k - 1) / 1 <= EXACT_TOLERANCE_REL;
    const isExact15 = Math.abs(k - 1.5) / 1.5 <= EXACT_TOLERANCE_REL;

    if (k < 1 || isExact1) {
      const extent = isExact1 ? nFe : nBr2;
      return {
        reactionId,
        equation: 'Fe + Br₂ → FeBr₂',
        inputMoles,
        inputs,
        limitingId: isExact1 ? 'fe' : 'br2',
        insufficient: false,
        excess: {
          fe: toAmountResult(def, 'fe', isExact1 ? 0 : Math.max(0, nFe - extent)),
          br2: toAmountResult(def, 'br2', 0),
        },
        products: {
          febr2: toAmountResult(def, 'febr2', extent),
        },
        reactedMoles: {
          fe: isExact1 ? nFe : extent,
          br2: nBr2,
        },
        isExact: isExact1,
        extentMoles: extent,
      };
    }

    if (k < 1.5 && !isExact15) {
      const fe3Mol = Math.max(0, 2 * (nBr2 - nFe));
      const fe2Mol = Math.max(0, nFe - fe3Mol);
      return {
        reactionId,
        equation: '1) Fe + Br₂ → FeBr₂  |  2) 2FeBr₂ + Br₂ → 2FeBr₃ (một phần)',
        inputMoles,
        inputs,
        limitingId: 'fe',
        insufficient: false,
        excess: {
          fe: toAmountResult(def, 'fe', 0),
          br2: toAmountResult(def, 'br2', 0),
        },
        products: {
          febr2: toAmountResult(def, 'febr2', fe2Mol),
          febr3: toAmountResult(def, 'febr3', fe3Mol),
        },
        reactedMoles: {
          fe: nFe,
          br2: nBr2,
        },
        isExact: false,
        extentMoles: nFe,
      };
    }

    const reactedBr2 = isExact15 ? nBr2 : 1.5 * nFe;
    const excessBr2 = isExact15 ? 0 : Math.max(0, nBr2 - 1.5 * nFe);
    return {
      reactionId,
      equation: '2Fe + 3Br₂ → 2FeBr₃',
      inputMoles,
      inputs,
      limitingId: 'fe',
      insufficient: false,
      excess: {
        fe: toAmountResult(def, 'fe', 0),
        br2: toAmountResult(def, 'br2', excessBr2),
      },
      products: {
        febr3: toAmountResult(def, 'febr3', nFe),
      },
      reactedMoles: {
        fe: nFe,
        br2: reactedBr2,
      },
      isExact: isExact15,
      extentMoles: nFe / 2,
    };
  }

  // Đặc thù Fe + H2SO4 đặc nóng: nếu Fe dư (k <= 2) → tạo FeSO4; trung gian 2 < k < 3 → hỗn hợp Fe2(SO4)3 + FeSO4; k >= 3 → Fe2(SO4)3
  if (reactionId === 'fe-h2so4-conc') {
    const nFe = inputMoles['fe'] ?? 0;
    const nAcid = inputMoles['h2so4'] ?? 0;
    const k = nFe > 0 ? nAcid / nFe : 0;
    const isExact2 = Math.abs(k - 2) / 2 <= EXACT_TOLERANCE_REL;
    const isExact3 = Math.abs(k - 3) / 3 <= EXACT_TOLERANCE_REL;

    if (k < 2 || isExact2) {
      const extent = isExact2 ? nFe : nAcid / 2;
      return {
        reactionId,
        equation: 'Fe + 2H₂SO₄ (đặc) —(t°)→ FeSO₄ + SO₂↑ + 2H₂O',
        inputMoles,
        inputs,
        limitingId: isExact2 ? 'fe' : 'h2so4',
        insufficient: false,
        excess: {
          fe: toAmountResult(def, 'fe', isExact2 ? 0 : Math.max(0, nFe - extent)),
          h2so4: toAmountResult(def, 'h2so4', 0),
        },
        products: {
          feso4: toAmountResult(def, 'feso4', extent),
          so2: toAmountResult(def, 'so2', extent),
          h2o: toAmountResult(def, 'h2o', 2 * extent),
        },
        reactedMoles: {
          fe: isExact2 ? nFe : extent,
          h2so4: nAcid,
        },
        isExact: isExact2,
        extentMoles: extent,
      };
    }

    if (k < 3 && !isExact3) {
      const fe3Mol = Math.max(0, (nAcid - 2 * nFe) / 2);
      const fe2Mol = Math.max(0, 3 * nFe - nAcid);
      return {
        reactionId,
        equation:
          '1) 2Fe + 6H₂SO₄ (đặc) —(t°)→ Fe₂(SO₄)₃ + 3SO₂↑ + 6H₂O  |  2) Fe + Fe₂(SO₄)₃ → 3FeSO₄',
        inputMoles,
        inputs,
        limitingId: 'fe',
        insufficient: false,
        excess: {
          fe: toAmountResult(def, 'fe', 0),
          h2so4: toAmountResult(def, 'h2so4', 0),
        },
        products: {
          'fe2-so4-3': toAmountResult(def, 'fe2-so4-3', fe3Mol),
          feso4: toAmountResult(def, 'feso4', fe2Mol),
          so2: toAmountResult(def, 'so2', nAcid / 2),
          h2o: toAmountResult(def, 'h2o', nAcid),
        },
        reactedMoles: {
          fe: nFe,
          h2so4: nAcid,
        },
        isExact: false,
        extentMoles: nFe / 2,
      };
    }

    const reactedAcid = isExact3 ? nAcid : 3 * nFe;
    const excessAcid = isExact3 ? 0 : Math.max(0, nAcid - 3 * nFe);
    return {
      reactionId,
      equation: '2Fe + 6H₂SO₄ (đặc) —(t°)→ Fe₂(SO₄)₃ + 3SO₂↑ + 6H₂O',
      inputMoles,
      inputs,
      limitingId: 'fe',
      insufficient: false,
      excess: {
        fe: toAmountResult(def, 'fe', 0),
        h2so4: toAmountResult(def, 'h2so4', excessAcid),
      },
      products: {
        'fe2-so4-3': toAmountResult(def, 'fe2-so4-3', nFe / 2),
        so2: toAmountResult(def, 'so2', 1.5 * nFe),
        h2o: toAmountResult(def, 'h2o', 3 * nFe),
      },
      reactedMoles: {
        fe: nFe,
        h2so4: reactedAcid,
      },
      isExact: isExact3,
      extentMoles: nFe / 2,
    };
  }

  // Tìm chất hết: thương n/hệ số nhỏ nhất. Hai thương chênh nhau ≤ 1%
  // (số làm tròn trong đặc tả) thì tính là vừa đủ.
  const sorted = [...ratios].sort((a, b) => a.ratio - b.ratio);
  const minRatio = sorted[0].ratio;
  const maxRatio = sorted[sorted.length - 1].ratio;
  const isExact =
    active.length > 1 && maxRatio > 0 && (maxRatio - minRatio) / maxRatio <= EXACT_TOLERANCE_REL;
  const limitingId = isExact ? active[0].id : sorted[0].id;
  const extentMoles = minRatio;

  const excess: Record<string, StoichAmountResult> = {};
  const reactedMoles: Record<string, number> = {};
  for (const r of active) {
    const reacted = extentMoles * r.coefficient;
    reactedMoles[r.id] = reacted;
    excess[r.id] = toAmountResult(
      def,
      r.id,
      Math.max(0, (inputMoles[r.id] ?? 0) - reacted),
    );
  }
  // Khi vừa đủ: gán dư = 0 hẳn cho MỌI chất (không để lại "bụi số"
  // do làm tròn, VD: 0,0002 mol HCl) — nếu không, lượng dư bụi này
  // vẫn đủ kích hoạt nhánh pH dư / tẩy màu (R1c → pH 2,18 thay vì 5;
  // R9c → Cu²⁺ dư → pH 4,5 thay vì 7; R12c → Br₂ dư → pH 3,5 thay
  // vì 10,5). Lượng đã phản ứng lấy trọn số đã cho vào.
  if (isExact) {
    for (const r of active) {
      reactedMoles[r.id] = inputMoles[r.id] ?? 0;
      excess[r.id] = toAmountResult(def, r.id, 0);
    }
  }
  const products: Record<string, StoichAmountResult> = {};
  for (const p of def.products) {
    products[p.id] = toAmountResult(def, p.id, extentMoles * p.coefficient);
  }
  return {
    reactionId,
    equation: def.equation,
    inputMoles,
    inputs,
    limitingId,
    insufficient: false,
    excess,
    products,
    reactedMoles,
    isExact,
    extentMoles,
  };
}

/* ------------------------------------------------------------------ */
/* Tính pH dung dịch sau phản ứng (mục 5.4)                            */
/* ------------------------------------------------------------------ */

export interface PostReactionPh {
  /** pH lý thuyết (chưa kẹp 1–14). */
  ph: number;
  /** pH đã kẹp 1–14 để so màu giấy vạn năng. */
  phDisplay: number;
  /** Có dung dịch nước để đo pH không (false với phản ứng khô/khí). */
  testable: boolean;
  /** Br₂ còn dư → tẩy màu giấy. */
  bleaching: boolean;
  /** Giải thích ngắn gọn vì sao pH ra như vậy. */
  explanation: string;
}

function hEqOfSpecies(def: StoichReactionDef, speciesId: string): number {
  const sp =
    def.reactants.find((r) => r.id === speciesId) ??
    def.products.find((p) => p.id === speciesId);
  return sp?.hEqPerMol ?? 0;
}

/**
 * Tính pH từ lượng CÒN DƯ sau phản ứng (thứ tự giữ đúng logic đã có
 * trong phPaperEngine.ts, tổng quát hóa):
 *  1. OH⁻ bị Cu²⁺ "bẫy" trước (2 OH⁻ kết tủa 1 Cu²⁺).
 *  2. OH⁻ còn lại bị Br₂ "bẫy" (2 OH⁻ khử 1 Br₂).
 *  3. OH⁻ còn lại trung hòa H⁺.
 *  4. Còn dư H⁺ → pH = −log[H⁺]; còn dư OH⁻ → pH = 14 + log[OH⁻];
 *     không dư gì → pH theo phAtEquivalence (muối thủy phân) hoặc 7.
 *  5. Br₂ còn dư sau bước 2 → cờ bleaching = true.
 * Thể tích tính trên thể tích dung dịch THỰC TẾ trong bình (G6).
 */
/**
 * Tính pH từ lượng CÒN DƯ sau phản ứng.
 *
 * @param extraHEqMol — số mol H⁺ KHÁN GIẢ từ mẻ trước (mol, không bắt
 *  buộc): acid mạnh đã có trong bình nhưng không tham gia phản ứng
 *  này (VD: HNO₃ cũ sau R13 vừa đủ khi giải lại R13 sau khi rót thêm
 *  AgNO₃). Mẻ giải chỉ tính thuốc thử mới; H⁺ khán giả vẫn còn trong
 *  dung dịch nên phải cộng thêm, nếu không pH sẽ sai (VD: 1,63 thay
 *  vì 1,16 đúng). Mặc định 0 — các lần gọi cũ không đổi.
 */
export function computePostReactionPh(
  solution: StoichSolution,
  totalVolumeMl: number,
  extraHEqMol = 0,
): PostReactionPh {
  const def = STOICH_REACTIONS[solution.reactionId];
  if (!def) throw new Error(`Không có phản ứng "${solution.reactionId}"`);
  const notTestable: PostReactionPh = {
    ph: 7,
    phDisplay: 7,
    testable: false,
    bleaching: false,
    explanation:
      'Phản ứng khô / phản ứng khí — không có dung dịch nước nên không thử được bằng quỳ tím hay giấy pH. Chỉ thử được sau khi hòa tan sản phẩm vào nước.',
  };
  if (def.phMode === 'none-dry') return notTestable;
  const volumeL = Math.max(0.001, (totalVolumeMl ?? 0) / 1000);

  // Đương lượng H⁺ / OH⁻ / Cu²⁺ / Br₂ còn lại sau phản ứng.
  let hEq = 0;
  let ohEq = 0;
  let cuMol = 0;
  let br2Mol = 0;
  for (const [id, amt] of Object.entries(solution.excess)) {
    const h = hEqOfSpecies(def, id);
    if (h > 0) hEq += amt.moles * h;
    if (id === 'naoh') ohEq += amt.moles;
    if (id === 'cuso4') cuMol += amt.moles;
    if (id === 'br2') br2Mol += amt.moles;
  }
  // Hòa tan NaOH (R8): OH⁻ đến từ lượng NaOH đã tan.
  if (def.kind === 'dissolution') {
    ohEq += solution.reactedMoles['naoh'] ?? 0;
  }
  // Sản phẩm acid mạnh hòa tan (R13 HNO₃): H⁺ tính thêm.
  if (def.acidProduct) {
    const prod = solution.products[def.acidProduct.id];
    if (prod) hEq += prod.moles * def.acidProduct.hEqPerMol;
  }
  // Sản phẩm base mạnh hòa tan (R19 NaOH): OH⁻ tính thêm (đối xứng
  // acidProduct — NaOH là sản phẩm, không phải chất dư).
  if (def.baseProduct) {
    const prod = solution.products[def.baseProduct.id];
    if (prod) ohEq += prod.moles * def.baseProduct.ohEqPerMol;
  }
  // H⁺ khán giả từ mẻ trước (không tham gia phản ứng này) — vẫn còn
  // trong dung dịch nên cộng vào H⁺ ròng.
  if (extraHEqMol > 0) hEq += extraHEqMol;

  // Bẫy OH⁻ bởi Cu²⁺ rồi Br₂ (giữ đúng thứ tự phPaperEngine.ts).
  const baseAfterCu = Math.max(0, ohEq - 2 * cuMol);
  const cuRemaining = Math.max(0, cuMol - ohEq / 2);
  const baseAfterBr = Math.max(0, baseAfterCu - 2 * br2Mol);
  const br2Remaining = Math.max(0, br2Mol - baseAfterCu / 2);
  const bleaching = br2Remaining > 0.00002; // > 0,02 mmol

  const netH = hEq - baseAfterBr; // mol H⁺ ròng (>0: dư acid; <0: dư base)
  const clampPh = (p: number) => Math.max(1, Math.min(14, p));
  if (netH > 0.00005) {
    const ph = -Math.log10(Math.max(1e-14, netH / volumeL));
    return {
      ph,
      phDisplay: clampPh(ph),
      testable: true,
      bleaching,
      explanation:
        netH > 0.001
          ? 'Acid còn dư sau phản ứng — dung dịch mang tính acid.'
          : 'Còn một ít H⁺ dư — dung dịch hơi acid.',
    };
  }
  if (netH < -0.00005) {
    const ph = 14 + Math.log10(Math.max(1e-14, -netH / volumeL));
    return {
      ph,
      phDisplay: clampPh(ph),
      testable: true,
      bleaching,
      explanation:
        'Base còn dư sau phản ứng — dung dịch mang tính kiềm.',
    };
  }
  if (cuRemaining > 0.00002) {
    return {
      ph: 4.5,
      phDisplay: 4.5,
      testable: true,
      bleaching,
      explanation:
        'Ion Cu²⁺ thủy phân trong nước tạo môi trường acid yếu — dung dịch CuSO₄ có pH ≈ 4–5.',
    };
  }
  if (br2Remaining > 0.00002) {
    return {
      ph: 3.5,
      phDisplay: 3.5,
      testable: true,
      bleaching: true,
      explanation:
        'Nước bromine có tính acid nhẹ (pH ≈ 3–4) và tính oxi hóa mạnh — giấy chuyển cam nhẹ rồi bị tẩy nhạt dần sang trắng ngà.',
    };
  }
  // FeCl₃ dư (R21) hoặc muối Fe³⁺ tạo thành: Fe³⁺ thủy phân mạnh — pH ≈ 2,5.
  if (
    (solution.excess['fecl3']?.moles ?? 0) > 0.00002 ||
    (solution.products['fe-no3-3']?.moles ?? 0) > 0.00002 ||
    (solution.products['febr3']?.moles ?? 0) > 0.00002 ||
    (solution.products['fe2-so4-3']?.moles ?? 0) > 0.00002
  ) {
    return {
      ph: 2.5,
      phDisplay: 2.5,
      testable: true,
      bleaching,
      explanation:
        'Ion Fe³⁺ thủy phân mạnh trong nước — dung dịch có pH ≈ 2,5, quỳ xanh hóa đỏ.',
    };
  }
  if (
    (solution.products['febr2']?.moles ?? 0) > 0.00002 ||
    (solution.products['feso4']?.moles ?? 0) > 0.00002 ||
    (solution.products['fe-no3-2']?.moles ?? 0) > 0.00002
  ) {
    return {
      ph: 4.5,
      phDisplay: 4.5,
      testable: true,
      bleaching,
      explanation:
        'Ion Fe²⁺ thủy phân nhẹ trong nước — dung dịch có pH ≈ 4,5.',
    };
  }
  // Không dư acid/base mạnh: pH theo muối tạo thành.
  if (
    def.phWhenSecondExcess !== undefined &&
    def.reactants.length >= 2 &&
    (solution.excess[def.reactants[1].id]?.moles ?? 0) > 0.00005
  ) {
    return {
      ph: def.phWhenSecondExcess,
      phDisplay: def.phWhenSecondExcess,
      testable: true,
      bleaching,
      explanation:
        'Chất thứ hai còn dư — pH theo tính thủy phân của ion còn lại trong dung dịch (ước tính PTN).',
    };
  }
  const phEq = def.phAtEquivalence ?? 7;
  return {
    ph: phEq,
    phDisplay: clampPh(phEq),
    testable: true,
    bleaching,
    explanation:
      phEq === 7
        ? 'Acid và base trung hòa vừa đủ nhau (H⁺ + OH⁻ → H₂O) — dung dịch về trung tính, pH = 7.'
        : `Muối tạo thành thủy phân trong nước — pH ≈ ${formatPhApprox(phEq)} (ước tính PTN, phụ thuộc nồng độ).`,
  };
}

/* ------------------------------------------------------------------ */
/* Adapter sang phPaperEngine (mục 5.4)                                */
/* ------------------------------------------------------------------ */

/**
 * Chuyển kết quả định lượng thành đầu vào cho measureSolutionPh
 * (phPaperEngine): số mol ĐƯƠNG LƯỢNG còn dư sau phản ứng (đã trừ
 * lượng đã phản ứng / đã bị bẫy) — KHÔNG cộng dồn thô khi rót nữa.
 * Kèm gasReaction + solidReactedG để measureSolutionPh nhận ra nhánh
 * muối thủy phân (VD: ZnCl₂ → pH ≈ 5 khi acid đã hết).
 *
 * LƯU Ý: measureSolutionPh sẽ trừ thêm một lần lượng H⁺ mà khối rắn
 * đã tiêu thụ (theo solidReactedG) — với số dư acid lớn, pH lý thuyết
 * lệch nhẹ (VD: 0,05 → 0,10) nhưng pH hiển thị (kẹp 1–14) không đổi.
 * Khi acid đã hết hẳn (số dư = 0) thì phép trừ này không ảnh hưởng.
 */
export function stoichToPhInput(
  solution: StoichSolution,
  totalVolumeMl: number,
): PhSolutionInput {
  const def = STOICH_REACTIONS[solution.reactionId];
  let acidMmol = 0;
  let baseMmol = 0;
  let cuMmol = 0;
  let br2Mmol = 0;
  let hno3Mmol = 0;
  for (const [id, amt] of Object.entries(solution.excess)) {
    const h = hEqOfSpecies(def, id);
    if (h > 0) acidMmol += amt.moles * h * 1000;
    if (id === 'naoh') baseMmol += amt.moles * 1000;
    if (id === 'cuso4') cuMmol += amt.moles * 1000;
    if (id === 'br2') br2Mmol += amt.moles * 1000;
    // HNO₃ dư (VD: R20 chưa trung hòa hết) — theo dõi riêng khỏi HCl.
    if (id === 'hno3') hno3Mmol += amt.moles * Math.max(1, h) * 1000;
  }
  if (def.kind === 'dissolution') {
    baseMmol += (solution.reactedMoles['naoh'] ?? 0) * 1000;
  }
  if (def.acidProduct) {
    const prod = solution.products[def.acidProduct.id];
    if (prod) acidMmol += prod.moles * def.acidProduct.hEqPerMol * 1000;
    // HNO₃ là sản phẩm (VD: R13 tạo HNO₃) — theo dõi riêng để lần
    // giải lại sau không tính nó thành HCl.
    if (def.acidProduct.id === 'hno3' && prod) {
      hno3Mmol += prod.moles * def.acidProduct.hEqPerMol * 1000;
    }
  }
  if (def.baseProduct) {
    const prod = solution.products[def.baseProduct.id];
    if (prod) baseMmol += prod.moles * def.baseProduct.ohEqPerMol * 1000;
  }
  // Dung dịch chính (để ghi nhãn + suy pH khi chưa theo dõi số mol):
  // chất lỏng đầu tiên trong các chất đã cho vào (bỏ NaOH lỏng vì nó
  // là base trung hòa, không phải dung dịch nền); phản ứng khí khô
  // (R15/R16) không có dung dịch → 'water'.
  const liquidInput = solution.inputs.find((i) => {
    const sp = def.reactants.find((r) => r.id === i.speciesId);
    return sp?.phase === 'solution' && i.speciesId !== 'naoh';
  });
  const liquid = (liquidInput?.speciesId ?? 'water') as TubeLiquidId;
  // Chất rắn đã phản ứng (g) — để measureSolutionPh nhận ra nhánh ZnCl₂…
  const solidReactant = def.reactants.find((r) => r.phase === 'solid');
  const solidReactedG = solidReactant
    ? (solution.reactedMoles[solidReactant.id] ?? 0) * solidReactant.molarMass
    : 0;
  const isLiquidReaction = [
    'agno3-hcl',
    'agno3-br2',
    'agno3-h2so4-conc',
    'naoh-hcl',
    'naoh-h2so4',
    'naoh-cuso4',
    'naoh-br2',
    'hno3-naoh',
    'fecl3-naoh',
    'naoh-cuno32',
    'naoh-feno32',
    'naoh-feno33',
    'naoh-znno32',
  ].includes(solution.reactionId) &&
    solution.inputs.every(
      (i) =>
        i.unit === 'mL' ||
        (solution.reactionId === 'fecl3-naoh' && i.speciesId === 'fecl3' && i.unit === 'mol') ||
        ((solution.reactionId === 'naoh-cuno32' ||
          solution.reactionId === 'naoh-feno32' ||
          solution.reactionId === 'naoh-feno33' ||
          solution.reactionId === 'naoh-znno32') &&
          i.unit === 'mol'),
    );
  // Các chất tan trong dung dịch sau phản ứng (id → mmol) — để
  // measureSolutionPh nhận ra chất tan chủ đạo khi tính pH (VD: FeCl₃
  // dư → pH ≈ 2–3; ZnCl₂ → pH ≈ 5) và để lần rót/hút sau mang đúng
  // danh tính chất tan (tái sử dụng).
  const dissolvedMmol: Record<string, number> = {};
  for (const [id, amt] of Object.entries(solution.products)) {
    const prod = def.products.find((p) => p.id === id);
    if (prod?.phase === 'aqueous' && amt.moles > 0.0000001) {
      dissolvedMmol[id === 'naoh-dissolved' ? 'naoh' : id] = Number(
        (amt.moles * 1000).toFixed(3),
      );
    }
  }
  for (const [id, amt] of Object.entries(solution.excess)) {
    const react = def.reactants.find((r) => r.id === id);
    if (
      (react?.phase === 'aqueous' || react?.phase === 'solution') &&
      amt.moles > 0.0000001 &&
      !dissolvedMmol[id]
    ) {
      dissolvedMmol[id] = Number((amt.moles * 1000).toFixed(3));
    }
  }
  return {
    liquid,
    liquidMl: Math.max(1, totalVolumeMl),
    acidMmol,
    // Phần acid là HNO₃ (sản phẩm R13 / dư R20) — để publish* ghi
    // riêng vào phHno3Mmol, tách khỏi HCl khi giải lại.
    hno3Mmol: hno3Mmol > 0 ? Number(hno3Mmol.toFixed(3)) : undefined,
    baseMmol,
    cuMmol,
    br2Mmol,
    dissolvedMmol: Object.keys(dissolvedMmol).length > 0 ? dissolvedMmol : undefined,
    gasReaction: isLiquidReaction
      ? undefined
      : (solution.reactionId as TubeReactionId),
    solidReactedG: solidReactedG > 0 ? solidReactedG : undefined,
    solidType: solidReactant
      ? (solidReactant.id as TubeSolidId)
      : undefined,
    liquidReaction: isLiquidReaction
      ? (solution.reactionId as LiquidReactionId)
      : undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Kiểm tra dung tích bình (quyết định (i) — test B6)                  */
/* ------------------------------------------------------------------ */

export interface VesselCapacityCheck {
  ok: boolean;
  totalMl: number;
  capMl: number;
  /** Thông báo tiếng Việt khi không đủ chỗ (null khi đủ chỗ). */
  messageVi: string | null;
}

export function checkVesselCapacity(
  totalMl: number,
  capMl: number,
): VesselCapacityCheck {
  const ok = totalMl <= capMl + 1e-9;
  return {
    ok,
    totalMl,
    capMl,
    messageVi: ok
      ? null
      : `Bình không đủ chỗ — cần ${formatMl(totalMl)} dung dịch nhưng bình chỉ chứa được ${formatMl(capMl)}. Dùng bình lớn hơn hoặc cho ít chất hơn.`,
  };
}

/* ------------------------------------------------------------------ */
/* Tỉ lệ hiệu ứng 3D theo số mol thực tế (mục 5.5)                     */
/* ------------------------------------------------------------------ */

/**
 * Chuẩn hóa theo lượng mẫu (5 g / 30 mL = 1,0), kẹp trong [0,15 … 1,5]
 * để hiệu ứng không quá mờ cũng không quá lố. Tốc độ bọt khí, lượng
 * kết tủa, độ nhạt màu dung dịch nhân với hệ số này.
 */
export function effectScale(
  extentMoles: number,
  sampleExtentMoles: number,
): number {
  if (sampleExtentMoles <= 0) return extentMoles > 0 ? 1 : 0.15;
  const raw = extentMoles / sampleExtentMoles;
  return Math.max(0.15, Math.min(1.5, raw));
}

/* ------------------------------------------------------------------ */
/* Giấy quỳ tím (mục 6) — cơ chế azolitmin, khoảng đổi màu 4,5–8,3    */
/* ------------------------------------------------------------------ */

/** Màu giấy quỳ XANH chưa dùng. */
export const LITMUS_BLUE_HEX = '#2563EB';
/** Màu giấy quỳ ĐỎ chưa dùng. */
export const LITMUS_RED_HEX = '#DC2626';
/** Màu trắng ngà sau khi Br₂ tẩy màu (dùng chung với giấy vạn năng). */
export const LITMUS_BLEACHED_HEX = '#F5F0DC';
/** Khoảng pH đổi màu của quỳ tím (SGK). */
export const LITMUS_PH_LOW = 4.5;
export const LITMUS_PH_HIGH = 8.3;

export type LitmusKind = 'blue' | 'red';
export type LitmusColorState = 'red' | 'purple' | 'blue' | 'bleached';

export interface LitmusColorResult {
  /** Màu giấy sau khi thử (hex). */
  colorHex: string;
  /** Trạng thái màu: đỏ / tím / xanh / bị tẩy trắng. */
  state: LitmusColorState;
  /** Hệ số đỏ t = clamp((8,3 − pH) / 3,8, 0, 1) — nội suy mượt. */
  redFraction: number;
  /** Kết luận hiển thị (VD: "Quỳ xanh hóa đỏ — môi trường acid"). */
  labelVi: string;
  /** Kết luận môi trường: 'acid' | 'neutral' | 'base'. */
  env: 'acid' | 'neutral' | 'base';
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export function lerpHexLitmus(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k);
}

/**
 * Màu quỳ tím theo pH (mục 6.2): nội suy mượt giữa đỏ và xanh,
 * t = clamp((8,3 − pH) / (8,3 − 4,5), 0, 1). pH ≤ 4,5 → đỏ hẳn;
 * pH ≥ 8,3 → xanh hẳn; giữa khoảng → tím (gần 4,5 thì tím đỏ,
 * gần 8,3 thì tím xanh). Br₂ dư (bleaching) → nhạt dần sang trắng ngà.
 */
export function litmusColorForPh(
  ph: number,
  kind: LitmusKind,
  bleaching = false,
): LitmusColorResult {
  if (bleaching) {
    return {
      colorHex: LITMUS_BLEACHED_HEX,
      state: 'bleached',
      redFraction: 0,
      labelVi:
        'Giấy bị tẩy màu do Br₂ dư — không đọc được acid/base từ giấy này.',
      env: 'acid',
    };
  }
  const t = Math.max(
    0,
    Math.min(1, (LITMUS_PH_HIGH - ph) / (LITMUS_PH_HIGH - LITMUS_PH_LOW)),
  );
  const colorHex = lerpHexLitmus(LITMUS_BLUE_HEX, LITMUS_RED_HEX, t);
  const state: LitmusColorState =
    t >= 0.999 ? 'red' : t <= 0.001 ? 'blue' : 'purple';
  const kindVi = kind === 'blue' ? 'Quỳ xanh' : 'Quỳ đỏ';
  let labelVi: string;
  let env: 'acid' | 'neutral' | 'base';
  if (ph <= LITMUS_PH_LOW) {
    env = 'acid';
    labelVi =
      kind === 'blue'
        ? `${kindVi} hóa đỏ — môi trường acid`
        : `${kindVi} giữ màu đỏ — môi trường acid`;
  } else if (ph >= LITMUS_PH_HIGH) {
    env = 'base';
    labelVi =
      kind === 'red'
        ? `${kindVi} hóa xanh — môi trường base`
        : `${kindVi} giữ màu xanh — môi trường base`;
  } else if (Math.abs(ph - 7) < 0.05) {
    env = 'neutral';
    labelVi = `${kindVi} trở về màu tím gốc — trung tính (pH = 7)`;
  } else {
    env = ph < 7 ? 'acid' : 'base';
    labelVi = `${kindVi} chuyển sang màu tím — đang đổi màu dở (pH ≈ ${formatPhApprox(ph)})`;
  }
  return { colorHex, state, redFraction: t, labelVi, env };
}

/** Phản ứng có dung dịch nước để thử quỳ tím không (mục 6.4). */
export function litmusTestable(reactionId: string): boolean {
  const def = STOICH_REACTIONS[reactionId];
  return !!def && def.phMode !== 'none-dry';
}

/* ------------------------------------------------------------------ */
/* Định dạng hiển thị (số Việt Nam: dấu phẩy thập phân)                */
/* ------------------------------------------------------------------ */

export function formatMoles(n: number): string {
  if (n === 0) return '0 mol';
  return `${n.toFixed(4).replace('.', ',')} mol`;
}

export function formatGrams(m: number): string {
  return `${m.toFixed(2).replace('.', ',')} g`;
}

export function formatMl(v: number): string {
  return `${Math.round(v)} mL`;
}

export function formatPhApprox(ph: number): string {
  const rounded = Math.round(ph * 10) / 10;
  const s = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
  return s;
}

export function formatPhLabel(ph: number, phTheoretical: number): string {
  if (ph === 7) return 'pH = 7';
  if (phTheoretical < 1) return 'pH ≈ 1';
  if (phTheoretical > 14) return 'pH ≈ 14';
  return `pH ≈ ${formatPhApprox(ph)}`;
}

/* ------------------------------------------------------------------ */
/* Suy ra định lượng từ trạng thái bình (adapter cho thẻ kết quả)      */
/*                                                                     */
/* Nguồn đúng duy nhất là nội dung THỰC TẾ trong bình: chất rắn       */
/* (khối lượng lúc phản ứng bắt đầu — vesselReactionStartMassG — vì    */
/* khối lượng rắn trong bình nhỏ dần khi phản ứng chạy) + dung dịch    */
/* (số mol đương lượng đã theo dõi phAcidMmol/phBaseMmol/phCuMmol/    */
/* phBr2Mmol/phAgMmol — chính xác cả khi đã pha loãng bằng nước cất,  */
/* vì nước không cộng thêm đương lượng). Thẻ kết quả dùng hàm này để   */
/* luôn hiện đúng số người dùng đã nhập, không cần lưu stoichResult    */
/* riêng vào instanceState (tránh lệch khi có nhiều đường rót/múc/    */
/* mẫu cùng cập nhật bình).                                            */
/* ------------------------------------------------------------------ */

export interface VesselStateLike {
  vesselGasReaction?: TubeReactionId;
  liquidReaction?: LiquidReactionId;
  vesselSolidType?: TubeSolidId;
  vesselSolidMassG?: number;
  vesselReactionStartMassG?: number;
  vesselSecondSolidType?: TubeSolidId;
  vesselSecondSolidMassG?: number;
  liquidSubstance?: TubeLiquidId;
  baseLiquidLevelMl?: number;
  liquidLevelMl?: number;
  phAcidMmol?: number;
  phBaseMmol?: number;
  phCuMmol?: number;
  phBr2Mmol?: number;
  phAgMmol?: number;
  /** Số mol HNO₃ riêng trong bình (mmol) — phần acid là HNO₃ (sản
   *  phẩm của R13). phAcidMmol là TỔNG H⁺ (HCl + HNO₃ + ...); lượng
   *  HCl = phAcidMmol − phHno3Mmol. Tách riêng để rót thêm AgNO₃
   *  sau khi R13 vừa đủ không tính HNO₃ cũ thành HCl mới. */
  phHno3Mmol?: number;
  /** Các chất đã hòa tan trong dung dịch của bình (id → mmol) —
   *  tái sử dụng: FeCl₃ (R21), HNO₃ (R20), muối tạo thành... */
  vesselDissolvedMmol?: Record<string, number>;
  /** Bật chế độ H₂SO₄ đặc (mặc định false = loãng 1 M). */
  h2so4Concentrated?: boolean;
}

export interface VesselStoichResult {
  reactionId: string;
  solution: StoichSolution;
  ph: PostReactionPh;
  totalVolumeMl: number;
}

/** Đương lượng (mmol/mL) của từng dung dịch — dùng để đổi số mol đã
 *  theo dõi ngược ra thể tích đã rót (cho thẻ hiện đúng số đã nhập). */
const EQ_PER_ML: Record<string, { acid: number; base: number; cu: number; br2: number; ag: number }> = {
  hcl: { acid: 1, base: 0, cu: 0, br2: 0, ag: 0 },
  h2so4: { acid: 2, base: 0, cu: 0, br2: 0, ag: 0 },
  hno3: { acid: 1, base: 0, cu: 0, br2: 0, ag: 0 },
  naoh: { acid: 0, base: 0.1, cu: 0, br2: 0, ag: 0 },
  cuso4: { acid: 0, base: 0, cu: 0.69, br2: 0, ag: 0 },
  br2: { acid: 0, base: 0, cu: 0, br2: 0.21, ag: 0 },
  agno3: { acid: 0, base: 0, cu: 0, br2: 0, ag: 0.1 },
};

function liquidMolesFromTracking(
  liquid: TubeLiquidId,
  st: VesselStateLike,
): { moles: number; ml: number } | null {
  const eq = liquid ? EQ_PER_ML[liquid] : undefined;
  if (!eq) return null;
  const acid = st.phAcidMmol ?? 0;
  const base = st.phBaseMmol ?? 0;
  const cu = st.phCuMmol ?? 0;
  const br2 = st.phBr2Mmol ?? 0;
  const ag = st.phAgMmol ?? 0;
  const hno3 = st.phHno3Mmol ?? 0;
  if (eq.acid > 0) {
    // Tách HNO₃ khỏi HCl: dung dịch 'hno3' lấy đúng phần HNO₃;
    // HCl/H₂SO₄ lấy phần acid còn lại (trạng thái cũ chưa theo dõi
    // hno3 thì hno3 = 0 nên vẫn ra đúng như trước).
    const mmol =
      liquid === 'hno3' ? (hno3 > 0 ? hno3 : acid) : Math.max(0, acid - hno3);
    return { moles: mmol / 1000, ml: eq.acid > 0 ? mmol / eq.acid : 0 };
  }
  if (eq.base > 0) {
    const mmol = base;
    return { moles: mmol / 1000, ml: mmol / eq.base };
  }
  if (eq.cu > 0) {
    const mmol = cu;
    return { moles: mmol / 1000, ml: mmol / eq.cu };
  }
  if (eq.br2 > 0) {
    const mmol = br2;
    return { moles: mmol / 1000, ml: mmol / eq.br2 };
  }
  if (eq.ag > 0) {
    const mmol = ag;
    return { moles: mmol / 1000, ml: mmol / eq.ag };
  }
  return null;
}

function liquidInputFor(
  liquid: TubeLiquidId,
  st: VesselStateLike,
): StoichInputAmount | null {
  if (!liquid || liquid === 'water' || liquid === undefined) return null;
  const tracked = liquidMolesFromTracking(liquid, st);
  const totalMl = st.baseLiquidLevelMl ?? st.liquidLevelMl ?? 0;
  if (tracked && tracked.moles > 0) {
    return {
      speciesId: liquid,
      amount: tracked.ml,
      unit: 'mL',
      concentrationM: SOLUTION_MOLARITY_M[liquid],
    };
  }
  // Bình có sẵn dung dịch nhưng chưa theo dõi số mol (bình đặt mẫu cũ):
  // suy ra từ dung dịch chính + thể tích.
  if (totalMl > 0.3) {
    return {
      speciesId: liquid,
      amount: totalMl,
      unit: 'mL',
      concentrationM: SOLUTION_MOLARITY_M[liquid],
    };
  }
  return null;
}

function solidInputFor(
  solid: TubeSolidId | undefined,
  massG: number | undefined,
): StoichInputAmount | null {
  if (!solid || solid === 'none') return null;
  const m = Math.max(0, massG ?? 0);
  return { speciesId: solid, amount: m, unit: 'g' };
}

/**
 * H⁺ khán giả (mmol) — acid mạnh đã có trong bình nhưng không nằm
 * trong lượng đầu vào của mẻ giải này (VD: HNO₃ cũ sau R13 vừa đủ
 * khi giải lại R13 sau khi rót thêm AgNO₃). Dùng để tính pH đúng:
 * pH phải tính trên TỔNG H⁺ còn trong bình, không chỉ H⁺ của mẻ
 * giải mới. Lần giải đầu tiên (đầu vào = toàn bộ acid đã cho) thì
 * ra 0 nên các lần gọi cũ không đổi.
 */
export function spectatorAcidMmol(
  st: VesselStateLike,
  inputs: StoichInputAmount[],
): number {
  const hEqPerMol: Record<string, number> = { hcl: 1, h2so4: 2, hno3: 1 };
  const inputEqMmol = inputs.reduce((sum, i) => {
    const h = hEqPerMol[i.speciesId] ?? 0;
    if (!h) return sum;
    const moles =
      i.unit === 'mL' ? (i.amount * (i.concentrationM ?? 0)) / 1000 : i.amount;
    return sum + moles * h * 1000;
  }, 0);
  return Math.max(0, (st.phAcidMmol ?? 0) - inputEqMmol);
}

/**
 * Suy ra định lượng của bình từ trạng thái hiện tại. Trả về null khi
 * bình chưa có phản ứng nào (hoặc chưa có đủ chất để tính).
 * Ưu tiên phản ứng ống nghiệm (vesselGasReaction) như ReactionResultCard;
 * phản ứng lỏng–lỏng (liquidReaction) lấy mol từng chất từ ph* Mmol.
 */
const AIR_O2_REACTIONS = new Set(['s-o2', 'p-o2-air', 'cu-o2', 'fe-o2', 'zn-o2']);

export function vesselStoichFromState(
  st: VesselStateLike,
): VesselStoichResult | null {
  const totalVolumeMl = Math.max(
    0,
    st.baseLiquidLevelMl ?? st.liquidLevelMl ?? 0,
  );
  const gasRx = st.vesselGasReaction ?? 'none';
  if (gasRx !== 'none') {
    const def = STOICH_REACTIONS[gasRx];
    if (!def) return null;
    const inputs: StoichInputAmount[] = [];
    const solidA = solidInputFor(
      st.vesselSolidType,
      st.vesselReactionStartMassG ?? st.vesselSolidMassG,
    );
    if (solidA) inputs.push(solidA);
    const solidB = solidInputFor(
      st.vesselSecondSolidType,
      st.vesselSecondSolidMassG,
    );
    if (solidB) inputs.push(solidB);
    const liquid = liquidInputFor(st.liquidSubstance, st);
    if (liquid) {
      if (liquid.speciesId === 'h2so4' && (st.h2so4Concentrated || gasRx.endsWith('-h2so4-conc'))) {
        liquid.concentrationM = 18;
      }
      inputs.push(liquid);
    } else if (
      st.liquidSubstance &&
      ['fecl3', 'cu-no3-2', 'fe-no3-2', 'fe-no3-3', 'zn-no3-2'].includes(st.liquidSubstance)
    ) {
      const dissolvedMmol = st.vesselDissolvedMmol?.[st.liquidSubstance];
      if (dissolvedMmol && dissolvedMmol > 0) {
        inputs.push({ speciesId: st.liquidSubstance, amount: dissolvedMmol / 1000, unit: 'mol' });
      } else if (totalVolumeMl > 0.3) {
        inputs.push({
          speciesId: st.liquidSubstance,
          amount: totalVolumeMl,
          unit: 'mL',
          concentrationM: SOLUTION_MOLARITY_M[st.liquidSubstance] ?? 0.1,
        });
      }
    }
    if (AIR_O2_REACTIONS.has(gasRx) && !inputs.some((i) => i.speciesId === 'o2')) {
      inputs.push({ speciesId: 'o2', amount: 10, unit: 'mol' });
    }
    // NaOH rắn + nước: nước là dung môi, không cần input lỏng.
    if (inputs.length === 0) return null;
    const solution = solveStoichiometry(gasRx, inputs);
    const ph = computePostReactionPh(solution, totalVolumeMl);
    return { reactionId: gasRx, solution, ph, totalVolumeMl };
  }

  const liqRx = st.liquidReaction ?? 'none';
  if (liqRx !== 'none') {
    const acid = (st.phAcidMmol ?? 0) / 1000;
    const base = (st.phBaseMmol ?? 0) / 1000;
    const cu = (st.phCuMmol ?? 0) / 1000;
    const ag = (st.phAgMmol ?? 0) / 1000;
    const inputs: StoichInputAmount[] = [];
    // Đổi số mol đã theo dõi ngược ra thể tích đã rót (mmol / nồng độ):
    // VD: HCl 30 mmol / 1 M = 30 mL; NaOH 2 mmol / 0,1 M = 20 mL.
    // LƯU Ý (lỗi biên 2026-12-04): phAcidMmol là TỔNG H⁺ — sau R13
    // vừa đủ, acid còn lại là HNO₃ (sản phẩm), không phải HCl. Lượng
    // HCl thật = acid tổng − HNO₃; nếu tính cả HNO₃ thành HCl thì
    // rót thêm AgNO₃ sẽ tính thừa AgCl.
    const hno3Mmol = (st.phHno3Mmol ?? 0) / 1000;
    const hclMmol = Math.max(0, acid - hno3Mmol);
    if (liqRx === 'agno3-hcl') {
      inputs.push({ speciesId: 'agno3', amount: (ag * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
      inputs.push({ speciesId: 'hcl', amount: (hclMmol * 1000) / 1, unit: 'mL', concentrationM: 1 });
    } else if (liqRx === 'agno3-br2') {
      const br2 = (st.phBr2Mmol ?? 0) / 1000;
      inputs.push({ speciesId: 'agno3', amount: (ag * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
      inputs.push({ speciesId: 'br2', amount: (br2 * 1000) / 0.21, unit: 'mL', concentrationM: 0.21 });
    } else if (liqRx === 'agno3-h2so4-conc') {
      inputs.push({ speciesId: 'agno3', amount: (ag * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
      inputs.push({ speciesId: 'h2so4', amount: (hclMmol * 1000) / 2, unit: 'mL', concentrationM: 18 });
    } else if (liqRx === 'naoh-hcl') {
      // Trung hòa: NaOH trung hòa TOÀN BỘ H⁺ (HCl + HNO₃ nếu có) nên
      // dùng acid tổng — chỉ R13 (AgNO₃) mới cần tách riêng HCl.
      inputs.push({ speciesId: 'naoh', amount: (base * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
      inputs.push({ speciesId: 'hcl', amount: (acid * 1000) / 1, unit: 'mL', concentrationM: 1 });
    } else if (liqRx === 'naoh-h2so4') {
      inputs.push({ speciesId: 'naoh', amount: (base * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
      inputs.push({ speciesId: 'h2so4', amount: (acid * 1000) / 2, unit: 'mL', concentrationM: 1 });
    } else if (liqRx === 'naoh-cuso4') {
      inputs.push({ speciesId: 'naoh', amount: (base * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
      inputs.push({ speciesId: 'cuso4', amount: (cu * 1000) / 0.69, unit: 'mL', concentrationM: 0.69 });
    } else if (liqRx === 'hno3-naoh') {
      // R20: acid HNO₃ là sản phẩm của R13 (theo dõi RIÊNG bằng
      // phHno3Mmol) + NaOH 0,1 M. Dùng phAcidMmol làm dự phòng cho
      // trạng thái cũ chưa tách HNO₃.
      const hno3AcidMmol = st.phHno3Mmol ?? (st.phAcidMmol ?? 0);
      inputs.push({ speciesId: 'hno3', amount: hno3AcidMmol / 1, unit: 'mL', concentrationM: 1 });
      inputs.push({ speciesId: 'naoh', amount: (base * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
    } else if (liqRx === 'fecl3-naoh') {
      // R21: FeCl₃ theo dõi bằng vesselDissolvedMmol (nồng độ thay đổi
      // theo lượng phun nước — không có "nồng độ lọ" cố định) nên nhập
      // bằng mol; NaOH 0,1 M như thường.
      const fecl3Mmol = st.vesselDissolvedMmol?.['fecl3'] ?? 0;
      inputs.push({ speciesId: 'fecl3', amount: fecl3Mmol / 1000, unit: 'mol' });
      inputs.push({ speciesId: 'naoh', amount: (base * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
    } else if (liqRx === 'naoh-br2') {
      // R12 (tái sử dụng): Br₂ theo dõi bằng phBr2Mmol — nồng độ nước
      // bromine bão hòa 0,21 M (EQ_PER_ML); NaOH 0,1 M.
      const br2 = (st.phBr2Mmol ?? 0) / 1000;
      inputs.push({ speciesId: 'naoh', amount: (base * 1000) / 0.1, unit: 'mL', concentrationM: 0.1 });
      inputs.push({ speciesId: 'br2', amount: (br2 * 1000) / 0.21, unit: 'mL', concentrationM: 0.21 });
    } else if (
      liqRx === 'naoh-cuno32' ||
      liqRx === 'naoh-feno32' ||
      liqRx === 'naoh-feno33' ||
      liqRx === 'naoh-znno32'
    ) {
      const saltId =
        liqRx === 'naoh-cuno32'
          ? 'cu-no3-2'
          : liqRx === 'naoh-feno32'
            ? 'fe-no3-2'
            : liqRx === 'naoh-feno33'
              ? 'fe-no3-3'
              : 'zn-no3-2';
      const saltMmol =
        st.vesselDissolvedMmol?.[saltId] ??
        (saltId === 'cu-no3-2' ? (st.phCuMmol ?? 0) : totalVolumeMl * 0.1);
      inputs.push({ speciesId: 'naoh', amount: base, unit: 'mol' });
      inputs.push({ speciesId: saltId, amount: saltMmol / 1000, unit: 'mol' });
    } else {
      return null;
    }
    if (inputs.some((i) => i.amount <= 0)) return null;
    const solution = solveStoichiometry(liqRx, inputs);
    // pH tính trên TỔNG H⁺ còn trong bình (gồm H⁺ khán giả từ mẻ
    // trước — VD: HNO₃ cũ sau R13 vừa đủ).
    const ph = computePostReactionPh(
      solution,
      totalVolumeMl,
      spectatorAcidMmol(st, inputs) / 1000,
    );
    return { reactionId: liqRx, solution, ph, totalVolumeMl };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Dữ liệu cho thẻ kết quả — 4 bước tính (mục 7)                       */
/* ------------------------------------------------------------------ */

export interface StoichCardData {
  /** "Chất đã cho vào: Zn 5,0 g · HCl 1 M × 30 mL" */
  inputLine: string;
  /** Bước 1 — Đổi ra mol. */
  step1Lines: string[];
  /** Bước 2 — Tìm chất hết / chất dư. */
  step2Line: string;
  /** Bước 3 — Sản phẩm (tính theo chất hết). */
  step3Lines: string[];
  /** Bước 4 — Chất dư. */
  step4Lines: string[];
  /** "Dung dịch sau: ZnCl₂ — pH ≈ 5 (Zn²⁺ thủy phân)" */
  phLine: string;
  /** "Quỳ tím: quỳ xanh → tím đỏ · quỳ đỏ → tím đỏ" */
  litmusLine: string;
  /** Gợi ý dạy học: chất dư không làm thêm sản phẩm / vừa đủ /
   *  bằng nhau theo gam ≠ vừa đủ. */
  hints: string[];
  /** Chưa đủ chất để phản ứng (lượng = 0 / thiếu một chất). */
  insufficientNote: string | null;
}

function speciesLabel(def: StoichReactionDef, id: string): string {
  const sp =
    def.reactants.find((r) => r.id === id) ??
    def.products.find((p) => p.id === id);
  return sp ? sp.inputLabel ?? sp.formula : id;
}

function inputAmountLabel(def: StoichReactionDef, inp: StoichInputAmount): string {
  const sp =
    def.reactants.find((r) => r.id === inp.speciesId) ??
    def.products.find((p) => p.id === inp.speciesId);
  const label = sp?.inputLabel ?? sp?.formula ?? inp.speciesId;
  if (inp.unit === 'g') return `${label} ${formatGrams(inp.amount)}`;
  if (inp.unit === 'mL') return `${label} × ${formatMl(inp.amount)}`;
  return `${label} ${formatMoles(inp.amount)}`;
}

export function buildStoichCardData(
  result: VesselStoichResult,
): StoichCardData {
  const { solution, ph, totalVolumeMl } = result;
  const def = STOICH_REACTIONS[solution.reactionId];
  const hints: string[] = [];

  const inputLine = `Chất đã cho vào: ${solution.inputs
    .map((i) => inputAmountLabel(def, i))
    .join(' · ')}`;

  const step1Lines = solution.inputs.map((inp) => {
    const sp =
      def.reactants.find((r) => r.id === inp.speciesId) ??
      def.products.find((p) => p.id === inp.speciesId);
    const n = solution.inputMoles[inp.speciesId] ?? 0;
    if (inp.unit === 'g') {
      return `n(${sp?.formula ?? inp.speciesId}) = ${inp.amount.toFixed(1).replace('.', ',')} / ${sp?.molarMass ?? '?'} = ${formatMoles(n)}`;
    }
    if (inp.unit === 'mL') {
      if (sp?.phase === 'gas') {
        return `n(${sp?.formula ?? inp.speciesId}) = ${formatMl(inp.amount)} / 24,79 L/mol = ${formatMoles(n)}`;
      }
      const c = inp.concentrationM ?? SOLUTION_MOLARITY_M[inp.speciesId] ?? 0;
      return `n(${sp?.formula ?? inp.speciesId}) = ${c.toString().replace('.', ',')} × ${(inp.amount / 1000).toFixed(3).replace('.', ',')} = ${formatMoles(n)}`;
    }
    return `n(${sp?.formula ?? inp.speciesId}) = ${formatMoles(n)}`;
  });

  let step2Line = '';
  let step3Lines: string[] = [];
  let step4Lines: string[] = [];
  let insufficientNote: string | null = null;

  if (solution.insufficient) {
    const missing = def.reactants
      .filter((r) => r.coefficient > 0)
      .filter((r) => (solution.inputMoles[r.id] ?? 0) <= 0)
      .map((r) => speciesLabel(def, r.id));
    insufficientNote = `Chưa đủ chất để phản ứng — hãy cho thêm ${missing.join(' và ')}.`;
    step2Line = 'Chưa tính được chất hết / chất dư vì thiếu một chất.';
  } else if (def.kind === 'dissolution') {
    const solidReactant =
      def.reactants.find((r) => r.phase === 'solid') ?? def.reactants[0];
    const n = solution.reactedMoles[solidReactant.id] ?? 0;
    const volumeL = Math.max(0.001, totalVolumeMl / 1000);
    const conc = n / volumeL;
    step2Line = `${solidReactant.formula} tan hết trong nước — không có chất hết theo tỉ lệ mol (nước là dung môi).`;
    step3Lines =
      solidReactant.id === 'naoh'
        ? [
            `[OH⁻] = ${formatMoles(n)} / ${formatMl(totalVolumeMl)} = ${conc.toFixed(2).replace('.', ',')} M`,
          ]
        : [
            `n(${solidReactant.formula} tan) = ${formatMoles(n)} — nồng độ ≈ ${conc.toFixed(2).replace('.', ',')} M trong ${formatMl(totalVolumeMl)} nước.`,
          ];
    step4Lines = [`Không có chất dư — toàn bộ ${solidReactant.formula} đã tan.`];
  } else if (solution.reactionId === 'fe-agno3') {
    const nFe = solution.inputMoles['fe'] ?? 0;
    const nAg = solution.inputMoles['agno3'] ?? 0;
    const k = nFe > 0 ? nAg / nFe : 0;
    const kStr = k.toFixed(2).replace('.', ',');
    if (solution.isExact && k < 2.5) {
      step2Line = `k = n(AgNO₃)/n(Fe) = ${kStr} (= 2)  →  Vừa đủ tạo muối Fe(NO₃)₂, Fe và AgNO₃ cùng hết.`;
      hints.push('Vừa đủ theo tỉ lệ 1 : 2 — thu được dung dịch Fe(NO₃)₂ xanh lục nhạt và kết tủa Ag↓.');
    } else if (k < 2) {
      step2Line = `k = n(AgNO₃)/n(Fe) = ${kStr} < 2  →  AgNO₃ thiếu (hết trước), Fe còn dư → chỉ tạo muối Fe(NO₃)₂.`;
    } else if (!solution.isExact && k < 3) {
      step2Line = `k = n(AgNO₃)/n(Fe) = ${kStr} (2 < k < 3)  →  Fe tan hết; tạo hỗn hợp Fe(NO₃)₂ và Fe(NO₃)₃ theo 2 giai đoạn.`;
      hints.push('Tỉ lệ trung gian 2 < k < 3: AgNO₃ còn lại sau giai đoạn 1 oxi hóa một phần Fe(NO₃)₂ lên Fe(NO₃)₃.');
    } else if (solution.isExact) {
      step2Line = `k = n(AgNO₃)/n(Fe) = ${kStr} (= 3)  →  Vừa đủ oxi hóa hoàn toàn Fe lên Fe(NO₃)₃.`;
      hints.push('Xảy ra 2 giai đoạn liên tiếp; Fe tan hoàn toàn tạo dung dịch Fe(NO₃)₃ màu vàng nâu.');
    } else {
      step2Line = `k = n(AgNO₃)/n(Fe) = ${kStr} > 3  →  Fe hết trước, AgNO₃ dư → oxi hóa hoàn toàn lên Fe(NO₃)₃.`;
      hints.push('Do AgNO₃ dư có tính oxi hóa mạnh nên tiếp tục oxi hóa Fe(NO₃)₂ thành Fe(NO₃)₃.');
    }
    step3Lines = Object.entries(solution.products).map(([id, amt]) => {
      const sp =
        def.products.find((p) => p.id === id) ??
        def.reactants.find((r) => r.id === id);
      const formula = sp?.formula ?? id;
      return `m(${formula}) = ${formatMoles(amt.moles).replace(' mol', '')} × ${sp?.molarMass ?? '?'} = ${formatGrams(amt.grams)}`;
    });
    step4Lines = Object.entries(solution.excess)
      .filter(([, amt]) => amt.moles > 0.00005)
      .map(([id, amt]) => {
        const sp = def.reactants.find((r) => r.id === id);
        const formula = sp?.formula ?? id;
        const initial = solution.inputMoles[id] ?? 0;
        const reacted = solution.reactedMoles[id] ?? 0;
        const initialG = initial * (sp?.molarMass ?? 0);
        const reactedG = reacted * (sp?.molarMass ?? 0);
        return `m(${formula}) dư = ${formatGrams(initialG)} − ${formatGrams(reactedG)} = ${formatGrams(amt.grams)}`;
      });
    if (step4Lines.length === 0) {
      step4Lines = ['Không còn chất dư (Fe và AgNO₃ đều phản ứng hết).'];
    }
  } else if (solution.reactionId === 'fe-br2') {
    const nFe = solution.inputMoles['fe'] ?? 0;
    const nBr2 = solution.inputMoles['br2'] ?? 0;
    const k = nFe > 0 ? nBr2 / nFe : 0;
    const kStr = k.toFixed(2).replace('.', ',');
    if (solution.isExact && k < 1.25) {
      step2Line = `k = n(Br₂)/n(Fe) = ${kStr} (= 1)  →  Vừa đủ tạo FeBr₂, Fe và Br₂ cùng hết.`;
      hints.push('Tỉ lệ 1 : 1 tạo dung dịch FeBr₂ xanh lục nhạt, dung dịch bromine mất màu nâu đỏ.');
    } else if (k < 1) {
      step2Line = `k = n(Br₂)/n(Fe) = ${kStr} < 1  →  Br₂ hết, Fe dư → chỉ tạo muối FeBr₂ (dung dịch xanh lục nhạt).`;
      hints.push('Fe dư khử Fe³⁺ về Fe²⁺ (FeBr₂), nước bromine mất màu nâu đỏ hoàn toàn.');
    } else if (!solution.isExact && k < 1.5) {
      step2Line = `k = n(Br₂)/n(Fe) = ${kStr} (1 < k < 1,5)  →  Fe tan hết; tạo hỗn hợp FeBr₂ và FeBr₃.`;
    } else if (solution.isExact) {
      step2Line = `k = n(Br₂)/n(Fe) = ${kStr} (= 1,5)  →  Vừa đủ tạo muối FeBr₃ (màu vàng nâu).`;
    } else {
      step2Line = `k = n(Br₂)/n(Fe) = ${kStr} > 1,5  →  Fe hết, Br₂ dư → tạo FeBr₃ màu vàng nâu (còn ánh nâu đỏ của Br₂ dư).`;
    }
    step3Lines = Object.entries(solution.products).map(([id, amt]) => {
      const sp = def.products.find((p) => p.id === id);
      const formula = sp?.formula ?? id;
      return `m(${formula}) = ${formatMoles(amt.moles).replace(' mol', '')} × ${sp?.molarMass ?? '?'} = ${formatGrams(amt.grams)}`;
    });
    step4Lines = Object.entries(solution.excess)
      .filter(([, amt]) => amt.moles > 0.00005)
      .map(([id, amt]) => {
        const sp = def.reactants.find((r) => r.id === id);
        const formula = sp?.formula ?? id;
        const initial = solution.inputMoles[id] ?? 0;
        const reacted = solution.reactedMoles[id] ?? 0;
        return `m(${formula}) dư = ${formatGrams(initial * (sp?.molarMass ?? 0))} − ${formatGrams(reacted * (sp?.molarMass ?? 0))} = ${formatGrams(amt.grams)}`;
      });
    if (step4Lines.length === 0) {
      step4Lines = ['Không còn chất dư (Fe và Br₂ đều phản ứng hết).'];
    }
  } else if (solution.reactionId === 'fe-h2so4-conc') {
    const nFe = solution.inputMoles['fe'] ?? 0;
    const nAcid = solution.inputMoles['h2so4'] ?? 0;
    const k = nFe > 0 ? nAcid / nFe : 0;
    const kStr = k.toFixed(2).replace('.', ',');
    if (solution.isExact && k < 2.5) {
      step2Line = `k = n(H₂SO₄)/n(Fe) = ${kStr} (= 2)  →  Vừa đủ tạo FeSO₄ + SO₂↑ + H₂O.`;
      hints.push('Khi Fe dư so với lượng H₂SO₄ đặc, sản phẩm tạo thành là muối sắt(II) FeSO₄ xanh lục nhạt.');
    } else if (k < 2) {
      step2Line = `k = n(H₂SO₄)/n(Fe) = ${kStr} < 2  →  H₂SO₄ hết trước, Fe dư → tạo FeSO₄ xanh lục nhạt + SO₂↑.`;
    } else if (!solution.isExact && k < 3) {
      step2Line = `k = n(H₂SO₄)/n(Fe) = ${kStr} (2 < k < 3)  →  Fe tan hết; tạo hỗn hợp Fe₂(SO₄)₃ và FeSO₄ + SO₂↑.`;
    } else if (solution.isExact) {
      step2Line = `k = n(H₂SO₄)/n(Fe) = ${kStr} (= 3)  →  Vừa đủ oxi hóa Fe lên Fe₂(SO₄)₃ (vàng nâu) + SO₂↑.`;
    } else {
      step2Line = `k = n(H₂SO₄)/n(Fe) = ${kStr} > 3  →  Fe hết, H₂SO₄ đặc dư → tạo Fe₂(SO₄)₃ vàng nâu + SO₂↑.`;
    }
    step3Lines = Object.entries(solution.products).map(([id, amt]) => {
      const sp = def.products.find((p) => p.id === id);
      const formula = sp?.formula ?? id;
      if (sp?.phase === 'gas') {
        return `n(${formula}) = ${formatMoles(amt.moles)}  →  V(${formula}) = ${formatMoles(amt.moles).replace(' mol', '')} × 24,79 = ${formatMl(amt.ml ?? 0)} (25 °C, 1 bar)`;
      }
      return `m(${formula}) = ${formatMoles(amt.moles).replace(' mol', '')} × ${sp?.molarMass ?? '?'} = ${formatGrams(amt.grams)}`;
    });
    step4Lines = Object.entries(solution.excess)
      .filter(([, amt]) => amt.moles > 0.00005)
      .map(([id, amt]) => {
        const sp = def.reactants.find((r) => r.id === id);
        const formula = sp?.formula ?? id;
        const initial = solution.inputMoles[id] ?? 0;
        const reacted = solution.reactedMoles[id] ?? 0;
        return `m(${formula}) dư = ${formatGrams(initial * (sp?.molarMass ?? 0))} − ${formatGrams(reacted * (sp?.molarMass ?? 0))} = ${formatGrams(amt.grams)}`;
      });
    if (step4Lines.length === 0) {
      step4Lines = ['Không còn chất dư (Fe và H₂SO₄ đều phản ứng hết).'];
    }
  } else {
    const ratios = def.reactants
      .filter((r) => r.coefficient > 0)
      .map((r) => ({
        id: r.id,
        formula: r.formula,
        coeff: r.coefficient,
        ratio: (solution.inputMoles[r.id] ?? 0) / r.coefficient,
      }));
    const cmp =
      ratios.length === 2
        ? ratios[0].ratio > ratios[1].ratio
          ? '>'
          : ratios[0].ratio < ratios[1].ratio
            ? '<'
            : '='
        : '';
    const ratioText = ratios
      .map(
        (r) =>
          `n(${r.formula})/${r.coeff} = ${r.ratio.toFixed(4).replace('.', ',')}`,
      )
      .join(`  ${cmp}  `);
    if (ratios.length === 1) {
      step2Line = `Phản ứng phân hủy: lượng tham gia ${ratios[0].formula} = ${formatMoles(solution.inputMoles[ratios[0].id] ?? 0)}.`;
    } else if (solution.isExact) {
      step2Line = `${ratioText}  →  Vừa đủ — hai chất cùng hết, không còn dư.`;
      hints.push('Vừa đủ — hai chất cùng hết, không còn dư chất nào.');
    } else {
      const limiting = def.reactants.find((r) => r.id === solution.limitingId);
      const limitingFormula = limiting?.formula ?? solution.limitingId ?? '';
      step2Line = `${ratioText}  →  ${limitingFormula} hết, chất còn lại dư.`;
    }
    step3Lines = Object.entries(solution.products).map(([id, amt]) => {
      const sp =
        def.products.find((p) => p.id === id) ??
        def.reactants.find((r) => r.id === id);
      const formula = sp?.formula ?? id;
      if (sp?.phase === 'gas') {
        return `n(${formula}) = ${formatMoles(amt.moles)}  →  V(${formula}) = ${formatMoles(amt.moles).replace(' mol', '')} × 24,79 = ${formatMl(amt.ml ?? 0)} (25 °C, 1 bar)`;
      }
      return `m(${formula}) = ${formatMoles(amt.moles).replace(' mol', '')} × ${sp?.molarMass ?? '?'} = ${formatGrams(amt.grams)}`;
    });
    step4Lines = Object.entries(solution.excess)
      .filter(([, amt]) => amt.moles > 0.00005)
      .map(([id, amt]) => {
        const sp = def.reactants.find((r) => r.id === id);
        const formula = sp?.formula ?? id;
        const initial = solution.inputMoles[id] ?? 0;
        const reacted = solution.reactedMoles[id] ?? 0;
        const initialG = initial * (sp?.molarMass ?? 0);
        const reactedG = reacted * (sp?.molarMass ?? 0);
        if (sp?.phase === 'gas') {
          return `V(${formula}) dư = ${formatMl(amt.ml ?? 0)}`;
        }
        return `m(${formula}) dư = ${formatGrams(initialG)} − ${formatGrams(reactedG)} = ${formatGrams(amt.grams)}`;
      });
    if (step4Lines.length === 0) {
      step4Lines = ['Không còn chất dư.'];
    }
    // Gợi ý: chất dư gấp nhiều lần không làm thêm sản phẩm.
    const limitingId = solution.limitingId;
    if (!solution.isExact && limitingId) {
      const other = def.reactants.find(
        (r) => r.coefficient > 0 && r.id !== limitingId,
      );
      if (other) {
        const excessAmt = solution.excess[other.id];
        const inputAmt = solution.inputMoles[other.id] ?? 0;
        if (excessAmt && inputAmt > 0 && excessAmt.moles / inputAmt > 0.5) {
          const exactMass =
            ((solution.inputMoles[limitingId] ?? 0) /
              (def.reactants.find((r) => r.id === limitingId)?.coefficient ?? 1)) *
            other.coefficient *
            other.molarMass;
          hints.push(
            `Cho thêm ${other.formula} không làm thêm được sản phẩm vì ${def.reactants.find((r) => r.id === limitingId)?.formula ?? ''} đã hết — lần sau chỉ cần ${formatGrams(exactMass)} ${other.formula} cho lượng này.`,
          );
        }
      }
    }
    // Cảnh báo: bằng nhau theo gam nhưng không vừa đủ theo mol.
    const gInputs = solution.inputs.filter((i) => i.unit === 'g');
    if (
      gInputs.length === 2 &&
      Math.abs(gInputs[0].amount - gInputs[1].amount) < 0.001 &&
      !solution.isExact
    ) {
      const r0 = def.reactants.find((r) => r.id === gInputs[0].speciesId);
      const r1 = def.reactants.find((r) => r.id === gInputs[1].speciesId);
      if (r0 && r1) {
        const n0 = solution.inputMoles[r0.id] ?? 0;
        const n1 = solution.inputMoles[r1.id] ?? 0;
        hints.push(
          `${formatGrams(gInputs[0].amount)} + ${formatGrams(gInputs[1].amount)} chưa phải vừa đủ — tỉ lệ mol mới quyết định (${r0.formula} : ${r1.formula} = 1 : ${(n1 / Math.max(1e-9, n0)).toFixed(2).replace('.', ',')}).`,
        );
      }
    }
  }

  const phLine = ph.testable
    ? `Dung dịch sau: ${phExplanationProduct(def, solution)} — ${formatPhLabel(ph.phDisplay, ph.ph)}${ph.ph !== ph.phDisplay ? ` (lý thuyết ${ph.ph < 1 ? 'pH ≈ 1' : ph.ph > 14 ? 'pH ≈ 14' : `pH ≈ ${formatPhApprox(ph.ph)}`})` : ''} · ${ph.explanation}`
    : `Dung dịch sau: ${ph.explanation}`;

  let litmusLine: string;
  if (!ph.testable) {
    litmusLine =
      'Quỳ tím: không thử được — phản ứng khô/khí, cần dung dịch nước (hòa tan sản phẩm vào nước rồi thử).';
  } else {
    const blue = litmusColorForPh(ph.ph, 'blue', ph.bleaching);
    const red = litmusColorForPh(ph.ph, 'red', ph.bleaching);
    litmusLine = ph.bleaching
      ? 'Quỳ tím: cả hai quỳ nhạt dần → trắng ngà (Br₂ dư tẩy màu).'
      : `Quỳ tím: quỳ xanh → ${litmusStateVi(blue.state)} · quỳ đỏ → ${litmusStateVi(red.state)}`;
  }

  return {
    inputLine,
    step1Lines,
    step2Line,
    step3Lines,
    step4Lines,
    phLine,
    litmusLine,
    hints,
    insufficientNote,
  };
}

function litmusStateVi(state: LitmusColorState): string {
  switch (state) {
    case 'red':
      return 'đỏ';
    case 'blue':
      return 'xanh';
    case 'purple':
      return 'tím';
    case 'bleached':
      return 'trắng ngà';
    default:
      return 'tím';
  }
}

function phExplanationProduct(
  def: StoichReactionDef,
  solution: StoichSolution,
): string {
  const main = def.products
    .filter(
      (p) =>
        (p.phase === 'aqueous' || p.phase === 'solid') &&
        (solution.products[p.id]?.moles ?? 0) > 1e-6,
    )
    .map((p) => p.formula)
    .join(' + ');
  if (solution.insufficient) return 'chưa có sản phẩm';
  return main || def.equation;
}
