export type OpticalDeviceType =
  | 'prism'
  | 'converging'
  | 'diverging'
  | 'plano-convex'
  | 'plano-concave';

export interface Vec2 {
  x: number;
  z: number;
}

export interface LaserState {
  x: number;
  z: number;
  angle: number; // radians, 0 = pointing +X
  beams: [boolean, boolean, boolean]; // [top (-Z), center (0), bottom (+Z)]
}

export interface OpticState {
  type: OpticalDeviceType;
  x: number;
  z: number;
  angle: number; // radians
  ior: number; // 1.33 - 2.00
}

export interface WorldLaserSource extends LaserState {
  id: string;
}

export interface WorldOpticElement extends OpticState {
  id: string;
  showAnnotations: boolean;
  whiteDispersion: boolean;
}

export interface WorldRayBounds {
  halfW: number;
  halfD: number;
}

export interface RaySegment {
  start: Vec2;
  end: Vec2;
  color: string;
  intensity: number;
  isVirtual?: boolean;
  isInside?: boolean;
  beamIndex: number;
}

export interface NormalGuide {
  point: Vec2;
  normal: Vec2; // unit outward normal
  length: number;
}

export interface AngleArc {
  center: Vec2;
  startAngle: number;
  endAngle: number;
  radius: number;
  label: string;
  color: string;
}

export interface LaserProjectedLabel {
  id: string;
  text: string;
  x: number; // bench local X (cm)
  z: number; // bench local Z (cm)
  y?: number; // bench local Y (cm)
  color?: string;
}

export interface PrismMetrics {
  kind: 'prism';
  hasHit: boolean;
  i1Deg: number | null;
  r1Deg: number | null;
  r2Deg: number | null;
  i2Deg: number | null;
  deviationDeg: number | null;
  totalInternalReflection: boolean;
}

export interface LensMetrics {
  kind: 'lens';
  focalLengthCm: number; // positive for converging, negative for diverging
  isConverging: boolean;
  passesThroughO: boolean;
  parallelAxis: boolean;
}

export type OpticalMetrics = PrismMetrics | LensMetrics;

export interface SimulationResult {
  segments: RaySegment[];
  virtualSegments: RaySegment[];
  normals: NormalGuide[];
  angleArcs: AngleArc[];
  labels: LaserProjectedLabel[];
  metrics: OpticalMetrics;
  conclusion: string;
}

export interface OpticInstanceSimulation {
  opticId: string;
  type: OpticalDeviceType;
  ior: number;
  metrics: OpticalMetrics;
  conclusion: string;
  showAnnotations: boolean;
  whiteDispersion: boolean;
}

export interface FocusMarker {
  x: number;
  z: number;
  colorHex: number;
}

/**
 * Đánh giá vùng nguy hiểm “thấu kính nằm trong tiêu điểm / quá sát laser”.
 * Tính bởi computeLensFocusDanger (laser/focusDanger.ts) từ vị trí, tiêu cự
 * và trạng thái bật/tắt của các tia — xem ghi chú vật lý trong file đó.
 * `kind: 'focus'` = một thấu kính khác nằm trong vùng tiêu điểm thật F' của
 * thấu kính hội tụ (chùm tia hội tụ, mật độ công suất rất cao).
 * `kind: 'near-laser'` = thấu kính đặt quá sát cửa phát tia laser.
 * Chỉ thấu kính hội tụ mới có tiêu điểm thật; thấu kính phân kì (f < 0)
 * không bao giờ sinh ra trường hợp 'focus'.
 */
export type FocusDangerKind = 'focus' | 'near-laser';

export interface FocusDangerAssessment {
  kind: FocusDangerKind;
  /** Thấu kính hội tụ tạo ra tiêu điểm (kind 'focus') hoặc thấu kính đang bị chiếu (kind 'near-laser'). */
  sourceLensId: string;
  sourceLensType: OpticalDeviceType;
  /** Thấu kính/lăng kính đang nằm trong vùng tiêu điểm (kind 'focus'); null với kind 'near-laser'. */
  victimOpticId: string | null;
  victimOpticType: OpticalDeviceType | null;
  /** Tiêu cự f của thấu kính nguồn (cm); null khi thấu kính nguồn là phân kì ở trường hợp 'near-laser'. */
  focalLengthCm: number | null;
  /** Vị trí tiêu điểm thật F' (cm, hệ raytracer); null với kind 'near-laser'. */
  focusX: number | null;
  focusZ: number | null;
  /** Khoảng cách đo được (cm): |thấu kính bị chiếu − F'| ('focus') hoặc tâm thấu kính tới đầu vòi phát gần nhất ('near-laser'). */
  distanceCm: number;
  /** Bán kính vùng nguy hiểm quanh F' ('focus') hoặc ngưỡng khoảng cách an toàn ('near-laser'), tính bằng cm. */
  dangerRadiusCm: number;
  /** Mật độ công suất ước tính tại vị trí thấu kính (mW/cm²). */
  intensityMwPerCm2: number;
  /** Ngưỡng mật độ công suất an toàn mô phỏng (mW/cm²). */
  safeIntensityMwPerCm2: number;
  /** Số tia laser đang bật chiếu trúng thấu kính nguồn. */
  activeBeamCount: number;
}

export interface AxisLineSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

export interface WorldSimulationResult {
  segments: RaySegment[];
  virtualSegments: RaySegment[];
  normals: NormalGuide[];
  angleArcs: AngleArc[];
  labels: LaserProjectedLabel[];
  axisLines: AxisLineSegment[];
  focusMarkers: FocusMarker[];
  perOptic: Record<string, OpticInstanceSimulation>;
  anyBeamHitOptic: boolean;
  /** Trường hợp nguy hiểm nhất về thấu kính trong tiêu điểm / sát laser (null = an toàn). */
  focusDanger?: FocusDangerAssessment | null;
}

export type PresetId = 'hinh-4-4' | 'song-song' | 'hinh-5-8';
