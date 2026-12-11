import React from 'react';

/**
 * Thông tin một phản ứng hóa học đang diễn ra (đợt sửa 3, việc mới theo
 * yêu cầu người dùng: người dùng không tìm thấy nút "Xem gần phản ứng" nên
 * đổi cách làm — cứ có phản ứng thì hiện thông báo rõ ràng, người dùng tự
 * zoom bằng chuột để xem).
 */
export interface ActiveReactionInfo {
  /** Khóa duy nhất của lần phản ứng này (instanceId + mã phản ứng). */
  key: string;
  /** Tên bình chứa đang phản ứng (vd "Cốc thủy tinh 250 ml"). */
  vesselName: string;
  /** Phương trình cân bằng (chỉ số dưới Unicode, vd "Zn + 2HCl → ZnCl₂ + H₂↑"). */
  equation: string;
  /** Tên gọi ngắn gọn, tiếng Việt (vd "Kẽm tác dụng với axit clohiđric"). */
  nameVi: string;
  /** Tiến trình 0..1 (đọc từ instanceState.reactionProgress). */
  progress: number;
}

export interface CompletedReactionInfo {
  /** Id của bình chứa (để nút "Xem thẻ kết quả" chọn đúng bình). */
  instanceId: string;
  vesselName: string;
  equation: string;
  /** Tên gọi ngắn gọn, tiếng Việt. */
  nameVi: string;
  /** Hiện tượng quan sát được, tiếng Việt. */
  observations: string[];
  /** 'tỏa nhiệt' | 'thu nhiệt' | 'không đổi rõ rệt'. */
  thermal: 'tỏa nhiệt' | 'thu nhiệt' | 'không đổi rõ rệt';
  /** Nhiệt độ cuối phản ứng (°C). */
  tempEndC: number;
}

interface ReactionInProgressBannerProps {
  /** Phản ứng đang diễn ra (null = không có). */
  active: ActiveReactionInfo | null;
  /** Thông báo "đã kết thúc" — ở lại tới khi người dùng đóng (đợt sửa 3.4). */
  completed: CompletedReactionInfo | null;
  /** Nút "Xem gần phản ứng" đã bật chưa (để đổi nhãn nút). */
  isCloseupActive: boolean;
  /** Bấm nút "Xem gần" — gọi handleToggleReactionCloseup của viewport. */
  onCloseup: () => void;
  /** Bấm × để ẩn băng-rôn của lần phản ứng này. */
  onDismiss: () => void;
  /** Bấm "Xem thẻ kết quả" — chọn bình chứa để mở thẻ Kết Quả Phản Ứng. */
  onViewResult?: (instanceId: string) => void;
}

/**
 * Băng-rôn "Đang có phản ứng hóa học!" — hiển thị ở tầng overlay của khung
 * 3D (không cần mở panel nào), hiện ngay khi một phản ứng bắt đầu và còn
 * diễn ra; khi phản ứng kết thúc thì đổi thành thông báo "Phản ứng đã kết
 * thúc!" kèm phương trình + hiện tượng + trạng thái nhiệt, Ở LẠI tới khi
 * người dùng bấm × đóng (đợt sửa 3.4 — trước đây chỉ hiện 4 giây nên dễ
 * trôi qua mất). Không chặn thao tác: khung ngoài pointer-events-none, chỉ
 * các nút bên trong nhận chuột.
 */
export const ReactionInProgressBanner: React.FC<ReactionInProgressBannerProps> = ({
  active,
  completed,
  isCloseupActive,
  onCloseup,
  onDismiss,
  onViewResult,
}) => {
  if (!active && !completed) return null;

  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-[60] w-[min(560px,calc(100%-24px))] -translate-x-1/2">
      {active && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto rounded-2xl border-2 border-amber-300 bg-amber-500/95 px-4 py-3 text-slate-950 shadow-[0_10px_36px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-start gap-2.5">
            <span className="text-[26px] leading-none" aria-hidden>
              ⚗️
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-extrabold leading-tight">
                Đang có phản ứng hóa học!
              </div>
              <div className="mt-0.5 font-mono text-[13px] font-bold leading-snug">
                {active.equation}
              </div>
              <div className="mt-0.5 text-[12px] font-semibold leading-snug text-slate-900/85">
                {active.nameVi} — trong {active.vesselName} ·{' '}
                {Math.round(active.progress * 100)}%
              </div>
              {/* Thanh tiến trình phản ứng */}
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-950/25"
                role="progressbar"
                aria-valuenow={Math.round(active.progress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-slate-950 transition-[width] duration-150"
                  style={{ width: `${Math.round(active.progress * 100)}%` }}
                />
              </div>
              <div className="mt-1.5 text-[12px] font-semibold text-slate-900/85">
                🔍 Cuộn chuột để phóng to xem — hoặc bấm “Xem gần” để camera
                lại sát bình chứa.
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[16px] font-extrabold leading-none text-slate-900/70 hover:bg-slate-950/10 hover:text-slate-950 cursor-pointer"
              title="Ẩn thông báo này"
              aria-label="Ẩn thông báo phản ứng"
            >
              ×
            </button>
          </div>
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={onCloseup}
              disabled={isCloseupActive}
              className={`rounded-[9px] px-3 py-1.5 text-[12.5px] font-extrabold cursor-pointer transition-colors ${
                isCloseupActive
                  ? 'bg-slate-950/15 text-slate-900/60 cursor-default'
                  : 'bg-slate-950 text-amber-300 hover:bg-slate-800'
              }`}
              title={
                isCloseupActive
                  ? 'Camera đang ở gần bình chứa rồi'
                  : 'Đưa camera lại sát bình chứa đang phản ứng'
              }
            >
              {isCloseupActive ? '👁️ Đang xem gần' : '🔍 Xem gần phản ứng'}
            </button>
          </div>
        </div>
      )}

      {!active && completed && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto rounded-2xl border-2 border-emerald-300 bg-emerald-500/95 px-4 py-2.5 text-slate-950 shadow-[0_10px_36px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-start gap-2.5">
            <span className="text-[22px] leading-none" aria-hidden>
              ✅
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-extrabold leading-tight">
                Phản ứng đã kết thúc!
              </div>
              <div className="mt-0.5 font-mono text-[12.5px] font-bold leading-snug">
                {completed.equation}
              </div>
              <div className="mt-0.5 text-[12px] font-semibold text-slate-900/85">
                {completed.nameVi} — trong {completed.vesselName}
              </div>
              {/* Hiện tượng + trạng thái nhiệt (đợt sửa 3.4, LỖI 4): thông
                  báo này ở lại tới khi người dùng đóng nên phải tự nó đã
                  là một thẻ kết quả thu gọn, không chỉ một dòng chữ. */}
              {completed.observations.length > 0 && (
                <ul className="mt-1.5 text-[12px] font-semibold leading-snug text-slate-900/85 space-y-0.5 list-disc pl-4">
                  {completed.observations.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              )}
              <div className="mt-1 text-[12px] font-semibold text-slate-900/85">
                {completed.thermal === 'tỏa nhiệt'
                  ? '🔥 Phản ứng tỏa nhiệt'
                  : completed.thermal === 'thu nhiệt'
                    ? '❄️ Phản ứng thu nhiệt'
                    : '🌡️ Nhiệt độ không đổi rõ rệt'}
                {' · '}
                {completed.tempEndC}°C
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[16px] font-extrabold leading-none text-slate-900/70 hover:bg-slate-950/10 hover:text-slate-950 cursor-pointer"
              title="Ẩn thông báo này"
              aria-label="Ẩn thông báo phản ứng đã kết thúc"
            >
              ×
            </button>
          </div>
          {onViewResult && (
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => onViewResult(completed.instanceId)}
                className="rounded-[9px] px-3 py-1.5 text-[12.5px] font-extrabold cursor-pointer transition-colors bg-slate-950 text-emerald-300 hover:bg-slate-800"
                title="Chọn bình chứa để mở thẻ Kết Quả Phản Ứng đầy đủ"
              >
                📋 Xem thẻ kết quả
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
