import { useSyncExternalStore } from 'react';
import {
  getGasWarningSnapshot,
  subscribeGasWarning,
} from '../../phong-lab-3d/canh-bao-khi';

/**
 * GasWarningBanner.tsx — Dòng cảnh báo khí hiện ~3 giây (thay tủ hút).
 *
 * Tran quyết 13:00 +07 ngày 2026-12-04: xóa tủ hút; khi mở bình khí /
 * làm bước có khí thoát ra thì hiện cảnh báo khí khoảng 3 giây rồi tự
 * tắt, KHÔNG chặn thao tác. Banner này mount không điều kiện trong
 * LabViewport3D (như các danger banner khác), pointer-events-none nên
 * không chặn bấm.
 *
 * Vị trí top-[24vh] để không đè lên banner đỏ/vàng của các bài
 * (AlO2 đỏ pt-[36vh]/vàng top-[34vh], PO2 đỏ pt-[46vh]/vàng top-[44vh]).
 */
export default function GasWarningBanner() {
  const snapshot = useSyncExternalStore(
    subscribeGasWarning,
    getGasWarningSnapshot,
  );
  if (!snapshot.message) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-[24vh] z-[70] -translate-x-1/2">
      <div className="flex items-center gap-2 rounded-lg border border-amber-400/60 bg-amber-500/95 px-3 py-2 text-[13px] font-semibold text-amber-950 shadow-lg shadow-black/40">
        <span aria-hidden>🌬️</span>
        <span>{snapshot.message}</span>
        <span className="text-[11px] font-normal text-amber-900/80">
          (tự tắt sau 3 giây)
        </span>
      </div>
    </div>
  );
}
