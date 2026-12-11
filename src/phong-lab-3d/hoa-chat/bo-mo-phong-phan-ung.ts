/**
 * reactionSimulator.ts — Mô phỏng 12 phản ứng trong ống nghiệm / bình chứa
 * của OpenLab 3D (Vy OpenLab 3D).
 *
 * Module thuần logic (không import three.js): quyết định phản ứng nào xảy ra
 * từ chất rắn + chất lỏng trong bình + có đang đun nóng hay không, và mô tả
 * hiện tượng quan sát được để cả App (state), thẻ Kết Quả (React) và
 * viewport 3D (bọt khí, đổi màu, khói, chớp sáng) dùng chung một nguồn.
 *
 * NGUỒN DỮ LIỆU: các phương trình đã có sẵn trong hoachatData.ts
 * (Zn+2HCl, CaCO3+2HCl, Zn+CuSO4) + đặc tả Tran duyệt ngày 2026-12-02
 * (Zn+Br2, Zn+S khi đun nóng) + lọ H₂SO₄ 1 M (Zn+H₂SO₄, CaCO₃+H₂SO₄)
 * + lọ NaOH rắn 500 g (NaOH+H₂O/CuSO₄/HCl/H₂SO₄/Br₂). KHÔNG bịa thêm
 * phản ứng.
 *
 * CÁC CẶP KHÁC ĐÃ KIỂM TRA trong hoachatData.ts nhưng KHÔNG bổ sung vì
 * thiếu chất hoặc thiếu điều kiện trong dự án:
 *  - Fe + CuSO4 → FeSO4 + Cu: không có lọ Fe trong dự án (chỉ có 6 lọ
 *    Zn, S, CaCO3, CuSO4, Br2, HCl) nên không thể thực hiện.
 *  - CaCO3 —(t°)→ CaO + CO2: cần ~900 °C; đèn cồn trong app chỉ ~100 °C
 *    nên không thể nhiệt phân đá vôi trong ống nghiệm.
 *  - S + O2 —(t°)→ SO2, Br2 + KI, Br2 + alkene: cần O2 / KI / alkene,
 *    đều không có trong dự án.
 *  - NaOH (rắn) + AgNO3 → Ag2O↓ nâu đen (AgOH không bền): ĐÃ BỔ SUNG
 *    (R22 — Tran quyết 2026-12-03 23:21: làm luôn, sát thực tế, đúng
 *    tính chất hóa học; mesh kết tủa nâu Ag2O trong HoachatBottles3D).
 */

export type TubeReactionId =
  | 'none'
  | 'zn-hcl'
  | 'zn-h2so4'
  | 'caco3-hcl'
  | 'caco3-h2so4'
  | 'zn-cuso4'
  | 'zn-br2'
  | 'zn-s-heated'
  | 'naoh-water'
  | 'naoh-cuso4'
  | 'naoh-hcl'
  | 'naoh-h2so4'
  | 'naoh-br2'
  | 'naoh-br2-heated'
  | 'naoh-agno3'
  | 'cu-agno3'
  | 'fe-agno3'
  | 'zn-agno3'
  | 'fe-s-heated'
  | 'cu-s-heated'
  | 's-o2'
  | 'p-o2-air'
  | 'cu-o2'
  | 'fe-o2'
  | 'zn-o2'
  | 'caco3-heated'
  | 'agno3-heated'
  | 'fe-hcl'
  | 'fe-h2so4'
  | 'fe-cuso4'
  | 'fe-br2'
  | 'cu-br2'
  | 'p-br2'
  | 's-br2-heated'
  | 'zn-naoh-aq'
  | 's-naoh-heated'
  | 'cu-h2so4-conc'
  | 'fe-h2so4-conc'
  | 'zn-h2so4-conc'
  | 's-h2so4-conc'
  | 'p-h2so4-conc'
  | 'naoh-hno3'
  | 'naoh-fecl3'
  | 'naoh-cuno32'
  | 'naoh-feno32'
  | 'naoh-feno33'
  | 'naoh-znno32'
  | 'nacl-water'
  | 'fecl3-water';

export type TubeSolidId =
  | 'zn'
  | 's'
  | 'caco3'
  | 'naoh'
  | 'p'
  | 'cu'
  | 'fe'
  | 'ag'
  | 'agcl'
  | 'agbr'
  | 'ag2so4'
  | 'cuoh2'
  | 'caso4'
  | 'zns'
  | 'nacl'
  | 'fecl3'
  | 'feoh3'
  | 'cuo'
  | 'fes'
  | 'cus'
  | 'fe3o4'
  | 'fe2o3'
  | 'zno'
  | 'cao'
  | 'p2o5'
  | 'feoh2'
  | 'znoh2'
  | 'ag2o'
  | 'ag2s'
  | 'caso3'
  | 'caco3-ppt'
  | 's-precip'
  | 'none';
export type TubeLiquidId =
  | 'water'
  | 'hcl'
  | 'h2so4'
  | 'cuso4'
  | 'br2'
  | 'agno3'
  | 'naoh'
  | 'cu-no3-2'
  | 'fe-no3-2'
  | 'fe-no3-3'
  | 'hno3'
  | 'fecl3'
  | 'h3po4'
  | 'zn-no3-2'
  | 'feso4'
  | 'fecl2'
  | 'febr3'
  | 'fe2-so4-3'
  | 'cubr2'
  | 'febr2'
  | 'hbr'
  | 'hbro'
  | 'nabro3'
  | 'cucl2'
  | 'cacl2'
  | 'ca-oh-2'
  | 'ca-hco3-2'
  | 'na2s'
  | 'na2so3'
  | 'nahso3'
  | 'na2co3'
  | 'nahco3'
  | 'na2so4'
  | 'nano3'
  | 'nabr'
  | 'nabro'
  | 'nacl'
  | 'zncl2'
  | 'znso4'
  | 'znbr2'
  | 'na2-zn-oh4'
  | 'nano2'
  | undefined;

export interface TubeReactionSpec {
  id: Exclude<TubeReactionId, 'none'>;
  /** Phương trình cân bằng, dùng ký tự chỉ số dưới Unicode để hiển thị. */
  equation: string;
  /** Tên gọi ngắn gọn, tiếng Việt. */
  nameVi: string;
  /** Hiện tượng quan sát được, tiếng Việt. */
  observations: string[];
  /** 'tỏa nhiệt' | 'thu nhiệt' | 'không đổi rõ rệt' */
  thermal: 'tỏa nhiệt' | 'thu nhiệt' | 'không đổi rõ rệt';
  tempStartC: number;
  tempEndC: number;
  /** Loại bọt khí sinh ra. */
  gas: 'none' | 'h2' | 'co2' | 'so2' | 'no2';
  /** Cảnh báo khí độc nếu phản ứng sinh khí độc (SO2, NO2). */
  toxicGas?: 'SO2' | 'NO2';
  /** Tốc độ sủi bọt tương đối (1 = vừa, >1 = mạnh hơn). */
  bubbleRate: number;
  /** Thời gian mô phỏng một lần phản ứng (giây). */
  durationSec: number;
  /** Màu dung dịch lúc bắt đầu → lúc kết thúc (hex). */
  liquidFromHex: number;
  liquidToHex: number;
  /** Chất rắn cuối cùng còn lại trong bình. */
  solidEnd:
    | 'zn-nho-dan'
    | 'tan-het'
    | 'dong-do-bam-day'
    | 'zns-trang-xam'
    | 'caso4-trang-duc'
    | 'ag2o-nau-den'
    | 'bac-trang-bam-day'
    | 'fes-den-xam'
    | 'cus-den'
    | 'cuo-den'
    | 'fe3o4-nau-den'
    | 'zno-trang'
    | 'cao-trang-xop'
    | 'p2o5-trang'
    | 'feoh2-xanh-luc'
    | 'feoh3-nau-do'
    | 'znoh2-trang'
    | 'khong-doi';
  /** Lớp bọt trắng mỏng trên mặt thoáng (CaCO3 + HCl). */
  foam: boolean;
  /** Bùng cháy sáng chói + pointLight lóe sáng (Zn + S, P + O2, Fe + O2). */
  flash: boolean;
  /** Khói trắng dày/nhẹ bay lên miệng ống (Zn + S, P + O2, Zn + O2). */
  smoke: boolean;
  /** Chỉ xảy ra khi đun nóng trên đèn cồn đang cháy. */
  requiresHeating: boolean;
  /** Màu ngọn lửa đặc trưng khi đốt (VD: S + O2 cháy ngọn lửa xanh nhạt). */
  flameColorHex?: number;
  /** Phản ứng tỏa nhiệt duy trì phát sáng đỏ rực sau khi tắt đèn cồn (Fe + S). */
  exothermicGlow?: boolean;
  /** Ghi chú hiển thị bổ sung (VD: CaCO3 cần ~900 °C). */
  note?: string;
}

export const TUBE_REACTIONS: Record<Exclude<TubeReactionId, 'none'>, TubeReactionSpec> = {
  'zn-hcl': {
    id: 'zn-hcl',
    equation: 'Zn + 2HCl → ZnCl₂ + H₂↑',
    nameVi: 'Kẽm tác dụng với dung dịch hydrochloric acid',
    observations: [
      'Viên kẽm xám bạc nhỏ dần rồi tan hết',
      'Sủi nhiều bọt khí không màu (H₂) từ bề mặt kẽm',
      'Dung dịch vẫn trong suốt, không màu',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 34,
    gas: 'h2',
    bubbleRate: 1,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'zn-h2so4': {
    id: 'zn-h2so4',
    equation: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑',
    nameVi: 'Kẽm tác dụng với dung dịch sulfuric acid loãng',
    observations: [
      'Viên kẽm xám bạc nhỏ dần rồi tan hết',
      'Sủi nhiều bọt khí không màu (H₂) liên tục từ bề mặt kẽm',
      'Dung dịch vẫn trong suốt, không màu',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 35,
    gas: 'h2',
    bubbleRate: 1,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'caco3-h2so4': {
    id: 'caco3-h2so4',
    equation: 'CaCO₃ + H₂SO₄ → CaSO₄↓ + CO₂↑ + H₂O',
    nameVi: 'Calcium carbonate tác dụng với dung dịch sulfuric acid loãng',
    observations: [
      'Ban đầu sủi bọt khí không màu (CO₂) từ bề mặt đá vôi CaCO₃',
      'Chỉ sau một lúc phản ứng chậm dần rồi dừng hẳn do lớp kết tủa trắng ít tan CaSO₄ bám chặt bao bọc bề mặt đá vôi ngăn acid tiếp xúc',
      'Dung dịch phía trên trong suốt, không màu',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 27,
    gas: 'co2',
    bubbleRate: 1.55,
    durationSec: 6,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'caso4-trang-duc',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'caco3-hcl': {
    id: 'caco3-hcl',
    equation: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑',
    nameVi: 'Calcium carbonate tác dụng với dung dịch hydrochloric acid',
    observations: [
      'Bột trắng tan nhanh',
      'Sủi bọt khí CO₂ rất mạnh',
      'Lớp bọt trắng mỏng nổi trên mặt thoáng rồi tan dần',
      'Dung dịch trong suốt, không màu',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 27,
    gas: 'co2',
    bubbleRate: 1.55,
    durationSec: 6,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: true,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'zn-cuso4': {
    id: 'zn-cuso4',
    equation: 'Zn + CuSO₄ → ZnSO₄ + Cu↓',
    nameVi: 'Kẽm đẩy đồng ra khỏi dung dịch copper(II) sulfate',
    observations: [
      'Lớp kim loại màu đỏ nâu (Cu) bám lên viên kẽm và ít vụn Cu lắng đáy ống',
      'Dung dịch xanh lam (CuSO₄) nhạt dần thành không màu (ZnSO₄)',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 10,
    liquidFromHex: 0x1e88e5,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'dong-do-bam-day',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'zn-br2': {
    id: 'zn-br2',
    equation: 'Zn + Br₂ → ZnBr₂',
    nameVi: 'Kẽm tác dụng với dung dịch bromine',
    observations: [
      'Viên kẽm tan dần',
      'Dung dịch bromine nâu đỏ nhạt dần thành không màu, tỏa nhiệt nhẹ',
      'Không sủi bọt khí',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 30,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 8,
    liquidFromHex: 0xb7410e,
    liquidToHex: 0xf8fafc,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'zn-s-heated': {
    id: 'zn-s-heated',
    equation: 'Zn + S —(t°)→ ZnS',
    nameVi: 'Kẽm tác dụng với lưu huỳnh khi đun nóng',
    observations: [
      'Chỉ xảy ra khi đun trên đèn cồn đang cháy',
      'Hỗn hợp phản ứng mạnh, bùng sáng chói ánh sáng trắng xanh',
      'Khói trắng nhẹ bay lên miệng ống',
      'Tạo chất rắn màu trắng xám (ZnS)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 320,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 4,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'zns-trang-xam',
    foam: false,
    flash: true,
    smoke: true,
    requiresHeating: true,
  },
  'fe-s-heated': {
    id: 'fe-s-heated',
    equation: 'Fe + S —(t°)→ FeS',
    nameVi: 'Sắt tác dụng với lưu huỳnh khi đun nóng',
    observations: [
      'Chỉ xảy ra khi đun nóng hỗn hợp Fe và S trên đèn cồn',
      'Hỗn hợp nóng chảy, phản ứng tỏa nhiệt làm khối chất phát sáng đỏ rực dù đã tắt đèn cồn',
      'Thu được chất rắn màu đen xám (FeS)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 480,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 5,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'fes-den-xam',
    foam: false,
    flash: false,
    smoke: true,
    requiresHeating: true,
    exothermicGlow: true,
  },
  'cu-s-heated': {
    id: 'cu-s-heated',
    equation: 'Cu + S —(t°)→ CuS',
    nameVi: 'Đồng tác dụng với lưu huỳnh khi đun nóng',
    observations: [
      'Chỉ xảy ra khi đun nóng trên đèn cồn',
      'Lưu huỳnh nóng chảy phản ứng với đồng',
      'Bề mặt dây đồng chuyển sang phủ lớp chất rắn màu đen (CuS)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 240,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 5,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'cus-den',
    foam: false,
    flash: false,
    smoke: true,
    requiresHeating: true,
  },
  's-o2': {
    id: 's-o2',
    equation: 'S + O₂ —(t°)→ SO₂↑',
    nameVi: 'Đốt bột lưu huỳnh ngoài không khí',
    observations: [
      'Lưu huỳnh nóng chảy thành giọt sẫm rồi cháy với ngọn lửa màu xanh nhạt',
      'Sinh ra khí không màu mùi hắc (SO₂) bay lên — khí độc gây kích ứng hô hấp',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 280,
    gas: 'so2',
    toxicGas: 'SO2',
    bubbleRate: 0.9,
    durationSec: 6,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: true,
    requiresHeating: true,
    flameColorHex: 0x60a5fa,
  },
  'p-o2-air': {
    id: 'p-o2-air',
    equation: '4P + 5O₂ —(t°)→ 2P₂O₅',
    nameVi: 'Đốt bột phosphorus đỏ ngoài không khí',
    observations: [
      'Phosphorus đỏ cháy sáng rực với ánh sáng vàng trắng',
      'Tạo khói trắng dày đặc (các hạt mịn P₂O₅) bay lên và bám trắng thành bình thủy tinh',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 420,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 5,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'p2o5-trang',
    foam: false,
    flash: true,
    smoke: true,
    requiresHeating: true,
    flameColorHex: 0xfef08a,
  },
  'cu-o2': {
    id: 'cu-o2',
    equation: '2Cu + O₂ —(t°)→ 2CuO',
    nameVi: 'Đốt nóng vòng dây đồng ngoài không khí',
    observations: [
      'Dây đồng nóng đỏ trên ngọn lửa đèn cồn',
      'Bề mặt mất dần màu đỏ ánh kim, phủ một lớp oxit màu đen (CuO)',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 480,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'cuo-den',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
  },
  'fe-o2': {
    id: 'fe-o2',
    equation: '3Fe + 2O₂ —(t°)→ Fe₃O₄',
    nameVi: 'Đốt nóng thanh sắt ngoài không khí',
    observations: [
      'Thanh sắt nóng đỏ rực trên ngọn lửa đèn cồn, bề mặt xỉn dần sang màu nâu đen (Fe₃O₄)',
      'Nếu đốt ở nhiệt độ rất cao hoặc trong bình O₂ tinh khiết sẽ bắn tia lửa sáng chói',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 650,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'fe3o4-nau-den',
    foam: false,
    flash: true,
    smoke: false,
    requiresHeating: true,
  },
  'zn-o2': {
    id: 'zn-o2',
    equation: '2Zn + O₂ —(t°)→ 2ZnO',
    nameVi: 'Đốt nóng viên kẽm ngoài không khí',
    observations: [
      'Kẽm nóng chảy, cháy sáng nhẹ khi nung mạnh',
      'Bề mặt phủ lớp bột màu trắng (ZnO) kèm ít khói trắng nhẹ',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 450,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'zno-trang',
    foam: false,
    flash: false,
    smoke: true,
    requiresHeating: true,
  },
  'caco3-heated': {
    id: 'caco3-heated',
    equation: 'CaCO₃ —(t° cao)→ CaO + CO₂↑',
    nameVi: 'Nhiệt phân đá vôi / canxi cacbonat',
    observations: [
      'Phân hủy chậm thành chất rắn màu trắng xốp (CaO) và giải phóng khí không màu CO₂',
      'Lưu ý: Cần nhiệt độ rất cao (~900 °C); nếu đun bằng đèn cồn thường phản ứng xảy ra rất yếu',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 900,
    gas: 'co2',
    bubbleRate: 0.45,
    durationSec: 8,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'cao-trang-xop',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
    note: 'Cần nhiệt độ rất cao ~900 °C; nếu đun bằng đèn cồn thường phản ứng xảy ra rất yếu.',
  },
  'agno3-heated': {
    id: 'agno3-heated',
    equation: '2AgNO₃ —(t°)→ 2Ag + 2NO₂↑ + O₂↑',
    nameVi: 'Cô cạn rồi nung mạnh dung dịch bạc nitrat',
    observations: [
      'Nước bay hơi dần tạo muối trắng AgNO₃ khan',
      'Tiếp tục nung mạnh thấy khí màu nâu đỏ (NO₂ — khí độc) bay ra kèm khí O₂',
      'Để lại chất rắn màu xám bạc (Ag) dưới đáy bình',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 450,
    gas: 'no2',
    toxicGas: 'NO2',
    bubbleRate: 1.0,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'bac-trang-bam-day',
    foam: false,
    flash: false,
    smoke: true,
    requiresHeating: true,
  },
  'naoh-water': {
    id: 'naoh-water',
    equation: 'NaOH (rắn) → Na⁺ + OH⁻',
    nameVi: 'Sodium hydroxide tan trong nước (tỏa nhiệt mạnh)',
    observations: [
      'Viên NaOH trắng tan nhanh trong nước',
      'Dung dịch trong suốt, không màu',
      'Nhiệt độ ống tăng mạnh do tỏa nhiệt hòa tan',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 40,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-cuso4': {
    id: 'naoh-cuso4',
    equation: '2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄',
    nameVi: 'Sodium hydroxide tác dụng với copper(II) sulfate',
    observations: [
      'Bột NaOH hòa tan tỏa nhiệt mạnh rồi phản ứng ngay với CuSO₄',
      'Xuất hiện kết tủa keo màu xanh lam đậm (#0D47A1 — Cu(OH)₂), dung dịch nhạt màu dần (mất màu nếu NaOH dư)',
      'Nếu đun nóng tiếp: Cu(OH)₂ —(t°)→ CuO↓ + H₂O (kết tủa xanh lam chuyển dần sang màu đen)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 34,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0x1e88e5,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-hcl': {
    id: 'naoh-hcl',
    equation: 'NaOH + HCl → NaCl + H₂O',
    nameVi: 'Phản ứng trung hòa sodium hydroxide – hydrochloric acid',
    observations: [
      'Bột NaOH tan rất nhanh, phản ứng trung hòa tỏa nhiệt mạnh (nhiệt độ tăng, hơi ấm bốc nhẹ)',
      'Dung dịch vẫn trong suốt không màu, không sủi khí, không kết tủa; pH chuyển dần về ~7',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 44,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 5,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-h2so4': {
    id: 'naoh-h2so4',
    equation: '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O',
    nameVi: 'Phản ứng trung hòa sodium hydroxide – sulfuric acid',
    observations: [
      'Bột NaOH tan nhanh, phản ứng trung hòa tỏa nhiệt rất mạnh (nhiệt độ tăng, hơi ấm bốc nhẹ)',
      'Dung dịch trong suốt không màu, không sủi khí, không kết tủa; pH chuyển dần về ~7',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 48,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 5,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-br2': {
    id: 'naoh-br2',
    equation: '2NaOH + Br₂ → NaBr + NaBrO + H₂O',
    nameVi: 'Sodium hydroxide làm mất màu dung dịch bromine',
    observations: [
      'Bột NaOH tan nhanh, dung dịch bromine nâu đỏ mất màu rất nhanh thành không màu / vàng rất nhạt',
      'Phản ứng tỏa nhiệt nhẹ, không sủi bọt khí (khi đun nóng tạo 5NaBr + NaBrO₃ + 3H₂O)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 34,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xb7410e,
    liquidToHex: 0xf8fafc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-br2-heated': {
    id: 'naoh-br2-heated',
    equation: '6NaOH + 3Br₂ —(t°)→ 5NaBr + NaBrO₃ + 3H₂O',
    nameVi: 'Sodium hydroxide tác dụng với dung dịch bromine khi đun nóng',
    observations: [
      'Bột NaOH tan nhanh khi đun nóng, dung dịch bromine nâu đỏ mất màu tức thì thành trong suốt không màu',
      'Tạo hỗn hợp muối NaBr và NaBrO₃, không sủi bọt khí',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 75,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 4,
    liquidFromHex: 0xb7410e,
    liquidToHex: 0xf8fafc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-agno3': {
    id: 'naoh-agno3',
    equation: '2NaOH + 2AgNO₃ → Ag₂O↓ + 2NaNO₃ + H₂O',
    nameVi: 'Sodium hydroxide rắn tác dụng với dung dịch silver nitrate',
    observations: [
      'Xuất hiện ngay kết tủa nâu đen Ag₂O, vón nhỏ',
      'Kết tủa nâu đen lơ lửng rồi lắng xuống đáy ống',
      'AgOH chỉ là chất trung gian không bền — kết tủa thật là Ag₂O, KHÔNG phải màu trắng',
      'Viên NaOH tan hết, tỏa nhiệt do hòa tan',
      'Dung dịch phía trên trong suốt, không màu',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 40,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'ag2o-nau-den',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-hno3': {
    id: 'naoh-hno3',
    equation: 'NaOH + HNO₃ → NaNO₃ + H₂O',
    nameVi: 'Sodium hydroxide rắn trung hòa nitric acid',
    observations: [
      'Viên NaOH trắng tan nhanh, tỏa nhiệt mạnh trung hòa HNO₃',
      'Dung dịch vẫn trong suốt, không màu',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 38,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 5,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-fecl3': {
    id: 'naoh-fecl3',
    equation: '3NaOH + FeCl₃ → Fe(OH)₃↓ + 3NaCl',
    nameVi: 'Sodium hydroxide rắn tác dụng với iron(III) chloride',
    observations: [
      'Viên NaOH tan tỏa nhiệt và tạo ngay kết tủa nâu đỏ Fe(OH)₃',
      'Dung dịch nâu đỏ nhạt dần khi Fe³⁺ kết tủa hết',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 32,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0x9a3412,
    liquidToHex: 0xf8fafc,
    solidEnd: 'feoh3-nau-do',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-cuno32': {
    id: 'naoh-cuno32',
    equation: '2NaOH + Cu(NO₃)₂ → Cu(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide rắn tác dụng với copper(II) nitrate',
    observations: [
      'Viên NaOH tan tỏa nhiệt và tạo kết tủa keo xanh lam Cu(OH)₂',
      'Dung dịch xanh lam nhạt dần',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 32,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0x1e88e5,
    liquidToHex: 0xbfe4f7,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-feno32': {
    id: 'naoh-feno32',
    equation: '2NaOH + Fe(NO₃)₂ → Fe(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide rắn tác dụng với iron(II) nitrate',
    observations: [
      'Viên NaOH tan tỏa nhiệt, xuất hiện kết tủa trắng hơi xanh Fe(OH)₂',
      'Để ngoài không khí kết tủa chuyển dần sang nâu đỏ',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 32,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xa8d5ba,
    liquidToHex: 0xf8fafc,
    solidEnd: 'feoh2-xanh-luc',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-feno33': {
    id: 'naoh-feno33',
    equation: '3NaOH + Fe(NO₃)₃ → Fe(OH)₃↓ + 3NaNO₃',
    nameVi: 'Sodium hydroxide rắn tác dụng với iron(III) nitrate',
    observations: [
      'Viên NaOH tan tỏa nhiệt và tạo ngay kết tủa nâu đỏ Fe(OH)₃',
      'Dung dịch vàng nâu nhạt dần',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 32,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xc88a2b,
    liquidToHex: 0xf8fafc,
    solidEnd: 'feoh3-nau-do',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'naoh-znno32': {
    id: 'naoh-znno32',
    equation: '2NaOH + Zn(NO₃)₂ → Zn(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide rắn tác dụng với zinc nitrate',
    observations: [
      'Viên NaOH tan tỏa nhiệt và tạo kết tủa keo trắng Zn(OH)₂ (có thể tan lại khi kiềm dư)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 32,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'znoh2-trang',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'cu-agno3': {
    id: 'cu-agno3',
    equation: 'Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓',
    nameVi: 'Đồng đẩy bạc ra khỏi dung dịch silver nitrate (R14 — tái sử dụng)',
    observations: [
      'Bề mặt đồng phủ dần lớp bạc xám trắng ánh kim',
      'Dung dịch chuyển dần sang xanh lam (Cu(NO₃)₂)',
      'Lớp bạc xám bám quanh mẫu đồng và lắng nhẹ dưới đáy',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 10,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0x60a5fa,
    solidEnd: 'bac-trang-bam-day',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'fe-agno3': {
    id: 'fe-agno3',
    equation: 'Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓',
    nameVi: 'Sắt đẩy bạc ra khỏi dung dịch silver nitrate',
    observations: [
      'Lớp kim loại màu trắng bạc (Ag) ánh kim bám lên bề mặt sắt và rơi nhẹ xuống đáy',
      'Với k ≤ 2: dung dịch chuyển dần sang màu xanh lục nhạt Fe(NO₃)₂ (#A8D5BA); Fe dư nếu k < 2',
      'Với 2 < k < 3: Fe tan hết, tạo lượng lớn Ag↓ và dung dịch chuyển sang vàng xanh / vàng nhạt (hỗn hợp Fe(NO₃)₂ + Fe(NO₃)₃)',
      'Với k ≥ 3: Fe tan hoàn toàn, tạo nhiều Ag↓; dung dịch chuyển 2 nhịp từ thoáng xanh lục nhạt sang vàng nâu Fe(NO₃)₃ (#C88A2B)',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xa8d5ba,
    solidEnd: 'bac-trang-bam-day',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'zn-agno3': {
    id: 'zn-agno3',
    equation: 'Zn + 2AgNO₃ → Zn(NO₃)₂ + 2Ag↓',
    nameVi: 'Kẽm đẩy bạc ra khỏi dung dịch silver nitrate',
    observations: [
      'Viên kẽm tan dần',
      'Lớp bạc kim loại màu trắng xám ánh kim bám quanh kẽm và lắng dần xuống đáy',
      'Dung dịch vẫn trong suốt, không màu (Zn(NO₃)₂)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 28,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 8,
    liquidFromHex: 0xf8fafc,
    liquidToHex: 0xf8fafc,
    solidEnd: 'bac-trang-bam-day',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'fe-hcl': {
    id: 'fe-hcl',
    equation: 'Fe + 2HCl → FeCl₂ + H₂↑',
    nameVi: 'Sắt tác dụng với dung dịch hydrochloric acid',
    observations: [
      'Thanh sắt tan dần, sủi bọt khí không màu (H₂) đều đặn (đun nóng sủi khí mạnh hơn)',
      'Dung dịch chuyển dần sang màu xanh lục nhạt (FeCl₂)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 32,
    gas: 'h2',
    bubbleRate: 0.9,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xa8d5ba,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'fe-h2so4': {
    id: 'fe-h2so4',
    equation: 'Fe + H₂SO₄ → FeSO₄ + H₂↑',
    nameVi: 'Sắt tác dụng với dung dịch sulfuric acid loãng',
    observations: [
      'Thanh sắt tan dần, sủi bọt khí không màu (H₂) từ bề mặt sắt',
      'Dung dịch chuyển dần sang màu xanh lục nhạt (FeSO₄)',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 33,
    gas: 'h2',
    bubbleRate: 0.9,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xa8d5ba,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'fe-cuso4': {
    id: 'fe-cuso4',
    equation: 'Fe + CuSO₄ → FeSO₄ + Cu↓',
    nameVi: 'Sắt đẩy đồng ra khỏi dung dịch copper(II) sulfate',
    observations: [
      'Lớp đồng màu đỏ nâu bám lên bề mặt thanh sắt',
      'Dung dịch xanh lam (CuSO₄) nhạt dần sang màu xanh lục nhạt (FeSO₄)',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 10,
    liquidFromHex: 0x1e88e5,
    liquidToHex: 0xa8d5ba,
    solidEnd: 'dong-do-bam-day',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'fe-br2': {
    id: 'fe-br2',
    equation: '2Fe + 3Br₂ → 2FeBr₃',
    nameVi: 'Sắt tác dụng với dung dịch bromine',
    observations: [
      'Nếu Br₂ dư (2Fe + 3Br₂ → 2FeBr₃): sắt tan, dung dịch chuyển màu vàng nâu (còn ánh nâu đỏ nếu Br₂ dư nhiều)',
      'Nếu Fe dư (Fe + Br₂ → FeBr₂): sắt tan một phần, mất màu nâu đỏ của nước bromine, dung dịch chuyển sang xanh lục nhạt',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 30,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 8,
    liquidFromHex: 0xb7410e,
    liquidToHex: 0xc88a2b,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'cu-br2': {
    id: 'cu-br2',
    equation: 'Cu + Br₂ → CuBr₂',
    nameVi: 'Đồng tác dụng với dung dịch bromine',
    observations: [
      'Dây đồng tan chậm trong dung dịch bromine (tan nhanh hơn khi đun nhẹ)',
      'Màu nâu đỏ của nước bromine nhạt dần và chuyển sang dung dịch màu xanh lục / xanh lam (CuBr₂)',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 28,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 12,
    liquidFromHex: 0xb7410e,
    liquidToHex: 0x0d9488,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'p-br2': {
    id: 'p-br2',
    equation: '2P + 5Br₂ + 8H₂O → 2H₃PO₄ + 10HBr',
    nameVi: 'Phosphorus đỏ tác dụng với dung dịch bromine',
    observations: [
      'Bột phosphorus đỏ tan dần, dung dịch bromine nâu đỏ mất màu dần thành trong suốt không màu',
      'Tạo hỗn hợp acid H₃PO₄ và HBr, tỏa nhiệt nhẹ',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 36,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 8,
    liquidFromHex: 0xb7410e,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'cu-h2so4-conc': {
    id: 'cu-h2so4-conc',
    equation: 'Cu + 2H₂SO₄ (đặc) —(t°)→ CuSO₄ + SO₂↑ + 2H₂O',
    nameVi: 'Đồng tác dụng với H₂SO₄ đặc nóng',
    observations: [
      'Chỉ xảy ra khi đun nóng H₂SO₄ đặc (ở nhiệt độ thường phản ứng rất chậm/không rõ)',
      'Dây đồng tan dần, sủi bọt khí không màu mùi hắc (SO₂ — khí độc)',
      'Dung dịch chuyển sang màu xanh lam (CuSO₄)',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 110,
    gas: 'so2',
    toxicGas: 'SO2',
    bubbleRate: 1.15,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0x1e88e5,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
  },
  'fe-h2so4-conc': {
    id: 'fe-h2so4-conc',
    equation: '2Fe + 6H₂SO₄ (đặc) —(t°)→ Fe₂(SO₄)₃ + 3SO₂↑ + 6H₂O',
    nameVi: 'Sắt tác dụng với H₂SO₄ đặc nóng',
    observations: [
      'Sắt bị thụ động hóa trong H₂SO₄ đặc nguội; khi đun nóng mới phản ứng mạnh',
      'Sủi bọt khí không màu mùi hắc (SO₂ — khí độc)',
      'Dung dịch chuyển màu vàng nâu (Fe₂(SO₄)₃); nếu Fe dư tạo tiếp FeSO₄ màu xanh lục nhạt',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 115,
    gas: 'so2',
    toxicGas: 'SO2',
    bubbleRate: 1.25,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xc88a2b,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
  },
  'zn-h2so4-conc': {
    id: 'zn-h2so4-conc',
    equation: 'Zn + 2H₂SO₄ (đặc) → ZnSO₄ + SO₂↑ + 2H₂O',
    nameVi: 'Kẽm tác dụng với H₂SO₄ đặc',
    observations: [
      'Viên kẽm tan nhanh trong H₂SO₄ đặc',
      'Sủi bọt khí mùi hắc (SO₂ — khí độc; khi đun nóng có thể kèm mùi trứng thối H₂S hoặc vẩn vàng S)',
      'Dung dịch trong suốt, không màu, tỏa nhiệt mạnh',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 55,
    gas: 'so2',
    toxicGas: 'SO2',
    bubbleRate: 1.3,
    durationSec: 7,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  's-h2so4-conc': {
    id: 's-h2so4-conc',
    equation: 'S + 2H₂SO₄ (đặc) —(t°)→ 3SO₂↑ + 2H₂O',
    nameVi: 'Lưu huỳnh tác dụng với H₂SO₄ đặc nóng',
    observations: [
      'Khi đun nóng với H₂SO₄ đặc, bột lưu huỳnh tan dần',
      'Sủi bọt khí không màu mùi hắc (SO₂ — khí độc)',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 120,
    gas: 'so2',
    toxicGas: 'SO2',
    bubbleRate: 1.15,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
  },
  'p-h2so4-conc': {
    id: 'p-h2so4-conc',
    equation: '2P + 5H₂SO₄ (đặc) —(t°)→ 2H₃PO₄ + 5SO₂↑ + 2H₂O',
    nameVi: 'Phosphorus đỏ tác dụng với H₂SO₄ đặc nóng',
    observations: [
      'Khi đun nóng với H₂SO₄ đặc, bột phosphorus đỏ tan dần',
      'Giải phóng nhiều khí không màu mùi hắc (SO₂ — khí độc)',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 120,
    gas: 'so2',
    toxicGas: 'SO2',
    bubbleRate: 1.25,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
  },
  'nacl-water': {
    id: 'nacl-water',
    equation: 'NaCl (r) → NaCl (dd)',
    nameVi: 'Natri chloride tan trong nước (tái sử dụng)',
    observations: [
      'Muối trắng tan dần trong nước',
      'Dung dịch trong suốt, không màu, pH = 7',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 25,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  'fecl3-water': {
    id: 'fecl3-water',
    equation: 'FeCl₃ (r) → FeCl₃ (dd)',
    nameVi: 'Iron(III) chloride tan trong nước (tái sử dụng)',
    observations: [
      'Tinh thể nâu đỏ tan dần trong nước',
      'Dung dịch chuyển sang màu nâu đỏ',
      'Dung dịch có pH ≈ 2–3 (Fe³⁺ thủy phân mạnh)',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 25,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 6,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0x9a3412,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
  },
  's-br2-heated': {
    id: 's-br2-heated',
    equation: 'S + 3Br₂ + 4H₂O —(t°)→ H₂SO₄ + 6HBr',
    nameVi: 'Lưu huỳnh tác dụng với dung dịch bromine khi đun nóng lâu',
    observations: [
      'Ở nhiệt độ thường hầu như không phản ứng; khi đun nóng lâu, bột S tan chậm',
      'Màu nâu đỏ của dung dịch bromine nhạt dần rất chậm thành không màu (tạo H₂SO₄ + HBr)',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 92,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 12,
    liquidFromHex: 0xb7410e,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
  },
  'zn-naoh-aq': {
    id: 'zn-naoh-aq',
    equation: 'Zn + 2NaOH + 2H₂O → Na₂[Zn(OH)₄] + H₂↑',
    nameVi: 'Kẽm tác dụng với dung dịch kiềm NaOH',
    observations: [
      'Viên kẽm tan dần và sủi bọt khí không màu (H₂) — xảy ra nhanh hơn rõ rệt khi đun nóng',
      'Dung dịch sau phản ứng trong suốt, không màu (phức Na₂[Zn(OH)₄])',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 36,
    gas: 'h2',
    bubbleRate: 1.0,
    durationSec: 8,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xe8f4fc,
    solidEnd: 'zn-nho-dan',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: false,
    note: 'Zn chỉ phản ứng khi NaOH ở dạng dung dịch (có nước); trộn Zn khô + NaOH khô ở nhiệt độ thường sẽ không phản ứng.',
  },
  's-naoh-heated': {
    id: 's-naoh-heated',
    equation: '3S + 6NaOH —(t°)→ 2Na₂S + Na₂SO₃ + 3H₂O',
    nameVi: 'Lưu huỳnh tác dụng với dung dịch NaOH khi đun nóng',
    observations: [
      'Ở nhiệt độ thường không phản ứng; khi đun sôi, bột lưu huỳnh tan dần',
      'Dung dịch chuyển sang màu vàng cam đặc trưng (hỗn hợp Na₂S + Na₂SO₃)',
    ],
    thermal: 'thu nhiệt',
    tempStartC: 25,
    tempEndC: 98,
    gas: 'none',
    bubbleRate: 0,
    durationSec: 9,
    liquidFromHex: 0xe8f4fc,
    liquidToHex: 0xf59e0b,
    solidEnd: 'tan-het',
    foam: false,
    flash: false,
    smoke: false,
    requiresHeating: true,
  },
};

/** Thông báo cho các cặp không phản ứng ở điều kiện thường. */
export const NO_REACTION_MESSAGE = 'Không xảy ra phản ứng ở điều kiện thường';

export interface NoReactionInfo {
  reason: string;
  /** Ghi chú hiển thị thêm (ví dụ bột S nổi trên mặt thoáng). */
  note?: string;
  /** Phân loại 3 trạng thái UI: không phản ứng vs cần thêm điều kiện (Đun nóng / Nước). */
  statusType?: 'no-reaction' | 'needs-condition';
  /** Điều kiện còn thiếu nếu statusType === 'needs-condition' (VD: 'Đun nóng', 'Nước'). */
  conditionNeeded?: string;
}

export interface ResolveTubeReactionOptions {
  /** Bật chế độ H₂SO₄ đặc (mặc định false = loãng 1 M). */
  h2so4Concentrated?: boolean;
}

/**
 * Quyết định phản ứng từ chất rắn (có thể 2 chất rắn, ví dụ Zn + S) +
 * chất lỏng + trạng thái đun nóng. Trả về id phản ứng, hoặc 'none' kèm lý do.
 */
export function resolveTubeReaction(
  solidA: TubeSolidId,
  solidB: TubeSolidId,
  liquid: TubeLiquidId,
  liquidMl: number,
  heated: boolean,
  options?: ResolveTubeReactionOptions,
): { reaction: TubeReactionId; noReaction?: NoReactionInfo } {
  const solids = new Set<TubeSolidId>([solidA, solidB].filter((s) => s !== 'none'));
  const hasAnyWater = (liquidMl ?? 0) > 0.3 && liquid !== undefined;
  const hasLiquid = hasAnyWater && liquid !== 'water';
  const h2so4Conc = !!options?.h2so4Concentrated;

  // Các cặp không phản ứng ở điều kiện thường (đã kiểm chứng hóa học — Part B §3).
  const notes: Record<string, string> = {
    's+hcl': 'Bột lưu huỳnh (phi kim) không phản ứng với dung dịch HCl loãng, không thấm nước nên nổi một phần trên mặt thoáng.',
    's+h2so4': 'Bột lưu huỳnh không phản ứng với H₂SO₄ loãng và không thấm nước nên nổi một phần trên mặt thoáng.',
    's+cuso4': 'Bột lưu huỳnh không phản ứng với dung dịch muối CuSO₄, nổi lơ lửng một phần trên mặt thoáng.',
    's+agno3': 'Bột lưu huỳnh không phản ứng với dung dịch AgNO₃ ở điều kiện thường.',
    's+water': 'Bột lưu huỳnh không tan trong nước và không thấm nước nên nổi một phần trên mặt thoáng.',
    'p+water': 'Bột phosphorus đỏ không tan trong nước ở điều kiện thường (chìm/lơ lửng).',
    'p+hcl': 'Phosphorus đỏ (phi kim) không phản ứng với dung dịch HCl.',
    'p+h2so4': 'Phosphorus đỏ không phản ứng với dung dịch H₂SO₄ loãng (chỉ phản ứng với H₂SO₄ đặc nóng).',
    'p+cuso4': 'Phosphorus đỏ không phản ứng với dung dịch CuSO₄ ở điều kiện thường.',
    'p+agno3': 'Phosphorus đỏ không phản ứng với dung dịch AgNO₃ ở điều kiện thường.',
    'p+naoh': 'Phosphorus đỏ KHÔNG phản ứng với dung dịch NaOH (chỉ phosphorus trắng mới phản ứng với kiềm).',
    'cu+hcl': 'Đồng (Cu) đứng sau Hydro (H) trong dãy hoạt động hóa học nên không đẩy được H₂ ra khỏi axit loãng HCl.',
    'cu+h2so4': 'Đồng (Cu) đứng sau Hydro (H) nên không tác dụng với H₂SO₄ loãng (chỉ phản ứng với H₂SO₄ đặc nóng).',
    'cu+cuso4': 'Đồng không đẩy được chính ion Cu²⁺ ra khỏi dung dịch CuSO₄; dung dịch giữ nguyên màu xanh lam.',
    'cu+naoh': 'Đồng không tác dụng với dung dịch kiềm NaOH.',
    'fe+naoh': 'Sắt không tác dụng với dung dịch kiềm NaOH.',
    'caco3+cuso4': 'Calcium carbonate (đá vôi) không tan và không tác dụng với dung dịch muối trung hòa CuSO₄.',
    'caco3+agno3': 'Calcium carbonate (đá vôi) không tan và không tác dụng với dung dịch muối AgNO₃.',
    'caco3+naoh': 'Calcium carbonate không phản ứng với dung dịch kiềm NaOH.',
    'caco3+br2': 'Calcium carbonate không phản ứng rõ rệt với nước bromine (nước brom chỉ có tính axit rất yếu).',
    'caco3+water': 'Calcium carbonate không tan trong nước ở điều kiện thường, lắng xuống đáy bình.',
    'hcl+cuso4': 'Dung dịch CuSO₄ và HCl không tạo kết tủa hay khí, chỉ pha trộn dung dịch.',
    's+br2': 'Ở nhiệt độ thường S hầu như không tác dụng với nước bromine (cần đun nóng lâu mới phản ứng chậm).',
    'zn+water': 'Kẽm không tác dụng với nước ở nhiệt độ thường.',
    'fe+water': 'Sắt không tác dụng với nước ở nhiệt độ thường.',
    'cu+water': 'Đồng không tác dụng với nước.',
    'ag+hcl': 'Kim loại bạc (Ag) đứng sau H trong dãy hoạt động nên không phản ứng với HCl.',
    'ag+h2so4': 'Kim loại bạc (Ag) không phản ứng với dung dịch H₂SO₄ loãng.',
    'ag+naoh': 'Kim loại bạc (Ag) không phản ứng với dung dịch kiềm NaOH.',
    'ag+cuso4': 'Bạc hoạt động yếu hơn đồng nên không đẩy được Cu²⁺ ra khỏi CuSO₄.',
  };

  // Nhóm 8: Zn + NaOH(aq) (khi cả hai ở dạng rắn có nước hoặc Zn + dd NaOH)
  if (
    ((solids.has('zn') && solids.has('naoh') && hasAnyWater && (liquid === 'water' || liquid === 'naoh')) ||
      (solids.size === 1 && solids.has('zn') && liquid === 'naoh' && hasLiquid))
  ) {
    return { reaction: 'zn-naoh-aq' };
  }

  // Nhóm 8.3: Bột S + dung dịch NaOH (hoặc S + NaOH rắn + nước) + đun nóng -> Na2S + Na2SO3 (vàng cam)
  if (
    ((solids.has('s') && solids.has('naoh') && hasAnyWater && (liquid === 'water' || liquid === 'naoh')) ||
      (solids.size === 1 && solids.has('s') && liquid === 'naoh' && hasLiquid))
  ) {
    if (heated) return { reaction: 's-naoh-heated' };
    return {
      reaction: 'none',
      noReaction: {
        reason: NO_REACTION_MESSAGE,
        note: 'Bột S không phản ứng với dung dịch NaOH ở nhiệt độ thường; hãy đun sôi bằng đèn cồn để tạo dung dịch vàng cam (Na₂S + Na₂SO₃).',
        statusType: 'needs-condition',
        conditionNeeded: 'Đun nóng',
      },
    };
  }

  // Nhóm 2: Phản ứng rắn + rắn khi đun nóng (không có dung dịch)
  if (!hasLiquid && liquid !== 'water') {
    if (solids.has('zn') && solids.has('s')) {
      if (heated) return { reaction: 'zn-s-heated' };
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: 'Zn + S chỉ phản ứng khi đun nóng trên đèn cồn đang cháy (thử dùng đèn cồn đun nóng hỗn hợp này).',
          statusType: 'needs-condition',
          conditionNeeded: 'Đun nóng',
        },
      };
    }
    if (solids.has('fe') && solids.has('s')) {
      if (heated) return { reaction: 'fe-s-heated' };
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: 'Fe + S chỉ phản ứng khi đun nóng trên đèn cồn đang cháy (tạo FeS và tự phát sáng đỏ rực).',
          statusType: 'needs-condition',
          conditionNeeded: 'Đun nóng',
        },
      };
    }
    if (solids.has('cu') && solids.has('s')) {
      if (heated) return { reaction: 'cu-s-heated' };
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: 'Cu + S chỉ phản ứng khi đun nóng trên đèn cồn đang cháy (tạo CuS màu đen).',
          statusType: 'needs-condition',
          conditionNeeded: 'Đun nóng',
        },
      };
    }
    if (solids.has('zn') && solids.has('naoh')) {
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: 'Trộn viên Zn khô + bột NaOH khô ở nhiệt độ thường KHÔNG phản ứng; cần thêm nước để hòa tan NaOH thành dung dịch kiềm.',
          statusType: 'needs-condition',
          conditionNeeded: 'Nước',
        },
      };
    }
    if (solids.size >= 2) {
      const metals = ['cu', 'fe', 'zn', 'ag'];
      const arr = [...solids];
      const allMetals = arr.every((id) => metals.includes(id));
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: allMetals
            ? 'Kim loại trộn với kim loại chỉ nằm cạnh nhau trong bình, không xảy ra phản ứng hóa học.'
            : 'Chất rắn khô trộn với chất rắn khô ở nhiệt độ thường chỉ tạo hỗn hợp vật lý, không phản ứng.',
          statusType: 'no-reaction',
        },
      };
    }
  }

  // Viên NaOH rắn tan trong nước (kể cả khi rót vào dung dịch NaOH loãng
  // đã có sẵn — nước là dung môi nên không tính vào hasLiquid ở dưới).
  if (
    solids.size === 1 &&
    solids.has('naoh') &&
    (liquid === 'water' || liquid === 'naoh') &&
    (liquidMl ?? 0) > 0.3
  ) {
    return { reaction: 'naoh-water' };
  }

  // Tái sử dụng — hòa tan sản phẩm rắn trong nước: NaCl (từ R15) và
  // FeCl₃ (từ R16) tan trong nước tạo dung dịch (không cần đun nóng).
  if (
    solids.size === 1 &&
    liquid === 'water' &&
    (liquidMl ?? 0) > 0.3
  ) {
    if (solids.has('nacl')) return { reaction: 'nacl-water' };
    if (solids.has('fecl3')) return { reaction: 'fecl3-water' };
  }

  // Nhóm 1 (phần AgNO3): Dung dịch AgNO3 đun cạn rồi nung mạnh → Ag + NO2↑ + O2↑
  if (solids.size === 0 && liquid === 'agno3' && (liquidMl ?? 0) > 0.3) {
    if (heated) return { reaction: 'agno3-heated' };
    return { reaction: 'none' };
  }

  if (!hasLiquid) {
    if (solids.size > 0) {
      // Nước là dung môi: vẫn xét cặp chất rắn + nước (VD: Zn + nước
      // không phản ứng) thay vì báo "chưa có dung dịch".
      if (liquid === 'water' && (liquidMl ?? 0) > 0.3) {
        const single = solids.size === 1 ? [...solids][0] : 'none';
        const key = `${single}+water`;
        if (single !== 'none' && notes[key]) {
          return {
            reaction: 'none',
            noReaction: { reason: NO_REACTION_MESSAGE, note: notes[key], statusType: 'no-reaction' },
          };
        }
        return { reaction: 'none', noReaction: { reason: NO_REACTION_MESSAGE, statusType: 'no-reaction' } };
      }

      // Nhóm 1: Đốt / đun nóng đơn chất hoặc CaCO3 ngoài không khí (O2).
      if (solids.size === 1) {
        const single = [...solids][0];
        if (heated) {
          if (single === 's') return { reaction: 's-o2' };
          if (single === 'p') return { reaction: 'p-o2-air' };
          if (single === 'cu') return { reaction: 'cu-o2' };
          if (single === 'fe') return { reaction: 'fe-o2' };
          if (single === 'zn') return { reaction: 'zn-o2' };
          if (single === 'caco3') return { reaction: 'caco3-heated' };
        }
        if (single === 'caco3') {
          return {
            reaction: 'none',
            noReaction: {
              reason: 'Chưa có dung dịch trong ống nghiệm.',
              note: 'Cần nhiệt độ rất cao ~900 °C để nhiệt phân CaCO₃ (nếu đun bằng đèn cồn thường phản ứng xảy ra rất yếu).',
              statusType: 'needs-condition',
              conditionNeeded: 'Đun nóng',
            },
          };
        }
        if (single === 's' || single === 'p' || single === 'cu' || single === 'fe' || single === 'zn') {
          return {
            reaction: 'none',
            noReaction: {
              reason: 'Chưa có dung dịch trong ống nghiệm.',
              note: 'Hơ / đốt trên ngọn lửa đèn cồn đang cháy để phản ứng với O₂ trong không khí.',
              statusType: 'needs-condition',
              conditionNeeded: 'Đun nóng',
            },
          };
        }
      }

      return {
        reaction: 'none',
        noReaction: { reason: 'Chưa có dung dịch trong ống nghiệm.', statusType: 'no-reaction' },
      };
    }
    return { reaction: 'none' };
  }

  const solid = solids.size === 1 ? [...solids][0] : 'none';

  // H2SO4 đặc vs loãng
  if (liquid === 'h2so4' && h2so4Conc) {
    if (solid === 'cu') {
      if (heated) return { reaction: 'cu-h2so4-conc' };
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: 'Cu chỉ phản ứng với H₂SO₄ đặc khi ĐUN NÓNG trên đèn cồn (tạo CuSO₄ + SO₂↑ + H₂O).',
          statusType: 'needs-condition',
          conditionNeeded: 'Đun nóng',
        },
      };
    }
    if (solid === 'fe') {
      if (heated) return { reaction: 'fe-h2so4-conc' };
      return {
        reaction: 'none',
        noReaction: {
          reason: 'Sắt bị thụ động hóa trong H₂SO₄ đặc nguội',
          note: 'Đun nóng trên đèn cồn để phá lớp màng thụ động, phản ứng sinh khí SO₂↑.',
          statusType: 'needs-condition',
          conditionNeeded: 'Đun nóng',
        },
      };
    }
    if (solid === 'zn') return { reaction: 'zn-h2so4-conc' };
    if (solid === 's') {
      if (heated) return { reaction: 's-h2so4-conc' };
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: 'Bột lưu huỳnh nổi trên mặt thoáng; cần đun nóng với H₂SO₄ đặc để phản ứng tạo SO₂↑.',
          statusType: 'needs-condition',
          conditionNeeded: 'Đun nóng',
        },
      };
    }
    if (solid === 'p') {
      if (heated) return { reaction: 'p-h2so4-conc' };
      return {
        reaction: 'none',
        noReaction: {
          reason: NO_REACTION_MESSAGE,
          note: 'Phosphorus đỏ cần đun nóng với H₂SO₄ đặc để phản ứng tạo H₃PO₄ + SO₂↑.',
          statusType: 'needs-condition',
          conditionNeeded: 'Đun nóng',
        },
      };
    }
  }

  if (solid === 'zn' && liquid === 'hcl') return { reaction: 'zn-hcl' };
  if (solid === 'zn' && liquid === 'h2so4') return { reaction: 'zn-h2so4' };
  if (solid === 'caco3' && liquid === 'hcl') return { reaction: 'caco3-hcl' };
  if (solid === 'caco3' && liquid === 'h2so4') return { reaction: 'caco3-h2so4' };
  if (solid === 'zn' && liquid === 'cuso4') return { reaction: 'zn-cuso4' };
  if (solid === 'zn' && liquid === 'br2') return { reaction: 'zn-br2' };
  if (solid === 'fe' && liquid === 'hcl') return { reaction: 'fe-hcl' };
  if (solid === 'fe' && liquid === 'h2so4') return { reaction: 'fe-h2so4' };
  if (solid === 'fe' && liquid === 'cuso4') return { reaction: 'fe-cuso4' };
  if (solid === 'fe' && liquid === 'br2') return { reaction: 'fe-br2' };
  if (solid === 'cu' && liquid === 'br2') return { reaction: 'cu-br2' };
  if (solid === 'p' && liquid === 'br2') return { reaction: 'p-br2' };
  if (solid === 's' && liquid === 'br2') {
    if (heated) return { reaction: 's-br2-heated' };
    return {
      reaction: 'none',
      noReaction: {
        reason: NO_REACTION_MESSAGE,
        note: notes['s+br2'],
        statusType: 'needs-condition',
        conditionNeeded: 'Đun nóng',
      },
    };
  }
  if (solid === 'naoh' && liquid === 'cuso4') return { reaction: 'naoh-cuso4' };
  if (solid === 'naoh' && liquid === 'hcl') return { reaction: 'naoh-hcl' };
  if (solid === 'naoh' && liquid === 'h2so4') return { reaction: 'naoh-h2so4' };
  if (solid === 'naoh' && liquid === 'br2') return { reaction: heated ? 'naoh-br2-heated' : 'naoh-br2' };
  if (solid === 'naoh' && liquid === 'agno3') return { reaction: 'naoh-agno3' };
  if (solid === 'naoh' && liquid === 'hno3') return { reaction: 'naoh-hno3' };
  if (solid === 'naoh' && liquid === 'fecl3') return { reaction: 'naoh-fecl3' };
  if (solid === 'naoh' && liquid === 'cu-no3-2') return { reaction: 'naoh-cuno32' };
  if (solid === 'naoh' && liquid === 'fe-no3-2') return { reaction: 'naoh-feno32' };
  if (solid === 'naoh' && liquid === 'fe-no3-3') return { reaction: 'naoh-feno33' };
  if (solid === 'naoh' && liquid === 'zn-no3-2') return { reaction: 'naoh-znno32' };
  // Nhóm 3: Phản ứng với dung dịch AgNO₃
  if (solid === 'cu' && liquid === 'agno3') return { reaction: 'cu-agno3' };
  if (solid === 'fe' && liquid === 'agno3') return { reaction: 'fe-agno3' };
  if (solid === 'zn' && liquid === 'agno3') return { reaction: 'zn-agno3' };

  const key = `${solid}+${liquid}`;
  if (solid !== 'none' && notes[key]) {
    return {
      reaction: 'none',
      noReaction: { reason: NO_REACTION_MESSAGE, note: notes[key], statusType: 'no-reaction' },
    };
  }
  if (solid !== 'none') {
    return { reaction: 'none', noReaction: { reason: NO_REACTION_MESSAGE, statusType: 'no-reaction' } };
  }
  return { reaction: 'none' };
}

/** 9 thí nghiệm mẫu cho menu "Chạy nhanh thí nghiệm mẫu". */
export interface SampleExperiment {
  index: number;
  title: string;
  reaction: Exclude<TubeReactionId, 'none'>;
  solid: TubeSolidId;
  secondSolid: TubeSolidId;
  liquid: 'hcl' | 'h2so4' | 'cuso4' | 'br2' | 'none';
  liquidMl: number;
  solidMassG: number;
  heated: boolean;
  /**
   * Đủ bộ dụng cụ cần để tự làm bài này (cốc + lọ hóa chất + muỗng + đèn
   * cồn nếu cần đun). Bấm bài mẫu CHỈ đặt các món này lên bàn (còn trống,
   * dùng được thật) — KHÔNG đặt sẵn hóa chất, KHÔNG chạy sẵn phản ứng.
   * Học sinh tự làm bài từ đầu (quyết của Tran 13:00 +07 ngày 2026-12-04).
   */
  equipmentAssetIds: string[];
}

export const SAMPLE_EXPERIMENTS: SampleExperiment[] = [
  {
    index: 1,
    title: 'Zn + HCl → H₂↑',
    reaction: 'zn-hcl',
    solid: 'zn',
    secondSolid: 'none',
    liquid: 'hcl',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-ZN', 'OL3D-EQP-CHM-HCL', 'OL3D-EQP-SPOON-0001'],
  },
  {
    index: 2,
    title: 'CaCO₃ + HCl → CO₂↑',
    reaction: 'caco3-hcl',
    solid: 'caco3',
    secondSolid: 'none',
    liquid: 'hcl',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-CACO3', 'OL3D-EQP-CHM-HCL', 'OL3D-EQP-SPOON-0001'],
  },
  {
    index: 3,
    title: 'Zn + CuSO₄ → Cu↓',
    reaction: 'zn-cuso4',
    solid: 'zn',
    secondSolid: 'none',
    liquid: 'cuso4',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-ZN', 'OL3D-EQP-CHM-CUSO4', 'OL3D-EQP-SPOON-0001'],
  },
  {
    index: 4,
    title: 'Zn + Br₂ → mất màu',
    reaction: 'zn-br2',
    solid: 'zn',
    secondSolid: 'none',
    liquid: 'br2',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-ZN', 'OL3D-EQP-CHM-BR2', 'OL3D-EQP-SPOON-0001'],
  },
  {
    index: 5,
    title: 'Zn + S —(t°)→ ZnS',
    reaction: 'zn-s-heated',
    solid: 'zn',
    secondSolid: 's',
    liquid: 'none',
    liquidMl: 0,
    solidMassG: 5,
    heated: true,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-ZN', 'OL3D-EQP-CHM-S', 'OL3D-EQP-SPOON-0001', 'OL3D-EQP-ALC-0001'],
  },
  {
    index: 6,
    title: 'Zn + H₂SO₄ → H₂↑',
    reaction: 'zn-h2so4',
    solid: 'zn',
    secondSolid: 'none',
    liquid: 'h2so4',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-ZN', 'OL3D-EQP-CHM-H2SO4', 'OL3D-EQP-SPOON-0001'],
  },
  {
    index: 7,
    title: 'CaCO₃ + H₂SO₄ → CO₂↑',
    reaction: 'caco3-h2so4',
    solid: 'caco3',
    secondSolid: 'none',
    liquid: 'h2so4',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-CACO3', 'OL3D-EQP-CHM-H2SO4', 'OL3D-EQP-SPOON-0001'],
  },
  {
    index: 8,
    title: 'NaOH + CuSO₄ → Cu(OH)₂↓',
    reaction: 'naoh-cuso4',
    solid: 'naoh',
    secondSolid: 'none',
    liquid: 'cuso4',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-NAOH', 'OL3D-EQP-CHM-CUSO4', 'OL3D-EQP-SPOON-0001'],
  },
  {
    index: 9,
    title: 'NaOH + H₂O → tan, tỏa nhiệt',
    reaction: 'naoh-water',
    solid: 'naoh',
    secondSolid: 'none',
    liquid: 'none',
    liquidMl: 30,
    solidMassG: 5,
    heated: false,
    equipmentAssetIds: ['OL3D-EQP-BKR-0001', 'OL3D-EQP-CHM-NAOH', 'OL3D-EQP-SPOON-0001', 'OL3D-EQP-WDP-1000'],
  },
];

/**
 * Bấm bài mẫu: CHỈ đặt đủ bộ dụng cụ của bài lên bàn (còn trống, dùng
 * được thật) — KHÔNG đặt sẵn hóa chất, KHÔNG chạy sẵn phản ứng.
 * `addAsset` là handleAddAssetToScene (tự rải vị trí theo số món trên bàn).
 * Trả về danh sách assetId đã đặt (để test + thông báo).
 */
export function placeSampleEquipmentOnBench(
  sample: SampleExperiment,
  addAsset: (assetId: string) => void,
): string[] {
  const placed: string[] = [];
  for (const assetId of sample.equipmentAssetIds) {
    addAsset(assetId);
    placed.push(assetId);
  }
  return placed;
}

/** Nhiệt độ hiển thị theo tiến trình phản ứng (0..1), nội suy tuyến tính. */
export function reactionTemperatureAt(spec: TubeReactionSpec, progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return spec.tempStartC + (spec.tempEndC - spec.tempStartC) * p;
}

/* ------------------------------------------------------------------ */
/* Phản ứng lỏng – lỏng (rót trộn 2 dung dịch trong bình)              */
/* Cả 3 cặp dưới đây đều có dữ liệu trong code gốc: lọ AgNO3 0,1M là    */
/* thiết bị thật trong catalog (ChemicalLabModels3D); dung dịch NaOH    */
/* giờ do học sinh TỰ ĐIỀU CHẾ (Na + H₂O hoặc hòa tan NaOH rắn) rồi rót */
/* vào bình — lọ NaOH lỏng 0,1M đã xóa khỏi catalog (đợt sửa 2026-12-04).*/
/* hạt kết tủa AgCl / Cu(OH)2 đã có sẵn trong companion beaker.       */
/* ------------------------------------------------------------------ */

export type LiquidReactionId =
  | 'none'
  | 'agno3-hcl'
  | 'agno3-br2'
  | 'agno3-h2so4-conc'
  | 'naoh-hcl'
  | 'naoh-h2so4'
  | 'naoh-cuso4'
  | 'naoh-br2'
  | 'hno3-naoh'
  | 'fecl3-naoh'
  | 'naoh-cuno32'
  | 'naoh-feno32'
  | 'naoh-feno33'
  | 'naoh-znno32';

export interface LiquidReactionSpec {
  id: Exclude<LiquidReactionId, 'none'>;
  equation: string;
  nameVi: string;
  observations: string[];
  thermal: 'tỏa nhiệt' | 'thu nhiệt' | 'không đổi rõ rệt';
  tempStartC: number;
  tempEndC: number;
  /** Kết tủa nhìn thấy được trong bình (nếu có). */
  precipitate: 'none' | 'agcl' | 'agbr' | 'ag2so4' | 'cuoh2' | 'feoh3' | 'feoh2' | 'znoh2';
  durationSec: number;
}

export const LIQUID_REACTIONS: Record<Exclude<LiquidReactionId, 'none'>, LiquidReactionSpec> = {
  'agno3-hcl': {
    id: 'agno3-hcl',
    equation: 'AgNO₃ + HCl → AgCl↓ + HNO₃',
    nameVi: 'Silver nitrate tác dụng với hydrochloric acid',
    observations: [
      'Xuất hiện ngay kết tủa trắng (AgCl) đục đặc, lắng xuống đáy, không tan',
      'Dung dịch phía trên trong suốt, không màu',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 25,
    precipitate: 'agcl',
    durationSec: 4,
  },
  'agno3-br2': {
    id: 'agno3-br2',
    equation: 'Br₂ + H₂O + AgNO₃ → AgBr↓ + HBrO + HNO₃',
    nameVi: 'Dung dịch bromine tác dụng với dung dịch silver nitrate',
    observations: [
      'Màu nâu đỏ của dung dịch bromine nhạt dần',
      'Xuất hiện kết tủa màu vàng nhạt (AgBr) lắng xuống đáy',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 25,
    precipitate: 'agbr',
    durationSec: 5,
  },
  'agno3-h2so4-conc': {
    id: 'agno3-h2so4-conc',
    equation: '2AgNO₃ + H₂SO₄ (đặc) → Ag₂SO₄↓ + 2HNO₃',
    nameVi: 'Silver nitrate tác dụng với dung dịch H₂SO₄ đặc',
    observations: [
      'Xuất hiện vẩn đục / kết tủa trắng ít tan (Ag₂SO₄)',
      'Lưu ý: Nếu dùng H₂SO₄ loãng thì dung dịch vẫn trong suốt, không có hiện tượng rõ rệt',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 29,
    precipitate: 'ag2so4',
    durationSec: 5,
  },
  'naoh-hcl': {
    id: 'naoh-hcl',
    equation: 'NaOH + HCl → NaCl + H₂O',
    nameVi: 'Phản ứng trung hòa acid – base',
    observations: [
      'Không có kết tủa, không sủi bọt, không đổi màu',
      'Dung dịch vẫn trong suốt, không màu',
      'pH chuyển dần về ~7 (trung tính), tỏa nhiệt nhẹ',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 28,
    precipitate: 'none',
    durationSec: 4,
  },
  'naoh-h2so4': {
    id: 'naoh-h2so4',
    equation: '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O',
    nameVi: 'Phản ứng trung hòa sulfuric acid – base',
    observations: [
      'Không có kết tủa, không sủi bọt, không đổi màu',
      'Dung dịch vẫn trong suốt, không màu',
      'pH chuyển dần về ~7 (trung tính), tỏa nhiệt nhẹ',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 28,
    precipitate: 'none',
    durationSec: 4,
  },
  'naoh-cuso4': {
    id: 'naoh-cuso4',
    equation: '2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄',
    nameVi: 'Sodium hydroxide tác dụng với copper(II) sulfate',
    observations: [
      'Xuất hiện ngay kết tủa keo màu xanh lam đậm (#0D47A1 — Cu(OH)₂)',
      'Kết tủa xanh lam lơ lửng rồi lắng xuống đáy, dung dịch nhạt màu dần (mất màu nếu NaOH dư)',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    precipitate: 'cuoh2',
    durationSec: 6,
  },
  'naoh-br2': {
    id: 'naoh-br2',
    equation: '2NaOH + Br₂ → NaBr + NaBrO + H₂O',
    nameVi: 'Sodium hydroxide làm mất màu dung dịch bromine (R12 — lỏng–lỏng, tái sử dụng)',
    observations: [
      'Dung dịch bromine vàng cam nhạt dần rồi mất màu hoàn toàn',
      'Không có kết tủa, không sủi bọt khí',
      'Dung dịch sau không màu, tỏa nhiệt nhẹ',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 28,
    precipitate: 'none',
    durationSec: 5,
  },
  'hno3-naoh': {
    id: 'hno3-naoh',
    equation: 'HNO₃ + NaOH → NaNO₃ + H₂O',
    nameVi: 'Nitric acid trung hòa bằng sodium hydroxide (R20 — tái sử dụng)',
    observations: [
      'Không có kết tủa, không sủi bọt, không đổi màu',
      'Dung dịch vẫn trong suốt, không màu',
      'pH chuyển dần về ~7 (trung tính), tỏa nhiệt nhẹ',
    ],
    thermal: 'tỏa nhiệt',
    tempStartC: 25,
    tempEndC: 28,
    precipitate: 'none',
    durationSec: 4,
  },
  'fecl3-naoh': {
    id: 'fecl3-naoh',
    equation: 'FeCl₃ + 3NaOH → Fe(OH)₃↓ + 3NaCl',
    nameVi: 'Iron(III) chloride tác dụng với sodium hydroxide (R21 — tái sử dụng)',
    observations: [
      'Xuất hiện ngay kết tủa nâu đỏ Fe(OH)₃',
      'Kết tủa nâu đỏ lơ lửng rồi lắng xuống đáy',
      'Dung dịch nâu đỏ nhạt dần',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    precipitate: 'feoh3',
    durationSec: 6,
  },
  'naoh-cuno32': {
    id: 'naoh-cuno32',
    equation: '2NaOH + Cu(NO₃)₂ → Cu(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với copper(II) nitrate',
    observations: [
      'Xuất hiện kết tủa keo xanh lam Cu(OH)₂',
      'Dung dịch xanh lam nhạt dần',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    precipitate: 'cuoh2',
    durationSec: 6,
  },
  'naoh-feno32': {
    id: 'naoh-feno32',
    equation: '2NaOH + Fe(NO₃)₂ → Fe(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với iron(II) nitrate',
    observations: [
      'Xuất hiện kết tủa trắng hơi xanh Fe(OH)₂',
      'Để ngoài không khí kết tủa chuyển dần sang nâu đỏ',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    precipitate: 'feoh2',
    durationSec: 6,
  },
  'naoh-feno33': {
    id: 'naoh-feno33',
    equation: '3NaOH + Fe(NO₃)₃ → Fe(OH)₃↓ + 3NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với iron(III) nitrate',
    observations: [
      'Xuất hiện ngay kết tủa nâu đỏ Fe(OH)₃',
      'Dung dịch vàng nâu nhạt dần',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    precipitate: 'feoh3',
    durationSec: 6,
  },
  'naoh-znno32': {
    id: 'naoh-znno32',
    equation: '2NaOH + Zn(NO₃)₂ → Zn(OH)₂↓ + 2NaNO₃',
    nameVi: 'Sodium hydroxide tác dụng với zinc nitrate',
    observations: [
      'Xuất hiện kết tủa keo trắng Zn(OH)₂ (có thể tan lại khi kiềm dư)',
    ],
    thermal: 'không đổi rõ rệt',
    tempStartC: 25,
    tempEndC: 26,
    precipitate: 'znoh2',
    durationSec: 6,
  },
};

export interface ResolveLiquidReactionOptions {
  /** Bật chế độ H₂SO₄ đặc (nồng độ cao/đặc tạo vẩn đục trắng ít tan Ag₂SO₄). */
  h2so4Concentrated?: boolean;
}

/**
 * Quyết định phản ứng lỏng – lỏng khi rót dung dịch `poured` vào bình
 * đang chứa dung dịch `existing` (cả 2 chiều đều xét). Trả về 'none'
 * khi chỉ trộn lẫn mà không có phản ứng mới.
 */
export function resolveLiquidReaction(
  existing: TubeLiquidId,
  poured: TubeLiquidId,
  options?: ResolveLiquidReactionOptions,
): LiquidReactionId {
  const pair = new Set([existing, poured]);
  if (pair.has('agno3') && pair.has('hcl')) return 'agno3-hcl';
  if (pair.has('agno3') && pair.has('br2')) return 'agno3-br2';
  if (pair.has('agno3') && pair.has('h2so4')) {
    return options?.h2so4Concentrated ? 'agno3-h2so4-conc' : 'none';
  }
  if (pair.has('naoh') && pair.has('hcl')) return 'naoh-hcl';
  if (pair.has('naoh') && pair.has('h2so4')) return 'naoh-h2so4';
  if (pair.has('naoh') && pair.has('cuso4')) return 'naoh-cuso4';
  // Tái sử dụng (R12 — lỏng–lỏng): dung dịch NaOH (VD từ Na + H₂O)
  // làm mất màu dung dịch bromine → NaBr + NaBrO + H₂O.
  if (pair.has('naoh') && pair.has('br2')) return 'naoh-br2';
  // Tái sử dụng (R20): HNO₃ tạo thành từ R13 (AgNO₃ + HCl vừa đủ)
  // trung hòa bằng NaOH → NaNO₃ + H₂O.
  if (pair.has('hno3') && pair.has('naoh')) return 'hno3-naoh';
  // Tái sử dụng (R21): dung dịch FeCl₃ (từ R16, sau khi phun nước)
  // + NaOH → kết tủa nâu đỏ Fe(OH)₃.
  if (pair.has('fecl3') && pair.has('naoh')) return 'fecl3-naoh';
  if (pair.has('naoh') && pair.has('cu-no3-2')) return 'naoh-cuno32';
  if (pair.has('naoh') && pair.has('fe-no3-2')) return 'naoh-feno32';
  if (pair.has('naoh') && pair.has('fe-no3-3')) return 'naoh-feno33';
  if (pair.has('naoh') && pair.has('zn-no3-2')) return 'naoh-znno32';
  return 'none';
}

/**
 * Giải thích chi tiết cho các cặp dung dịch KHÔNG xảy ra phản ứng hóa học
 * (Part B Phần 3: mục 9, 10, 11 và H2SO4 loãng + AgNO3).
 */
export function resolveLiquidNoReactionInfo(
  existing: TubeLiquidId,
  poured: TubeLiquidId,
  options?: ResolveLiquidReactionOptions,
): NoReactionInfo | null {
  if (!existing || !poured || existing === poured || existing === 'water' || poured === 'water') {
    return null;
  }
  if (resolveLiquidReaction(existing, poured, options) !== 'none') return null;
  const pair = new Set([existing, poured]);
  if (pair.has('hcl') && pair.has('h2so4')) {
    return {
      reason: NO_REACTION_MESSAGE,
      note: 'Axit HCl + H₂SO₄ chỉ trộn lẫn thành dung dịch không màu, không xảy ra phản ứng hóa học.',
      statusType: 'no-reaction',
    };
  }
  if (pair.has('cuso4') && (pair.has('hcl') || pair.has('h2so4') || pair.has('br2') || pair.has('agno3'))) {
    return {
      reason: NO_REACTION_MESSAGE,
      note: 'CuSO₄ + HCl / H₂SO₄ / Br₂ / AgNO₃ (thường) không tạo kết tủa hay chất khí, chỉ pha trộn màu dung dịch.',
      statusType: 'no-reaction',
    };
  }
  if (pair.has('br2') && (pair.has('hcl') || pair.has('h2so4'))) {
    return {
      reason: NO_REACTION_MESSAGE,
      note: 'Nước bromine không phản ứng với axit HCl / H₂SO₄, dung dịch vẫn giữ màu nâu đỏ/vàng cam pha loãng.',
      statusType: 'no-reaction',
    };
  }
  if (pair.has('agno3') && pair.has('h2so4') && !options?.h2so4Concentrated) {
    return {
      reason: NO_REACTION_MESSAGE,
      note: 'Với H₂SO₄ loãng và AgNO₃, không xuất hiện kết tủa rõ rệt (chỉ H₂SO₄ đặc/nồng độ cao mới tạo vẩn đục ít tan Ag₂SO₄).',
      statusType: 'no-reaction',
    };
  }
  return {
    reason: NO_REACTION_MESSAGE,
    note: 'Hai dung dịch chỉ hòa trộn vào nhau, không tạo kết tủa, chất khí hay chất điện li yếu mới.',
    statusType: 'no-reaction',
  };
}

