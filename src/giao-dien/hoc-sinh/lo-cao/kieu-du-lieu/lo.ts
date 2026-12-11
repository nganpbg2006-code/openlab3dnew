export type CameraPreset = 'front' | 'top' | 'hearth' | 'iso';

export interface FurnaceState {
  hasIronOre: boolean;
  hasCoke: boolean;
  hasLimestone: boolean;
  isCharging: boolean;
  hotBlastActive: boolean;
  hotBlastIntensity: 'standard' | 'boost';
  slagTapOpen: boolean;
  ironTapOpen: boolean;
  ironLevel: number; // [0.0, 1.0]
  slagLevel: number; // [0.0, 1.0]
  hearthTemp: number; // °C (25 to 1800)
  showTemperatureZones: boolean;
  showLabels: boolean;
  showSteelModal: boolean;
  showReactionsModal: boolean;
  showGuideModal: boolean;
  autoCycleActive: boolean;
  soundEnabled: boolean;
  cameraPreset: CameraPreset;
  activeStep: number; // 1 to 6
}

export interface AnchorScreenPos {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface GuidedStep {
  step: number;
  title: string;
  instruction: string;
  observation: string;
}

export const GUIDED_STEPS: GuidedStep[] = [
  {
    step: 1,
    title: 'Bước 1: Quan sát cấu tạo lò cao (Hình 13.6)',
    instruction: 'Quan sát mặt cắt dọc lò cao: miệng nạp liệu ở đỉnh, ống thoát khí lò cao (trên phải), 2 ống thổi không khí nóng (dưới), cửa tháo xỉ (trái, cao) và cửa tháo gang (phải, sát đáy).',
    observation: 'Cửa tháo xỉ đặt cao hơn cửa tháo gang vì xỉ lỏng nhẹ hơn nên nổi lên trên lớp gang lỏng.',
  },
  {
    step: 2,
    title: 'Bước 2: Nạp nguyên liệu từ đỉnh lò',
    instruction: 'Đảm bảo chọn đủ 3 nguyên liệu (Quặng sắt, Than cốc, Đá vôi) và bật công tắc "Nạp nguyên liệu".',
    observation: 'Hỗn hợp quặng sắt (nâu đỏ), than cốc (đen xám) và đá vôi (trắng ngà) rơi qua chuông nạp liệu xuống thân lò.',
  },
  {
    step: 3,
    title: 'Bước 3: Thổi không khí nóng ngược dòng',
    instruction: 'Bật công tắc "Thổi không khí nóng" từ 2 ống phía dưới đi ngược chiều lên trên.',
    observation: 'Than cốc cháy tỏa nhiệt lên tới ~1800°C, tạo khí CO khử quặng sắt thành gang lỏng (>95% Fe) lắng xuống đáy và xỉ lỏng nổi ở trên; khí lò cao thoát ra ở ống trên phải.',
  },
  {
    step: 4,
    title: 'Bước 4: Mở cửa tháo xỉ và cửa tháo gang',
    instruction: 'Khi nồi lò đã tích lũy đủ xỉ lỏng và gang lỏng, mở "Cửa tháo xỉ" (bên trái) và "Cửa tháo gang" (bên phải).',
    observation: 'Lớp xỉ lỏng nhẹ hơn chảy ra ở cửa trên bên trái; lớp gang lỏng nặng hơn chảy ra ở cửa đáy bên phải.',
  },
  {
    step: 5,
    title: 'Bước 5: Thử nghiệm thiếu nguyên liệu',
    instruction: 'Thử bỏ chọn "Than cốc" hoặc "Đá vôi" hoặc tắt "Không khí nóng" để quan sát hệ quả.',
    observation: 'Thiếu than cốc hoặc không khí nóng làm lò nguội và ngừng tạo gang; thiếu đá vôi làm tạp chất không tạo thành xỉ lỏng dễ chảy.',
  },
  {
    step: 6,
    title: 'Bước 6: Từ gang luyện thành thép & Làm lại',
    instruction: 'Nhấn "Gang → Thép" trên thanh công cụ để tìm hiểu cách luyện gang thành thép, hoặc nhấn "Làm lại (Reset)" để đưa lò về trạng thái ban đầu.',
    observation: 'Từ gang (>95% sắt, 2–5% carbon), người ta giảm hàm lượng carbon (<2%) và thêm kim loại khác để thu được thép bền, dẻo hơn.',
  },
];
