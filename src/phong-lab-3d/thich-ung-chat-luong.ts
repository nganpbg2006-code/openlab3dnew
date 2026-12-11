/**
 * Chất lượng render tự điều chỉnh theo thiết bị (Tran 14:07 +07 ngày
 * 2026-12-04: app phải mượt 60 FPS cả trên điện thoại yếu).
 *
 * - `getDeviceQualityTier`: chọn mức trần ngay từ đầu theo thiết bị
 *   (điện thoại cảm ứng / ít CPU / ít RAM / màn nhỏ → mức thấp hơn).
 * - `createQualityGovernor`: trong lúc đang chạy hoạt hình/kéo thả, đo
 *   thời gian từng khung hình; khung hình chậm liên tục thì hạ độ phân
 *   giải render (pixelRatio) rồi tắt bóng đổ; nhanh trở lại thì tăng dần.
 *   Chỉ đo khi khung hình chạy liên tiếp (renderer on-demand nên lúc rảnh
 *   không có khung hình để đo — không tính khoảng rảnh vào FPS).
 */

export type QualityTier = 'low' | 'medium' | 'high';

export const MIN_TOUCH_TARGET_PX = 40;
export const PHONE_BREAKPOINT_PX = 768;
export const TABLET_BREAKPOINT_PX = 1200;

/** Độ phân giải render tối đa theo mức (nhân với devicePixelRatio). */
export const QUALITY_MAX_PIXEL_RATIO: Record<QualityTier, number> = {
  low: 1.25,
  medium: 1.5,
  high: 2,
};

/** Các nấc pixelRatio mà governor bước qua khi máy chậm (cao → thấp). */
export const PIXEL_RATIO_STEPS = [2, 1.5, 1.25, 1] as const;

export interface DeviceQualityInput {
  isSoftwareGl: boolean;
  isCoarsePointer: boolean;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  screenWidth: number;
}

export function getDeviceQualityTier(input: DeviceQualityInput): QualityTier {
  if (input.isSoftwareGl) return 'low';
  // Điện thoại màn nhỏ + cảm ứng: bắt đầu ở mức trung bình để giữ 60 FPS.
  if (input.isCoarsePointer && input.screenWidth < PHONE_BREAKPOINT_PX) {
    return 'medium';
  }
  // Máy yếu (ít CPU/RAM): mức thấp.
  if (
    (typeof input.hardwareConcurrency === 'number' && input.hardwareConcurrency <= 4) ||
    (typeof input.deviceMemory === 'number' && input.deviceMemory <= 4)
  ) {
    return 'low';
  }
  return 'high';
}

export interface QualityGovernor {
  /** Ghi nhận một khung hình (chỉ gọi khi khung hình chạy liên tiếp). */
  observeFrame: (frameMs: number, nowMs: number) => 'down' | 'up' | null;
  /** Nấc pixelRatio hiện tại (chỉ số trong PIXEL_RATIO_STEPS). */
  currentStep: () => number;
  /** pixelRatio hiện tại. */
  currentPixelRatio: () => number;
  /** Có nên tắt bóng đổ không (máy vẫn chậm ở nấc thấp nhất). */
  shadowsOff: () => boolean;
}

/** Khung hình chậm hơn 24 ms (~dưới 42 FPS) thì hạ chất lượng. */
export const GOVERNOR_SLOW_FRAME_MS = 24;
/** Khung hình nhanh hơn 14 ms (~trên 70 FPS) thì tăng chất lượng lại. */
export const GOVERNOR_FAST_FRAME_MS = 14;

export function createQualityGovernor(maxPixelRatio: number): QualityGovernor {
  let stepIndex = PIXEL_RATIO_STEPS.findIndex((r) => r <= maxPixelRatio);
  if (stepIndex < 0) stepIndex = PIXEL_RATIO_STEPS.length - 1;
  let shadowsOff = false;
  let windowStartMs: number | null = null;
  let windowFrames = 0;
  let windowTotalMs = 0;
  let lastChangeMs = 0;
  let fastWindows = 0;

  const observeFrame = (frameMs: number, nowMs: number): 'down' | 'up' | null => {
    if (windowStartMs === null) {
      windowStartMs = nowMs;
      windowFrames = 0;
      windowTotalMs = 0;
    }
    windowFrames += 1;
    windowTotalMs += frameMs;
    const elapsedMs = nowMs - windowStartMs;

    // Phản ứng nhanh khi khung hình tụt nặng (< ~29 FPS kéo dài >= 750ms) để hết giật tức thì.
    if (
      elapsedMs >= 750 &&
      windowFrames >= 8 &&
      windowTotalMs / windowFrames > 34 &&
      nowMs - lastChangeMs >= 900
    ) {
      windowStartMs = null;
      windowFrames = 0;
      windowTotalMs = 0;
      fastWindows = 0;
      if (stepIndex < PIXEL_RATIO_STEPS.length - 1) {
        stepIndex += 1;
        lastChangeMs = nowMs;
        return 'down';
      }
      if (!shadowsOff) {
        shadowsOff = true;
        lastChangeMs = nowMs;
        return 'down';
      }
      return null;
    }

    // Đánh giá mỗi cửa sổ ~2 giây khung hình liên tiếp.
    if (elapsedMs < 2000 || windowFrames < 20) return null;
    const avgMs = windowTotalMs / windowFrames;
    windowStartMs = null;
    windowFrames = 0;
    windowTotalMs = 0;
    if (nowMs - lastChangeMs < 2000) return null;
    if (avgMs > GOVERNOR_SLOW_FRAME_MS) {
      fastWindows = 0;
      if (stepIndex < PIXEL_RATIO_STEPS.length - 1) {
        stepIndex += 1;
        lastChangeMs = nowMs;
        return 'down';
      }
      if (!shadowsOff) {
        shadowsOff = true;
        lastChangeMs = nowMs;
        return 'down';
      }
      return null;
    }
    if (avgMs < GOVERNOR_FAST_FRAME_MS) {
      fastWindows += 1;
      // Cần 3 cửa sổ nhanh liên tiếp mới tăng lại (tránh dao động).
      if (fastWindows >= 3) {
        fastWindows = 0;
        if (shadowsOff) {
          shadowsOff = false;
          lastChangeMs = nowMs;
          return 'up';
        }
        if (stepIndex > 0) {
          stepIndex -= 1;
          lastChangeMs = nowMs;
          return 'up';
        }
      }
      return null;
    }
    fastWindows = 0;
    return null;
  };

  return {
    observeFrame,
    currentStep: () => stepIndex,
    currentPixelRatio: () => PIXEL_RATIO_STEPS[stepIndex],
    shadowsOff: () => shadowsOff,
  };
}
