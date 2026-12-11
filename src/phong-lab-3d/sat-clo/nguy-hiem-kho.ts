import type { FeClDangerSpec } from './dong-co';

/**
 * feClDangerStore.ts — Kho trạng thái cảnh báo 2 mức của thí nghiệm
 * Dây sắt cháy trong khí Clo (2Fe + 3Cl₂ → 2FeCl₃), dùng chung cho toàn
 * bộ khung 3D. Bám mẫu naClDangerStore.ts.
 *
 * Banner đỏ / bảng vàng mount không điều kiện trong LabViewport3D nên
 * cảnh báo hiện bất cứ khi nào có nguy hiểm — không phụ thuộc panel nào
 * đang mở hay đang chọn dụng cụ nào. Chỉ là cảnh báo, không chặn thao
 * tác (banner pointer-events-none), tự ẩn khi học sinh sửa lại đúng.
 *
 * với thí nghiệm Natri + Clo nên sống trong naClDangerStore (kho dùng
 * chung cho cả hai thí nghiệm clo).
 */

export interface FeClDangerSnapshot {
  /** Cảnh báo mức ĐỎ đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  danger: FeClDangerSpec | null;
  /** Cảnh báo mức VÀNG đang kích hoạt (ưu tiên cao nhất), null khi không có. */
  warning: FeClDangerSpec | null;
}

const listeners = new Set<() => void>();
let snapshot: FeClDangerSnapshot = {
  danger: null,
  warning: null,
};

function emit() {
  listeners.forEach((listener) => listener());
}

/** Đăng ký theo dõi cảnh báo; trả về hàm hủy đăng ký. */
export function subscribeFeClDanger(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ảnh chụp trạng thái cảnh báo hiện tại (dùng với useSyncExternalStore). */
export function getFeClDangerSnapshot(): FeClDangerSnapshot {
  return snapshot;
}

/** Đặt cảnh báo mức đỏ (null = tắt). */
export function setFeClDanger(danger: FeClDangerSpec | null): void {
  if (snapshot.danger?.id === danger?.id) return;
  snapshot = { ...snapshot, danger };
  emit();
}

/** Đặt cảnh báo mức vàng (null = tắt). */
export function setFeClWarning(warning: FeClDangerSpec | null): void {
  if (snapshot.warning?.id === warning?.id) return;
  snapshot = { ...snapshot, warning };
  emit();
}

/** Đặt cả hai mức cảnh báo cùng lúc (từ resolveFeClDangers). */
export function setFeClAlerts(
  danger: FeClDangerSpec | null,
  warning: FeClDangerSpec | null,
): void {
  if (snapshot.danger?.id === danger?.id && snapshot.warning?.id === warning?.id) {
    return;
  }
  snapshot = { ...snapshot, danger, warning };
  emit();
}

/** Xóa mọi cảnh báo (khi làm lại thí nghiệm). */
export function clearFeClAlerts(): void {
  if (snapshot.danger === null && snapshot.warning === null) return;
  snapshot = { ...snapshot, danger: null, warning: null };
  emit();
}
