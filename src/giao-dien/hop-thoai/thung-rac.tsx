import React, { useState } from 'react';
import { Trash2, RotateCcw, X, AlertTriangle } from 'lucide-react';
import { TrashedEquipmentItem } from '../../nghiep-vu/kieu-du-lieu';
import { EquipmentThumbnailSvg } from '../chung/anh-thu-nho-thiet-bi-svg';

interface TrashBinModalProps {
  isOpen: boolean;
  items: TrashedEquipmentItem[];
  isDarkMode?: boolean;
  onClose: () => void;
  onRestoreItem: (trashId: string) => void;
  onRestoreAll: () => void;
  onPermanentDeleteItem: (trashId: string) => void;
}

function formatDeletedTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return '';
  }
}

export const TrashBinModal: React.FC<TrashBinModalProps> = ({
  isOpen,
  items,
  isDarkMode = true,
  onClose,
  onRestoreItem,
  onRestoreAll,
  onPermanentDeleteItem,
}) => {
  const [confirmPermanentId, setConfirmPermanentId] = useState<string | null>(
    null,
  );

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thùng rác thiết bị"
      onClick={onClose}
      className="fixed inset-0 z-[95] bg-slate-950/65 flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[540px] max-h-[min(82dvh,640px)] flex flex-col rounded-[16px] border shadow-[0_24px_64px_rgba(0,0,0,0.68)] overflow-hidden ${
          isDarkMode
            ? 'bg-[#0A1628] border-[#264166] text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div
          className={`px-4 py-3.5 border-b flex items-center justify-between gap-3 shrink-0 ${
            isDarkMode ? 'border-slate-800 bg-[#0D1C34]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                isDarkMode
                  ? 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                  : 'bg-rose-50 text-rose-600 border border-rose-200'
              }`}
            >
              <Trash2 className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-extrabold leading-tight truncate">
                Thùng rác thiết bị
              </h2>
              <p
                className={`text-[12px] mt-0.5 tabular-nums ${
                  isDarkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {items.length > 0
                  ? `${items.length} thiết bị đang chờ xử lý · Lưu bền vững khi tải lại`
                  : 'Chưa có thiết bị nào trong thùng rác'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setConfirmPermanentId(null);
                  onRestoreAll();
                }}
                className={`h-8 px-3 rounded-[8px] text-[12px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isDarkMode
                    ? 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/35'
                    : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục tất cả</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`w-8 h-8 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer ${
                isDarkMode
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'
              }`}
              aria-label="Đóng thùng rác"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-2.5">
          {items.length === 0 ? (
            <div
              className={`py-12 px-4 text-center rounded-[12px] border border-dashed ${
                isDarkMode
                  ? 'border-slate-800 text-slate-400'
                  : 'border-slate-200 text-slate-500'
              }`}
            >
              <Trash2 className="w-8 h-8 mx-auto mb-2.5 opacity-45" />
              <p className="text-[14px] font-semibold">Thùng rác đang trống</p>
              <p className="text-[12.5px] mt-1 max-w-[360px] mx-auto leading-relaxed">
                Khi bạn xóa một thiết bị khỏi phòng thí nghiệm hoặc danh mục, thiết bị sẽ được giữ tại đây để khôi phục hoặc xóa vĩnh viễn.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const isConfirming = confirmPermanentId === item.trashId;
              const timeStr = formatDeletedTime(item.deletedAt);
              const originLabel =
                item.deletedFrom === 'catalog'
                  ? 'Danh mục thiết bị'
                  : 'Phòng thí nghiệm 3D';

              return (
                <div
                  key={item.trashId}
                  className={`p-3 rounded-[12px] border transition-colors ${
                    isDarkMode
                      ? 'bg-[#0E1E38] border-slate-800 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-[9px] bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                      <EquipmentThumbnailSvg
                        archetype={item.archetype || 'solid-cylinder'}
                        assetId={item.assetId}
                        className="w-9 h-9"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-bold truncate">
                        {item.nameVi}
                      </div>
                      <div
                        className={`text-[11.5px] mt-0.5 flex items-center gap-1.5 flex-wrap tabular-nums ${
                          isDarkMode ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        <span>{originLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{item.assetId}</span>
                        {timeStr && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{timeStr}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {isConfirming ? (
                    <div
                      className={`mt-2.5 pt-2.5 border-t flex items-center justify-between gap-2 flex-wrap ${
                        isDarkMode ? 'border-rose-500/30' : 'border-rose-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-rose-400">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Xóa vĩnh viễn khỏi toàn bộ dữ liệu hệ thống?</span>
                      </div>
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => setConfirmPermanentId(null)}
                          className={`h-8 px-3 rounded-[8px] text-[12px] font-semibold cursor-pointer transition-colors ${
                            isDarkMode
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                          }`}
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmPermanentId(null);
                            onPermanentDeleteItem(item.trashId);
                          }}
                          className="h-8 px-3 rounded-[8px] bg-rose-600 hover:bg-rose-500 text-white text-[12px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                        >
                          Xác nhận xóa vĩnh viễn
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`mt-2.5 pt-2.5 border-t flex items-center justify-end gap-2 ${
                        isDarkMode ? 'border-slate-800' : 'border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onRestoreItem(item.trashId)}
                        className={`h-8 px-3 rounded-[8px] text-[12px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                          isDarkMode
                            ? 'bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/40'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Khôi phục</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmPermanentId(item.trashId)}
                        className={`h-8 px-3 rounded-[8px] text-[12px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                          isDarkMode
                            ? 'bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 border border-rose-500/40'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa vĩnh viễn</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
