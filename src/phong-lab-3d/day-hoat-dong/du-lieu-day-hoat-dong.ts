export type ActivityGroupId = 'strong' | 'medium' | 'reference' | 'weak';

export type ReagentId = 'water' | 'acid' | 'cuso4' | 'agno3';

export interface ReactionProperty {
  reacts: boolean;
  label: string;
  summary: string;
  equations?: string[];
  note?: string;
}

export interface ReactivityElement {
  id: string;
  symbol: string;
  viName: string;
  iupacName: string;
  atomicMass: number;
  position: number; // 1..12
  colorHex: string;
  gradientTopHex: string;
  gradientBottomHex: string;
  group: ActivityGroupId;
  groupLabel: string;
  isNonMetalLandmark?: boolean;
  mnemonicWord: string;
  waterReaction: ReactionProperty;
  acidReaction: ReactionProperty;
  saltReaction: ReactionProperty;
  keyFact: string;
}

export interface ActivityGroupInfo {
  id: Exclude<ActivityGroupId, 'reference'>;
  title: string;
  description: string;
  accentHex: string;
  startIndex: number; // inclusive in REACTIVITY_ELEMENTS
  endIndex: number; // inclusive in REACTIVITY_ELEMENTS
  memberIds: string[];
}

export interface ReagentOption {
  id: ReagentId;
  label: string;
  shortLabel: string;
  formula: string;
}

export interface ReactionPrediction {
  reacts: boolean;
  statusText: string;
  phenomenon: string;
  equations: string[];
  note?: string;
}

export const REACTIVITY_ELEMENTS: ReactivityElement[] = [
  {
    id: 'K',
    symbol: 'K',
    viName: 'Kali',
    iupacName: 'Potassium',
    atomicMass: 39,
    position: 1,
    colorHex: '#DC2626',
    gradientTopHex: '#EF4444',
    gradientBottomHex: '#991B1B',
    group: 'strong',
    groupLabel: 'Hoạt động mạnh',
    mnemonicWord: 'Khi',
    waterReaction: {
      reacts: true,
      label: 'Phản ứng mãnh liệt ở nhiệt độ thường',
      summary: 'Chạy nhanh trên mặt nước, tỏa nhiệt mạnh, tạo dung dịch kiềm KOH và giải phóng khí H₂ (có thể bùng cháy với ngọn lửa màu tím nhạt).',
      equations: ['2K + 2H₂O → 2KOH + H₂↑'],
    },
    acidReaction: {
      reacts: true,
      label: 'Phản ứng cực mạnh (nguy hiểm)',
      summary: 'Phản ứng rất mãnh liệt với dung dịch HCl, H₂SO₄ loãng giải phóng khí H₂; thực tế không cho trực tiếp K vào acid để tránh gây nổ.',
      equations: ['2K + 2HCl → 2KCl + H₂↑', '2K + H₂SO₄ → K₂SO₄ + H₂↑'],
      note: 'Trong dung dịch acid, K còn phản ứng đồng thời với nước.',
    },
    saltReaction: {
      reacts: true,
      label: 'Tác dụng với nước trước, tạo kết tủa hydroxide',
      summary: 'Không đẩy trực tiếp kim loại yếu hơn ra khỏi dung dịch muối; K phản ứng với nước tạo KOH, sau đó KOH phản ứng với muối (ví dụ CuSO₄) tạo kết tủa Cu(OH)₂.',
      equations: [
        '2K + 2H₂O → 2KOH + H₂↑',
        '2KOH + CuSO₄ → Cu(OH)₂↓ + K₂SO₄',
      ],
      note: 'Không thu được kim loại Cu tự do trong dung dịch nước.',
    },
    keyFact: 'Kim loại hoạt động mạnh nhất trong dãy KHTN 9; dễ bị oxi hóa nhanh ngoài không khí nên thường được bảo quản ngâm trong dầu hỏa.',
  },
  {
    id: 'Na',
    symbol: 'Na',
    viName: 'Natri',
    iupacName: 'Sodium',
    atomicMass: 23,
    position: 2,
    colorHex: '#EA580C',
    gradientTopHex: '#F97316',
    gradientBottomHex: '#9A3412',
    group: 'strong',
    groupLabel: 'Hoạt động mạnh',
    mnemonicWord: 'Nào',
    waterReaction: {
      reacts: true,
      label: 'Phản ứng mạnh ở nhiệt độ thường',
      summary: 'Nóng chảy thành giọt tròn chạy trên mặt nước, sủi bọt khí H₂ mạnh, tạo dung dịch kiềm NaOH làm phenolphthalein hóa hồng.',
      equations: ['2Na + 2H₂O → 2NaOH + H₂↑'],
    },
    acidReaction: {
      reacts: true,
      label: 'Phản ứng rất mãnh liệt',
      summary: 'Phản ứng dữ dội với HCl, H₂SO₄ loãng giải phóng khí H₂ và tỏa nhiệt lớn.',
      equations: ['2Na + 2HCl → 2NaCl + H₂↑', '2Na + H₂SO₄ → Na₂SO₄ + H₂↑'],
      note: 'Không thực hiện phản ứng trực tiếp trong phòng thí nghiệm phổ thông vì nguy cơ bắn acid.',
    },
    saltReaction: {
      reacts: true,
      label: 'Phản ứng với nước trước tạo kết tủa base',
      summary: 'Na tác dụng với H₂O trong dung dịch muối tạo NaOH và khí H₂, sau đó NaOH kết tủa ion kim loại (như Cu²⁺ tạo Cu(OH)₂ màu xanh lam).',
      equations: [
        '2Na + 2H₂O → 2NaOH + H₂↑',
        '2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄',
      ],
    },
    keyFact: 'Kim loại kiềm mềm (cắt được bằng dao), nhẹ hơn nước (D ≈ 0,97 g/cm³), bảo quản trong dầu hỏa.',
  },
  {
    id: 'Ca',
    symbol: 'Ca',
    viName: 'Canxi',
    iupacName: 'Calcium',
    atomicMass: 40,
    position: 3,
    colorHex: '#F97316',
    gradientTopHex: '#FB923C',
    gradientBottomHex: '#C2410C',
    group: 'strong',
    groupLabel: 'Hoạt động mạnh',
    mnemonicWord: 'Cần',
    waterReaction: {
      reacts: true,
      label: 'Phản ứng ở nhiệt độ thường',
      summary: 'Sủi bọt khí H₂ mạnh, tạo dung dịch Ca(OH)₂ ít tan nên nước hơi vẩn đục nhẹ và có tính kiềm.',
      equations: ['Ca + 2H₂O → Ca(OH)₂ + H₂↑'],
    },
    acidReaction: {
      reacts: true,
      label: 'Phản ứng nhanh giải phóng khí H₂',
      summary: 'Tan nhanh trong dung dịch HCl giải phóng khí H₂; với H₂SO₄ loãng tạo lớp CaSO₄ ít tan.',
      equations: ['Ca + 2HCl → CaCl₂ + H₂↑', 'Ca + H₂SO₄ → CaSO₄↓ + H₂↑'],
    },
    saltReaction: {
      reacts: true,
      label: 'Phản ứng với nước trước trong dung dịch',
      summary: 'Ca phản ứng với nước tạo Ca(OH)₂ và khí H₂, sau đó Ca(OH)₂ tạo kết tủa với muối đồng hoặc muối bạc.',
      equations: [
        'Ca + 2H₂O → Ca(OH)₂ + H₂↑',
        'Ca(OH)₂ + CuCl₂ → Cu(OH)₂↓ + CaCl₂',
      ],
    },
    keyFact: 'Kim loại kiềm thổ hoạt động mạnh, là thành phần thiết yếu cấu tạo xương và răng dưới dạng hợp chất.',
  },
  {
    id: 'Mg',
    symbol: 'Mg',
    viName: 'Magie',
    iupacName: 'Magnesium',
    atomicMass: 24,
    position: 4,
    colorHex: '#F59E0B',
    gradientTopHex: '#FBBF24',
    gradientBottomHex: '#B45309',
    group: 'medium',
    groupLabel: 'Hoạt động trung bình',
    mnemonicWord: 'May',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng ở nhiệt độ thường',
      summary: 'Hầu như không tác dụng với nước lạnh ở nhiệt độ thường (chỉ phản ứng rất chậm với nước nóng tạo Mg(OH)₂).',
    },
    acidReaction: {
      reacts: true,
      label: 'Phản ứng mạnh với acid loãng',
      summary: 'Tan nhanh trong dung dịch HCl và H₂SO₄ loãng, sủi bọt khí H₂ liên tục, dung dịch thu được không màu.',
      equations: ['Mg + 2HCl → MgCl₂ + H₂↑', 'Mg + H₂SO₄ → MgSO₄ + H₂↑'],
    },
    saltReaction: {
      reacts: true,
      label: 'Đẩy kim loại yếu hơn (từ Al đến Au)',
      summary: 'Mg đứng trước Zn, Fe, Pb, Cu, Ag nên đẩy trực tiếp các kim loại này ra khỏi dung dịch muối.',
      equations: ['Mg + CuSO₄ → MgSO₄ + Cu↓', 'Mg + FeSO₄ → MgSO₄ + Fe↓'],
    },
    keyFact: 'Cháy sáng chói trong không khí với ngọn lửa trắng lóa, được dùng chế tạo pháo sáng và hợp kim siêu nhẹ.',
  },
  {
    id: 'Al',
    symbol: 'Al',
    viName: 'Nhôm',
    iupacName: 'Aluminium',
    atomicMass: 27,
    position: 5,
    colorHex: '#EAB308',
    gradientTopHex: '#FACC15',
    gradientBottomHex: '#A16207',
    group: 'medium',
    groupLabel: 'Hoạt động trung bình',
    mnemonicWord: 'Áo',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng ở nhiệt độ thường',
      summary: 'Bề mặt Al có lớp màng oxide Al₂O₃ rất mỏng, bền vững bảo vệ nên không phản ứng với nước ở điều kiện thường.',
    },
    acidReaction: {
      reacts: true,
      label: 'Phản ứng tốt với acid loãng',
      summary: 'Sau khi lớp màng Al₂O₃ tan, Al phản ứng mạnh với HCl và H₂SO₄ loãng giải phóng nhiều khí H₂.',
      equations: [
        '2Al + 6HCl → 2AlCl₃ + 3H₂↑',
        '2Al + 3H₂SO₄ → Al₂(SO₄)₃ + 3H₂↑',
      ],
      note: 'Al còn tan được trong dung dịch kiềm mạnh (NaOH, KOH).',
    },
    saltReaction: {
      reacts: true,
      label: 'Đẩy kim loại đứng sau Al khỏi dung dịch muối',
      summary: 'Al đẩy được Zn, Fe, Pb, Cu, Ag ra khỏi dung dịch muối của chúng.',
      equations: [
        '2Al + 3CuSO₄ → Al₂(SO₄)₃ + 3Cu↓',
        '2Al + 3FeCl₂ → 2AlCl₃ + 3Fe↓',
      ],
    },
    keyFact: 'Kim loại phổ biến nhất trong vỏ Trái Đất; nhẹ, dẫn điện tốt và bền trong không khí nhờ màng Al₂O₃ tự bảo vệ.',
  },
  {
    id: 'Zn',
    symbol: 'Zn',
    viName: 'Kẽm',
    iupacName: 'Zinc',
    atomicMass: 65,
    position: 6,
    colorHex: '#84CC16',
    gradientTopHex: '#A3E635',
    gradientBottomHex: '#4D7C0F',
    group: 'medium',
    groupLabel: 'Hoạt động trung bình',
    mnemonicWord: 'Giáp',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng ở nhiệt độ thường',
      summary: 'Không phản ứng với nước ở nhiệt độ thường.',
    },
    acidReaction: {
      reacts: true,
      label: 'Phản ứng vừa phải, đều đặn',
      summary: 'Tác dụng với dung dịch HCl, H₂SO₄ loãng giải phóng khí H₂ đều đặn — đây là phản ứng chuẩn để điều chế H₂ trong phòng thí nghiệm.',
      equations: ['Zn + 2HCl → ZnCl₂ + H₂↑', 'Zn + H₂SO₄ → ZnSO₄ + H₂↑'],
    },
    saltReaction: {
      reacts: true,
      label: 'Đẩy Fe, Pb, Cu, Ag khỏi dung dịch muối',
      summary: 'Nhúng thanh kẽm vào dung dịch CuSO₄: màu xanh lam nhạt dần và có lớp đồng đỏ bám trên thanh kẽm.',
      equations: ['Zn + CuSO₄ → ZnSO₄ + Cu↓', 'Zn + 2AgNO₃ → Zn(NO₃)₂ + 2Ag↓'],
    },
    keyFact: 'Dùng để mạ bảo vệ thép chống gỉ (tôn mạ kẽm) và làm vỏ pin khô, điều chế khí H₂ trong phòng thí nghiệm.',
  },
  {
    id: 'Fe',
    symbol: 'Fe',
    viName: 'Sắt',
    iupacName: 'Iron',
    atomicMass: 56,
    position: 7,
    colorHex: '#22C55E',
    gradientTopHex: '#4ADE80',
    gradientBottomHex: '#15803D',
    group: 'medium',
    groupLabel: 'Hoạt động trung bình',
    mnemonicWord: 'Sắt',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng ở nhiệt độ thường',
      summary: 'Không phản ứng với nước tinh khiết ở nhiệt độ thường (chỉ bị gỉ chậm khi có đồng thời O₂ và hơi ẩm).',
    },
    acidReaction: {
      reacts: true,
      label: 'Tạo muối sắt(II) và khí H₂',
      summary: 'Fe tan dần trong dung dịch HCl hoặc H₂SO₄ loãng, sủi bọt khí H₂, dung dịch chuyển sang màu xanh lục nhạt của muối Fe(II).',
      equations: ['Fe + 2HCl → FeCl₂ + H₂↑', 'Fe + H₂SO₄ → FeSO₄ + H₂↑'],
    },
    saltReaction: {
      reacts: true,
      label: 'Đẩy Pb, Cu, Ag khỏi dung dịch muối',
      summary: 'Thí nghiệm kinh điển: đinh sắt trong dung dịch CuSO₄ có lớp đồng màu đỏ bám ngoài, màu xanh lam của dung dịch nhạt dần chuyển lục nhạt.',
      equations: ['Fe + CuSO₄ → FeSO₄ + Cu↓', 'Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓'],
    },
    keyFact: 'Kim loại trụ cột trong công nghiệp luyện kim (gang, thép); trong phản ứng với acid loãng và muối Cu²⁺ chỉ tạo hợp chất Fe(II).',
  },
  {
    id: 'Pb',
    symbol: 'Pb',
    viName: 'Chì',
    iupacName: 'Lead',
    atomicMass: 207,
    position: 8,
    colorHex: '#0EA5E9',
    gradientTopHex: '#38BDF8',
    gradientBottomHex: '#0369A1',
    group: 'medium',
    groupLabel: 'Hoạt động trung bình',
    mnemonicWord: 'Phải',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng ở nhiệt độ thường',
      summary: 'Không tác dụng với nước ở nhiệt độ thường.',
    },
    acidReaction: {
      reacts: true,
      label: 'Phản ứng chậm với HCl; thụ động bề mặt với H₂SO₄ loãng',
      summary: 'Đứng trước (H) nên có thể tác dụng chậm với HCl loãng (tạo PbCl₂ ít tan) giải phóng H₂; với H₂SO₄ loãng tạo lớp muối PbSO₄ không tan bám kín bề mặt làm phản ứng nhanh chóng dừng lại.',
      equations: ['Pb + 2HCl → PbCl₂↓ + H₂↑'],
      note: 'Với H₂SO₄ loãng, màng PbSO₄ bảo vệ ngăn cản phản ứng tiếp diễn.',
    },
    saltReaction: {
      reacts: true,
      label: 'Đẩy Cu, Ag khỏi dung dịch muối tan',
      summary: 'Pb đứng trước Cu và Ag nên đẩy được Cu, Ag ra khỏi dung dịch muối tan như Cu(NO₃)₂, AgNO₃.',
      equations: ['Pb + Cu(NO₃)₂ → Pb(NO₃)₂ + Cu↓', 'Pb + 2AgNO₃ → Pb(NO₃)₂ + 2Ag↓'],
      note: 'Với CuSO₄, lớp PbSO₄ ít tan có thể làm chậm bề mặt phản ứng.',
    },
    keyFact: 'Kim loại nặng màu xám xanh, rất mềm, khối lượng riêng lớn (11,3 g/cm³); dùng làm bản cực ắc quy và tấm chắn tia X.',
  },
  {
    id: 'H',
    symbol: '(H)',
    viName: 'Hiđro',
    iupacName: 'Hydrogen',
    atomicMass: 1,
    position: 9,
    colorHex: '#2563EB',
    gradientTopHex: '#3B82F6',
    gradientBottomHex: '#1E3A8A',
    group: 'reference',
    groupLabel: 'Mốc so sánh (phi kim)',
    isNonMetalLandmark: true,
    mnemonicWord: 'Hỏi',
    waterReaction: {
      reacts: false,
      label: 'Không áp dụng (là mốc phi kim)',
      summary: 'Hiđro là phi kim được đặt trong dãy để làm ranh giới so sánh khả năng phản ứng với dung dịch acid loãng.',
    },
    acidReaction: {
      reacts: false,
      label: 'Ranh giới acid loãng (HCl, H₂SO₄)',
      summary: 'Kim loại đứng TRƯỚC (H) đẩy được H₂ ra khỏi dung dịch acid HCl, H₂SO₄ loãng. Kim loại đứng SAU (H) không có phản ứng này.',
      equations: ['Kim loại (trước H) + 2HCl → Muối + H₂↑'],
    },
    saltReaction: {
      reacts: false,
      label: 'Khí H₂ khử được oxide của kim loại trung bình/yếu ở nhiệt độ cao',
      summary: 'Ở nhiệt độ cao, khí H₂ có thể khử các oxide như CuO, Fe₂O₃ thành kim loại tự do.',
      equations: ['CuO + H₂ —(t°)→ Cu + H₂O'],
    },
    keyFact: 'Mốc chuẩn quan trọng nhất của dãy hoạt động hóa học: chia kim loại thành nhóm đẩy được H₂ khỏi acid loãng và nhóm không đẩy được.',
  },
  {
    id: 'Cu',
    symbol: 'Cu',
    viName: 'Đồng',
    iupacName: 'Copper',
    atomicMass: 64,
    position: 10,
    colorHex: '#06B6D4',
    gradientTopHex: '#22D3EE',
    gradientBottomHex: '#0E7490',
    group: 'weak',
    groupLabel: 'Hoạt động yếu',
    mnemonicWord: 'Cửa',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng',
      summary: 'Không tác dụng với nước ở mọi nhiệt độ thông thường.',
    },
    acidReaction: {
      reacts: false,
      label: 'Không phản ứng với HCl, H₂SO₄ loãng',
      summary: 'Vì Cu đứng sau (H) nên không đẩy được khí H₂ ra khỏi dung dịch acid HCl hoặc H₂SO₄ loãng.',
      note: 'Cu chỉ tan trong dung dịch H₂SO₄ đặc nóng hoặc HNO₃.',
    },
    saltReaction: {
      reacts: true,
      label: 'Đẩy Ag, Au ra khỏi dung dịch muối',
      summary: 'Ngâm dây đồng vào dung dịch AgNO₃: có tinh thể bạc trắng sáng bám ngoài dây đồng, dung dịch không màu chuyển dần sang màu xanh lam của Cu(NO₃)₂.',
      equations: ['Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓'],
    },
    keyFact: 'Kim loại màu đỏ cam đặc trưng, dẫn điện và dẫn nhiệt đứng thứ hai (chỉ sau Ag), ứng dụng rộng rãi làm dây dẫn điện.',
  },
  {
    id: 'Ag',
    symbol: 'Ag',
    viName: 'Bạc',
    iupacName: 'Silver',
    atomicMass: 108,
    position: 11,
    colorHex: '#94A3B8',
    gradientTopHex: '#CBD5E1',
    gradientBottomHex: '#475569',
    group: 'weak',
    groupLabel: 'Hoạt động yếu',
    mnemonicWord: 'Á',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng',
      summary: 'Không phản ứng với nước và không bị oxi hóa bởi oxygen trong không khí ở nhiệt độ thường.',
    },
    acidReaction: {
      reacts: false,
      label: 'Không phản ứng với HCl, H₂SO₄ loãng',
      summary: 'Đứng sau (H) nên hoàn toàn không tác dụng với dung dịch HCl và H₂SO₄ loãng.',
    },
    saltReaction: {
      reacts: false,
      label: 'Không đẩy được Cu và các kim loại đứng trước',
      summary: 'Không phản ứng với dung dịch CuSO₄ hoặc FeSO₄; chỉ có thể đẩy Au khỏi dung dịch muối vàng (nếu có).',
      equations: ['Ag + CuSO₄ → Không phản ứng'],
    },
    keyFact: 'Kim loại dẫn điện và dẫn nhiệt tốt nhất trong tất cả các kim loại; bề mặt trắng sáng ánh kim dùng làm trang sức, gương soi, tiếp điểm điện.',
  },
  {
    id: 'Au',
    symbol: 'Au',
    viName: 'Vàng',
    iupacName: 'Gold',
    atomicMass: 197,
    position: 12,
    colorHex: '#EAB308',
    gradientTopHex: '#FDE047',
    gradientBottomHex: '#A16207',
    group: 'weak',
    groupLabel: 'Hoạt động yếu',
    mnemonicWord: 'Âu',
    waterReaction: {
      reacts: false,
      label: 'Không phản ứng',
      summary: 'Hoàn toàn trơ với nước và hơi ẩm ở mọi điều kiện thông thường.',
    },
    acidReaction: {
      reacts: false,
      label: 'Không phản ứng với HCl, H₂SO₄ loãng',
      summary: 'Không tan trong các dung dịch acid thông thường kể cả HNO₃ đặc hoặc H₂SO₄ đặc nóng (chỉ tan trong nước cường toan).',
    },
    saltReaction: {
      reacts: false,
      label: 'Không đẩy được kim loại đứng trước',
      summary: 'Au là kim loại hoạt động yếu nhất trong dãy, không đẩy được kim loại nào đứng trước ra khỏi dung dịch muối.',
      equations: ['Au + AgNO₃ → Không phản ứng'],
    },
    keyFact: 'Kim loại quý màu vàng rực rỡ, dẻo nhất và rất bền hóa học trong tự nhiên nên thường tồn tại ở dạng đơn chất.',
  },
];

export const ACTIVITY_GROUPS: ActivityGroupInfo[] = [
  {
    id: 'strong',
    title: 'Hoạt động mạnh',
    description: 'Phản ứng với nước ở nhiệt độ thường tạo base và khí H₂.',
    accentHex: '#F97316',
    startIndex: 0,
    endIndex: 2,
    memberIds: ['K', 'Na', 'Ca'],
  },
  {
    id: 'medium',
    title: 'Hoạt động trung bình',
    description: 'Phản ứng với dung dịch acid loãng (HCl, H₂SO₄ loãng) giải phóng khí H₂.',
    accentHex: '#22C55E',
    startIndex: 3,
    endIndex: 7,
    memberIds: ['Mg', 'Al', 'Zn', 'Fe', 'Pb'],
  },
  {
    id: 'weak',
    title: 'Hoạt động yếu',
    description: 'Không phản ứng với dung dịch acid loãng thông thường.',
    accentHex: '#38BDF8',
    startIndex: 9,
    endIndex: 11,
    memberIds: ['Cu', 'Ag', 'Au'],
  },
];

export interface MnemonicToken {
  word: string;
  elementId: string | null;
}

export const MNEMONIC_TOKENS: MnemonicToken[] = [
  { word: 'Khi', elementId: 'K' },
  { word: 'Nào', elementId: 'Na' },
  { word: 'Cần', elementId: 'Ca' },
  { word: 'May', elementId: 'Mg' },
  { word: 'Áo', elementId: 'Al' },
  { word: 'Giáp', elementId: 'Zn' },
  { word: 'Sắt', elementId: 'Fe' },
  { word: 'Phải', elementId: 'Pb' },
  { word: 'Hỏi', elementId: 'H' },
  { word: 'Cửa', elementId: 'Cu' },
  { word: 'Hàng', elementId: null },
  { word: 'Á', elementId: 'Ag' },
  { word: 'Phi', elementId: null },
  { word: 'Âu', elementId: 'Au' },
];

export const REAGENT_OPTIONS: ReagentOption[] = [
  {
    id: 'water',
    label: 'Nước H₂O',
    shortLabel: 'Nước H₂O',
    formula: 'H₂O',
  },
  {
    id: 'acid',
    label: 'Dung dịch HCl / H₂SO₄ loãng',
    shortLabel: 'HCl / H₂SO₄ loãng',
    formula: 'HCl / H₂SO₄',
  },
  {
    id: 'cuso4',
    label: 'Dung dịch CuSO₄',
    shortLabel: 'Dd CuSO₄',
    formula: 'CuSO₄',
  },
  {
    id: 'agno3',
    label: 'Dung dịch AgNO₃',
    shortLabel: 'Dd AgNO₃',
    formula: 'AgNO₃',
  },
];

export const METALS_ONLY = REACTIVITY_ELEMENTS.filter((el) => !el.isNonMetalLandmark);

export function predictReaction(metalId: string, reagentId: ReagentId): ReactionPrediction {
  const el = REACTIVITY_ELEMENTS.find((item) => item.id === metalId);
  if (!el || el.isNonMetalLandmark) {
    return {
      reacts: false,
      statusText: 'Vui lòng chọn một kim loại',
      phenomenon: 'Hãy chọn một kim loại trên bảng (từ K đến Au, trừ mốc (H)) để dự đoán phản ứng.',
      equations: [],
    };
  }

  const isAlkaliOrAlkaline = metalId === 'K' || metalId === 'Na' || metalId === 'Ca';
  const isBeforeH = el.position < 9; // Mg..Pb + K..Ca
  const isBeforeCu = el.position < 10; // Mg..Pb + K..Ca
  const isBeforeAg = el.position < 11; // K..Cu

  if (reagentId === 'water') {
    if (isAlkaliOrAlkaline) {
      if (metalId === 'K') {
        return {
          reacts: true,
          statusText: 'Có phản ứng',
          phenomenon: 'Mẫu Kali nóng chảy, chạy nhanh trên mặt nước, tỏa nhiệt mạnh khiến khí H₂ thoát ra có thể bùng cháy ngọn lửa tím nhạt; dung dịch làm quỳ tím hóa xanh.',
          equations: ['2K + 2H₂O → 2KOH + H₂↑'],
        };
      }
      if (metalId === 'Na') {
        return {
          reacts: true,
          statusText: 'Có phản ứng',
          phenomenon: 'Mẫu Natri nóng chảy thành giọt tròn chạy trên mặt nước, sủi bọt khí H₂ không màu mạnh và dung dịch thu được có tính kiềm (NaOH).',
          equations: ['2Na + 2H₂O → 2NaOH + H₂↑'],
        };
      }
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Canxi chìm xuống và sủi bọt khí H₂ mạnh, dung dịch hơi đục nhẹ do Ca(OH)₂ ít tan tạo thành.',
        equations: ['Ca + 2H₂O → Ca(OH)₂ + H₂↑'],
      };
    }

    return {
      reacts: false,
      statusText: 'Không phản ứng',
      phenomenon: `${el.viName} (${el.symbol}) không phản ứng với nước ở nhiệt độ thường. Không có bọt khí thoát ra.`,
      equations: [`${el.symbol} + H₂O (thường) → Không phản ứng`],
    };
  }

  if (reagentId === 'acid') {
    if (!isBeforeH) {
      return {
        reacts: false,
        statusText: 'Không phản ứng',
        phenomenon: `${el.viName} (${el.symbol}) đứng sau (H) trong dãy hoạt động hóa học nên không đẩy được hydrogen ra khỏi dung dịch HCl hoặc H₂SO₄ loãng.`,
        equations: [`${el.symbol} + HCl / H₂SO₄ (loãng) → Không phản ứng`],
      };
    }

    if (isAlkaliOrAlkaline) {
      return {
        reacts: true,
        statusText: 'Có phản ứng (rất mãnh liệt)',
        phenomenon: `${el.viName} (${el.symbol}) phản ứng cực kỳ mãnh liệt với dung dịch acid loãng, sủi bọt khí H₂ dày đặc và tỏa nhiệt lớn.`,
        equations:
          metalId === 'Ca'
            ? ['Ca + 2HCl → CaCl₂ + H₂↑', 'Ca + H₂SO₄ → CaSO₄↓ + H₂↑']
            : [
                `2${el.symbol} + 2HCl → 2${el.symbol}Cl + H₂↑`,
                `2${el.symbol} + H₂SO₄ → ${el.symbol}₂SO₄ + H₂↑`,
              ],
        note: 'Lưu ý an toàn: Không cho trực tiếp kim loại kiềm vào acid trong thực hành phổ thông.',
      };
    }

    if (metalId === 'Mg') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Kim loại Magie tan nhanh, sủi bọt khí H₂ không màu mạnh, dung dịch thu được trong suốt không màu.',
        equations: ['Mg + 2HCl → MgCl₂ + H₂↑', 'Mg + H₂SO₄ → MgSO₄ + H₂↑'],
      };
    }
    if (metalId === 'Al') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Sau vài giây hòa tan lớp màng oxide, Nhôm tan nhanh và sủi bọt khí H₂ mạnh mẽ.',
        equations: ['2Al + 6HCl → 2AlCl₃ + 3H₂↑', '2Al + 3H₂SO₄ → Al₂(SO₄)₃ + 3H₂↑'],
      };
    }
    if (metalId === 'Zn') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Viên Kẽm tan dần, sủi bọt khí H₂ đều đặn không màu, dung dịch vẫn trong suốt.',
        equations: ['Zn + 2HCl → ZnCl₂ + H₂↑', 'Zn + H₂SO₄ → ZnSO₄ + H₂↑'],
      };
    }
    if (metalId === 'Fe') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Sắt tan dần, sủi bọt khí H₂ không màu, dung dịch chuyển dần từ không màu sang xanh lục nhạt (Fe²⁺).',
        equations: ['Fe + 2HCl → FeCl₂ + H₂↑', 'Fe + H₂SO₄ → FeSO₄ + H₂↑'],
      };
    }
    return {
      reacts: true,
      statusText: 'Có phản ứng (chậm)',
      phenomenon: 'Chì phản ứng chậm với HCl loãng tạo khí H₂; với H₂SO₄ loãng tạo lớp màng PbSO₄ không tan bọc kín làm phản ứng nhanh chóng ngừng lại.',
      equations: ['Pb + 2HCl → PbCl₂↓ + H₂↑'],
      note: 'Với H₂SO₄ loãng, bề mặt Pb bị thụ động bởi lớp kết tủa PbSO₄.',
    };
  }

  if (reagentId === 'cuso4') {
    if (isAlkaliOrAlkaline) {
      const hydroxide = metalId === 'Ca' ? 'Ca(OH)₂' : `${metalId}OH`;
      const sulfate = metalId === 'Ca' ? 'CaSO₄' : `${metalId}₂SO₄`;
      const step1 =
        metalId === 'Ca'
          ? 'Ca + 2H₂O → Ca(OH)₂ + H₂↑'
          : `2${metalId} + 2H₂O → 2${metalId}OH + H₂↑`;
      const step2 =
        metalId === 'Ca'
          ? `Ca(OH)₂ + CuSO₄ → Cu(OH)₂↓ + ${sulfate}↓`
          : `2${hydroxide} + CuSO₄ → Cu(OH)₂↓ + ${sulfate}`;
      return {
        reacts: true,
        statusText: 'Có phản ứng (qua nước)',
        phenomenon: `${el.viName} (${el.symbol}) phản ứng với nước trước tạo sủi bọt khí H₂, sau đó tạo kết tủa xanh lam keo của Cu(OH)₂ (không thu được kim loại Cu đỏ).`,
        equations: [step1, step2],
        note: 'Đặc điểm quan trọng: Kim loại kiềm/kiềm thổ không đẩy trực tiếp Cu từ dung dịch muối.',
      };
    }

    if (!isBeforeCu) {
      return {
        reacts: false,
        statusText: 'Không phản ứng',
        phenomenon: `${el.viName} (${el.symbol}) không đứng trước Đồng (Cu) nên không đẩy được Cu ra khỏi dung dịch CuSO₄; màu xanh lam giữ nguyên.`,
        equations: [`${el.symbol} + CuSO₄ → Không phản ứng`],
      };
    }

    if (metalId === 'Mg') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Có lớp đồng màu đỏ bám lên thanh Mg, màu xanh lam của dung dịch CuSO₄ nhạt dần đến mất màu.',
        equations: ['Mg + CuSO₄ → MgSO₄ + Cu↓'],
      };
    }
    if (metalId === 'Al') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Xuất hiện lớp kim loại đồng màu đỏ bám ngoài thanh Nhôm, màu xanh lam của dung dịch nhạt dần.',
        equations: ['2Al + 3CuSO₄ → Al₂(SO₄)₃ + 3Cu↓'],
      };
    }
    if (metalId === 'Zn') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Lớp đồng màu đỏ nâu bám ngoài thanh Kẽm, màu xanh lam của dung dịch CuSO₄ nhạt dần thành không màu.',
        equations: ['Zn + CuSO₄ → ZnSO₄ + Cu↓'],
      };
    }
    if (metalId === 'Fe') {
      return {
        reacts: true,
        statusText: 'Có phản ứng',
        phenomenon: 'Đinh sắt phủ lớp đồng màu đỏ gạch, dung dịch chuyển dần từ xanh lam sang màu xanh lục nhạt của FeSO₄.',
        equations: ['Fe + CuSO₄ → FeSO₄ + Cu↓'],
      };
    }
    return {
      reacts: true,
      statusText: 'Có phản ứng (rất chậm)',
      phenomenon: 'Chì đứng trước Cu nhưng khi tiếp xúc với CuSO₄ dễ tạo lớp PbSO₄ ít tan cản trở bề mặt (phản ứng tốt hơn với Cu(NO₃)₂).',
      equations: ['Pb + CuSO₄ → PbSO₄↓ + Cu↓'],
      note: 'Trong thực tế, lớp PbSO₄ không tan làm phản ứng nhanh chóng chậm lại.',
    };
  }

  // reagentId === 'agno3'
  if (isAlkaliOrAlkaline) {
    const hydroxide = metalId === 'Ca' ? 'Ca(OH)₂' : `${metalId}OH`;
    const nitrate = metalId === 'Ca' ? 'Ca(NO₃)₂' : `${metalId}NO₃`;
    const step1 =
      metalId === 'Ca'
        ? 'Ca + 2H₂O → Ca(OH)₂ + H₂↑'
        : `2${metalId} + 2H₂O → 2${metalId}OH + H₂↑`;
    const step2 =
      metalId === 'Ca'
        ? `Ca(OH)₂ + 2AgNO₃ → Ag₂O↓ + ${nitrate} + H₂O`
        : `2${hydroxide} + 2AgNO₃ → Ag₂O↓ + 2${nitrate} + H₂O`;
    return {
      reacts: true,
      statusText: 'Có phản ứng (qua nước)',
      phenomenon: `${el.viName} phản ứng với nước giải phóng khí H₂, sau đó sinh ra kết tủa Ag₂O màu nâu đen.`,
      equations: [step1, step2],
    };
  }

  if (!isBeforeAg) {
    return {
      reacts: false,
      statusText: 'Không phản ứng',
      phenomenon: `${el.viName} (${el.symbol}) không đứng trước Bạc (Ag) nên không đẩy được Ag ra khỏi dung dịch AgNO₃.`,
      equations: [`${el.symbol} + AgNO₃ → Không phản ứng`],
    };
  }

  if (metalId === 'Cu') {
    return {
      reacts: true,
      statusText: 'Có phản ứng',
      phenomenon: 'Xuất hiện tinh thể Bạc màu trắng xám bám sáng lấp lánh trên dây Đồng; dung dịch từ không màu chuyển dần sang màu xanh lam đặc trưng của Cu(NO₃)₂.',
      equations: ['Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag↓'],
    };
  }

  if (metalId === 'Al') {
    return {
      reacts: true,
      statusText: 'Có phản ứng',
      phenomenon: 'Bạc kim loại màu trắng sáng kết tủa bám ngoài lá Nhôm, dung dịch vẫn trong suốt không màu.',
      equations: ['Al + 3AgNO₃ → Al(NO₃)₃ + 3Ag↓'],
    };
  }

  return {
    reacts: true,
    statusText: 'Có phản ứng',
    phenomenon: `Có lớp Bạc màu trắng xám kết tủa bám trên bề mặt ${el.viName} (${el.symbol}); ${metalId === 'Fe' ? 'dung dịch chuyển dần sang xanh lục nhạt (Fe²⁺)' : 'dung dịch vẫn không màu'}.`,
    equations: [`${el.symbol} + 2AgNO₃ → ${el.symbol}(NO₃)₂ + 2Ag↓`],
  };
}
