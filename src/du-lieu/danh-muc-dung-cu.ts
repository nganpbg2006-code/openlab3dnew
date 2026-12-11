import {
  AssetDefinition,
  EquipmentKit,
  ExperimentDefinition,
  LabEnvironment,
  LabScene,
} from '../nghiep-vu/kieu-du-lieu';

export const MOCK_EQUIPMENT_ASSETS: AssetDefinition[] = [
  {
    assetId: 'OL3D-EQP-BAL-0001',
    slug: 'can-dien-tu-hien-so-500g',
    name: {
      vi: 'Cân điện tử hiện số 500 g',
      en: 'Precision Electronic Balance 500 g',
    },
    kind: 'equipment',
    subject: 'physics',
    category: 'mass-measurement',
    categoryIds: ['mass-measurement', 'electrical-equipment'],
    tags: ['can-dien-tu', 'khoi-luong', 'khtn-8', 'do-luong', 'thiet-bi-dien'],
    summary: 'Cân điện tử phòng thí nghiệm độ phân giải 0.01 g có đĩa cân thép không gỉ, lồng chắn gió thấp và màn hình LCD ngược sáng.',
    assetVersion: '1.2.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-BAL-0001/v1.2.0/model.glb',
      modelFileVersion: '1.2.0',
      proceduralArchetype: 'electronic-balance',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.20, height: 0.085, depth: 0.24 },
      dimensions: {
        height: { value: 85, unit: 'mm', status: 'measured', methodRef: 'Thước cặp điện tử Mitutoyo', measuredAt: '2026-09-12' },
        widthOrDiameter: { value: 200, unit: 'mm', status: 'measured', methodRef: 'Thước cặp điện tử Mitutoyo' },
        depth: { value: 240, unit: 'mm', status: 'measured' },
      },
      triangleCount: 4820,
      materialCount: 5,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Gốc tọa độ tâm đáy chân đế cân' },
        { nodeName: 'body', role: 'body', description: 'Thân vỏ nhựa ABS kỹ thuật và khung chắn gió' },
        { nodeName: 'scale_display', role: 'scale_display', description: 'Màn hình LCD hiển thị số đo khối lượng (g)' },
        { nodeName: 'measurement_anchor', role: 'measurement_anchor', description: 'Tâm mặt đĩa cân inox đường kính 120 mm' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Thép không gỉ SUS304 & Nhựa ABS chống hóa chất', status: 'verified' },
      referenceMass: { value: 1450, unit: 'g', uncertainty: 5, uncertaintyUnit: 'g', status: 'reported' },
    },
    measurementMetadata: {
      isMeasuringInstrument: true,
      measuredQuantity: 'mass',
      rangeMin: { value: 0.0, unit: 'g', status: 'verified' },
      rangeMax: { value: 500.0, unit: 'g', status: 'verified' },
      leastCount: { value: 0.01, unit: 'g', status: 'verified' },
      zeroOffsetSupported: true,
      calibrationMethod: 'Hiệu chuẩn ngoại bằng quả cân chuẩn cấp F2 200 g',
      referenceStandard: 'OIML R76-1',
      lastMeasuredDate: '2026-09-12',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'weighObject', state: 'ui-demo', behaviorModuleId: 'bhv-electronic-balance', config: { maxCapacityG: 500, leastCountG: 0.01 } },
      { id: 'readScale', state: 'ui-demo', behaviorModuleId: 'bhv-electronic-balance' },
    ],
    behaviorIds: ['bhv-core-spatial', 'bhv-electronic-balance'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'partially-verified',
      behaviorStatus: 'ui-demo',
      safetyStatus: 'reviewed',
      reviewerNotes: 'Kích thước hình học và đĩa cân đã đối chiếu thiết bị thực tế; mô-đun cân tự động đang ở chế độ UI Demo.',
    },
    provenance: {
      createdBy: 'Nhóm Thiết bị Đo lường KHTN',
      authorRole: 'Giáo viên Vật lí & Kỹ thuật viên Lab',
      organization: 'OpenLab Vietnam',
      sourceType: 'school-lab-scan',
      createdAt: '2026-08-15',
      updatedAt: '2026-10-02',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-CYL-0001',
    slug: 'ong-dong-thuy-tinh-100ml',
    name: {
      vi: 'Ống đong thủy tinh 100 ml',
      en: '100 ml Graduated Cylinder',
    },
    kind: 'equipment',
    subject: 'physics',
    category: 'volume-measurement',
    categoryIds: ['volume-measurement', 'laboratory-glassware'],
    tags: ['ong-dong', 'the-tich', 'thuy-tinh', 'khtn-8'],
    summary: 'Ống đong thủy tinh Borosilicate 3.3 dung tích 100 ml, chân đế lục giác chống lăn, vạch chia 1 ml dùng để đo thể tích chất lỏng và dời chỗ.',
    assetVersion: '1.1.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-CYL-0001/v1.1.0/model.glb',
      modelFileVersion: '1.1.0',
      proceduralArchetype: 'graduated-cylinder',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.065, height: 0.255, depth: 0.065 },
      dimensions: {
        height: { value: 255, unit: 'mm', status: 'verified', methodRef: 'Thước cặp 300 mm' },
        widthOrDiameter: { value: 32, unit: 'mm', status: 'verified', notes: 'Đường kính ngoài thân ống; chân đế rộng 65 mm' },
      },
      triangleCount: 3640,
      materialCount: 3,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy chân lục giác' },
        { nodeName: 'body', role: 'body', description: 'Thân ống thủy tinh Borosilicate trong suốt' },
        { nodeName: 'scale_marks', role: 'scale_marks', description: 'Hệ vạch chia từ 10 ml đến 100 ml' },
        { nodeName: 'liquid_surface', role: 'liquid_surface', description: 'Mặt khum chất lỏng (meniscus) điều chỉnh được' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Thủy tinh Borosilicate 3.3', status: 'verified' },
      capacity: { value: 100, unit: 'ml', uncertainty: 0.5, uncertaintyUnit: 'ml', status: 'verified' },
      referenceMass: { value: 138.5, unit: 'g', status: 'reported' },
    },
    measurementMetadata: {
      isMeasuringInstrument: true,
      measuredQuantity: 'volume',
      rangeMin: { value: 10, unit: 'ml', status: 'verified' },
      rangeMax: { value: 100, unit: 'ml', status: 'verified' },
      leastCount: { value: 1.0, unit: 'ml', status: 'verified' },
      zeroOffsetSupported: false,
      calibrationMethod: 'Chuẩn In (Ex/TD) ở 20°C theo ISO 4788',
      referenceStandard: 'ISO 4788 Class B',
      lastMeasuredDate: '2026-09-20',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'readScale', state: 'ui-demo', behaviorModuleId: 'bhv-graduated-cylinder', config: { capacityMl: 100, leastCountMl: 1 } },
      { id: 'displacementVolume', state: 'ui-demo', behaviorModuleId: 'bhv-graduated-cylinder' },
    ],
    behaviorIds: ['bhv-core-spatial', 'bhv-graduated-cylinder'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'verified',
      behaviorStatus: 'ui-demo',
      safetyStatus: 'reviewed',
      reviewerNotes: 'Tỷ lệ vạch chia và chiều cao cột nước khớp chuẩn ISO 4788; hiệu ứng dời chỗ đang ở mức minh họa từng bước.',
    },
    provenance: {
      createdBy: 'Tổ Hóa - Sinh & Vật lí ứng dụng',
      authorRole: 'Nhóm phát triển học liệu chuẩn',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-08-10',
      updatedAt: '2026-10-05',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-BKR-0001',
    slug: 'coc-thuy-tinh-250ml',
    name: {
      vi: 'Cốc thủy tinh chia độ 250 ml',
      en: '250 ml Low-Form Glass Beaker',
    },
    kind: 'equipment',
    subject: 'chemistry',
    category: 'laboratory-glassware',
    categoryIds: ['laboratory-glassware', 'volume-measurement'],
    tags: ['coc-thuy-tinh', 'beaker', '250ml', 'dung-cu-thuy-tinh'],
    summary: 'Cốc thủy tinh thành thấp có mỏ rót, vạch chia ước lượng từ 50 ml đến 250 ml, dùng chứa chất lỏng hoặc hứng nước từ bình tràn.',
    assetVersion: '1.0.2',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-BKR-0001/v1.0.2/model.glb',
      modelFileVersion: '1.0.1',
      proceduralArchetype: 'beaker-250',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.075, height: 0.098, depth: 0.075 },
      dimensions: {
        height: { value: 98, unit: 'mm', status: 'verified', methodRef: 'ISO 3819' },
        widthOrDiameter: { value: 70, unit: 'mm', status: 'verified' },
      },
      triangleCount: 2890,
      materialCount: 3,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy cốc thủy tinh' },
        { nodeName: 'body', role: 'body', description: 'Thân cốc thủy tinh có mỏ rót' },
        { nodeName: 'scale_marks', role: 'scale_marks', description: 'Vạch chia ước lượng 50 - 250 ml (±5%)' },
        { nodeName: 'liquid_surface', role: 'liquid_surface', description: 'Lớp chất lỏng chứa bên trong' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Thủy tinh chịu nhiệt Borosilicate 3.3', status: 'verified' },
      capacity: { value: 250, unit: 'ml', uncertainty: 12.5, uncertaintyUnit: 'ml', status: 'reported' },
      referenceMass: { value: 96, unit: 'g', status: 'illustrative' },
      temperatureRating: { value: 400, unit: '°C', status: 'reported' },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'volume',
      rangeMin: { value: 50, unit: 'ml', status: 'illustrative' },
      rangeMax: { value: 250, unit: 'ml', status: 'illustrative' },
      leastCount: { value: 25, unit: 'ml', status: 'illustrative' },
      calibrationMethod: 'Vạch chia trên cốc chỉ dùng để ước lượng, không dùng để đo chính xác thể tích.',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'readScale', state: 'ui-demo', behaviorModuleId: 'bhv-graduated-cylinder' },
    ],
    behaviorIds: ['bhv-core-spatial', 'bhv-graduated-cylinder'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'ui-demo',
      safetyStatus: 'reviewed',
      reviewerNotes: 'Lưu ý rõ trong hồ sơ: Cốc thủy tinh có sai số vạch ±5%, không dùng thay ống đong khi đo thể tích chính xác.',
    },
    provenance: {
      createdBy: 'Tổ Hóa học Phổ thông',
      authorRole: 'Giáo viên Hóa học',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-08-18',
      updatedAt: '2026-09-30',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-OVF-0001',
    slug: 'binh-tran-eureka-250ml',
    name: {
      vi: 'Bình tràn Eureka 250 ml',
      en: 'Eureka Overflow Can 250 ml',
    },
    kind: 'equipment',
    subject: 'physics',
    category: 'volume-measurement',
    categoryIds: ['volume-measurement', 'laboratory-glassware'],
    tags: ['binh-tran', 'eureka', 'doi-cho', 'archimedes', 'khtn-8'],
    summary: 'Bình tràn có vòi dẫn nghiêng bên hông dùng xác định thể tích vật rắn không thấm nước và có kích thước lớn không bỏ vừa ống đong.',
    assetVersion: '1.0.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-OVF-0001/v1.0.0/model.glb',
      modelFileVersion: '1.0.0',
      proceduralArchetype: 'overflow-can',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.115, height: 0.135, depth: 0.080 },
      dimensions: {
        height: { value: 135, unit: 'mm', status: 'reported', methodRef: 'Đo mẫu thiết bị trường THPT' },
        widthOrDiameter: { value: 78, unit: 'mm', status: 'reported', notes: 'Chiều rộng tính cả vòi tràn là 115 mm' },
      },
      triangleCount: 3420,
      materialCount: 3,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy bình tràn' },
        { nodeName: 'body', role: 'body', description: 'Thân bình trụ và ống vòi thoát nước nghiêng 35°' },
        { nodeName: 'liquid_surface', role: 'liquid_surface', description: 'Mực nước ngang miệng vòi tràn (102 mm)' },
        { nodeName: 'measurement_anchor', role: 'measurement_anchor', description: 'Đầu mút vòi tràn để đặt cốc/ống đong hứng nước' },
      ],
      scaleValidation: 'partially-verified',
    },
    scientificProperties: {
      material: { value: 'Thủy tinh Borosilicate / Nhôm anod hóa', status: 'reported' },
      capacity: { value: 250, unit: 'ml', status: 'illustrative' },
      referenceMass: { value: 112, unit: 'g', status: 'illustrative' },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'volume',
      calibrationMethod: 'Đổ nước ngập tới miệng vòi tràn, chờ nước ngừng nhỏ giọt trước khi thả vật rắn.',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'displacementVolume', state: 'ui-demo', behaviorModuleId: 'bhv-overflow-displacement', config: { spoutHeightMm: 102 } },
    ],
    behaviorIds: ['bhv-core-spatial', 'bhv-overflow-displacement'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'partially-verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'ui-demo',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'CLB KHKT Him Lam',
      authorRole: 'Nhóm mô hình hóa 3D',
      organization: 'OpenLab Studio Contribution',
      sourceType: 'school-lab-scan',
      createdAt: '2026-09-01',
      updatedAt: '2026-10-10',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-WGT-0001',
    slug: 'qua-can-chuan-50g',
    name: {
      vi: 'Quả cân chuẩn bằng đồng 50 g',
      en: '50 g Brass Calibration Weight',
    },
    kind: 'equipment',
    subject: 'physics',
    category: 'mass-measurement',
    categoryIds: ['mass-measurement', 'solid-specimens'],
    tags: ['qua-can', '50g', 'hieu-chuan', 'dong-thau'],
    summary: 'Quả cân chuẩn hình trụ có núm cầm trên đỉnh, dùng để kiểm tra độ nhạy của cân điện tử hoặc làm tải chuẩn cho lực kế. Móc được vào móc dưới của lực kế lò xo STB khi lực kế treo trên giá đỡ (P = 0,49 N với g = 9,81 m/s²).',
    assetVersion: '1.0.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-WGT-0001/v1.0.0/model.glb',
      modelFileVersion: '1.0.0',
      proceduralArchetype: 'calibration-weight',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.022, height: 0.034, depth: 0.022 },
      dimensions: {
        height: { value: 34, unit: 'mm', status: 'verified' },
        widthOrDiameter: { value: 22, unit: 'mm', status: 'verified' },
      },
      triangleCount: 2140,
      materialCount: 1,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy quả cân' },
        { nodeName: 'body', role: 'body', description: 'Thân trụ đồng thau đánh bóng' },
        { nodeName: 'handle', role: 'handle', description: 'Cổ thắt và núm kẹp nhíp gắp' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Đồng thau mạ Niken-Crôm', status: 'verified' },
      referenceMass: { value: 50.0, unit: 'g', uncertainty: 0.02, uncertaintyUnit: 'g', status: 'verified', methodRef: 'Chuẩn cấp M1' },
      referenceVolume: { value: 5.95, unit: 'cm³', status: 'illustrative' },
      referenceDensity: { value: 8.40, unit: 'g/cm³', status: 'reported' },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'mass',
      referenceStandard: 'OIML R111 Class M1',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Nhóm Thiết bị Đo lường KHTN',
      authorRole: 'Giáo viên Vật lí',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-08-19',
      updatedAt: '2026-09-25',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-SLD-0001',
    slug: 'vat-ran-hinh-tru-nhom',
    name: {
      vi: 'Vật rắn hình trụ hợp kim nhôm',
      en: 'Solid Aluminum Cylinder Specimen',
    },
    kind: 'specimen',
    subject: 'physics',
    category: 'solid-specimens',
    categoryIds: ['solid-specimens'],
    tags: ['vat-mau', 'hinh-tru', 'nhom', 'khoi-luong-rieng', 'khtn-8'],
    summary: 'Mẫu vật rắn đặc hình trụ đều bằng hợp kim nhôm 6061 có móc treo nhỏ, dùng trong bài thực hành xác định khối lượng riêng.',
    assetVersion: '1.0.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-SLD-0001/v1.0.0/model.glb',
      modelFileVersion: '1.0.0',
      proceduralArchetype: 'solid-cylinder',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.025, height: 0.050, depth: 0.025 },
      dimensions: {
        height: { value: 50.0, unit: 'mm', uncertainty: 0.1, uncertaintyUnit: 'mm', status: 'illustrative' },
        widthOrDiameter: { value: 25.0, unit: 'mm', uncertainty: 0.1, uncertaintyUnit: 'mm', status: 'illustrative' },
      },
      triangleCount: 1840,
      materialCount: 2,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy hình trụ' },
        { nodeName: 'body', role: 'body', description: 'Khối trụ hợp kim nhôm đặc' },
        { nodeName: 'handle', role: 'handle', description: 'Khuyên nhỏ buộc chỉ hoặc móc lực kế' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Hợp kim nhôm Al-6061 (Đặc, không rỗng)', status: 'illustrative' },
      referenceMass: { value: 66.25, unit: 'g', status: 'illustrative', notes: 'Dữ liệu minh họa dùng cho bảng mẫu ρ = m / V' },
      referenceVolume: { value: 24.54, unit: 'cm³', status: 'illustrative', notes: 'V = π × r² × h ≈ 24.54 cm³' },
      referenceDensity: { value: 2.70, unit: 'g/cm³', status: 'illustrative' },
      internalCavity: { isHollow: false },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'none',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
      reviewerNotes: 'Số liệu m = 66.25 g và V = 24.54 cm³ là dữ liệu mẫu minh họa (illustrative) để học sinh đối chiếu công thức.',
    },
    provenance: {
      createdBy: 'CLB KHKT Him Lam',
      authorRole: 'Học sinh & Giáo viên hướng dẫn',
      organization: 'OpenLab Studio Contribution',
      sourceType: 'sample-data',
      createdAt: '2026-09-02',
      updatedAt: '2026-10-12',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-SPH-0001',
    slug: 'vat-ran-hinh-cau-thep',
    name: {
      vi: 'Vật rắn hình cầu thép không gỉ',
      en: 'Stainless Steel Sphere Specimen',
    },
    kind: 'specimen',
    subject: 'physics',
    category: 'solid-specimens',
    categoryIds: ['solid-specimens'],
    tags: ['vat-mau', 'hinh-cau', 'thep', 'khoi-luong-rieng'],
    summary: 'Viên bi cầu đặc bằng thép không gỉ đường kính 28 mm đặt trên vòng đế cao su mỏng chống lăn trên mặt bàn.',
    assetVersion: '1.0.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-SPH-0001/v1.0.0/model.glb',
      modelFileVersion: '1.0.0',
      proceduralArchetype: 'solid-sphere',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.028, height: 0.028, depth: 0.028 },
      dimensions: {
        height: { value: 28.0, unit: 'mm', status: 'illustrative' },
        widthOrDiameter: { value: 28.0, unit: 'mm', status: 'illustrative' },
      },
      triangleCount: 2560,
      materialCount: 2,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Điểm tiếp xúc mặt bàn' },
        { nodeName: 'body', role: 'body', description: 'Khối cầu thép đánh bóng gương' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Thép không gỉ AISI 304 (Đặc)', status: 'illustrative' },
      referenceMass: { value: 90.5, unit: 'g', status: 'illustrative' },
      referenceVolume: { value: 11.49, unit: 'cm³', status: 'illustrative' },
      referenceDensity: { value: 7.88, unit: 'g/cm³', status: 'illustrative' },
      internalCavity: { isHollow: false },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'none',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Nhóm Thiết bị Đo lường KHTN',
      authorRole: 'Giáo viên Vật lí',
      organization: 'OpenLab Vietnam',
      sourceType: 'sample-data',
      createdAt: '2026-09-05',
      updatedAt: '2026-10-01',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-BLK-0001',
    slug: 'vat-ran-hinh-hop-dong-thau',
    name: {
      vi: 'Vật rắn hình hộp chữ nhật đồng thau',
      en: 'Rectangular Brass Block Specimen',
    },
    kind: 'specimen',
    subject: 'physics',
    category: 'solid-specimens',
    categoryIds: ['solid-specimens'],
    tags: ['vat-mau', 'hinh-hop', 'dong-thau', 'thuoc-cap'],
    summary: 'Khối hộp chữ nhật đồng thau gia công phẳng 40 × 25 × 15 mm dùng thực hành đo kích thước bằng thước cặp và đo khối lượng riêng.',
    assetVersion: '1.0.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-BLK-0001/v1.0.0/model.glb',
      modelFileVersion: '1.0.0',
      proceduralArchetype: 'solid-block',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.040, height: 0.015, depth: 0.025 },
      dimensions: {
        height: { value: 15.0, unit: 'mm', status: 'illustrative' },
        widthOrDiameter: { value: 40.0, unit: 'mm', status: 'illustrative' },
        depth: { value: 25.0, unit: 'mm', status: 'illustrative' },
      },
      triangleCount: 960,
      materialCount: 1,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm mặt đáy khối hộp' },
        { nodeName: 'body', role: 'body', description: 'Khối đồng thau C36000 vát mép nhẹ 0.5 mm' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Đồng thau C36000 (Đặc)', status: 'illustrative' },
      referenceMass: { value: 127.5, unit: 'g', status: 'illustrative' },
      referenceVolume: { value: 15.0, unit: 'cm³', status: 'illustrative' },
      referenceDensity: { value: 8.50, unit: 'g/cm³', status: 'illustrative' },
      internalCavity: { isHollow: false },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'none',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Phòng Đo lường Cơ khí',
      authorRole: 'Kỹ thuật viên',
      organization: 'OpenLab Vietnam',
      sourceType: 'sample-data',
      createdAt: '2026-09-06',
      updatedAt: '2026-10-01',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-HLW-0001',
    slug: 'vat-ran-rong-co-khoang-ben-trong',
    name: {
      vi: 'Ống trụ kim loại rỗng có khoang kín',
      en: 'Hollow Metallic Cylinder with Internal Cavity',
    },
    kind: 'specimen',
    subject: 'physics',
    category: 'hollow-specimens',
    categoryIds: ['hollow-specimens', 'solid-specimens'],
    tags: ['vat-rong', 'khoang-ben-trong', 'khoi-luong-rieng-bieu-kien', 'canh-bao-khoa-hoc'],
    summary: 'Mẫu vật hình trụ có khoang rỗng bên trong dùng để minh họa sự khác biệt giữa khối lượng riêng của chất tạo vật và khối lượng riêng trung bình của vật rỗng.',
    assetVersion: '1.0.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'PROCEDURAL_PBR',
      modelUri: 'models/OL3D-EQP-HLW-0001/v1.0.0/model.glb',
      modelFileVersion: '1.0.0',
      proceduralArchetype: 'hollow-cylinder',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.036, height: 0.055, depth: 0.036 },
      dimensions: {
        height: { value: 55.0, unit: 'mm', status: 'illustrative' },
        widthOrDiameter: { value: 36.0, unit: 'mm', status: 'illustrative', notes: 'Đường kính lòng rỗng trong: 22.0 mm' },
      },
      triangleCount: 2880,
      materialCount: 2,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy ống trụ rỗng' },
        { nodeName: 'body', role: 'body', description: 'Thành ống hợp kim đồng và khoang rỗng bên trong' },
      ],
      scaleValidation: 'partially-verified',
    },
    scientificProperties: {
      material: { value: 'Hợp kim đồng có khoang rỗng khí bên trong', status: 'illustrative' },
      referenceMass: { value: 148.0, unit: 'g', status: 'illustrative' },
      referenceVolume: { value: 55.98, unit: 'cm³', status: 'illustrative', notes: 'Thể tích bao ngoài khi bịt kín khoang' },
      referenceDensity: { value: 2.64, unit: 'g/cm³', status: 'illustrative', notes: 'Khối lượng riêng biểu kiến (nhỏ hơn đồng đặc 8.5 g/cm³)' },
      internalCavity: {
        isHollow: true,
        cavityVolume: { value: 20.9, unit: 'cm³', status: 'illustrative' },
        wallThickness: { value: 7.0, unit: 'mm', status: 'illustrative' },
      },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'none',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'in-review',
      geometryStatus: 'partially-verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
      reviewerNotes: 'Cảnh báo khoa học: Không suy ra khối lượng riêng vật liệu chỉ từ kích thước bao ngoài nếu chưa kiểm tra khoang rỗng.',
    },
    provenance: {
      createdBy: 'CLB KHKT Him Lam',
      authorRole: 'Nhóm nghiên cứu',
      organization: 'OpenLab Studio Contribution',
      sourceType: 'sample-data',
      createdAt: '2026-09-14',
      updatedAt: '2026-10-15',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-FLK-0001',
    slug: 'binh-tam-giac-erlenmeyer-250ml',
    name: {
      vi: 'Bình tam giác Erlenmeyer 250 ml',
      en: '250 ml Erlenmeyer Conical Flask',
    },
    kind: 'equipment',
    subject: 'chemistry',
    category: 'laboratory-glassware',
    categoryIds: ['laboratory-glassware'],
    tags: ['binh-tam-giac', 'erlenmeyer', 'hoa-hoc', 'chuan-do'],
    summary: 'Bình nón cổ hẹp thủy tinh Borosilicate 250 ml giúp lắc trộn dung dịch không bị sánh ra ngoài, có vạch chia ước lượng.',
    assetVersion: '1.0.1',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-FLK-0001/v1.0.1/model.glb',
      modelFileVersion: '1.0.1',
      proceduralArchetype: 'erlenmeyer-flask',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.085, height: 0.140, depth: 0.085 },
      dimensions: {
        height: { value: 140, unit: 'mm', status: 'verified', methodRef: 'ISO 1773' },
        widthOrDiameter: { value: 85, unit: 'mm', status: 'verified', notes: 'Đường kính cổ bình 34 mm' },
      },
      triangleCount: 3120,
      materialCount: 3,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy bình tam giác' },
        { nodeName: 'body', role: 'body', description: 'Thân nón thủy tinh Borosilicate' },
        { nodeName: 'liquid_surface', role: 'liquid_surface', description: 'Dung dịch chứa trong bình' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Thủy tinh Borosilicate 3.3', status: 'verified' },
      capacity: { value: 250, unit: 'ml', status: 'verified' },
      referenceMass: { value: 105, unit: 'g', status: 'reported' },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'volume',
      rangeMin: { value: 50, unit: 'ml', status: 'illustrative' },
      rangeMax: { value: 250, unit: 'ml', status: 'illustrative' },
      leastCount: { value: 50, unit: 'ml', status: 'illustrative' },
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Tổ Hóa học Phổ thông',
      authorRole: 'Giáo viên Hóa học',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-08-28',
      updatedAt: '2026-09-29',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-STD-0001',
    slug: 'gia-do-thi-nghiem-da-nang',
    name: {
      vi: 'Giá đỡ thí nghiệm kèm khớp nối & tay kẹp',
      en: 'Laboratory Retort Stand with Bosshead & Clamp',
    },
    kind: 'equipment',
    subject: 'physics',
    category: 'support-hardware',
    categoryIds: ['support-hardware'],
    tags: ['gia-do', 'kep-ong-nghiem', 'treo-luc-ke', 'dung-cu-co-dinh'],
    summary: 'Chân đế gang đúc sơn tĩnh điện nặng vững chắc kèm trụ thép thẳng đứng cao 500 mm và khớp kẹp dùng treo lực kế hoặc cố định ống nghiệm.',
    assetVersion: '1.1.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'GLB',
      modelUri: 'models/OL3D-EQP-STD-0001/v1.1.0/model.glb',
      modelFileVersion: '1.1.0',
      proceduralArchetype: 'retort-stand',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.140, height: 0.460, depth: 0.210 },
      dimensions: {
        height: { value: 460, unit: 'mm', status: 'verified' },
        widthOrDiameter: { value: 140, unit: 'mm', status: 'verified' },
        depth: { value: 210, unit: 'mm', status: 'verified' },
      },
      triangleCount: 3760,
      materialCount: 3,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đáy đế gang' },
        { nodeName: 'body', role: 'body', description: 'Đế gang chữ nhật và trụ thép đứng Ø10 mm' },
        { nodeName: 'handle', role: 'handle', description: 'Khớp chữ thập và thanh ngang treo lực kế' },
        { nodeName: 'measurement_anchor', role: 'measurement_anchor', description: 'Móc treo lực kế ở độ cao 380 mm' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Đế gang đúc sơn tĩnh điện & Trụ thép mạ crôm', status: 'verified' },
      referenceMass: { value: 1850, unit: 'g', status: 'reported' },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'none',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Nhóm Thiết bị Đo lường KHTN',
      authorRole: 'Kỹ thuật viên Lab',
      organization: 'OpenLab Vietnam',
      sourceType: 'school-lab-scan',
      createdAt: '2026-08-12',
      updatedAt: '2026-09-22',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-THM-0001',
    slug: 'nhiet-ke-phong-thi-nghiem-110c',
    name: {
      vi: 'Nhiệt kế chất lỏng -10°C đến 110°C',
      en: 'Laboratory Alcohol Thermometer -10°C to 110°C',
    },
    kind: 'equipment',
    subject: 'chemistry',
    category: 'thermal-equipment',
    categoryIds: ['thermal-equipment', 'laboratory-glassware'],
    tags: ['nhiet-ke', 'nhiet-do', 'nhiet-hoc', 'an-toan-khong-thuy-ngan'],
    summary: 'Nhiệt kế thủy tinh bầu rượu nhuộm đỏ an toàn (không chứa thủy ngân), thang đo từ -10°C đến 110°C, độ chia nhỏ nhất 1°C.',
    textbookRef: {
      bookTitle: 'SGK Khoa học tự nhiên 6 (Kết nối tri thức)',
      chapter: 'Chương II: Chất quanh ta',
      lesson: 'Bài 8: Đo nhiệt độ & Bài 10: Các thể của chất và sự chuyển thể',
      standardFunction:
        'Đo nhiệt độ của chất lỏng hoặc vật trong khoảng -10°C đến 110°C với độ chia nhỏ nhất 1°C.',
      usageGuidelines:
        'Nhúng ngập bầu nhiệt kế vào chất cần đo, chờ cột chất lỏng trong ống mao dẫn đứng yên rồi đọc vạch ngang tầm mắt; không dùng nhiệt kế để khuấy.',
      safetyNote:
        'Nhiệt kế thủy tinh rất dễ vỡ — không để rơi, không đun trực tiếp bầu nhiệt kế trên lửa, không đo vượt quá 110°C; sau khi dùng lau khô và cất thẳng đứng trong hộp đựng.',
    },
    assetVersion: '1.0.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'PROCEDURAL_PBR',
      modelUri: 'models/OL3D-EQP-THM-0001/v1.0.0/model.glb',
      modelFileVersion: '1.0.0',
      proceduralArchetype: 'thermometer',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.025, height: 0.220, depth: 0.025 },
      dimensions: {
        height: { value: 220, unit: 'mm', status: 'illustrative' },
        widthOrDiameter: { value: 7, unit: 'mm', status: 'illustrative' },
      },
      triangleCount: 1920,
      materialCount: 3,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Đầu bầu cảm biến nhiệt' },
        { nodeName: 'body', role: 'body', description: 'Thân ống mao dẫn thủy tinh và vạch chia độ C' },
        { nodeName: 'scale_marks', role: 'scale_marks', description: 'Thang đo -10°C đến 110°C' },
      ],
      scaleValidation: 'partially-verified',
    },
    scientificProperties: {
      material: { value: 'Thủy tinh mao dẫn & Cồn hữu cơ nhuộm đỏ', status: 'reported' },
      referenceMass: { value: 28, unit: 'g', status: 'illustrative' },
      temperatureRating: { value: 110, unit: '°C', status: 'verified' },
    },
    measurementMetadata: {
      isMeasuringInstrument: true,
      measuredQuantity: 'temperature',
      rangeMin: { value: -10, unit: '°C', status: 'verified' },
      rangeMax: { value: 110, unit: '°C', status: 'verified' },
      leastCount: { value: 1.0, unit: '°C', status: 'verified' },
      calibrationMethod: 'Kiểm tra điểm 0°C trong hỗn hợp nước đá đang tan và 100°C trong hơi nước sôi ở 1 atm.',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'translatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'rotatable', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'showDimensions', state: 'implemented', behaviorModuleId: 'bhv-core-spatial' },
      { id: 'readScale', state: 'ui-demo', behaviorModuleId: 'bhv-graduated-cylinder' },
    ],
    behaviorIds: ['bhv-core-spatial', 'bhv-graduated-cylinder'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'partially-verified',
      metrologyStatus: 'not-verified',
      behaviorStatus: 'ui-demo',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Tổ Hóa - Sinh & Vật lí ứng dụng',
      authorRole: 'Giáo viên KHTN',
      organization: 'OpenLab Vietnam',
      sourceType: 'sample-data',
      createdAt: '2026-09-12',
      updatedAt: '2026-10-09',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  // =========================================================================
  // BỔ SUNG HỆ THỐNG DỤNG CỤ THÍ NGHIỆM CHUẨN SGK KHOA HỌC TỰ NHIÊN 9 (KNTT)
  // =========================================================================
  {
    assetId: 'OL3D-EQP-GLV-0001',
    slug: 'center-zero-galvanometer',
    name: {
      vi: 'Điện kế nhạy vạch 0 ở giữa — Galvanometer (SGK KHTN 9)',
      en: 'Center-Zero Sensitive Galvanometer (G)',
    },
    kind: 'equipment',
    subject: 'physics',
    category: 'electrical-equipment',
    categoryIds: ['electrical-equipment'],
    tags: ['điện kế', 'cảm ứng điện từ', 'vạch 0 ở giữa', 'dòng điện cảm ứng', 'bài 1', 'bài 14'],
    summary:
      'Điện kế từ điện có vạch số 0 nằm ở chính giữa thang đo (-50 đến +50 μA) và 3 chốt cắm (-), (G0), (G1). Dùng để phát hiện sự xuất hiện và chiều của dòng điện cảm ứng.',
    textbookRef: {
      bookTitle: 'SGK Khoa học tự nhiên 9 (Kết nối tri thức)',
      chapter: 'Mở đầu & Chương IV: Điện từ',
      lesson: 'Bài 1 (trang 7) & Bài 14: Cảm ứng điện từ (trang 67–69)',
      figureRef: 'Hình 1.4 (Điện kế), Hình 14.1, Hình 14.3',
      standardFunction:
        'Phát hiện dòng điện cảm ứng nhỏ và xác định chiều dòng điện: Khi dòng điện đi vào chốt G0 (hoặc G1) và đi ra từ chốt âm (-) thì kim lệch sang phải; khi đi vào chốt âm (-) và đi ra từ chốt G0 thì kim lệch sang trái.',
      usageGuidelines:
        'Nối hai đầu cuộn dây dẫn kín vào chốt (-) và chốt (G0) của điện kế. Quan sát độ lệch của kim khi đưa thanh nam châm lại gần hoặc ra xa cuộn dây.',
    },
    assetVersion: '1.1.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'PROCEDURAL_PBR',
      modelUri: 'procedural://openlab3d/galvanometer@1.1.0',
      modelFileVersion: '1.1.0',
      proceduralArchetype: 'galvanometer',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.115, height: 0.105, depth: 0.125 },
      dimensions: {
        height: { value: 105, unit: 'mm', status: 'verified' },
        widthOrDiameter: { value: 115, unit: 'mm', status: 'verified' },
        depth: { value: 125, unit: 'mm', status: 'verified' },
      },
      triangleCount: 2240,
      materialCount: 6,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm chân đế điện kế' },
        { nodeName: 'body', role: 'body', description: 'Vỏ đen mặt nghiêng, dải nhãn đồng và 3 chốt nối (-, G0, G1)' },
        { nodeName: 'scale_marks', role: 'scale_marks', description: 'Mặt chia độ vạch 0 ở giữa (-50..0..+50)' },
        { nodeName: 'plunger', role: 'plunger', description: 'Kim chỉ thị lệch trái/phải theo chiều dòng cảm ứng' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Nhựa kỹ thuật ABS, Khung dây từ điện & Mặt kính Acrylic', status: 'verified' },
      referenceMass: { value: 290, unit: 'g', status: 'verified' },
    },
    measurementMetadata: {
      isMeasuringInstrument: true,
      measuredQuantity: 'electric-current',
      rangeMin: { value: -50, unit: 'μA', status: 'verified' },
      rangeMax: { value: 50, unit: 'μA', status: 'verified' },
      leastCount: { value: 5, unit: 'μA', status: 'verified' },
      zeroOffsetSupported: true,
    },
    capabilities: [
      { id: 'selectable', state: 'implemented' },
      { id: 'translatable', state: 'implemented' },
      { id: 'rotatable', state: 'implemented' },
      { id: 'readScale', state: 'implemented' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Tổ Vật lí & Điện từ THCS',
      authorRole: 'Giáo viên KHTN 9',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-10-03',
      updatedAt: '2026-10-28',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-COIL-0001',
    slug: 'induction-coil-2led-magnet',
    name: {
      vi: 'Cuộn dây dẫn kín có 2 đèn LED & Thanh nam châm (SGK KHTN 9)',
      en: 'Closed Induction Coil with 2 Anti-Parallel LEDs & Bar Magnet',
    },
    kind: 'equipment',
    subject: 'physics',
    category: 'electrical-equipment',
    categoryIds: ['electrical-equipment'],
    tags: ['cuộn dây dẫn', 'hai đèn led', 'nam châm vĩnh cửu', 'cảm ứng điện từ', 'xoay chiều', 'bài 1', 'bài 14'],
    summary:
      'Cuộn dây dẫn cảm ứng nối với 2 đèn LED đỏ và vàng/xanh mắc song song ngược cực, đặt cùng thanh nam châm vĩnh cửu (N–S). Dùng để phát hiện dòng điện cảm ứng và sự luân phiên đổi chiều dòng điện.',
    textbookRef: {
      bookTitle: 'SGK Khoa học tự nhiên 9 (Kết nối tri thức)',
      chapter: 'Mở đầu & Chương IV: Điện từ',
      lesson: 'Bài 1 (trang 7) & Bài 14: Cảm ứng điện từ. Nguyên tắc tạo ra dòng điện xoay chiều (trang 69–71)',
      figureRef: 'Hình 1.6 (Cuộn dây dẫn kín có hai đèn LED), Hình 14.4, Hình 14.5',
      standardFunction:
        'Phát hiện dòng điện cảm ứng và chiều dòng điện: Khi số đường sức từ xuyên qua tiết diện cuộn dây tăng thì đèn LED 1 sáng; khi số đường sức từ giảm thì dòng điện cảm ứng đổi chiều làm đèn LED 2 sáng.',
      usageGuidelines:
        'Dịch chuyển cực Bắc (N) của thanh nam châm lại gần hoặc ra xa cuộn dây (hoặc quay thanh nam châm) và quan sát hai đèn LED luân phiên phát sáng.',
    },
    assetVersion: '1.1.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'PROCEDURAL_PBR',
      modelUri: 'procedural://openlab3d/induction-coil-led@1.1.0',
      modelFileVersion: '1.1.0',
      proceduralArchetype: 'induction-coil-led',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.18, height: 0.095, depth: 0.11 },
      dimensions: {
        height: { value: 95, unit: 'mm', status: 'verified' },
        widthOrDiameter: { value: 180, unit: 'mm', status: 'verified' },
        depth: { value: 110, unit: 'mm', status: 'verified' },
      },
      triangleCount: 2240,
      materialCount: 6,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm đế gỗ bộ thí nghiệm cảm ứng điện từ' },
        { nodeName: 'body', role: 'body', description: 'Cuộn dây đồng cảm ứng trên khung nhựa trong suốt' },
        { nodeName: 'plunger', role: 'plunger', description: 'Thanh nam châm vĩnh cửu hai cực N (đỏ) – S (xanh)' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Dây đồng tráng men, Nam châm AlNiCo & Đế gỗ tự nhiên', status: 'verified' },
      referenceMass: { value: 420, unit: 'g', status: 'verified' },
    },
    measurementMetadata: {
      isMeasuringInstrument: false,
      measuredQuantity: 'electric-current',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented' },
      { id: 'translatable', state: 'implemented' },
      { id: 'rotatable', state: 'implemented' },
      { id: 'readScale', state: 'implemented' },
    ],
    behaviorIds: ['bhv-core-spatial'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Tổ Vật lí & Điện từ THCS',
      authorRole: 'Giáo viên KHTN 9',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-10-04',
      updatedAt: '2026-10-28',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-MIC-0001',
    slug: 'optical-microscope-chromosome-slide',
    name: {
      vi: 'Kính hiển vi quang học (4x, 10x, 40x, 100x) & Tiêu bản NST (SGK KHTN 9)',
      en: 'Compound Optical Microscope & Fixed Chromosome Slide',
    },
    kind: 'equipment',
    subject: 'biology',
    category: 'biology-microscopy',
    categoryIds: ['biology-microscopy', 'optical-equipment'],
    tags: ['kính hiển vi', 'tiêu bản cố định nst', 'nhiễm sắc thể', 'dầu soi kính hiển vi', 'bài 1', 'bài 4', 'bài 18', 'bài 42', 'tiêu bản biểu bì hành'],
    summary:
      'Kính hiển vi quang học có 4 vật kính (4x, 10x, 40x, 100x nhúng dầu) kèm thư viện tiêu bản (nhiễm sắc thể NST + tế bào biểu bì vảy hành) đặt trên bàn kính. Dùng trong Bài 4 & Bài 18 (KHTN 6) và Bài 42: Thực hành quan sát tiêu bản nhiễm sắc thể (KHTN 9).',
    textbookRef: {
      bookTitle: 'SGK Khoa học tự nhiên 9 (Kết nối tri thức)',
      chapter: 'Mở đầu & Chương XII: Di truyền Nhiễm sắc thể',
      lesson: 'KHTN 6: Bài 4 & Bài 18 · KHTN 9: Bài 1 (trang 8: Hình 1.11) & Bài 42: Nhiễm sắc thể và bộ nhiễm sắc thể (trang 184–185: Hình 42.6)',
      figureRef: 'Hình 1.11 (Hộp tiêu bản cố định NST), Hình 42.6 (Các bước quan sát tiêu bản NST dưới kính hiển vi)',
      standardFunction:
        'Quan sát hình dạng (hình que, chữ V, chữ X, hạt) và đếm số lượng nhiễm sắc thể ở kì giữa phân bào trên tiêu bản cố định tế bào.',
      usageGuidelines:
        'Bước 1: Chọn vật kính 4x (nhỏ nhất) tìm vùng tế bào phân chia. Bước 2: Chuyển sang vật kính 10x rồi 40x để quan sát rõ. Bước 3: Nhỏ 1 giọt dầu soi kính hiển vi và xoay sang vật kính 100x để quan sát rõ NST.',
      safetyNote: 'Sau khi dùng vật kính 100x phải lau sạch dầu soi bằng giấy lau kính chuyên dụng thấm dung dịch lau kính (hoặc cồn 70°).',
    },
    assetVersion: '1.2.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'PROCEDURAL_PBR',
      modelUri: 'procedural://openlab3d/optical-microscope@1.2.0',
      modelFileVersion: '1.2.0',
      proceduralArchetype: 'optical-microscope',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.11, height: 0.245, depth: 0.145 },
      dimensions: {
        height: { value: 245, unit: 'mm', status: 'verified' },
        widthOrDiameter: { value: 110, unit: 'mm', status: 'verified' },
        depth: { value: 145, unit: 'mm', status: 'verified' },
      },
      triangleCount: 3840,
      materialCount: 8,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm chân đế kính hiển vi' },
        { nodeName: 'body', role: 'body', description: 'Thân kính, bàn kính kẹp tiêu bản NST và thị kính' },
        { nodeName: 'plunger', role: 'plunger', description: 'Mâm xoay 4 vật kính 4x, 10x, 40x, 100x' },
        { nodeName: 'eyepiece', role: 'lens_element', description: 'Thị kính WF10x nghiêng 45°' },
        { nodeName: 'lamp', role: 'indicator', description: 'Đèn LED chiếu sáng + tụ quang NA 0.65 dưới bàn kính' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Hợp kim nhôm đúc sơn tĩnh điện & Hệ thấu kính tiêu sắc', status: 'verified' },
      referenceMass: { value: 1450, unit: 'g', status: 'verified' },
    },
    measurementMetadata: {
      isMeasuringInstrument: true,
      measuredQuantity: 'magnification',
      rangeMin: { value: 40, unit: 'x (Độ phóng đại)', status: 'verified' },
      rangeMax: { value: 1000, unit: 'x (Độ phóng đại)', status: 'verified' },
    },
    capabilities: [
      { id: 'selectable', state: 'implemented' },
      { id: 'translatable', state: 'implemented' },
      { id: 'rotatable', state: 'implemented' },
      { id: 'opticalFocus', state: 'implemented' },
    ],
    behaviorIds: ['bhv-core-spatial', 'bhv-optical-focal'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Tổ Sinh học & Di truyền THCS',
      authorRole: 'Giáo viên KHTN 9',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-10-05',
      updatedAt: '2026-10-28',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    assetId: 'OL3D-EQP-WDP-1000',
    slug: 'volumetric-water-dispenser-1000ml',
    name: {
      vi: 'Bình chứa nước có van xả định lượng 1000 ml',
      en: 'Volumetric Water Dispenser Carboy with Metering Valve (1000 ml)',
    },
    kind: 'equipment',
    subject: 'general-science',
    category: 'volume-measurement',
    categoryIds: ['volume-measurement', 'laboratory-glassware'],
    tags: ['bình chứa nước', 'van lấy nước', 'định lượng ml', 'nước cất', 'water dispenser'],
    summary:
      'Bình chứa nước cất Borosilicate 1000 ml đặt trên giá đỡ 3 chân có van khóa định lượng và màn hình LCD hiển thị thể tích, cho phép nhập chính xác số ml cần mở van xả vào ống đong, cốc thủy tinh hoặc bình tràn.',
    textbookRef: {
      bookTitle: 'SGK Khoa học tự nhiên 8 & 9 (Kết nối tri thức)',
      chapter: 'Mở đầu: Dụng cụ đo thể tích và cấp chất lỏng phòng thí nghiệm',
      lesson: 'Bài 1: Nhận biết một số dụng cụ, hoá chất. Thuyết trình một vấn đề khoa học',
      figureRef: 'Bình cấp nước cất định lượng có van khóa PTFE',
      standardFunction:
        'Chứa nước cất và mở van xả chính xác theo thể tích ml yêu cầu (nhập trực tiếp số ml trên bảng điều khiển van) vào ống đong, cốc chia độ hoặc bình tràn.',
      usageGuidelines:
        'Kéo Ống đong, Cốc thủy tinh hoặc Bình tràn đặt vào khay hứng dưới vòi Bình cấp nước (hoặc chọn dụng cụ trong bảng van) để mở van lấy nước chính xác theo ml.',
    },
    assetVersion: '1.1.0',
    manifestSchemaVersion: '1.0.0',
    moduleApiVersion: '1.0.0',
    geometry: {
      modelFormat: 'PROCEDURAL_PBR',
      modelUri: 'procedural://openlab3d/water-dispenser@1.1.0',
      modelFileVersion: '1.1.0',
      proceduralArchetype: 'water-dispenser',
      upAxis: 'Y',
      anchor: 'base-center',
      boundingBoxM: { width: 0.155, height: 0.435, depth: 0.125 },
      dimensions: {
        height: { value: 435, unit: 'mm', status: 'verified' },
        widthOrDiameter: { value: 116, unit: 'mm', status: 'verified' },
      },
      triangleCount: 2480,
      materialCount: 6,
      namedNodes: [
        { nodeName: 'root', role: 'root', description: 'Tâm chân đế bình chứa nước' },
        { nodeName: 'body', role: 'body', description: 'Thân bình thủy tinh 1000 ml và chân đế inox' },
        { nodeName: 'scale_display', role: 'scale_display', description: 'Màn hình LCD hiển thị thể tích nước còn lại (ml)' },
        { nodeName: 'scale_marks', role: 'scale_marks', description: 'Vạch chia thể tích 100 – 1000 ml' },
        { nodeName: 'liquid_surface', role: 'liquid_surface', description: 'Cột nước cất bên trong bình chứa' },
        { nodeName: 'plunger', role: 'plunger', description: 'Tay vặn van khóa định lượng nước' },
        { nodeName: 'measurement_anchor', role: 'measurement_anchor', description: 'Đầu vòi xả nước định lượng' },
      ],
      scaleValidation: 'verified',
    },
    scientificProperties: {
      material: { value: 'Thủy tinh Borosilicate 3.3 & Chân đế thép không gỉ, van PTFE', status: 'verified' },
      referenceMass: { value: 520, unit: 'g', status: 'verified' },
      capacity: { value: 1000, unit: 'ml', uncertainty: 2.0, uncertaintyUnit: 'ml', status: 'verified' },
    },
    measurementMetadata: {
      isMeasuringInstrument: true,
      measuredQuantity: 'volume',
      rangeMin: { value: 0.5, unit: 'ml', status: 'verified' },
      rangeMax: { value: 1000, unit: 'ml', status: 'verified' },
      leastCount: { value: 0.5, unit: 'ml', status: 'verified' },
      referenceStandard: 'ISO 4796 · TCVN 7153 (Bình cấp nước cất có vòi định lượng)',
    },
    capabilities: [
      { id: 'selectable', state: 'implemented' },
      { id: 'translatable', state: 'implemented' },
      { id: 'rotatable', state: 'implemented' },
      { id: 'readScale', state: 'implemented' },
      { id: 'displacementVolume', state: 'implemented' },
    ],
    behaviorIds: ['bhv-core-spatial', 'bhv-volume-displacement'],
    validation: {
      assetReviewStatus: 'published',
      geometryStatus: 'verified',
      metrologyStatus: 'verified',
      behaviorStatus: 'implemented',
      safetyStatus: 'reviewed',
    },
    provenance: {
      createdBy: 'Tổ Thiết bị Thí nghiệm KHTN',
      authorRole: 'Kỹ sư Thiết bị Trường học',
      organization: 'OpenLab Vietnam',
      sourceType: 'manufacturer-spec',
      createdAt: '2026-10-12',
      updatedAt: '2026-10-28',
      license: 'CC BY-NC-SA 4.0',
      redistributionAllowed: true,
    },
  },
  {
    "assetId": "OL3D-EQP-OPT-0001",
    "slug": "thau-kinh-hoi-tu-f100mm",
    "name": {
      "vi": "(3) Thấu kính trên đế trượt quang học (f = +10 cm)",
      "en": "(3) Optical Lens on Bench Rider Saddle (f = +10 cm)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": [
      "optical-equipment"
    ],
    "tags": [
      "thau-kinh-hoi-tu",
      "thau-kinh-phan-ki",
      "quang-hoc",
      "tieu-cu",
      "gia-quang-hoc",
      "hinh-8.12",
      "khtn-9"
    ],
    "summary": "Chi tiết (3) trong Hình 8.12 SGK KHTN 9: Thấu kính quang học gắn trên con trượt chữ U có kim chỉ vạch đỏ và vít hãm, đặt tại gốc O = 0 cm trên Giá quang học (5). Có thể thay đổi 6 tiêu cự (+5, +10, +15, -10, -20 cm, ∞) từ Hộp thấu kính.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 9 (Kết nối tri thức)",
      "chapter": "Chương II: Ánh sáng",
      "lesson": "Bài 8: Thấu kính (trang 40–45) & Bài 9: Thực hành đo tiêu cự của thấu kính hội tụ (trang 46–49)",
      "figureRef": "Hình 8.12 — Chi tiết (3): Thấu kính có giá đỡ trượt trên giá quang học",
      "standardFunction": "Khúc xạ chùm tia sáng từ vật sáng hình chữ F (2) để tạo ảnh thật ngược chiều trên màn chắn (4) khi d > f, hoặc tạo ảnh ảo cùng chiều khi d < f / thấu kính phân kì.",
      "usageGuidelines": "Kéo thả thấu kính (3) lắp lên thanh ray Giá quang học (5) tại vạch số 0 cm. Nhấp chọn để đổi tiêu cự (+5 cm, +10 cm, +15 cm, -10 cm, -20 cm, ∞)."
    },
    "assetVersion": "1.2.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/optical-lens@1.2.0",
      "modelFileVersion": "1.2.0",
      "proceduralArchetype": "optical-lens",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.045,
        "height": 0.145,
        "depth": 0.08
      },
      "dimensions": {
        "height": {
          "value": 145,
          "unit": "mm",
          "status": "verified"
        },
        "widthOrDiameter": {
          "value": 70,
          "unit": "mm",
          "status": "verified",
          "notes": "Đường kính thông quang 70 mm, tâm quang học cao 95 mm"
        }
      },
      "triangleCount": 2940,
      "materialCount": 4,
      "namedNodes": [
        {
          "nodeName": "root",
          "role": "root",
          "description": "Tâm đế trượt chữ U trên giá quang học"
        },
        {
          "nodeName": "body",
          "role": "body",
          "description": "Đế trượt kim chỉ vạch, trụ đỡ và vành giữ thấu kính"
        },
        {
          "nodeName": "lens_element",
          "role": "lens_element",
          "description": "Thấu kính quang học N-BK7 (hội tụ / phân kì)"
        },
        {
          "nodeName": "scale_display",
          "role": "scale_marks",
          "description": "Nhãn thông số tiêu cự trên đỉnh vành (+10 cm, -10 cm...)"
        }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": {
        "value": "Thủy tinh quang học N-BK7 (n = 1.5168) & Đế trượt nhôm Anodized",
        "status": "verified"
      },
      "focalLength": {
        "value": 100,
        "unit": "mm",
        "uncertainty": 1,
        "uncertaintyUnit": "mm",
        "status": "verified"
      },
      "referenceMass": {
        "value": 135,
        "unit": "g",
        "status": "verified"
      }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "focal-length",
      "rangeMin": {
        "value": -200,
        "unit": "mm",
        "status": "verified"
      },
      "rangeMax": {
        "value": 150,
        "unit": "mm",
        "status": "verified"
      },
      "leastCount": {
        "value": 1,
        "unit": "mm",
        "status": "verified"
      },
      "calibrationMethod": "Phương pháp đối xứng d = d' = 2f trên Giá quang học (Bài 9 SGK KHTN 9): f = (d + d') / 4."
    },
    "capabilities": [
      {
        "id": "selectable",
        "state": "implemented",
        "behaviorModuleId": "bhv-core-spatial"
      },
      {
        "id": "translatable",
        "state": "implemented",
        "behaviorModuleId": "bhv-core-spatial"
      },
      {
        "id": "rotatable",
        "state": "implemented",
        "behaviorModuleId": "bhv-core-spatial"
      },
      {
        "id": "showDimensions",
        "state": "implemented",
        "behaviorModuleId": "bhv-core-spatial"
      },
      {
        "id": "opticalFocus",
        "state": "implemented",
        "behaviorModuleId": "bhv-optical-focal"
      }
    ],
    "behaviorIds": [
      "bhv-core-spatial",
      "bhv-optical-focal"
    ],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí Quang học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-09-10",
      "updatedAt": "2026-10-30",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DST-0001",
    "slug": "distillation-flask-250ml-standalone",
    "name": {
      "vi": "Bình cầu có nhánh 250 mL chịu nhiệt (Độc lập)",
      "en": "250 mL Side-Arm Distillation Flask (Standalone)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "laboratory-glassware",
    "categoryIds": [
      "chemical-apparatus",
      "laboratory-glassware",
      "thermal-equipment"
    ],
    "tags": [
      "bình cầu",
      "bình cầu có nhánh",
      "đun nóng",
      "chưng cất",
      "nước đá",
      "bài 1",
      "bài 24"
    ],
    "summary": "Bình cầu có nhánh 250 mL bằng thuỷ tinh Borosilicate 3.3 chịu nhiệt độc lập. Có thể chứa nước đá hoặc dung dịch chất lỏng, đặt lên Kiềng 3 chân & Lưới tản nhiệt để đun bằng Đèn cồn và cắm Nhiệt kế đo nhiệt độ.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên (Kết nối tri thức)",
      "chapter": "Nhiệt học & Hoá học",
      "lesson": "Sự chuyển thể của chất (Nóng chảy - Sôi) & Chưng cất dung dịch",
      "figureRef": "Hình 1.9",
      "standardFunction": "Đựng nước đá hoặc chất lỏng để đun nóng trên lưới tản nhiệt và đèn cồn, khảo sát sự nóng chảy ở 0°C và sự sôi ở 100°C.",
      "usageGuidelines": "Đặt bình lên Kiềng 3 chân có Lưới tản nhiệt, đặt Đèn cồn bên dưới, cho Nước đá viên vào bình và cắm Nhiệt kế để theo dõi nhiệt độ.",
      "safetyNote": "Luôn dùng lưới tản nhiệt khi đun bằng đèn cồn để tránh nứt vỡ đáy thuỷ tinh."
    },
    "assetVersion": "1.2.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/distillation-flask@1.1.0",
      "modelFileVersion": "1.1.0",
      "proceduralArchetype": "distillation-flask",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.11,
        "height": 0.23,
        "depth": 0.11
      },
      "dimensions": {
        "height": {
          "value": 230,
          "unit": "mm",
          "status": "verified"
        },
        "widthOrDiameter": {
          "value": 105,
          "unit": "mm",
          "status": "verified"
        }
      },
      "triangleCount": 2540,
      "materialCount": 6,
      "namedNodes": [
        {
          "nodeName": "root",
          "role": "root",
          "description": "Tâm chân kiềng đun"
        },
        {
          "nodeName": "body",
          "role": "body",
          "description": "Bình cầu có nhánh 250 mL, lưới tản nhiệt và đèn cồn"
        },
        {
          "nodeName": "liquid_surface",
          "role": "liquid_surface",
          "description": "Dung dịch phản ứng trong bầu bình cầu"
        }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": {
        "value": "Thuỷ tinh chịu nhiệt Borosilicate 3.3, Lưới thép phủ sứ & Kiềng thép",
        "status": "verified"
      },
      "capacity": {
        "value": 250,
        "unit": "ml",
        "status": "verified"
      },
      "temperatureRating": {
        "value": 500,
        "unit": "°C",
        "status": "verified"
      },
      "referenceMass": {
        "value": 380,
        "unit": "g",
        "status": "verified"
      }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "volume"
    },
    "capabilities": [
      {
        "id": "selectable",
        "state": "implemented"
      },
      {
        "id": "translatable",
        "state": "implemented"
      },
      {
        "id": "rotatable",
        "state": "implemented"
      },
      {
        "id": "readScale",
        "state": "implemented"
      }
    ],
    "behaviorIds": [
      "bhv-core-spatial"
    ],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN 9",
      "authorRole": "Giáo viên KHTN 9",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-10-04",
      "updatedAt": "2026-10-28",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-STW-0001",
    "slug": "dong-ho-bam-giay-hien-so",
    "name": {
      "vi": "Đồng hồ bấm giây hiện số 0.01 s",
      "en": "Digital Precision Laboratory Stopwatch (0.01 s)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "measuring-instrument",
    "categoryIds": [
      "measuring-instrument",
      "electrical-equipment"
    ],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L2",
    "tags": [
      "dong-ho-bam-giay",
      "thoi-gian",
      "stopwatch",
      "khtn-6",
      "khtn-7"
    ],
    "summary": "Đồng hồ bấm giây điện tử hiện số độ phân giải 0.01 giây, có 3 phím chức năng Start/Stop, Split/Reset và Mode, dùng đo thời gian chuyển động và tốc độ phản ứng.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/stopwatch@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "stopwatch",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.068,
        "height": 0.022,
        "depth": 0.084
      },
      "dimensions": {
        "height": {
          "value": 22,
          "unit": "mm",
          "status": "verified"
        },
        "widthOrDiameter": {
          "value": 68,
          "unit": "mm",
          "status": "verified"
        },
        "depth": {
          "value": 84,
          "unit": "mm",
          "status": "verified"
        }
      },
      "triangleCount": 1280,
      "materialCount": 4,
      "namedNodes": [
        {
          "nodeName": "root",
          "role": "root",
          "description": "Tâm đáy đồng hồ bấm giây"
        },
        {
          "nodeName": "body",
          "role": "body",
          "description": "Vỏ nhựa ABS chống sốc và 3 nút bấm"
        },
        {
          "nodeName": "scale_display",
          "role": "scale_display",
          "description": "Màn hình LCD hiển thị phút:giây.1/100s"
        }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": {
        "value": "Nhựa kỹ thuật ABS & Màn hình tinh thể lỏng LCD",
        "status": "verified"
      },
      "referenceMass": {
        "value": 62,
        "unit": "g",
        "status": "verified"
      }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "none",
      "rangeMin": {
        "value": 0,
        "unit": "s",
        "status": "verified"
      },
      "rangeMax": {
        "value": 3600,
        "unit": "s",
        "status": "verified"
      },
      "leastCount": {
        "value": 0.01,
        "unit": "s",
        "status": "verified"
      }
    },
    "capabilities": [
      {
        "id": "selectable",
        "state": "implemented"
      },
      {
        "id": "translatable",
        "state": "implemented"
      },
      {
        "id": "rotatable",
        "state": "implemented"
      },
      {
        "id": "readScale",
        "state": "implemented"
      }
    ],
    "behaviorIds": [
      "bhv-core-spatial"
    ],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Nhóm Thiết bị Đo lường KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-10-01",
      "updatedAt": "2026-10-28",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-ALC-0001",
    "slug": "den-con-thuy-tinh-thi-nghiem-150ml",
    "name": {
      "vi": "Đèn cồn thủy tinh thí nghiệm 150 ml kèm nắp chụp",
      "en": "150 ml Laboratory Glass Spirit Alcohol Burner"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "thermal-equipment",
    "categoryIds": [
      "thermal-equipment",
      "chemical-apparatus",
      "laboratory-glassware"
    ],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L2",
    "tags": [
      "den-con",
      "gia-nhiet",
      "ngon-lua",
      "hoa-hoc",
      "khtn-6",
      "khtn-8",
      "khtn-9"
    ],
    "summary": "Đèn cồn thủy tinh dày chịu nhiệt dung tích 150 ml có bấc sợi cotton, ống giữ bấc bằng sứ/kim loại và chụp tắt lửa an toàn, dùng đun nóng ống nghiệm, cốc đốt và bát sứ.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/alcohol-burner@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "alcohol-burner",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.082,
        "height": 0.115,
        "depth": 0.082
      },
      "dimensions": {
        "height": {
          "value": 115,
          "unit": "mm",
          "status": "verified"
        },
        "widthOrDiameter": {
          "value": 82,
          "unit": "mm",
          "status": "verified"
        }
      },
      "triangleCount": 1980,
      "materialCount": 5,
      "namedNodes": [
        {
          "nodeName": "root",
          "role": "root",
          "description": "Tâm đáy bầu đèn cồn"
        },
        {
          "nodeName": "body",
          "role": "body",
          "description": "Bầu thủy tinh đa diện chứa cồn và bấc đèn"
        },
        {
          "nodeName": "liquid_surface",
          "role": "liquid_surface",
          "description": "Mực cồn 90° bên trong bầu đèn"
        }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": {
        "value": "Thủy tinh dày chịu nhiệt, Bấc cotton & Chụp dập lửa",
        "status": "verified"
      },
      "capacity": {
        "value": 150,
        "unit": "ml",
        "status": "verified"
      },
      "referenceMass": {
        "value": 210,
        "unit": "g",
        "status": "verified"
      },
      "temperatureRating": {
        "value": 100,
        "unit": "°C",
        "status": "verified"
      }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "temperature"
    },
    "capabilities": [
      {
        "id": "selectable",
        "state": "implemented"
      },
      {
        "id": "translatable",
        "state": "implemented"
      },
      {
        "id": "rotatable",
        "state": "implemented"
      }
    ],
    "behaviorIds": [
      "bhv-core-spatial"
    ],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên Hóa học",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-10-01",
      "updatedAt": "2026-10-28",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-HOLDER-0001",
    "slug": "gia-do-pin-2-khay-4-coc",
    "name": {
      "vi": "Giá đỡ 2 Pin đại (SLOT_1, SLOT_2 & 4 cọc cắm)",
      "en": "Dual D-Cell Battery Holder (4 Banana Terminals)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": ["gia-do-pin", "nguon-dien", "pin-con-o", "mach-dien", "khtn-8", "khtn-9"],
    "summary": "Giá đỡ pin gồm 2 khay (SLOT_1, SLOT_2) và 4 cọc cắm bắp chuối ở 4 góc: Khay 1 (BAT1_POS Đỏ trái-trên, BAT1_NEG Đen trái-dưới), Khay 2 (BAT2_NEG Đen phải-trên, BAT2_POS Đỏ phải-dưới). Để có nguồn 3.0V phải nối dây cầu từ BAT1_NEG sang BAT2_POS.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-battery-holder@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-battery-holder",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.118, "height": 0.048, "depth": 0.082 },
      "dimensions": {
        "height": { "value": 48, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 118, "unit": "mm", "status": "verified" },
        "depth": { "value": 82, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2650,
      "materialCount": 7,
      "realPhotoUris": ["/assets/aistudio/gi_-__-pin_ab16e752.jpg"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy giá đỡ pin" },
        { "nodeName": "body", "role": "body", "description": "Khay nhựa polycarbonate trong suốt 2 ngăn ngang SLOT_1, SLOT_2 và 4 cọc cắm" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Nhựa polycarbonate trong suốt & Lò xo thép mạ niken", "status": "verified" },
      "referenceMass": { "value": 240, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "voltage-resistance",
      "rangeMin": { "value": 0, "unit": "V", "status": "verified" },
      "rangeMax": { "value": 3.0, "unit": "V", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-01",
      "updatedAt": "2026-11-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-BAT-0001",
    "slug": "vien-pin-dai-con-o-1-5v",
    "name": {
      "vi": "Viên Pin đại Con Ó 1.5V (Pin R20 / D-Cell)",
      "en": "Con O 1.5V D-Size Dry Cell Battery"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": ["pin-con-o", "pin-1.5v", "nguon-dien", "mach-dien"],
    "summary": "Viên pin đại 1.5V (R20) dùng để lắp vào SLOT_1 hoặc SLOT_2 của Giá đỡ pin. Có thể kéo thả vào giá đỡ pin hoặc đảo chiều cực (+/-).",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-con-o-battery@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-con-o-battery",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.034, "height": 0.034, "depth": 0.062 },
      "dimensions": {
        "height": { "value": 34, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 34, "unit": "mm", "status": "verified" },
        "depth": { "value": 62, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 960,
      "materialCount": 4,
      "realPhotoUris": ["/assets/aistudio/pin_4835ef48.jpg"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy viên pin" },
        { "nodeName": "body", "role": "body", "description": "Thân pin 1.5V Con Ó và núm cực dương" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Vỏ kẽm - Mangan đioxit - Than chì", "status": "verified" },
      "referenceMass": { "value": 95, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-01",
      "updatedAt": "2026-11-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-SWITCH-0001",
    "slug": "cau-dao-don-cong-tac-k",
    "name": {
      "vi": "Cầu dao đơn (Công tắc K - 2 cọc SW_RED & SW_GREEN)",
      "en": "Single-Pole Knife Switch K (SW_RED & SW_GREEN)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": ["cau-dao", "cong-tac-k", "mach-dien", "khtn-8", "khtn-9"],
    "summary": "Công tắc cầu dao K đế nhựa vàng hổ phách gồm 2 cọc cắm: SW_RED (Đỏ) và SW_GREEN (Xanh lá), ký hiệu CẦU DAO / khóa K trên mặt đế. Chỉ dẫn điện qua cầu dao khi lưỡi dao đóng (isClosed = true).",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-knife-switch@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-knife-switch",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.092, "height": 0.048, "depth": 0.052 },
      "dimensions": {
        "height": { "value": 48, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 92, "unit": "mm", "status": "verified" },
        "depth": { "value": 52, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1450,
      "materialCount": 5,
      "realPhotoUris": ["/assets/aistudio/cong-tac_3d2f54f7.jpg"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy cầu dao" },
        { "nodeName": "body", "role": "body", "description": "Đế nhựa vàng hổ phách và 2 cọc SW_RED, SW_GREEN" },
        { "nodeName": "handle", "role": "handle", "description": "Lưỡi dao kim loại mạ niken và tay nắm đen đóng/ngắt" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đế nhựa ABS vàng hổ phách, Lưỡi dao mạ niken & Tay nắm cách điện đen", "status": "verified" },
      "referenceMass": { "value": 85, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-01",
      "updatedAt": "2026-11-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-BULB-0001",
    "slug": "bong-den-day-toc-126-tren-de",
    "name": {
      "vi": "Bóng đèn dây tóc 126 trên đế (R = 8.5Ω, BULB_NEG & BULB_POS)",
      "en": "Mounted Incandescent Bulb 126 (8.5 Ohm, BULB_NEG & BULB_POS)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": ["bong-den", "den-day-toc", "mach-dien", "khtn-8", "khtn-9"],
    "summary": "Bóng đèn dây tóc 3V (R_bulb = 8.5Ω) gắn trên đế nhựa số 126 với 2 cọc cắm BULB_NEG (Đen, trái) và BULB_POS (Đỏ, phải). Phát sáng theo công suất thực P = I² * R_bulb.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-light-bulb-126@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-light-bulb-126",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.092, "height": 0.062, "depth": 0.048 },
      "dimensions": {
        "height": { "value": 62, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 92, "unit": "mm", "status": "verified" },
        "depth": { "value": 48, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1820,
      "materialCount": 6,
      "realPhotoUris": ["/assets/aistudio/b_ng-__n_851280b1.jpg"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đế bóng đèn 126" },
        { "nodeName": "body", "role": "body", "description": "Đế nhựa trắng đục 126, thanh đồng nối cọc, đui E10 và bầu thủy tinh" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đế nhựa mờ 126, Thanh đồng dẫn điện, Đui E10 & Bầu thủy tinh", "status": "verified" },
      "referenceMass": { "value": 75, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-01",
      "updatedAt": "2026-11-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-RHEO-0001",
    "slug": "bien-tro-con-chay-20-ohm",
    "name": {
      "vi": "Biến trở con chạy 20Ω - 2A (3 cọc RHEO_IN, RHEO_COIL_END, RHEO_WIPER)",
      "en": "20 Ohm Sliding Rheostat (3 Terminals: IN, COIL_END, WIPER)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": ["bien-tro", "bien-tro-con-chay", "dinh-luat-ohm", "mach-dien", "khtn-9"],
    "summary": "Biến trở con chạy 20Ω - 2A đế Bakelite nâu gụ có sơ đồ U_VAO / U_RA và 3 cọc cắm mặt trước: RHEO_IN (Đỏ trái - đầu cuộn dây), RHEO_WIPER (Xanh giữa - thanh con chạy) và RHEO_COIL_END (Xanh phải - cuối cuộn dây). Nối RHEO_IN và RHEO_WIPER để điều chỉnh điện trở từ 0..20Ω khi kéo con chạy.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-rheostat-20@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-rheostat-20",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.165, "height": 0.075, "depth": 0.064 },
      "dimensions": {
        "height": { "value": 75, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 165, "unit": "mm", "status": "verified" },
        "depth": { "value": 64, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2680,
      "materialCount": 6,
      "realPhotoUris": ["/assets/aistudio/bien-tro-con-chay_b2635e76.jpg"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy biến trở" },
        { "nodeName": "body", "role": "body", "description": "Đế nâu gụ in sơ đồ U_VAO / U_RA, ống sứ quấn dây Constantan và 3 cọc cắm" },
        { "nodeName": "plunger", "role": "plunger", "description": "Con chạy trượt dọc thanh dẫn (tem 20Ω 2A)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đế Bakelite nâu gụ, Ống sứ quấn dây hợp kim Constantan & Thanh trượt thép", "status": "verified" },
      "referenceMass": { "value": 280, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "voltage-resistance",
      "rangeMin": { "value": 0, "unit": "Ω", "status": "verified" },
      "rangeMax": { "value": 20, "unit": "Ω", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-01",
      "updatedAt": "2026-11-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-AMM-0001",
    "slug": "ampe-ke-dc-2-thang-do-0-6a-3a",
    "name": {
      "vi": "Ampe kế DC 2 thang đo (AM_NEG '-', AM_06A '0.6A', AM_3A '3A')",
      "en": "DC Analog Ammeter (0.6A / 3A Dual Range)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment", "measuring-instrument"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "tags": ["ampe-ke", "do-cuong-do-dong-dien", "mach-dien", "khtn-8", "khtn-9"],
    "summary": "Ampe kế một chiều (DC) điện trở trong R_A = 0.05Ω, có 3 cọc trên dải xanh lá: AM_NEG (Đen '-'), AM_06A (Đỏ 0.6A) và AM_3A (Đỏ 3A). Phải mắc nối tiếp vào mạch điện, chốt (+) về phía cực dương nguồn.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-ammeter@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-ammeter",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.115, "height": 0.105, "depth": 0.125 },
      "dimensions": {
        "height": { "value": 105, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 115, "unit": "mm", "status": "verified" },
        "depth": { "value": 125, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2240,
      "materialCount": 6,
      "realPhotoUris": ["/assets/aistudio/ampe-k__c6d39fed.jpg"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy Ampe kế" },
        { "nodeName": "body", "role": "body", "description": "Vỏ đen mặt nghiêng, dải xanh lá và 3 cọc AM_NEG, AM_06A, AM_3A" },
        { "nodeName": "plunger", "role": "plunger", "description": "Kim chỉ thị Ampe kế" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Vỏ nhựa ABS đen, Dải xanh lá, Cơ cấu từ điện & Mặt kính Acrylic", "status": "verified" },
      "referenceMass": { "value": 210, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "electric-current",
      "rangeMin": { "value": 0, "unit": "A", "status": "verified" },
      "rangeMax": { "value": 3.0, "unit": "A", "status": "verified" },
      "leastCount": { "value": 0.02, "unit": "A", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-01",
      "updatedAt": "2026-11-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-VOLT-0001",
    "slug": "von-ke-dc-2-thang-do-6v-12v",
    "name": {
      "vi": "Vôn kế DC 2 thang đo (VM_NEG '-', VM_6V '6V', VM_12V '12V')",
      "en": "DC Analog Voltmeter (6V / 12V Dual Range)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment", "measuring-instrument"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "tags": ["von-ke", "do-hieu-dien-the", "mach-dien", "khtn-8", "khtn-9"],
    "summary": "Vôn kế một chiều (DC) điện trở trong rất lớn R_V = 10000Ω, có 3 cọc trên dải xanh dương: VM_NEG (Đen '-'), VM_6V (Đỏ 6V) và VM_12V (Đỏ 12V). Bắt buộc mắc song song với bóng đèn hoặc hai cực nguồn.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-voltmeter@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-voltmeter",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.115, "height": 0.105, "depth": 0.125 },
      "dimensions": {
        "height": { "value": 105, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 115, "unit": "mm", "status": "verified" },
        "depth": { "value": 125, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2240,
      "materialCount": 6,
      "realPhotoUris": ["/assets/aistudio/von-ke2_4a3e65d2.jpg"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy Vôn kế" },
        { "nodeName": "body", "role": "body", "description": "Vỏ đen mặt nghiêng, dải xanh dương và 3 cọc VM_NEG, VM_6V, VM_12V" },
        { "nodeName": "plunger", "role": "plunger", "description": "Kim chỉ thị Vôn kế" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Vỏ nhựa ABS đen, Dải xanh dương, Cơ cấu từ điện & Mặt kính Acrylic", "status": "verified" },
      "referenceMass": { "value": 210, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "voltage-resistance",
      "rangeMin": { "value": 0, "unit": "V", "status": "verified" },
      "rangeMax": { "value": 12.0, "unit": "V", "status": "verified" },
      "leastCount": { "value": 0.2, "unit": "V", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-01",
      "updatedAt": "2026-11-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-FUSE-0001",
    "slug": "cau-chi-1a-bao-ve-mach-dien",
    "name": {
      "vi": "Cầu chì 1A bảo vệ mạch điện",
      "en": "1A Fuse for Circuit Protection"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "tags": ["cau-chi", "bao-ve-mach-dien", "doan-mach", "mach-dien", "khtn-8", "khtn-9"],
    "summary": "Cầu chì 1A mắc nối tiếp vào mạch chính để bảo vệ mạch: dây chì bên trong ống thủy tinh nóng chảy và đứt khi dòng điện vượt quá 1A (đoản mạch hoặc ampe kế mắc song song), mạch ngắt ngay. Có 2 cọc: FUSE_IN (vào) và FUSE_OUT (ra).",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-fuse-1a@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-fuse-1a",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.084, "height": 0.024, "depth": 0.044 },
      "dimensions": {
        "height": { "value": 24, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 84, "unit": "mm", "status": "verified" },
        "depth": { "value": 44, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 980,
      "materialCount": 4,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy Cầu chì 1A" },
        { "nodeName": "body", "role": "body", "description": "Đế cầu chì, ống thủy tinh và dây chì, 2 cọc FUSE_IN, FUSE_OUT" },
        { "nodeName": "fuse_element", "role": "body", "description": "Dây chì bên trong ống thủy tinh (ẩn đi khi cầu chì đã đứt)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đế nhựa ABS đen, Ống thủy tinh, Dây chì 1A", "status": "verified" },
      "referenceMass": { "value": 28, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "rangeMin": { "value": 0, "unit": "A", "status": "verified" },
      "rangeMax": { "value": 1.0, "unit": "A", "status": "verified" },
      "leastCount": { "value": 0.01, "unit": "A", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-RES-0001",
    "slug": "dien-tro-co-dinh-vach-mau-dc",
    "name": {
      "vi": "Điện trở cố định 4 vạch màu (RES_A & RES_B)",
      "en": "Fixed Axial Color-Band Resistor (RES_A & RES_B)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": ["dien-tro", "vach-mau", "dinh-luat-ohm", "mach-dien", "khtn-9"],
    "summary": "Điện trở cố định thân gốm màu kem in 4 vạch màu chuẩn (mặc định 10Ω, có thể chọn 5Ω / 10Ω / 20Ω / 30Ω / 100Ω / 300Ω Cam-Đen-Nâu-Nhũ vàng) với 2 chân đồng mạ thiếc gắn trên cọc cắm RES_A và RES_B. Dùng để khảo sát Định luật Ohm I = U / R và hạn dòng bảo vệ đèn.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-resistor@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-resistor",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.094, "height": 0.032, "depth": 0.036 },
      "dimensions": {
        "height": { "value": 32, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 94, "unit": "mm", "status": "verified" },
        "depth": { "value": 36, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1240,
      "materialCount": 5,
      "realPhotoUris": ["/assets/aistudio/image_d467ee6f.png"],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy điện trở cố định" },
        { "nodeName": "body", "role": "body", "description": "Thân gốm xương chó 4 vạch màu, chân thiếc và 2 cọc RES_A, RES_B" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thân gốm oxit kim loại, Sơn vòng màu chuẩn & Chân đồng mạ thiếc", "status": "verified" },
      "referenceMass": { "value": 24, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "voltage-resistance",
      "rangeMin": { "value": 5, "unit": "Ω", "status": "verified" },
      "rangeMax": { "value": 300, "unit": "Ω", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-05",
      "updatedAt": "2026-12-05",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DC-WIRE-0001",
    "slug": "day-dan-day-noi-mach-3d",
    "name": {
      "vi": "Dây dẫn / Dây nối mạch",
      "en": "Connecting Wire (Banana Plug Lead)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "tags": [
      "day-dan",
      "day-noi-mach",
      "day-dien",
      "day-bap-chuoi",
      "mach-dien",
      "khtn-8",
      "khtn-9"
    ],
    "summary": "Dây dẫn nối mạch 3D độc lập có 2 đầu giắc bắp chuối kéo tự do 360° theo mọi hướng và bắt dính (snap) trực tiếp vào chốt (+/−) của mọi thiết bị mạch điện (khay pin, nguồn DC, công tắc K, bóng đèn, biến trở, điện trở, cầu chì, ampe kế, vôn kế). Có thể lấy nhiều sợi tùy ý (tự xoay vòng màu Đỏ / Đen / Xanh dương hoặc đổi màu khi chọn).",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/dc-wire-banana@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "dc-wire-banana",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.18, "height": 0.036, "depth": 0.06 },
      "dimensions": {
        "height": { "value": 36, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 180, "unit": "mm", "status": "verified" },
        "depth": { "value": 60, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1120,
      "materialCount": 4,
      "realPhotoUris": [
        "/assets/aistudio/day-dien-mau-do_5df4515d.jpg",
        "/assets/aistudio/day-dien-mau-xanh_7d3ad33f.jpg"
      ],
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm dây nối mạch 3D" },
        { "nodeName": "plug_from", "role": "body", "description": "Đầu phích cắm 1 (kéo tự do 360° và cắm vào chốt thiết bị)" },
        { "nodeName": "plug_to", "role": "body", "description": "Đầu phích cắm 2 (kéo tự do 360° và cắm vào chốt thiết bị)" },
        { "nodeName": "wire_cable_mesh", "role": "body", "description": "Thân dây dẫn dẻo uốn cong thời gian thực" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Lõi đồng mềm, vỏ cách điện PVC (Đỏ / Đen / Xanh dương), giắc bắp chuối Ø4 mm", "status": "verified" },
      "referenceMass": { "value": 18, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện học",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-11",
      "updatedAt": "2026-12-11",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-THV-0001",
    "slug": "binh-thuy-tinh-chiu-nhiet-dung-nuoc-da-250ml",
    "name": {
      "vi": "Bình thủy tinh chịu nhiệt đựng nước đá & đun sôi 250 ml",
      "en": "250 ml Borosilicate Thermal Heating Vessel (Ice & Boiling)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "thermal-equipment",
    "categoryIds": ["thermal-equipment", "laboratory-glassware", "volume-measurement"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L3",
    "tags": ["binh-dung", "nuoc-da", "dun-soi", "nong-chay", "nhiet-hoc", "den-con"],
    "summary": "Bình thủy tinh Borosilicate 3.3 chịu nhiệt cao dung tích 250 ml (dụng cụ độc lập) dùng để đựng nước đá viên hoặc nước lỏng, đặt lên Kiềng 3 chân & Lưới tản nhiệt để đun bằng Đèn cồn, quan sát trực tiếp quá trình đá tan ở 0°C và nước sôi sùng sục ở 100°C.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/thermal-heating-vessel@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "thermal-heating-vessel",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.082, "height": 0.115, "depth": 0.082 },
      "dimensions": {
        "height": { "value": 115, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 78, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3120,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bình thủy tinh chịu nhiệt" },
        { "nodeName": "body", "role": "body", "description": "Thân bình thủy tinh chịu nhiệt có vạch chia 50 - 250 ml" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Mực nước lỏng và các viên nước đá đang tan bên trong" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh chịu nhiệt Borosilicate 3.3", "status": "verified" },
      "capacity": { "value": 250, "unit": "ml", "status": "verified" },
      "referenceMass": { "value": 105, "unit": "g", "status": "verified" },
      "temperatureRating": { "value": 500, "unit": "°C", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "temperature",
      "rangeMin": { "value": -10, "unit": "°C", "status": "verified" },
      "rangeMax": { "value": 100, "unit": "°C", "status": "verified" },
      "leastCount": { "value": 0.5, "unit": "°C", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Nhiệt học",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-12",
      "updatedAt": "2026-11-14",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-ICE-0001",
    "slug": "khay-nuoc-da-vien-thi-nghiem-0c",
    "name": {
      "vi": "Nước đá viên thí nghiệm (-10°C → 0°C, 100 g)",
      "en": "Laboratory Ice Cubes Specimen (-10°C to 0°C, 100 g)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "thermal-equipment",
    "categoryIds": ["thermal-equipment", "solid-specimens"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L3",
    "tags": ["nuoc-da", "da-vien", "nong-chay", "nhiet-hoc", "0-do-c"],
    "summary": "Các viên nước đá tinh thể trong suốt ở nhiệt độ dưới 0°C (-10°C → 0°C, khối lượng 100 g, nhiệt nóng chảy riêng λ = 334 J/g). Kéo thả trực tiếp vào Bình đựng / Cốc thủy tinh để thực hiện thí nghiệm đun nóng chảy và đun sôi nước đá.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/ice-cubes-tray@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "ice-cubes-tray",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.086, "height": 0.054, "depth": 0.086 },
      "dimensions": {
        "height": { "value": 54, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 86, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1840,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy khay chứa nước đá" },
        { "nodeName": "body", "role": "body", "description": "Khay thủy tinh và các viên nước đá trong suốt" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Tinh thể Nước đá tinh khiết H₂O(rắn), ρ = 0.917 g/cm³", "status": "verified" },
      "referenceMass": { "value": 100, "unit": "g", "status": "verified" },
      "referenceVolume": { "value": 109, "unit": "cm³", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "temperature",
      "rangeMin": { "value": -10, "unit": "°C", "status": "verified" },
      "rangeMax": { "value": 0, "unit": "°C", "status": "verified" }
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Nhiệt học",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-12",
      "updatedAt": "2026-11-14",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-TRP-0001",
    "slug": "kieng-sat-3-chan-kem-luoi-tan-nhiet-amiang",
    "name": {
      "vi": "Kiềng sắt 3 chân & Lưới tản nhiệt Amiăng (Độc lập)",
      "en": "Laboratory Tripod Stand & Ceramic Wire Gauze (Standalone)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "thermal-equipment",
    "categoryIds": ["thermal-equipment", "support-hardware"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L2",
    "tags": ["kieng-3-chan", "luoi-tan-nhiet", "amiang", "dun-nong", "den-con"],
    "summary": "Kiềng đun 3 chân bằng thép chịu nhiệt kèm tấm lưới thép phủ tâm sứ tản nhiệt đều (dụng cụ độc lập, chiều cao 125 mm). Đặt Đèn cồn ở dưới gầm kiềng và đặt Bình đựng nước đá / Cốc thủy tinh lên mặt lưới phía trên.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/tripod-wire-gauze@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "tripod-wire-gauze",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.115, "height": 0.128, "depth": 0.115 },
      "dimensions": {
        "height": { "value": 128, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 115, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1920,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy kiềng 3 chân" },
        { "nodeName": "body", "role": "body", "description": "Vòng kiềng thép 3 chân và lưới tản nhiệt tâm sứ" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thép sơn tĩnh điện chịu nhiệt & Lưới thép tâm gốm Ceramic", "status": "verified" },
      "referenceMass": { "value": 320, "unit": "g", "status": "verified" },
      "temperatureRating": { "value": 900, "unit": "°C", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Hóa học",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-12",
      "updatedAt": "2026-11-14",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-PAS-0001",
    "slug": "binh-thong-nhau-pittong-thuy-luc-pascal-hinh-16-3",
    "name": {
      "vi": "Bình thông nhau & Pit-tông thủy lực Pascal (S₁ = 2·S₂ — Hình 16.3)",
      "en": "Pascal Hydraulic Press & Communicating Cylinders (S₁ = 2·S₂ — Fig 16.3)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "force-measurement",
    "categoryIds": ["force-measurement", "measuring-instrument", "laboratory-glassware"],
    "equipmentGroupG": "G08",
    "physicsFidelityLevel": "L3",
    "tags": ["ap-suat-chat-long", "dinh-luat-pascal", "may-nen-thuy-luc", "pittong", "hinh-16-3"],
    "summary": "Thiết bị thí nghiệm Sự truyền áp suất chất lỏng (Hình 16.3 SGK KHTN): gồm 2 nhánh bình thông nhau trong suốt có tiết diện S₁ = 2·S₂ (S₁ = 20 cm², S₂ = 10 cm²), thước chia vạch cm (-5..h₀..+5 cm), vòng chuẩn cân bằng h₀, 2 pit-tông kín khít có gioăng cao su O-ring, véc-tơ truyền áp suất Pascal mọi phương và bộ 8 quả nặng chuẩn P₀ = 1.0 N (100 g).",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/pascal-hydraulic-press@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "pascal-hydraulic-press",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.29, "height": 0.25, "depth": 0.19 },
      "dimensions": {
        "height": { "value": 250, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 290, "unit": "mm", "status": "verified" },
        "depth": { "value": 190, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 6840,
      "materialCount": 8,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm chân đế thiết bị thủy lực Pascal" },
        { "nodeName": "body", "role": "body", "description": "2 nhánh xi-lanh thủy tinh S₁ = 2·S₂, ống nối đáy và bệ đỡ" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Cột chất lỏng thủy lực và véc-tơ truyền áp suất Pascal" },
        { "nodeName": "plunger", "role": "plunger", "description": "Pit-tông 1 (S₁) và Pit-tông 2 (S₂) dịch chuyển theo chênh lệch áp suất" },
        { "nodeName": "scale_display", "role": "scale_display", "description": "Bảng thông số áp suất p₁, p₂ và độ dịch chuyển Δh₁, Δh₂" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh quang học Borosilicate, Thép CNC, Đồng thau & Gioăng Nitrile", "status": "verified" },
      "referenceMass": { "value": 1450, "unit": "g", "status": "verified" },
      "capacity": { "value": 300, "unit": "ml", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "pressure",
      "rangeMin": { "value": -5, "unit": "cm", "status": "verified" },
      "rangeMax": { "value": 5, "unit": "cm", "status": "verified" },
      "leastCount": { "value": 0.2, "unit": "cm", "status": "verified" },
      "zeroOffsetSupported": true
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" },
      { "id": "measureForce", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial", "bhv-scale-reading"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-14",
      "updatedAt": "2026-11-14",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-PWT-0001",
    "slug": "qua-nang-chuan-pascal-100g-1n",
    "name": {
      "vi": "Quả nặng chuẩn Pascal 100 g (P₀ = 1.0 N — Hình 16.3)",
      "en": "Pascal Standard Slotted Weight 100 g (P₀ = 1.0 N)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "solid-specimens",
    "categoryIds": ["solid-specimens", "mass-measurement", "force-measurement"],
    "equipmentGroupG": "G02",
    "physicsFidelityLevel": "L3",
    "tags": ["qua-nang", "100g", "1n", "pascal", "pittong", "hinh-16-3"],
    "summary": "Quả nặng chuẩn bằng thép mạ đồng 100 g (trọng lượng P₀ = 1.0 N) có núm cầm phía trên và khắc chỉ số 100g · 1.0N. Dùng để kéo đặt trực tiếp lên đĩa Pit-tông (1) hoặc Pit-tông (2) của Bình thông nhau thủy lực Pascal (Hình 16.3 SGK KHTN), hoặc đặt lên Cân điện tử. Móc được vào lực kế lò xo STB khi lực kế treo trên giá đỡ (P = 0,98 N với g = 9,81 m/s²; SGK thường làm tròn P₀ = 1,0 N với g ≈ 10 m/s²).",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/pascal-weight-100g@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "pascal-weight-100g",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.036, "height": 0.032, "depth": 0.036 },
      "dimensions": {
        "height": { "value": 32, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 36, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 960,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy quả nặng 100 g" },
        { "nodeName": "body", "role": "body", "description": "Thân trụ quả nặng thép mạ đồng khắc 100g · 1.0N và núm cầm" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thép hợp kim mạ đồng chuẩn đo lường (P₀ = 1.0 N)", "status": "verified" },
      "referenceMass": { "value": 100, "unit": "g", "status": "verified" },
      "referenceVolume": { "value": 12.8, "unit": "cm³", "status": "verified" },
      "density": { "value": 7.81, "unit": "g/cm³", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" },
      { "id": "displacementVolume", "state": "implemented" },
      { "id": "measureForce", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial", "bhv-mass-weighing", "bhv-archimedes-displacement"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-14",
      "updatedAt": "2026-11-14",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CU-RING-0001",
    "slug": "vong-day-dong-cu-3g",
    "name": {
      "vi": "Mẫu Vòng Dây Đồng (Cu) Nguyên Chất (m = 3,00 g • 0,0469 mol)",
      "en": "Pure Copper Wire Ring Specimen (Cu — 3.00 g, 0.0469 mol)"
    },
    "kind": "specimen",
    "subject": "chemistry",
    "category": "solid-specimens",
    "categoryIds": ["solid-specimens", "chemical-apparatus", "mass-measurement"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L3",
    "tags": ["dong", "cu", "vong-day-dong", "3g", "kim-loai", "agno3", "hno3", "cuo"],
    "summary": "Mẫu vòng dây đồng nguyên chất (Cu, M = 64) nặng chuẩn m = 3,00 g (n = 0,046875 mol, V = 0,335 cm³, D = 8,96 g/cm³), uốn tròn có mối xoắn gài ở đỉnh. Hỗ trợ mô phỏng 3D đầy đủ các tính chất hóa học: đốt nóng trong O₂ tạo CuO đen (3,75g), Cl₂/S, HCl+O₂, HNO₃ đặc/loãng và nhúng vào 300ml dd AgNO₃ 0,1M tạo tinh thể Bạc Ag↓ (5,28g).",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương VI — Kim loại & Dãy hoạt động hóa học",
      "lesson": "Bài 18 & 19: Tính chất chung của Kim loại & Dãy hoạt động hóa học (Cu + AgNO₃)",
      "standardFunction": "Mẫu vật kim loại đồng (Cu, M = 64) dùng khảo sát tính khử của kim loại đứng sau H và bài toán định lượng Cu tác dụng với 300 ml dd AgNO₃ 0,1M.",
      "usageGuidelines": "Có thể đặt lên Cân điện tử (3,00 g), hoặc bấm chọn từng phản ứng (O₂, Cl₂/S, HCl+O₂, HNO₃ đặc, HNO₃ loãng, AgNO₃ 0,1M) và kéo thanh tiến trình 0–100% để quan sát sự biến đổi bề mặt và khối lượng.",
      "safetyNote": "Phản ứng giữa Cu và HNO₃ sinh ra khí NO₂ màu nâu đỏ độc hại, cần thực hiện ở nơi thông thoáng, tránh hít phải khí độc."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/copper-wire-ring-3g@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "copper-wire-ring-3g",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.044, "height": 0.012, "depth": 0.044 },
      "dimensions": {
        "height": { "value": 6, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 44, "unit": "mm", "status": "verified" },
        "depth": { "value": 44, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 9640,
      "materialCount": 6,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy mẫu vòng dây đồng 3,00 g" },
        { "nodeName": "body", "role": "body", "description": "Vòng dây đồng đỏ hồng ánh kim kèm mối xoắn gài hai đầu" },
        { "nodeName": "scale_display", "role": "scale_display", "description": "Màn hình LCD cân điện tử tích hợp hiển thị khối lượng chất rắn theo tiến trình phản ứng" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đồng nguyên chất điện phân (Cu 99.9% · M = 64)", "status": "verified" },
      "referenceMass": { "value": 3.0, "unit": "g", "status": "verified" },
      "referenceVolume": { "value": 0.335, "unit": "cm³", "status": "verified" },
      "density": { "value": 8.96, "unit": "g/cm³", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" },
      { "id": "displacementVolume", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial", "bhv-mass-weighing", "bhv-archimedes-displacement"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-15",
      "updatedAt": "2026-11-15",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-FE-ROD-0001",
    "slug": "thanh-sat-uon-cong-fe",
    "name": {
      "vi": "Thanh sắt uốn cong (Fe)",
      "en": "Bent Iron Rod (Fe)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L3",
    "materialCategory": "metal",
    "tags": ["sat", "fe", "thanh-sat", "thanh-sat-uon-cong", "kim-loai", "agno3", "day-hoat-dong"],
    "summary": "Thanh sắt tinh khiết (Fe, M = 56, m = 8,50 g) có đầu dưới uốn cong chữ U nhỏ gọn, nhúng lọt qua cổ lọ thủy tinh AgNO₃ hoặc cốc/ống nghiệm để thực hiện phản ứng thế Fe + 2AgNO₃ → Fe(NO₃)₂ + 2Ag↓ và quan sát lớp bạc trắng kết tủa bám trên phần ngập dung dịch.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương VI — Kim loại & Dãy hoạt động hóa học",
      "lesson": "Bài 18 & 19: Tính chất hóa học của kim loại & Dãy hoạt động hóa học (Fe + AgNO₃)",
      "standardFunction": "Mẫu kim loại Sắt (Fe, M = 56) dùng khảo sát phản ứng đẩy bạc (Ag) ra khỏi dung dịch muối AgNO₃ và quan sát ranh giới phản ứng tại mặt thoáng dung dịch.",
      "usageGuidelines": "Kéo Thanh sắt uốn cong lại gần miệng lọ AgNO₃ đã mở nắp hoặc cốc chứa dung dịch AgNO₃ để Smart Snap căn đồng tâm và hạ êm vào dung dịch; có thể kéo rút ra bất cứ lúc nào để quan sát lớp bạc bám.",
      "safetyNote": "Mở nắp lọ AgNO₃ trước khi nhúng thanh sắt; tránh để AgNO₃ dính vào da."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/bent-iron-rod@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "bent-iron-rod",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.024, "height": 0.185, "depth": 0.014 },
      "dimensions": {
        "height": { "value": 185, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 24, "unit": "mm", "status": "verified" },
        "depth": { "value": 14, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 6800,
      "materialCount": 4,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy phần uốn cong thanh sắt (Fe)" },
        { "nodeName": "body", "role": "body", "description": "Thân thanh sắt thẳng đứng và đầu dưới uốn cong chữ U" },
        { "nodeName": "handle", "role": "handle", "description": "Phần thân trên thanh sắt phía trên mặt thoáng để cầm kéo" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Sắt kỹ thuật tinh khiết (Fe 99,5% · M = 56)", "status": "verified" },
      "referenceMass": { "value": 8.5, "unit": "g", "status": "verified" },
      "referenceVolume": { "value": 1.08, "unit": "cm³", "status": "verified" },
      "density": { "value": 7.87, "unit": "g/cm³", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial", "bhv-mass-weighing"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-06",
      "updatedAt": "2026-12-06",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-AGNO3-0001",
    "slug": "lo-dung-dich-agno3-01m-400ml",
    "name": {
      "vi": "Lọ Thủy Tinh Nâu Schott Duran 400 ml — Dung dịch AgNO₃ 0,1M (300 ml)",
      "en": "Schott Duran 400 ml Amber Glass Bottle — 0.1 M AgNO₃ Solution (300 ml)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus", "laboratory-glassware", "volume-measurement"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L3",
    "materialCategory": "borosilicate-glass",
    "tags": ["agno3", "bac-nitrat", "lo-thuy-tinh-nau", "schott-duran", "400ml", "300ml", "0.1m", "halide"],
    "summary": "Lọ thủy tinh màu nâu hổ phách (Amber Glass ISO 4796) Schott Duran 400 ml ngăn tia UV phân hủy muối bạc, nắp nhựa xanh GL45, chứa 300 ml dung dịch Bạc Nitrat (AgNO₃ 0,1M • n = 0,03 mol • m ≈ 5,10 g). Hỗ trợ chế độ nhìn xuyên X-Ray và thử tương tác 6 phản ứng hóa học đặc trưng (NaCl, NaBr, NaI, dây đồng Cu, NaOH, chiếu tia UV).",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương II & Chương VI — Muối & Kim loại",
      "lesson": "Bài 10 & Bài 19: Muối Bạc Nitrat (AgNO₃) & Nhận biết ion Halide",
      "standardFunction": "Bảo quản dung dịch AgNO₃ 0,1M tránh ánh sáng và thực hiện phản ứng nhận biết Cl⁻, Br⁻, I⁻ hoặc phản ứng thế với kim loại Cu.",
      "usageGuidelines": "Điều chỉnh thể tích (0–400 ml, chuẩn 300 ml), bật chế độ X-Ray hoặc kéo thanh độ trong suốt thành lọ nâu, mở/đóng nắp xanh và thử 6 phản ứng hóa học trực quan.",
      "safetyNote": "Bảo quản trong lọ tối màu tránh ánh sáng (2AgNO₃ → 2Ag↓ + 2NO₂↑ + O₂↑); tránh dính vào da vì tạo vết bạc đen."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/reagent-bottle-agno3-400@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "reagent-bottle-agno3-400",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.086, "height": 0.18, "depth": 0.086 },
      "dimensions": {
        "height": { "value": 180, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 86, "unit": "mm", "status": "verified" },
        "depth": { "value": 86, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 8540,
      "materialCount": 7,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy lọ thủy tinh nâu Schott Duran 400 ml" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ thủy tinh màu nâu hổ phách (Amber Glass) chắn tia UV" },
        { "nodeName": "scale_marks", "role": "scale_marks", "description": "Nhãn AgNO₃ 0,1M, logo Schott Duran men sứ trắng và vạch chia 50–400 ml (chuẩn 300 ml)" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Cột dung dịch AgNO₃ 0,1M không màu kèm mặt khum meniscus sáng rõ" },
        { "nodeName": "handle", "role": "handle", "description": "Nắp vặn nhựa xanh dương Polypropylene GL45 có 44 gờ khía dọc" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh nâu hổ phách Borosilicate 3.3 (ISO 4796) & Nắp nhựa PP GL45 chứa dd AgNO₃ 0,1M", "status": "verified" },
      "referenceMass": { "value": 490, "unit": "g", "status": "verified" },
      "capacity": { "value": 400, "unit": "ml", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "volume",
      "rangeMin": { "value": 50, "unit": "ml", "status": "verified" },
      "rangeMax": { "value": 400, "unit": "ml", "status": "verified" },
      "leastCount": { "value": 25, "unit": "ml", "status": "verified" },
      "zeroOffsetSupported": false,
      "referenceStandard": "ISO 4796-1 · Schott Duran Amber GL45"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial", "bhv-scale-reading", "bhv-mass-weighing"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-15",
      "updatedAt": "2026-11-15",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-ZN",
    "slug": "lo-hoa-chat-kem-zinc-100g",
    "name": {
      "vi": "Zinc (kẽm) · Zn (100 g)",
      "en": "Zinc Metal Granules · Zn (100 g)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "hdpe-plastic",
    "tags": ["zn", "zinc", "kem", "hoa-chat", "lo-hoa-chat", "chat-ran"],
    "summary": "Lọ nhựa HDPE mờ chứa kim loại Kẽm dạng hạt (Zinc · Zn 100 g, độ tinh khiết 99%), nắp vặn khía màu đen và nhãn viền vàng. Nhấp chuột trực tiếp vào nắp lọ để mở/đậy kín, dùng Muỗng lấy hóa chất múc hạt kẽm cho vào cốc thí nghiệm.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 & 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Hóa chất & Phản ứng hóa học",
      "lesson": "Kim loại tác dụng với acid & muối",
      "standardFunction": "Cung cấp kim loại Kẽm (Zn) tinh khiết dạng hạt phục vụ thí nghiệm điều chế H₂ (Zn + 2HCl) và đẩy kim loại (Zn + CuSO₄).",
      "usageGuidelines": "Nhấp chuột vào nắp đen trên cổ lọ để vặn mở nắp, sau đó kéo Muỗng lấy hóa chất lại gần cổ lọ để múc hạt Zn thả vào cốc.",
      "safetyNote": "Bảo quản trong lọ nhựa HDPE đậy kín nơi khô ráo; tránh tiếp xúc hơi acid."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-zn@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-zn",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.06, "height": 0.11, "depth": 0.06 },
      "dimensions": {
        "height": { "value": 110, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 60, "unit": "mm", "status": "verified" },
        "depth": { "value": 60, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3200,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ HDPE Zinc" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ HDPE mờ nhãn Zinc (kẽm) · Zn 100 g" },
        { "nodeName": "handle", "role": "handle", "description": "Nắp vặn đen khía dọc (nhấp để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Nhựa HDPE chứa hạt kim loại Kẽm Zn (99%)", "status": "verified" },
      "referenceMass": { "value": 35, "unit": "g", "status": "verified" },
      "capacity": { "value": 100, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 & 9 · Zinc (kẽm) Zn 100 g"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-S",
    "slug": "lo-hoa-chat-luu-huynh-sulfur-250g",
    "name": {
      "vi": "Sulfur (bột) · S (250 g)",
      "en": "Sulfur Powder · S (250 g)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "hdpe-plastic",
    "tags": ["s", "sulfur", "luu-huynh", "hoa-chat", "lo-hoa-chat", "chat-ran"],
    "summary": "Lọ nhựa HDPE trắng đục chứa bột Lưu huỳnh màu vàng chanh (Sulfur (bột) · S 250 g), nắp vặn kem và nhãn STB KHTN LAB. Nhấp chuột trực tiếp vào nắp để mở, dùng Muỗng lấy hóa chất để múc bột S.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 & 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Phi kim & Hóa chất cơ bản",
      "lesson": "Tính chất hóa học của Lưu huỳnh (S)",
      "standardFunction": "Cung cấp bột Lưu huỳnh (S) cho thí nghiệm đốt cháy phi kim trong oxygen hoặc phản ứng hóa hợp với kim loại.",
      "usageGuidelines": "Nhấp chuột vào nắp lọ để vặn mở, sau đó dùng Muỗng lấy hóa chất múc bột S vàng đưa vào bát sứ hoặc cốc thí nghiệm.",
      "safetyNote": "Tránh nguồn lửa hở; đốt S sinh ra khí SO₂ gây kích ứng hô hấp."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-s@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-s",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.064, "height": 0.118, "depth": 0.064 },
      "dimensions": {
        "height": { "value": 118, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 64, "unit": "mm", "status": "verified" },
        "depth": { "value": 64, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3400,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ HDPE Sulfur" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ HDPE trắng nhãn Sulfur (bột) · S 250 g" },
        { "nodeName": "handle", "role": "handle", "description": "Nắp vặn trắng kem (nhấp để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Nhựa HDPE chứa bột Lưu huỳnh (S)", "status": "verified" },
      "referenceMass": { "value": 42, "unit": "g", "status": "verified" },
      "capacity": { "value": 250, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 & 9 · Sulfur (bột) S 250 g"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-CACO3",
    "slug": "lo-hoa-chat-calcium-carbonate-caco3-250g",
    "name": {
      "vi": "Calcium carbonate · CaCO₃ (250 g)",
      "en": "Calcium Carbonate Powder · CaCO₃ (250 g)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "hdpe-plastic",
    "tags": ["caco3", "calcium-carbonate", "da-voi", "hoa-chat", "lo-hoa-chat", "chat-ran"],
    "summary": "Lọ nhựa HDPE thân vuông bo góc chứa bột trắng Calcium carbonate (CaCO₃ · 250 g), nắp vặn xanh đậm. Nhấp chuột trực tiếp vào nắp để mở/đóng, dùng Muỗng lấy hóa chất để lấy bột CaCO₃.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 & 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Muối carbonate & Điều chế khí CO₂",
      "lesson": "CaCO₃ tác dụng với dung dịch acid HCl",
      "standardFunction": "Cung cấp bột Calcium carbonate (CaCO₃) phản ứng với acid HCl sủi bọt khí CO₂ mạnh hoặc nung nhiệt phân.",
      "usageGuidelines": "Nhấp chuột vào nắp xanh trên cổ lọ để vặn mở nắp, dùng Muỗng lấy hóa chất múc bột CaCO₃ cho vào cốc thí nghiệm rồi rót HCl vào để quan sát sủi bọt khí CO₂.",
      "safetyNote": "Tránh hít bụi bột mịn và tránh để chung nơi lưu trữ acid mạnh."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-caco3@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-caco3",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.062, "height": 0.116, "depth": 0.06 },
      "dimensions": {
        "height": { "value": 116, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 62, "unit": "mm", "status": "verified" },
        "depth": { "value": 60, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3600,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ vuông HDPE CaCO₃" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ vuông bo góc nhãn Calcium carbonate · CaCO₃ 250 g" },
        { "nodeName": "handle", "role": "handle", "description": "Nắp vặn xanh đậm (nhấp để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Nhựa HDPE chứa bột Calcium carbonate (CaCO₃)", "status": "verified" },
      "referenceMass": { "value": 45, "unit": "g", "status": "verified" },
      "capacity": { "value": 250, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 & 9 · Calcium carbonate CaCO₃ 250 g"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-CUSO4",
    "slug": "lo-hoa-chat-copper-ii-sulfate-cuso4-100ml",
    "name": {
      "vi": "Copper(II) sulfate · CuSO₄ 10% (100 mL)",
      "en": "Copper(II) Sulfate Solution · CuSO₄ 10% (100 mL)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "borosilicate-glass",
    "tags": ["cuso4", "copper-sulfate", "dong-ii-sulfat", "hoa-chat", "lo-hoa-chat", "chat-long"],
    "summary": "Lọ thủy tinh trong suốt có nút mài thủy tinh chứa dung dịch Copper(II) sulfate màu xanh lam (CuSO₄ 10% · 100 mL). Nhấp chuột vào nút thủy tinh mài để mở nắp, sau đó đưa lọ lại gần cốc thí nghiệm để rót dung dịch xanh lam ra.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 & 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Dung dịch muối & Phản ứng trao đổi / thế",
      "lesson": "Tính chất hóa học của muối CuSO₄",
      "standardFunction": "Cung cấp dung dịch CuSO₄ 10% tạo kết tủa Cu(OH)₂ với NaOH hoặc phản ứng thế Cu↓ với Zn, Fe.",
      "usageGuidelines": "Nhấp chuột vào nút thủy tinh mài ở cổ lọ để mở nắp trước khi rót. Đưa lọ đã mở nắp lại gần các cốc/bình thí nghiệm trên bàn để rót dung dịch.",
      "safetyNote": "Có hại nếu nuốt phải; tránh làm đổ lượng lớn ra môi trường."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-cuso4@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-cuso4",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.06, "height": 0.138, "depth": 0.06 },
      "dimensions": {
        "height": { "value": 138, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 60, "unit": "mm", "status": "verified" },
        "depth": { "value": 60, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 4800,
      "materialCount": 6,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ thủy tinh CuSO₄" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ thủy tinh nhãn Copper(II) sulfate · CuSO₄ 10%" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Dung dịch CuSO₄ xanh lam tươi" },
        { "nodeName": "handle", "role": "handle", "description": "Nút thủy tinh mài (nhấp để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh trong suốt chứa dd CuSO₄ 10% (D = 1,10 g/cm³)", "status": "verified" },
      "referenceMass": { "value": 145, "unit": "g", "status": "verified" },
      "capacity": { "value": 100, "unit": "ml", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "volume",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 & 9 · Copper(II) sulfate CuSO₄ 10% 100 mL"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-BR2",
    "slug": "lo-hoa-chat-bromine-br2-100ml",
    "name": {
      "vi": "Bromine · Br₂ (1 M, 100 mL)",
      "en": "Bromine Water · Br₂ (1 M, 100 mL)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "borosilicate-glass",
    "tags": ["br2", "bromine", "nuoc-brom", "hoa-chat", "lo-hoa-chat", "chat-long"],
    "summary": "Lọ thủy tinh nút mài chứa dung dịch Nước Bromine màu vàng cam (Bromine · Br₂ (1 M) · 100 mL) có lớp hơi Br₂ bốc lên khi mở nắp. Nhấp chuột trực tiếp vào nút mài để mở/đậy kín và đưa lại gần cốc thí nghiệm để rót.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Hydrocarbon & Phản ứng cộng mất màu",
      "lesson": "Dung dịch nước Bromine (Br₂)",
      "standardFunction": "Dùng nhận biết liên kết đôi/ba (làm mất màu dung dịch Br₂ vàng cam) và phản ứng oxi hóa mạnh.",
      "usageGuidelines": "Nhấp chuột vào nút thủy tinh mài để mở nắp (quan sát hơi Br₂ màu vàng cam bay lên). Khi mở nắp và đưa lại gần cốc thí nghiệm sẽ rót dung dịch Br₂ vàng cam vào cốc.",
      "safetyNote": "CẢNH BÁO ĐỘC: Hơi Br₂ độc và dễ bay hơi; luôn đậy kín nút mài ngay sau khi rót."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-br2@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-br2",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.06, "height": 0.138, "depth": 0.06 },
      "dimensions": {
        "height": { "value": 138, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 60, "unit": "mm", "status": "verified" },
        "depth": { "value": 60, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 4900,
      "materialCount": 7,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ thủy tinh Bromine" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ nhãn Bromine · Br₂ (1 M) 100 mL" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Dung dịch nước Br₂ màu vàng cam kèm hơi bay lên" },
        { "nodeName": "handle", "role": "handle", "description": "Nút thủy tinh mài (nhấp để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh trong suốt chứa dung dịch nước Br₂", "status": "verified" },
      "referenceMass": { "value": 145, "unit": "g", "status": "verified" },
      "capacity": { "value": 100, "unit": "ml", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "volume",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 9 · Bromine Br₂ (1 M) 100 mL"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-HCL",
    "slug": "lo-hoa-chat-hydrochloric-acid-hcl-1m-250ml",
    "name": {
      "vi": "Hydrochloric Acid · HCl 1 M (250 mL)",
      "en": "Hydrochloric Acid · HCl 1 M (250 mL)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "borosilicate-glass",
    "tags": ["hcl", "acid", "hydrochloric", "axit", "hoa-chat", "lo-hoa-chat", "chat-long"],
    "summary": "Lọ thủy tinh trắng đế dày có nút mài đầu nấm nhám chứa dung dịch Hydrochloric Acid 1 M (HCl 1 M · 250 mL) kèm ký hiệu cảnh báo GHS. Nhấp chuột trực tiếp vào nút thủy tinh đầu nấm để mở nắp và đưa lại gần cốc thí nghiệm để rót acid.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Acid – Base – pH – Oxide – Muối",
      "lesson": "Tính chất hóa học của Acid (HCl)",
      "standardFunction": "Cung cấp dung dịch HCl 1 M phản ứng với kim loại Zn tạo khí H₂↑, với CaCO₃ sủi bọt CO₂↑, và trung hòa NaOH.",
      "usageGuidelines": "Nhấp chuột vào nút thủy tinh đầu nấm để mở nắp trước khi rót. Đưa lọ HCl đã mở nắp gần cốc chứa Zn hoặc CaCO₃ để rót vào và quan sát bọt khí sủi lên.",
      "safetyNote": "Tránh để bắn vào mắt/da; luôn đậy kín nút thủy tinh đầu nấm sau khi sử dụng."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-hcl@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-hcl",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.068, "height": 0.145, "depth": 0.068 },
      "dimensions": {
        "height": { "value": 145, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 68, "unit": "mm", "status": "verified" },
        "depth": { "value": 68, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 5100,
      "materialCount": 6,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ thủy tinh HCl" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ thủy tinh nhãn Hydrochloric Acid · HCl 1 M 250 mL" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Dung dịch acid HCl 1 M không màu trong suốt" },
        { "nodeName": "handle", "role": "handle", "description": "Nút thủy tinh đầu nấm mài nhám (nhấp để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh trắng đế dày chứa dd HCl 1 M (pH ≈ 0)", "status": "verified" },
      "referenceMass": { "value": 240, "unit": "g", "status": "verified" },
      "capacity": { "value": 250, "unit": "ml", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "volume",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 · Hydrochloric Acid HCl 1 M 250 mL"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-H2SO4",
    "slug": "lo-hoa-chat-sulfuric-acid-h2so4-1m-250ml",
    "name": {
      "vi": "Sulfuric Acid loãng · H₂SO₄ 1 M (250 mL)",
      "en": "Sulfuric Acid (Dilute) · H₂SO₄ 1 M (250 mL)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "borosilicate-glass",
    "tags": ["h2so4", "sulfuric", "acid", "axit", "hoa-chat", "lo-hoa-chat", "chat-long"],
    "summary": "Lọ thủy tinh trắng đế dày có nút mài đầu nấm nhám chứa dung dịch Sulfuric Acid loãng 1 M (H₂SO₄ 1 M · 250 mL) kèm ký hiệu cảnh báo GHS ăn mòn. Nhấp chuột trực tiếp vào nút thủy tinh đầu nấm để mở nắp và đưa lại gần cốc thí nghiệm để rót acid.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Acid – Base – pH – Oxide – Muối",
      "lesson": "Tính chất hóa học của Acid (H₂SO₄ loãng)",
      "standardFunction": "Cung cấp dung dịch H₂SO₄ 1 M phản ứng với kim loại Zn tạo khí H₂↑, với CaCO₃ làm CaCO₃ tan dần và sủi bọt CO₂↑, và trung hòa NaOH.",
      "usageGuidelines": "Nhấp chuột vào nút thủy tinh đầu nấm để mở nắp trước khi rót. Đưa lọ H₂SO₄ đã mở nắp gần cốc chứa Zn hoặc CaCO₃ để rót vào và quan sát bọt khí sủi lên.",
      "safetyNote": "Acid ăn mòn da và mắt — cần đeo kính bảo hộ và găng tay; luôn đậy kín nút thủy tinh đầu nấm sau khi sử dụng. H₂SO₄ đặc 98% rất nguy hiểm, háo nước mạnh; khi pha loãng tuyệt đối rót từ từ acid vào nước, không làm ngược lại."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-h2so4@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-h2so4",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.068, "height": 0.145, "depth": 0.068 },
      "dimensions": {
        "height": { "value": 145, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 68, "unit": "mm", "status": "verified" },
        "depth": { "value": 68, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 5100,
      "materialCount": 6,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ thủy tinh H₂SO₄" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ thủy tinh nhãn Sulfuric Acid · H₂SO₄ 1 M (Loãng) 250 mL" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Dung dịch acid H₂SO₄ 1 M không màu trong suốt" },
        { "nodeName": "handle", "role": "handle", "description": "Nút thủy tinh đầu nấm mài nhám (nhấp để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh trắng đế dày chứa dd H₂SO₄ 1 M (pH ≈ 0)", "status": "verified" },
      "referenceMass": { "value": 250, "unit": "g", "status": "verified" },
      "capacity": { "value": 250, "unit": "ml", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "volume",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 · Sulfuric Acid H₂SO₄ 1 M 250 mL"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHM-NAOH",
    "slug": "lo-hoa-chat-ran-sodium-hydroxide-naoh-500g-ar",
    "name": {
      "vi": "Sodium hydroxide rắn · NaOH 500 g (AR)",
      "en": "Sodium Hydroxide (Solid) · NaOH 500 g (AR)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "hdpe-plastic",
    "tags": ["naoh", "sodium-hydroxide", "xut", "base", "kiem", "hoa-chat", "lo-hoa-chat", "chat-ran", "ran"],
    "summary": "Lọ nhựa HDPE trắng đục có nắp vặn đen nhám chứa viên Sodium hydroxide rắn 500 g (NaOH · AR ≥ 96%) kèm ký hiệu cảnh báo GHS ăn mòn. Nhấp đúp nắp đen để mở nắp, dùng thìa inox múc viên NaOH thả vào ống nghiệm: tan trong nước tỏa nhiệt mạnh, gặp CuSO₄ kết tủa xanh lam Cu(OH)₂, trung hòa HCl/H₂SO₄, làm mất màu Br₂.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Acid – Base – pH – Oxide – Muối",
      "lesson": "Tính chất hóa học của Base (NaOH)",
      "standardFunction": "Cung cấp NaOH rắn để hòa tan trong nước (tỏa nhiệt mạnh 25 → 40 °C), tạo kết tủa Cu(OH)₂↓ xanh lam với CuSO₄, trung hòa acid HCl/H₂SO₄ và làm mất màu dung dịch Br₂.",
      "usageGuidelines": "Nhấp đúp nắp đen (hoặc bấm Mở/Đậy nắp) để mở nắp trước khi múc. Dùng thìa inox múc vài viên NaOH trắng thả vào ống nghiệm đang chọn rồi quan sát hiện tượng.",
      "safetyNote": "Ăn mòn mạnh da, mắt và bục vải/giấy — tuyệt đối không cầm bằng tay trần, phải dùng thìa inox; đậy kín nắp ngay sau khi lấy để tránh hút ẩm và hấp thụ CO₂ trong không khí."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-bottle-naoh-solid@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-bottle-naoh-solid",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.079, "height": 0.14, "depth": 0.079 },
      "dimensions": {
        "height": { "value": 140, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 75, "unit": "mm", "status": "verified" },
        "depth": { "value": 75, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 4200,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đáy lọ nhựa HDPE NaOH" },
        { "nodeName": "body", "role": "body", "description": "Thân lọ nhựa trắng nhãn Sodium hydroxide · NaOH · AR · 500 g" },
        { "nodeName": "pellets", "role": "body", "description": "Viên NaOH trắng đục hình bán cầu trong cổ lọ" },
        { "nodeName": "handle", "role": "handle", "description": "Nắp vặn đen nhám có gân chống trượt (nhấp 1 lần để mở/đóng)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Nhựa HDPE trắng đục chứa NaOH rắn AR ≥ 96%", "status": "verified" },
      "referenceMass": { "value": 500, "unit": "g", "status": "verified" },
      "capacity": { "value": 500, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 · Sodium hydroxide NaOH 500 g AR"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-PHP-0001",
    "slug": "giay-chi-thi-ph-van-nang-ph-1-14-tap-giay",
    "name": {
      "vi": "Giấy chỉ thị pH vạn năng · pH 1–14 (tập giấy)",
      "en": "Universal Indicator Paper · pH 1–14 (Booklet)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G10",
    "physicsFidelityLevel": "L3",
    "materialCategory": "paper",
    "tags": ["ph", "giay-ph", "giay-chi-thi", "quy-tim", "chi-thi-van-nang", "acid", "base", "ph-1-14", "so-mau", "hoa-chat", "do-ph"],
    "summary": "Tập giấy chỉ thị pH vạn năng gập đôi dài ~14 cm: bên trái là xấp giấy vàng tươi (#FACC15) giữ bằng ghim bấm bạc, chia sẵn đường răng cưa thành từng mẩu 5 × 0,8 cm; bên phải là bảng so màu chuẩn pH 1–14. Bấm vào tập giấy để mở/gấp, bấm vào xấp giấy (hoặc nút Lấy 1 mẩu giấy pH) để xé 1 mẩu rồi nhúng vào ống nghiệm hoặc nhỏ 1 giọt dung dịch lên giấy — giấy đổi màu trong 0,8 giây theo pH thực tế của dung dịch, nút So màu với bảng pH khoanh sáng ô pH đúng.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Acid – Base – pH – Oxide – Muối",
      "lesson": "pH và thang pH — Giấy chỉ thị vạn năng",
      "standardFunction": "Đo pH gần đúng của dung dịch (1–14) bằng cách so màu với bảng chuẩn: HCl/H₂SO₄ 1 M → pH ≈ 1 (đỏ cam), CuSO₄ → pH ≈ 4–5 (cam vàng), nước cất hoặc dung dịch trung hòa vừa đủ → pH = 7 (vàng ô-liu), NaOH → pH ≈ 13–14 (tím đậm), nước bromine làm giấy cam nhẹ rồi tẩy nhạt dần sang trắng ngà.",
      "usageGuidelines": "Bấm vào tập giấy để mở ra. Bấm vào xấp giấy vàng bên trái (hoặc nút Lấy 1 mẩu giấy pH) để xé 1 mẩu. Kéo mẩu giấy nhúng nhẹ vào ống nghiệm có dung dịch, hoặc đặt giấy lên mặt bàn rồi dùng pipette nhỏ 1 giọt lên giữa dải. Bấm So màu với bảng pH để khoanh sáng ô đúng.",
      "safetyNote": "Mỗi mẩu giấy chỉ dùng đo 1 lần — đo xong giữ nguyên màu, xé mẩu mới để đo lại. Không nhúng cả tập giấy vào dung dịch."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/ph-paper-booklet@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "ph-paper-booklet",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.14, "height": 0.012, "depth": 0.05 },
      "dimensions": {
        "height": { "value": 12, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 140, "unit": "mm", "status": "verified" },
        "depth": { "value": 50, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 900,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tập giấy chỉ thị pH vạn năng (gập đôi, mở 14 cm)" },
        { "nodeName": "left-page", "role": "body", "description": "Trang trái: gáy bìa trắng + xấp giấy vàng giữ bằng ghim bạc (bản lề giữa để đóng/mở)" },
        { "nodeName": "chart", "role": "body", "description": "Trang phải: bảng so màu chuẩn pH 1–14 (2 hàng, đúng màu chuẩn)" },
        { "nodeName": "highlight", "role": "body", "description": "Khung khoanh sáng ô pH đúng khi so màu" },
        { "nodeName": "staple", "role": "handle", "description": "Ghim bấm kim loại bạc giữ xấp giấy" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Giấy chỉ thị vạn năng pH 1–14 (xấp 6 mẩu, ghim bạc)", "status": "verified" },
      "referenceMass": { "value": 5, "unit": "g", "status": "verified" },
      "capacity": { "value": 6, "unit": "mẩu giấy", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "pH",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 · Thang pH 1–14 · Giấy chỉ thị vạn năng"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-PHP-0002",
    "slug": "mau-giay-chi-thi-ph-van-nang-5x08-cm",
    "name": {
      "vi": "Mẩu giấy chỉ thị pH vạn năng · 5 × 0,8 cm",
      "en": "Universal Indicator Paper Strip · 5 × 0.8 cm"
    },
    "kind": "equipment",
    "hiddenFromCatalog": true,
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G10",
    "physicsFidelityLevel": "L3",
    "materialCategory": "paper",
    "tags": ["ph", "giay-ph", "mau-giay", "chi-thi-van-nang", "acid", "base", "do-ph"],
    "summary": "Một mẩu giấy chỉ thị pH vạn năng 5 × 0,8 cm đã xé ra từ tập giấy (màu vàng tươi khi chưa đo). Kéo mẩu giấy nhúng nhẹ đầu giấy vào ống nghiệm có dung dịch, hoặc đặt lên mặt bàn rồi dùng pipette nhỏ 1 giọt lên giữa dải — đầu giấy đổi màu trong 0,8 giây theo pH thực tế của dung dịch.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Acid – Base – pH – Oxide – Muối",
      "lesson": "pH và thang pH — Giấy chỉ thị vạn năng",
      "standardFunction": "Đo pH gần đúng của dung dịch (1–14) bằng so màu: HCl/H₂SO₄ 1 M → pH ≈ 1, CuSO₄ → pH ≈ 4–5, nước cất/trung hòa vừa đủ → pH = 7, NaOH → pH ≈ 13–14, Br₂ làm giấy cam nhẹ rồi tẩy trắng ngà.",
      "usageGuidelines": "Kéo mẩu giấy nhúng nhẹ vào ống nghiệm có dung dịch, hoặc đặt giấy lên mặt bàn rồi dùng pipette nhỏ 1 giọt lên giữa dải. Mẩu giấy đã đo giữ nguyên màu — xé mẩu mới để đo lại.",
      "safetyNote": "Mỗi mẩu giấy chỉ dùng đo 1 lần."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/ph-paper-strip@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "ph-paper-strip",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.05, "height": 0.002, "depth": 0.008 },
      "dimensions": {
        "height": { "value": 2, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 50, "unit": "mm", "status": "verified" },
        "depth": { "value": 8, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 60,
      "materialCount": 2,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Mẩu giấy chỉ thị pH 5 × 0,8 cm" },
        { "nodeName": "tip", "role": "body", "description": "Đầu giấy nhúng dung dịch — đổi màu theo pH đo được" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Giấy chỉ thị vạn năng pH 1–14", "status": "verified" },
      "referenceMass": { "value": 0.2, "unit": "g", "status": "verified" },
      "capacity": { "value": 1, "unit": "lần đo", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "pH",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 · Thang pH 1–14 · Giấy chỉ thị vạn năng"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-LTM-0001",
    "slug": "giay-quy-tim-xanh-tap-giay",
    "name": {
      "vi": "Giấy quỳ tím xanh (tập giấy)",
      "en": "Blue Litmus Paper (Booklet)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G10",
    "physicsFidelityLevel": "L3",
    "materialCategory": "paper",
    "tags": ["quy-tim", "quy-xanh", "giay-quy", "chi-thi", "acid", "base", "do-ph", "hoa-chat"],
    "summary": "Tập giấy quỳ tím xanh 7 × 5 cm: xấp 6 mẩu quỳ xanh (#2563EB) giữ bằng dải băng giấy trắng, chia sẵn đường răng cưa thành từng mẩu 5 × 0,8 cm. Bấm vào xấp quỳ để xé 1 mẩu rồi nhúng vào dung dịch — quỳ đổi màu trong 0,8 giây theo cơ chế azolitmin (khoảng đổi màu pH 4,5–8,3): acid → đỏ, base → giữ xanh, trung tính → tím. Br₂ dư tẩy màu quỳ sang trắng ngà.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Acid – Base – pH – Oxide – Muối",
      "lesson": "Acid – Base — Giấy quỳ tím",
      "standardFunction": "Phân biệt dung dịch acid / base / trung tính: quỳ xanh hóa đỏ trong môi trường acid (pH ≤ 4,5), giữ màu xanh trong môi trường base (pH ≥ 8,3), chuyển tím ở trung tính (pH = 7). Quỳ chỉ phân biệt acid/base, không cho số pH.",
      "usageGuidelines": "Bấm vào xấp quỳ xanh (hoặc nút Lấy 1 mẩu quỳ xanh) để xé 1 mẩu. Kéo mẩu quỳ nhúng nhẹ vào ống nghiệm có dung dịch, hoặc đặt quỳ lên mặt bàn rồi dùng pipette nhỏ 1 giọt lên giữa dải. Không dùng quỳ với phản ứng khô (Zn+S) hay phản ứng khí (Na+Cl₂, Fe+Cl₂) khi chưa hòa tan sản phẩm vào nước.",
      "safetyNote": "Mỗi mẩu quỳ chỉ dùng đo 1 lần — đo xong giữ nguyên màu, xé mẩu mới để đo lại. Không nhúng cả tập quỳ vào dung dịch."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/litmus-paper-booklet-blue@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "litmus-paper-booklet-blue",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.07, "height": 0.012, "depth": 0.05 },
      "dimensions": {
        "height": { "value": 12, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 70, "unit": "mm", "status": "verified" },
        "depth": { "value": 50, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 300,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tập giấy quỳ xanh (xấp 6 mẩu, dải băng giấy giữ)" },
        { "nodeName": "strips", "role": "body", "description": "Xấp quỳ xanh song song, chia đường răng cưa (bấm để xé 1 mẩu)" },
        { "nodeName": "band", "role": "body", "description": "Dải băng giấy trắng giữ xấp quỳ" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Giấy quỳ xanh — azolitmin (xấp 6 mẩu)", "status": "verified" },
      "referenceMass": { "value": 5, "unit": "g", "status": "verified" },
      "capacity": { "value": 6, "unit": "mẩu giấy", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "pH",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 · Quỳ tím — khoảng đổi màu pH 4,5–8,3"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-LTM-0002",
    "slug": "giay-quy-tim-do-tap-giay",
    "name": {
      "vi": "Giấy quỳ tím đỏ (tập giấy)",
      "en": "Red Litmus Paper (Booklet)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G10",
    "physicsFidelityLevel": "L3",
    "materialCategory": "paper",
    "tags": ["quy-tim", "quy-do", "giay-quy", "chi-thi", "acid", "base", "do-ph", "hoa-chat"],
    "summary": "Tập giấy quỳ tím đỏ 7 × 5 cm: xấp 6 mẩu quỳ đỏ (#DC2626) giữ bằng dải băng giấy trắng, chia sẵn đường răng cưa thành từng mẩu 5 × 0,8 cm. Bấm vào xấp quỳ để xé 1 mẩu rồi nhúng vào dung dịch — quỳ đổi màu trong 0,8 giây theo cơ chế azolitmin (khoảng đổi màu pH 4,5–8,3): base → xanh, acid → giữ đỏ, trung tính → tím. Br₂ dư tẩy màu quỳ sang trắng ngà.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Acid – Base – pH – Oxide – Muối",
      "lesson": "Acid – Base — Giấy quỳ tím",
      "standardFunction": "Phân biệt dung dịch acid / base / trung tính: quỳ đỏ hóa xanh trong môi trường base (pH ≥ 8,3), giữ màu đỏ trong môi trường acid (pH ≤ 4,5), chuyển tím ở trung tính (pH = 7). Quỳ chỉ phân biệt acid/base, không cho số pH.",
      "usageGuidelines": "Bấm vào xấp quỳ đỏ (hoặc nút Lấy 1 mẩu quỳ đỏ) để xé 1 mẩu. Kéo mẩu quỳ nhúng nhẹ vào ống nghiệm có dung dịch, hoặc đặt quỳ lên mặt bàn rồi dùng pipette nhỏ 1 giọt lên giữa dải. Không dùng quỳ với phản ứng khô (Zn+S) hay phản ứng khí (Na+Cl₂, Fe+Cl₂) khi chưa hòa tan sản phẩm vào nước.",
      "safetyNote": "Mỗi mẩu quỳ chỉ dùng đo 1 lần — đo xong giữ nguyên màu, xé mẩu mới để đo lại. Không nhúng cả tập quỳ vào dung dịch."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/litmus-paper-booklet-red@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "litmus-paper-booklet-red",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.07, "height": 0.012, "depth": 0.05 },
      "dimensions": {
        "height": { "value": 12, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 70, "unit": "mm", "status": "verified" },
        "depth": { "value": 50, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 300,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tập giấy quỳ đỏ (xấp 6 mẩu, dải băng giấy giữ)" },
        { "nodeName": "strips", "role": "body", "description": "Xấp quỳ đỏ song song, chia đường răng cưa (bấm để xé 1 mẩu)" },
        { "nodeName": "band", "role": "body", "description": "Dải băng giấy trắng giữ xấp quỳ" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Giấy quỳ đỏ — azolitmin (xấp 6 mẩu)", "status": "verified" },
      "referenceMass": { "value": 5, "unit": "g", "status": "verified" },
      "capacity": { "value": 6, "unit": "mẩu giấy", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "pH",
      "zeroOffsetSupported": false,
      "referenceStandard": "KHTN 8 · Quỳ tím — khoảng đổi màu pH 4,5–8,3"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-SPOON-0001",
    "slug": "muong-lay-hoa-chat-inox-thi-nghiem",
    "name": {
      "vi": "Muỗng lấy hóa chất (Thép không gỉ)",
      "en": "Stainless Steel Lab Spatula & Spoon"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus", "support-hardware"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "stainless-steel",
    "tags": ["muong", "thay-hoa-chat", "spatula", "spoon", "chat-ran", "hoa-chat"],
    "summary": "Muỗng lấy hóa chất bằng thép không gỉ hai đầu (1 đầu thìa lõm múc bột/hạt, 1 đầu xẻng phẳng dài 18 cm). Dùng để múc các hóa chất rắn (Zn, S, CaCO₃) từ lọ đã mở nắp và thả vào cốc, bát sứ hoặc đĩa thủy tinh.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 — Kết nối tri thức với cuộc sống",
      "chapter": "Bài 1: Giới thiệu một số dụng cụ và hóa chất",
      "lesson": "Quy tắc lấy hóa chất rắn trong phòng thí nghiệm",
      "standardFunction": "Múc và chuyển lượng nhỏ hóa chất rắn dạng bột hoặc hạt (Zn, S, CaCO₃) vào dụng cụ thí nghiệm mà không dùng tay trực tiếp.",
      "usageGuidelines": "1. Nhấp chuột vào nắp lọ chất rắn (Zn, S, CaCO₃) để mở nắp. 2. Kéo Muỗng lấy hóa chất lại gần cổ lọ để múc một lượng chất rắn (~5 g). 3. Kéo muỗng lại gần cốc hoặc bát sứ để thả chất rắn vào trong.",
      "safetyNote": "Rửa sạch và lau khô muỗng trước khi chuyển sang lấy hóa chất rắn khác."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/chemical-lab-spoon@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "chemical-lab-spoon",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.18, "height": 0.018, "depth": 0.018 },
      "dimensions": {
        "height": { "value": 18, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 180, "unit": "mm", "status": "verified" },
        "depth": { "value": 18, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1400,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Muỗng lấy hóa chất thép không gỉ 18 cm" },
        { "nodeName": "body", "role": "body", "description": "Cán thép không gỉ & đầu thìa múc hóa chất" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thép không gỉ Inox 304", "status": "verified" },
      "referenceMass": { "value": 24, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "Inox 304 · Muỗng lấy hóa chất 18 cm"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-WIR-0001",
    "slug": "day-sat-cuon-lo-xo",
    "name": {
      "vi": "Dây sắt cuộn lò xo",
      "en": "Coiled Iron Wire (Spring)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "iron",
    "tags": ["day-sat", "lo-xo", "iron-wire", "coiled-wire", "hoa-chat", "kim-loai"],
    "summary": "Dây sắt mỏng Ø ~1 mm, dài ~15 cm, cuộn thành hình lò xo dài ~3 cm (khối lượng ~1 g — ước tính theo SGK + tính toán, SGK không quy định số gam). Đầu dây gắn một mẩu than nhỏ (~0,2 g) làm mồi lửa: than cháy trước tạo nhiệt độ đủ lớn cho sắt cháy. Dùng kẹp gắp kim loại dài giữ đầu trên của dây khi hơ nóng trên đèn cồn rồi đưa nhanh vào bình khí clo. Dùng lại cho mọi thí nghiệm đốt kim loại dạng dây trong bình khí.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Kim loại",
      "lesson": "Bài 18: Tính chất chung của kim loại (Hình 18.4) — dây sắt quấn hình lò xo nung nóng đỏ đưa vào lọ khí clo",
      "standardFunction": "Dây sắt cuộn lò xo nung nóng đỏ cháy mãnh liệt trong khí clo tạo FeCl₃ (2Fe + 3Cl₂ → 2FeCl₃).",
      "usageGuidelines": "Gắn mẩu than nhỏ ở đầu dây, lót lớp cát mỏng dưới đáy bình clo, dùng kẹp gắp giữ dây, hơ nóng đỏ trên đèn cồn rồi đưa nhanh vào bình và đậy nút ngay.",
      "safetyNote": "Dây sắt nóng đỏ phải giữ bằng kẹp gắp kim loại dài, không cầm trực tiếp bằng tay; mở bình clo thì hiện cảnh báo khí 3 giây, tránh hít phải; không mở bình khi phản ứng đang chạy."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/iron-wire-coil@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "iron-wire-coil",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.15, "height": 0.012, "depth": 0.012 },
      "dimensions": {
        "height": { "value": 12, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 150, "unit": "mm", "status": "verified" },
        "depth": { "value": 12, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2400,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Dây sắt cuộn lò xo + mẩu than gắn đầu dây" },
        { "nodeName": "wire_coil", "role": "body", "description": "Dây sắt cuộn hình lò xo (6 vòng, dài ~3 cm)" },
        { "nodeName": "wire_tail", "role": "handle", "description": "Đuôi dây thẳng dài ~12 cm để kẹp gắp giữ" },
        { "nodeName": "wire_charcoal", "role": "sensor", "description": "Mẩu than nhỏ (~0,2 g) gắn đầu dây làm mồi lửa" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Sắt (Fe), Ø ~1 mm", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "Dây sắt PTN"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-BKR-100",
    "slug": "coc-dong-thuy-tinh-100ml-bomex",
    "name": {
      "vi": "Cốc đong thí nghiệm thủy tinh 100ml (BOMEX Low-Form Glass Beaker)",
      "en": "100ml Low-Form Glass Beaker (BOMEX Borosilicate)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "laboratory-glassware",
    "categoryIds": ["laboratory-glassware", "chemical-apparatus", "volume-measurement"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "borosilicate-glass",
    "tags": ["coc-thuy-tinh", "coc-dong-100ml", "bomex", "100ml", "beaker", "borosilicate", "approx"],
    "summary": "Cốc đong thí nghiệm thủy tinh Borosilicate 3.3 trong suốt dáng thấp (Griffin low-form) dung tích 100 ml hiệu BOMEX: đáy phẳng, thành kính dày 1.8 mm (IOR 1.48, Transmission 1.0), vành miệng uốn cong (rolled rim) kèm mỏ rót hình chữ V (V-shaped pouring spout). Mặt trước in mực men trắng nổi nhẹ gồm logo tròn 2 giọt nước cách điệu, chữ 'BOMEX', '100 ml' in đậm, ô viết nhãn chữ nhật nhám mờ (Frosted Patch) ngay dưới '100 ml' và thang chia 20, 40, 60, 80 ml kèm chữ 'APPROX.' dưới '80 ml'.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 8 & 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương I — Dụng cụ thí nghiệm Hóa học & Đo thể tích chất lỏng",
      "lesson": "Bài 1: Giới thiệu một số dụng cụ và hóa chất — Cốc thủy tinh chia độ 100 ml",
      "standardFunction": "Chứa, pha chế, đun nóng hoặc ước lượng thể tích chất lỏng từ 20 ml đến 80 ml (dung tích danh định 100 ml).",
      "usageGuidelines": "Có thể rót chất lỏng qua mỏ rót hình chữ V, hứng nước từ vòi cấp, đặt lên cân điện tử (m = 48 g khi rỗng), nhúng mẫu vật hoặc đun nóng trên kiềng lưới.",
      "safetyNote": "Vạch chia 20–80 ml (APPROX.) dùng để ước lượng thể tích; thủy tinh Borosilicate chịu nhiệt tốt nhưng tránh sốc nhiệt đột ngột."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/beaker-bomex-100@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "beaker-bomex-100",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.054, "height": 0.07, "depth": 0.052 },
      "dimensions": {
        "height": { "value": 70, "unit": "mm", "status": "verified", "methodRef": "ISO 3819 / Griffin Low-Form" },
        "widthOrDiameter": { "value": 50, "unit": "mm", "status": "verified", "methodRef": "ISO 3819 (Thành dày 1.8 mm)" },
        "depth": { "value": 50, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3640,
      "materialCount": 4,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy phẳng cốc đong thủy tinh 100ml BOMEX" },
        { "nodeName": "body", "role": "body", "description": "Thân trụ thủy tinh Borosilicate dày 1.8mm, vành miệng uốn cong (rolled rim) và mỏ rót chữ V" },
        { "nodeName": "scale_marks", "role": "scale_marks", "description": "Mực in trắng nổi: Logo tròn 2 giọt nước, BOMEX, 100 ml, ô nhám mờ (Frosted Patch) và thang đo 20, 40, 60, 80 ml APPROX." },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Cột chất lỏng bên trong kèm mặt khum lõm meniscus" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh Borosilicate 3.3 trong suốt (IOR 1.48 · Transmission 1.0 · Thành dày 1.8 mm)", "status": "verified" },
      "capacity": { "value": 100, "unit": "ml", "uncertainty": 5, "uncertaintyUnit": "ml", "status": "verified" },
      "referenceMass": { "value": 48, "unit": "g", "status": "verified" },
      "temperatureRating": { "value": 400, "unit": "°C", "status": "reported" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "volume",
      "rangeMin": { "value": 20, "unit": "ml", "status": "verified" },
      "rangeMax": { "value": 80, "unit": "ml", "status": "verified" },
      "leastCount": { "value": 10, "unit": "ml", "status": "verified" },
      "zeroOffsetSupported": false,
      "referenceStandard": "ISO 3819 · BOMEX 100 ml APPROX.",
      "calibrationMethod": "Thang chia vạch 20, 40, 60, 80 ml (APPROX.) in men trắng chịu hóa chất."
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "readScale", "state": "implemented", "behaviorModuleId": "bhv-scale-reading" },
      { "id": "weighObject", "state": "implemented", "behaviorModuleId": "bhv-mass-weighing" }
    ],
    "behaviorIds": ["bhv-core-spatial", "bhv-scale-reading", "bhv-mass-weighing"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Đạt chuẩn hình học Quad Smooth-Shaded, thành kính dày 1.8mm, IOR 1.48, đầy đủ logo BOMEX 2 giọt nước, 100 ml, ô viết nhãn nhám mờ và thang đo 20–80 ml APPROX."
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-16",
      "updatedAt": "2026-11-16",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "asset-bohr-atomic-model",
    "slug": "bohr-atomic-model-3d",
    "name": {
      "vi": "Mô Hình Nguyên Tử 3D (Rutherford - Bohr)",
      "en": "3D Rutherford-Bohr Atomic Structure Model"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus", "biology-microscopy"],
    "equipmentGroupG": "G09",
    "physicsFidelityLevel": "L3",
    "tags": [
      "nguyen-tu",
      "rutherford-bohr",
      "proton",
      "neutron",
      "electron",
      "bang-tuan-hoan",
      "118-nguyen-to",
      "cau-hinh-electron",
      "ion",
      "khtn-7"
    ],
    "summary": "Thiết bị mô phỏng 3D cấu tạo nguyên tử theo mô hình Rutherford - Bohr chuẩn SGK KHTN 7 cho toàn bộ 118 nguyên tố hóa học: Hạt nhân đóng gói Fibonacci gồm Proton (+1) & Neutron (0), tối đa 7 lớp vỏ electron (K, L, M, N, O, P, Q) tuân thủ quy tắc sức chứa 2n², chế độ chuyển mượt giữa Không gian 3D và Sơ đồ 2D (SGK), giãn cách hạt nhân, đám mây xác suất lượng tử, vệt sáng quỹ đạo, xưởng Tự tạo nguyên tử/ion, Bảng tuần hoàn 118 nguyên tố kèm ứng dụng thực tế và bộ câu hỏi ôn tập tương tác.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương I: Nguyên tử. Sơ lược về bảng tuần hoàn các nguyên tố hóa học",
      "lesson": "Bài 2: Nguyên tử & Bài 3: Nguyên tố hóa học",
      "standardFunction": "Trực quan hóa cấu tạo vi mô của nguyên tử (hạt nhân mang điện dương gồm proton, neutron; vỏ nguyên tử gồm các electron chuyển động thành từng lớp theo mô hình Rutherford - Bohr) và quy luật trung hòa điện, tạo ion, số khối A = p + n.",
      "usageGuidelines": "Chọn nhanh nguyên tố hoặc mở Bảng tuần hoàn 118 nguyên tố, chuyển đổi góc nhìn 3D / Sơ đồ 2D (SGK), kéo thanh giãn cách hạt nhân để quan sát từng proton/neutron, nhấp trực tiếp vào từng hạt trong chế độ Mô phỏng Chi tiết, hoặc vào mục Tự tạo nguyên tử để thêm/bớt p⁺, n⁰, e⁻ và quan sát trạng thái trung hòa / ion dương / ion âm.",
      "safetyNote": "Mô hình mô phỏng vi mô mang tính trực quan khoa học; kích thước hạt nhân và khoảng cách lớp vỏ đã được phóng đại tỉ lệ để dễ quan sát."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/bohr-atomic-model@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "bohr-atomic-model",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.24, "height": 0.31, "depth": 0.24 },
      "dimensions": {
        "height": { "value": 310, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 240, "unit": "mm", "status": "verified" },
        "depth": { "value": 240, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 4200,
      "materialCount": 10,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bệ chiếu mô hình nguyên tử 3D" },
        { "nodeName": "body", "role": "body", "description": "Bệ đế nhôm anodized, vòng phát sáng và màn hình thông số nguyên tố" },
        { "nodeName": "nucleus_group", "role": "measurement_anchor", "description": "Hạt nhân gồm Proton (+1) và Neutron (0) sắp xếp theo phân bố Fibonacci" },
        { "nodeName": "shells_group", "role": "scale_display", "description": "Các lớp vỏ electron K-L-M-N-O-P-Q cùng electron chuyển động và vệt sáng quỹ đạo" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đế hợp kim nhôm Anodized, Vòng chiếu quang học & Mô phỏng 3D Rutherford-Bohr (118 nguyên tố)", "status": "verified" },
      "referenceMass": { "value": 640, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Tích hợp đầy đủ 118 nguyên tố hóa học, quy tắc sức chứa lớp 2n², đóng gói hạt nhân Fibonacci, chuyển mượt 3D/2D SGK, đám mây xác suất, xưởng tự tạo nguyên tử/ion và bài tập trắc nghiệm KHTN 7."
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN THCS",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-27",
      "updatedAt": "2026-11-27",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-MST-0001",
    "slug": "tam-tu-pho-mat-sat-3d",
    "name": {
      "vi": "Tấm Từ Phổ & Mạt Sắt 3D (Hình 19.2 SGK)",
      "en": "3D Magnetic Field Spectrum Plate & Iron Filings"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": [
      "tu-pho",
      "tam-tu-pho",
      "mat-sat",
      "duong-suc-tu",
      "kim-nam-cham",
      "tu-truong",
      "hinh-19-2",
      "khtn-7"
    ],
    "summary": "Tấm nhựa trong phẳng 200 × 150 × 2 mm chia lưới mm kèm viền nhôm, 4.200 hạt mạt sắt sắt từ mô phỏng thời gian thực, lọ rắc mạt sắt, lớp đường sức từ B⃗ và kim nam châm thử 3D. Đặt Thanh nam châm thẳng 3D lên tấm để quan sát mạt sắt tự động xếp theo hình ảnh từ phổ, kéo lắc tấm nhựa để làm mạt sắt tản ra, kéo lọ rắc qua tấm để rắc lại mạt sắt.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương VI: Từ",
      "lesson": "Bài 19: Từ trường",
      "figureRef": "Hình 19.2 — Từ phổ của nam châm thẳng",
      "standardFunction": "Thu được hình ảnh từ phổ bằng các hạt mạt sắt rắc đều trên tấm nhựa trong phẳng khi đặt Thanh nam châm thẳng lên tấm, đồng thời đối chiếu với đường sức từ B⃗ và kim nam châm thử 3D.",
      "usageGuidelines": "Lấy thêm dụng cụ Thanh nam châm thẳng đặt lên tấm nhựa để mạt sắt hút và xếp theo đường sức từ; kéo nam châm ra khỏi tấm hoặc nhấc lên để quan sát mạt sắt giữ nguyên hình ảnh từ phổ; dùng chuột kéo lắc tấm nhựa sang hai bên để làm mạt sắt tản ra; kéo lọ rắc qua tấm để rắc lại mạt sắt.",
      "safetyNote": "Giữ mạt sắt gọn trên tấm nhựa và tránh để gần thiết bị điện tử nhạy từ."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/magnetic-spectrum-bar@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "magnetic-spectrum-bar",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.36, "height": 0.06, "depth": 0.24 },
      "dimensions": {
        "height": { "value": 60, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 360, "unit": "mm", "status": "verified" },
        "depth": { "value": 240, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 6800,
      "materialCount": 10,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy tấm từ phổ mạt sắt 3D" },
        { "nodeName": "AcrylicSheetGroup", "role": "body", "description": "Tấm nhựa trong phẳng 200 × 150 × 2 mm chia lưới mm kèm viền nhôm" },
        { "nodeName": "IronFilingsShaker", "role": "plunger", "description": "Lọ rắc mạt sắt đặt cạnh tấm nhựa, kéo qua tấm để rắc mạt sắt" },
        { "nodeName": "TestCompassProbe", "role": "scale_display", "description": "Kim nam châm thử 3D đo hướng và cảm ứng từ |B⃗| (mT)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Tấm nhựa Acrylic PMMA 200×150×2mm, viền nhôm xám, mạt sắt tinh khiết, lọ rắc & kim nam châm thử", "status": "verified" },
      "referenceMass": { "value": 340, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "magnetic-flux",
      "rangeMin": { "value": 0, "unit": "mT", "status": "verified" },
      "rangeMax": { "value": 85, "unit": "mT", "status": "verified" },
      "leastCount": { "value": 0.1, "unit": "mT", "status": "verified" },
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Tấm từ phổ độc lập gồm tấm nhựa trong lưới mm, 4200 hạt mạt sắt InstancedMesh, lọ rắc, đường sức từ 3D và kim thử, tự động ghép vật lí thời gian thực với Thanh nam châm thẳng 3D."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện Từ Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-MGB-0001",
    "slug": "thanh-nam-cham-thang-3d",
    "name": {
      "vi": "Thanh Nam Châm Thẳng 3D (Cực S–N)",
      "en": "3D Alnico Bar Magnet (S–N Poles)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": [
      "nam-cham",
      "nam-cham-thang",
      "cuc-bac-nam",
      "tu-truong",
      "tu-pho",
      "alnico",
      "hinh-19-2",
      "khtn-7"
    ],
    "summary": "Thanh nam châm thẳng thí nghiệm bằng thép Alnico sơn men bóng hai cực S (xanh navy) và N (đỏ cam) dập chữ trắng sắc nét 2048px. Kéo đặt lên Tấm từ phổ (mạt sắt) để tạo hình ảnh từ phổ thực tế, trượt hoặc xoay 360° ngay trên tấm, nhấc lên hoặc kéo ra ngoài để quan sát mạt sắt giữ nguyên từ phổ, nhấp đúp để đảo cực S–N / N–S.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương VI: Từ",
      "lesson": "Bài 18: Nam châm & Bài 19: Từ trường",
      "figureRef": "Hình 19.2 — Nam châm thẳng",
      "standardFunction": "Tạo từ trường lưỡng cực chuẩn để khảo sát tương tác từ, tạo hình ảnh từ phổ trên tấm mạt sắt và xác định chiều đường sức từ bằng kim nam châm thử.",
      "usageGuidelines": "Dùng chuột kéo thanh nam châm đặt lên Tấm từ phổ (mạt sắt) rồi trượt ngang hoặc xoay tự do; kéo ra khỏi tấm hoặc nhấp chuột phải (mũi tên xanh) để nhấc nam châm lên; nhấp đúp trực tiếp lên thanh nam châm để đảo cực S–N ↔ N–S.",
      "safetyNote": "Tránh va đập mạnh hoặc nung nóng nam châm vì có thể làm giảm từ tính."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/bar-magnet-3d@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "bar-magnet-3d",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.159, "height": 0.019, "depth": 0.023 },
      "dimensions": {
        "height": { "value": 19, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 159, "unit": "mm", "status": "verified" },
        "depth": { "value": 23, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1650,
      "materialCount": 6,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy thanh nam châm thẳng" },
        { "nodeName": "BarMagnetPolarityWrapper", "role": "body", "description": "Thân thanh nam châm Alnico hai cực S (xanh navy) – N (đỏ cam) có thể đảo cực 180°" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thép từ Alnico sơn men bóng hai cực S (xanh) – N (đỏ)", "status": "verified" },
      "referenceMass": { "value": 180, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "magnetic-flux",
      "rangeMin": { "value": 0, "unit": "mT", "status": "verified" },
      "rangeMax": { "value": 85, "unit": "mT", "status": "verified" },
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Thanh nam châm thẳng độc lập giữ nguyên đồ họa men bóng 2048px S/N, tương tác vật lí trực tiếp 360° với Tấm từ phổ (mạt sắt)."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện Từ Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CMP-0001",
    "slug": "kim-nam-cham-tren-truc-thang-dung",
    "name": {
      "vi": "Kim nam châm trên trục thẳng đứng (La bàn thí nghiệm)",
      "en": "Vertical-Pivot Magnetic Needle (Lab Compass)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment", "measuring-instrument"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": [
      "kim-nam-cham",
      "la-ban",
      "la-ban-thi-nghiem",
      "tu-truong",
      "cuc-bac-nam",
      "hinh-19-1",
      "khtn-7",
      "oersted"
    ],
    "summary": "Kim nam châm hình thoi hai cực Bắc (đỏ, N) – Nam (xanh lam, S) đặt cân bằng trên đỉnh trục inox thẳng đứng gắn đế tròn xám bạc theo Hình 19.1 (SGK KHTN 7). Bình thường kim tự định hướng Bắc – Nam địa lí; khi đặt gần nam châm hoặc dây dẫn có dòng điện, kim dao động tắt dần 2–3 nhịp rồi chỉ đúng theo từ trường tổng hợp B⃗_tổng.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương VI: Từ",
      "lesson": "Bài 19: Từ trường",
      "figureRef": "Hình 19.1 — Kim nam châm trên trục thẳng đứng (La bàn thí nghiệm)",
      "standardFunction": "Nhận biết sự tồn tại của từ trường Trái Đất, từ trường của nam châm và từ trường của dòng điện (thí nghiệm Oersted), đồng thời xác định hướng của đường sức từ tại từng điểm.",
      "usageGuidelines": "Kéo thả tự do lên bàn thí nghiệm hoặc kệ gỗ. Khi không có nguồn từ gần, cực đỏ (N) luôn chỉ về hướng Bắc địa lí. Đưa lại gần Thanh nam châm thẳng hoặc dây dẫn đang có dòng điện để quan sát kim xoay lệch theo từ trường tổng hợp; có thể bật/tắt vòng chia độ N–S–E–W dưới chân đế.",
      "safetyNote": "Tránh va đập làm cong mũi trục nhọn hoặc làm rơi kim nam châm khỏi mũ trục."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/compass-needle-stand@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "compass-needle-stand",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.072, "height": 0.078, "depth": 0.072 },
      "dimensions": {
        "height": { "value": 78, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 45, "unit": "mm", "status": "verified" },
        "depth": { "value": 72, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2600,
      "materialCount": 8,
      "namedNodes": [
        { "nodeName": "compass_needle_stand_root", "role": "root", "description": "Gốc chân đế kim nam châm căn chuẩn Box3 trên mặt bàn" },
        { "nodeName": "body", "role": "body", "description": "Đế tròn vát nhẹ xám bạc Ø45 mm và trục inox đầu nhọn thẳng đứng" },
        { "nodeName": "magnetic_needle_pivot", "role": "indicator", "description": "Kim nam châm hình thoi cực N đỏ / cực S xanh quay tự do 360° quanh trục đứng" },
        { "nodeName": "compass_degree_dial_ring", "role": "scale_marks", "description": "Vòng chia độ Bắc – Nam – Đông – Tây (N – S – E – W) bật/tắt dưới chân đế" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đế kim loại xám bạc, trục thép không gỉ đầu nhọn, kim thép từ sơn đỏ (N) – xanh lam (S)", "status": "verified" },
      "referenceMass": { "value": 65, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "magnetic-flux",
      "rangeMin": { "value": 0, "unit": "°", "status": "verified" },
      "rangeMax": { "value": 360, "unit": "°", "status": "verified" },
      "leastCount": { "value": 5, "unit": "°", "status": "verified" },
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Bám sát Hình 19.1 SGK KHTN 7: đế tròn xám bạc Ø4.5 cm, trục inox nhọn, kim hình thoi N đỏ / S xanh dao động tắt dần theo từ trường tổng hợp của Trái Đất, nam châm và dây dẫn có dòng điện."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Điện Từ Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-06",
      "updatedAt": "2026-12-06",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-TFK-0001",
    "slug": "gia-4-am-thoa-c3-c6",
    "name": {
      "vi": "Giá 4 âm thoa (C3 → C6)",
      "en": "4-Fork Display Rack (C3–C6 Tuning Forks)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "measuring-instrument",
    "categoryIds": ["measuring-instrument", "support-hardware"],
    "equipmentGroupG": "G08",
    "physicsFidelityLevel": "L3",
    "tags": [
      "am-thoa",
      "gia-4-am-thoa",
      "tan-so",
      "do-cao-am",
      "c3-128hz",
      "c4-256hz",
      "c5-512hz",
      "c6-1024hz",
      "khtn-7",
      "am-hoc"
    ],
    "summary": "Giá đỡ gỗ thông 4 khe gắn 4 thanh âm thoa thép phay xước chuẩn tần số C3 (128 Hz), C4 (256 Hz), C5 (512 Hz) và C6 (1024 Hz) có chiều dài nhánh giảm dần. Giữ chuột kéo trực tiếp từng thanh âm thoa thả vào lỗ giữa Hộp cộng hưởng (1 lỗ) hoặc kéo trả lại giá.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IV: Âm thanh",
      "lesson": "Bài 13: Độ to và độ cao của âm",
      "figureRef": "Hình 13.4 — Tần số nguồn âm và độ cao của âm",
      "standardFunction": "Tạo nguồn âm chuẩn hình sin có tần số cố định 128 Hz, 256 Hz, 512 Hz, 1024 Hz để khảo sát mối liên hệ giữa tần số dao động và độ cao âm.",
      "usageGuidelines": "Giữ chuột kéo bất kỳ âm thoa nào từ giá gỗ đặt vào lỗ giữa Hộp cộng hưởng (1 lỗ); kéo ngược ra khỏi hộp để trả về giá gỗ.",
      "safetyNote": "Chỉ gõ nhẹ bằng búa cao su, không gõ bằng vật kim loại cứng làm hỏng âm thoa."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/acoustic-fork-rack@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "acoustic-fork-rack",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.33, "height": 0.27, "depth": 0.06 },
      "dimensions": {
        "height": { "value": 270, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 330, "unit": "mm", "status": "verified" },
        "depth": { "value": 60, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 6200,
      "materialCount": 9,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy giá 4 âm thoa" },
        { "nodeName": "ForkDisplayRack", "role": "body", "description": "Giá đỡ gỗ 4 khe & 4 thanh âm thoa C3, C4, C5, C6 kéo thả trực tiếp" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thép không gỉ phay xước & gỗ thông vàng", "status": "verified" },
      "referenceMass": { "value": 680, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "frequency",
      "rangeMin": { "value": 128, "unit": "Hz", "status": "verified" },
      "rangeMax": { "value": 1024, "unit": "Hz", "status": "verified" },
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Giá đỡ 4 âm thoa chuẩn C3–C6 với thao tác kéo thả từng thanh sang Hộp cộng hưởng và đồng bộ tổng hợp âm Web Audio."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Âm Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-RSB-0001",
    "slug": "hop-cong-huong-1-lo",
    "name": {
      "vi": "Hộp cộng hưởng (1 lỗ)",
      "en": "Wooden Resonance Box (1-Socket)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "support-hardware",
    "categoryIds": ["support-hardware"],
    "equipmentGroupG": "G08",
    "physicsFidelityLevel": "L3",
    "tags": [
      "hop-cong-huong",
      "am-thoa",
      "cong-huong-am",
      "khtn-7",
      "am-hoc"
    ],
    "summary": "Hộp cộng hưởng bằng gỗ thông rỗng hai đầu, mặt trên có 1 lỗ cắm trụ gỗ tiện chính giữa và tem nhãn tần số tự động cập nhật khi lắp âm thoa. Khuếch đại sóng âm từ âm thoa đang dao động phát tới Micro thu âm.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IV: Âm thanh",
      "lesson": "Bài 13: Độ to và độ cao của âm",
      "figureRef": "Hình 13.4 — Hộp cộng hưởng âm thoa",
      "standardFunction": "Giữ cố định chân âm thoa đang khảo sát và cộng hưởng không khí bên trong hộp để khuếch đại sóng âm.",
      "usageGuidelines": "Kéo 1 thanh âm thoa từ Giá 4 âm thoa (C3 → C6) thả vào lỗ cắm giữa hộp, sau đó dùng Búa cao su gõ vào nhánh âm thoa.",
      "safetyNote": "Đặt hộp trên mặt bàn phẳng, hướng mặt hở về phía Micro thu âm."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/acoustic-resonance-box@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "acoustic-resonance-box",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.155, "height": 0.088, "depth": 0.095 },
      "dimensions": {
        "height": { "value": 88, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 155, "unit": "mm", "status": "verified" },
        "depth": { "value": 95, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2400,
      "materialCount": 6,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy hộp cộng hưởng" },
        { "nodeName": "ResonanceBase", "role": "body", "description": "Hộp gỗ thông rỗng 1 lỗ cắm & tem tần số" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Gỗ thông vàng rỗng & chân đế cao su", "status": "verified" },
      "referenceMass": { "value": 310, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Hộp cộng hưởng gỗ 1 lỗ tương tác trực tiếp kéo-thả với Giá 4 âm thoa, phát lớp sóng âm 3D lan truyền về phía Micro."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Âm Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-MLT-0001",
    "slug": "bua-cao-su-am-thoa",
    "name": {
      "vi": "Búa cao su",
      "en": "Rubber Striker Mallet"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "support-hardware",
    "categoryIds": ["support-hardware"],
    "equipmentGroupG": "G08",
    "physicsFidelityLevel": "L3",
    "tags": [
      "bua-cao-su",
      "go-am-thoa",
      "am-thoa",
      "khtn-7",
      "am-hoc"
    ],
    "summary": "Búa cao su gõ âm thoa cán gỗ thông tiện tròn, đầu bi cao su đen đàn hồi đặt trên đế nỉ. Kéo thẳng đầu búa chạm vào nhánh âm thoa đang lắp trên Hộp cộng hưởng (hoặc nhấp vào búa) để gõ kích thích dao động và phát âm thanh chuẩn tần số.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IV: Âm thanh",
      "lesson": "Bài 13: Độ to và độ cao của âm",
      "figureRef": "Hình 13.4 — Búa cao su gõ âm thoa",
      "standardFunction": "Gõ nhẹ ngang vào mặt bên nhánh âm thoa để kích thích dao động điều hòa tinh khiết không gây tạp âm kim loại.",
      "usageGuidelines": "Giữ chuột kéo đầu búa cao su chạm vào nhánh âm thoa đang lắp trên hộp cộng hưởng, hoặc nhấp nhanh vào búa để thực hiện động tác vung gõ.",
      "safetyNote": "Chỉ gõ vừa lực vào 1/3 phía trên nhánh âm thoa."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/acoustic-rubber-mallet@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "acoustic-rubber-mallet",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.115, "height": 0.03, "depth": 0.03 },
      "dimensions": {
        "height": { "value": 30, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 115, "unit": "mm", "status": "verified" },
        "depth": { "value": 30, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1400,
      "materialCount": 4,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đế đỡ búa cao su" },
        { "nodeName": "RubberMallet", "role": "handle", "description": "Búa cao su cán gỗ kéo gõ trực tiếp vào nhánh âm thoa" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Gỗ thông tiện & đầu cầu cao su đàn hồi", "status": "verified" },
      "referenceMass": { "value": 65, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Búa cao su tách riêng, hỗ trợ cả thao tác kéo vung bằng chuột chạm trực tiếp vào nhánh âm thoa lẫn nhấp gõ nhanh."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Âm Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-ACM-0001",
    "slug": "micro-thu-am",
    "name": {
      "vi": "Micro thu âm",
      "en": "Dynamic Acoustic Microphone"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment", "measuring-instrument"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": [
      "micro",
      "micro-thu-am",
      "cam-bien-am",
      "am-hoc",
      "dao-dong-ki",
      "khtn-7"
    ],
    "summary": "Micro thu âm điện động bọc mút lọc âm xốp mịn, vòng LED xanh báo cường độ tín hiệu và đuôi giắc XLR mạ chrome. Kéo lắp trực tiếp vào ngàm chữ U trên Giá đỡ micro hoặc dời gần/xa Hộp cộng hưởng để thu sóng âm truyền qua Cáp BNC sang Dao động kí.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IV: Âm thanh",
      "lesson": "Bài 13: Độ to và độ cao của âm",
      "figureRef": "Hình 13.4 — Micro thu tín hiệu âm thanh",
      "standardFunction": "Thu biến thiên áp suất sóng âm trong không khí và chuyển đổi thành tín hiệu điện xoay chiều cùng tần số đưa vào Dao động kí.",
      "usageGuidelines": "Kéo Micro thu âm đặt lên đỉnh ngàm chữ U của Giá đỡ micro và đặt đối diện Hộp cộng hưởng (không chạm vào nhánh âm thoa).",
      "safetyNote": "Tránh để đầu micro chạm trực tiếp vào nhánh âm thoa đang dao động."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/acoustic-microphone@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "acoustic-microphone",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.095, "height": 0.032, "depth": 0.032 },
      "dimensions": {
        "height": { "value": 32, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 95, "unit": "mm", "status": "verified" },
        "depth": { "value": 32, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2100,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm micro thu âm" },
        { "nodeName": "MicrophoneHead", "role": "body", "description": "Đầu micro bọc mút lọc âm, vòng LED và cổng XLR" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Hợp kim sơn đen mờ, mút lọc âm & đầu XLR chrome", "status": "verified" },
      "referenceMass": { "value": 180, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "frequency",
      "rangeMin": { "value": 20, "unit": "Hz", "status": "verified" },
      "rangeMax": { "value": 20000, "unit": "Hz", "status": "verified" },
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Micro thu âm độc lập có khả năng lắp khớp vào Giá đỡ micro và suy hao biên độ thu theo khoảng cách thực tế tới âm thoa."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Âm Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-MST-0002",
    "slug": "gia-do-micro",
    "name": {
      "vi": "Giá đỡ micro",
      "en": "Desktop Microphone Stand"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "support-hardware",
    "categoryIds": ["support-hardware"],
    "equipmentGroupG": "G08",
    "physicsFidelityLevel": "L3",
    "tags": [
      "gia-do-micro",
      "chan-de-micro",
      "am-hoc",
      "khtn-7"
    ],
    "summary": "Giá đỡ micro để bàn chân đế tròn nặng phủ đen nhám, trụ đứng SHURE LAB có khớp khóa cao su và ngàm kẹp chữ U hai núm vặn. Dùng để cố định Micro thu âm ở độ cao chuẩn đối diện nhánh âm thoa.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IV: Âm thanh",
      "lesson": "Bài 13: Độ to và độ cao của âm",
      "figureRef": "Hình 13.4 — Giá đỡ cố định micro",
      "standardFunction": "Giữ cố định vị trí và khoảng cách từ micro tới âm thoa làm biến kiểm soát trong suốt các lượt đo C3–C6.",
      "usageGuidelines": "Đặt giá đỡ micro cạnh Hộp cộng hưởng rồi kéo Micro thu âm thả vào ngàm chữ U trên đỉnh trụ.",
      "safetyNote": "Đặt chân đế phẳng trên mặt bàn để tránh rung chấn."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/acoustic-mic-stand@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "acoustic-mic-stand",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.1, "height": 0.2, "depth": 0.1 },
      "dimensions": {
        "height": { "value": 200, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 100, "unit": "mm", "status": "verified" },
        "depth": { "value": 100, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2600,
      "materialCount": 4,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm chân đế giá đỡ micro" },
        { "nodeName": "MicrophoneStand", "role": "body", "description": "Chân đế tròn nặng, trụ SHURE LAB & ngàm kẹp chữ U" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Gang đúc phủ sơn tĩnh điện đen & hợp kim nhôm", "status": "verified" },
      "referenceMass": { "value": 520, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Giá đỡ micro độc lập hỗ trợ gắn Micro thu âm trực tiếp vào ngàm chữ U."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Âm Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-OSC-0001",
    "slug": "dao-dong-ki-crt",
    "name": {
      "vi": "Dao động kí",
      "en": "Benchtop CRT Oscilloscope (TEK-LAB 2235)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "measuring-instrument",
    "categoryIds": ["measuring-instrument", "electrical-equipment"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "tags": [
      "dao-dong-ki",
      "oscilloscope",
      "song-am",
      "tan-so",
      "chu-ki",
      "ch1-input",
      "khtn-7",
      "am-hoc"
    ],
    "summary": "Dao động kí điện tử để bàn TEK-LAB 2235 (100 MHz) với màn hình CRT huỳnh quang xanh lưới 10×8 ô hiển thị đồ thị sóng âm theo thời gian thực (2 / 4 / 8 / 16 chu kì ở Time/div = 1.56 ms/ô). Kéo xoay trực tiếp núm đỏ VOLTS/DIV & núm xanh TIME/DIV trên mặt máy, nhấp màn hình CRT để giữ sóng đo chu kì T, nhấp nút POWER đỏ để bật/tắt.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IV: Âm thanh",
      "lesson": "Bài 13: Độ to và độ cao của âm",
      "figureRef": "Hình 13.4 — Dao động kí hiển thị đồ thị dao động âm",
      "standardFunction": "Biểu diễn đồ thị sóng điện thu từ micro theo thời gian thực để quan sát tần số (độ dày sóng), biên độ (độ cao sóng) và đo chu kì T = 1/f.",
      "usageGuidelines": "Nối Micro thu âm vào cổng CH1 INPUT bằng Cáp BNC → CH1 INPUT; kéo xoay núm đỏ VOLTS/DIV hoặc núm xanh TIME/DIV trực tiếp bằng chuột; nhấp vào màn hình CRT để giữ sóng và đọc chu kì T.",
      "safetyNote": "Giữ khóa trục Time/div = 1.56 ms/ô khi so sánh độ dày sóng giữa các âm thoa C3, C4, C5, C6."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/acoustic-oscilloscope@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "acoustic-oscilloscope",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.382, "height": 0.27, "depth": 0.25 },
      "dimensions": {
        "height": { "value": 270, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 382, "unit": "mm", "status": "verified" },
        "depth": { "value": 250, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 4800,
      "materialCount": 14,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy máy dao động kí" },
        { "nodeName": "Screen", "role": "scale_display", "description": "Màn hình CRT huỳnh quang xanh 1024×800" },
        { "nodeName": "ControlKnobs", "role": "handle", "description": "Núm xoay 3D CH1 VOLTS/DIV & TIME/DIV điều khiển trực tiếp bằng chuột" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Vỏ hợp kim sơn tĩnh điện xám, mặt nhôm in lụa & màn CRT", "status": "verified" },
      "referenceMass": { "value": 4200, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "frequency",
      "rangeMin": { "value": 20, "unit": "Hz", "status": "verified" },
      "rangeMax": { "value": 20000, "unit": "Hz", "status": "verified" },
      "leastCount": { "value": 0.01, "unit": "ms", "status": "verified" },
      "zeroOffsetSupported": true
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "readScale", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Dao động kí 3D nguyên bản TEK-LAB 2235 với núm xoay kéo bằng chuột, màn CRT nhấp giữ sóng đo T và đồng bộ tín hiệu qua Cáp BNC."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Âm Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-BNC-0001",
    "slug": "cap-bnc-ch1-input",
    "name": {
      "vi": "Cáp BNC → CH1 INPUT",
      "en": "Coaxial BNC Signal Cable (CH1 INPUT)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "electrical-equipment",
    "categoryIds": ["electrical-equipment"],
    "equipmentGroupG": "G07",
    "physicsFidelityLevel": "L3",
    "tags": [
      "cap-bnc",
      "day-tin-hieu",
      "ch1-input",
      "micro",
      "dao-dong-ki",
      "khtn-7",
      "am-hoc"
    ],
    "summary": "Dây cáp tín hiệu đồng trục vỏ đen chống nhiễu kèm đầu cắm XLR nối đuôi Micro thu âm và đầu giắc BNC bọc cổ xanh dương cắm vào cổng CH1 INPUT của Dao động kí. Tự động uốn cong linh hoạt theo vị trí Micro & Dao động kí và cho phép kéo đầu giắc để rút ra / cắm lại.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 7 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IV: Âm thanh",
      "lesson": "Bài 13: Độ to và độ cao của âm",
      "figureRef": "Hình 13.4 — Dây nối micro vào dao động kí",
      "standardFunction": "Truyền tín hiệu điện xoay chiều từ Micro thu âm sang cổng CH1 INPUT của Dao động kí.",
      "usageGuidelines": "Đặt Cáp BNC → CH1 INPUT lên bàn khi đã có Micro thu âm và Dao động kí để tự nối dây, hoặc giữ chuột kéo đầu giắc xanh/lục để rút ra và cắm lại.",
      "safetyNote": "Đảm bảo đầu giắc BNC cắm chặt vào cổng CH1 INPUT trước khi đo."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/acoustic-bnc-cable@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "acoustic-bnc-cable",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.22, "height": 0.024, "depth": 0.14 },
      "dimensions": {
        "height": { "value": 24, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 220, "unit": "mm", "status": "verified" },
        "depth": { "value": 140, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1450,
      "materialCount": 4,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm dây cáp tín hiệu đồng trục" },
        { "nodeName": "BncCableScopePlug", "role": "handle", "description": "Đầu giắc BNC xanh cắm vào cổng CH1 INPUT" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Cáp đồng trục lõi đồng bọc PVC đen & đầu giắc BNC mạ niken", "status": "verified" },
      "referenceMass": { "value": 95, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "showDimensions", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Cáp BNC đồng trục tự động định tuyến 60FPS giữa Micro thu âm và Dao động kí, hỗ trợ kéo rút/cắm lại bằng chuột."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Âm Học THCS",
      "authorRole": "Giáo viên KHTN 7",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-WDB-0001",
    "slug": "khoi-go-12x6x3-cm",
    "name": {
      "vi": "Khối gỗ (12×6×3 cm)",
      "en": "Timber Friction Block (12×6×3 cm)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "force-measurement",
    "categoryIds": ["force-measurement", "solid-specimens"],
    "equipmentGroupG": "G08",
    "physicsFidelityLevel": "L3",
    "tags": [
      "khoi-go",
      "ma-sat-truot",
      "co-hoc",
      "luc-ma-sat",
      "khtn-6",
      "khtn-8"
    ],
    "summary": "Khối gỗ tự nhiên vát cạnh kèm móc khoen đồng thau ở đầu (chú thích kích thước: 12 × 6 × 3 cm · diện tích đáy 72 cm² / mặt cạnh 36 cm²). Nhấp chuột để lật 90° đổi mặt tiếp xúc, kéo nhanh để đẩy trượt khảo sát lực ma sát trượt.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IX: Lực",
      "lesson": "Bài 44: Lực ma sát",
      "figureRef": "Hình 44.3 — Khối gỗ thí nghiệm ma sát trượt",
      "standardFunction": "Khảo sát lực ma sát trượt trên mặt phẳng nằm ngang với 2 diện tích tiếp xúc khác nhau.",
      "usageGuidelines": "Nhấp trực tiếp vào khối gỗ để lật 90° giữa mặt rộng (12×6 cm) và mặt hẹp (12×3 cm); kéo trượt nhanh trên mặt bàn để so sánh quãng đường trượt.",
      "safetyNote": "Chú thích kích thước chuẩn: Dài 12 cm · Rộng 6 cm · Cao 3 cm."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/friction-wood-block@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "friction-wood-block",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.128, "height": 0.03, "depth": 0.06 },
      "dimensions": {
        "height": { "value": 30, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 120, "unit": "mm", "status": "verified" },
        "depth": { "value": 60, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2400,
      "materialCount": 2,
      "namedNodes": [
        { "nodeName": "WoodBlockRoot", "role": "root", "description": "Khối gỗ thí nghiệm 12×6×3 cm" },
        { "nodeName": "BrassEyeletHook", "role": "handle", "description": "Móc khoen đồng thau kéo lực kế" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Gỗ thông tự nhiên vát cạnh & Móc khoen đồng thau", "status": "verified" },
      "referenceMass": { "value": 160, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "force",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "weighObject", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Giữ nguyên 100% đồ họa khối gỗ vát cạnh & móc đồng từ dungcu.git; kích thước hiển thị dưới dạng chú thích."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Cơ Học THCS",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-RRC-0001",
    "slug": "xe-mo-hinh",
    "name": {
      "vi": "Xe mô hình",
      "en": "Model Car (1:20)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "force-measurement",
    "categoryIds": ["force-measurement", "solid-specimens"],
    "equipmentGroupG": "G08",
    "physicsFidelityLevel": "L3",
    "tags": [
      "xe-mo-hinh",
      "xe-lan",
      "ma-sat-lan",
      "day-cot",
      "co-hoc",
      "khtn-6"
    ],
    "summary": "Xe mô hình chạy cót tỉ lệ 1:20 (chú thích kích thước: 27 × 10 × 8 cm · 4 bánh cao su lăn êm · 4 cửa mở được). Kéo đẩy trực tiếp để xe lăn, kéo lùi thẳng để lên dây cót, nhấp để mở/đóng cửa hoặc dùng phím mũi tên / WASD để lái.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương IX: Lực",
      "lesson": "Bài 44: Lực ma sát",
      "figureRef": "Thí nghiệm so sánh ma sát lăn và ma sát trượt",
      "standardFunction": "Minh họa chuyển động lăn có lực ma sát lăn nhỏ hơn rất nhiều so với ma sát trượt của khối gỗ.",
      "usageGuidelines": "Kéo di chuyển tự do trên bàn, đẩy nhanh tới/lùi để xe lăn theo quán tính, kéo lùi thẳng về sau rồi thả để chạy dây cót, nhấp mở/đóng 4 cửa hoặc dùng phím W/A/S/D (mũi tên) để lái.",
      "safetyNote": "Chú thích kích thước chuẩn: Dài 27 cm · Rộng 10 cm · Cao 8 cm · Tỉ lệ 1:20."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/rolls-royce-phantom@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "rolls-royce-phantom",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.27, "height": 0.08, "depth": 0.1 },
      "dimensions": {
        "height": { "value": 80, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 270, "unit": "mm", "status": "verified" },
        "depth": { "value": 100, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 14800,
      "materialCount": 12,
      "namedNodes": [
        { "nodeName": "RollsRoycePhantomRoot", "role": "root", "description": "Xe mô hình tỉ lệ 1:20" },
        { "nodeName": "FrontRightDoor", "role": "handle", "description": "Hệ 4 cửa mở đối xứng" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Hợp kim kẽm sơn bóng 3 lớp, Chi tiết mạ Chrome & Lốp cao su", "status": "verified" },
      "referenceMass": { "value": 700, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "force",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Giữ nguyên 100% đồ họa xe mô hình từ dungcu.git; điều khiển trực tiếp bằng chuột & bàn phím."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Cơ Học THCS",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-RBL-0001",
    "slug": "can-roberval-200g",
    "name": {
      "vi": "Cân Roberval (200g)",
      "en": "Roberval Two-Pan Precision Balance (200g, 0.2g Rider)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "mass-measurement",
    "categoryIds": ["mass-measurement", "measuring-instrument"],
    "equipmentGroupG": "G02",
    "physicsFidelityLevel": "L3",
    "tags": [
      "can-roberval",
      "can-hai-dia",
      "con-ma",
      "khoi-luong",
      "200g",
      "khtn-6"
    ],
    "summary": "Cân Roberval hai đĩa giới hạn đo 200 g, cơ cấu hình bình hành giữ hai đĩa luôn nằm ngang, bảng chia độ cánh quạt -5..0..+5, kim chỉ đầu đỏ và thanh chia Con mã 0–5 g (ĐCNN 0,2 g). Kéo Con mã trượt trực tiếp bằng chuột và đặt vật mẫu / quả cân lên hai đĩa.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6 — Kết nối tri thức với cuộc sống",
      "chapter": "Chương I: Các phép đo",
      "lesson": "Bài 5: Đo khối lượng",
      "figureRef": "Hình 5.2 — Cân Rô-béc-van (Roberval) thí nghiệm",
      "standardFunction": "Đo chính xác khối lượng vật rắn bằng phương pháp so sánh với bộ quả cân chuẩn và con mã trượt 0–5 g.",
      "usageGuidelines": "Kéo vật cần cân đặt lên đĩa trái, kéo từng quả nặng từ Hộp quả nặng thả lên đĩa phải rồi kéo Con mã màu xanh dọc thanh thước 0–5 g đến khi kim dừng ở vạch 0.",
      "safetyNote": "Không đặt vật có khối lượng vượt quá giới hạn đo 200 g."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/roberval-balance@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "roberval-balance",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.28, "height": 0.14, "depth": 0.12 },
      "dimensions": {
        "height": { "value": 140, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 280, "unit": "mm", "status": "verified" },
        "depth": { "value": 120, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 6800,
      "materialCount": 8,
      "namedNodes": [
        { "nodeName": "RobervalBalanceRoot", "role": "root", "description": "Thân cân Roberval 200g" },
        { "nodeName": "scale_marks", "role": "scale_marks", "description": "Bảng chia độ quạt và thanh con mã 0–5 g" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Khung gang sơn tĩnh điện xanh xám, Đĩa inox 304 & Thước đồng thau", "status": "verified" },
      "referenceMass": { "value": 1150, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "mass",
      "rangeMin": { "value": 0, "unit": "g", "status": "verified" },
      "rangeMax": { "value": 200, "unit": "g", "status": "verified" },
      "leastCount": { "value": 0.2, "unit": "g", "status": "verified" },
      "zeroOffsetSupported": true
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "weighObject", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "readScale", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed",
      "reviewerNotes": "Giữ nguyên 100% mô hình cân Roberval, cơ cấu hình bình hành & dao động tắt dần bậc 2 từ can.git."
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Đo Lường KHTN",
      "authorRole": "Giáo viên KHTN 6",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-ERS-0001",
    "slug": "cuc-tay-18-4g",
    "name": {
      "vi": "Cục tẩy",
      "en": "Rubber Eraser Specimen (18.4g)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "solid-specimens",
    "categoryIds": ["solid-specimens", "mass-measurement"],
    "equipmentGroupG": "G02",
    "physicsFidelityLevel": "L3",
    "tags": ["cuc-tay", "vat-mau", "can-roberval", "khoi-luong", "khtn-6"],
    "summary": "Vật mẫu cục tẩy cao su bọc vỏ giấy in sắc nét có khối lượng chuẩn 18,4 g. Kéo thả lên đĩa trái Cân Roberval (200g) hoặc đĩa Cân điện tử để thực hành đo khối lượng.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/roberval-eraser@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "roberval-eraser",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.024, "height": 0.009, "depth": 0.014 },
      "dimensions": {
        "height": { "value": 9, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 24, "unit": "mm", "status": "verified" },
        "depth": { "value": 14, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 240,
      "materialCount": 2,
      "namedNodes": [
        { "nodeName": "roberval_eraser_wrapper", "role": "root", "description": "Cục tẩy mẫu 18.4g" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Cao su tổng hợp & Bọc giấy in", "status": "verified" },
      "referenceMass": { "value": 18.4, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "weighObject", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Đo Lường KHTN",
      "authorRole": "Giáo viên KHTN 6",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CHK-0001",
    "slug": "hop-phan-hada-42-6g",
    "name": {
      "vi": "Hộp phấn",
      "en": "HADA 10-Stick White Chalk Box (42.6g)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "solid-specimens",
    "categoryIds": ["solid-specimens", "mass-measurement"],
    "equipmentGroupG": "G02",
    "physicsFidelityLevel": "L3",
    "tags": ["hop-phan", "phan-hada", "vat-mau", "can-roberval", "khoi-luong", "khtn-6"],
    "summary": "Hộp phấn viết bảng HADA trắng 10 viên (8 × 5 × 2 cm) có cửa sổ khoét thấy các viên phấn trắng bên trong, khối lượng chuẩn 42,6 g. Kéo thả lên đĩa Cân Roberval (200g) hoặc Cân điện tử.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/roberval-chalk-box@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "roberval-chalk-box",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.05, "height": 0.02, "depth": 0.08 },
      "dimensions": {
        "height": { "value": 20, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 50, "unit": "mm", "status": "verified" },
        "depth": { "value": 80, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 980,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "roberval_chalk_box_wrapper", "role": "root", "description": "Hộp phấn HADA 42.6g" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Hộp bìa cứng in HADA & Phấn CaCO₃ trắng không bụi", "status": "verified" },
      "referenceMass": { "value": 42.6, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "weighObject", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Đo Lường KHTN",
      "authorRole": "Giáo viên KHTN 6",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-SMW-0001",
    "slug": "khoi-go-mau-65g",
    "name": {
      "vi": "Khối gỗ",
      "en": "Small Calibration Wood Block (65.0g)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "solid-specimens",
    "categoryIds": ["solid-specimens", "mass-measurement"],
    "equipmentGroupG": "G02",
    "physicsFidelityLevel": "L3",
    "tags": ["khoi-go", "vat-mau", "can-roberval", "khoi-luong", "khtn-6"],
    "summary": "Khối gỗ thí nghiệm nhỏ vát cạnh gắn khoen đồng phía trên, khối lượng chuẩn 65,0 g. Kéo thả lên đĩa Cân Roberval (200g) hoặc Cân điện tử.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/roberval-wood-block@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "roberval-wood-block",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.023, "height": 0.022, "depth": 0.02 },
      "dimensions": {
        "height": { "value": 22, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 23, "unit": "mm", "status": "verified" },
        "depth": { "value": 20, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 680,
      "materialCount": 2,
      "namedNodes": [
        { "nodeName": "roberval_wood_block_wrapper", "role": "root", "description": "Khối gỗ chuẩn 65.0g" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Gỗ cứng tự nhiên & Khoen đồng thau", "status": "verified" },
      "referenceMass": { "value": 65.0, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "weighObject", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Đo Lường KHTN",
      "authorRole": "Giáo viên KHTN 6",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-MYS-0001",
    "slug": "vat-bi-an-roberval",
    "name": {
      "vi": "Vật bí ẩn",
      "en": "Mystery Calibration Weight (? g)"
    },
    "kind": "specimen",
    "subject": "physics",
    "category": "solid-specimens",
    "categoryIds": ["solid-specimens", "mass-measurement"],
    "equipmentGroupG": "G02",
    "physicsFidelityLevel": "L3",
    "tags": ["vat-bi-an", "thuc-hanh-can", "can-roberval", "khoi-luong", "khtn-6"],
    "summary": "Quả nặng kim loại màu đồng sẫm khắc dấu '?' có khối lượng bí ẩn (bội số 0,2 g trong khoảng 12–188 g). Kéo đặt lên đĩa trái Cân Roberval (200g), cân bằng bằng quả cân chuẩn & con mã rồi nhập kết quả để kiểm tra.",
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/roberval-mystery-weight@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "roberval-mystery-weight",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.024, "height": 0.024, "depth": 0.024 },
      "dimensions": {
        "height": { "value": 24, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 24, "unit": "mm", "status": "verified" },
        "depth": { "value": 24, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1180,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "roberval_mystery_weight_wrapper", "role": "root", "description": "Quả nặng bí ẩn khắc dấu ?" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Hợp kim đồng đen & Vòng cổ đồng thau", "status": "verified" },
      "referenceMass": { "value": 63.4, "unit": "g", "status": "reported" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "mass",
      "zeroOffsetSupported": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "translatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "rotatable", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" },
      { "id": "weighObject", "state": "implemented", "behaviorModuleId": "bhv-core-spatial" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Đo Lường KHTN",
      "authorRole": "Giáo viên KHTN 6",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-29",
      "updatedAt": "2026-11-29",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-OPL-0001",
    "slug": "optical-beam-lamp-fig-15-3",
    "name": {
      "vi": "Đèn chiếu tạo chùm sáng song song, hội tụ, phân kì (Hình 15.3 SGK KHTN 7)",
      "en": "Optical Beam Lamp — Parallel, Converging & Diverging Beams (Fig 15.3)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment", "electrical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": [
      "den-chieu-quang-hoc",
      "chum-sang-song-song",
      "chum-sang-hoi-tu",
      "chum-sang-phan-ki",
      "thau-kinh-hoi-tu",
      "hinh-15-3",
      "khtn-7",
      "quang-hoc"
    ],
    "summary": "Đèn chiếu quang học KHTN 7 vỏ nhôm xanh phay xước kèm thấu kính hội tụ (f = 4 cm), nút trượt đỏ thay đổi khoảng cách bóng đèn LED (d = 2,2–7,2 cm) có khớp nam châm tại tiêu điểm F, đế đứng có vòng chia độ Vernier, bàn quang học chia lưới 1 cm, bộ nguồn thí nghiệm 6V/12V DC có công tắc nguồn 3D bấm trực tiếp, chế độ nhìn thấu vỏ đèn và chùm tia sáng thể tích GLSL.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 7 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương V — Ánh sáng",
      "lesson": "Bài 15: Ánh sáng, tia sáng",
      "figureRef": "Hình 15.3",
      "figureLabel": "Các loại chùm sáng: a) Chùm sáng song song; b) Chùm sáng hội tụ; c) Chùm sáng phân kì",
      "standardFunction": "Tạo trực quan 3 loại chùm sáng chuẩn (song song khi d = f, hội tụ khi d > f, phân kì khi d < f) bằng cách trượt vị trí nguồn sáng LED dọc trục quang học.",
      "usageGuidelines": "1. Bấm công tắc đỏ trên bộ nguồn 12V DC để bật/tắt đèn. 2. Kéo nút trượt màu đỏ trên thân đèn (hoặc chọn nút a/b/c bên dưới) để dịch chuyển bóng LED qua tiêu điểm F = 4 cm. 3. Bật 'Nhìn thấu vỏ đèn' để quan sát cấu tạo bên trong và tiêu điểm F.",
      "safetyNote": "Sử dụng nguồn điện một chiều an toàn 12V DC, không nhìn trực tiếp vào thấu kính ở khoảng cách quá gần khi đèn đang sáng."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/optical-beam-lamp@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "optical-beam-lamp",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.62, "height": 0.12, "depth": 0.29 },
      "dimensions": {
        "height": { "value": 115, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 616, "unit": "mm", "status": "verified" },
        "depth": { "value": 286, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 9800,
      "materialCount": 16,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bàn quang học có lưới chia 1 cm" },
        { "nodeName": "body", "role": "body", "description": "Ống đèn nhôm xanh Anodized có rãnh trượt, khe tản nhiệt và thấu kính hội tụ f = 4 cm" },
        { "nodeName": "handle", "role": "handle", "description": "Nút trượt đỏ có khía kéo trực tiếp dọc trục quang học và công tắc nguồn 12V DC" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Nhôm Anodized xanh phay xước, Thấu kính thủy tinh quang học BK7 (n = 1.52), Đế thép sơn tĩnh điện đen", "status": "verified" },
      "referenceMass": { "value": 1680, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "length",
      "rangeMin": { "value": 2.2, "unit": "cm", "status": "verified" },
      "rangeMax": { "value": 7.2, "unit": "cm", "status": "verified" },
      "leastCount": { "value": 0.1, "unit": "cm", "status": "verified" },
      "zeroOffsetSupported": false,
      "calibrationMethod": "Thấu kính hội tụ chuẩn tiêu cự f = 4.0 cm"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-11-30",
      "updatedAt": "2026-11-30",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DYN-1N",
    "slug": "spring-dynamometer-stb-1n",
    "name": {
      "vi": "Lực kế lò xo STB 1 N (ĐCNN 0,02 N)",
      "en": "STB Spring Dynamometer 1 N (0.02 N)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "force-measurement",
    "categoryIds": ["force-measurement", "measuring-instrument"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L4",
    "tags": [
      "luc-ke-lo-xo",
      "luc-ke-stb",
      "luc-ke-1n",
      "dinh-luat-hooke",
      "do-luc",
      "khtn-6"
    ],
    "summary": "Lực kế lò xo ống trụ STB giới hạn đo 1 N, độ chia nhỏ nhất 0,02 N, vỏ Acrylic trong suốt, lõi nhựa vàng STB có rãnh quan sát lò xo xoắn thép 3D và kim chỉ thị đỏ. Có thể đặt trên bàn, kéo lên móc Giá đỡ lực kế và kéo móc Inox dưới để đo lực chính xác.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 6 / Vật lí 10 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương IX — Lực",
      "lesson": "Bài 42: Biến dạng của lò xo & Đo lực bằng lực kế lò xo",
      "figureRef": "Hình 42.2a",
      "figureLabel": "Lực kế lò xo ống trụ 1 N (GHĐ 1 N, ĐCNN 0,02 N)",
      "standardFunction": "Đo các lực nhỏ với độ nhạy cao (GHĐ 1 N, ĐCNN 0,02 N).",
      "usageGuidelines": "1. Đặt lên bàn hoặc kéo treo lên khuyên của Giá đỡ lực kế. 2. Kéo móc Inox phía dưới dọc thân lực kế và đọc số chỉ tại vạch đỏ.",
      "safetyNote": "Không kéo vượt quá giới hạn đo 1 N để tránh làm mất tính đàn hồi của lò xo."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/spring-dynamometer-stb-1n@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "spring-dynamometer-stb-1n",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.024, "height": 0.23, "depth": 0.022 },
      "dimensions": {
        "height": { "value": 230, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 24, "unit": "mm", "status": "verified" },
        "depth": { "value": 22, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3400,
      "materialCount": 8,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Gốc tọa độ lực kế lò xo STB 1 N" },
        { "nodeName": "body", "role": "body", "description": "Ống nhựa Acrylic trong suốt và lõi nhựa vàng STB" },
        { "nodeName": "scale_display", "role": "scale_display", "description": "Mặt chia độ 0–1 N (ĐCNN 0,02 N) kèm kim chỉ thị đỏ" },
        { "nodeName": "handle", "role": "handle", "description": "Khuyên treo trên và móc tải Inox phía dưới" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Ống nhựa Acrylic trong suốt, Lõi ABS vàng STB, Lò xo thép đàn hồi, Móc Inox", "status": "verified" },
      "capacity": { "value": 1.0, "unit": "N", "status": "verified" },
      "referenceMass": { "value": 65, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "force",
      "rangeMin": { "value": 0, "unit": "N", "status": "verified" },
      "rangeMax": { "value": 1, "unit": "N", "status": "verified" },
      "leastCount": { "value": 0.02, "unit": "N", "status": "verified" },
      "zeroOffsetSupported": true,
      "calibrationMethod": "Hiệu chuẩn theo định luật Hooke (F = k·Δl), GHĐ 1 N"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Cơ Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DYN-2V5N",
    "slug": "spring-dynamometer-stb-2-5n",
    "name": {
      "vi": "Lực kế lò xo STB 2,5 N (ĐCNN 0,05 N)",
      "en": "STB Spring Dynamometer 2.5 N (0.05 N)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "force-measurement",
    "categoryIds": ["force-measurement", "measuring-instrument"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L4",
    "tags": [
      "luc-ke-lo-xo",
      "luc-ke-stb",
      "luc-ke-2-5n",
      "dinh-luat-hooke",
      "do-luc",
      "khtn-6"
    ],
    "summary": "Lực kế lò xo ống trụ STB giới hạn đo 2,5 N, độ chia nhỏ nhất 0,05 N, vỏ Acrylic trong suốt, lõi nhựa vàng STB có lò xo xoắn thép 3D và kim chỉ thị đỏ. Treo dễ dàng lên Giá đỡ lực kế và kéo móc Inox để đo lực.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 6 / Vật lí 10 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương IX — Lực",
      "lesson": "Bài 42: Biến dạng của lò xo & Đo lực bằng lực kế lò xo",
      "figureRef": "Hình 42.2b",
      "figureLabel": "Lực kế lò xo ống trụ 2,5 N (GHĐ 2,5 N, ĐCNN 0,05 N)",
      "standardFunction": "Đo lực kéo/trọng lượng tầm trung đến 2,5 N với ĐCNN 0,05 N.",
      "usageGuidelines": "1. Đặt trên bàn hoặc kéo treo lên khuyên của Giá đỡ lực kế. 2. Kéo móc Inox phía dưới dọc thân lực kế và đọc số chỉ tại vạch đỏ.",
      "safetyNote": "Không kéo vượt quá giới hạn đo 2,5 N để tránh làm hỏng độ đàn hồi của lò xo."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/spring-dynamometer-stb-2-5n@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "spring-dynamometer-stb-2-5n",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.024, "height": 0.23, "depth": 0.022 },
      "dimensions": {
        "height": { "value": 230, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 24, "unit": "mm", "status": "verified" },
        "depth": { "value": 22, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3400,
      "materialCount": 8,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Gốc tọa độ lực kế lò xo STB 2,5 N" },
        { "nodeName": "body", "role": "body", "description": "Ống nhựa Acrylic trong suốt và lõi nhựa vàng STB" },
        { "nodeName": "scale_display", "role": "scale_display", "description": "Mặt chia độ 0–2,5 N (ĐCNN 0,05 N) kèm kim chỉ thị đỏ" },
        { "nodeName": "handle", "role": "handle", "description": "Khuyên treo trên và móc tải Inox phía dưới" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Ống nhựa Acrylic trong suốt, Lõi ABS vàng STB, Lò xo thép đàn hồi, Móc Inox", "status": "verified" },
      "capacity": { "value": 2.5, "unit": "N", "status": "verified" },
      "referenceMass": { "value": 68, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "force",
      "rangeMin": { "value": 0, "unit": "N", "status": "verified" },
      "rangeMax": { "value": 2.5, "unit": "N", "status": "verified" },
      "leastCount": { "value": 0.05, "unit": "N", "status": "verified" },
      "zeroOffsetSupported": true,
      "calibrationMethod": "Hiệu chuẩn theo định luật Hooke (F = k·Δl), GHĐ 2,5 N"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Cơ Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DYN-5N",
    "slug": "spring-dynamometer-stb-5n",
    "name": {
      "vi": "Lực kế lò xo STB 5 N (ĐCNN 0,1 N)",
      "en": "STB Spring Dynamometer 5 N (0.1 N)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "force-measurement",
    "categoryIds": ["force-measurement", "measuring-instrument"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L4",
    "tags": [
      "luc-ke-lo-xo",
      "luc-ke-stb",
      "luc-ke-5n",
      "dinh-luat-hooke",
      "do-luc",
      "khtn-6"
    ],
    "summary": "Lực kế lò xo ống trụ STB giới hạn đo 5 N, độ chia nhỏ nhất 0,1 N, vỏ Acrylic trong suốt, lõi nhựa vàng STB có lò xo xoắn thép 3D và kim chỉ thị đỏ. Treo dễ dàng lên Giá đỡ lực kế và kéo móc Inox để đo lực đến 5 N.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 6 / Vật lí 10 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương IX — Lực",
      "lesson": "Bài 42: Biến dạng của lò xo & Đo lực bằng lực kế lò xo",
      "figureRef": "Hình 42.2c",
      "figureLabel": "Lực kế lò xo ống trụ 5 N (GHĐ 5 N, ĐCNN 0,1 N)",
      "standardFunction": "Đo lực kéo và trọng lượng vật lớn hơn đến 5 N với ĐCNN 0,1 N.",
      "usageGuidelines": "1. Đặt trên bàn hoặc kéo treo lên khuyên của Giá đỡ lực kế. 2. Kéo móc Inox phía dưới dọc thân lực kế và đọc số chỉ tại vạch đỏ.",
      "safetyNote": "Không kéo vượt quá giới hạn đo 5 N để tránh làm mất tính đàn hồi của lò xo."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/spring-dynamometer-stb-5n@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "spring-dynamometer-stb-5n",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.024, "height": 0.23, "depth": 0.022 },
      "dimensions": {
        "height": { "value": 230, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 24, "unit": "mm", "status": "verified" },
        "depth": { "value": 22, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3400,
      "materialCount": 8,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Gốc tọa độ lực kế lò xo STB 5 N" },
        { "nodeName": "body", "role": "body", "description": "Ống nhựa Acrylic trong suốt và lõi nhựa vàng STB" },
        { "nodeName": "scale_display", "role": "scale_display", "description": "Mặt chia độ 0–5 N (ĐCNN 0,1 N) kèm kim chỉ thị đỏ" },
        { "nodeName": "handle", "role": "handle", "description": "Khuyên treo trên và móc tải Inox phía dưới" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Ống nhựa Acrylic trong suốt, Lõi ABS vàng STB, Lò xo thép đàn hồi, Móc Inox", "status": "verified" },
      "capacity": { "value": 5.0, "unit": "N", "status": "verified" },
      "referenceMass": { "value": 72, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "force",
      "rangeMin": { "value": 0, "unit": "N", "status": "verified" },
      "rangeMax": { "value": 5, "unit": "N", "status": "verified" },
      "leastCount": { "value": 0.1, "unit": "N", "status": "verified" },
      "zeroOffsetSupported": true,
      "calibrationMethod": "Hiệu chuẩn theo định luật Hooke (F = k·Δl), GHĐ 5 N"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Cơ Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-DYN-STAND",
    "slug": "spring-dynamometer-stb-stand",
    "name": {
      "vi": "Giá đỡ hỗ trợ lực kế (3 móc treo)",
      "en": "3-Hook Support Stand for Spring Dynamometers"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "support-hardware",
    "categoryIds": ["support-hardware", "force-measurement"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L4",
    "tags": [
      "gia-do-luc-ke",
      "gia-do-thi-nghiem",
      "moc-treo-luc-ke",
      "luc-ke-stb",
      "khtn-6"
    ],
    "summary": "Giá đỡ thí nghiệm sơn tĩnh điện đen có đế chữ nhật nặng giữ thăng bằng, trụ đứng, khớp nối con bọ 2 vít vặn và thanh ngang Inox tích hợp 3 khuyên treo phát sáng định vị. Cho phép kéo các lực kế lò xo rời (1N, 2.5N, 5N) lại gần để treo thẳng đứng và thực hành đo lực.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 6 / Vật lí 10 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương IX — Lực",
      "lesson": "Bài 42: Biến dạng của lò xo & Đo lực bằng lực kế lò xo",
      "figureRef": "Hình 42.2d",
      "figureLabel": "Giá đỡ thí nghiệm 3 khuyên treo hỗ trợ lực kế lò xo",
      "standardFunction": "Giữ cố định và treo thẳng đứng tối đa 3 lực kế lò xo (1N, 2.5N, 5N) trong thí nghiệm đo lực và định luật Hooke.",
      "usageGuidelines": "1. Đặt Giá đỡ lực kế lên mặt bàn. 2. Kéo Lực kế 1N, 2,5N hoặc 5N lại gần 1 trong 3 khuyên treo phát sáng trên thanh ngang để tự động bắt khớp và dao động tắt dần.",
      "safetyNote": "Đặt giá đỡ trên mặt bàn phẳng trước khi treo nhiều lực kế."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/spring-dynamometer-stb-stand@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "spring-dynamometer-stb-stand",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.32, "height": 0.45, "depth": 0.20 },
      "dimensions": {
        "height": { "value": 448, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 320, "unit": "mm", "status": "verified" },
        "depth": { "value": 200, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 4200,
      "materialCount": 5,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy đế giá đỡ lực kế" },
        { "nodeName": "body", "role": "body", "description": "Đế gang chữ nhật, trụ đứng sơn tĩnh điện và thanh ngang 3 khuyên treo" },
        { "nodeName": "handle", "role": "handle", "description": "Khớp nối con bọ và 3 khuyên móc Inox trên thanh ngang" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thép sơn tĩnh điện đen mờ, Đế gang nặng, Khớp nối và khuyên treo Inox", "status": "verified" },
      "referenceMass": { "value": 1150, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Cơ Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-LSR-3BEAM",
    "slug": "laser-3beam-source",
    "name": {
      "vi": "Đèn Laser 3 tia (3 công tắc đỏ độc lập)",
      "en": "3-Beam Optical Laser Source (Independent Switches)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": ["laser-3-tia", "nguon-sang", "quang-hinh", "cong-tac-do", "khtn-9"],
    "summary": "Hộp đèn Laser 3 tia vỏ nhựa ABS trắng bo tròn có 3 vòi phát song song, 3 công tắc gạt đỏ bật/tắt độc lập (TIA 1, TIA 2, TIA 3) và vòng chia độ xoay 360°. Mặc định khi đặt ra bàn đèn ở trạng thái tắt; người dùng bấm trực tiếp công tắc đỏ để bật tia và kéo di chuyển/xoay trực tiếp trên mặt bàn.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương II — Ánh sáng",
      "lesson": "Bài 4, 5, 8: Lăng kính & Thấu kính",
      "figureRef": "Hình 4.4 & Hình 5.8",
      "figureLabel": "Nguồn phát 1–3 tia laser song song",
      "standardFunction": "Phát 1 đến 3 tia laser đỏ song song có thể bật/tắt độc lập bằng 3 công tắc đỏ trên thân hộp.",
      "usageGuidelines": "1. Khi mới đưa ra bàn, đèn đang tắt. Bấm trực tiếp 3 công tắc đỏ trên thân đèn (hoặc bảng điều khiển) để bật Tia 1, Tia 2, Tia 3. 2. Kéo thân đèn để di chuyển; kéo vòng chia độ 360° xung quanh để xoay hướng chiếu.",
      "safetyNote": "Không nhìn trực tiếp vào khe phát tia laser 650 nm."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/laser-3beam-source@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "laser-3beam-source",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.12, "height": 0.025, "depth": 0.08 },
      "dimensions": {
        "height": { "value": 24, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 115, "unit": "mm", "status": "verified" },
        "depth": { "value": 74, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2600,
      "materialCount": 8,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy hộp đèn Laser 3 tia đặt trực tiếp trên mặt bàn" },
        { "nodeName": "body", "role": "body", "description": "Thân hộp nhựa ABS trắng & 3 nòng phát tia laser" },
        { "nodeName": "handle", "role": "handle", "description": "3 công tắc bấm đỏ (TIA 1/2/3) và vòng chia độ xoay 360°" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Nhựa ABS trắng kỹ thuật, Diode Laser 650 nm", "status": "verified" },
      "referenceMass": { "value": 280, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "refraction-angle",
      "rangeMin": { "value": 0, "unit": "°", "status": "verified" },
      "rangeMax": { "value": 360, "unit": "°", "status": "verified" },
      "leastCount": { "value": 1, "unit": "°", "status": "verified" },
      "zeroOffsetSupported": false,
      "calibrationMethod": "Chùm 3 tia laser đỏ song song cách đều"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-OPT-PRISM",
    "slug": "optic-prism-60",
    "name": {
      "vi": "Lăng kính tam giác đều (A = 60°)",
      "en": "Equilateral Optical Glass Prism (60°)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": ["lang-kinh", "khuc-xa", "tan-sac-anh-sang", "phan-xa-toan-phan", "hinh-4-4", "khtn-9"],
    "summary": "Khối lăng kính thủy tinh pha lê tam giác đều góc chiết quang A = 60° đặt trực tiếp trên mặt bàn, hỗ trợ kéo di chuyển, xoay 360°, thay đổi chiết suất n (1.33–2.00), bật tán sắc ánh sáng trắng và đo góc tới i₁, góc ló i₂, góc lệch D.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương II — Ánh sáng",
      "lesson": "Bài 5 & 6: Lăng kính & Tán sắc ánh sáng",
      "figureRef": "Hình 4.4",
      "figureLabel": "Khúc xạ & Tán sắc qua lăng kính 60°",
      "standardFunction": "Làm lệch tia sáng về phía đáy lăng kính, khảo sát phản xạ toàn phần và tán sắc ánh sáng trắng.",
      "usageGuidelines": "Đặt trước Đèn Laser 3 tia, bật công tắc đỏ trên đèn để quan sát đường truyền tia sáng. Kéo vòng chia độ xung quanh để xoay 360°."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/optic-prism-60@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "optic-prism-60",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.13, "height": 0.02, "depth": 0.12 },
      "dimensions": {
        "height": { "value": 18, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 130, "unit": "mm", "status": "verified" },
        "depth": { "value": 115, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 900,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy khối lăng kính thủy tinh pha lê" },
        { "nodeName": "body", "role": "lens_element", "description": "Khối lăng kính tam giác đều góc A = 60°" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh quang học pha lê (n = 1.33–2.00)", "status": "verified" },
      "referenceMass": { "value": 240, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "refraction-angle",
      "rangeMin": { "value": 0, "unit": "°", "status": "verified" },
      "rangeMax": { "value": 360, "unit": "°", "status": "verified" },
      "leastCount": { "value": 1, "unit": "°", "status": "verified" },
      "zeroOffsetSupported": false,
      "calibrationMethod": "Định luật khúc xạ Snell n₁ sin i = n₂ sin r"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-OPT-CONV",
    "slug": "optic-lens-converging",
    "name": {
      "vi": "Thấu kính hội tụ (2 mặt lồi)",
      "en": "Biconvex Converging Glass Lens"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": ["thau-kinh-hoi-tu", "tieu-diem", "quang-tam-o", "hinh-5-8", "khtn-9"],
    "summary": "Bản mỏng thấu kính hội tụ (hai mặt lồi) bằng thủy tinh pha lê trong suốt có khắc vạch trục chính và quang tâm O, tự động hội tụ chùm tia laser song song tại tiêu điểm thật F' và hiển thị trục chính Δ, F, F'.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương II — Ánh sáng",
      "lesson": "Bài 8: Thấu kính",
      "figureRef": "Hình 5.8",
      "figureLabel": "Thấu kính hội tụ — Hội tụ chùm sáng song song tại F'",
      "standardFunction": "Biến đổi chùm tia tới song song thành chùm tia ló hội tụ tại tiêu điểm ảnh F'; tia qua quang tâm O truyền thẳng.",
      "usageGuidelines": "Đặt trước Đèn Laser 3 tia, bật công tắc đỏ trên đèn để quan sát chùm tia hội tụ tại F'. Kéo vòng 360° để khảo sát tia xiên góc."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/optic-lens-converging@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "optic-lens-converging",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.04, "height": 0.02, "depth": 0.14 },
      "dimensions": {
        "height": { "value": 18, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 140, "unit": "mm", "status": "verified" },
        "depth": { "value": 34, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1100,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bản thấu kính hội tụ" },
        { "nodeName": "body", "role": "lens_element", "description": "Thấu kính 2 mặt lồi thủy tinh pha lê & quang tâm O" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh quang học pha lê (n = 1.33–2.00)", "status": "verified" },
      "referenceMass": { "value": 160, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "focal-length",
      "rangeMin": { "value": 5, "unit": "cm", "status": "verified" },
      "rangeMax": { "value": 30, "unit": "cm", "status": "verified" },
      "leastCount": { "value": 0.1, "unit": "cm", "status": "verified" },
      "zeroOffsetSupported": false,
      "calibrationMethod": "Công thức thấu kính dày theo chiết suất n"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-OPT-DIV",
    "slug": "optic-lens-diverging",
    "name": {
      "vi": "Thấu kính phân kì (2 mặt lõm)",
      "en": "Biconcave Diverging Glass Lens"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": ["thau-kinh-phan-ki", "tieu-diem-ao", "quang-tam-o", "khtn-9"],
    "summary": "Bản mỏng thấu kính phân kì (hai mặt lõm) bằng thủy tinh pha lê trong suốt, làm loe rộng chùm tia laser song song và tự động vẽ đường kéo dài nét đứt hồng cắt nhau tại tiêu điểm ảo F'.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương II — Ánh sáng",
      "lesson": "Bài 8: Thấu kính",
      "figureRef": "Hình 5.10",
      "figureLabel": "Thấu kính phân kì — Đường kéo dài cắt tại F' ảo",
      "standardFunction": "Biến đổi chùm tia tới song song thành chùm tia ló phân kì có đường kéo dài gặp nhau tại tiêu điểm ảo F'.",
      "usageGuidelines": "Đặt trước Đèn Laser 3 tia, bật công tắc đỏ để quan sát chùm tia loe rộng cùng tia kéo dài ảo nét đứt."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/optic-lens-diverging@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "optic-lens-diverging",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.045, "height": 0.02, "depth": 0.14 },
      "dimensions": {
        "height": { "value": 18, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 140, "unit": "mm", "status": "verified" },
        "depth": { "value": 42, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1100,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bản thấu kính phân kì" },
        { "nodeName": "body", "role": "lens_element", "description": "Thấu kính 2 mặt lõm thủy tinh pha lê & quang tâm O" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh quang học pha lê (n = 1.33–2.00)", "status": "verified" },
      "referenceMass": { "value": 165, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "focal-length",
      "rangeMin": { "value": -30, "unit": "cm", "status": "verified" },
      "rangeMax": { "value": -5, "unit": "cm", "status": "verified" },
      "leastCount": { "value": 0.1, "unit": "cm", "status": "verified" },
      "zeroOffsetSupported": false,
      "calibrationMethod": "Công thức thấu kính dày theo chiết suất n"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-OPT-PCONV",
    "slug": "optic-lens-plano-convex",
    "name": {
      "vi": "Thấu kính phẳng – lồi (Bán trụ lồi)",
      "en": "Plano-Convex Glass Lens Block"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": ["ban-tru-loi", "thau-kinh-phang-loi", "hoi-tu", "khtn-9"],
    "summary": "Khối thấu kính thủy tinh một mặt phẳng và một mặt lồi (bán trụ lồi), hoạt động như thấu kính hội tụ, hỗ trợ di chuyển, xoay 360° để thử nghiệm đảo chiều mặt phẳng/mặt lồi trước chùm tia laser.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương II — Ánh sáng",
      "lesson": "Bài 8: Thấu kính rìa mỏng",
      "figureRef": "Bài 8 SGK",
      "figureLabel": "Thấu kính phẳng – lồi (hội tụ)",
      "standardFunction": "Hội tụ chùm tia sáng song song tại tiêu điểm F' và khảo sát khúc xạ qua mặt phẳng / mặt cầu lồi.",
      "usageGuidelines": "Đặt trước Đèn Laser 3 tia, bật công tắc đỏ trên đèn và xoay 180° để so sánh chiều mặt phẳng và mặt lồi."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/optic-lens-plano-convex@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "optic-lens-plano-convex",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.04, "height": 0.02, "depth": 0.14 },
      "dimensions": {
        "height": { "value": 18, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 140, "unit": "mm", "status": "verified" },
        "depth": { "value": 34, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1000,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bản thấu kính phẳng-lồi" },
        { "nodeName": "body", "role": "lens_element", "description": "Bản thủy tinh một mặt phẳng một mặt lồi" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh quang học pha lê (n = 1.33–2.00)", "status": "verified" },
      "referenceMass": { "value": 155, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "focal-length",
      "rangeMin": { "value": 7, "unit": "cm", "status": "verified" },
      "rangeMax": { "value": 30, "unit": "cm", "status": "verified" },
      "leastCount": { "value": 0.1, "unit": "cm", "status": "verified" },
      "zeroOffsetSupported": false,
      "calibrationMethod": "Công thức thấu kính phẳng-lồi"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-OPT-PCONC",
    "slug": "optic-lens-plano-concave",
    "name": {
      "vi": "Thấu kính phẳng – lõm (Bán trụ lõm)",
      "en": "Plano-Concave Glass Lens Block"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": ["ban-tru-lom", "thau-kinh-phang-lom", "phan-ki", "khtn-9"],
    "summary": "Khối thấu kính thủy tinh một mặt phẳng và một mặt lõm (bán trụ lõm), hoạt động như thấu kính phân kì, làm loe rộng chùm tia sáng song song và hiển thị đường kéo dài ảo qua tiêu điểm F'.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương II — Ánh sáng",
      "lesson": "Bài 8: Thấu kính rìa dày",
      "figureRef": "Bài 8 SGK",
      "figureLabel": "Thấu kính phẳng – lõm (phân kì)",
      "standardFunction": "Làm phân kì chùm tia sáng song song với đường kéo dài nét đứt hội tụ tại tiêu điểm ảo F'.",
      "usageGuidelines": "Đặt trước Đèn Laser 3 tia, bật công tắc đỏ trên đèn để quan sát chùm tia phân kì và tia kéo dài ảo."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/optic-lens-plano-concave@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "optic-lens-plano-concave",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.045, "height": 0.02, "depth": 0.14 },
      "dimensions": {
        "height": { "value": 18, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 140, "unit": "mm", "status": "verified" },
        "depth": { "value": 42, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1000,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bản thấu kính phẳng-lõm" },
        { "nodeName": "body", "role": "lens_element", "description": "Bản thủy tinh một mặt phẳng một mặt lõm" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh quang học pha lê (n = 1.33–2.00)", "status": "verified" },
      "referenceMass": { "value": 160, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "focal-length",
      "rangeMin": { "value": -30, "unit": "cm", "status": "verified" },
      "rangeMax": { "value": -7, "unit": "cm", "status": "verified" },
      "leastCount": { "value": 0.1, "unit": "cm", "status": "verified" },
      "zeroOffsetSupported": false,
      "calibrationMethod": "Công thức thấu kính phẳng-lõm"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "readScale", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-RACK-0001",
    "slug": "test-tube-rack-6",
    "name": {
      "vi": "Giá để ống nghiệm bằng gỗ (6 lỗ · 6 cọc úp)",
      "en": "6-Slot Wooden Test Tube Rack"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": [
      "chemical-apparatus",
      "laboratory-glassware"
    ],
    "tags": [
      "giá ống nghiệm",
      "ống nghiệm",
      "6 lỗ",
      "6 cọc úp",
      "khtn"
    ],
    "summary": "Giá gỗ tự nhiên 240 × 70 × 85 mm có 6 lỗ cắm Ø 21 mm và 6 cọc úp 60 mm kèm 4 ống nghiệm thủy tinh 15 cm để cắm dựng thẳng đứng hoặc úp ráo nước.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6–9",
      "chapter": "Mở đầu — Dụng cụ thí nghiệm hóa học",
      "lesson": "Giới thiệu dụng cụ cơ bản trong phòng thí nghiệm",
      "figureRef": "Giá để ống nghiệm gỗ",
      "standardFunction": "Giữ cố định các ống nghiệm thủy tinh thẳng đứng khi tiến hành phản ứng và úp ngược lên cọc gỗ để làm khô.",
      "usageGuidelines": "Kéo từng ống nghiệm để cắm vào 6 lỗ Ø 21 mm hoặc úp ngược lên 6 cọc gỗ 60 mm; kéo khung giá gỗ để di dời trên bàn.",
      "safetyNote": "Đặt giá trên mặt bàn phẳng trước khi cắm ống nghiệm; không để ống nghiệm thò quá cao dễ va quẹt."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/test-tube-rack-6@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "test-tube-rack-6",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.24,
        "height": 0.155,
        "depth": 0.07
      },
      "dimensions": {
        "height": { "value": 155, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 240, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 2400,
      "materialCount": 4,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy giá gỗ để ống nghiệm" },
        { "nodeName": "body", "role": "body", "description": "Khung giá gỗ 6 lỗ Ø 21 mm & 6 cọc úp 60 mm" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Gỗ tự nhiên phủ sơn mờ & Thủy tinh borosilicate", "status": "verified" },
      "referenceMass": { "value": 210, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CLAMP-0001",
    "slug": "wooden-test-tube-clamp",
    "name": {
      "vi": "Kẹp ống nghiệm bằng gỗ",
      "en": "Wooden Test Tube Clamp"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": [
      "chemical-apparatus",
      "thermal-equipment"
    ],
    "tags": [
      "kẹp gỗ",
      "kẹp ống nghiệm",
      "1/3 miệng ống",
      "khtn"
    ],
    "summary": "Kẹp gỗ có lò xo đàn hồi dùng để kẹp giữ ống nghiệm ở vị trí chuẩn 1/3 tính từ miệng ống khi đun nóng hoặc thao tác hóa chất.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6–9",
      "chapter": "Quy tắc an toàn & Thao tác thí nghiệm",
      "lesson": "Cách kẹp và đun nóng hóa chất trong ống nghiệm",
      "figureRef": "Kẹp ống nghiệm bằng gỗ",
      "standardFunction": "Giữ ống nghiệm an toàn tránh bỏng nhiệt và tránh ăn mòn hóa chất vào tay.",
      "usageGuidelines": "Nhấp giữ chuột kéo kẹp gỗ lại gần ống nghiệm đang dựng đứng trên giá để kẹp tự động vào đúng vị trí 1/3 tính từ miệng ống.",
      "safetyNote": "Luôn kẹp tại 1/3 chiều dài tính từ miệng ống; không kẹp sát đáy để tránh cháy gỗ khi đun."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/wooden-test-tube-clamp@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "wooden-test-tube-clamp",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.175,
        "height": 0.024,
        "depth": 0.044
      },
      "dimensions": {
        "height": { "value": 24, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 175, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 960,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm kẹp gỗ đặt trên bàn" },
        { "nodeName": "body", "role": "body", "description": "Hai má kẹp gỗ và vòng lò xo thép" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Gỗ cứng cách nhiệt & Lò xo thép đàn hồi", "status": "verified" },
      "referenceMass": { "value": 32, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-WGL-0001",
    "slug": "watch-glass-dish",
    "name": {
      "vi": "Đĩa thủy tinh (Mặt kính đồng hồ)",
      "en": "Watch Glass Dish"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "laboratory-glassware",
    "categoryIds": [
      "laboratory-glassware",
      "chemical-apparatus"
    ],
    "tags": [
      "đĩa thủy tinh",
      "mặt kính đồng hồ",
      "chất rắn",
      "tinh thể",
      "khtn"
    ],
    "summary": "Đĩa thủy tinh lõm trong suốt (mặt kính đồng hồ) dùng để đựng một lượng nhỏ chất rắn, tinh thể khi cân hoặc quan sát.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6–9",
      "chapter": "Dụng cụ thí nghiệm hóa học",
      "lesson": "Giới thiệu dụng cụ đựng và cân hóa chất rắn",
      "figureRef": "Đĩa thủy tinh (Mặt kính đồng hồ)",
      "standardFunction": "Đựng mẫu chất rắn, tinh thể khi cân trên cân điện tử hoặc che đậy miệng cốc thủy tinh.",
      "usageGuidelines": "Đặt đĩa lên cân, nhấn TARE để trừ bì rồi bật rắc tinh thể hoặc đặt mẫu rắn lên lòng đĩa để quan sát.",
      "safetyNote": "Không đun nóng trực tiếp đĩa thủy tinh trên ngọn lửa đèn cồn."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/watch-glass-dish@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "watch-glass-dish",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.105,
        "height": 0.02,
        "depth": 0.105
      },
      "dimensions": {
        "height": { "value": 20, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 105, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1280,
      "materialCount": 2,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy đĩa thủy tinh" },
        { "nodeName": "body", "role": "body", "description": "Mặt kính đồng hồ thủy tinh trong suốt" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh trong suốt (n = 1.50)", "status": "verified" },
      "referenceMass": { "value": 28, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-ROD-0001",
    "slug": "glass-stirring-rod",
    "name": {
      "vi": "Đũa thủy tinh (20 cm)",
      "en": "Glass Stirring Rod (20 cm)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "laboratory-glassware",
    "categoryIds": [
      "laboratory-glassware",
      "chemical-apparatus"
    ],
    "tags": [
      "đũa thủy tinh",
      "khuấy dung dịch",
      "hòa tan",
      "20 cm",
      "khtn"
    ],
    "summary": "Đũa thủy tinh đặc dài 20 cm hai đầu bo tròn dùng để đưa vào cốc/bình thí nghiệm khuấy trộn dung dịch hòa tan nhanh hơn.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6–9",
      "chapter": "Dụng cụ thí nghiệm hóa học",
      "lesson": "Kỹ thuật khuấy trộn và dẫn dòng chất lỏng",
      "figureRef": "Đũa thủy tinh",
      "standardFunction": "Khuấy đều dung dịch trong cốc, bình tam giác, bát sứ hoặc dẫn dòng khi rót chất lỏng.",
      "usageGuidelines": "Nhấp giữ chuột kéo đũa thủy tinh lại gần các cốc/bình thí nghiệm trên bàn để đũa tự đưa vào lòng cốc, rồi di chuột qua lại để khuấy dung dịch bên trong.",
      "safetyNote": "Khuấy nhẹ nhàng tránh để đầu đũa va đập mạnh vào thành thủy tinh mỏng."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/glass-stirring-rod@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "glass-stirring-rod",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.2,
        "height": 0.008,
        "depth": 0.012
      },
      "dimensions": {
        "height": { "value": 8, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 200, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 420,
      "materialCount": 2,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đũa thủy tinh đặt trên bàn" },
        { "nodeName": "body", "role": "body", "description": "Thân đũa thủy tinh 20 cm hai đầu bo tròn" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh borosilicate đặc, hai đầu bo tròn", "status": "verified" },
      "referenceMass": { "value": 14, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-EVAP-0001",
    "slug": "evaporating-porcelain-dish",
    "name": {
      "vi": "Bát sứ tráng men có mỏ rót",
      "en": "Glazed Porcelain Dish with Spout"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": [
      "chemical-apparatus",
      "laboratory-glassware",
      "thermal-equipment"
    ],
    "tags": [
      "bát sứ",
      "cô cạn",
      "có mỏ rót",
      "chịu nhiệt",
      "khtn"
    ],
    "summary": "Bát sứ trắng tráng men bóng có mỏ rót liền thành và đế vòng không tráng men, dùng để đựng, trộn hóa chất hoặc đặt lên đèn cồn cô đặc dung dịch.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 6–9",
      "chapter": "Dụng cụ thí nghiệm hóa học",
      "lesson": "Cô đặc dung dịch và phản ứng nhiệt trong bát sứ",
      "figureRef": "Bát sứ có mỏ rót",
      "standardFunction": "Đựng và cô cạn dung dịch hoặc phối trộn hóa chất chịu nhiệt độ cao.",
      "usageGuidelines": "Rót dung dịch từ cốc hoặc vòi nước vào bát sứ, dùng đũa thủy tinh khuấy đều, đặt lên cân điện tử hoặc đặt lên giá đèn cồn khi cần đun nóng.",
      "safetyNote": "Không cầm trực tiếp bát sứ vừa đun nóng bằng tay trần; sử dụng găng/kẹp cách nhiệt."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/evaporating-porcelain-dish@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "evaporating-porcelain-dish",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.106,
        "height": 0.036,
        "depth": 0.106
      },
      "dimensions": {
        "height": { "value": 36, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 106, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 3650,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy bát sứ" },
        { "nodeName": "body", "role": "body", "description": "Thân bát sứ trắng tráng men liền mỏ rót" },
        { "nodeName": "pouring_lip", "role": "body", "description": "Mỏ rót chất lỏng liền thành bát sứ" },
        { "nodeName": "liquid_surface", "role": "liquid_surface", "description": "Lớp dung dịch trong lòng bát sứ" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Sứ trắng tráng men chịu nhiệt 1100 °C", "status": "verified" },
      "capacity": { "value": 60, "unit": "ml", "status": "verified" },
      "referenceMass": { "value": 85, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" },
      { "id": "weighObject", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-01",
      "updatedAt": "2026-12-01",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-TRQ-0001",
    "slug": "gia-do-thi-nghiem-momen-luc",
    "name": {
      "vi": "Giá đỡ (thí nghiệm momen lực)",
      "en": "Moment of Force Stand & Perforated Beam"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "force-measurement",
    "categoryIds": [
      "force-measurement",
      "support-hardware"
    ],
    "tags": [
      "mômen lực",
      "giá đỡ",
      "thanh nhựa có lỗ",
      "trục quay O",
      "hình 18.1",
      "khtn 8"
    ],
    "summary": "Giá đỡ thí nghiệm bằng gang sơn tĩnh điện kèm trục quay O và thanh nhựa 17 lỗ cách đều (đánh dấu A, B, O, C theo Hình 18.1 SGK KHTN 8), tích hợp mô phỏng lực P, cánh tay đòn d và mômen lực M = F·d.",
    "textbookRef": {
      "bookTitle": "SGK Khoa học tự nhiên 8",
      "chapter": "Chương IV: Tác dụng làm quay của lực",
      "lesson": "Bài 18: Tác dụng làm quay của lực. Mômen lực",
      "figureRef": "Hình 18.1 SGK KHTN 8",
      "standardFunction": "Làm giá đỡ trục quay O cố định cho thanh nhựa đục lỗ cân bằng ngang để khảo sát chiều quay và mômen lực M = F·d.",
      "usageGuidelines": "Đặt giá đỡ lên bàn thí nghiệm, treo các quả nặng từ Hộp quả nặng (có móc treo) vào các lỗ A, B, O, C hoặc L8..R8 và quan sát trạng thái cân bằng hay chiều quay.",
      "safetyNote": "Đặt đế giá đỡ trên mặt phẳng ổn định; tháo bớt quả nặng trước khi di chuyển giá đỡ."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/moment-torque-stand@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "moment-torque-stand",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": {
        "width": 0.65,
        "height": 0.44,
        "depth": 0.21
      },
      "dimensions": {
        "height": { "value": 440, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 650, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 7800,
      "materialCount": 7,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm đáy đế gang chữ nhật của giá đỡ" },
        { "nodeName": "LaboratoryStand_P02", "role": "body", "description": "Đế gang và trụ thép đứng kèm cổ đỡ trục" },
        { "nodeName": "PerforatedPlasticBeam_P01", "role": "scale_marks", "description": "Thanh nhựa trắng 17 lỗ cách đều kèm nhãn A, B, O, C" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Đế gang đúc sơn tĩnh điện, trụ thép mạ crôm, thanh nhựa ABS cứng", "status": "verified" },
      "referenceMass": { "value": 850, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": true,
      "measuredQuantity": "force"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lý & KHTN",
      "authorRole": "Giáo viên Vật lý",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-02",
      "updatedAt": "2026-12-02",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-GBS-0001",
    "slug": "chau-thuy-tinh-lon-500ml",
    "name": {
      "vi": "Chậu thủy tinh lớn (500 mL)",
      "en": "Large Glass Basin (500 mL)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "glass",
    "tags": ["chau-thuy-tinh", "glass-basin", "chau-nuoc", "hoa-chat", "natri-nuoc"],
    "summary": "Chậu/bát thủy tinh borosilicate rộng, nông, đáy phẳng, Ø ~20–25 cm, chứa ~500 mL nước (mực nước ~3–4 cm), không vòi rót (đúng video 1). Dùng cho thí nghiệm Natri tác dụng với nước (2Na + 2H₂O → 2NaOH + H₂↑) — mẩu natri nổi, chạy trên mặt nước trong chậu. Dùng lại cho mọi thí nghiệm cần chậu nước (thu khí qua nước, làm nguội, ngâm rửa, bể nước đá sau này).",
    "textbookRef": {
      "bookTitle": "KHTN 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Kim loại",
      "lesson": "Bài 18: Tính chất chung của kim loại — Thí nghiệm 4: Natri tác dụng với nước",
      "standardFunction": "Chứa nước để thả mẩu natri và quan sát phản ứng (nổi, chạy, nóng chảy, bắt lửa, khói trắng).",
      "usageGuidelines": "Đặt vững trên mặt bàn, đổ nước máy 500 mL (mực nước ~3–4 cm). Đứng xa ra khi thả mẩu natri to; không cúi mặt sát chậu khi phản ứng đang chạy.",
      "safetyNote": "Dung dịch sau phản ứng là NaOH nóng, ăn mòn — thu vào bình chứa chất thải, không đổ bừa ra bàn hay vào bồn rửa."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/glass-basin@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "glass-basin",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.23, "height": 0.09, "depth": 0.23 },
      "dimensions": {
        "height": { "value": 90, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 230, "unit": "mm", "status": "verified" },
        "depth": { "value": 230, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 900,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Chậu thủy tinh borosilicate rộng, nông, đáy phẳng" },
        { "nodeName": "basin_water", "role": "liquid_surface", "description": "Nước trong chậu (mực nước theo lượng đã đổ)" },
        { "nodeName": "sodium_ball", "role": "body", "description": "Viên natri nóng chảy chạy trên mặt nước (hiện khi phản ứng)" },
        { "nodeName": "flame", "role": "body", "description": "Ngọn lửa vàng cam của H₂ đang cháy (mẩu vừa/to)" },
        { "nodeName": "smoke", "role": "body", "description": "Khói/hơi trắng bốc lên (mẩu to)" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh borosilicate", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "Chậu thủy tinh PTN Ø 230 mm"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-PD-0001",
    "slug": "dia-petri-thuy-tinh",
    "name": {
      "vi": "Đĩa Petri thủy tinh",
      "en": "Glass Petri Dish"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "glass",
    "tags": ["dia-petri", "petri-dish", "dia-thuy-tinh", "hoa-chat", "natri-nuoc"],
    "summary": "Đĩa thủy tinh borosilicate nông, có nắp đậy lỏng (nắp hơi lớn hơn đáy), 2 cỡ trong một bộ: đĩa lớn Ø ~15 cm (đĩa phản ứng, chứa ~20 mL nước — video 2) và đĩa nhỏ Ø ~9 cm (đựng các mẩu natri khô trước khi thả + đặt khối natri để cắt — video 1). Dùng cho thí nghiệm Natri tác dụng với nước (chế độ B: đĩa Petri + phenolphthalein, chuẩn SGK). Dùng lại cho mọi thao tác đựng mẫu, đậy cốc/bình, nuôi cấy, làm bay hơi sau này.",
    "textbookRef": {
      "bookTitle": "KHTN 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Kim loại",
      "lesson": "Bài 18: Tính chất chung của kim loại — Thí nghiệm 4: Natri tác dụng với nước (phiên bản đĩa Petri + phenolphthalein)",
      "standardFunction": "Đĩa lớn chứa ~20 mL nước + phenolphthalein để thả mẩu natri và xem vệt hồng lan theo mẩu đang chạy; đĩa nhỏ đựng mẩu natri khô và làm mặt cắt natri.",
      "usageGuidelines": "Đĩa lớn: thêm ~20 mL nước bằng bình tia, nhỏ 2–3 giọt phenolphthalein rồi thả mẩu natri nhỏ (0,1–0,2 g). Đĩa nhỏ: đặt khối natri lên đĩa, nhấn giữ dao và kéo để cắt — vị trí cắt quyết định kích thước mẩu.",
      "safetyNote": "Đĩa Petri nông, mở — không thả natri vào đĩa có nắp đậy kín. Dung dịch sau phản ứng là NaOH, thu vào bình chứa chất thải."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/petri-dish@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "petri-dish",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.15, "height": 0.025, "depth": 0.15 },
      "dimensions": {
        "height": { "value": 25, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 150, "unit": "mm", "status": "verified" },
        "depth": { "value": 150, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 800,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đĩa Petri thủy tinh lớn Ø 15 cm, có nắp đậy lỏng" },
        { "nodeName": "dish_water", "role": "liquid_surface", "description": "Nước trong đĩa Petri (~20 mL)" },
        { "nodeName": "small_dish", "role": "body", "description": "Đĩa Petri nhỏ Ø 9 cm đựng mẩu natri khô / khối natri để cắt" },
        { "nodeName": "sodium_block", "role": "body", "description": "Khối natri trên đĩa nhỏ (mặt ngoài xỉn, mặt cắt mới trắng bạc)" },
        { "nodeName": "sodium_ball", "role": "body", "description": "Viên natri nóng chảy chạy trên mặt nước trong đĩa (hiện khi phản ứng)" },
        { "nodeName": "pink_trail", "role": "body", "description": "Vệt hồng phenolphthalein lan theo mẩu natri đang chạy" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh borosilicate", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "Đĩa Petri PTN 150 mm / 90 mm"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-03",
      "updatedAt": "2026-12-03",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-CRD-0001",
    "slug": "dia-ket-tinh-thuy-tinh-1000ml",
    "name": {
      "vi": "Đĩa kết tinh thủy tinh borosilicate 1000 mL (có mỏ rót)",
      "en": "Borosilicate Glass Crystallizing Dish 1000 mL (with Spout)"
    },
    "kind": "equipment",
    "subject": "chemistry",
    "category": "chemical-apparatus",
    "categoryIds": ["chemical-apparatus"],
    "equipmentGroupG": "G03",
    "physicsFidelityLevel": "L3",
    "materialCategory": "borosilicate-glass",
    "tags": ["dia-ket-tinh", "crystallizing-dish", "dia-thuy-tinh", "hoa-chat", "dot-chay", "bot-nhom"],
    "summary": "Đĩa thủy tinh borosilicate trong suốt, thành cao, đáy phẳng dày, có mỏ rót, Ø ~190 mm × cao ~100 mm, dung tích 1000 mL — làm theo mẫu đĩa kết tinh thủy tinh borosilicate trên eBay 318039796937 (Tran chốt 18:08 +07 03/12/2026). Đĩa là nơi đốt bột nhôm: đốt lửa trong đĩa bằng đèn cồn rồi dùng kẹp gắp rắc từng nhúm bột vào lửa; sau khi cháy xong đĩa còn bột trắng Al₂O₃, đĩa rất nóng — đợi nguội hẳn (4 s) mới được chạm vào hay dọn dẹp.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 9 — Kết nối tri thức với cuộc sống",
      "chapter": "Kim loại",
      "lesson": "Bài 18: Tính chất chung của kim loại — Bột nhôm cháy trong không khí (đĩa là dụng cụ chứa lửa và sản phẩm Al₂O₃)",
      "standardFunction": "Chứa ngọn lửa mồi (đốt bằng đèn cồn) và bột nhôm đang cháy; giữ sản phẩm bột trắng Al₂O₃ sau khi cháy. Thủy tinh borosilicate chịu nhiệt, chịu sốc nhiệt tốt hơn thủy tinh thường.",
      "usageGuidelines": "Đặt đĩa lên mặt bàn, đốt lửa trong đĩa bằng đèn cồn rồi rắc từng nhúm bột nhôm vào lửa. Sau khi cháy xong, đĩa còn nóng — đợi đèn báo \"Đã nguội\" (4 s) rồi mới chạm vào hay dọn dẹp. Không đổ nước lên đĩa đang nóng (sốc nhiệt nứt vỡ).",
      "safetyNote": "Đĩa thủy tinh nóng trông vẫn trong suốt như lúc nguội nên rất dễ chủ quan — chạm vào đĩa vừa cháy xong gây bỏng nặng. Lượng bột ≥ 5 g bị chặn đỏ (lửa bùng mạnh, đĩa có thể nứt vỡ do sốc nhiệt)."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/crystallizing-dish@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "crystallizing-dish",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.19, "height": 0.1, "depth": 0.19 },
      "dimensions": {
        "height": { "value": 100, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 190, "unit": "mm", "status": "verified" },
        "depth": { "value": 190, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 1100,
      "materialCount": 3,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Đĩa kết tinh thủy tinh borosilicate 1000 mL" },
        { "nodeName": "spout", "role": "body", "description": "Mỏ rót trên vành đĩa" },
        { "nodeName": "dish_fire", "role": "body", "description": "Ngọn lửa trong đĩa (đốt bằng đèn cồn)" },
        { "nodeName": "powder_pile", "role": "body", "description": "Bột nhôm đã rắc vào đĩa (chưa cháy)" },
        { "nodeName": "al2o3_powder", "role": "body", "description": "Bột trắng Al₂O₃ còn lại sau khi cháy" },
        { "nodeName": "burn_flame", "role": "body", "description": "Ngọn lửa vàng cam + tia lửa trắng khi bột nhôm đang cháy" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Thủy tinh borosilicate 3.3 (chịu nhiệt)", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "zeroOffsetSupported": false,
      "referenceStandard": "Đĩa kết tinh thủy tinh borosilicate 1000 mL (eBay 318039796937)"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Hóa học & KHTN",
      "authorRole": "Giáo viên KHTN",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-04",
      "updatedAt": "2026-12-04",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  },
  {
    "assetId": "OL3D-EQP-NWB-0001",
    "slug": "bo-den-chum-sang-hep-rong",
    "name": {
      "vi": "Bộ đèn tạo chùm sáng hẹp – rộng (3 khe & giấy A3 · Hình 15.2–15.4)",
      "en": "Ray Box & Slit Plates Optics Kit (Narrow, Parallel, Divergent & Convergent Beams)"
    },
    "kind": "equipment",
    "subject": "physics",
    "category": "optical-equipment",
    "categoryIds": ["optical-equipment"],
    "equipmentGroupG": "G05",
    "physicsFidelityLevel": "L4",
    "tags": [
      "chum-sang-hep",
      "chum-sang-song-song",
      "chum-sang-phan-ki",
      "chum-sang-hoi-tu",
      "tia-sang",
      "hop-den-ray-box",
      "tam-chan-khe-hep",
      "giay-a3",
      "hinh-15-2",
      "hinh-15-3",
      "hinh-15-4",
      "khtn-7",
      "quang-hoc"
    ],
    "summary": "Bộ thí nghiệm tạo chùm sáng hẹp song song và biểu diễn tia sáng (KHTN 7 Kết nối tri thức Hình 15.2–15.4): Hộp đèn tạo chùm sáng có phích cắm 2 chấu nối với ổ điện âm sàn 220V (chỉ sáng khi có điện và bật công tắc đỏ), vòng xoay góc ±45°, rãnh trượt trước lắp 3 tấm chắn khe (1 khe hẹp, 3 khe song song, khe phân kì/hội tụ) đặt trong khay 3 khe và tờ giấy trắng A3 thu vệt sáng cắt biên theo thời gian thực.",
    "textbookRef": {
      "bookTitle": "Khoa học tự nhiên 7 (Kết nối tri thức với cuộc sống)",
      "chapter": "Chương V — Ánh sáng",
      "lesson": "Bài 15: Ánh sáng, tia sáng",
      "figureRef": "Hình 15.2 – 15.4",
      "figureLabel": "Tạo chùm sáng hẹp song song, chùm phân kì, chùm hội tụ & Biểu diễn tia sáng trên mặt giấy trắng",
      "standardFunction": "Dùng hộp đèn chiếu qua các tấm chắn có khe (1 khe hẹp, 3 khe song song, phân kì/hội tụ) đi là là trên mặt giấy trắng A3 để quan sát đường truyền của chùm sáng và quy ước biểu diễn tia sáng bằng đường thẳng có mũi tên.",
      "usageGuidelines": "1. Bấm mở nắp ổ điện âm sàn SINOAMIGO ở gầm bàn rồi kéo hoặc bấm phích cắm 2 chấu của bộ đèn để cấp điện 220V. 2. Bấm công tắc đỏ trên nắp hộp đèn để bật nguồn sáng. 3. Bấm hoặc kéo từng tấm chắn khe từ khay đựng lắp khít vào rãnh trước hộp đèn, kéo hộp đèn dời vị trí hoặc xoay vòng xanh để đổi góc chiếu.",
      "safetyNote": "Đèn chỉ phát sáng khi đã cắm đúng phích 220V vào ổ điện có nguồn và bật công tắc đỏ; có thể tắt bớt đèn phòng Lab để quan sát vệt sáng rõ nét hơn."
    },
    "assetVersion": "1.0.0",
    "manifestSchemaVersion": "1.0.0",
    "moduleApiVersion": "1.0.0",
    "geometry": {
      "modelFormat": "PROCEDURAL_PBR",
      "modelUri": "procedural://openlab3d/narrow-wide-beam-kit@1.0.0",
      "modelFileVersion": "1.0.0",
      "proceduralArchetype": "narrow-wide-beam-kit",
      "upAxis": "Y",
      "anchor": "base-center",
      "boundingBoxM": { "width": 0.72, "height": 0.085, "depth": 0.56 },
      "dimensions": {
        "height": { "value": 85, "unit": "mm", "status": "verified" },
        "widthOrDiameter": { "value": 720, "unit": "mm", "status": "verified" },
        "depth": { "value": 560, "unit": "mm", "status": "verified" }
      },
      "triangleCount": 4200,
      "materialCount": 14,
      "namedNodes": [
        { "nodeName": "root", "role": "root", "description": "Tâm bộ thí nghiệm hộp đèn, khay 3 khe và giấy A3 trên mặt bàn" },
        { "nodeName": "RayBoxRoot", "role": "body", "description": "Hộp đèn tạo chùm sáng có công tắc đỏ, rãnh trượt khe và vòng xoay" },
        { "nodeName": "SlitStorageTray", "role": "handle", "description": "Khay 3 khe chứa tấm chắn 1 khe, 3 khe và phân kì/hội tụ" }
      ],
      "scaleValidation": "verified"
    },
    "scientificProperties": {
      "material": { "value": "Vỏ nhựa ABS/nhôm sơn tĩnh điện đen, gương phản xạ cầu parabol, thấu kính thủy tinh chuẩn trực, 3 tấm chắn khe PMMA, giấy trắng A3", "status": "verified" },
      "referenceMass": { "value": 680, "unit": "g", "status": "verified" }
    },
    "measurementMetadata": {
      "isMeasuringInstrument": false,
      "measuredQuantity": "none"
    },
    "capabilities": [
      { "id": "selectable", "state": "implemented" },
      { "id": "translatable", "state": "implemented" },
      { "id": "rotatable", "state": "implemented" }
    ],
    "behaviorIds": ["bhv-core-spatial"],
    "validation": {
      "assetReviewStatus": "published",
      "geometryStatus": "verified",
      "metrologyStatus": "verified",
      "behaviorStatus": "implemented",
      "safetyStatus": "reviewed"
    },
    "provenance": {
      "createdBy": "Tổ Vật lí & Quang Học KHTN",
      "authorRole": "Giáo viên Vật lí",
      "organization": "OpenLab Vietnam",
      "sourceType": "manufacturer-spec",
      "createdAt": "2026-12-06",
      "updatedAt": "2026-12-06",
      "license": "CC BY-NC-SA 4.0",
      "redistributionAllowed": true
    }
  }
];

export const MOCK_EQUIPMENT_KITS: EquipmentKit[] = [
  {
    "kitId": "OL3D-KIT-MOMENT-TORQUE-0001",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ thí nghiệm Mômen lực & Tác dụng làm quay của lực (Hình 18.1 SGK KHTN 8)",
      "en": "Moment of Force & Torque Experiment Kit (Fig 18.1 Grade 8)"
    },
    "subject": "physics",
    "purpose": "Khảo sát tác dụng làm quay của lực quanh trục quay O (Bài 18 SGK KHTN 8 — Hình 18.1): gồm Giá đỡ thí nghiệm mômen lực có thanh nhựa 17 lỗ (A, B, O, C) và Hộp quả nặng 6 × 100g có móc treo hai đầu.",
    "categoryIds": ["force-measurement", "support-hardware", "mass-measurement"],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      { "assetId": "OL3D-EQP-TRQ-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Giá đỡ trục quay O & Thanh nhựa 17 lỗ (A, B, O, C)", "optional": false }
    ]
  },
  {
    "kitId": "OL3D-KIT-CHEM-CU-AGNO3-NAOH",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ Hóa chất & Dụng cụ 3D: Cốc đong 100ml BOMEX, Lọ NaOH rắn, Lọ AgNO₃ 0,1M & Vòng Dây Đồng Cu (3,00g)",
      "en": "3D Chemistry Set: 100ml BOMEX Beaker, Solid NaOH, Amber AgNO₃ 0.1M & Pure Copper Wire Ring (3.00g)"
    },
    "subject": "chemistry",
    "purpose": "Khảo sát trực quan 3D cốc đong thí nghiệm thủy tinh 100ml BOMEX, cấu tạo lọ hóa chất Schott Duran 400ml (chứa chuẩn 300ml dung dịch AgNO₃ 0,1M), lọ NaOH rắn AR 500 g (hòa tan trong nước để làm dung dịch NaOH dùng cho phản ứng 2AgNO₃ + 2NaOH → Ag₂O↓ nâu đen), mẫu vòng dây đồng Cu nặng 3,00g (0,0469 mol) và thực hành các phản ứng hóa học đặc trưng.",
    "categoryIds": ["chemical-apparatus", "laboratory-glassware", "solid-specimens", "volume-measurement"],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      { "assetId": "OL3D-EQP-BKR-100", "assetVersion": "1.0.0", "quantity": 1, "role": "Cốc đong thí nghiệm thủy tinh 100 ml (BOMEX Low-Form Glass Beaker)", "optional": false },
      { "assetId": "OL3D-EQP-CHM-NAOH", "assetVersion": "1.0.0", "quantity": 1, "role": "Lọ NaOH rắn AR 500 g — hòa tan trong nước để làm dung dịch NaOH dùng cho phản ứng 2AgNO₃ + 2NaOH → Ag₂O↓ nâu đen (thay lọ NaOH lỏng 0,1M đã bỏ: học sinh tự điều chế NaOH)", "optional": false },
      { "assetId": "OL3D-EQP-CU-RING-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Mẫu vòng dây đồng nguyên chất Cu (m = 3,00 g • n = 0,0469 mol)", "optional": false },
      { "assetId": "OL3D-EQP-AGNO3-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Lọ thủy tinh nâu Schott Duran 400 ml chứa 300 ml dd AgNO₃ 0,1M", "optional": false }
    ]
  },
  {
    "kitId": "OL3D-KIT-PASCAL-0001",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ thí nghiệm Sự truyền áp suất chất lỏng & Máy nén thủy lực Pascal (Hình 16.3 SGK KHTN)",
      "en": "Pascal's Law & Hydraulic Press Experiment Kit (Fig 16.3)"
    },
    "subject": "physics",
    "purpose": "Khảo sát nguyên lý truyền áp suất trong lòng chất lỏng theo mọi phương (Định luật Pascal) và điều kiện cân bằng của máy nén thủy lực S₁ = 2·S₂: F₂ / F₁ = S₂ / S₁ = 1 / 2 (khi đặt 4 quả nặng bên nhánh S₁ thì cần 2 quả nặng bên nhánh S₂ để hai mặt chất lỏng trở về cùng vạch chuẩn h₀).",
    "categoryIds": ["force-measurement", "measuring-instrument", "solid-specimens"],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      { "assetId": "OL3D-EQP-PAS-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Bình thông nhau 2 nhánh S₁ = 2·S₂ kèm 2 Pit-tông thủy lực và 8 quả nặng trên khay", "optional": false },
      { "assetId": "OL3D-EQP-PWT-0001", "assetVersion": "1.0.0", "quantity": 4, "role": "Quả nặng chuẩn 100 g (P₀ = 1.0 N) rời để kéo thả lên đĩa Pit-tông (1) hoặc Pit-tông (2)", "optional": false }
    ]
  },
  {
    "kitId": "OL3D-KIT-THERMAL-ICE-0001",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ thí nghiệm Đun nóng chảy & Đun sôi Nước đá (Từng dụng cụ rời: Đèn cồn, Bình đựng, Nước đá, Kiềng lưới, Nhiệt kế, Đồng hồ)",
      "en": "Ice Melting & Boiling Phase-Change Modular Kit (Burner, Vessel, Ice Cubes, Tripod, Thermometer, Stopwatch)"
    },
    "subject": "physics",
    "purpose": "Khảo sát sự chuyển thể của nước đá từ rắn sang lỏng (nóng chảy ở 0°C) và từ lỏng sang hơi (sôi ở 100°C) bằng từng dụng cụ độc lập: cho Nước đá vào Bình đựng, đặt lên Kiềng 3 chân & Lưới tản nhiệt, đốt Đèn cồn bên dưới và cắm Nhiệt kế theo dõi.",
    "categoryIds": ["thermal-equipment", "laboratory-glassware", "measuring-instrument"],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      { "assetId": "OL3D-EQP-ALC-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Đèn cồn thủy tinh 150 ml (bật/tắt ngọn lửa đun nóng)", "optional": false },
      { "assetId": "OL3D-EQP-TRP-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Kiềng sắt 3 chân & Lưới tản nhiệt đặt trên đèn cồn", "optional": false },
      { "assetId": "OL3D-EQP-THV-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Bình thủy tinh chịu nhiệt 250 ml đựng nước đá và nước đun sôi", "optional": false },
      { "assetId": "OL3D-EQP-ICE-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Khay Nước đá viên (-10°C → 0°C) để kéo thả vào bình đựng", "optional": false },
      { "assetId": "OL3D-EQP-THM-0001", "assetVersion": "1.1.0", "quantity": 1, "role": "Nhiệt kế phòng thí nghiệm (-10°C → 110°C) cắm vào bình đo nhiệt độ", "optional": false },
      { "assetId": "OL3D-EQP-STW-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Đồng hồ bấm giây theo dõi thời gian nóng chảy và sôi", "optional": true }
    ]
  },
  {
    "kitId": "OL3D-KIT-DC-CIRCUIT-0001",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ dụng cụ Mạch điện một chiều nối tiếp 3D (Pin, Cầu dao K, Biến trở 20Ω, Đèn 126, Ampe kế & Vôn kế)",
      "en": "3D DC Series Circuit Lab Kit (Battery Holder, Switch K, 20Ω Rheostat, Bulb 126, Ammeter & Voltmeter)"
    },
    "subject": "physics",
    "purpose": "Thực hành lắp mạch điện một chiều, nối dây qua đúng từng cọc cắm (terminals), đo cường độ dòng điện bằng Ampe kế, đo hiệu điện thế bằng Vôn kế và kiểm chứng Định luật Ohm.",
    "categoryIds": ["electrical-equipment", "measuring-instrument"],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      { "assetId": "OL3D-EQP-DC-HOLDER-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Giá đỡ 2 Pin đại (4 cọc BAT1_POS, BAT1_NEG, BAT2_NEG, BAT2_POS)", "optional": false },
      { "assetId": "OL3D-EQP-DC-BAT-0001", "assetVersion": "1.0.0", "quantity": 2, "role": "Viên Pin đại Con Ó 1.5V lắp vào 2 khay", "optional": false },
      { "assetId": "OL3D-EQP-DC-SWITCH-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Cầu dao đơn K (SW_RED, SW_GREEN)", "optional": false },
      { "assetId": "OL3D-EQP-DC-RHEO-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Biến trở con chạy 20Ω (RHEO_IN, RHEO_COIL_END, RHEO_WIPER)", "optional": false },
      { "assetId": "OL3D-EQP-DC-AMM-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Ampe kế DC (AM_NEG, AM_06A, AM_3A)", "optional": false },
      { "assetId": "OL3D-EQP-DC-BULB-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Bóng đèn dây tóc 126 (R = 8.5Ω)", "optional": false },
      { "assetId": "OL3D-EQP-DC-VOLT-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Vôn kế DC (VM_NEG, VM_6V, VM_12V)", "optional": false },
      { "assetId": "OL3D-EQP-DC-FUSE-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Cầu chì 1A bảo vệ mạch (FUSE_IN, FUSE_OUT) — mắc nối tiếp vào mạch chính", "optional": true },
      { "assetId": "OL3D-EQP-DC-RES-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Điện trở cố định 4 vạch màu (RES_A, RES_B) — khảo sát Định luật Ohm", "optional": true }
    ]
  },
  {
    "kitId": "OL3D-KIT-OHM-LAW-0001",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ thí nghiệm Định luật Ohm (KHTN 9 — Thông tư 38/2021)",
      "en": "Ohm's Law Investigation Kit (KHTN 9)"
    },
    "subject": "physics",
    "purpose": "Khảo sát sự phụ thuộc của cường độ dòng điện I vào hiệu điện thế U và điện trở R với Công tắc K, Ampe kế, Điện trở mẫu (5Ω / 10Ω / 20Ω), Biến trở 20Ω và Vôn kế.",
    "categoryIds": ["electrical-equipment", "measuring-instrument"],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      { "assetId": "OL3D-EQP-DC-SWITCH-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Công tắc cầu dao K đóng/ngắt mạch chính (SW_RED, SW_GREEN)", "optional": false },
      { "assetId": "OL3D-EQP-DC-AMM-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Ampe kế mắc nối tiếp đo cường độ dòng điện I (A)", "optional": false },
      { "assetId": "OL3D-EQP-DC-RES-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Điện trở mẫu 4 vạch màu (5Ω, 10Ω, 20Ω)", "optional": false },
      { "assetId": "OL3D-EQP-DC-RHEO-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Biến trở con chạy 20Ω - 2A điều chỉnh điện trở mạch", "optional": false },
      { "assetId": "OL3D-EQP-DC-VOLT-0001", "assetVersion": "1.0.0", "quantity": 1, "role": "Vôn kế mắc song song hai đầu điện trở mẫu đo hiệu điện thế U (V)", "optional": false }
    ]
  },
  {
    "kitId": "OL3D-KIT-DENSITY-0001",
    "kitVersion": "1.1.0",
    "name": {
      "vi": "Bộ thí nghiệm đo khối lượng riêng của vật rắn",
      "en": "Solid Density Measurement Kit"
    },
    "subject": "physics",
    "purpose": "Xác định khối lượng riêng ρ = m / V của vật rắn hình học đều và không đều bằng cân điện tử, ống đong, bình tràn và thước cặp.",
    "categoryIds": [
      "mass-measurement",
      "volume-measurement",
      "solid-specimens",
      "length-measurement"
    ],
    "publicationStatus": "published",
    "verificationStatus": "partially-verified",
    "items": [
      {
        "assetId": "OL3D-EQP-BAL-0001",
        "assetVersion": "1.2.0",
        "quantity": 1,
        "role": "Đo khối lượng mẫu vật m (g)",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-CYL-0001",
        "assetVersion": "1.1.0",
        "quantity": 1,
        "role": "Đo thể tích nước dời chỗ V (ml = cm³)",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-OVF-0001",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Bình tràn cho mẫu vật lớn hơn miệng ống đong",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-BKR-0001",
        "assetVersion": "1.0.2",
        "quantity": 1,
        "role": "Chứa nước tiếp thêm hoặc hứng nước tràn",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-SLD-0001",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Mẫu vật rắn hình trụ nhôm",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-BLK-0001",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Mẫu vật rắn hình hộp đồng thau",
        "optional": true
      }
    ]
  },
  {
    "kitId": "OL3D-KIT-OPTICS-KHTN9",
    "kitVersion": "1.1.0",
    "name": {
      "vi": "Bộ thí nghiệm Quang học KHTN 9 (Khúc xạ, Phản xạ toàn phần, Lăng kính & Thấu kính)",
      "en": "Grade 9 Optics Complete Kit (Refraction, Prism, Lens & Magnifier)"
    },
    "subject": "physics",
    "purpose": "Thực hiện đầy đủ các thí nghiệm Chương II SGK KHTN 9 (Bài 5 đến Bài 10): Khúc xạ ánh sáng, Phản xạ toàn phần, Tán sắc qua lăng kính, Đo tiêu cự thấu kính hội tụ và Kính lúp.",
    "categoryIds": [
      "optical-equipment",
      "length-measurement"
    ],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      {
        "assetId": "OL3D-EQP-LSR-3BEAM",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Đèn Laser 3 tia (3 công tắc đỏ độc lập)",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-OPT-PRISM",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Lăng kính tam giác đều tạo quang phổ ánh sáng trắng (Bài 7)",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-OPT-0001",
        "assetVersion": "0.9.0",
        "quantity": 1,
        "role": "Thấu kính hội tụ f = 100 mm đo tiêu cự (Bài 8, 9)",
        "optional": false
      }
    ]
  },
  {
    "kitId": "OL3D-KIT-ELECTROMAG-KHTN9",
    "kitVersion": "1.1.0",
    "name": {
      "vi": "Bộ thí nghiệm Điện & Cảm ứng điện từ KHTN 9 (Bài 11, 12, 14)",
      "en": "Grade 9 Electricity & Electromagnetic Induction Kit"
    },
    "subject": "physics",
    "purpose": "Khảo sát Định luật Ohm, mạch điện nối tiếp/song song bằng Đồng hồ đo điện đa năng và thực hành Cảm ứng điện từ với Điện kế nhạy, Cuộn dây 2 đèn LED (Chương III & IV SGK KHTN 9).",
    "categoryIds": [
      "electrical-equipment"
    ],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      {
        "assetId": "OL3D-EQP-GLV-0001",
        "assetVersion": "1.1.0",
        "quantity": 1,
        "role": "Điện kế vạch 0 ở giữa phát hiện dòng cảm ứng (Hình 1.4, Bài 14)",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-COIL-0001",
        "assetVersion": "1.1.0",
        "quantity": 1,
        "role": "Cuộn dây dẫn kín có 2 đèn LED & Nam châm (Hình 1.6, Bài 14)",
        "optional": false
      }
    ]
  },
  {
    "kitId": "OL3D-KIT-CHEM-KHTN9",
    "kitVersion": "1.1.0",
    "name": {
      "vi": "Bộ dụng cụ Hoá học KHTN 9 (Chất & Sự biến đổi chất: Bát sứ, Phễu chiết, Bình cầu)",
      "en": "Grade 9 Chemistry Synthesis, Extraction & Combustion Kit"
    },
    "subject": "chemistry",
    "purpose": "Thực hành các thí nghiệm Hoá học trong SGK KHTN 9 (Bài 1, Bài 21, Bài 24, Bài 26, Bài 27): Đun nóng bình cầu trên lưới tản nhiệt điều chế ethylene, tách chất bằng phễu chiết, và đốt cháy ethylic alcohol trong bát sứ.",
    "categoryIds": [
      "chemical-apparatus",
      "laboratory-glassware",
      "thermal-equipment"
    ],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      {
        "assetId": "OL3D-EQP-DST-0001",
        "assetVersion": "1.1.0",
        "quantity": 1,
        "role": "Bình cầu có nhánh 250 mL, Lưới tản nhiệt & Đèn cồn (Hình 1.9, 1.10, Bài 24)",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-BKR-0001",
        "assetVersion": "1.0.2",
        "quantity": 1,
        "role": "Cốc thuỷ tinh 250 mL hứng dung dịch",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-FLK-0001",
        "assetVersion": "1.0.1",
        "quantity": 1,
        "role": "Bình tam giác 250 mL lắc phản ứng",
        "optional": true
      }
    ]
  },
  {
    "kitId": "OL3D-KIT-BIOLOGY-KHTN9",
    "kitVersion": "1.1.0",
    "name": {
      "vi": "Bộ dụng cụ Sinh học & Di truyền KHTN 9 (Kính hiển vi NST & Mô hình DNA)",
      "en": "Grade 9 Genetics & Chromosome Microscopy Kit"
    },
    "subject": "biology",
    "purpose": "Thực hành quan sát tiêu bản cố định Nhiễm sắc thể dưới kính hiển vi quang học (10x, 40x, 100x) và tìm hiểu cấu trúc không gian của phân tử DNA xoắn kép (Chương XI & XII SGK KHTN 9).",
    "categoryIds": [
      "biology-microscopy",
      "optical-equipment"
    ],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      {
        "assetId": "OL3D-EQP-MIC-0001",
        "assetVersion": "1.1.0",
        "quantity": 1,
        "role": "Kính hiển vi quang học & Tiêu bản cố định NST (Hình 1.11, Bài 42)",
        "optional": false
      }
    ]
  },
  {
    "kitId": "OL3D-KIT-VOLUME-0001",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ dụng cụ đo thể tích chất lỏng & dụng cụ thủy tinh",
      "en": "Liquid Volume & Glassware Kit"
    },
    "subject": "chemistry",
    "purpose": "Làm quen với độ chia nhỏ nhất, giới hạn đo và quy tắc đọc mặt khum chất lỏng (meniscus) trong ống đong, cốc chia độ và bình tam giác.",
    "categoryIds": [
      "volume-measurement",
      "laboratory-glassware"
    ],
    "publicationStatus": "published",
    "verificationStatus": "verified",
    "items": [
      {
        "assetId": "OL3D-EQP-CYL-0001",
        "assetVersion": "1.1.0",
        "quantity": 1,
        "role": "Dụng cụ đo thể tích chính xác",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-BKR-0001",
        "assetVersion": "1.0.2",
        "quantity": 1,
        "role": "Dụng cụ chứa và rót chất lỏng",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-FLK-0001",
        "assetVersion": "1.0.1",
        "quantity": 1,
        "role": "Bình tam giác lắc dung dịch",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-OVF-0001",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Bình tràn thực hành dời chỗ",
        "optional": true
      }
    ]
  },
  {
    "kitId": "OL3D-KIT-FORCE-0001",
    "kitVersion": "1.0.0",
    "name": {
      "vi": "Bộ thí nghiệm đo lực & lực đẩy Archimedes cơ bản",
      "en": "Force & Archimedes Buoyancy Kit"
    },
    "subject": "physics",
    "purpose": "Khảo sát trọng lượng P của vật trong không khí và hợp lực khi nhúng chìm vật rắn trong chất lỏng bằng lực kế lò xo trên giá đỡ.",
    "categoryIds": [
      "force-measurement",
      "support-hardware",
      "solid-specimens"
    ],
    "publicationStatus": "published",
    "verificationStatus": "partially-verified",
    "items": [
      {
        "assetId": "OL3D-EQP-STD-0001",
        "assetVersion": "1.1.0",
        "quantity": 1,
        "role": "Giá đỡ treo lực kế thẳng đứng",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-DYN-5N",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Lực kế lò xo 5 N",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-WGT-0001",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Quả cân chuẩn 50 g (P ≈ 0.49 N)",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-SLD-0001",
        "assetVersion": "1.0.0",
        "quantity": 1,
        "role": "Vật rắn nhúng trong chất lỏng",
        "optional": false
      },
      {
        "assetId": "OL3D-EQP-BKR-0001",
        "assetVersion": "1.0.2",
        "quantity": 1,
        "role": "Cốc chứa nước nhúng vật",
        "optional": false
      }
    ]
  }
];

export const MOCK_LAB_ENVIRONMENTS: LabEnvironment[] = [
  {
    environmentId: 'OL3D-ENV-PHYSICS-0001',
    environmentVersion: '1.1.0',
    name: {
      vi: 'Phòng thí nghiệm Vật lí & Đo lường',
      en: 'Physics & Metrology Laboratory',
    },
    subject: 'physics',
    description: 'Bàn thí nghiệm mặt đá Phenolic chống rung, lưới tọa độ chuẩn hóa mét (m) và hệ thống chiếu sáng Studio PBR độ tương phản cao giúp đọc rõ vạch chia.',
    publicationStatus: 'published',
    visualPreset: {
      skyColorHex: '#DCEBFA',
      fogColorHex: '#E5F0FA',
      benchTopColorHex: '#E2E8F0',
      benchFrameColorHex: '#94A3B8',
      floorColorHex: '#CBD5E1',
      keyLightColorHex: '#FFFDF7',
      keyLightIntensity: 2.2,
      hemisphereSkyHex: '#FFFFFF',
      hemisphereGroundHex: '#CBD5E1',
      accentColorHex: '#00BCEB',
    },
    benchDimensionsM: { width: 1.4, depth: 0.75, surfaceHeight: 0.0 },
    anchors: [
      { anchorId: 'zone-scale', label: 'Vùng đặt Cân điện tử', positionM: [-0.36, 0, 0.02] },
      { anchorId: 'zone-glassware', label: 'Vùng Dụng cụ thể tích', positionM: [0.05, 0, 0.02] },
      { anchorId: 'zone-specimens', label: 'Khay Vật mẫu & Thước cặp', positionM: [0.36, 0, 0.14] },
    ],
  },
  {
    environmentId: 'OL3D-ENV-CHEM-0001',
    environmentVersion: '1.0.0',
    name: {
      vi: 'Phòng thí nghiệm Hóa học Phân tích',
      en: 'Analytical Chemistry Wet Lab',
    },
    subject: 'chemistry',
    description: 'Mặt bàn sứ kỹ thuật kháng axit màu xám sáng, ánh sáng trắng lạnh tiêu chuẩn 5500K giúp quan sát rõ màu dung dịch và mặt khum chất lỏng.',
    publicationStatus: 'published',
    visualPreset: {
      skyColorHex: '#0D1520',
      fogColorHex: '#0D1520',
      benchTopColorHex: '#273549',
      benchFrameColorHex: '#0F172A',
      floorColorHex: '#0A0F18',
      keyLightColorHex: '#F0F9FF',
      keyLightIntensity: 2.5,
      hemisphereSkyHex: '#67E8F9',
      hemisphereGroundHex: '#1E293B',
      accentColorHex: '#14B8A6',
    },
    benchDimensionsM: { width: 1.4, depth: 0.75, surfaceHeight: 0.0 },
    anchors: [
      { anchorId: 'zone-titration', label: 'Vùng Chuẩn độ & Bình tam giác', positionM: [-0.25, 0, 0] },
      { anchorId: 'zone-measuring', label: 'Vùng Ống đong & Cốc thủy tinh', positionM: [0.22, 0, 0] },
    ],
  },
  {
    environmentId: 'OL3D-ENV-BIO-0001',
    environmentVersion: '1.0.0',
    name: {
      vi: 'Phòng thí nghiệm Sinh học & Khoa học Sự sống',
      en: 'Biology & Life Science Lab',
    },
    subject: 'biology',
    description: 'Không gian bàn thực hành sinh học với ánh sáng ấm tự nhiên kết hợp mặt bàn composite xanh đá trầm.',
    publicationStatus: 'published',
    visualPreset: {
      skyColorHex: '#0C1618',
      fogColorHex: '#0C1618',
      benchTopColorHex: '#1F3135',
      benchFrameColorHex: '#111C1E',
      floorColorHex: '#081012',
      keyLightColorHex: '#FEF3C7',
      keyLightIntensity: 2.2,
      hemisphereSkyHex: '#6EE7B7',
      hemisphereGroundHex: '#132A2E',
      accentColorHex: '#10B981',
    },
    benchDimensionsM: { width: 1.4, depth: 0.75, surfaceHeight: 0.0 },
    anchors: [
      { anchorId: 'zone-main', label: 'Tâm bàn thực hành Sinh học', positionM: [0, 0, 0] },
    ],
  },
  {
    environmentId: 'OL3D-ENV-BENCH-0001',
    environmentVersion: '1.0.0',
    name: {
      vi: 'Bàn kiểm định hình học 3D tiêu chuẩn',
      en: 'Minimalist Metrology Inspection Stage',
    },
    subject: 'general-science',
    description: 'Bàn chuẩn tối giản độ tương phản cao dành cho việc kiểm duyệt kích thước bao (bounding box), tâm gốc (anchor) và vật liệu PBR của tài sản mới.',
    publicationStatus: 'published',
    visualPreset: {
      skyColorHex: '#090B10',
      fogColorHex: '#090B10',
      benchTopColorHex: '#181C26',
      benchFrameColorHex: '#0D1017',
      floorColorHex: '#07080C',
      keyLightColorHex: '#FFFFFF',
      keyLightIntensity: 2.4,
      hemisphereSkyHex: '#CBD5E1',
      hemisphereGroundHex: '#1E293B',
      accentColorHex: '#38BDF8',
    },
    benchDimensionsM: { width: 1.4, depth: 0.75, surfaceHeight: 0.0 },
    anchors: [
      { anchorId: 'zone-origin', label: 'Tâm gốc kiểm chuẩn (0, 0, 0)', positionM: [0, 0, 0] },
    ],
  },
  {
    environmentId: 'OL3D-ENV-STEM-0001',
    environmentVersion: '1.0.0',
    name: {
      vi: 'Không gian Xưởng thực hành STEM',
      en: 'STEM Maker & Engineering Studio',
    },
    subject: 'stem',
    description: 'Bàn gỗ kỹ thuật ghép thanh của phòng học STEM dùng lắp ráp bộ thí nghiệm, đo kích thước cơ khí bằng thước cặp và thử nghiệm nguyên mẫu.',
    publicationStatus: 'published',
    visualPreset: {
      skyColorHex: '#121016',
      fogColorHex: '#121016',
      benchTopColorHex: '#3B2F26',
      benchFrameColorHex: '#1C1917',
      floorColorHex: '#0C0A0E',
      keyLightColorHex: '#FDE68A',
      keyLightIntensity: 2.3,
      hemisphereSkyHex: '#FDBA74',
      hemisphereGroundHex: '#292524',
      accentColorHex: '#F59E0B',
    },
    benchDimensionsM: { width: 1.4, depth: 0.75, surfaceHeight: 0.0 },
    anchors: [
      { anchorId: 'zone-stem-center', label: 'Vùng lắp ráp STEM', positionM: [0, 0, 0] },
    ],
  },
  {
    environmentId: 'OL3D-ENV-OUTDOOR-0001',
    environmentVersion: '0.9.0',
    name: {
      vi: 'Môi trường khảo sát thực địa ngoài trời',
      en: 'Outdoor Field Survey Station',
    },
    subject: 'general-science',
    description: 'Bàn dã ngoại dưới ánh sáng bầu trời tự nhiên dùng kiểm tra độ hiển thị của mô hình 3D dưới điều kiện chiếu sáng ngoài trời.',
    publicationStatus: 'approved',
    visualPreset: {
      skyColorHex: '#0F1E2E',
      fogColorHex: '#0F1E2E',
      benchTopColorHex: '#2E3A34',
      benchFrameColorHex: '#1A221E',
      floorColorHex: '#0D1714',
      keyLightColorHex: '#FFFBEB',
      keyLightIntensity: 2.7,
      hemisphereSkyHex: '#7DD3FC',
      hemisphereGroundHex: '#334155',
      accentColorHex: '#38BDF8',
    },
    benchDimensionsM: { width: 1.4, depth: 0.75, surfaceHeight: 0.0 },
    anchors: [
      { anchorId: 'zone-field', label: 'Bàn đo thực địa', positionM: [0, 0, 0] },
    ],
  },
];

export const MOCK_EXPERIMENTS: ExperimentDefinition[] = [
  {
    "experimentId": "OL3D-EXP-PASCAL-0001",
    "experimentVersion": "1.0.0",
    "title": "Thí nghiệm Bình thông nhau & Máy nén thủy lực Pascal — Hình 16.3 (KHTN 8)",
    "subject": "physics",
    "gradeLevel": "Lớp 8 — Khoa học Tự nhiên (Bài 16: Áp suất chất lỏng)",
    "objective": "Kéo thả từng quả nặng 100g (1.0N) từ khay chứa đặt lên đĩa Pit-tông nhánh lớn S₁ = 20 cm² và nhánh nhỏ S₂ = 10 cm², quan sát sự thay đổi độ cao cột nước h₁, h₂ và nghiệm lại nguyên lí truyền áp suất Pascal F₂ / F₁ = S₂ / S₁.",
    "recommendedKitId": "OL3D-KIT-PASCAL-0001",
    "recommendedEnvironmentId": "OL3D-ENV-PHYSICS-0001",
    "simulationFidelity": "validated",
    "safetyNotes": [
      "Kéo thả từng quả nặng 100g (1.0N) đặt nhẹ nhàng lên đĩa Pit-tông (1) hoặc Pit-tông (2).",
      "Quan sát vạch chia độ cao mực nước (cm) và vòng chỉ thị mực nước trên cả hai nhánh thông nhau.",
      "Do tiết diện S₁ = 2 · S₂ nên theo định luật bảo toàn thể tích chất lỏng không nén được: Δh₂ = -2 · Δh₁."
    ],
    "formulas": [
      {
        "expression": "p₁ = F₁ / S₁ ; p₂ = F₂ / S₂",
        "description": "Áp suất ngoài tác dụng lên mặt thoáng chất lỏng ở mỗi nhánh (N/cm²)."
      },
      {
        "expression": "F₂ / F₁ = S₂ / S₁ = 1 / 2",
        "description": "Điều kiện cân bằng thủy tĩnh (Δh₁ = Δh₂ = 0 cm) khi số quả nặng thỏa mãn n₁ = 2 · n₂."
      },
      {
        "expression": "S₁ · Δh₁ + S₂ · Δh₂ = 0 ⇒ Δh₂ = -2 · Δh₁",
        "description": "Độ dâng/hạ mực nước ở hai nhánh tỉ lệ nghịch với tiết diện ống."
      }
    ],
    "steps": [
      {
        "stepNumber": 1,
        "id": "step-pascal-init",
        "title": "Quan sát trạng thái cân bằng ban đầu (n₁ = 0, n₂ = 0)",
        "description": "Kiểm tra mực nước ở hai nhánh ống lớn S₁ = 20 cm² và ống nhỏ S₂ = 10 cm² cùng nằm ngang tại vạch chuẩn h₀ = 0 cm.",
        "instructionDetail": "8 quả nặng chuẩn 100g (1.0N) nằm sẵn trên khay phía trước bộ bình thông nhau. Bạn có thể nắm kéo trực tiếp từng quả nặng 3D.",
        "requiredAssetIds": [
          "OL3D-EQP-PAS-0001"
        ],
        "highlightCapability": "selectable"
      },
      {
        "stepNumber": 2,
        "id": "step-pascal-imbalance",
        "title": "Kéo thả quả nặng lên Nhánh lớn (1) S₁ = 20 cm²",
        "description": "Kéo từng quả nặng từ khay đặt lên đĩa Pit-tông (1) và quan sát cột nước nhánh (1) hạ xuống, cột nước nhánh (2) dâng cao gấp đôi.",
        "instructionDetail": "Khi đặt 4 quả nặng (F₁ = 4.0N) lên nhánh lớn S₁, mực nước nhánh (1) hạ xuống Δh₁ = -2.0 cm và mực nước nhánh (2) dâng lên Δh₂ = +4.0 cm.",
        "requiredAssetIds": [
          "OL3D-EQP-PAS-0001"
        ],
        "highlightCapability": "selectable"
      },
      {
        "stepNumber": 3,
        "id": "step-pascal-balance",
        "title": "Kéo thả quả nặng lên Nhánh nhỏ (2) S₂ = 10 cm² để cân bằng",
        "description": "Kéo 2 quả nặng (F₂ = 2.0N) đặt lên đĩa Pit-tông (2) để khôi phục trạng thái cân bằng thủy tĩnh h₁ = h₂ = h₀.",
        "instructionDetail": "Khi n₁ = 4 quả (F₁ = 4.0N) và n₂ = 2 quả (F₂ = 2.0N), áp suất hai nhánh bằng nhau p₁ = p₂ = 0.20 N/cm², mực nước hai nhánh trở về ngang bằng tại vạch 0 cm.",
        "requiredAssetIds": [
          "OL3D-EQP-PAS-0001"
        ],
        "highlightCapability": "selectable"
      }
    ],
    "sampleResults": [
      {
        "id": "row-pas-1",
        "quantityName": "Trường hợp 1 (n₁ = 4, n₂ = 2)",
        "symbol": "p₁ = p₂",
        "value": 0.2,
        "unit": "N/cm²",
        "formulaNote": "F₁ = 4N, F₂ = 2N → Cân bằng thủy tĩnh Δh₁ = 0 cm, Δh₂ = 0 cm",
        "status": "illustrative"
      },
      {
        "id": "row-pas-2",
        "quantityName": "Trường hợp 2 (n₁ = 2, n₂ = 1)",
        "symbol": "p₁ = p₂",
        "value": 0.1,
        "unit": "N/cm²",
        "formulaNote": "F₁ = 2N, F₂ = 1N → Cân bằng thủy tĩnh Δh₁ = 0 cm, Δh₂ = 0 cm",
        "status": "illustrative"
      }
    ]
  },
  {
    "experimentId": "OL3D-EXP-DENSITY-SOLID-0001",
    "experimentVersion": "1.1.0",
    "title": "Xác định khối lượng riêng của vật rắn không thấm nước (KHTN 8)",
    "subject": "physics",
    "gradeLevel": "Lớp 8 — Khoa học Tự nhiên",
    "objective": "Bố trí dụng cụ thí nghiệm trên bàn 3D, đo khối lượng m bằng cân điện tử, xác định thể tích V bằng ống đong hoặc bình tràn, từ đó tính khối lượng riêng ρ = m / V.",
    "recommendedKitId": "OL3D-KIT-DENSITY-0001",
    "recommendedEnvironmentId": "OL3D-ENV-PHYSICS-0001",
    "simulationFidelity": "interactive-demo",
    "safetyNotes": [
      "Đặt cân điện tử trên mặt bàn phẳng, nhấn nút Tare (0.00 g) trước khi đặt vật mẫu lên đĩa cân.",
      "Khi đọc thể tích trên ống đong, đặt mắt ngang với đáy mặt khum chất lỏng (meniscus).",
      "Thả vật rắn từ từ vào ống đong hoặc bình tràn để tránh làm văng nước hoặc vỡ đáy thủy tinh."
    ],
    "formulas": [
      {
        "expression": "V = V₂ - V₁",
        "description": "Thể tích vật rắn bằng hiệu mực nước sau và trước khi thả vật vào ống đong (cm³ = ml)."
      },
      {
        "expression": "ρ = m / V",
        "description": "Khối lượng riêng ρ (g/cm³ hoặc kg/m³) bằng thương số giữa khối lượng m và thể tích V."
      }
    ],
    "steps": [
      {
        "stepNumber": 1,
        "id": "step-prepare",
        "title": "Chuẩn bị dụng cụ và kiểm tra giới hạn đo",
        "description": "Kiểm tra sự có mặt của cân điện tử, ống đong 100 ml, bình tràn, cốc thủy tinh và vật rắn hình trụ nhôm trên bàn thí nghiệm.",
        "instructionDetail": "Chọn từng thiết bị trong Viewport 3D hoặc cây đối tượng (Scene Hierarchy) để kiểm tra Giới hạn đo (GHĐ) và Độ chia nhỏ nhất (ĐCNN) trong bảng Inspector bên phải.",
        "requiredAssetIds": [
          "OL3D-EQP-BAL-0001",
          "OL3D-EQP-CYL-0001",
          "OL3D-EQP-SLD-0001"
        ],
        "highlightCapability": "selectable"
      },
      {
        "stepNumber": 2,
        "id": "step-weigh",
        "title": "Đo khối lượng vật rắn trên cân điện tử (m)",
        "description": "Hiệu chỉnh cân về số 0 (Tare) và xác định khối lượng mẫu vật rắn hình trụ nhôm.",
        "instructionDetail": "Chọn Cân điện tử 500 g trong cảnh 3D, mở tab \"Hành vi tương tác\" ở Inspector để kiểm tra trạng thái đọc số cân (giá trị mẫu minh họa m = 66.25 g).",
        "requiredAssetIds": [
          "OL3D-EQP-BAL-0001",
          "OL3D-EQP-SLD-0001"
        ],
        "highlightCapability": "weighObject"
      },
      {
        "stepNumber": 3,
        "id": "step-volume",
        "title": "Đo thể tích vật rắn bằng ống đong dời chỗ (V = V₂ - V₁)",
        "description": "Ghi nhận mực nước ban đầu V₁ = 50.0 ml và mực nước sau khi thả ngập vật rắn V₂ = 74.5 ml.",
        "instructionDetail": "Chọn Ống đong thủy tinh 100 ml, quan sát vạch chia và điều chỉnh mực chất lỏng minh họa trong tab Hành vi tương tác để thấy độ dâng thể tích ΔV = 24.5 ml.",
        "requiredAssetIds": [
          "OL3D-EQP-CYL-0001",
          "OL3D-EQP-OVF-0001",
          "OL3D-EQP-BKR-0001"
        ],
        "highlightCapability": "displacementVolume"
      },
      {
        "stepNumber": 4,
        "id": "step-calculate",
        "title": "Tính toán khối lượng riêng (ρ = m / V)",
        "description": "Thay các giá trị đo minh họa vào công thức ρ = m / (V₂ - V₁) và đối chiếu bảng hằng số vật liệu.",
        "instructionDetail": "Mở tab \"Kết quả minh họa\" ở khay dưới để kiểm tra tính nhất quán đơn vị: m = 66.25 g, V = 24.54 cm³ → ρ ≈ 2.70 g/cm³ (hợp kim nhôm đặc).",
        "requiredAssetIds": [
          "OL3D-EQP-SLD-0001"
        ],
        "highlightCapability": "showDimensions"
      },
      {
        "stepNumber": 5,
        "id": "step-review",
        "title": "Nhận xét sai số và phân biệt vật đặc / vật rỗng",
        "description": "So sánh kết quả với trường hợp vật rắn có khoang rỗng bên trong (OL3D-EQP-HLW-0001).",
        "instructionDetail": "Thử thêm \"Ống trụ kim loại rỗng có khoang kín\" từ Asset Explorer vào cảnh để thấy vì sao không được kết luận chất làm vật chỉ qua hình dáng bề ngoài.",
        "requiredAssetIds": [
          "OL3D-EQP-HLW-0001"
        ],
        "highlightCapability": "selectable"
      }
    ],
    "sampleResults": [
      {
        "id": "row-m",
        "quantityName": "Khối lượng vật rắn hình trụ nhôm",
        "symbol": "m",
        "value": 66.25,
        "unit": "g",
        "formulaNote": "Đọc từ màn hình cân điện tử (ĐCNN 0.01 g)",
        "status": "illustrative"
      },
      {
        "id": "row-v1",
        "quantityName": "Thể tích nước ban đầu trong ống đong",
        "symbol": "V₁",
        "value": 50,
        "unit": "cm³ (ml)",
        "formulaNote": "Mực đáy mặt khum trước khi thả vật (ĐCNN 1 ml)",
        "status": "illustrative"
      },
      {
        "id": "row-v2",
        "quantityName": "Thể tích nước + vật rắn sau khi nhúng chìm",
        "symbol": "V₂",
        "value": 74.54,
        "unit": "cm³ (ml)",
        "formulaNote": "Kết hợp đối chiếu kích thước thước cặp (24.54 cm³)",
        "status": "illustrative"
      },
      {
        "id": "row-v",
        "quantityName": "Thể tích vật rắn chiếm chỗ",
        "symbol": "V = V₂ - V₁",
        "value": 24.54,
        "unit": "cm³",
        "formulaNote": "74.54 - 50.00 = 24.54 cm³",
        "status": "illustrative"
      },
      {
        "id": "row-rho",
        "quantityName": "Khối lượng riêng của mẫu nhôm",
        "symbol": "ρ = m / V",
        "value": 2.7,
        "unit": "g/cm³",
        "formulaNote": "66.25 / 24.54 ≈ 2.70 g/cm³ (2700 kg/m³)",
        "status": "illustrative"
      }
    ]
  },
  {
    "experimentId": "OL3D-EXP-DISPLACEMENT-0001",
    "experimentVersion": "1.0.0",
    "title": "Đo thể tích vật rắn bằng Bình tràn Eureka và Lực đẩy Archimedes",
    "subject": "physics",
    "gradeLevel": "Lớp 8 — Khoa học Tự nhiên",
    "objective": "Sử dụng bình tràn kết hợp cốc hứng và ống đong để đo thể tích vật rắn lớn, đồng thời kiểm tra độ giảm số chỉ lực kế khi nhúng vật vào nước.",
    "recommendedKitId": "OL3D-KIT-FORCE-0001",
    "recommendedEnvironmentId": "OL3D-ENV-PHYSICS-0001",
    "simulationFidelity": "illustrative",
    "safetyNotes": [
      "Đảm bảo chân đế giá đỡ thí nghiệm đặt vững trên mặt bàn trước khi treo lực kế và vật nặng.",
      "Đặt mỏ bình tràn hướng thẳng vào miệng cốc thủy tinh hứng nước."
    ],
    "formulas": [
      {
        "expression": "F_A = P - F",
        "description": "Lực đẩy Archimedes bằng hiệu trọng lượng vật ngoài không khí P và số chỉ lực kế khi vật chìm trong nước F."
      },
      {
        "expression": "F_A = d × V",
        "description": "Độ lớn lực đẩy Archimedes bằng trọng lượng riêng chất lỏng d nhân với thể tích phần chất lỏng bị vật chiếm chỗ V."
      }
    ],
    "steps": [
      {
        "stepNumber": 1,
        "id": "disp-1",
        "title": "Lắp đặt giá đỡ và treo lực kế 5 N",
        "description": "Bố trí giá đỡ thí nghiệm và lực kế lò xo thẳng đứng cạnh bình tràn Eureka.",
        "instructionDetail": "Sử dụng công cụ Di chuyển (Translate Gizmo) trong Viewport 3D để căn chỉnh vị trí Bình tràn ngay dưới móc treo của Lực kế.",
        "requiredAssetIds": [
          "OL3D-EQP-STD-0001",
          "OL3D-EQP-DYN-5N",
          "OL3D-EQP-OVF-0001"
        ],
        "highlightCapability": "translatable"
      },
      {
        "stepNumber": 2,
        "id": "disp-2",
        "title": "Đo trọng lượng P của vật ngoài không khí",
        "description": "Treo vật rắn vào móc lực kế và đọc giá trị P (N).",
        "instructionDetail": "Chọn Lực kế 5 N để xem thông số thang đo (0.1 N) và giá trị trọng lượng minh họa P = 0.65 N.",
        "requiredAssetIds": [
          "OL3D-EQP-DYN-5N",
          "OL3D-EQP-SLD-0001"
        ],
        "highlightCapability": "measureForce"
      },
      {
        "stepNumber": 3,
        "id": "disp-3",
        "title": "Hứng nước tràn và đo thể tích V trên ống đong",
        "description": "Hạ vật ngập trong bình tràn, hứng toàn bộ nước chảy ra vào cốc rồi đổ sang ống đong 100 ml.",
        "instructionDetail": "Kiểm tra thể tích nước thu được trong ống đong (V ≈ 24.5 ml) và đối chiếu với lực đẩy F_A = P - F.",
        "requiredAssetIds": [
          "OL3D-EQP-OVF-0001",
          "OL3D-EQP-BKR-0001",
          "OL3D-EQP-CYL-0001"
        ],
        "highlightCapability": "displacementVolume"
      }
    ],
    "sampleResults": [
      {
        "id": "arch-p",
        "quantityName": "Trọng lượng vật ngoài không khí",
        "symbol": "P",
        "value": 0.65,
        "unit": "N",
        "formulaNote": "Đọc trên lực kế 5 N (ĐCNN 0.1 N)",
        "status": "illustrative"
      },
      {
        "id": "arch-f",
        "quantityName": "Hợp lực chỉ trên lực kế khi vật ngập trong nước",
        "symbol": "F",
        "value": 0.41,
        "unit": "N",
        "formulaNote": "Số chỉ lực kế giảm do lực đẩy Archimedes",
        "status": "illustrative"
      },
      {
        "id": "arch-fa",
        "quantityName": "Độ lớn lực đẩy Archimedes",
        "symbol": "F_A = P - F",
        "value": 0.24,
        "unit": "N",
        "formulaNote": "0.65 - 0.41 = 0.24 N (Tương ứng ~24.5 cm³ nước)",
        "status": "illustrative"
      }
    ]
  },
  {
    "experimentId": "phys_ohms_law",
    "experimentVersion": "1.0.0",
    "title": "Khảo sát Định luật Ohm: Sự phụ thuộc của I vào U và R (KHTN 9)",
    "subject": "physics",
    "gradeLevel": "Lớp 9 — Khoa học Tự nhiên (Kết nối tri thức & Thông tư 38/2021)",
    "objective": "Lắp mạch điện khép kín gồm Khóa K, Ampe kế nối tiếp, Điện trở mẫu (5Ω / 10Ω / 20Ω), Biến trở con chạy 20Ω và Vôn kế mắc song song hai đầu điện trở. Thay đổi hiệu điện thế U, trị số điện trở R₀, vị trí biến trở và nhiệt độ môi trường; ghi bảng số liệu (U, I) và tính thương số R = U / I để kiểm chứng I = U / R với sai số thực nghiệm tự nhiên ~3%–5%.",
    "recommendedKitId": "OL3D-KIT-OHM-LAW-0001",
    "recommendedEnvironmentId": "OL3D-ENV-PHYSICS-0001",
    "simulationFidelity": "validated",
    "safetyNotes": [
      "Luôn kiểm tra Khóa K đang mở trước khi cắm hoặc tháo dây dẫn bắp chuối.",
      "Ampe kế phải mắc nối tiếp (chốt + hướng về cực dương nguồn PSU_POS) và Vôn kế mắc song song hai đầu điện trở mẫu RES_A – RES_B.",
      "Khi tăng điện áp cao (9V – 12V), hiệu ứng tỏa nhiệt Joule làm dây điện trở nóng lên, điện trở tăng nhẹ theo hệ số nhiệt α = 0.0039 K⁻¹."
    ],
    "formulas": [
      {
        "expression": "I = U / R",
        "description": "Định luật Ohm: Cường độ dòng điện chạy qua dây dẫn tỉ lệ thuận với hiệu điện thế đặt vào hai đầu dây và tỉ lệ nghịch với điện trở của dây."
      },
      {
        "expression": "R(T) = R_gốc · (1 + α · ΔT)",
        "description": "Ảnh hưởng tỏa nhiệt Joule (ΔT = 1.8·I²·R) và nhiệt độ phòng lên điện trở thực tế với α = 0.0039 K⁻¹."
      },
      {
        "expression": "R_đo = U_đo / I_đo",
        "description": "Giá trị điện trở tính từ số đọc thực nghiệm trên Vôn kế và Ampe kế (độ khớp ~94.5% – 97.5% so với nhãn R₀)."
      }
    ],
    "steps": [
      {
        "stepNumber": 1,
        "id": "ohm-step-1",
        "title": "Bước 1: Chuẩn bị bộ thiết bị Định luật Ohm trên bàn 3D",
        "description": "Đặt Công tắc K, Ampe kế, Điện trở mẫu 10Ω, Biến trở 20Ω và Vôn kế lên bàn thực hành.",
        "instructionDetail": "Nhấn \"Nạp Bộ Định luật Ohm\" (hoặc nạp Kit OL3D-KIT-OHM-LAW-0001) để hệ thống bố trí đủ 5 thiết bị kèm bộ dây nối chuẩn.",
        "requiredAssetIds": [
          "OL3D-EQP-DC-SWITCH-0001",
          "OL3D-EQP-DC-AMM-0001",
          "OL3D-EQP-DC-RES-0001",
          "OL3D-EQP-DC-RHEO-0001",
          "OL3D-EQP-DC-VOLT-0001"
        ],
        "highlightCapability": "selectable"
      },
      {
        "stepNumber": 2,
        "id": "ohm-step-2",
        "title": "Bước 2: Kiểm tra sơ đồ mạch nối tiếp & Vôn kế song song",
        "description": "Kiểm tra vòng mạch kín: PSU_POS → SW_RED → SW_GREEN → AM_3A → AM_NEG → RES_A → RES_B → RHEO_IN → RHEO_WIPER → PSU_NEG và Vôn kế song song hai đầu RES_A – RES_B.",
        "instructionDetail": "Chọn điện trở mẫu R₀ = 10.0 Ω (vạch màu Nâu–Đen–Đen–Nhũ vàng) và kéo con chạy biến trở về 0 Ω để khảo sát trước với U và R₀.",
        "requiredAssetIds": [
          "OL3D-EQP-DC-RES-0001",
          "OL3D-EQP-DC-RHEO-0001"
        ],
        "highlightCapability": "selectable"
      },
      {
        "stepNumber": 3,
        "id": "ohm-step-3",
        "title": "Bước 3: Đóng Khóa K và đo các mức điện áp U = 2V, 4V, 6V, 9V",
        "description": "Đóng cầu dao K, thay đổi biến trở và nhấn \"Ghi số liệu lần đo (U, I)\" ở khay dưới sau mỗi lần chỉnh.",
        "instructionDetail": "Quan sát đồng thời kim & màn hình LCD 360° của Ampe kế / Vôn kế khi giữ nguyên điện trở R₀.",
        "requiredAssetIds": [
          "OL3D-EQP-DC-AMM-0001",
          "OL3D-EQP-DC-VOLT-0001"
        ],
        "highlightCapability": "readScale"
      },
      {
        "stepNumber": 4,
        "id": "ohm-step-4",
        "title": "Bước 4: Đổi điện trở mẫu (5Ω, 10Ω, 20Ω) và kéo Biến trở 20Ω",
        "description": "Giữ nguyên hiệu điện thế nguồn U = 6.0 V, đổi trị số điện trở mẫu từ 10Ω sang 5Ω rồi 20Ω hoặc kéo con chạy Biến trở từ 0 → 20Ω để quan sát cường độ dòng điện thay đổi.",
        "instructionDetail": "Ghi thêm các lần đo vào bảng số liệu bên dưới để thấy khi R tăng gấp đôi thì I giảm đi một nửa.",
        "requiredAssetIds": [
          "OL3D-EQP-DC-RES-0001",
          "OL3D-EQP-DC-RHEO-0001"
        ],
        "highlightCapability": "readScale"
      },
      {
        "stepNumber": 5,
        "id": "ohm-step-5",
        "title": "Bước 5: Tính R = U/I trung bình & nhận xét sai số thực nghiệm",
        "description": "Đối chiếu cột R = U/I với giá trị danh định R₀ trong bảng số liệu và thử thay đổi nhiệt độ phòng (airTemperatureC) để thấy tác động nhiệt lên dây dẫn.",
        "instructionDetail": "Độ khớp thực tế đạt khoảng 94.5% – 97.5% (sai số 3% – 5%) do dung sai chế tạo +1.8%, tỏa nhiệt Joule, nội trở Ampe kế/dây và sai số làm tròn ±1 LSD.",
        "requiredAssetIds": [
          "OL3D-EQP-DC-AMM-0001",
          "OL3D-EQP-DC-VOLT-0001"
        ],
        "highlightCapability": "readScale"
      }
    ],
    "sampleResults": [
      {
        "id": "ohm-row-1",
        "quantityName": "Lần đo 1 (U_nguồn = 2.0 V, R₀ = 10.0 Ω)",
        "symbol": "R = U/I",
        "value": 10.32,
        "unit": "Ω",
        "formulaNote": "U_đo ≈ 1.93 V, I_đo ≈ 0.187 A → Độ khớp ≈ 96.8%",
        "status": "verified"
      },
      {
        "id": "ohm-row-2",
        "quantityName": "Lần đo 2 (U_nguồn = 4.0 V, R₀ = 10.0 Ω)",
        "symbol": "R = U/I",
        "value": 10.35,
        "unit": "Ω",
        "formulaNote": "U_đo ≈ 3.85 V, I_đo ≈ 0.372 A → Độ khớp ≈ 96.5%",
        "status": "verified"
      },
      {
        "id": "ohm-row-3",
        "quantityName": "Lần đo 3 (U_nguồn = 6.0 V, R₀ = 10.0 Ω)",
        "symbol": "R = U/I",
        "value": 10.42,
        "unit": "Ω",
        "formulaNote": "U_đo ≈ 5.79 V, I_đo ≈ 0.556 A → Độ khớp ≈ 95.8%",
        "status": "verified"
      }
    ]
  }
];

export const INITIAL_DEMO_SCENE: LabScene = {
  sceneId: 'OL3D-SCN-DEMO-0001',
  sceneRevision: 1,
  name: 'Đo khối lượng riêng của vật rắn',
  environmentId: 'OL3D-ENV-PHYSICS-0001',
  experimentId: 'OL3D-EXP-DENSITY-SOLID-0001',
  cameraPreset: {
    position: [0.0, 0.42, 0.82],
    target: [0.0, 0.09, 0.0],
  },
  updatedAt: '2026-10-28T09:00:00Z',
  instances: [
    {
      instanceId: 'inst-balance-01',
      assetId: 'OL3D-EQP-BAL-0001',
      assetVersion: '1.2.0',
      customLabel: 'Cân điện tử',
      parentZone: 'bench-scale',
      transform: {
        positionM: [-0.33, 0, 0.04],
        rotationRad: [0, 0.14, 0],
        displayScale: [1, 1, 1],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        tareOffsetG: 0,
        measuredMassG: 0,
      },
    },
    {
      instanceId: 'inst-specimen-cyl-01',
      assetId: 'OL3D-EQP-SLD-0001',
      assetVersion: '1.0.0',
      customLabel: 'Vật rắn kim loại',
      parentZone: 'bench-main',
      transform: {
        positionM: [-0.14, 0, 0.15],
        rotationRad: [0, 0, 0],
        displayScale: [1, 1, 1],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        attachmentSlot: 'bench',
      },
    },
    {
      instanceId: 'inst-cylinder-01',
      assetId: 'OL3D-EQP-CYL-0001',
      assetVersion: '1.1.0',
      customLabel: 'Ống đong 100 ml',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.01, 0, -0.02],
        rotationRad: [0, 0, 0],
        displayScale: [1, 1, 1],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        baseLiquidLevelMl: 50,
        liquidLevelMl: 50,
      },
    },
    {
      instanceId: 'inst-overflow-01',
      assetId: 'OL3D-EQP-OVF-0001',
      assetVersion: '1.0.0',
      customLabel: 'Bình tràn',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.19, 0, 0.02],
        rotationRad: [0, 0, 0],
        displayScale: [1, 1, 1],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        baseLiquidLevelMl: 210,
        liquidLevelMl: 210,
      },
    },
    {
      instanceId: 'inst-beaker-01',
      assetId: 'OL3D-EQP-BKR-0001',
      assetVersion: '1.0.2',
      customLabel: 'Cốc thủy tinh',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.33, 0, 0.02],
        rotationRad: [0, -0.2, 0],
        displayScale: [1, 1, 1],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        baseLiquidLevelMl: 40,
        liquidLevelMl: 40,
      },
    },
    {
      instanceId: 'inst-dispenser-01',
      assetId: 'OL3D-EQP-WDP-1000',
      assetVersion: '1.1.0',
      customLabel: 'Bình cấp nước (Van ml)',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.48, 0, -0.04],
        rotationRad: [0, 0, 0],
        displayScale: [1, 1, 1],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        baseLiquidLevelMl: 850,
        liquidLevelMl: 850,
        isValveOpen: false,
      },
    },
    {
      instanceId: 'inst-bomex-beaker-100',
      assetId: 'OL3D-EQP-BKR-100',
      assetVersion: '1.0.0',
      customLabel: 'Cốc đong 100ml (BOMEX)',
      parentZone: 'bench-glassware',
      transform: {
        positionM: [0.06, 0, 0.21],
        rotationRad: [0, 0, 0],
        displayScale: [1, 1, 1],
      },
      visible: true,
      locked: false,
      labelVisible: true,
      instanceState: {
        baseLiquidLevelMl: 0,
        liquidLevelMl: 0,
      },
    },
  ],
};
