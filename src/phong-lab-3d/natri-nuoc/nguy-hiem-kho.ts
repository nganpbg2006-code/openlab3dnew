import type { NaH2ODangerSpec } from './dong-co';

/**
 * naH2ODangerStore.ts — Kho trạng thái cảnh báo 2 mức của thí nghiệm
 * Natri tác dụng với nước (2Na + 2H₂O → 2NaOH + H₂↑), dùng chung cho toàn
 * bộ khung 3D. Bám mẫu naClDangerStore.ts / feClDangerStore.ts.
 *
 * Banner đỏ / bảng vàng mount không điều kiện trong LabViewport3D nên
 * cảnh báo hiện bất cứ khi nào có nguy hiểm — không phụ thuộc panel nào
 * đang mở hay đang chọn dụng cụ nào. Chỉ là cảnh báo, không chặn thao
 * tác (banner pointer-events-none), tự ẩn khi học sinh sửa lại đúng.
 *
 * với thí nghiệm Natri + Clo nên sống trong naClDangerStore (kho dùng
 * chung cho cả hai thí nghiệm clo).
 */
export interface NaH2ODangerSnapshot {
  /** Cảnh báo mức ĐỎ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  danger: NaH2ODangerSpec | null;
  /** Cảnh báo mức VÀNG đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  warning: NaH2ODangerSpec | null;
}

const listeners = new Set<() => void>();
let snapshot: NaH2ODangerSnapshot = {
  danger: null,
  warning: null,
};

function emit() {
  listeners.forEach((listener) => listener());
}

/** Đăng ký theo dõi cảnh báo; trả về hàm hủy đăng ký. */
export function subscribeNaH2ODanger(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ảnh chụp trạng thái cảnh báo hiện tại (dùng với useSyncExternalStore). */
export function getNaH2ODangerSnapshot(): NaH2ODangerSnapshot {
  return snapshot;
}

/** Đặt cảnh báo mức đỏ (null = tắt). */
export function setNaH2ODanger(danger: NaH2ODangerSpec | null): void {
  if (snapshot.danger?.id === danger?.id) return;
  snapshot = { ...snapshot, danger };
  emit();
}

/** Đặt cảnh báo mức vàng (null = tắt). */
export function setNaH2OWarning(warning: NaH2ODangerSpec | null): void {
  if (snapshot.warning?.id === warning?.id) return;
  snapshot = { ...snapshot, warning };
  emit();
}

/** Đặt cả hai mức cảnh báo cùng lúc (từ resolveNaH2ODangers). */
export function setNaH2OAlerts(
  danger: NaH2ODangerSpec | null,
  warning: NaH2ODangerSpec | null,
): void {
  if (snapshot.danger?.id === danger?.id && snapshot.warning?.id === warning?.id) {
    return;
  }
  snapshot = { ...snapshot, danger, warning };
  emit();
}

/** Xóa mọi cảnh báo (khi làm lại thí nghiệm). */
export function clearNaH2OAlerts(): void {
  if (snapshot.danger === null && snapshot.warning === null) return;
  snapshot = { ...snapshot, danger: null, warning: null };
  emit();
}
