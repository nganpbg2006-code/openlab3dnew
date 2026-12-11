export type SimState = 'INITIAL' | 'DRAGGING' | 'UPDATE_CONFIGURATION' | 'OBSERVING';

export type PhysicsMode = 'learning_static' | 'dynamic_rotational';

export type CameraPreset = 'overview' | 'force_closeup' | 'front_planar';

export interface HoleDefinition {
  id: string;
  index: number; // -8 .. +8 (0 = pivot O)
  primaryLabel?: 'A' | 'B' | 'O' | 'C';
  displayName: string;
  xModel: number; // local X along the beam in model units
  xFromPivotMeters: number; // signed horizontal coordinate (negative left, positive right)
  side: 'LEFT' | 'PIVOT' | 'RIGHT';
}

export interface MomentWeightPlacement {
  id: string; // 'W1' .. 'W6'
  label: string;
  massKg: number;
  holeId: string | null;
  xFromPivotMeters: number;
  isAttached: boolean;
  attachedStandInstanceId: string | null;
  stackIndex: number;
  attachedDynamometerInstanceId?: string | null;
  dynStackIndex?: number;
  /** Vị trí tự do trong thế giới 3D [x, worldY, z] khi đặt trên bàn hoặc kệ */
  freeWorldPosition?: [number, number, number] | null;
  /** ID Cân điện tử khi đặt quả nặng lên đĩa cân điện tử */
  attachedBalanceInstanceId?: string | null;
  /** ID Cân Roberval & đĩa (trái/phải) khi đặt quả nặng lên cân Roberval */
  attachedRobervalBalanceId?: string | null;
  attachedRobervalPanSide?: 'left' | 'right' | null;
}

export type WeightItem = MomentWeightPlacement;

export interface TorqueCalculationItem {
  weightId: string;
  weightLabel: string;
  holeId: string;
  holeDisplayName: string;
  xFromPivotMeters: number;
  massKg: number;
  forceN: number;
  leverArmMeters: number;
  torqueNm: number; // signed: + CCW, - CW
  direction: 'CCW' | 'CW' | 'ZERO';
}

export interface SystemPhysicsSummary {
  calculations: TorqueCalculationItem[];
  ccwTorqueNm: number;
  cwTorqueNm: number;
  netTorqueNm: number;
  overallDirection: 'CCW' | 'CW' | 'BALANCED';
  isBalanced: boolean;
}

export interface VisualLayers {
  showForceVectors: boolean;
  showLeverArms: boolean;
  showTorqueArcs: boolean;
  show2DDiagram: boolean;
  showAllHoleMarkers: boolean;
}

export interface LearningScenario {
  id: string;
  code: string;
  title: string;
  shortDesc: string;
  placements: Array<{ holeId: string; count: number }>;
  scientificNote: string;
  questionAnswer: string;
}

/**
 * 1 model unit in momenluc = 0.65 m in OpenLab 3D lab bench world space.
 * Stand post = 40.3 cm (total ~43 cm), beam = 65 cm, weight box = 16.8 x 11.6 x 6.6 cm,
 * hooked brass weight = 3.6 cm diameter. Internal physics still uses ASSUMED_DEFAULTS verbatim.
 */
export const MOMENLUC_WORLD_SCALE = 0.65;

/** Vertical stacking pitch between chained hooked weights in model units & world meters. */
export const MOMENT_WEIGHT_STACK_PITCH_MODEL = 0.078;
export const MOMENT_WEIGHT_STACK_PITCH_WORLD_M =
  MOMENT_WEIGHT_STACK_PITCH_MODEL * MOMENLUC_WORLD_SCALE;

/** Pivot height above a flat surface (bench / balance pan / shelf) so the bottom hook rests cleanly with zero clipping. */
export const MOMENT_WEIGHT_FLAT_REST_OFFSET_M = 0.086 * MOMENLUC_WORLD_SCALE;

/** Horizontal distance (m) from box center within which releasing a dragged hooked weight returns it to its slot. */
export const MOMENT_WEIGHT_BOX_RETURN_RADIUS_M = 0.145;

/**
 * MODEL DIMENSIONS — NOT REAL-WORLD MEASUREMENTS (Section 6.4 of SPEC)
 */
export const MODEL_DIMENSIONS = {
  beamLength: 1.0,
  beamWidth: 0.042, // vertical height of the plastic bar face
  beamThickness: 0.018, // depth of the plastic bar
  holeSpacing: 0.05, // 0.05 model units between adjacent holes
  holeRadius: 0.0065,
  weightDiameter: 0.055,
  weightHeight: 0.062,
  standPostHeight: 0.62,
  pivotHeightY: 0.48,
} as const;

/**
 * HINGED 2x3 WEIGHT STORAGE BOX DIMENSIONS (LOCAL MODEL UNITS, CENTERED AT 0, 0, 0)
 */
export const WEIGHT_BOX_LAYOUT = {
  width: 0.258,
  depth: 0.178,
  baseHeight: 0.058,
  lidHeight: 0.044,
  wallThickness: 0.012,
  wellFloorY: 0.014,
  weightRestPivotY: 0.0876, // wellFloorY (0.014) + weight bodyBottom offset (0.0736)
  openAngleRad: -Math.PI * 0.6, // -108 deg realistic backward hinge tilt
  slotCoords: [
    // Back row (Weights #1, #2, #3)
    { x: -0.072, z: -0.041 },
    { x: 0.0, z: -0.041 },
    { x: 0.072, z: -0.041 },
    // Front row (Weights #4, #5, #6)
    { x: -0.072, z: 0.041 },
    { x: 0.0, z: 0.041 },
    { x: 0.072, z: 0.041 },
  ],
} as const;

/**
 * ASSUMED DEFAULTS — Publicly labeled per Section 9.1 & Section 12 of SPEC
 */
export const ASSUMED_DEFAULTS = {
  gravityMps2: 9.8, // m/s^2 (ASSUMED DEFAULT)
  weightMassKg: 0.1, // 0.10 kg = 100g (ASSUMED DEFAULT)
  holeSpacingMeters: 0.05, // 0.05 m = 5 cm per hole step (MODEL / ASSUMED DEFAULT)
  beamMomentOfInertia: 0.045, // kg·m^2 (ASSUMED DEFAULT for Dynamic Mode)
  pivotDampingCoeff: 0.16, // N·m·s/rad (ASSUMED DEFAULT for Dynamic Mode)
  beamSelfRestoringStiffness: 0.22, // N·m/rad subtle restoring torque in Dynamic Mode
  maxTiltAngleRad: Math.PI / 5.2, // ~34.6 deg mechanical stop limit
  balanceToleranceNm: 1e-4,
} as const;

export const DEFAULT_VISUAL_LAYERS: VisualLayers = {
  showForceVectors: true,
  showLeverArms: true,
  showTorqueArcs: true,
  show2DDiagram: false,
  showAllHoleMarkers: false,
};

/**
 * Generate 17 equidistant holes from index -8 to +8 along the 1.0 unit beam.
 * Primary textbook labels (Hình 18.1 SGK):
 * - A: index -6 (x = -0.30 m, phía trái xa trục O)
 * - B: index -3 (x = -0.15 m, phía trái gần trục O)
 * - O: index 0  (x =  0.00 m, trục quay O)
 * - C: index +6 (x = +0.30 m, phía phải đối diện qua O)
 */
export const BEAM_HOLES: HoleDefinition[] = Array.from({ length: 17 }, (_, i) => {
  const index = i - 8; // -8 .. +8
  const xModel = Number((index * MODEL_DIMENSIONS.holeSpacing).toFixed(4));
  const xFromPivotMeters = Number((index * ASSUMED_DEFAULTS.holeSpacingMeters).toFixed(4));

  let primaryLabel: 'A' | 'B' | 'O' | 'C' | undefined;
  if (index === -6) primaryLabel = 'A';
  else if (index === -3) primaryLabel = 'B';
  else if (index === 0) primaryLabel = 'O';
  else if (index === 6) primaryLabel = 'C';

  const side = index < 0 ? 'LEFT' : index > 0 ? 'RIGHT' : 'PIVOT';
  const subCode = index === 0 ? 'O' : index < 0 ? `L${Math.abs(index)}` : `R${index}`;
  const displayName = primaryLabel ? `${primaryLabel} (${subCode})` : subCode;

  return {
    id: primaryLabel ?? subCode,
    index,
    primaryLabel,
    displayName,
    xModel,
    xFromPivotMeters,
    side,
  };
});

export const BEAM_HOLE_MAP = new Map<string, HoleDefinition>(
  BEAM_HOLES.map((h) => [h.id, h]),
);

export function createInitialMomentWeights(
  massKg: number = ASSUMED_DEFAULTS.weightMassKg,
): MomentWeightPlacement[] {
  return [1, 2, 3, 4, 5, 6].map((num) => ({
    id: `W${num}`,
    label: `Quả nặng #${num}`,
    massKg,
    holeId: null,
    xFromPivotMeters: 0,
    isAttached: false,
    attachedStandInstanceId: null,
    stackIndex: 0,
    attachedDynamometerInstanceId: null,
    dynStackIndex: 0,
    freeWorldPosition: null,
    attachedBalanceInstanceId: null,
    attachedRobervalBalanceId: null,
    attachedRobervalPanSide: null,
  }));
}

export const INITIAL_WEIGHTS: MomentWeightPlacement[] = createInitialMomentWeights();

export const LEARNING_SCENARIOS: LearningScenario[] = [
  {
    id: 'exp_1_pivot_o',
    code: 'Thử nghiệm 1',
    title: 'Treo quả nặng tại trục quay O',
    shortDesc: 'Kiểm tra đường tác dụng của lực đi qua trục quay O (d = 0).',
    placements: [{ holeId: 'O', count: 1 }],
    scientificNote:
      'Đường tác dụng của trọng lực đi thẳng qua trục quay O nên cánh tay đòn d = 0 m. Do đó mômen lực M = F·d = 0 N·m, thanh không bị làm quay.',
    questionAnswer:
      'Trả lời Câu hỏi 1 SGK: Khi treo quả nặng đúng tại vị trí trục quay O, thanh nhựa không quay.',
  },
  {
    id: 'exp_2_point_a',
    code: 'Thử nghiệm 2A',
    title: 'Treo quả nặng tại vị trí A (Phía trái O)',
    shortDesc: 'Quan sát chiều quay khi đặt lực ở phía bên trái trục O.',
    placements: [{ holeId: 'A', count: 1 }],
    scientificNote:
      'Trọng lực P đặt tại A (cách O một đoạn d = 0.30 m về bên trái) tạo mômen dương (+0.294 N·m), làm thanh quay ngược chiều kim đồng hồ (↺).',
    questionAnswer:
      'Trả lời Câu hỏi 2 SGK (Điểm A): Lực kéo đầu bên trái đi xuống, làm thanh quay ngược chiều kim đồng hồ quanh trục O.',
  },
  {
    id: 'exp_2_point_c',
    code: 'Thử nghiệm 2C',
    title: 'Treo quả nặng tại vị trí C (Phía phải O)',
    shortDesc: 'So sánh chiều tác dụng làm quay ở phía đối diện trục O.',
    placements: [{ holeId: 'C', count: 1 }],
    scientificNote:
      'Trọng lực P đặt tại C (cách O một đoạn d = 0.30 m về bên phải) tạo mômen âm (-0.294 N·m), làm thanh quay thuận chiều kim đồng hồ (↻) — ngược chiều với khi treo tại A.',
    questionAnswer:
      'Trả lời Câu hỏi 2 SGK (Điểm C): Lực kéo đầu bên phải đi xuống, làm thanh quay thuận chiều kim đồng hồ quanh trục O.',
  },
  {
    id: 'exp_3_distance_ab',
    code: 'Thử nghiệm 3',
    title: 'So sánh gần và xa trục (B so với A)',
    shortDesc: 'Cùng độ lớn lực P, điểm đặt lực tại A xa trục O gấp đôi tại B.',
    placements: [{ holeId: 'B', count: 1 }],
    scientificNote:
      'Tại B (d = 0.15 m), mômen M = 0.147 N·m, chỉ bằng một nửa so với khi treo cùng quả nặng đó tại A (d = 0.30 m, M = 0.294 N·m). Cánh tay đòn càng lớn thì tác dụng làm quay càng lớn.',
    questionAnswer:
      'Treo tại A hoặc B đều làm thanh quay ngược chiều kim đồng hồ, nhưng tại A tác dụng làm quay mạnh gấp đôi tại B.',
  },
  {
    id: 'exp_4_balance_asymmetric',
    code: 'Thử nghiệm 4',
    title: 'Cân bằng mômen hai phía (2 quả tại B & 1 quả tại C)',
    shortDesc: 'Khám phá điều kiện cân bằng quay khi cánh tay đòn hai bên khác nhau.',
    placements: [
      { holeId: 'B', count: 2 },
      { holeId: 'C', count: 1 },
    ],
    scientificNote:
      'Bên trái: 2 quả nặng tại B (d = 0.15 m) tạo M_trái = +0.294 N·m (↺). Bên phải: 1 quả nặng tại C (d = 0.30 m) tạo M_phải = -0.294 N·m (↻). Tổng mômen Στ = 0 N·m, thanh cân bằng nằm ngang!',
    questionAnswer:
      'Mở rộng khám phá: Khi tổng mômen làm quay ngược chiều kim đồng hồ bằng tổng mômen làm quay thuận chiều kim đồng hồ (Στ = 0), thanh đứng cân bằng.',
  },
  {
    id: 'exp_5_spec_verify',
    code: 'Kiểm tra số học',
    title: 'Ví dụ kiểm thử số học SPEC (Mục 11: d = 0.10 m)',
    shortDesc: 'Kiểm chứng m = 0.10 kg, g = 9.8 m/s², d = 0.10 m tại lỗ L2.',
    placements: [{ holeId: 'L2', count: 1 }],
    scientificNote:
      'Theo đúng Mục 11 SPEC: Với m = 0.10 kg, g = 9.8 m/s², d = 0.10 m (lỗ L2 cách O 2 khoảng lỗ) => F = mg = 0.98 N và M = F·d = 0.098 N·m.',
    questionAnswer: 'Xác minh công thức tính mômen chính xác đến phần nghìn N·m.',
  },
];

export const SPEC_EVIDENCE_TABLE = [
  {
    id: 'E01',
    claim: 'Mômen lực có độ lớn M = r·F·sinθ = F·d',
    source: 'OpenStax University Physics Vol 1, Sec 10.6',
    status: 'VERIFIED',
  },
  {
    id: 'E02',
    claim: 'Cánh tay đòn d là khoảng cách vuông góc từ trục quay O đến giá của lực',
    source: 'OpenStax University Physics Vol 1, Sec 10.6',
    status: 'VERIFIED',
  },
  {
    id: 'E03',
    claim: 'Tổng đại số mômen Στ = 0 là điều kiện cân bằng quay tĩnh',
    source: 'OpenStax University Physics Vol 1, Sec 12.1',
    status: 'VERIFIED',
  },
  {
    id: 'E04',
    claim: 'Lực có đường tác dụng đi qua trục O có d = 0 ⇒ M = 0 N·m',
    source: 'OpenStax University Physics Vol 1, Sec 10.6 & 12.2',
    status: 'VERIFIED',
  },
  {
    id: 'E05',
    claim: 'Dụng cụ gồm thanh nhựa lỗ đều, giá đỡ trục O (nhãn A, B, O, C) và quả nặng có móc',
    source: 'Ảnh SGK Hình 18.1',
    status: 'OBSERVED',
  },
  {
    id: 'E06',
    claim: 'Kích thước mô hình (thanh 1.0 đơn vị, bước lỗ 0.05 m, m = 0.10 kg, g = 9.8 m/s²)',
    source: 'Tham số mô phỏng giáo dục',
    status: 'INFERRED / ASSUMED DEFAULT',
  },
] as const;
