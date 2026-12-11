export const ATMOSPHERIC_KPA = 101.3;

export type CameraPresetId =
  | 'overview'
  | 'front'
  | 'top'
  | 'clockClose'
  | 'insideJar';

export type ExperimentRegime =
  | 'atmospheric'
  | 'low_pressure'
  | 'practical_vacuum'
  | 'ideal_vacuum';

export interface SimulationState {
  clockRunning: boolean;
  pumpRunning: boolean;
  restoringAir: boolean;
  /** 0 = atmospheric air (101.3 kPa), 1 = ideal vacuum (0.0 kPa) */
  vacuumLevel: number;
  glassFaded: boolean;
  showAnnotations: boolean;
  soundEnabled: boolean;
  cameraPreset: CameraPresetId;
}

export interface DerivedPhysics {
  airDensity: number; // 0..1
  pressureKpa: number; // 0..101.3
  airPercent: number; // 0..100
  vacuumPercent: number; // 0..100
  /** 0..1 acoustic wave propagation strength inside/outside bell jar. Strictly 0 in ideal vacuum */
  waveStrength: number;
  /** 0..1 audible gain for Web Audio & meter */
  audibleLevel: number;
  /** Estimated audible sound pressure level at observer (dB) */
  soundDb: number;
  regime: ExperimentRegime;
  statusLabel: string;
  resultLabel: string;
  scientificNote: string;
  isIdealVacuum: boolean;
  isPracticalVacuum: boolean;
}

export const INITIAL_SIMULATION_STATE: SimulationState = {
  clockRunning: true,
  pumpRunning: false,
  restoringAir: false,
  vacuumLevel: 0,
  glassFaded: false,
  showAnnotations: false,
  soundEnabled: true,
  cameraPreset: 'overview',
};

export function computeDerivedPhysics(state: SimulationState): DerivedPhysics {
  const clampedVacuum = Math.max(0, Math.min(1, state.vacuumLevel));
  const airDensity = Math.max(0, Math.min(1, 1 - clampedVacuum));
  const pressureKpa = Number((ATMOSPHERIC_KPA * airDensity).toFixed(1));
  const airPercent = Math.round(airDensity * 100);
  const vacuumPercent = Math.round(clampedVacuum * 100);

  const isIdealVacuum = airDensity <= 0.005 || pressureKpa <= 0.5;
  const isPracticalVacuum = !isIdealVacuum && airDensity < 0.12;

  let regime: ExperimentRegime = 'atmospheric';
  if (isIdealVacuum) {
    regime = 'ideal_vacuum';
  } else if (isPracticalVacuum) {
    regime = 'practical_vacuum';
  } else if (airDensity < 0.75) {
    regime = 'low_pressure';
  }

  // Strictly zero wave transmission in ideal vacuum; smooth physical drop-off with air density
  const mediumTransmission = isIdealVacuum ? 0 : Math.pow(airDensity, 0.78);
  const waveStrength = state.clockRunning ? mediumTransmission : 0;
  const audibleLevel = state.clockRunning ? mediumTransmission : 0;

  let soundDb = 0;
  if (state.clockRunning && !isIdealVacuum) {
    // 72 dB at full atmosphere down to ~14 dB in practical near-vacuum
    soundDb = Math.round(12 + 60 * Math.pow(airDensity, 0.52));
  }

  let statusLabel = 'CÓ KHÔNG KHÍ';
  let resultLabel = state.clockRunning
    ? 'NGHE ĐƯỢC ÂM THANH.'
    : 'ĐỒNG HỒ ĐANG TẮT — HÃY BẬT ĐỒNG HỒ ĐỂ QUAN SÁT.';
  let scientificNote =
    'Bên trong chuông chứa đầy không khí ở áp suất gần bằng áp suất khí quyển (101,3 kPa). Dao động của chuông đồng hồ truyền qua các phân tử khí tới tai người quan sát.';

  if (regime === 'low_pressure') {
    statusLabel = 'KHÔNG KHÍ LOÃNG DẦN';
    resultLabel = state.clockRunning
      ? 'ÂM THANH NGHE ĐƯỢC NHỎ DẦN.'
      : 'ĐỒNG HỒ ĐANG TẮT — ÁP SUẤT TRONG CHUÔNG ĐANG THẤP.';
    scientificNote =
      'Mật độ phân tử không khí trong chuông giảm dần khi máy hút hoạt động. Đồng hồ vẫn gõ chuông đều đặn nhưng sóng âm truyền ra ngoài yếu đi rõ rệt.';
  } else if (regime === 'practical_vacuum') {
    statusLabel = 'CHÂN KHÔNG THỰC TẾ';
    resultLabel = state.clockRunning
      ? 'LƯỢNG KHÔNG KHÍ CÒN RẤT ÍT — ÂM THANH TRUYỀN RA RẤT YẾU.'
      : 'ĐỒNG HỒ ĐANG TẮT — ÁP SUẤT Ở MỨC CHÂN KHÔNG THỰC TẾ.';
    scientificNote =
      'Ở trạng thái chân không thực tế (áp suất vài kPa), vẫn còn một lượng rất nhỏ phân tử khí sót lại nên người quan sát vẫn có thể nghe tiếng chuông cực yếu.';
  } else if (regime === 'ideal_vacuum') {
    statusLabel = 'CHÂN KHÔNG LÝ TƯỞNG';
    resultLabel = state.clockRunning
      ? 'ÂM THANH KHÔNG TRUYỀN ĐƯỢC QUA CHÂN KHÔNG.'
      : 'CHÂN KHÔNG LÝ TƯỞNG (0,0 kPa) — HÃY BẬT ĐỒNG HỒ ĐỂ KIỂM CHỨNG.';
    scientificNote =
      'Ở chân không lý tưởng (0,0 kPa), không còn phân tử không khí làm môi trường truyền dao động. Dù hai búa vẫn gõ và chuông đồng hồ vẫn rung mạnh, không có sóng âm nào truyền qua khoảng chân không.';
  }

  return {
    airDensity,
    pressureKpa,
    airPercent,
    vacuumPercent,
    waveStrength,
    audibleLevel,
    soundDb,
    regime,
    statusLabel,
    resultLabel,
    scientificNote,
    isIdealVacuum,
    isPracticalVacuum,
  };
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: { id: string; text: string }[];
  correctId: string;
  explanation: string;
}

export const LAB_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: 'Vì sao khi hút không khí, âm thanh nghe được nhỏ dần?',
    options: [
      { id: 'a', text: 'Vì đồng hồ báo thức hết pin và gõ yếu dần.' },
      {
        id: 'b',
        text: 'Vì lượng không khí (môi trường truyền âm) bên trong chuông giảm dần nên năng lượng âm truyền ra ngoài ít dần.',
      },
      { id: 'c', text: 'Vì thành chuông thủy tinh dày lên khi áp suất giảm.' },
    ],
    correctId: 'b',
    explanation:
      'Âm thanh lan truyền nhờ sự dao động của các hạt vật chất trong môi trường. Khi máy hút lấy bớt không khí ra khỏi chuông, mật độ phân tử khí giảm nên khả năng truyền dao động âm ra ngoài giảm dần, khiến ta nghe tiếng chuông nhỏ dần.',
  },
  {
    id: 2,
    question:
      'Khi đồng hồ vẫn rung nhưng không còn nghe được âm thanh trong chân không lý tưởng, điều đó chứng tỏ điều gì?',
    options: [
      { id: 'a', text: 'Nguồn âm không tạo ra dao động trong chân không.' },
      { id: 'b', text: 'Thủy tinh hoàn toàn chặn đứng mọi loại âm thanh.' },
      {
        id: 'c',
        text: 'Âm thanh cần môi trường vật chất để truyền đi và không truyền được trong chân không.',
      },
    ],
    correctId: 'c',
    explanation:
      'Hai búa vẫn gõ và chuông vẫn dao động bình thường (nguồn âm vẫn hoạt động), nhưng khi không còn phân tử không khí bao quanh thì dao động không thể truyền qua khoảng chân không tới tai người nghe.',
  },
  {
    id: 3,
    question: 'Âm thanh có truyền được trong chất rắn và chất lỏng không?',
    options: [
      {
        id: 'a',
        text: 'Có. Âm thanh truyền được trong chất rắn, chất lỏng và chất khí (thường truyền nhanh nhất trong chất rắn).',
      },
      { id: 'b', text: 'Không. Âm thanh chỉ truyền được duy nhất trong không khí.' },
      { id: 'c', text: 'Chỉ truyền được trong chất lỏng, không truyền qua chất rắn.' },
    ],
    correctId: 'a',
    explanation:
      'Chất rắn, chất lỏng và chất khí đều cấu tạo từ các hạt vật chất nên đều truyền được âm thanh. Thậm chí do các hạt liên kết chặt hơn, vận tốc truyền âm trong chất rắn lớn hơn trong chất lỏng và lớn hơn trong chất khí. (Chính vì vậy trong thí nghiệm thực tế phải đặt đồng hồ lên tấm xốp cách âm để tránh âm truyền trực tiếp qua đế kim loại!).',
  },
];
