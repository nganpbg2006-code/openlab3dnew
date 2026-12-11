export type HoachatMatterState = 'solid' | 'liquid';
export type HoachatChemicalId = 'zn' | 's' | 'caco3' | 'cuso4' | 'br2' | 'hcl' | 'h2so4' | 'naoh';

export interface HoachatReactionEquation {
  equation: string;
  description: string;
}

export interface HoachatChemicalSpec {
  id: HoachatChemicalId;
  archetype:
    | 'chemical-bottle-zn'
    | 'chemical-bottle-s'
    | 'chemical-bottle-caco3'
    | 'chemical-bottle-cuso4'
    | 'chemical-bottle-br2'
    | 'chemical-bottle-hcl'
    | 'chemical-bottle-h2so4'
    | 'chemical-bottle-naoh-solid';
  order: number;
  nameVi: string;
  nameIupac: string;
  formula: string;
  molarMass: string;
  state: HoachatMatterState;
  stateLabelVi: string;
  colorDescription: string;
  swatchHex: string;
  amountLabel: string;
  initialCapacity: number;
  densityGPerCm3: number;
  liquidColorHex?: number;
  liquidStreamHex?: number;
  labelStyle: 'yellow-border' | 'stb-yellow' | 'classic-white' | 'hcl-ghs' | 'naoh-ar';
  labelTitle: string;
  labelFormula: string;
  labelAmount: string;
  physicalProperties: string[];
  chemicalProperties: string[];
  reactions: HoachatReactionEquation[];
  storageNotes: string[];
  safetyWarning: string;
  openWarning?: string;
}

export const HOACHAT_CHEMICALS: HoachatChemicalSpec[] = [
  {
    id: 'zn',
    archetype: 'chemical-bottle-zn',
    order: 1,
    nameVi: 'Kẽm (Zinc)',
    nameIupac: 'Zinc',
    formula: 'Zn',
    molarMass: '65,38 g/mol',
    state: 'solid',
    stateLabelVi: 'Rắn (hạt)',
    colorDescription: 'Xám ánh bạc, có ánh kim',
    swatchHex: '#94A3B8',
    amountLabel: '100 g (độ tinh khiết 99%)',
    initialCapacity: 100,
    densityGPerCm3: 7.14,
    labelStyle: 'yellow-border',
    labelTitle: 'Zinc (kẽm)',
    labelFormula: 'Zn',
    labelAmount: '100 g (99%)',
    physicalProperties: [
      'Kim loại màu trắng xám có ánh kim, dẫn điện và dẫn nhiệt tốt.',
      'Khối lượng riêng D = 7,14 g/cm³; nhiệt độ nóng chảy 419,5 °C.',
      'Không tan trong nước; ở dạng hạt hoặc mảnh nhỏ có diện tích tiếp xúc lớn.',
    ],
    chemicalProperties: [
      'Kim loại có tính khử trung bình, tác dụng dễ dàng với dung dịch acid (HCl, H₂SO₄ loãng) giải phóng khí H₂.',
      'Tác dụng với phi kim (O₂, Cl₂, S) khi đun nóng và đẩy được kim loại yếu hơn (như Cu) ra khỏi dung dịch muối.',
    ],
    reactions: [
      {
        equation: 'Zn + 2HCl → ZnCl₂ + H₂↑',
        description: 'Điều chế khí hydrogen trong phòng thí nghiệm',
      },
      {
        equation: 'Zn + CuSO₄ → ZnSO₄ + Cu↓',
        description: 'Kẽm đẩy đồng ra khỏi dung dịch muối copper(II) sulfate',
      },
    ],
    storageNotes: [
      'Bảo quản trong lọ nhựa HDPE đậy kín, nơi khô ráo, thoáng mát.',
      'Tránh tiếp xúc với hơi acid, chất oxi hóa mạnh và độ ẩm cao.',
    ],
    safetyWarning:
      'Ít độc hại nhưng bụi kẽm mịn dễ cháy; tránh hít bụi kim loại và rửa tay sau khi thao tác.',
  },
  {
    id: 's',
    archetype: 'chemical-bottle-s',
    order: 2,
    nameVi: 'Lưu huỳnh (Sulfur bột)',
    nameIupac: 'Sulfur',
    formula: 'S',
    molarMass: '32,06 g/mol (S₈: 256,48)',
    state: 'solid',
    stateLabelVi: 'Rắn (bột)',
    colorDescription: 'Vàng chanh tươi, dạng bột mịn',
    swatchHex: '#FDE047',
    amountLabel: '250 g',
    initialCapacity: 250,
    densityGPerCm3: 2.07,
    labelStyle: 'stb-yellow',
    labelTitle: 'Sulfur (bột)',
    labelFormula: 'S',
    labelAmount: '250 g',
    physicalProperties: [
      'Chất rắn dạng bột mịn màu vàng chanh, không tan trong nước, tan tốt trong CS₂.',
      'Khối lượng riêng D ≈ 2,07 g/cm³; nhiệt độ nóng chảy 115,2 °C.',
      'Dẫn điện và dẫn nhiệt rất kém; dễ nghiền mịn.',
    ],
    chemicalProperties: [
      'Phi kim hoạt động trung bình ở nhiệt độ thường, hoạt động mạnh khi đun nóng.',
      'Thể hiện cả tính oxi hóa (tác dụng với kim loại, H₂) và tính khử (cháy trong O₂ tạo SO₂).',
    ],
    reactions: [
      {
        equation: 'S + O₂ —(t°)→ SO₂↑',
        description: 'Cháy trong khí oxygen với ngọn lửa xanh mờ, mùi hắc',
      },
      {
        equation: 'Fe + S —(t°)→ FeS',
        description: 'Phản ứng hóa hợp tạo iron(II) sulfide khi đun nóng',
      },
    ],
    storageNotes: [
      'Đựng trong lọ nhựa trắng đục kín nắp, tránh nguồn nhiệt và tia lửa điện.',
      'Không để chung với chất oxi hóa mạnh như KClO₃, KMnO₄.',
    ],
    safetyWarning:
      'Bột lưu huỳnh dễ bắt lửa; khi cháy sinh ra khí SO₂ gây kích ứng đường hô hấp.',
  },
  {
    id: 'caco3',
    archetype: 'chemical-bottle-caco3',
    order: 3,
    nameVi: 'Calcium carbonate (CaCO₃)',
    nameIupac: 'Calcium carbonate',
    formula: 'CaCO₃',
    molarMass: '100,09 g/mol',
    state: 'solid',
    stateLabelVi: 'Rắn (bột)',
    colorDescription: 'Trắng tinh, dạng bột mịn',
    swatchHex: '#F8FAFC',
    amountLabel: '250 g',
    initialCapacity: 250,
    densityGPerCm3: 2.71,
    labelStyle: 'stb-yellow',
    labelTitle: 'Calcium carbonate',
    labelFormula: 'CaCO₃',
    labelAmount: '250 g',
    physicalProperties: [
      'Chất rắn màu trắng, không mùi, không tan trong nước tinh khiết.',
      'Khối lượng riêng D = 2,71 g/cm³; là thành phần chính của đá vôi, đá phấn.',
      'Tan chậm trong nước có hòa tan khí CO₂ tạo muối tan Ca(HCO₃)₂.',
    ],
    chemicalProperties: [
      'Phản ứng mạnh với dung dịch acid (HCl, HNO₃) sủi bọt khí carbon dioxide (CO₂).',
      'Bị nhiệt phân ở nhiệt độ cao (~900 °C) tạo vôi sống CaO và khí CO₂.',
    ],
    reactions: [
      {
        equation: 'CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O',
        description: 'Điều chế khí CO₂ trong phòng thí nghiệm',
      },
      {
        equation: 'CaCO₃ —(t°)→ CaO + CO₂↑',
        description: 'Phản ứng nhiệt phân đá vôi',
      },
    ],
    storageNotes: [
      'Bảo quản trong lọ nhựa vuông kín nắp, đặt ở nơi khô ráo, tránh ẩm.',
      'Tránh xa khu vực lưu trữ các bình acid mạnh.',
    ],
    safetyWarning:
      'An toàn ở điều kiện thường; tránh hít bụi bột mịn khi cân hoặc sang chiết.',
  },
  {
    id: 'cuso4',
    archetype: 'chemical-bottle-cuso4',
    order: 4,
    nameVi: 'Copper(II) sulfate (CuSO₄ 10%)',
    nameIupac: 'Copper(II) sulfate (aq)',
    formula: 'CuSO₄',
    molarMass: '159,61 g/mol (khan)',
    state: 'liquid',
    stateLabelVi: 'Lỏng',
    colorDescription: 'Dung dịch trong suốt màu xanh lam tươi',
    swatchHex: '#0284C7',
    amountLabel: '100 mL · Nồng độ 10%',
    initialCapacity: 100,
    densityGPerCm3: 1.1,
    liquidColorHex: 0x0369a1,
    liquidStreamHex: 0x0284c7,
    labelStyle: 'classic-white',
    labelTitle: 'Copper(II) sulfate',
    labelFormula: 'CuSO₄ 10%',
    labelAmount: '100 mL',
    physicalProperties: [
      'Dung dịch đồng nhất, trong suốt màu xanh lam đặc trưng của ion Cu²⁺ hydrat hóa.',
      'Nồng độ 10% (theo khối lượng), có khối lượng riêng D ≈ 1,10 g/cm³ ở 20 °C.',
      'Không bay hơi ở nhiệt độ phòng; khi cô cạn kết tinh thành CuSO₄·5H₂O màu xanh lam.',
    ],
    chemicalProperties: [
      'Tác dụng với dung dịch kiềm (NaOH, KOH) tạo kết tủa xanh lam Cu(OH)₂.',
      'Tác dụng với kim loại hoạt động hơn đồng (Fe, Zn, Mg) giải phóng kim loại Cu màu đỏ.',
    ],
    reactions: [
      {
        equation: 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄',
        description: 'Tạo kết tủa copper(II) hydroxide màu xanh lam',
      },
      {
        equation: 'Fe + CuSO₄ → FeSO₄ + Cu↓',
        description: 'Kim loại đồng đỏ bám lên thanh sắt',
      },
      {
        equation: 'Zn + CuSO₄ → ZnSO₄ + Cu↓',
        description: 'Kẽm đẩy đồng đỏ bám xuống đáy bình, dung dịch nhạt màu xanh',
      },
    ],
    storageNotes: [
      'Đựng trong lọ thủy tinh cổ rộng có nút thủy tinh mài đậy kín để tránh bay hơi nước.',
      'Dán nhãn rõ nồng độ và đặt tại kệ hóa chất dung dịch muối.',
    ],
    safetyWarning:
      'Có hại nếu nuốt phải và gây kích ứng mắt; tránh thải trực tiếp lượng lớn ra nguồn nước.',
  },
  {
    id: 'br2',
    archetype: 'chemical-bottle-br2',
    order: 5,
    nameVi: 'Bromine (Br₂ 1 M)',
    nameIupac: 'Bromine water',
    formula: 'Br₂',
    molarMass: '159,81 g/mol',
    state: 'liquid',
    stateLabelVi: 'Lỏng',
    colorDescription: 'Vàng cam đậm trong suốt, có lớp hơi vàng cam nhạt',
    swatchHex: '#D97706',
    amountLabel: '100 mL · Nhãn SGK 1 M (bão hòa thực tế ~0,2 M)',
    initialCapacity: 100,
    densityGPerCm3: 1.03,
    liquidColorHex: 0xd97706,
    liquidStreamHex: 0xf59e0b,
    labelStyle: 'classic-white',
    labelTitle: 'Bromine',
    labelFormula: 'Br₂ (1 M)',
    labelAmount: '100 mL',
    physicalProperties: [
      'Dung dịch trong suốt màu vàng cam đến nâu đỏ tùy nồng độ.',
      'Rất dễ bay hơi ở nhiệt độ thường, luôn có lớp hơi Br₂ màu vàng cam nhạt phía trên mặt thoáng.',
      'Lưu ý khoa học: Theo SGK ghi nhãn 1 M minh họa, nhưng độ tan bão hòa thực tế của Br₂ trong nước ở 20 °C chỉ đạt khoảng 0,21 M (3,5 g/100 mL).',
    ],
    chemicalProperties: [
      'Chất oxi hóa mạnh, dễ dàng tham gia phản ứng cộng làm mất màu đặc trưng với alkene (như ethylene).',
      'Oxi hóa được dung dịch muối iodide (KI) giải phóng iodine (I₂) và tác dụng chậm với nước.',
    ],
    reactions: [
      {
        equation: 'CH₂=CH₂ + Br₂ → BrCH₂–CH₂Br',
        description: 'Phản ứng cộng làm mất màu dung dịch nước bromine',
      },
      {
        equation: 'Br₂ + 2KI → 2KBr + I₂',
        description: 'Bromine đẩy iodine ra khỏi dung dịch muối iodide',
      },
    ],
    storageNotes: [
      'Phải đậy cực kín bằng nút thủy tinh mài, bảo quản nơi thoáng mát.',
      'Thao tác ở nơi thông thoáng, tránh hít phải hơi độc.',
    ],
    safetyWarning:
      'CẢNH BÁO ĐỘC: Hơi Br₂ rất độc, mùi xốc mạnh, gây bỏng da và tổn thương niêm mạc hô hấp.',
    openWarning: 'Độc & dễ bay hơi — cần đậy kín ngay!',
  },
  {
    id: 'hcl',
    archetype: 'chemical-bottle-hcl',
    order: 6,
    nameVi: 'Hydrochloric Acid (HCl 1 M)',
    nameIupac: 'Hydrochloric acid',
    formula: 'HCl',
    molarMass: '36,5 g/mol',
    state: 'liquid',
    stateLabelVi: 'Lỏng',
    colorDescription: 'Trong suốt, không màu như nước',
    swatchHex: '#E0F2FE',
    amountLabel: '250 mL · Nồng độ an toàn PTN 1 M (~3,6%), pH ≈ 0',
    initialCapacity: 250,
    densityGPerCm3: 1.016,
    liquidColorHex: 0xe8f4fc,
    liquidStreamHex: 0xf1f8ff,
    labelStyle: 'hcl-ghs',
    labelTitle: 'Hydrochloric Acid',
    labelFormula: 'HCl 1 M',
    labelAmount: '250 mL',
    physicalProperties: [
      'Dung dịch trong suốt, hoàn toàn không màu như nước; ở nồng độ loãng 1 M (~3,6%) ít bốc khói, pH ≈ 0.',
      'Tan vô hạn trong nước; khối lượng riêng dung dịch 1 M ở 20 °C đạt D ≈ 1,016 g/cm³.',
      'Dẫn điện tốt do phân li hoàn toàn thành ion H⁺ và Cl⁻.',
    ],
    chemicalProperties: [
      'Là acid mạnh đặc trưng: làm giấy quỳ tím chuyển sang màu đỏ.',
      'Tác dụng với kim loại đứng trước hydrogen (Zn, Fe, Mg...) giải phóng khí H₂; tác dụng với muối carbonate và base.',
    ],
    reactions: [
      {
        equation: 'Zn + 2HCl → ZnCl₂ + H₂↑',
        description: 'Sủi bọt khí không màu (khí hydrogen) khi cho kẽm tác dụng',
      },
      {
        equation: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑',
        description: 'Sủi bọt khí CO₂ mạnh khi nhỏ lên bột calcium carbonate',
      },
      {
        equation: 'NaOH + HCl → NaCl + H₂O',
        description: 'Phản ứng trung hòa với dung dịch base tạo muối và nước',
      },
    ],
    storageNotes: [
      'Bảo quản trong lọ thủy tinh trắng cổ rộng có nút thủy tinh mài nhám dạng đầu nấm đậy kín.',
      'Đặt ở kệ acid loãng thoáng mát, tách riêng khỏi kim loại kiềm và muối carbonate.',
    ],
    safetyWarning:
      'CẢNH BÁO KÍCH ỨNG / ĂN MÒN NHẸ: Tránh để bắn vào mắt/da; nếu dính phải rửa ngay dưới vòi nước sạch nhiều lần; luôn đậy kín nút thủy tinh mài sau khi dùng.',
  },
  {
    id: 'h2so4',
    archetype: 'chemical-bottle-h2so4',
    order: 7,
    nameVi: 'Sulfuric acid loãng (H₂SO₄ 1 M)',
    nameIupac: 'Sulfuric acid',
    formula: 'H₂SO₄',
    molarMass: '98 g/mol',
    state: 'liquid',
    stateLabelVi: 'Lỏng',
    colorDescription: 'Trong suốt, không màu như nước',
    swatchHex: '#E0F2FE',
    amountLabel: '250 mL · Nồng độ an toàn PTN 1 M (~9,2% – 10%), pH ≈ 0',
    initialCapacity: 250,
    densityGPerCm3: 1.06,
    liquidColorHex: 0xe8f4fc,
    liquidStreamHex: 0xf1f8ff,
    labelStyle: 'hcl-ghs',
    labelTitle: 'Sulfuric Acid',
    labelFormula: 'H₂SO₄ 1 M (Loãng)',
    labelAmount: '250 mL',
    physicalProperties: [
      'Dung dịch trong suốt, hoàn toàn không màu như nước; ở nồng độ loãng 1 M (~9,2% – 10%) ít bốc khói, pH ≈ 0.',
      'Tan vô hạn trong nước; khối lượng riêng dung dịch 1 M ở 20 °C đạt D ≈ 1,06 g/cm³.',
      'Dẫn điện tốt do phân li hoàn toàn nấc thứ nhất thành ion H⁺ và HSO₄⁻.',
    ],
    chemicalProperties: [
      'Là acid mạnh đặc trưng: làm giấy quỳ tím chuyển sang màu đỏ.',
      'Tác dụng với kim loại đứng trước hydrogen (Zn, Fe, Mg...) giải phóng khí H₂; tác dụng với muối carbonate, base và muối barium (tạo kết tủa trắng BaSO₄ không tan trong acid).',
      'Dây đồng Cu KHÔNG tác dụng với H₂SO₄ loãng (Cu đứng sau H) — chỉ H₂SO₄ đặc nóng mới tác dụng với Cu.',
    ],
    reactions: [
      {
        equation: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑',
        description: 'Sủi bọt khí không màu (khí hydrogen) khi cho kẽm tác dụng',
      },
      {
        equation: 'CaCO₃ + H₂SO₄ → CaSO₄ + H₂O + CO₂↑',
        description: 'Chất rắn CaCO₃ tan dần (chậm), sủi bọt khí CO₂ không màu; không có kết tủa trắng lắng đáy (CaSO₄ bám lên bề mặt CaCO₃ làm phản ứng chậm lại)',
      },
      {
        equation: '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O',
        description: 'Phản ứng trung hòa với dung dịch base tạo muối và nước',
      },
    ],
    storageNotes: [
      'Bảo quản trong lọ thủy tinh trắng cổ rộng có nút thủy tinh mài nhám dạng đầu nấm đậy kín.',
      'Đặt ở kệ acid loãng thoáng mát, tách riêng khỏi kim loại kiềm và muối carbonate.',
      'Ghi chú phân biệt: H₂SO₄ đặc 98% rất nguy hiểm, háo nước mạnh; khi pha loãng tuyệt đối phải rót từ từ acid vào nước, không làm ngược lại.',
    ],
    safetyWarning:
      'CẢNH BÁO ĂN MÒN: Acid ăn mòn da và mắt — cần đeo kính bảo hộ và găng tay khi thao tác; nếu dính phải rửa ngay dưới vòi nước sạch nhiều lần; luôn đậy kín nút thủy tinh mài sau khi dùng.',
  },
  {
    id: 'naoh',
    archetype: 'chemical-bottle-naoh-solid',
    order: 8,
    nameVi: 'Sodium hydroxide (Xút ăn da / Natri hiđroxit)',
    nameIupac: 'Sodium hydroxide',
    formula: 'NaOH',
    molarMass: '40,00 g/mol',
    state: 'solid',
    stateLabelVi: 'Rắn (viên/vảy)',
    colorDescription: 'Viên/vảy nhỏ màu trắng đục, hơi bóng nhẹ',
    swatchHex: '#F8FAFC',
    amountLabel: '500 g · Độ tinh khiết AR (≥ 96%)',
    initialCapacity: 500,
    densityGPerCm3: 2.13,
    labelStyle: 'naoh-ar',
    labelTitle: 'Sodium hydroxide',
    labelFormula: 'NaOH',
    labelAmount: '500 g',
    physicalProperties: [
      'Chất rắn dạng viên/vảy nhỏ màu trắng đục, không mùi, rất dễ hút ẩm chảy rữa trong không khí.',
      'Khối lượng riêng D = 2,13 g/cm³; nhiệt độ nóng chảy 318 °C; tan rất tốt trong nước và tỏa nhiệt mạnh.',
      'Dung dịch NaOH làm quỳ tím hóa xanh, phenolphthalein không màu hóa hồng.',
    ],
    chemicalProperties: [
      'Là base mạnh (kiềm) đặc trưng: trung hòa acid tạo muối và nước (NaOH + HCl → NaCl + H₂O).',
      'Tác dụng với dung dịch muối đồng tạo kết tủa xanh lam Cu(OH)₂: 2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄.',
      'Tác dụng với dung dịch bromine làm mất màu: 2NaOH + Br₂ → NaBr + NaBrO + H₂O.',
      'Không tác dụng với CaCO₃ và S ở điều kiện thường; không tác dụng với kim loại đồng Cu.',
    ],
    reactions: [
      {
        equation: '2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄',
        description: 'Tạo kết tủa keo xanh lam copper(II) hydroxide',
      },
      {
        equation: 'NaOH + HCl → NaCl + H₂O',
        description: 'Phản ứng trung hòa acid – base, tỏa nhiệt',
      },
      {
        equation: '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O',
        description: 'Phản ứng trung hòa sulfuric acid, tỏa nhiệt',
      },
      {
        equation: '2NaOH + Br₂ → NaBr + NaBrO + H₂O',
        description: 'Làm mất màu dung dịch bromine (tính tẩy màu/oxi hóa của Br₂)',
      },
    ],
    storageNotes: [
      'Đựng trong lọ nhựa HDPE trắng đục đậy kín nắp vặn đen, đặt nơi khô ráo, thoáng mát.',
      'Đậy kín nắp ngay sau khi lấy để tránh hút ẩm và hấp thụ CO₂ trong không khí (tạo Na₂CO₃).',
      'Chỉ lấy bằng thìa inox, tuyệt đối không cầm bằng tay trần.',
    ],
    safetyWarning:
      'CẢNH BÁO ĂN MÒN MẠNH: Ăn mòn mạnh da, mắt và làm bục vải/giấy — cần đeo kính bảo hộ và găng tay khi thao tác; nếu dính phải rửa ngay dưới vòi nước sạch nhiều lần; luôn đậy kín nắp vặn đen ngay sau khi lấy.',
  },
];

export const HOACHAT_BY_ARCHETYPE: Record<string, HoachatChemicalSpec> = Object.fromEntries(
  HOACHAT_CHEMICALS.map((spec) => [spec.archetype, spec]),
);

export const HOACHAT_BY_ID: Record<HoachatChemicalId, HoachatChemicalSpec> = Object.fromEntries(
  HOACHAT_CHEMICALS.map((spec) => [spec.id, spec]),
) as Record<HoachatChemicalId, HoachatChemicalSpec>;

export function isHoachatBottleArchetype(arch?: string): boolean {
  return Boolean(arch && arch in HOACHAT_BY_ARCHETYPE);
}

export function isHoachatLiquidArchetype(arch?: string): boolean {
  const spec = arch ? HOACHAT_BY_ARCHETYPE[arch] : undefined;
  return spec?.state === 'liquid';
}

export function isHoachatSolidArchetype(arch?: string): boolean {
  const spec = arch ? HOACHAT_BY_ARCHETYPE[arch] : undefined;
  return spec?.state === 'solid';
}
