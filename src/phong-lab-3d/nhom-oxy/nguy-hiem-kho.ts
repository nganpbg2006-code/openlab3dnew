import type { AlO2DangerSpec } from './dong-co';

/**
 * alO2DangerStore.ts — Kho trạng thái cảnh báo 2 mức của thí nghiệm
 * Đốt bột nhôm trong không khí (4Al + 3O₂ → 2Al₂O₃), dùng chung cho
 * toàn bộ khung 3D. Bám mẫu feClDangerStore.ts.
 *
 * Banner đỏ / bảng vàng mount không điều kiện trong LabViewport3D nên
 * cảnh báo hiện bất cứ khi nào có nguy hiểm — không phụ thuộc panel nào
 * đang mở hay đang chọn dụng cụ nào. Chỉ là cảnh báo, không chặn thao
 * tác (banner pointer-events-none), tự ẩn khi học sinh sửa lại đúng.
 */

export interface AlO2DangerSnapshot {
  /** Cảnh báo mức ĐỎ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  danger: AlO2DangerSpec | null;
  /** Cảnh báo mức VÀNG đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  warning: AlO2DangerSpec | null;
}

const listeners = new Set<() => void>();
let snapshot: AlO2DangerSnapshot = {
  danger: null,
  warning: null,
};

function emit() {
  listeners.forEach((listener) => listener());
}

/** Đăng ký theo dõi cảnh báo; trả về hàm hủy đăng ký. */
export function subscribeAlO2Danger(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ảnh chụp trạng thái cảnh báo hiện tại (dùng với useSyncExternalStore). */
export function getAlO2DangerSnapshot(): AlO2DangerSnapshot {
  return snapshot;
}

/** Đặt cảnh báo mức đỏ (null = tắt). */
export function setAlO2Danger(danger: AlO2DangerSpec | null): void {
  if (snapshot.danger?.id === danger?.id) return;
  snapshot = { ...snapshot, danger };
  emit();
}

/** Đặt cảnh báo mức vàng (null = tắt). */
export function setAlO2Warning(warning: AlO2DangerSpec | null): void {
  if (snapshot.warning?.id === warning?.id) return;
  snapshot = { ...snapshot, warning };
  emit();
}

/** Đặt cả hai mức cảnh báo cùng lúc (từ resolveAlO2Dangers). */
export function setAlO2Alerts(
  danger: AlO2DangerSpec | null,
  warning: AlO2DangerSpec | null,
): void {
  if (snapshot.danger?.id === danger?.id && snapshot.warning?.id === warning?.id) {
    return;
  }
  snapshot = { ...snapshot, danger, warning };
  emit();
}

/** Xóa mọi cảnh báo (khi làm lại thí nghiệm). */
export function clearAlO2Alerts(): void {
  if (snapshot.danger === null && snapshot.warning === null) return;
  snapshot = { ...snapshot, danger: null, warning: null };
  emit();
}
