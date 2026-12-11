export type ViewMode = 'overview' | 'leaf';
export type ProcessMode = 'photosynthesis' | 'respiration';

export interface SimulationParams {
  processMode: ProcessMode;
  lightIntensity: number; // 0 (Ban đêm) - 100 (Nắng mạnh)
  soilMoisture: number;   // 0 (Khô cằn) - 100 (Ngập úng khi >= 92%)
  co2Level: number;       // 0 (Không có CO2) - 100 (Giàu CO2)
  oxygenLevel: number;    // 0 (Thiếu O2 / Kị khí) - 100 (Giàu O2 / Hiếu khí)
  speed: number;          // 0.25x - 2.5x tốc độ mô phỏng
  isPlaying: boolean;
  viewMode: ViewMode;
  showLabels: boolean;
}

export const DEFAULT_SIMULATION_PARAMS: SimulationParams = {
  processMode: 'photosynthesis',
  lightIntensity: 85,
  soilMoisture: 75,
  co2Level: 75,
  oxygenLevel: 85,
  speed: 1,
  isPlaying: true,
  viewMode: 'overview',
  showLabels: true,
};

export const RESPIRATION_SUMMARY_TEXT =
  'Hô hấp ở thực vật là quá trình oxi hóa sinh học các hợp chất hữu cơ (chủ yếu là glucose) thành khí CO₂ và H₂O, đồng thời giải phóng năng lượng dưới dạng ATP và nhiệt năng để duy trì mọi hoạt động sống của cây. Quá trình này diễn ra ở tất cả các cơ quan của thực vật, mạnh nhất ở những bộ phận đang sinh trưởng như hạt nảy mầm, hoa, quả. Tùy vào điều kiện có hay thiếu oxy, thực vật có thể hô hấp theo con đường hiếu khí (tạo nhiều năng lượng ở ti thể) hoặc phân giải kị khí bằng hình thức lên men (tạo ít năng lượng hơn khi cây bị ngập úng). Bên cạnh việc cung cấp năng lượng trực tiếp và giữ ấm cho cơ thể thực vật, hô hấp còn tạo ra nhiều sản phẩm trung gian quan trọng làm nguyên liệu tổng hợp nên các chất hữu cơ khác, góp phần quyết định đến năng suất cây trồng và việc bảo quản nông sản.';

export interface PhotosynthesisMetrics {
  rate: number; // 0 - 100
  statusLabel: string;
  statusKind: 'optimal' | 'moderate' | 'low' | 'stopped';
  limitingFactor: 'none' | 'light' | 'water' | 'co2';
  explanation: string;
  wiltFactor: number; // 0 (tươi tốt) - 1 (héo khô)
  isNight: boolean;
}

export interface RespirationMetrics {
  rate: number; // 0 - 100 overall metabolic breakdown rate
  atpYield: number; // 0 - 100 relative ATP + heat energy released
  pathway: 'aerobic' | 'anaerobic';
  pathwayLabel: string;
  statusLabel: string;
  statusKind: 'optimal' | 'moderate' | 'anaerobic' | 'low';
  isWaterlogged: boolean;
  waterlogFactor: number; // 0 - 1 visual flood depth in soil
  explanation: string;
}

export interface SimulationMetrics {
  photosynthesis: PhotosynthesisMetrics;
  respiration: RespirationMetrics;
  isNight: boolean;
  wiltFactor: number;
  waterlogFactor: number;
}

export function computePhotosynthesisMetrics(
  params: Pick<SimulationParams, 'lightIntensity' | 'soilMoisture' | 'co2Level'>,
): PhotosynthesisMetrics {
  const light = Math.max(0, Math.min(100, params.lightIntensity));
  const water = Math.max(0, Math.min(100, params.soilMoisture));
  const co2 = Math.max(0, Math.min(100, params.co2Level));

  const isNight = light <= 5;

  // Wilting begins progressively when soil moisture falls below 35%
  const wiltFactor = water < 35 ? Math.min(1, Math.pow((35 - water) / 35, 1.25)) : 0;

  // Normalized biological saturation curves (smoothly 0 at 0, saturating near 100)
  const fLight = light <= 0 ? 0 : Math.pow(light / 100, 0.72);
  // Severe stomatal closure when soil is very dry; slight reduction when flooded (>94%)
  const fWater =
    water <= 0
      ? 0
      : water < 25
        ? Math.pow(water / 25, 1.65) * 0.42
        : water > 94
          ? 0.88 - ((water - 94) / 6) * 0.16
          : 0.42 + ((water - 25) / 69) * 0.58;
  const fCo2 = co2 <= 0 ? 0 : Math.pow(co2 / 100, 0.68);

  const minFactor = Math.min(fLight, fWater, fCo2);
  const combined =
    light <= 0 || water <= 0 || co2 <= 0
      ? 0
      : Math.min(1, minFactor * 0.65 + fLight * fWater * fCo2 * 0.45);

  const rate = Math.round(combined * 100);

  let limitingFactor: PhotosynthesisMetrics['limitingFactor'] = 'none';
  if (light <= 5) {
    limitingFactor = 'light';
  } else if (water <= 18) {
    limitingFactor = 'water';
  } else if (co2 <= 18) {
    limitingFactor = 'co2';
  } else if (rate < 70) {
    if (fLight <= fWater && fLight <= fCo2) limitingFactor = 'light';
    else if (fWater <= fLight && fWater <= fCo2) limitingFactor = 'water';
    else limitingFactor = 'co2';
  }

  let statusKind: PhotosynthesisMetrics['statusKind'];
  let statusLabel: string;
  if (rate === 0) {
    statusKind = 'stopped';
    statusLabel = 'Ngừng quang hợp';
  } else if (rate < 35) {
    statusKind = 'low';
    statusLabel = 'Quang hợp yếu';
  } else if (rate < 72) {
    statusKind = 'moderate';
    statusLabel = 'Quang hợp trung bình';
  } else {
    statusKind = 'optimal';
    statusLabel = 'Quang hợp mạnh';
  }

  let explanation: string;
  if (light <= 0) {
    explanation =
      'Ban đêm không có ánh sáng mặt trời: Diệp lục không nhận được năng lượng nên quang hợp ngừng hẳn, nhưng cây vẫn tiếp tục hô hấp liên tục.';
  } else if (water <= 0) {
    explanation =
      'Đất hoàn toàn khô cằn: Rễ không thể hút nước lên lá, lá héo rũ và quang hợp ngừng hoàn toàn.';
  } else if (co2 <= 0) {
    explanation =
      'Thiếu khí Carbon dioxide (CO₂): Không có nguyên liệu khí đi vào lá nên không thể tổng hợp chất hữu cơ.';
  } else if (limitingFactor === 'water' && water < 25) {
    explanation =
      'Đất quá khô: Dòng nước lên thân giảm mạnh, lá hơi héo làm tốc độ quang hợp sụt giảm rõ rệt.';
  } else if (limitingFactor === 'light' && light < 30) {
    explanation =
      'Ánh sáng yếu (trời râm/hoàng hôn): Năng lượng cung cấp cho diệp lục ít nên lượng O₂ và glucose tạo ra thấp.';
  } else if (limitingFactor === 'co2' && co2 < 30) {
    explanation =
      'Nồng độ khí CO₂ thấp: Nguồn carbon khuếch tán vào lá ít, giới hạn tốc độ tổng hợp chất hữu cơ.';
  } else {
    explanation =
      'Đủ ánh sáng, nước và khí CO₂: Các hạt diệp lục hấp thụ năng lượng mặt trời chuyển hóa nguyên liệu thành chất hữu cơ và giải phóng khí O₂.';
  }

  return {
    rate,
    statusLabel,
    statusKind,
    limitingFactor,
    explanation,
    wiltFactor,
    isNight,
  };
}

export function computeRespirationMetrics(
  params: Pick<SimulationParams, 'lightIntensity' | 'soilMoisture' | 'oxygenLevel'>,
): RespirationMetrics {
  const water = Math.max(0, Math.min(100, params.soilMoisture));
  const oxygen = Math.max(0, Math.min(100, params.oxygenLevel));
  const light = Math.max(0, Math.min(100, params.lightIntensity));

  // Soil waterlogging occurs when moisture >= 92% (pores filled with water -> oxygen depleted)
  const waterlogFactor = water >= 90 ? Math.min(1, (water - 90) / 10) : 0;
  const isWaterlogged = water >= 92;

  // Effective O2 available to roots and tissues drops sharply under waterlogging
  const effectiveO2 = Math.max(0, oxygen * (1 - waterlogFactor * 0.82));
  const isAnaerobic = effectiveO2 < 22 || (isWaterlogged && oxygen < 45);

  // Hydration factor: respiration continues even in drought (from stored reserves), slows when bone dry
  const fHydration = water < 12 ? 0.42 + (water / 12) * 0.35 : 0.77 + Math.min(1, water / 75) * 0.23;

  let rate: number;
  let atpYield: number;
  let pathway: RespirationMetrics['pathway'];
  let pathwayLabel: string;
  let statusLabel: string;
  let statusKind: RespirationMetrics['statusKind'];
  let explanation: string;

  if (isAnaerobic) {
    pathway = 'anaerobic';
    pathwayLabel = 'Phân giải kị khí (Lên men)';
    // Fermentation still consumes glucose & releases CO2, but yields far less ATP (~2 ATP vs ~36-38 ATP)
    rate = Math.round(Math.max(24, Math.min(48, 28 + (1 - effectiveO2 / 25) * 16)) * fHydration);
    atpYield = Math.round(Math.max(10, Math.min(24, 14 + (effectiveO2 / 25) * 10)) * fHydration);
    statusKind = 'anaerobic';
    statusLabel = isWaterlogged ? 'Lên men kị khí (Ngập úng)' : 'Phân giải kị khí (Thiếu O₂)';
    explanation = isWaterlogged
      ? 'Đất bị ngập úng đẩy hết không khí ra ngoài: Rễ thiếu O₂ nên chuyển sang phân giải kị khí (lên men), tạo rất ít ATP và dễ gây thối rễ.'
      : 'Thiếu khí O₂: Tế bào chuyển sang phân giải kị khí bằng hình thức lên men, giải phóng CO₂ nhưng lượng năng lượng ATP tạo ra rất thấp.';
  } else {
    pathway = 'aerobic';
    pathwayLabel = 'Hô hấp hiếu khí (Ti thể)';
    const fO2 = Math.pow(effectiveO2 / 100, 0.55);
    rate = Math.round(Math.min(100, (0.34 + fO2 * 0.66) * fHydration * 100));
    atpYield = Math.round(Math.min(100, (0.38 + fO2 * 0.62) * fHydration * 100));

    if (rate >= 70) {
      statusKind = 'optimal';
      statusLabel = 'Hô hấp hiếu khí mạnh';
    } else if (rate >= 42) {
      statusKind = 'moderate';
      statusLabel = 'Hô hấp hiếu khí vừa';
    } else {
      statusKind = 'low';
      statusLabel = 'Hô hấp hiếu khí yếu';
    }

    if (light <= 5) {
      explanation =
        'Ban đêm quang hợp ngừng hẳn, nhưng hô hấp hiếu khí vẫn diễn ra liên tục ở lá, hoa, hạt nảy mầm và rễ: lấy O₂, thải CO₂ và tạo nhiều ATP tại ti thể.';
    } else if (water < 20) {
      explanation =
        'Đất khô hạn làm hoạt động trao đổi chất chậm lại, tuy nhiên ti thể vẫn duy trì hô hấp hiếu khí từ nguồn glucose dự trữ để nuôi sống cây.';
    } else {
      explanation =
        'Đủ O₂ thoáng khí: Glucose được oxi hóa hoàn toàn tại ti thể thành CO₂ và H₂O, giải phóng nhiều ATP và nhiệt năng, mạnh nhất ở hoa, chồi non và hạt nảy mầm.';
    }
  }

  return {
    rate,
    atpYield,
    pathway,
    pathwayLabel,
    statusLabel,
    statusKind,
    isWaterlogged,
    waterlogFactor,
    explanation,
  };
}

export function computeSimulationMetrics(
  params: Pick<SimulationParams, 'lightIntensity' | 'soilMoisture' | 'co2Level' | 'oxygenLevel'>,
): SimulationMetrics {
  const photosynthesis = computePhotosynthesisMetrics(params);
  const respiration = computeRespirationMetrics(params);
  return {
    photosynthesis,
    respiration,
    isNight: photosynthesis.isNight,
    wiltFactor: photosynthesis.wiltFactor,
    waterlogFactor: respiration.waterlogFactor,
  };
}

export type LabelId =
  | 'sunlight'
  | 'co2'
  | 'o2'
  | 'organic'
  | 'water'
  | 'chlorophyll'
  | 'stomata'
  | 'mitochondria'
  | 'atp'
  | 'germination'
  | 'respO2'
  | 'respCo2';

export interface SceneLabelConfig {
  id: LabelId;
  text: string;
  dotColor: string;
  viewMode: 'overview' | 'leaf' | 'both';
  process: 'photosynthesis' | 'respiration' | 'shared';
}

export const SCENE_LABELS: SceneLabelConfig[] = [
  {
    id: 'sunlight',
    text: 'Ánh sáng mặt trời',
    dotColor: '#F59E0B',
    viewMode: 'both',
    process: 'photosynthesis',
  },
  {
    id: 'co2',
    text: 'Hấp thụ CO₂ (Quang hợp)',
    dotColor: '#8B5CF6',
    viewMode: 'both',
    process: 'photosynthesis',
  },
  {
    id: 'o2',
    text: 'Thải Oxygen O₂ (Quang hợp)',
    dotColor: '#EF4444',
    viewMode: 'both',
    process: 'photosynthesis',
  },
  {
    id: 'organic',
    text: 'Chất hữu cơ (Glucose, tinh bột)',
    dotColor: '#EAB308',
    viewMode: 'both',
    process: 'shared',
  },
  {
    id: 'water',
    text: 'Nước và chất khoáng',
    dotColor: '#2563EB',
    viewMode: 'overview',
    process: 'photosynthesis',
  },
  {
    id: 'chlorophyll',
    text: 'Hạt diệp lục (Lục lạp)',
    dotColor: '#10B981',
    viewMode: 'leaf',
    process: 'photosynthesis',
  },
  {
    id: 'stomata',
    text: 'Khí khổng (Trao đổi khí)',
    dotColor: '#06B6D4',
    viewMode: 'leaf',
    process: 'shared',
  },
  {
    id: 'mitochondria',
    text: 'Ti thể (Hô hấp tạo ATP)',
    dotColor: '#F97316',
    viewMode: 'leaf',
    process: 'respiration',
  },
  {
    id: 'atp',
    text: 'Năng lượng ATP & Nhiệt năng',
    dotColor: '#FB923C',
    viewMode: 'both',
    process: 'respiration',
  },
  {
    id: 'germination',
    text: 'Hạt nảy mầm & Rễ (Hô hấp mạnh)',
    dotColor: '#F59E0B',
    viewMode: 'overview',
    process: 'respiration',
  },
  {
    id: 'respO2',
    text: 'Hấp thụ Oxygen O₂ (Hô hấp)',
    dotColor: '#0EA5E9',
    viewMode: 'both',
    process: 'respiration',
  },
  {
    id: 'respCo2',
    text: 'Thải CO₂ & Hơi nước H₂O',
    dotColor: '#A855F7',
    viewMode: 'both',
    process: 'respiration',
  },
];
