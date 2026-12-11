export interface GuitarStringSpec {
  /** String number as labeled on an acoustic guitar (6 = thickest left, 1 = thinnest right) */
  id: number;
  /** Index from left to right (0 = string 6, 5 = string 1) */
  orderIndex: number;
  note: string;
  /** Fundamental frequency in Hz (exact SGK KHTN 7 values) */
  frequency: number;
  /** Real gauge diameter in mm */
  diameterMm: number;
  /** Exaggerated-slightly 3D cylinder radius in world units for crisp visual distinction */
  visualRadius: number;
  /** Wound phosphor-bronze vs plain bright steel */
  isWound: boolean;
  /** Base hex color for PBR metal material */
  colorHex: number;
  /** Accent hex color for oscilloscope & active UI highlights */
  accentColor: string;
  /** Glow hex color when plucked in 3D */
  glowHex: number;
  /** Vietnamese thickness & material description */
  thicknessLabel: string;
  materialLabel: string;
  /** Pitch level label */
  pitchLabel: 'Âm trầm nhất' | 'Âm trầm' | 'Âm trung trầm' | 'Âm trung bình' | 'Âm cao' | 'Âm bổng nhất';
  pitchCategory: 'Trầm' | 'Trung bình' | 'Bổng';
  /** Decay rate (higher pitch decays slightly faster on acoustic guitar) */
  decayRate: number;
}

/**
 * 6 acoustic guitar strings ordered from LEFT to RIGHT: 6, 5, 4, 3, 2, 1.
 */
export const GUITAR_STRINGS: GuitarStringSpec[] = [
  {
    id: 6,
    orderIndex: 0,
    note: 'E2',
    frequency: 82,
    diameterMm: 1.35,
    visualRadius: 0.0046,
    isWound: true,
    colorHex: 0xd0924b,
    accentColor: '#b45309',
    glowHex: 0xffa63d,
    thicknessLabel: 'Dây dày nhất',
    materialLabel: 'Quấn đồng dày',
    pitchLabel: 'Âm trầm nhất',
    pitchCategory: 'Trầm',
    decayRate: 1.15,
  },
  {
    id: 5,
    orderIndex: 1,
    note: 'A2',
    frequency: 110,
    diameterMm: 1.07,
    visualRadius: 0.0038,
    isWound: true,
    colorHex: 0xd69c57,
    accentColor: '#c25e0a',
    glowHex: 0xffb347,
    thicknessLabel: 'Dây dày',
    materialLabel: 'Quấn đồng',
    pitchLabel: 'Âm trầm',
    pitchCategory: 'Trầm',
    decayRate: 1.25,
  },
  {
    id: 4,
    orderIndex: 2,
    note: 'D3',
    frequency: 147,
    diameterMm: 0.81,
    visualRadius: 0.0031,
    isWound: true,
    colorHex: 0xdca766,
    accentColor: '#d97706',
    glowHex: 0xffc052,
    thicknessLabel: 'Hơi dày',
    materialLabel: 'Quấn đồng vừa',
    pitchLabel: 'Âm trung trầm',
    pitchCategory: 'Trung bình',
    decayRate: 1.38,
  },
  {
    id: 3,
    orderIndex: 3,
    note: 'G3',
    frequency: 196,
    diameterMm: 0.61,
    visualRadius: 0.0025,
    isWound: true,
    colorHex: 0xe3b478,
    accentColor: '#0284c7',
    glowHex: 0x7dd3fc,
    thicknessLabel: 'Trung bình',
    materialLabel: 'Quấn đồng mảnh',
    pitchLabel: 'Âm trung bình',
    pitchCategory: 'Trung bình',
    decayRate: 1.5,
  },
  {
    id: 2,
    orderIndex: 4,
    note: 'B3',
    frequency: 247,
    diameterMm: 0.41,
    visualRadius: 0.0019,
    isWound: false,
    colorHex: 0xe2e8f0,
    accentColor: '#0369a1',
    glowHex: 0x60a5fa,
    thicknessLabel: 'Dây mảnh',
    materialLabel: 'Thép sáng',
    pitchLabel: 'Âm cao',
    pitchCategory: 'Bổng',
    decayRate: 1.65,
  },
  {
    id: 1,
    orderIndex: 5,
    note: 'E4',
    frequency: 330,
    diameterMm: 0.3,
    visualRadius: 0.0014,
    isWound: false,
    colorHex: 0xf4f8fc,
    accentColor: '#1d4ed8',
    glowHex: 0x38bdf8,
    thicknessLabel: 'Dây mảnh nhất',
    materialLabel: 'Thép sáng mảnh',
    pitchLabel: 'Âm bổng nhất',
    pitchCategory: 'Bổng',
    decayRate: 1.82,
  },
];

export function getStringById(id: number): GuitarStringSpec {
  return GUITAR_STRINGS.find((s) => s.id === id) ?? GUITAR_STRINGS[0];
}

export interface LoudnessDescriptor {
  amplitudeLabel: 'Biên độ nhỏ' | 'Biên độ trung bình' | 'Biên độ lớn';
  loudnessLabel: 'Nhỏ' | 'Vừa' | 'To';
  forceWord: 'Nhẹ' | 'Vừa' | 'Mạnh';
  percent: number;
}

export function describeLoudness(force: number): LoudnessDescriptor {
  const clamped = Math.max(0.15, Math.min(1, force));
  const percent = Math.round(clamped * 100);
  if (clamped < 0.42) {
    return {
      amplitudeLabel: 'Biên độ nhỏ',
      loudnessLabel: 'Nhỏ',
      forceWord: 'Nhẹ',
      percent,
    };
  }
  if (clamped < 0.75) {
    return {
      amplitudeLabel: 'Biên độ trung bình',
      loudnessLabel: 'Vừa',
      forceWord: 'Vừa',
      percent,
    };
  }
  return {
    amplitudeLabel: 'Biên độ lớn',
    loudnessLabel: 'To',
    forceWord: 'Mạnh',
    percent,
  };
}

export type QuizStatus = 'correct' | 'partial' | 'review';

export interface QuizEvaluationResult {
  status: QuizStatus;
  title: string;
  feedback: string;
  matchedConcepts: {
    size: boolean;
    frequency: boolean;
    pitch: boolean;
  };
}

export const STANDARD_SGK_ANSWER =
  'Có khác nhau. Dây số 1 mảnh hơn nên dao động nhanh hơn (tần số lớn hơn ≈ 330 Hz) → phát ra âm bổng (cao) hơn. Dây số 6 dày hơn nên dao động chậm hơn (tần số nhỏ hơn ≈ 82 Hz) → phát ra âm trầm (thấp) hơn.';

export const QUIZ_HINT_CHIPS: string[] = [
  'Dây số 1 mảnh hơn',
  'Dây số 6 dày hơn',
  'dao động nhanh hơn (tần số lớn hơn)',
  'dao động chậm hơn (tần số nhỏ hơn)',
  'phát ra âm bổng (cao) hơn',
  'phát ra âm trầm (thấp) hơn',
];

function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

export function evaluateQuizAnswer(
  choice: 'different' | 'same' | null,
  explanation: string,
): QuizEvaluationResult {
  const normalized = normalizeVietnamese(explanation);

  const sizeKeywords = ['day', 'manh', 'nho', 'to', 'duong kinh', 'kich thuoc', 'mong', 'lon hon'];
  const freqKeywords = ['nhanh', 'cham', 'tan so', 'hz', 'dao dong', 'rung nhanh', 'rung cham'];
  const pitchKeywords = ['bong', 'tram', 'cao hon', 'thap hon', 'do cao', 'am cao', 'am thap'];

  const hasSize = sizeKeywords.some((k) => normalized.includes(k));
  const hasFreq = freqKeywords.some((k) => normalized.includes(k));
  const hasPitch = pitchKeywords.some((k) => normalized.includes(k));
  const conceptCount = Number(hasSize) + Number(hasFreq) + Number(hasPitch);

  if (choice !== 'different') {
    return {
      status: 'review',
      title: 'Cần xem lại',
      feedback:
        'Âm phát ra từ dây số 1 (330 Hz) và dây số 6 (82 Hz) có độ cao khác hẳn nhau. Hãy bấm "Nghe lại Dây 6 & Dây 1" để cảm nhận âm trầm và âm bổng rồi thử lại nhé!',
      matchedConcepts: { size: hasSize, frequency: hasFreq, pitch: hasPitch },
    };
  }

  if (conceptCount === 3) {
    return {
      status: 'correct',
      title: 'Chính xác!',
      feedback:
        'Rất tốt! Bạn đã giải thích đầy đủ mối liên hệ giữa độ dày dây đàn, tốc độ/tần số dao động và độ cao (trầm – bổng) của âm.',
      matchedConcepts: { size: hasSize, frequency: hasFreq, pitch: hasPitch },
    };
  }

  if (conceptCount >= 1) {
    const missing: string[] = [];
    if (!hasSize) missing.push('độ dày/mảnh của dây');
    if (!hasFreq) missing.push('tốc độ/tần số dao động (Hz)');
    if (!hasPitch) missing.push('độ cao của âm (trầm/bổng)');

    return {
      status: 'partial',
      title: 'Gần đúng',
      feedback: `Bạn đã chọn đúng là có khác nhau và nêu được ý chính. Để câu trả lời hoàn chỉnh hơn, hãy bổ sung thêm về ${missing.join(' và ')}.`,
      matchedConcepts: { size: hasSize, frequency: hasFreq, pitch: hasPitch },
    };
  }

  return {
    status: 'review',
    title: 'Cần bổ sung giải thích',
    feedback:
      'Bạn đã chọn đúng câu 1 ("Có khác nhau"), nhưng cần giải thích rõ hơn dựa trên độ dày của dây, tần số dao động và độ cao của âm.',
    matchedConcepts: { size: hasSize, frequency: hasFreq, pitch: hasPitch },
  };
}
