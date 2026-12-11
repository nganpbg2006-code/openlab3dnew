/**
 * gasWarning.ts — Cảnh báo khí hiện ~3 giây (thay tủ hút).
 *
 * Tran quyết 13:00 +07 ngày 2026-12-04: XÓA tủ hút luôn. Các mức chặn đỏ
 * "phải bật tủ hút mới được mở bình khí" ở các bài Na+Cl₂, Fe+Cl₂, Na+H₂O,
 * P+O₂ (và Al) được thay bằng cảnh báo khí: khi học sinh mở bình khí /
 * làm bước có khí thoát ra thì hiện dòng cảnh báo khí trong khoảng 3 giây
 * rồi tự tắt, KHÔNG chặn thao tác.
 *
 * Kho dùng chung cho toàn bộ khung 3D (bám mẫu naClDangerStore): engine
 * gọi showGasWarning(...) khi thao tác làm khí thoát ra; banner mount
 * không điều kiện trong LabViewport3D nên cảnh báo hiện bất cứ khi nào.
 */

/** Cảnh báo khí hiện trong bao lâu (mili giây) rồi tự tắt. */
export const GAS_WARNING_DURATION_MS = 3000;

export interface GasWarningSnapshot {
  /** Nội dung cảnh báo khí đang hiện, null khi không có. */
  message: string | null;
  /** Mốc giờ (ms) lúc cảnh báo bắt đầu hiện. */
  shownAtMs: number;
}

const listeners = new Set<() => void>();
let snapshot: GasWarningSnapshot = { message: null, shownAtMs: 0 };
let clearTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

/** Đăng ký theo dõi cảnh báo khí; trả về hàm hủy đăng ký. */
export function subscribeGasWarning(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ảnh chụp trạng thái cảnh báo khí hiện tại (dùng với useSyncExternalStore). */
export function getGasWarningSnapshot(): GasWarningSnapshot {
  return snapshot;
}

/**
 * Hiện cảnh báo khí; tự tắt sau GAS_WARNING_DURATION_MS.
 * Gọi lại trong khi đang hiện thì thay nội dung và tính lại 3 giây.
 */
export function showGasWarning(message: string): void {
  if (clearTimer) clearTimeout(clearTimer);
  snapshot = { message, shownAtMs: Date.now() };
  clearTimer = setTimeout(() => {
    snapshot = { message: null, shownAtMs: 0 };
    clearTimer = null;
    emit();
  }, GAS_WARNING_DURATION_MS);
  emit();
}

/** Tắt cảnh báo khí ngay (khi làm lại thí nghiệm). */
export function clearGasWarning(): void {
  if (clearTimer) {
    clearTimeout(clearTimer);
    clearTimer = null;
  }
  if (snapshot.message === null) return;
  snapshot = { message: null, shownAtMs: 0 };
  emit();
}
