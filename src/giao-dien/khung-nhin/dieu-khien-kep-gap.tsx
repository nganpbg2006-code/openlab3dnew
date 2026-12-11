import React from 'react';
import { Hand, Info } from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import type { TongsNearbyAction } from '../../nghiep-vu/kep-gap-mang-mau';

/**
 * Bảng điều khiển kẹp gắp kim loại dài (~15 cm, Inox 304) trong device
 * sheet của viewport — Smart Pickup & Release (đặc tả Tran 2026-12-05).
 *
 * Chỉ đọc instanceState + gọi callback — KHÔNG tự ghi instanceState
 * (việc gắp/thả do LabViewport3D và App quản, đúng action như kéo-thả).
 * Nút "Gắp mẫu" / "Thả mẫu" chỉ bật khi kẹp đang ở gần mẫu/mục tiêu
 * đúng cặp (vòng sáng gợi ý trong khung 3D cũng hiện cùng lúc đó);
 * ngoài ra nút mờ đi — không khóa bước, không chẩn đoán, chỉ là gợi ý
 * tương tác như vòng sáng.
 */
export interface TongsControlsProps {
  instance: SceneInstance;
  /** Hành động gắp/thả gần nhất của kẹp (null = không có mẫu/mục tiêu gần kẹp). */
  nearbyAction: TongsNearbyAction | null;
  /** Chạy hành động gần nhất (giống hệt thả chuột khi kéo-thả tới đó). */
  onPerformAction: () => void;
}

const BTN_PRIMARY =
  'w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40';

const HELD_LABEL: Record<string, string> = {
  zinc: 'hạt kẽm (5,0 g)',
  'ph-strip': 'mẩu giấy pH',
  'iron-wire': 'dây sắt xoắn',
};

export const TongsControls: React.FC<TongsControlsProps> = ({
  instance,
  nearbyAction,
  onPerformAction,
}) => {
  const st = instance.instanceState;
  const holdingSodium = Boolean(st.naClTongsHolding);
  const heldKind = st.tongsHeldKind ?? 'none';
  const holding =
    holdingSodium || (heldKind !== undefined && heldKind !== 'none');
  const heldLabel = holdingSodium
    ? 'mẩu natri'
    : HELD_LABEL[heldKind as string] ?? 'mẫu vật';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
        <Hand className="h-4 w-4 shrink-0 text-sky-300" />
        Kẹp gắp kim loại dài (~15 cm)
      </div>
      <p className="text-[12px] leading-relaxed text-slate-300">
        {holding
          ? `Kẹp đang giữ ${heldLabel} — kéo kẹp tới mục tiêu rồi bấm "Thả mẫu".`
          : 'Kẹp đang trống — kéo kẹp lại gần mẫu vật (mẩu natri, hạt kẽm, mẩu giấy pH, dây sắt xoắn) rồi bấm "Gắp mẫu".'}
      </p>
      <button
        type="button"
        onClick={onPerformAction}
        disabled={!nearbyAction}
        className={BTN_PRIMARY}
      >
        {nearbyAction
          ? nearbyAction.action === 'grab'
            ? `🔧 ${nearbyAction.labelVi}`
            : `📥 ${nearbyAction.labelVi}`
          : holding
            ? 'Thả mẫu (kéo kẹp tới mục tiêu trước)'
            : 'Gắp mẫu (kéo kẹp lại gần mẫu vật trước)'}
      </button>
      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Gắp được: mẩu natri (lọ đã mở nắp), hạt kẽm, mẩu giấy pH/quỳ,
          dây sắt xoắn. Thả được: muỗng đốt, đèn cồn, bình clo, cốc/ống
          nghiệm, đĩa Petri, mặt kính đồng hồ.
        </span>
      </p>
    </div>
  );
};
