import {
  getLatestWorldSimulation,
  markOpticLensCracked,
} from '../quang-hoc-laser-3d';
import type { FocusDangerAssessment } from './kieu-du-lieu';

/**
 * Kho trạng thái cảnh báo vỡ kính dùng chung cho toàn bộ khung 3D.
 *
 * Vấn đề gốc (đợt sửa 3): việc theo dõi nguy hiểm + tích lũy vết nứt sống
 * trong `LaserOpticsControls`, mà panel này chỉ được mount khi dụng cụ đang
 * chọn là laser/quang học — nên khi người dùng đang xem thiết bị khác (hoặc
 * không chọn dụng cụ nào) thì cảnh báo đỏ lớn không hiện dù thấu kính vẫn
 * đang kề đèn laser. Kho này tách logic theo dõi ra khỏi panel: chỉ cần
 * khung 3D đang mở là có người theo dõi nguy hiểm, bất kể panel nào đang mở.
 *
 * - Poll 200 ms qua `getLatestWorldSimulation().focusDanger` (mô phỏng thế
 *   giới được tính lại trong vòng lặp render của bàn quang học).
 * - Vết nứt tích lũy: thấu kính ở trong vùng nguy hiểm ≥ 3 giây tích lũy thì
 *   nứt (không tự lành; chỉ nút “Đặt lại” mới xóa, sau khi thay kính mới).
 * - Chỉ MỘT nơi poll + tích lũy (tránh hai bộ đếm chạy song song nếu panel
 *   và banner cùng mount).
 */

export const DANGER_POLL_MS = 200;
/** Thời gian tích lũy trong vùng nguy hiểm trước khi thấu kính nứt (ms). */
export const CRACK_EXPOSURE_MS = 3000;

export interface LaserDangerSnapshot {
  danger: FocusDangerAssessment | null;
  crackedOpticIds: ReadonlySet<string>;
}

/** Id của thấu kính đang chịu nguy hiểm (thấu kính bị chiếu / đặt sát laser). */
export function dangerOpticId(danger: FocusDangerAssessment): string {
  return danger.kind === 'focus'
    ? (danger.victimOpticId ?? danger.sourceLensId)
    : danger.sourceLensId;
}

function dangerKey(danger: FocusDangerAssessment | null): string {
  if (!danger) return 'safe';
  return [
    danger.kind,
    danger.sourceLensId,
    danger.victimOpticId ?? '',
    danger.distanceCm.toFixed(2),
    danger.intensityMwPerCm2.toFixed(0),
  ].join('|');
}

const listeners = new Set<() => void>();
let snapshot: LaserDangerSnapshot = {
  danger: null,
  crackedOpticIds: new Set(),
};
let exposureByOptic = new Map<string, number>();
let crackedOpticIds: ReadonlySet<string> = new Set();
let lastDangerKey = 'safe';
let timer: ReturnType<typeof setInterval> | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function tick() {
  const danger = getLatestWorldSimulation().focusDanger ?? null;
  const key = dangerKey(danger);
  let changed = false;
  if (key !== lastDangerKey) {
    lastDangerKey = key;
    snapshot = { ...snapshot, danger };
    changed = true;
  }
  if (danger) {
    const opticId = dangerOpticId(danger);
    const nextExposure =
      (exposureByOptic.get(opticId) ?? 0) + DANGER_POLL_MS;
    exposureByOptic.set(opticId, nextExposure);
    if (nextExposure >= CRACK_EXPOSURE_MS && !crackedOpticIds.has(opticId)) {
      const next = new Set(crackedOpticIds);
      next.add(opticId);
      crackedOpticIds = next;
      snapshot = { ...snapshot, crackedOpticIds: next };
      changed = true;
      // Nối vết nứt lên mặt kính 3D.
      markOpticLensCracked(opticId, true);
    }
  }
  if (changed) emit();
}

function startPolling() {
  if (timer !== null) return;
  tick();
  timer = setInterval(tick, DANGER_POLL_MS);
}

function stopPolling() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

/** Đăng ký theo dõi cảnh báo; trả về hàm hủy đăng ký. */
export function subscribeLaserDanger(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) startPolling();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopPolling();
  };
}

/** Ảnh chụp trạng thái cảnh báo hiện tại (dùng với useSyncExternalStore). */
export function getLaserDangerSnapshot(): LaserDangerSnapshot {
  return snapshot;
}

/**
 * Xóa trạng thái nứt của một thấu kính (nút “Đặt lại” sau khi thay kính mới).
 * Đồng thời xóa thời gian tích lũy đã qua của thấu kính đó.
 */
export function clearLaserDamage(opticId: string): void {
  exposureByOptic.delete(opticId);
  if (crackedOpticIds.has(opticId)) {
    const next = new Set(crackedOpticIds);
    next.delete(opticId);
    crackedOpticIds = next;
    snapshot = { ...snapshot, crackedOpticIds: next };
    markOpticLensCracked(opticId, false);
    emit();
  }
}
