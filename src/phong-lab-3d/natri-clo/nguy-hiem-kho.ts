import type { NaClDangerSpec } from './dong-co';

/**
 * naClDangerStore.ts — Kho trạng thái cảnh báo 2 mức của thí nghiệm
 * Natri + Clo (2Na + Cl₂ → 2NaCl), dùng chung cho toàn bộ khung 3D.
 *
 * Bám mẫu dangerStore.ts của laser (đợt sửa 3): banner đỏ / bảng vàng
 * mount không điều kiện trong LabViewport3D nên cảnh báo hiện bất cứ khi
 * nào có nguy hiểm — không phụ thuộc panel nào đang mở hay đang chọn
 * dụng cụ nào. Chỉ là cảnh báo, không chặn thao tác (banner
 * pointer-events-none), tự ẩn khi học sinh sửa lại đúng.
 *
 */

export interface NaClDangerSnapshot {
  /** Cảnh báo mức ĐỎ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  danger: NaClDangerSpec | null;
  /** Cảnh báo mức VÀNG đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  warning: NaClDangerSpec | null;
}

const listeners = new Set<() => void>();
let snapshot: NaClDangerSnapshot = {
  danger: null,
  warning: null,
};

function emit() {
  listeners.forEach((listener) => listener());
}

/** Đăng ký theo dõi cảnh báo; trả về hàm hủy đăng ký. */
export function subscribeNaClDanger(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ảnh chụp trạng thái cảnh báo hiện tại (dùng với useSyncExternalStore). */
export function getNaClDangerSnapshot(): NaClDangerSnapshot {
  return snapshot;
}

/** Đặt cảnh báo mức đỏ (null = tắt). */
export function setNaClDanger(danger: NaClDangerSpec | null): void {
  if (snapshot.danger?.id === danger?.id) return;
  snapshot = { ...snapshot, danger };
  emit();
}

/** Đặt cảnh báo mức vàng (null = tắt). */
export function setNaClWarning(warning: NaClDangerSpec | null): void {
  if (snapshot.warning?.id === warning?.id) return;
  snapshot = { ...snapshot, warning };
  emit();
}

/** Đặt cả hai mức cảnh báo cùng lúc (từ resolveNaClDangers). */
export function setNaClAlerts(
  danger: NaClDangerSpec | null,
  warning: NaClDangerSpec | null,
): void {
  if (snapshot.danger?.id === danger?.id && snapshot.warning?.id === warning?.id) {
    return;
  }
  snapshot = { ...snapshot, danger, warning };
  emit();
}

/** Xóa mọi cảnh báo (khi làm lại thí nghiệm). */
export function clearNaClAlerts(): void {
  if (snapshot.danger === null && snapshot.warning === null) return;
  snapshot = { ...snapshot, danger: null, warning: null };
  emit();
}
