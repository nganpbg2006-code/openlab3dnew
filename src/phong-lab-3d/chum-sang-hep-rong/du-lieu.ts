export type BeamSlitPlateId = 'single' | 'parallel' | 'fan';
export type BeamSlitMode = 'none' | 'single' | 'parallel' | 'divergent' | 'convergent';
export type BeamKitCameraPreset = 'default' | 'top' | 'closeup';

export interface BeamKitState {
  acPlugged: boolean;
  outletPowerOn: boolean;
  lampOn: boolean;
  installedPlate: BeamSlitPlateId | null;
  fanVariant: 'divergent' | 'convergent';
  darkMode: boolean;
  showRayDiagram: boolean;
  cameraPreset: BeamKitCameraPreset;
  boxAngleDeg: number;
  isDragging: boolean;
  snapPreview: boolean;
}

export const BEAM_KIT_MAX_CORD_REACH_M = 1.45;
export const KIT_LOCAL_TOP_Y = 0;
export const KIT_GROUND_OFFSET = 0.002; // box.min.y === 0.002 so components sit cleanly on bench
export const PAPER_THICKNESS = 0.0007;
export const PAPER_BOTTOM_Y = KIT_LOCAL_TOP_Y + 0.0006;
export const PAPER_TOP_Y = PAPER_BOTTOM_Y + PAPER_THICKNESS; // 0.0013 < 0.002 (zero Z-fighting)

// Real-world metric scale (1 unit = 1 meter)
export const RAY_BOX_LENGTH = 0.14; // 14 cm along local +X
export const RAY_BOX_HEIGHT = 0.07; // 7 cm along Y
export const RAY_BOX_WIDTH = 0.07;  // 7 cm along Z

// A3 sheet (42 cm x 29.7 cm)
export const PAPER_WIDTH = 0.42;
export const PAPER_DEPTH = 0.297;
export const PAPER_CENTER_X = 0.065;
export const PAPER_CENTER_Z = 0.0;

export const PAPER_BOUNDS = {
  minX: PAPER_CENTER_X - PAPER_WIDTH / 2,
  maxX: PAPER_CENTER_X + PAPER_WIDTH / 2,
  minZ: PAPER_CENTER_Z - PAPER_DEPTH / 2,
  maxZ: PAPER_CENTER_Z + PAPER_DEPTH / 2,
};

// Local workspace drag limits around the A3 paper & tray (meters)
export const KIT_DRAG_LIMITS = {
  minX: -0.34,
  maxX: 0.34,
  minZ: -0.24,
  maxZ: 0.24,
};

export const INITIAL_RAY_BOX_POS = {
  x: -0.185,
  z: 0.0,
  yaw: 0.0,
};

// Natural resting pose for the 2-prong AC plug lying flat behind-left on the bench
export const CORD_REST_ANCHOR = {
  x: -0.37,
  y: KIT_LOCAL_TOP_Y + 0.018,
  z: -0.17,
};

export const PLATE_REST_POSES: Record<
  BeamSlitPlateId,
  { x: number; z: number; yaw: number }
> = {
  single: { x: -0.15, z: 0.205, yaw: 0.06 },
  parallel: { x: -0.06, z: 0.205, yaw: -0.03 },
  fan: { x: 0.03, z: 0.205, yaw: 0.04 },
};

export function resolveSlitMode(
  installedPlate: BeamSlitPlateId | null,
  fanVariant: 'divergent' | 'convergent',
): BeamSlitMode {
  if (!installedPlate) return 'none';
  if (installedPlate === 'fan') return fanVariant;
  return installedPlate;
}

export function getBeamObservationNote(
  lampOn: boolean,
  mode: BeamSlitMode,
  snapPreview = false,
  hasMainsPower = true,
): string {
  if (!hasMainsPower) {
    return lampOn
      ? 'Công tắc đỏ đang BẬT nhưng đèn chưa sáng do chưa có điện 220V — Hãy mở nắp Ổ điện âm sàn SINOAMIGO và cắm phích 2 chấu vào ổ.'
      : 'Bộ đèn chưa cắm điện 220V — Hãy mở nắp Ổ điện âm sàn SINOAMIGO dưới mép bàn, kéo hoặc bấm phích cắm 2 chấu vào ổ rồi bật công tắc đỏ.';
  }
  if (!lampOn) {
    return 'Đã có điện 220V nhưng đèn đang tắt. Bấm công tắc đỏ trên hộp đèn hoặc nút nguồn để bật nguồn sáng.';
  }
  if (snapPreview) {
    return 'Thả tấm chắn để lắp khít vào rãnh trượt trước hộp đèn.';
  }
  switch (mode) {
    case 'single':
      return 'Hình 15.3: Chùm sáng hẹp song song đi sát mặt giấy trắng — có thể xem là một tia sáng.';
    case 'parallel':
      return 'Hình 15.2b: Các tia sáng song song đi thẳng trên mặt giấy trắng, không giao nhau.';
    case 'divergent':
      return 'Hình 15.2c: Chùm sáng phân kì loe rộng dần trên mặt giấy theo hướng truyền.';
    case 'convergent':
      return 'Chùm sáng hội tụ tại một điểm sáng trên mặt giấy (d = 21 cm) rồi giao nhau tỏa ra.';
    case 'none':
      return 'Đã tháo khe hẹp — ánh sáng từ bóng đèn tỏa rộng trên mặt giấy trắng.';
  }
}
