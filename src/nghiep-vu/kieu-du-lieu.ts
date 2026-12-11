/**
 * OPENLAB 3D — DOMAIN TYPES & MODULE CONTRACTS
 * Tuân thủ đặc tả OL3D-MASTER-SPEC v1.0
 * Tách biệt 4 lớp độc lập:
 * 1. Geometry / Presentation Layer
 * 2. Scientific / Technical Metadata Layer
 * 3. Behavior / Capabilities Layer
 * 4. Scene Instance / Placement Layer
 */

export type PublicationStatus =
  | 'draft'
  | 'submitted'
  | 'in-review'
  | 'changes-requested'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'deprecated';

export type VerificationStatus =
  | 'not-verified'
  | 'partially-verified'
  | 'verified'
  | 'failed';

export type DataProvenanceStatus =
  | 'illustrative' // Dữ liệu mẫu minh họa
  | 'reported'     // Dữ liệu do người tạo cung cấp
  | 'measured'     // Đã đo đạc thực nghiệm nhưng chờ hội đồng duyệt
  | 'verified';    // Đã kiểm chứng chuẩn đo lường

export type CapabilityState =
  | 'ui-demo'
  | 'implemented'
  | 'validated'
  | 'not-implemented';

export type ScienceSubject =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'stem'
  | 'general-science';

export type EquipmentGroupGId =
  | 'G01' // Đo chiều dài, kích thước, góc (Thước cặp, Panme, Thước đo góc)
  | 'G02' // Cân, khối lượng, lực, cơ học (Cân điện tử, Lực kế, Quả cân, Ròng rọc)
  | 'G03' // Thời gian, nhiệt độ, điện (Đồng hồ bấm giây, Nhiệt kế, Ampe/Vôn kế, Vạn năng)
  | 'G04' // Chứa & đo thể tích chất lỏng (Ống đong, Buret, Pipet, Bình định mức, Cốc)
  | 'G05' // Hóa học, gia nhiệt (Ống nghiệm, Đèn cồn, Bình tam giác, Bình tràn, Nhiệt lượng kế)
  | 'G06' // Quang học, ánh sáng (Thấu kính, Gương cầu, Lăng kính, Nguồn Laser)
  | 'G07' // Điện tử & mạch điện (Pin, Điện trở, Biến trở, Công tắc, LED, Cuộn cảm ứng)
  | 'G08' // Cơ học, nhiệt học, năng lượng (Xe lăn, Mặt phẳng nghiêng, Lò xo, Khối ma sát)
  | 'G09' // Sinh học, mẫu vật quan sát (Kính hiển vi, Tiêu bản lam kính, Mô hình ADN)
  | 'G10'; // Môi trường, mẫu, sinh thái (Máy đo pH, Máy đo EC/TDS, Độ đục NTU, DO)

export type PhysicsFidelityLevel = 'L1' | 'L2' | 'L3' | 'L4';

export interface MeasurementRecord {
  recordId: string;
  assetId: string;
  assetNameVi: string;
  groupG?: EquipmentGroupGId;
  fidelityLevel: PhysicsFidelityLevel;
  timestamp: number;
  simulationElapsedSec: number;
  data: Record<string, number>;
  unit: string;
  environmentSnapshot?: {
    airTemperatureC: number;
    gravityMps2: number;
    atmosphericPressureKPa: number;
  };
}

export type EquipmentCategoryId =
  | 'mass-measurement'
  | 'volume-measurement'
  | 'force-measurement'
  | 'length-measurement'
  | 'measuring-instrument'
  | 'laboratory-glassware'
  | 'chemical-apparatus'
  | 'solid-specimens'
  | 'hollow-specimens'
  | 'electrical-equipment'
  | 'optical-equipment'
  | 'thermal-equipment'
  | 'biology-microscopy'
  | 'support-hardware';

export type ProceduralArchetype =
  | 'electronic-balance'
  | 'graduated-cylinder'
  | 'beaker-250'
  | 'overflow-can'
  | 'spring-dynamometer'
  | 'vernier-caliper'
  | 'calibration-weight'
  | 'solid-cylinder'
  | 'solid-sphere'
  | 'solid-block'
  | 'erlenmeyer-flask'
  | 'retort-stand'
  | 'optical-lens'
  | 'optical-bench'
  | 'optical-lamp'
  | 'frosted-f-object'
  | 'optical-screen'
  | 'optical-power-supply'
  | 'optical-lens-box'
  | 'thermometer'
  | 'alcohol-burner'
  | 'hollow-cylinder'
  | 'laser-source'
  | 'optical-prism'
  | 'galvanometer'
  | 'digital-multimeter'
  | 'induction-coil-led'
  | 'porcelain-dish'
  | 'separatory-funnel'
  | 'distillation-flask'
  | 'optical-microscope'
  | 'dna-double-helix'
  | 'water-dispenser'
  | 'stopwatch'
  | 'dc-battery-holder'
  | 'dc-power-supply'
  | 'dc-con-o-battery'
  | 'dc-knife-switch'
  | 'dc-light-bulb-126'
  | 'dc-rheostat-20'
  | 'dc-ammeter'
  | 'dc-voltmeter'
  | 'dc-fuse-1a'
  | 'dc-resistor'
  | 'dc-wire-banana'
  | 'dc-series-circuit-kit'
  | 'thermal-heating-vessel'
  | 'ice-cubes-tray'
  | 'tripod-wire-gauze'
  | 'pascal-hydraulic-press'
  | 'pascal-weight-100g'
  | 'copper-wire-ring-3g'
  | 'reagent-bottle-agno3-400'
  | 'beaker-bomex-100'
  | 'bohr-atomic-model'
  | 'magnetic-spectrum-bar'
  | 'bar-magnet-3d'
  | 'compass-needle-stand'
  | 'acoustic-fork-rack'
  | 'acoustic-resonance-box'
  | 'acoustic-rubber-mallet'
  | 'acoustic-microphone'
  | 'acoustic-mic-stand'
  | 'acoustic-oscilloscope'
  | 'acoustic-bnc-cable'
  | 'friction-wood-block'
  | 'rolls-royce-phantom'
  | 'roberval-balance'
  | 'roberval-weight-box'
  | 'roberval-eraser'
  | 'roberval-chalk-box'
  | 'roberval-wood-block'
  | 'roberval-mystery-weight'
  | 'digital-timer-mc964'
  | 'ac-power-strip-220v'
  | 'photogate'
  | 'photogate-flag-card'
  | 'pendulum'
  | 'optical-beam-lamp'
  | 'spring-dynamometer-stb-1n'
  | 'spring-dynamometer-stb-2-5n'
  | 'spring-dynamometer-stb-5n'
  | 'spring-dynamometer-stb-stand'
  | 'laser-3beam-source'
  | 'optic-prism-60'
  | 'optic-lens-converging'
  | 'optic-lens-diverging'
  | 'optic-lens-plano-convex'
  | 'optic-lens-plano-concave'
  | 'test-tube-rack-6'
  | 'wooden-test-tube-clamp'
  | 'watch-glass-dish'
  | 'glass-stirring-rod'
  | 'evaporating-porcelain-dish'
  | 'chemical-bottle-zn'
  | 'chemical-bottle-s'
  | 'chemical-bottle-caco3'
  | 'chemical-bottle-cuso4'
  | 'chemical-bottle-br2'
  | 'chemical-bottle-hcl'
  | 'chemical-bottle-h2so4'
  | 'chemical-bottle-naoh-solid'
  | 'chemical-lab-spoon'
  | 'glass-dropper-pipette'
  | 'moment-torque-stand'
  | 'moment-hooked-weight-box'
  | 'ph-paper-booklet'
  | 'ph-paper-strip'
  | 'litmus-paper-booklet-blue'
  | 'litmus-paper-booklet-red'
  | 'litmus-paper-strip-blue'
  | 'litmus-paper-strip-red'
  // Thí nghiệm Natri + Clo (2Na + Cl₂ → 2NaCl).
  | 'chemical-bottle-na-metal'
  | 'metal-tongs'
  | 'combustion-spoon'
  | 'rubber-stopper-spoon'
  | 'sodium-knife'
  // Thí nghiệm Dây sắt + Clo (2Fe + 3Cl₂ → 2FeCl₃).
  | 'iron-wire-coil'
  // Thí nghiệm Thanh sắt uốn cong (Fe) + AgNO₃.
  | 'bent-iron-rod'
  // Thí nghiệm Natri + Nước (2Na + 2H₂O → 2NaOH + H₂↑).
  | 'glass-basin'
  | 'petri-dish'
  | 'phenolphthalein-bottle'
  | 'al-powder-bottle'
  | 'crystallizing-dish'
  | 'white-paper'
  | 'red-phosphorus-bottle'
  | 'narrow-wide-beam-kit';

export interface QuantityValue {
  value: number;
  unit: string;
  uncertainty?: number;
  uncertaintyUnit?: string;
  status: DataProvenanceStatus;
  methodRef?: string;
  measuredAt?: string;
  notes?: string;
}

/**
 * LỚP 1 — HÌNH HỌC VÀ HIỂN THỊ (Geometry / Presentation Layer)
 */
export interface GeometryNodeSpec {
  nodeName: string;
  role: 'root' | 'body' | 'scale_display' | 'scale_marks' | 'liquid_surface' | 'plunger' | 'handle' | 'measurement_anchor' | 'lens_element' | 'sensor' | 'indicator' | 'connector';
  description: string;
}

export interface GeometryAssetSpec {
  modelFormat: 'GLB' | 'glTF' | 'PROCEDURAL_PBR';
  modelUri: string;
  modelFileVersion: string;
  thumbnailUri?: string;
  realPhotoUris?: string[];
  proceduralArchetype: ProceduralArchetype;
  upAxis: 'Y';
  anchor: 'base-center' | 'center' | 'top-hook';
  boundingBoxM: {
    width: number;  // X (m)
    height: number; // Y (m)
    depth: number;  // Z (m)
  };
  dimensions: {
    height: QuantityValue;
    widthOrDiameter: QuantityValue;
    depth?: QuantityValue;
  };
  triangleCount: number;
  materialCount: number;
  namedNodes: GeometryNodeSpec[];
  scaleValidation: VerificationStatus;
}

/**
 * LỚP 2 — HỒ SƠ KHOA HỌC VÀ KỸ THUẬT (Scientific / Technical Metadata Layer)
 */
export interface ScientificMetadata {
  material: {
    value: string;
    status: DataProvenanceStatus;
  };
  referenceMass?: QuantityValue;
  referenceVolume?: QuantityValue;
  referenceDensity?: QuantityValue;
  density?: QuantityValue;
  capacity?: QuantityValue;
  focalLength?: QuantityValue;
  /** Khe hở giữa hai nhánh khung chữ U của cổng quang điện. */
  beamGap?: QuantityValue;
  /** Chiều cao tia hồng ngoại so với mặt bàn khi cổng đứng trên đế. */
  beamHeight?: QuantityValue;
  /** Bề rộng chắn sáng của thanh chắn sáng (dùng tính v = d / t). */
  blockingWidth?: QuantityValue;
  /** Chiều dài dây con lắc đơn (mặc định 0,50 m, chỉnh được 0,20–0,60 m). */
  pendulumLength?: QuantityValue;
  /** Đường kính quả cầu con lắc (Ø 30 mm — bề rộng chắn tia). */
  bobDiameter?: QuantityValue;
  temperatureRating?: QuantityValue;
  thermalResistance?: QuantityValue;
  internalCavity?: {
    isHollow: boolean;
    cavityVolume?: QuantityValue;
    wallThickness?: QuantityValue;
  };
}

export interface MeasurementMetadata {
  isMeasuringInstrument: boolean;
  measuredQuantity?:
    | 'mass'
    | 'volume'
    | 'force'
    | 'length'
    | 'temperature'
    | 'focal-length'
    | 'electric-current'
    | 'voltage-resistance'
    | 'refraction-angle'
    | 'magnification'
    | 'pressure'
    | 'magnetic-flux'
    | 'frequency'
    | 'time'
    | 'pH'
    | 'none';
  rangeMin?: QuantityValue;
  rangeMax?: QuantityValue;
  leastCount?: QuantityValue; // Độ chia nhỏ nhất (ĐCNN)
  /** Sai số dụng cụ theo SGK (thường bằng ½ ĐCNN; tách biệt rõ khỏi ĐCNN và dung sai chuẩn). */
  sgkInstrumentError?: QuantityValue;
  /** Tóm tắt dung sai thực tế theo chuẩn (OIML, ASTM, ISO, IEC, TT38/2021) hoặc datasheet. */
  realWorldToleranceSummary?: string;
  /** Trạng thái minh bạch model/cấp chính xác trên web (không tự nâng thành đã kiểm định). */
  modelVerificationStatus?:
    | 'unverified-model'
    | 'class-unspecified'
    | 'nominal-only'
    | 'tt38-reference'
    | 'verified-spec';
  /** Phân loại rõ sai số phép đo, dung sai chế tạo, thang bán định lượng, hay chỉ thị 0. */
  toleranceCategory?:
    | 'measurement-error'
    | 'manufacturing-tolerance'
    | 'semi-quantitative-scale'
    | 'null-indicator';
  zeroOffsetSupported?: boolean;
  calibrationMethod?: string;
  referenceStandard?: string;
  lastMeasuredDate?: string;
}

/**
 * LỚP 3 — HÀNH VI VÀ KHẢ NĂNG TƯƠNG TÁC (Behavior / Capabilities Layer)
 */
export interface EquipmentCapability {
  id:
    | 'selectable'
    | 'translatable'
    | 'rotatable'
    | 'scalableViewOnly'
    | 'showDimensions'
    | 'readScale'
    | 'weighObject'
    | 'displacementVolume'
    | 'measureForce'
    | 'caliperMeasure'
    | 'opticalFocus';
  state: CapabilityState;
  behaviorModuleId?: string;
  config?: Record<string, string | number | boolean>;
}

export interface BehaviorDefinition {
  id: string;
  name: string;
  version: string;
  moduleApiVersion: string;
  supportedAssetKinds: Array<'equipment' | 'specimen'>;
  supportedCapabilities: EquipmentCapability['id'][];
  safetyLevel: 'visual-only' | 'interactive' | 'measurement';
  implementationState: CapabilityState;
  description: string;
  allowedParameters: string[];
}

/**
 * HỒ SƠ KIỂM CHỨNG & QUẢN TRỊ (Governance & Provenance)
 */
export interface ValidationSummary {
  assetReviewStatus: PublicationStatus;
  geometryStatus: VerificationStatus;
  metrologyStatus: VerificationStatus;
  behaviorStatus: CapabilityState;
  safetyStatus: 'reviewed' | 'not-reviewed';
  reviewerNotes?: string;
}

export interface ProvenanceMetadata {
  createdBy: string;
  authorRole: string;
  organization: string;
  sourceType: 'sample-data' | 'school-lab-scan' | 'manufacturer-spec' | 'student-studio-submission';
  createdAt: string;
  updatedAt: string;
  license: string;
  redistributionAllowed: boolean;
}

export interface TextbookReferenceMetadata {
  bookTitle: string;
  chapter: string;
  lesson: string;
  figureRef?: string;
  figureLabel?: string;
  standardFunction: string;
  usageGuidelines: string;
  safetyNote?: string;
}

export type EquipmentOperatingPrincipleId =
  | 'container'
  | 'meter'
  | 'circuit-connectable'
  | 'reaction-vessel'
  | 'static-model';

export const STATIC_MODEL_WARNING_VI =
  'Chỉ để xem hình dáng — chưa dùng được như thật';

const OPERATING_PRINCIPLE_LABELS_VI: Record<EquipmentOperatingPrincipleId, string> = {
  container: 'Dụng cụ chứa',
  meter: 'Đồng hồ đo',
  'circuit-connectable': 'Nối mạch được',
  'reaction-vessel': 'Bình phản ứng',
  'static-model': 'Chỉ để xem hình dáng (mô hình tĩnh)',
};

export function getOperatingPrincipleLabelVi(
  principleId: EquipmentOperatingPrincipleId | null | undefined,
): string {
  if (!principleId) return '';
  return OPERATING_PRINCIPLE_LABELS_VI[principleId] ?? '';
}

/**
 * ĐỊNH NGHĨA TÀI SẢN 3D HOÀN CHỈNH (AssetDefinition / EquipmentAsset)
 */
export interface AssetDefinition {
  assetId: string; // Mã bất biến: OL3D-EQP-...
  slug: string;
  name: {
    vi: string;
    en: string;
  };
  kind: 'equipment' | 'specimen';
  subject: ScienceSubject;
  category: EquipmentCategoryId;
  categoryIds: EquipmentCategoryId[];
  /**
   * Ẩn khỏi danh sách dụng cụ cho người dùng chọn (thanh dụng cụ, tìm
   * kiếm, AssetExplorer) nhưng entry vẫn tồn tại trong catalog để code
   * sinh instance nội bộ được — VD: mẩu giấy pH chỉ lấy bằng cách xé
   * từ tập giấy, không cho lấy riêng từ tủ thiết bị (trùng với tập
   * giấy + quỳ tím). Xem `isListableCatalogAsset` (benchDropUtils.ts).
   */
  hiddenFromCatalog?: boolean;
  equipmentGroupG?: EquipmentGroupGId;
  physicsFidelityLevel?: PhysicsFidelityLevel;
  operatingPrinciple?: EquipmentOperatingPrincipleId;
  materialCategory?: string;
  tags: string[];
  summary: string;
  textbookRef?: TextbookReferenceMetadata;
  // Tách biệt các phiên bản theo Phần IV Mục 10
  assetVersion: string;
  manifestSchemaVersion: string;
  moduleApiVersion: string;
  // 3 lớp dữ liệu tài sản gốc
  geometry: GeometryAssetSpec;
  scientificProperties: ScientificMetadata;
  measurementMetadata: MeasurementMetadata;
  capabilities: EquipmentCapability[];
  behaviorIds: string[];
  validation: ValidationSummary;
  provenance: ProvenanceMetadata;
}

/** Trạng thái thành phần hóa chất động trong bình (lỏng/ion, rắn, khí, dung môi) — Part C */
export interface VesselContentsState {
  aqueousMmol: Record<string, number>;
  solidsG: Record<string, number>;
  gasesMmol: Record<string, number>;
  waterMl: number;
  h2so4Concentrated?: boolean;
}

/** Bản ghi từng bước trong chuỗi phản ứng nối tiếp (tối đa 4 bước / thao tác) */
export interface CascadeStepRecord {
  stepNumber: number;
  reactionId: string;
  triggerLabel: string;
  equation: string;
  observation: string;
  explanation?: string;
  productsSummary: string;
  ratioStatus?: string;
  thermal?: 'tỏa nhiệt' | 'thu nhiệt' | 'không đổi rõ rệt';
  gas?: 'none' | 'h2' | 'co2' | 'so2' | 'h2s' | 'no-to-no2' | 'no2' | 'h2-pop';
  toxicGas?: 'SO2' | 'NO2' | 'H2S' | 'NO/NO2';
  tempDeltaC?: number;
}

/**
 * LỚP 4 — PHIÊN BẢN ĐẶT TRONG CẢNH (Scene Instance Layer)
 * Không bao giờ ghi đè vào AssetDefinition gốc.
 */
export interface SceneInstance {
  instanceId: string;
  assetId: string;
  assetVersion: string;
  customLabel?: string;
  parentZone:
    | 'bench-main'
    | 'bench-scale'
    | 'bench-glassware'
    | 'retort-holder'
    | 'room-floor';
  transform: {
    positionM: [number, number, number];
    rotationRad: [number, number, number];
    displayScale: [number, number, number];
  };
  visible: boolean;
  locked: boolean;
  labelVisible: boolean;
  instanceState: {
    tareOffsetG?: number;
    measuredMassG?: number;
    baseLiquidLevelMl?: number;
    liquidLevelMl?: number;
    jawOpeningMm?: number;
    springExtensionN?: number;
    isPoweredOn?: boolean;
    incidentAngleDeg?: number;
    galvanometerDeflection?: number; // -1..+1 (-50..+50 uA)
    multimeterMode?: 'DCV' | 'DCA' | 'OHM' | 'V' | 'A' | 'Ω';
    multimeterValue?: number;
    magnification?: 4 | 10 | 40 | 100;
    /** Kính hiển vi — tiêu bản đang đặt trên bàn kính ('nst' = nhiễm sắc thể, 'onion' = biểu bì vảy hành). */
    microscopeSlideId?: 'nst' | 'onion';
    /** Kính hiển vi — đã nhỏ dầu soi lên tiêu bản (cần cho vật kính 100x). */
    microscopeOilOnSlide?: boolean;
    /** Kính hiển vi — vật kính còn dính dầu sau khi dùng 100x (cần lau kính mới hết nhòe). */
    microscopeLensOily?: boolean;
    /** Kính hiển vi — đèn LED chiếu sáng bật/tắt. */
    microscopeLampOn?: boolean;
    /** Kính hiển vi — độ sáng đèn LED (0..100). */
    microscopeLampBrightness?: number;
    /** Kính hiển vi — độ mở màn chắn sáng (0..100). */
    microscopeDiaphragm?: number;
    /** Kính hiển vi — vị trí ốc to chỉnh thô (0..100; điểm nét khi cộng với ốc nhỏ = 50). */
    microscopeCoarseFocus?: number;
    /** Kính hiển vi — vị trí ốc nhỏ chỉnh tinh (-10..+10). */
    microscopeFineFocus?: number;
    isHeating?: boolean;
    showHeatedTestTube?: boolean;
    temperatureC?: number;
    iceMassG?: number;
    thermalPhase?: 'subzero-ice' | 'melting-0c' | 'liquid-heating' | 'boiling-100c';
    isValveOpen?: boolean;
    overflowingVolumeMl?: number;
    railCoordCm?: number;
    isLampLit?: boolean;
    beamMode?: 'single' | 'triple' | 'white-f';
    experimentMode?: 'imaging' | 'rays';
    supplyVoltageV?: number;
    lensProfileId?: string;
    focalLengthCm?: number;
    objectDistanceDCm?: number;
    screenDistanceCm?: number;
    projectedImageDPrimeCm?: number;
    projectedImageMag?: number;
    projectedImageType?: 'real-inverted' | 'virtual-upright' | 'infinity';
    rayOffsetYCm?: number;
    rayAngleDeg?: number;
    isCablesConnected?: boolean;
    wirePosConnected?: boolean;
    wireNegConnected?: boolean;
    focusZ?: number;
    specimenId?: string;
    isLightOn?: boolean;
    leftHoleIndex?: number;
    leftMassG?: number;
    rightHoleIndex?: number;
    rightMassG?: number;
    switchClosed?: boolean;
    slot1Inserted?: boolean;
    slot1Reversed?: boolean;
    slot2Inserted?: boolean;
    slot2Reversed?: boolean;
    batteryReversed?: boolean;
    sliderRatio?: number;
    rheostatOhm?: number;
    ammeterReadingA?: number;
    ammeterRangeMaxA?: number;
    ammeterNeedleAngleRad?: number;
    voltmeterReadingV?: number;
    voltmeterRangeMaxV?: number;
    voltmeterNeedleAngleRad?: number;
    bulbPowerW?: number;
    bulbCurrentA?: number;
    bulbVoltageV?: number;
    /** Đợt 3.10 — Bóng đèn đã cháy đứt dây tóc (mạch hở tại đèn; cần thay đèn mới). */
    bulbBurned?: boolean;
    /** Đợt 3.10 — Nhiệt độ dây tóc hiện tại (°C) — dùng cho độ sáng tăng dần và cháy đèn. */
    bulbTempC?: number;
    /** Đợt 3.10 — Độ sáng hiển thị của bóng đèn (0..1,5) — theo nhiệt độ dây tóc, có quán tính nhiệt. */
    bulbGlowW?: number;
    /** Đợt 3.10 — Góc kim ampe kế / vôn kế ĐANG HIỂN THỊ (có quán tính, dao động nhẹ rồi ổn định). */
    ammeterNeedleAngleDisplayRad?: number;
    voltmeterNeedleAngleDisplayRad?: number;
    /** Đợt 3.10 — Cầu chì 1A đã đứt (mạch hở tại cầu chì; cần thay cầu chì mới). */
    fuseBlown?: boolean;
    /** Điện trở cố định (Ω) và thông số dòng/áp/công suất tức thời. */
    resistanceOhm?: number;
    resistorCurrentA?: number;
    resistorVoltageV?: number;
    resistorPowerW?: number;
    /** Định luật Ohm thực tế: điện trở sau hiệu ứng nhiệt Joule + phòng, nhiệt độ dây (°C), độ khớp (%). */
    ohmsLawEffectiveROhm?: number;
    ohmsLawWireTempC?: number;
    ohmsLawMatchPercent?: number;
    /** Đợt 3.10 — Mức pin còn lại của giá đỡ pin (1 = pin mới, 0 = pin hết). */
    batteryCharge?: number;
    weightsPiston1?: number;
    weightsPiston2?: number;
    showPascalArrows?: boolean;
    showForceVectors?: boolean;
    showRulerGrid?: boolean;
    capOpen?: boolean;
    bottleTilted?: boolean;
    glassOpacity?: number;
    chemicalReactionMode?: string;
    reactionProgress?: number;
    showIntegratedBalance?: boolean;
  /** Loại dung dịch trong vật chứa (dùng cho mô phỏng phản ứng hóa chất) */
    liquidSubstance?:
      | 'water'
      | 'agno3'
      | 'naoh'
      | 'cu-no3-2'
      | 'fe-no3-2'
      | 'fe-no3-3'
      | 'cuso4'
      | 'br2'
      | 'hcl'
      | 'h2so4'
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
      | 'nano2';
    /** Khối lượng chất rắn còn lại trong lọ hóa chất rắn (g) */
    solidMassG?: number;
    /** Chất rắn đang múc trên đầu muỗng thí nghiệm */
    spoonSolidType?: 'none' | 'zn' | 's' | 'caco3' | 'naoh' | 'p' | 'cu' | 'fe' | 'ag' | 'agcl' | 'agbr' | 'ag2so4' | 'cuoh2' | 'caso4' | 'zns' | 'nacl' | 'fecl3' | 'feoh3' | 'cuo' | 'fes' | 'cus' | 'fe3o4' | 'fe2o3' | 'zno' | 'cao' | 'p2o5' | 'feoh2' | 'znoh2' | 'ag2o' | 'ag2s' | 'caso3' | 'caco3-ppt' | 's-precip';
    /** Khối lượng mẫu rắn trên muỗng (g) */
    spoonSolidMassG?: number;
    /** Chất rắn đã cho vào cốc / bát sứ / bình thủy tinh */
    vesselSolidType?: 'none' | 'zn' | 's' | 'caco3' | 'naoh' | 'p' | 'cu' | 'fe' | 'ag' | 'agcl' | 'agbr' | 'ag2so4' | 'cuoh2' | 'caso4' | 'zns' | 'nacl' | 'fecl3' | 'feoh3' | 'cuo' | 'fes' | 'cus' | 'fe3o4' | 'fe2o3' | 'zno' | 'cao' | 'p2o5' | 'feoh2' | 'znoh2' | 'ag2o' | 'ag2s' | 'caso3' | 'caco3-ppt' | 's-precip';
    /** Khối lượng chất rắn nằm trong vật chứa (g) */
    vesselSolidMassG?: number;
    /** Khối lượng chất rắn lúc phản ứng bắt đầu (g) — để tính lượng rắn
     * đã phản ứng (khối lượng ban đầu − khối lượng còn lại), phục vụ đo
     * pH khi acid đã bị Zn/CaCO₃ tiêu thụ một phần hoặc hoàn toàn. */
    vesselReactionStartMassG?: number;
    /** Trạng thái phản ứng sủi bọt khí / kết tủa trong cốc */
    vesselGasReaction?: 'none' | 'zn-hcl' | 'zn-h2so4' | 'caco3-hcl' | 'caco3-h2so4' | 'zn-cuso4' | 'zn-br2' | 'zn-s-heated' | 'naoh-water' | 'naoh-cuso4' | 'naoh-hcl' | 'naoh-h2so4' | 'naoh-br2' | 'naoh-br2-heated' | 'naoh-agno3' | 'cu-agno3' | 'fe-agno3' | 'zn-agno3' | 'fe-s-heated' | 'cu-s-heated' | 's-o2' | 'p-o2-air' | 'cu-o2' | 'fe-o2' | 'zn-o2' | 'caco3-heated' | 'agno3-heated' | 'fe-hcl' | 'fe-h2so4' | 'fe-cuso4' | 'fe-br2' | 'cu-br2' | 'p-br2' | 's-br2-heated' | 'zn-naoh-aq' | 's-naoh-heated' | 'cu-h2so4-conc' | 'fe-h2so4-conc' | 'zn-h2so4-conc' | 's-h2so4-conc' | 'p-h2so4-conc' | 'naoh-hno3' | 'naoh-fecl3' | 'naoh-cuno32' | 'naoh-feno32' | 'naoh-feno33' | 'naoh-znno32' | 'nacl-water' | 'fecl3-water';
    /** Chất rắn thứ hai trong bình (ví dụ S khi đã có Zn — cho phản ứng Zn + S) */
    vesselSecondSolidType?: 'none' | 'zn' | 's' | 'caco3' | 'naoh' | 'p' | 'cu' | 'fe' | 'ag' | 'agcl' | 'agbr' | 'ag2so4' | 'cuoh2' | 'caso4' | 'zns' | 'nacl' | 'fecl3' | 'feoh3' | 'cuo' | 'fes' | 'cus' | 'fe3o4' | 'fe2o3' | 'zno' | 'cao' | 'p2o5' | 'feoh2' | 'znoh2' | 'ag2o' | 'ag2s' | 'caso3' | 'caco3-ppt' | 's-precip';
    /** Khối lượng chất rắn thứ hai trong bình (g) */
    vesselSecondSolidMassG?: number;
    /** Bình/ống nghiệm đang được đun trên đèn cồn (kẹp gỗ giữ nghiêng 45°) */
    vesselHeating?: boolean;
    /** Công tắc H₂SO₄ đặc (mặc định false = loãng 1 M; true = đặc nóng 98%) */
    h2so4Concentrated?: boolean;
    /** Mốc thời gian (ms) duy trì hiệu ứng phát sáng đỏ rực tỏa nhiệt sau khi tắt đèn cồn (Fe + S) */
    exothermicGlowUntilMs?: number;
    /** Kết tủa trong bình khi rót trộn 2 dung dịch (AgCl trắng, AgBr vàng nhạt, Ag2SO4 trắng ít tan, Cu(OH)2 xanh lam, CaSO4 trắng, Fe(OH)3 nâu đỏ, Ag2O nâu đen, Ag2S đen, CaSO3 trắng, CaCO3 trắng, S vàng) */
    vesselPrecipitate?: 'none' | 'agcl' | 'agbr' | 'ag2so4' | 'cuoh2' | 'ag2o' | 'caso4' | 'feoh3' | 'feoh2' | 'znoh2' | 'ag2s' | 'caso3' | 'caco3-ppt' | 's-precip' | 'cus' | 'fes' | 'zns';
    /** Khối lượng kết tủa còn lại trong bình (g) — tái sử dụng: múc ra bằng thìa. */
    vesselPrecipitateMassG?: number;
    /** Phản ứng lỏng – lỏng khi rót trộn 2 dung dịch trong bình */
    liquidReaction?: 'none' | 'agno3-hcl' | 'agno3-br2' | 'agno3-h2so4-conc' | 'naoh-hcl' | 'naoh-h2so4' | 'naoh-cuso4' | 'naoh-br2' | 'hno3-naoh' | 'fecl3-naoh' | 'naoh-cuno32' | 'naoh-feno32' | 'naoh-feno33' | 'naoh-znno32';
    /** Các chất đã hòa tan trong dung dịch của bình (id → mmol) — tái
     * sử dụng: sổ theo dõi danh tính chất tan (ZnCl₂, Na₂SO₄, FeCl₃,
     * HNO₃...) để hiển thị + giải phản ứng tiếp theo (R20/R21). */
    vesselDissolvedMmol?: Record<string, number>;
    /** Trạng thái động đầy đủ các chất và ion hiện có trong bình (Part C) */
    vesselContents?: VesselContentsState;
    /** Lịch sử chuỗi phản ứng nối tiếp gần nhất (tối đa 4 bước / thao tác) */
    vesselCascadeHistory?: CascadeStepRecord[];
    /** Trạng thái phản ứng hiện tại trên UI 3 trạng thái (Part B/C) */
    vesselReactionStatus?: 'reacted' | 'no-reaction' | 'needs-condition';
    /** Gợi ý điều kiện còn thiếu (VD: 'Đun nóng', 'Nước') */
    vesselConditionHint?: string;
    /** Giải thích khi không xảy ra phản ứng hoặc bị chặn theo guardrail */
    vesselNoReactionReason?: string;
    /** Màu dung dịch động tính từ chuỗi phản ứng (hex) */
    vesselCascadeColorHex?: number | null;
    /** Hiệu ứng khí đang thoát cho chuỗi phản ứng mở rộng */
    vesselCascadeGasFx?: 'none' | 'h2' | 'co2' | 'so2' | 'h2s' | 'no-to-no2' | 'no2' | 'h2-pop';
    /** Thời điểm kết thúc hiệu ứng khí chuỗi phản ứng (ms) */
    vesselCascadeGasUntilMs?: number;
    /** Mốc thời gian Fe(OH)₂ mới sinh ra để chuyển dần sang Fe(OH)₃ ngoài không khí (3–5 s) */
    feoh2CreatedAtMs?: number | null;
    /** Đã công bố sản phẩm của lần phản ứng hiện tại chưa
     * (tránh công bố trùng khi tick chạy nhiều khung hình). */
    reactionProductsPublished?: boolean;
    /** Lượng chất GỐC đã cho vào lần phản ứng vừa công bố — thẻ Kết Quả
     * giải lại từ lượng gốc này (ph*Mmol sau công bố chỉ còn số dư). */
    vesselLastReactionId?: string;
    vesselLastReactionInputs?: Array<{ speciesId: string; amount: number; unit: 'g' | 'mL' | 'mol' }>;
    /** Nhãn nguồn dung dịch NaOH tự điều chế (Q11) — VD: "NaOH tự điều
     * chế (từ Na + H₂O, 0,5 g Na, 0,043 M)". */
    naohSourceLabelVi?: string;
    /** Khí Cl₂ còn lại trong bình nón (mL) — dùng chung R15/R16, nạp
     * lại bằng nút "Nạp lại khí Cl₂" (Q10). */
    cl2RemainingMl?: number;
    /** Khối lượng NaCl tạo thành trong bình clo (g) — R15. */
    naclMassG?: number;
    /** Khối lượng FeCl₃ tạo thành trong bình clo (g) — R16. */
    feCl3MassG?: number;
    /** Xi-lanh thu khí (Q9): loại khí đang thu ('none' = xi-lanh trống). */
    gasSyringeGasType?: 'h2' | 'co2' | 'none';
    /** Xi-lanh thu khí (Q9): thể tích khí đã thu (mL). */
    gasSyringeGasMl?: number;
    /** Số mol thực tế pipette đang mang (khi hút từ BÌNH — quy tắc vàng
     * mục 1.2: không tính lại từ nồng độ lọ gốc). Khi hút từ lọ thì các
     * trường này không có (dùng pourEquivalents như cũ). */
    pipetteAcidMmol?: number;
    pipetteBaseMmol?: number;
    pipetteCuMmol?: number;
    pipetteBr2Mmol?: number;
    pipetteAgMmol?: number;
    /** Số mol HNO₃ riêng pipette đang mang (mmol) — phần HNO₃ trong
     *  pipetteAcidMmol (HNO₃ là sản phẩm của R13, không phải HCl:
     *  rót vào AgNO₃ thì HNO₃ không được tính lại thành HCl). */
    pipetteHno3Mmol?: number;
    /** Các chất tan pipette đang mang (id → mmol) — lấy từ bình. */
    pipetteDissolvedMmol?: Record<string, number>;
    /** Nhãn nguồn dung dịch trong pipette (VD: "NaOH tự điều chế (từ
     * Na + H₂O, 0,5 g Na, 0,043 M)"). */
    pipetteSourceLabelVi?: string;
    /** Tiến trình chuyển màu dung dịch từ không màu sang xanh lam nhạt (0..1) */
    solutionReactionProgress?: number;
    /** Mốc thời gian bắt đầu phản ứng tiếp xúc Cu / Fe + AgNO3 (ms) */
    reactionStartedAtMs?: number | null;
    /** Ẩn cốc tích hợp sẵn của vòng đồng khi vòng đồng đang phản ứng bên trong cốc thủy tinh thật trên bàn */
    suppressStandaloneVessel?: boolean;
    /** Chiều cao phần thanh sắt uốn cong ngập trong dung dịch AgNO₃ (m, theo trục cục bộ thanh sắt) */
    ironDipSubmergedHeightM?: number;
    /** Cờ báo dung dịch AgNO₃ dư lên Fe(III) (k >= 3) → chuyển dần từ xanh lục nhạt sang vàng nâu Fe(NO₃)₃ */
    ironAgNO3Excess?: boolean;
    /** Tỉ lệ mol k = n_AgNO3 / n_Fe cho phản ứng Fe + AgNO3 */
    ironAgNO3MolarRatioK?: number;
    /** Chế độ tỉ lệ lượng chất Fe + AgNO3: tự động theo mol hoặc định tính (Thiếu / Vừa đủ Fe(II) / Trung gian / Dư Fe(III)) */
    ironAgNO3RatioMode?: 'auto' | 'deficient' | 'exact-fe2' | 'intermediate' | 'excess-fe3';
    /** Khối lượng mẫu sắt tham gia phản ứng (g, mặc định 8.5 g) */
    ironSampleMassG?: number;
    /** Lượng AgNO₃ trong bình phản ứng (mmol) để đồng bộ hiển thị trên thanh Fe */
    ironAgNO3AgMmol?: number;
    /** Cao độ mặt thoáng dung dịch tại thời điểm nhúng (m, world Y) */
    ironDipSurfaceWorldYM?: number;
    // Giấy chỉ thị pH vạn năng (tập giấy + mẩu giấy rời).
    /** Tập giấy đang mở (true) hay gấp lại (false). */
    phPaperOpen?: boolean;
    /** Số mẩu giấy còn trong tập (mặc định 6). */
    phStripsLeft?: number;
    /** Trạng thái mẩu giấy rời: 'fresh' (chưa đo) | 'measured' (đã đo). */
    phStripState?: 'fresh' | 'measured';
    /** pH đã đo được (1–14) — null khi chưa đo. */
    phMeasuredPh?: number | null;
    /** Màu giấy sau khi đo (hex) — đầu mẩu giấy loang tới trong 0,8 s. */
    phMeasuredColorHex?: string | null;
    /** Thời điểm đo (giây, đồng hồ nowChemSec) — để nội suy loang màu. */
    phMeasuredAtSec?: number;
    /** Giấy có đang bị tẩy màu (Br₂ còn dư) — nhạt dần sang trắng ngà. */
    phBleaching?: boolean;
    /** Ô bảng chuẩn đang khoanh sáng khi so màu (1–14). */
    phMatchCell?: number | null;
    /** Có đang khoanh sáng ô pH trên bảng so màu không. */
    phMatchHighlight?: boolean;
    /** instanceId của tập giấy mà mẩu giấy này được xé ra. */
    phSourceBookletId?: string | null;
    /** Tên dung dịch đã đo (tiếng Việt) — hiện trên thẻ kết quả. */
    phMeasuredSourceLabel?: string | null;
    /** Ghi chú giải thích pH (SGK) — hiện trên thẻ kết quả. */
    phMeasuredExplanation?: string | null;
    /** Theo dõi thành phần dung dịch trong bình để tính pH (mmol đương lượng):
     * acid = H⁺ (HCl 1 mmol/mL, H₂SO₄ 2 mmol/mL),
     * base = OH⁻ (NaOH lỏng 0,1 mmol/mL; NaOH rắn 25 mmol/g),
     * cu = Cu²⁺ (CuSO₄ 10% ≈ 0,69 mmol/mL — bẫy kiềm tạo Cu(OH)₂↓),
     * br2 = Br₂ (nước bromine ≈ 0,21 mmol/mL — bẫy kiềm + tẩy màu giấy),
     * ag = Ag⁺ (AgNO₃ 0,1 M ≈ 0,1 mmol/mL — để thẻ định lượng tính R13/R14),
     * hno3 = HNO₃ (mmol — PHẦN acid là HNO₃ trong acid tổng; HNO₃ là
     * SẢN PHẨM của R13, không phải HCl: khi giải lại R13 (rót thêm
     * AgNO₃ sau khi vừa đủ) thì lượng HCl = acid − hno3, tránh tính
     * thừa AgCl). */
    phAcidMmol?: number;
    phBaseMmol?: number;
    phCuMmol?: number;
    phBr2Mmol?: number;
    phAgMmol?: number;
    phHno3Mmol?: number;
    // Giấy quỳ tím (tập quỳ xanh / tập quỳ đỏ + mẩu quỳ rời) — đợt định lượng.
    /** Màu gốc của tập/mẩu quỳ: 'blue' (quỳ xanh) | 'red' (quỳ đỏ). */
    litmusStripColor?: 'blue' | 'red';
    /** Số mẩu quỳ còn trong tập (mặc định 6). */
    litmusStripsLeft?: number;
    /** Trạng thái mẩu quỳ rời: 'fresh' (chưa đo) | 'measured' (đã đo). */
    litmusStripState?: 'fresh' | 'measured';
    /** pH đã đo được (1–14) — null khi chưa đo. */
    litmusMeasuredPh?: number | null;
    /** Màu quỳ sau khi đo (hex) — đầu mẩu quỳ loang tới trong 0,8 s. */
    litmusMeasuredColorHex?: string | null;
    /** Thời điểm đo (giây, đồng hồ nowChemSec) — để nội suy loang màu. */
    litmusMeasuredAtSec?: number;
    /** Quỳ có đang bị tẩy màu (Br₂ còn dư) — nhạt dần sang trắng ngà. */
    litmusBleaching?: boolean;
    /** instanceId của tập quỳ mà mẩu quỳ này được xé ra. */
    litmusSourceBookletId?: string | null;
    /** Tên dung dịch đã đo (tiếng Việt) — hiện trên thẻ kết quả. */
    litmusMeasuredSourceLabel?: string | null;
    /** Kết luận acid/base của quỳ (VD: "Quỳ xanh hóa đỏ — môi trường acid"). */
    litmusMeasuredExplanation?: string | null;
    // Thí nghiệm Natri + Clo → Muối ăn (2Na + Cl₂ → 2NaCl).
    /** Bước hiện tại của quy trình 8 bước (0..7; 8 = đã xong). */
    naClStepIndex?: number;
    /** Kính bảo hộ + găng tay nitrile đã bật trong giao diện. */
    naClPpeOn?: boolean;
    /** Nắp lọ natri đang mở. */
    naClSodiumCapOpen?: boolean;
    /** Mốc giờ (giây, nowChemSec) lúc mở nắp lọ natri — để cảnh báo để ngoài không khí lâu. */
    naClSodiumCapOpenAtSec?: number;
    /** Khối lượng mẩu natri đã chọn (g) — chuẩn 0,5 g; > 1 g cảnh báo vàng; ≥ 2 g mức đỏ. */
    naClSodiumMassG?: number | null;
    /** Đã cắt + gắp mẩu natri bằng kẹp kim loại dài (đã lau dầu). */
    naClSodiumTaken?: boolean;
    /** Mẩu natri đã đun nóng chảy/cháy trên đèn cồn. */
    naClSodiumHeated?: boolean;
    /** Nút bình clo đang mở. */
    naClFlaskOpen?: boolean;
    /** Loại bình chứa khí clo đã chọn. */
    naClFlaskContainer?: 'erlenmeyer-glass' | 'plastic' | 'sealed-no-vent';
    /** Đã đưa nhanh natri vào bình clo (đậy bằng nút cao su có thìa sắt). */
    naClInserted?: boolean;
    /** Phản ứng natri cháy trong khí clo đang chạy. */
    naClReactionRunning?: boolean;
    /** Tiến trình phản ứng (0..1). */
    naClReactionProgress?: number;
    /** Phản ứng đã xong (natri cháy hết). */
    naClReactionDone?: boolean;
    /** Bình đã nguội hẳn sau phản ứng. */
    naClFlaskCooled?: boolean;
    /** Đã bày tinh thể NaCl lên đĩa thủy tinh. */
    naClCrystalsOnDish?: boolean;
    /** Bình clo bị nứt do dùng natri ≥ 2 g. */
    naClFlaskCracked?: boolean;
    /** Đã xảy ra nổ (natri vào nước). */
    naClExploded?: boolean;
    /** Đã dọn dẹp xong (đậy kín lọ natri + bình clo) — thí nghiệm hoàn thành. */
    naClCleanedUp?: boolean;
    /** Mốc giờ (giây, nowChemSec) lúc phản ứng xong — để tính đã nguội chưa (4 s). */
    naClCoolStartSec?: number;
    /** Đã thử cầm trực tiếp natri bằng con trỏ chuột (mức đỏ, tắt khi lấy đúng bằng kẹp). */
    naClGrabbedBare?: boolean;
    /** Đã thử thả natri vào nước (mức đỏ, khóa tới khi làm lại). */
    naClDroppedInWater?: boolean;
    /** Đã thử đưa dụng cụ ướt vào bình clo (mức vàng). */
    naClWetTool?: boolean;
    /** Đã thử đặt hóa chất không tương thích cạnh bình clo (mức vàng). */
    naClIncompatibleNear?: boolean;
    /** Đã thử đặt natri cháy gần vật dễ cháy (mức đỏ). */
    naClFlammablesNear?: boolean;
    /** Đã thử mở bình khi phản ứng đang chạy (mức đỏ, tắt khi phản ứng xong). */
    naClOpenAttemptedWhileBurning?: boolean;
    /** Đã thử đưa natri chưa đốt nóng vào bình (mức vàng, tắt khi đun nóng xong). */
    naClNaNotHeatedAttempt?: boolean;
    /** Kẹp gắp đang giữ mẩu natri. */
    naClTongsHolding?: boolean;
    /** Kẹp gắp đang giữ mẫu nào (ngoài mẩu natri NaCl): 'zinc' = hạt kẽm
     *  múc từ lọ Zn, 'ph-strip' = mẩu giấy pH/quỳ trên bàn, 'iron-wire' =
     *  dây sắt xoắn đã chuẩn bị cho Fe + Cl₂. 'none'/undefined = kẹp trống. */
    tongsHeldKind?: 'none' | 'zinc' | 'ph-strip' | 'iron-wire';
    /** Khối lượng chất rắn kẹp đang giữ (g) — hạt kẽm múc từ lọ Zn (5,0 g/lần). */
    tongsHeldSolidMassG?: number;
    /** Id của mẩu giấy pH/quỳ đang được kẹp giữ (mẩu thật ẩn khỏi bàn,
     *  hiện ở đầu kẹp; thả ra thì hiện lại đúng vị trí). */
    tongsHeldInstanceId?: string | null;
    /** Muỗng đốt đang đựng mẩu natri. */
    naClSpoonLoaded?: boolean;
    /** Mẩu natri trong muỗng đốt đã đun nóng (sáng cam). */
    naClSpoonHeated?: boolean;
    // Thí nghiệm Dây sắt + Clo → Sắt(III) chloride (2Fe + 3Cl₂ → 2FeCl₃).
    /** Bước hiện tại của quy trình 9 bước (0..8; 9 = đã xong). */
    feClStepIndex?: number;
    /** Kính bảo hộ + găng tay nitrile đã bật trong giao diện. */
    feClPpeOn?: boolean;
    /** Dây sắt đã chuẩn bị (gắn mẩu than + lót cát + kẹp giữ). */
    feClWireReady?: boolean;
    /** Mẩu than nhỏ (~0,2 g) đã gắn ở đầu dây sắt. */
    feClCharcoalAttached?: boolean;
    /** Lớp cát lót đáy bình clo đã có (~0,5 cm). */
    feClSandLayer?: boolean;
    /** Kẹp gắp đang giữ dây sắt. */
    feClTongsHoldingWire?: boolean;
    /** Dây sắt đã đốt nóng đỏ trên đèn cồn. */
    feClWireHeated?: boolean;
    /** Tủ hút đang BẬT (dùng chung với thí nghiệm Natri + Clo). */
    feClHoodOn?: boolean;
    /** Nút bình clo đang mở. */
    feClFlaskOpen?: boolean;
    /** Đã đưa nhanh dây sắt nóng đỏ vào bình clo. */
    feClInserted?: boolean;
    /** Phản ứng dây sắt cháy trong khí clo đang chạy. */
    feClReactionRunning?: boolean;
    /** Tiến trình phản ứng (0..1). */
    feClReactionProgress?: number;
    /** Phản ứng đã xong (clo cháy hết / dây cháy dở). */
    feClReactionDone?: boolean;
    /** Bình đã nguội hẳn sau phản ứng. */
    feClFlaskCooled?: boolean;
    /** Đã phun nước hòa tan FeCl₃ thành dung dịch đỏ nâu. */
    feClDissolved?: boolean;
    /** Nước còn lại trong bình tia (mL) — dung tích 250 mL, mỗi lần phun 10 mL. */
    feClWaterRemainingMl?: number;
    /** Đã dọn dẹp xong (đậy kín bình clo + cất dụng cụ) — thí nghiệm hoàn thành. */
    feClCleanedUp?: boolean;
    /** Mốc giờ (giây, nowChemSec) lúc phản ứng xong — để tính đã nguội chưa (4 s). */
    feClCoolStartSec?: number;
    /** Đã thử cầm trực tiếp dây sắt nóng bằng con trỏ chuột (mức đỏ, tắt khi kẹp đúng). */
    feClGrabbedBare?: boolean;
    /** Đã thử mở bình khi phản ứng đang chạy (mức đỏ, tắt khi phản ứng xong). */
    feClOpenAttemptedWhileBurning?: boolean;
    /** Đã thử để bình mở miệng trong lúc phản ứng (mức đỏ). */
    feClLeftOpenDuringReaction?: boolean;
    /** Đã thử phun nước khi bình còn nóng (mức đỏ, tắt khi bình nguội). */
    feClSprayAttemptedWhileHot?: boolean;
    /** Đã thử đưa dây sắt chưa đốt nóng vào bình (mức vàng, tắt khi đun nóng xong). */
    feClWireNotHeatedAttempt?: boolean;
    /** Đã thử đưa dụng cụ ướt vào bình clo (mức vàng). */
    feClWetTool?: boolean;
    /** Đã thử đặt dây sắt nóng gần vật dễ cháy (mức đỏ). */
    feClFlammablesNear?: boolean;
    /** Dây sắt đang ở trong bình clo (ẩn dây trên bàn, hiện dây trong bình). */
    feClWireInFlask?: boolean;
    // Thí nghiệm Natri + Nước (2Na + 2H₂O → 2NaOH + H₂↑) — trạng thái sống
    // trên instance của ĐĨA PETRI (đĩa vừa đựng mẩu natri khô để cắt, vừa
    // là đĩa phản ứng ở chế độ B). Xem naH2OEngine.ts.
    naH2OStepIndex?: number;
    /** Kính bảo hộ đã bật trong giao diện. */
    naH2OGogglesOn?: boolean;
    /** Găng tay đã bật trong giao diện. */
    naH2OGlovesOn?: boolean;
    /** Chế độ: 'basin' = chậu nước 500 mL; 'dish' = đĩa Petri ~20 mL + phenolphthalein. */
    naH2OMode?: 'basin' | 'dish';
    /** Nước trong chậu (mL) — 0 = chưa đổ, 500 = đã đổ. */
    naH2OBasinWaterMl?: number;
    /** Nước trong đĩa Petri lớn (mL) — 0 = chưa thêm, 20 = đã thêm. */
    naH2ODishWaterMl?: number;
    /** Số giọt phenolphthalein đã nhỏ vào đĩa Petri (chế độ B). */
    naH2OPpDrops?: number;
    /** Nắp lọ natri đang mở (đồng bộ với lọ natri qua naClSodiumCapOpen). */
    naH2OSodiumCapOpen?: boolean;
    /** Mốc giờ (giây) lúc mở nắp lọ natri. */
    naH2OSodiumCapOpenAtSec?: number;
    /** Khối natri đã lấy ra đặt lên đĩa Petri nhỏ để cắt. */
    naH2OBlockOnDish?: boolean;
    /** Chiều dài thỏi natri còn lại (mm) — giảm dần sau mỗi lần cắt. */
    naH2OBlockRemainingMm?: number;
    /** Đã cắt bỏ lớp oxit xỉn (mặt cắt mới trắng bạc) chưa. */
    naH2OOxideRemoved?: boolean;
    /** Các mẩu natri đã cắt, nằm trên đĩa Petri nhỏ. */
    naH2OCutPieces?: import('../phong-lab-3d/natri-nuoc/dong-co').NaH2OCutPiece[];
    /** Tổng số mẩu đã cắt từ đầu thí nghiệm (đếm đơn điệu tăng — id mẩu piece-N không bị trùng sau khi mẩu đã thả bị xóa). */
    naH2OPiecesCutTotal?: number;
    /** Mẩu đang chọn để dùng (id trong naH2OCutPieces). */
    naH2OSelectedPieceId?: string | null;
    /** Mẩu đang chọn đã cân xong chưa. */
    naH2OSodiumWeighed?: boolean;
    /** Mẩu đang đặt trên đĩa cân (để hiện số trên màn hình LCD + 3D). */
    naH2OSodiumOnBalance?: boolean;
    /** Đã xác nhận thẻ cảnh báo toàn màn hình cho mẩu ≥ 2 g chưa. */
    naH2OLargePieceConfirmed?: boolean;
    /** Đã thả mẩu natri vào nước chưa. */
    naH2OSodiumDropped?: boolean;
    /** Khối lượng (g) của mẩu vừa thả — giữ lại sau khi mẩu tan hết. */
    naH2ODroppedMassG?: number | null;
    /** Mẩu đang phản ứng trong dụng cụ nào. */
    naH2OSodiumInVessel?: 'basin' | 'dish' | null;
    /** Phản ứng natri + nước đang chạy. */
    naH2OReactionRunning?: boolean;
    /** Tiến trình phản ứng (0..1). */
    naH2OReactionProgress?: number;
    /** Số giây tích lũy từ lúc bắt đầu phản ứng. */
    naH2OReactionElapsedSec?: number;
    /** Thời lượng phản ứng của lần chạy này (giây, theo mức định tính). */
    naH2OReactionDurationSec?: number;
    /** Phản ứng đã xong (natri tan hết). */
    naH2OReactionDone?: boolean;
    /** Số giây tích lũy từ lúc phản ứng xong (để tính đã nguội chưa). */
    naH2OCoolSec?: number;
    /** Dung dịch đã nguội hẳn sau phản ứng. */
    naH2OFlaskCooled?: boolean;
    /** Đã thử dung dịch sau phản ứng (phenolphthalein / quỳ tím / giấy pH). */
    naH2OSolutionTested?: boolean;
    /** Đã nhỏ phenolphthalein vào chậu sau phản ứng (chế độ A). */
    naH2OPpAddedAfter?: boolean;
    /** Đã thử bằng giấy quỳ tím sau phản ứng. */
    naH2OLitmusTested?: boolean;
    /** Đã thử bằng giấy pH sau phản ứng. */
    naH2OPhTested?: boolean;
    /** Đã thu dung dịch NaOH vào bình chứa chất thải. */
    naH2OSolutionDisposed?: boolean;
    /** Đã dọn dẹp xong — thí nghiệm hoàn thành. */
    naH2OCleanedUp?: boolean;
    /** Mô phỏng đang TẠM DỪNG vì tắt đồ bảo hộ giữa chừng. */
    naH2OPaused?: boolean;
    /** Đã thử cầm trực tiếp natri bằng con trỏ chuột (mức đỏ). */
    naH2OGrabbedBare?: boolean;
    /** Mẩu natri rơi ra ngoài chậu, lên mặt bàn (khóa thí nghiệm). */
    naH2OSodiumFellOut?: boolean;
    /** Đã thử thả natri vào dụng cụ đậy kín (mức đỏ). */
    naH2ODroppedClosedAttempt?: boolean;
    /** Đã thử bấm "Xem gần" khi mẩu to đang cháy (mức đỏ). */
    naH2OZoomCloseAttempt?: boolean;
    /** Đã thử thả natri khi đèn cồn đang cháy ngay cạnh chậu (mức đỏ). */
    naH2OLampLitNearAttempt?: boolean;
    /** Đã đổ dung dịch NaOH bừa bãi (mức đỏ). */
    naH2ODisposedWrong?: boolean;
    /** Lúc thả mẩu thì mẩu chưa thấm dầu (phản ứng chạy yếu/không đều). */
    naH2OOilNotBlottedAtDrop?: boolean;
    /** Đã thử dùng thỏi natri chưa cắt lớp oxit (mức vàng). */
    naH2OOxideNotRemovedAttempt?: boolean;
    /** Nhật ký sự kiện (học tập / xem lại sau). */
    naH2OEventLog?: string[];
    /** Thời điểm bắt đầu phản ứng Na + H₂O trực tiếp trên cốc/bình thông thường (s). */
    vesselNaH2OStartedAtSec?: number;
    /** Khối lượng mẩu Na đang phản ứng với nước trên cốc/bình (g). */
    vesselNaH2OMassG?: number;
    /** Có mẩu kim loại Na khô vừa được thả lên đĩa / giấy lọc. */
    vesselDryNaPiece?: boolean;
    /* --- Đốt bột nhôm trong không khí (R17) — alO2Engine.ts --- */
    alO2PpeOn?: boolean;
    alO2JarOpen?: boolean;
    alO2JarOpenSec?: number;
    alO2AmountInputG?: number;
    alO2PowderOnPaperG?: number;
    alO2PowderInDishG?: number;
    alO2PowderOnSpoonG?: number;
    alO2SpilledG?: number;
    alO2DishFireLit?: boolean;
    alO2DishHot?: boolean;
    alO2DishTempC?: number;
    alO2Burning?: boolean;
    alO2BurnRemainingG?: number;
    alO2BurnEpisodeTotalG?: number;
    alO2BurnProgress?: number;
    alO2BurnDone?: boolean;
    alO2CoolSec?: number;
    alO2Cooled?: boolean;
    alO2TotalBurnedG?: number;
    alO2Al2o3MassG?: number;
    alO2HeatKJ?: number;
    alO2LastLimitingId?: string | null;
    alO2O2FlaskOnBench?: boolean;
    alO2O2FlaskOpen?: boolean;
    alO2O2RemainingMl?: number;
    alO2SpoonIgnited?: boolean;
    alO2FlaskBurning?: boolean;
    alO2FlaskBurnProgress?: number;
    alO2FlaskBurnDone?: boolean;
    alO2FlaskCoolSec?: number;
    alO2FlaskCooled?: boolean;
    alO2FlaskAl2o3MassG?: number;
    alO2FlaskHeatKJ?: number;
    alO2SpoonAlRemainingG?: number;
    alO2DustBlown?: boolean;
    alO2WaterOnFire?: boolean;
    alO2TouchedHot?: boolean;
    alO2AmountBlocked?: boolean;
    alO2FlammablesNear?: boolean;
    alO2BareHandScoop?: boolean;
    alO2SolidBlockAttempt?: boolean;
    alO2CleanedUp?: boolean;
    /* --- Đốt phosphor đỏ trong khí oxi (R18) — pO2Engine.ts --- */
    pO2PpeOn?: boolean;
    pO2HoodOn?: boolean;
    pO2JarOpen?: boolean;
    pO2JarOpenSec?: number;
    pO2JarRemainingG?: number;
    pO2AmountG?: number;
    pO2AmountBlocked?: boolean;
    pO2PowderOnSpoonG?: number;
    pO2SpoonIgnited?: boolean;
    pO2SpoonAirBurnRemainingG?: number;
    pO2AirBurnDone?: boolean;
    pO2SpoonInFlask?: boolean;
    pO2FlaskOpen?: boolean;
    pO2FlaskVented?: boolean;
    pO2FlaskSealed?: boolean;
    pO2O2RemainingMl?: number;
    pO2Burning?: boolean;
    pO2BurnProgress?: number;
    pO2BurnTimeSec?: number;
    pO2FlaskBurnMassG?: number;
    pO2PBurnedG?: number;
    pO2P2o5MassG?: number;
    pO2SmokeLevel?: number;
    pO2HotSec?: number;
    pO2DissolvedMl?: number;
    pO2H3po4Mmol?: number;
    pO2SolutionPh?: number | null;
    pO2ResidueG?: number;
    pO2DampPowder?: boolean;
    pO2BareHandUsed?: boolean;
    pO2TouchedHot?: boolean;
    pO2FlammablesNear?: boolean;
    pO2BurnCount?: number;
    pO2Finished?: boolean;
    /** Kẹp Keck trên bình O₂ (đỏ) đang kẹp chặt nút bình — node trên bình O₂, không phải món riêng (Q6 bài P + O₂). */
    keckClampOn?: boolean;
    // Lọc Màu & Tán Sắc Ánh Sáng (`color-filter-dispersion`)
    filterColor?: 'none' | 'red' | 'green' | 'blue' | 'yellow' | 'cyan' | 'magenta';
    filterPosition?: 'after-prism' | 'before-prism';
    prismDispersionEnabled?: boolean;
    // Mô hình nguyên tử 3D Rutherford - Bohr (`bohr-atomic-model`)
    atomicZ?: number;
    atomicProtons?: number;
    atomicNeutrons?: number;
    atomicElectrons?: number;
    atomicOrbitSpeed?: number;
    atomicPaused?: boolean;
    atomicViewMode?: '3d' | '2d';
    atomicNucleusSpread?: number;
    atomicShowTrails?: boolean;
    atomicShowQuantumCloud?: boolean;
    // Từ phổ của nam châm thẳng 3D (`magnetic-spectrum-bar`)
    magneticPolarity?: 'S-N' | 'N-S';
    magneticMagnetPlaced?: boolean;
    magneticShowFieldLines?: boolean;
    magneticShowCompassProbe?: boolean;
    magneticFilingCount?: number;
    magneticStrength?: number;
    magneticSheetOpacity?: number;
    // Kim nam châm trên trục thẳng đứng / La bàn thí nghiệm (`compass-needle-stand`)
    compassShowDial?: boolean;
    // Bộ dụng cụ thí nghiệm Tần số nguồn âm & Độ cao âm 3D (tách riêng 7 dụng cụ)
    acousticDecayEnabled?: boolean;
    acousticMuted?: boolean;
    acousticShowSoundWaves?: boolean;
    acousticScopePowerOn?: boolean;
    /** Phích cắm nguồn của dao động kí đã ghim vào ổ điện âm sàn — đợt sửa 3.8. */
    acousticPowerPlugPlugged?: boolean;
    acousticTimebaseMs?: number;
    acousticTimebaseLocked?: boolean;
    acousticVerticalGainV?: number;
    acousticScopeFrozen?: boolean;
    acousticCableUnplugged?: boolean;
    acousticStrikeForceN?: number;
    acousticFloorOutletLidOpen?: boolean;
    acousticSelectedRearPart?: string;
    // Dụng cụ thí nghiệm Ma sát (dungcu.git)
    woodOnEdge?: boolean;
    carDoorsOpen?: boolean;
    // Bộ dụng cụ Cân Roberval (can.git)
    robervalRiderGrams?: number;
    robervalMysteryMassG?: number;
    // Đồng hồ đo thời gian hiện số (Hình 1.5 SGK KHTN) & Ổ điện 3 lỗ 220V tách rời
    timerAcPlugged?: boolean;
    timerConnectedOutletId?: string | null;
    timerSocketIndex?: number;
    timerPowerOn?: boolean;
    timerRange?: '9.999' | '99.99';
    timerMode?: 'A' | 'B' | 'A+B' | 'A<->B' | 'T';
    timerElapsedSec?: number;
    timerRunning?: boolean;
    timerShowLabels?: boolean;
    timerActivePart?: '1' | '2' | '3' | '4' | '5' | null;
    timerNotice?: string | null;
    // Ổ điện 3 lỗ 220V Điện Quang tách rời
    outletPowerOn?: boolean;
    // Đèn chiếu tạo chùm sáng song song / hội tụ / phân kì (denchieuquanghoc.git — Hình 15.3 KHTN 7)
    opticalBulbDistanceCm?: number;
    opticalPowerOn?: boolean;
    opticalCutaway?: boolean;
    opticalShowRays?: boolean;
    // Bộ đèn tạo chùm sáng hẹp – rộng (3 khe & giấy A3 — chumsangheprong.git, KHTN 7 H15.2–15.4)
    beamKitAcPlugged?: boolean;
    beamKitConnectedOutletId?: string | null;
    beamKitSocketIndex?: number;
    beamKitLampOn?: boolean;
    beamKitInstalledPlate?: 'single' | 'parallel' | 'fan' | null;
    beamKitFanVariant?: 'divergent' | 'convergent';
    beamKitDarkMode?: boolean;
    beamKitShowRayDiagram?: boolean;
    beamKitBoxAngleDeg?: number;
    beamKitBoxPosX?: number;
    beamKitBoxPosZ?: number;
    beamKitCameraPreset?: 'default' | 'top' | 'closeup';
    // Lực kế lò xo STB tách rời (1N, 2.5N, 5N) & Giá đỡ 3 móc treo (lucke.git)
    dynStbHoldForce?: boolean;
    dynStbTargetForceN?: number;
    dynStbActionToken?: number;
    dynStbActionType?: 'pull-test' | 'release-force' | 'pull-all-1n' | 'reset-table' | null;
    // Bộ thí nghiệm Laser 3 tia & Lăng kính / Thấu kính quang học (laser.git)
    laserPosXCm?: number;
    laserPosZCm?: number;
    laserAngleRad?: number;
    laserBeams?: [boolean, boolean, boolean];
    laserOpticType?: 'prism' | 'converging' | 'diverging' | 'plano-convex' | 'plano-concave';
    laserOpticPosXCm?: number;
    laserOpticPosZCm?: number;
    laserOpticAngleRad?: number;
    laserOpticIor?: number;
    laserShowAnnotations?: boolean;
    laserWhiteDispersion?: boolean;
    laserInteractionMode?: 'move' | 'rotate';
    laserActivePreset?: 'hinh-4-4' | 'song-song' | 'hinh-5-8' | null;
    // 5 Dụng cụ hỗ trợ thí nghiệm (giado_ongnghiem_kepgo_diathuytinh_duathuytinh_batsu.git)
    supportDemoActive?: boolean;
    supportInteractiveStage?: boolean;
    supportMoveOnBench?: boolean;
    supportLampLit?: boolean;
    supportWatchCrystalsVisible?: boolean;
    supportResetNonce?: number;
    // Thí nghiệm Mômen lực tách rời: Giá đỡ (thí nghiệm momen lực) & Hộp quả nặng (có móc treo) (momenluc.git)
    momentPhysicsMode?: 'learning_static' | 'dynamic_rotational';
    momentObserving?: boolean;
    momentGravityMps2?: number;
    momentDefaultMassKg?: number;
    momentVisualLayers?: {
      showForceVectors: boolean;
      showLeverArms: boolean;
      showTorqueArcs: boolean;
      show2DDiagram: boolean;
      showAllHoleMarkers: boolean;
    };
    momentActiveScenarioId?: string | null;
    momentBoxOpen?: boolean;
    momentSelectedWeightId?: string | null;
    momentWeights?: Array<{
      id: string;
      label: string;
      massKg: number;
      holeId: string | null;
      xFromPivotMeters: number;
      isAttached: boolean;
      attachedStandInstanceId: string | null;
      stackIndex: number;
      attachedDynamometerInstanceId?: string | null;
      dynStackIndex?: number;
      freeWorldPosition?: [number, number, number] | null;
      attachedBalanceInstanceId?: string | null;
      attachedRobervalBalanceId?: string | null;
      attachedRobervalPanSide?: 'left' | 'right' | null;
    }>;
    attachedToInstanceId?: string | null;
    attachedLocalOffset?: [number, number, number] | null;
    attachmentSlot?:
      | 'bench'
      | 'shelf'
      | 'side-shelf'
      | 'balance-pan'
      | 'roberval-pan-left'
      | 'roberval-pan-right'
      | 'inside-vessel'
      | 'dynamometer-hook'
      | 'caliper-jaws'
      | 'retort-clamp'
      | 'dispenser-outlet'
      | 'pour-liquid'
      | 'storage-cabinet'
      | 'tripod-top'
      | 'under-tripod'
      | 'pascal-piston-1'
      | 'pascal-piston-2'
      | 'mic-stand-yoke'
      | 'dyn-stand-slot-0'
      | 'dyn-stand-slot-1'
      | 'dyn-stand-slot-2'
      | 'spoon-scoop'
      | 'spoon-drop'
      | 'pipette-draw'
      | 'spoon-scoop-vessel'
      | 'ph-strip-dip'
      | 'ph-strip-drop'
      | 'litmus-strip-dip'
      | 'litmus-strip-drop'
      | 'tongs-pick-na'
      | 'tongs-drop-na'
      | 'tongs-grab-strip'
      | 'tongs-grab-sodium'
      | 'tongs-grab-zinc'
      | 'tongs-grab-wire'
      | 'tongs-heat-wire'
      | 'tongs-insert-wire'
      | 'tongs-drop-sodium-spoon'
      | 'tongs-drop-solid'
      | 'tongs-grab-phstrip'
      | 'tongs-drop-strip'
      | 'battery-slot-1'
      | 'battery-slot-2';
  };
}

/**
 * THIẾT BỊ TRONG THÙNG RÁC (Persistent Trash Bin Record)
 */
export interface TrashedEquipmentItem {
  trashId: string;
  assetId: string;
  instanceId?: string;
  nameVi: string;
  archetype?: ProceduralArchetype;
  subject?: ScienceSubject;
  deletedFrom: 'lab-scene' | 'catalog';
  deletedAt: string;
  instanceSnapshot?: SceneInstance;
}

/**
 * BỘ THIẾT BỊ (Equipment Kit)
 */
export interface EquipmentKit {
  kitId: string;
  kitVersion: string;
  name: {
    vi: string;
    en: string;
  };
  subject: ScienceSubject;
  purpose: string;
  categoryIds: EquipmentCategoryId[];
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  items: Array<{
    assetId: string;
    assetVersion: string;
    quantity: number;
    role: string;
    optional: boolean;
  }>;
}

/**
 * MÔI TRƯỜNG PHÒNG THÍ NGHIỆM 3D (Lab Environment)
 */
export interface LabEnvironment {
  environmentId: string;
  environmentVersion: string;
  name: {
    vi: string;
    en: string;
  };
  subject: ScienceSubject;
  description: string;
  publicationStatus: PublicationStatus;
  visualPreset: {
    skyColorHex: string;
    fogColorHex: string;
    benchTopColorHex: string;
    benchFrameColorHex: string;
    floorColorHex: string;
    keyLightColorHex: string;
    keyLightIntensity: number;
    hemisphereSkyHex: string;
    hemisphereGroundHex: string;
    accentColorHex: string;
  };
  benchDimensionsM: {
    width: number;
    depth: number;
    surfaceHeight: number;
  };
  anchors: Array<{
    anchorId: string;
    label: string;
    positionM: [number, number, number];
  }>;
}

/**
 * BÀI THÍ NGHIỆM (Experiment Definition)
 */
export interface ExperimentStep {
  stepNumber: number;
  id: string;
  title: string;
  description: string;
  instructionDetail: string;
  requiredAssetIds: string[];
  highlightCapability?: EquipmentCapability['id'];
}

export interface ExperimentMeasurementRow {
  id: string;
  quantityName: string;
  symbol: string;
  value: number | string;
  unit: string;
  formulaNote?: string;
  status: DataProvenanceStatus;
}

export interface ExperimentDefinition {
  experimentId: string;
  experimentVersion: string;
  title: string;
  subject: ScienceSubject;
  gradeLevel: string;
  objective: string;
  recommendedKitId: string;
  recommendedEnvironmentId: string;
  simulationFidelity: 'illustrative' | 'interactive-demo' | 'validated';
  safetyNotes: string[];
  formulas: Array<{
    expression: string;
    description: string;
  }>;
  steps: ExperimentStep[];
  sampleResults: ExperimentMeasurementRow[];
}

/**
 * CẢNH THÍ NGHIỆM 3D (Lab Scene)
 */
export interface LabScene {
  sceneId: string;
  sceneRevision: number;
  name: string;
  environmentId: string;
  experimentId: string;
  instances: SceneInstance[];
  cameraPreset: {
    position: [number, number, number];
    target: [number, number, number];
  };
  updatedAt: string;
}
