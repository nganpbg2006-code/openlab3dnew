export type SimulationMode = 'lime' | 'clinker';
export type ViewScreen = 'home' | 'lime' | 'clinker';
export type CameraPreset =
  | 'overview'
  | 'side_sgk'
  | 'top'
  | 'kiln_close'
  | 'burner'
  | 'interior'
  | 'cooler';
export type PlayState = 'idle' | 'running' | 'paused';

export interface ProcessStage {
  id: number;
  title: string;
  shortTitle: string;
  description: string;
}

export interface AnnotationAnchor {
  id: string;
  label: string;
  sublabel?: string;
  category: 'input' | 'equipment' | 'reaction' | 'output' | 'gas';
  position: [number, number, number];
}

export interface ThermalZoneInfo {
  id: number;
  name: string;
  color: string;
  simTempNote: string;
  process: string;
}

export interface CameraPresetOption {
  id: CameraPreset;
  label: string;
  shortLabel: string;
}

export const CLINKER_CAMERA_PRESETS: CameraPresetOption[] = [
  { id: 'overview', label: 'Toàn cảnh nhà máy', shortLabel: 'Toàn cảnh' },
  { id: 'side_sgk', label: 'Góc ngang (Hình 13.4)', shortLabel: 'Ngang 13.4' },
  { id: 'top', label: 'Góc nhìn từ trên xuống', shortLabel: 'Từ trên' },
  { id: 'kiln_close', label: 'Cận cảnh thân lò quay', shortLabel: 'Thân lò' },
  { id: 'burner', label: 'Cận cảnh đầu đốt', shortLabel: 'Đầu đốt' },
  { id: 'interior', label: 'Quan sát bên trong lò', shortLabel: 'Bên trong lò' },
  { id: 'cooler', label: 'Cận cảnh thiết bị làm nguội', shortLabel: 'Làm nguội' },
];

export const CLINKER_THERMAL_ZONES: ThermalZoneInfo[] = [
  {
    id: 1,
    name: 'Vùng 1: Sấy và gia nhiệt',
    color: '#EAB308',
    simTempNote: 'Vàng nhạt (giá trị mô phỏng)',
    process: 'Loại bỏ nước còn lại và làm nóng dần phối liệu đất sét, đá vôi, cát.',
  },
  {
    id: 2,
    name: 'Vùng 2: Phân hủy carbonate',
    color: '#F59E0B',
    simTempNote: 'Cam nhạt (giá trị mô phỏng)',
    process: 'Đá vôi (CaCO₃) phân hủy thành vôi sống (CaO) và giải phóng khí CO₂.',
  },
  {
    id: 3,
    name: 'Vùng 3: Phản ứng tạo khoáng clinker',
    color: '#EA580C',
    simTempNote: 'Cam đỏ (giá trị mô phỏng)',
    process: 'Các oxide trong phối liệu phản ứng hóa học với nhau tạo thành các khoáng clinker.',
  },
  {
    id: 4,
    name: 'Vùng 4: Nung kết',
    color: '#EF4444',
    simTempNote: 'Đỏ cam sáng (giá trị mô phỏng)',
    process: 'Vật liệu nóng đỏ kết khối thành các hạt clinker xám đen không đều trước khi ra khỏi lò.',
  },
];

export const LIME_STAGES: ProcessStage[] = [
  {
    id: 1,
    shortTitle: 'Nạp nguyên liệu',
    title: 'Bước 1: Đưa đá vôi và than đá vào phía trên lò',
    description:
      'Đá vôi (CaCO₃) và chất đốt (than đá) được đưa vào cửa nạp ở phía trên thân lò đứng.',
  },
  {
    id: 2,
    shortTitle: 'Cấp không khí & đốt nóng',
    title: 'Bước 2: Không khí đi vào từ phía dưới và đốt cháy chất đốt',
    description:
      'Luồng không khí được cấp từ phía dưới đi lên, cung cấp khí cho quá trình đốt nóng vùng nung bên trong lò.',
  },
  {
    id: 3,
    shortTitle: 'Nung phân hủy đá vôi',
    title: 'Bước 3: Đá vôi di chuyển xuống vùng nung và phân hủy',
    description:
      'Tại vùng nung phát sáng đỏ cam, đá vôi (CaCO₃) bị nung nóng và phân hủy thành vôi sống (CaO) và khí carbon dioxide (CO₂).',
  },
  {
    id: 4,
    shortTitle: 'Thoát khí CO₂ & thu vôi sống',
    title: 'Bước 4: Khí CO₂ thoát ra và thu vôi sống ở đáy lò',
    description:
      'Khí CO₂ đi lên theo đường dẫn khí vào hệ thống thu khí. Vôi sống (CaO) di chuyển xuống và được lấy ra tại cửa tháo phía dưới.',
  },
];

export const CLINKER_STAGES: ProcessStage[] = [
  {
    id: 1,
    shortTitle: 'Cấp phối liệu',
    title: 'Bước 1: Nghiền, phối trộn và cấp nguyên liệu vào đầu cao lò quay',
    description:
      'Đá vôi, đất sét và cát được phối trộn thành phối liệu, di chuyển trên băng tải, đổ vào phễu và đi qua máng cấp liệu vào đầu cao của lò.',
  },
  {
    id: 2,
    shortTitle: 'Sấy & phân hủy',
    title: 'Bước 2: Đảo trộn, sấy khô và phân hủy carbonate trong thân lò quay',
    description:
      'Thân lò quay liên tục giúp phối liệu lăn đảo trộn dần về phía đầu nóng: nước còn lại bay hơi và CaCO₃ phân hủy thành CaO + CO₂↑.',
  },
  {
    id: 3,
    shortTitle: 'Nung kết clinker',
    title: 'Bước 3: Phản ứng tạo khoáng và nung kết thành hạt clinker',
    description:
      'Nhiệt từ đầu đốt than đá ở đầu nóng giúp các oxide phản ứng tạo khoáng clinker và kết khối thành các hạt clinker xám đen nóng đỏ.',
  },
  {
    id: 4,
    shortTitle: 'Làm nguội',
    title: 'Bước 4: Làm nguội hạt clinker nóng',
    description:
      'Clinker nóng đỏ rời đầu thấp của lò rơi vào thiết bị làm nguội clinker để giảm nhiệt độ rồi di chuyển ra băng tải sản phẩm.',
  },
  {
    id: 5,
    shortTitle: 'Thu clinker',
    title: 'Bước 5: Tập kết sản phẩm CLINKER',
    description:
      'Các hạt clinker xám đen sau khi nguội được vận chuyển đến khu vực tập kết, dùng làm nguyên liệu để sản xuất xi măng.',
  },
];

export const LIME_ANNOTATIONS: AnnotationAnchor[] = [
  {
    id: 'lime-hopper',
    label: 'Cửa nạp đá vôi & chất đốt',
    sublabel: 'Đá vôi (CaCO₃) + Than đá',
    category: 'input',
    position: [-2.1, 13.4, 0.2],
  },
  {
    id: 'lime-gas-duct',
    label: 'Đường dẫn khí & hệ thống thu khí',
    sublabel: 'Khí CO₂ thoát ra',
    category: 'gas',
    position: [4.2, 11.4, 0],
  },
  {
    id: 'lime-body',
    label: 'Thân lò nung vôi',
    sublabel: 'Lò đứng hình trụ',
    category: 'equipment',
    position: [-3.2, 8.2, 1.2],
  },
  {
    id: 'lime-zone',
    label: 'Vùng nung bên trong lò',
    sublabel: 'CaCO₃ → CaO + CO₂↑',
    category: 'reaction',
    position: [0.3, 6.2, 2.5],
  },
  {
    id: 'lime-air',
    label: 'Cửa cấp không khí',
    sublabel: 'Luồng khí đi lên',
    category: 'gas',
    position: [-4.5, 3.3, 0.2],
  },
  {
    id: 'lime-discharge',
    label: 'Cửa tháo vôi sống',
    sublabel: 'Sản phẩm: Vôi sống (CaO)',
    category: 'output',
    position: [2.8, 1.6, 2.2],
  },
  {
    id: 'lime-base',
    label: 'Bệ đỡ lò',
    category: 'equipment',
    position: [-3.0, 0.9, 2.6],
  },
];

export const CLINKER_ANNOTATIONS: AnnotationAnchor[] = [
  {
    id: 'clinker-feed',
    label: 'Hệ thống cấp liệu',
    sublabel: 'Phễu, ống dẫn & máng cấp phối liệu',
    category: 'input',
    position: [-14.2, 7.6, 0.2],
  },
  {
    id: 'clinker-inlet',
    label: 'Đầu cấp liệu & ống thoát khí',
    sublabel: 'Đầu cao của lò quay',
    category: 'gas',
    position: [-10.0, 10.6, 0],
  },
  {
    id: 'clinker-body',
    label: 'Thân lò quay sản xuất clinker',
    sublabel: 'Ống trụ thép đặt nghiêng, lót gạch chịu lửa',
    category: 'equipment',
    position: [-1.4, 8.0, 0.4],
  },
  {
    id: 'clinker-tires',
    label: 'Vòng đỡ, con lăn & bộ truyền động',
    sublabel: 'Giữ và truyền chuyển động quay cho lò',
    category: 'equipment',
    position: [-5.5, 2.9, 1.9],
  },
  {
    id: 'clinker-burn-zone',
    label: 'Vùng nung & gạch chịu lửa',
    sublabel: 'Phản ứng tạo khoáng & nung kết clinker',
    category: 'reaction',
    position: [4.2, 5.2, 1.9],
  },
  {
    id: 'clinker-burner',
    label: 'Đầu đốt & buồng đốt (than đá)',
    sublabel: 'Cấp nhiên liệu than đá & không khí',
    category: 'reaction',
    position: [11.6, 5.6, 0.2],
  },
  {
    id: 'clinker-cooler',
    label: 'Thiết bị làm nguội clinker',
    sublabel: 'Tiếp nhận & làm nguội clinker nóng',
    category: 'equipment',
    position: [9.0, 2.4, 1.8],
  },
  {
    id: 'clinker-product',
    label: 'Sản phẩm CLINKER',
    sublabel: 'Hạt xám đen dùng sản xuất xi măng',
    category: 'output',
    position: [17.8, 3.0, 0.2],
  },
];

export interface ComparisonRow {
  criterion: string;
  lime: string;
  clinker: string;
}

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    criterion: 'Thiết bị',
    lime: 'Lò đứng',
    clinker: 'Lò quay',
  },
  {
    criterion: 'Nguyên liệu chính',
    lime: 'Đá vôi',
    clinker: 'Đất sét, đá vôi, cát',
  },
  {
    criterion: 'Quá trình',
    lime: 'Nung phân hủy đá vôi',
    clinker: 'Nung phối liệu',
  },
  {
    criterion: 'Sản phẩm',
    lime: 'Vôi sống',
    clinker: 'Clinker',
  },
  {
    criterion: 'Công dụng',
    lime: 'Sản xuất vôi',
    clinker: 'Sản xuất xi măng',
  },
];

export const KNOWLEDGE_DATA = {
  lime: {
    heading: 'Chế độ 1: Nung vôi (Hình 13.3)',
    diagramRef: 'Sơ đồ lò nung vôi',
    rawMaterials: ['Đá vôi (CaCO₃)', 'Chất đốt (than đá)', 'Không khí'],
    process: [
      'Đá vôi và than đá được đưa vào từ phía trên lò đứng.',
      'Không khí được cấp từ phía dưới đi lên để duy trì quá trình đốt nóng.',
      'Tại vùng nung, đá vôi bị nung nóng và phân hủy hóa học.',
    ],
    equation: 'CaCO₃ → CaO + CO₂↑',
    equationCaption: 'Đá vôi (CaCO₃) → Nung → Vôi sống (CaO) + Khí CO₂',
    products: [
      'Vôi sống (CaO) thu ở cửa tháo phía dưới.',
      'Khí carbon dioxide (CO₂) thoát ra qua đường dẫn khí.',
    ],
    materialLegend: [
      { name: 'Đá vôi (CaCO₃)', color: '#B8B5AD', note: 'Khối đá nhỏ màu trắng xám' },
      { name: 'Than đá (chất đốt)', color: '#1F2329', note: 'Khối than màu đen' },
      { name: 'Vôi sống (CaO)', color: '#F7F5EE', note: 'Khối vôi trắng sáng ở đáy lò' },
      { name: 'Khí CO₂ thoát ra', color: '#94A3B8', note: 'Đi lên đường dẫn khí phía trên' },
    ],
  },
  clinker: {
    heading: 'Chế độ 2: Sản xuất clinker (Hình 13.4)',
    diagramRef: 'Sơ đồ lò quay sản xuất clinker trong quy trình sản xuất xi măng',
    rawMaterials: ['Đá vôi', 'Đất sét', 'Cát', 'Nhiên liệu đốt (than đá)'],
    process: [
      'Nghiền và phối trộn đá vôi, đất sét, cát thành phối liệu rồi cấp vào đầu cao của lò quay.',
      'Thân lò quay đặt nghiêng xoay liên tục giúp phối liệu đảo trộn, sấy khô (loại nước) và phân hủy CaCO₃ thành CaO + CO₂↑.',
      'Tại vùng nung nóng nhờ đầu đốt than đá ở đầu thấp, các oxide phản ứng tạo khoáng clinker và kết khối thành hạt clinker xám đen.',
      'Clinker nóng đi qua thiết bị làm nguội clinker để giảm nhiệt độ, sau đó vận chuyển ra bãi tập kết sản phẩm.',
    ],
    equation: 'Đá vôi + Đất sét + Cát → Clinker',
    equationCaption: 'Phối liệu (Đất sét, Đá vôi, Cát) → Nung trong lò quay → Clinker',
    products: ['Clinker (hạt xám đen hình dạng không đều) dùng làm nguyên liệu để sản xuất xi măng.'],
    materialLegend: [
      { name: 'Phối liệu (Đá vôi, đất sét, cát)', color: '#9D9587', note: 'Màu xám đất trước khi nung' },
      { name: 'Gạch chịu lửa lòng lò', color: '#8A4D38', note: 'Lớp lót nâu đỏ bảo vệ vỏ thép' },
      { name: 'Clinker nóng đỏ', color: '#C94418', note: 'Hạt kết khối nóng đỏ ở vùng nung kết' },
      { name: 'Clinker thành phẩm', color: '#393D44', note: 'Hạt sần sùi màu xám đen sau làm nguội' },
    ],
  },
};

export const CONCLUSIONS = {
  experiment1: {
    title: 'Thí nghiệm 1: Nung vôi trong lò đứng',
    text: 'Đá vôi khi được nung nóng sẽ phân hủy thành vôi sống và khí carbon dioxide.',
    equation: 'CaCO₃ → CaO + CO₂↑',
  },
  experiment2: {
    title: 'Thí nghiệm 2: Sản xuất clinker trong lò quay',
    text: 'Đá vôi, đất sét và cát được nung trong lò quay để tạo thành clinker. Clinker tiếp tục được chế biến để sản xuất xi măng.',
  },
};
