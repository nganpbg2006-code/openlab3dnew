import React from 'react';
import {
  BookOpenText,
  Droplets,
  FlaskConical,
  Info,
  Palette,
  Scissors,
} from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import {
  LITMUS_EXPLANATION_VI,
  PH_PAPER_INFO_VI,
  classifyPh,
} from '../../phong-lab-3d/giay-ph/dong-co';
import { PH_PAPER_STRIP_COUNT } from '../../phong-lab-3d/3d-giay-ph';

/**
 * Bảng điều khiển Giấy chỉ thị pH vạn năng trong device sheet của viewport
 * (chỉ đọc instanceState + gọi callback — KHÔNG tự ghi instanceState,
 * để việc đo pH / xé giấy / so màu do LabViewport3D và App quản).
 *
 * Hai dạng:
 *  - Tập giấy (ph-paper-booklet): mở/gấp tập, lấy 1 mẩu giấy, thông tin SGK.
 *  - Mẩu giấy rời (ph-paper-strip): thẻ kết quả pH, nhỏ giọt từ pipette,
 *    so màu với bảng chuẩn.
 */
export interface PhPaperControlsProps {
  instance: SceneInstance;
  /** true = tập giấy (booklet), false = mẩu giấy rời (strip). */
  isBooklet: boolean;
  /** Tập giấy đang có trên bàn (để mẩu giấy so màu với bảng chuẩn). */
  bookletInstance: SceneInstance | null;
  onToggleOpen: () => void;
  onTearStrip: () => void;
  onDropFromPipette: () => void;
  onColorMatch: () => void;
  /** Có pipette nào trên bàn đã hút dung dịch (để nhỏ 1 giọt lên giấy). */
  canDropFromPipette: boolean;
  /** Tên dung dịch trong pipette (VD: "HCl 1 M") — null khi chưa có. */
  pipetteLiquidLabel: string | null;
}

const BTN_PRIMARY =
  'w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_GHOST =
  'w-full rounded-lg border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-500/20 disabled:cursor-not-allowed disabled:opacity-40';

export const PhPaperControls: React.FC<PhPaperControlsProps> = ({
  instance,
  isBooklet,
  bookletInstance,
  onToggleOpen,
  onTearStrip,
  onDropFromPipette,
  onColorMatch,
  canDropFromPipette,
  pipetteLiquidLabel,
}) => {
  const st = instance.instanceState;
  const stripsLeft = st.phStripsLeft ?? PH_PAPER_STRIP_COUNT;
  const isOpen = Boolean(st.phPaperOpen);
  const measured = st.phStripState === 'measured';
  const measuredPh = typeof st.phMeasuredPh === 'number' ? st.phMeasuredPh : null;
  const measuredColor = st.phMeasuredColorHex ?? '#FACC15';
  const cls = measuredPh !== null ? classifyPh(measuredPh) : null;
  const phLabel =
    measuredPh === null
      ? '—'
      : measuredPh === 7
        ? 'pH = 7'
        : `pH ≈ ${Number.isInteger(measuredPh) ? measuredPh : measuredPh.toFixed(1)}`;
  const bookletOpen = Boolean(bookletInstance?.instanceState.phPaperOpen);

  return (
    <div className="space-y-3">
      {/* Trạng thái tập giấy / mẩu giấy */}
      <div className="flex items-center gap-2">
        <BookOpenText className="h-4 w-4 shrink-0 text-sky-300" />
        <span className="text-sm font-semibold text-slate-100">
          {isBooklet ? 'Tập giấy chỉ thị pH vạn năng' : 'Mẩu giấy chỉ thị pH'}
        </span>
        <span
          className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${
            isBooklet
              ? isOpen
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-slate-500/15 text-slate-300'
              : measured
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-amber-500/15 text-amber-300'
          }`}
        >
          {isBooklet
            ? isOpen
              ? 'Đang mở'
              : 'Đang gấp'
            : measured
              ? 'Đã đo'
              : 'Chưa đo'}
        </span>
      </div>

      {isBooklet ? (
        <>
          <p className="text-xs leading-relaxed text-slate-300">
            Còn <b className="text-amber-300">{stripsLeft}/{PH_PAPER_STRIP_COUNT}</b> mẩu
            giấy trong tập. Bấm vào bìa tập giấy trên bàn để mở/gấp, bấm vào
            xấp giấy vàng bên trái để xé 1 mẩu.
          </p>
          <button type="button" className={BTN_PRIMARY} onClick={onToggleOpen}>
            {isOpen ? '📕 Gấp tập giấy lại' : '📖 Mở tập giấy ra'}
          </button>
          <button
            type="button"
            className={BTN_GHOST}
            onClick={onTearStrip}
            disabled={!isOpen || stripsLeft <= 0}
          >
            <span className="inline-flex items-center gap-1.5">
              <Scissors className="h-4 w-4" /> Lấy 1 mẩu giấy pH
            </span>
          </button>
          {!isOpen && (
            <p className="text-xs text-amber-300">
              Tập giấy đang gấp — mở tập giấy ra trước rồi mới xé được giấy.
            </p>
          )}
          {stripsLeft <= 0 && (
            <p className="text-xs text-amber-300">
              Tập giấy đã hết mẩu giấy — lấy tập giấy mới từ tủ thiết bị.
            </p>
          )}
        </>
      ) : (
        <>
          {/* Thẻ kết quả pH (glassmorphism, nhỏ gọn). */}
          {measured && measuredPh !== null && cls ? (
            <div className="rounded-xl border border-white/20 bg-slate-900/90 p-3 shadow-lg">
              <div className="flex items-center gap-3">
                <span
                  className="h-10 w-10 shrink-0 rounded-lg border border-black/20 shadow-inner"
                  style={{ backgroundColor: measuredColor }}
                  title={`Màu giấy sau khi đo: ${measuredColor}`}
                />
                <div className="min-w-0">
                  <div className="text-xl font-black leading-none text-white">
                    {phLabel}
                  </div>
                  <div
                    className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      cls.env === 'acid'
                        ? 'bg-red-500/25 text-red-200'
                        : cls.env === 'base'
                          ? 'bg-violet-500/25 text-violet-200'
                          : 'bg-emerald-500/25 text-emerald-200'
                    }`}
                  >
                    {cls.labelVi}
                  </div>
                </div>
              </div>
              {st.phMeasuredSourceLabel && (
                <p className="mt-2 text-xs text-slate-200">
                  <FlaskConical className="mr-1 inline h-3.5 w-3.5" />
                  {st.phMeasuredSourceLabel}
                </p>
              )}
              {st.phMeasuredExplanation && (
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {st.phMeasuredExplanation}
                </p>
              )}
              {st.phBleaching && (
                <p className="mt-2 rounded-lg bg-amber-500/15 px-2 py-1 text-xs text-amber-200">
                  ⚠️ Nước bromine đang tẩy màu giấy — màu cam sẽ nhạt dần
                  sang trắng ngà trong vài giây (tính oxi hóa của Br₂).
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-slate-300">
              Mẩu giấy chưa đo. Kéo mẩu giấy nhúng nhẹ đầu giấy vào ống
              nghiệm đang có dung dịch, hoặc đặt giấy lên bàn rồi nhỏ 1 giọt
              dung dịch từ pipette lên giữa dải giấy.
            </p>
          )}

          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={onDropFromPipette}
            disabled={measured || !canDropFromPipette}
          >
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="h-4 w-4" />
              {canDropFromPipette
                ? `Nhỏ 1 giọt ${pipetteLiquidLabel ?? 'dung dịch'} lên giấy`
                : 'Nhỏ 1 giọt từ pipette lên giấy'}
            </span>
          </button>
          {!canDropFromPipette && !measured && (
            <p className="text-xs text-amber-300">
              Chưa có pipette nào hút dung dịch trên bàn — dùng pipette hút
              dung dịch từ lọ trước (bấm vào pipette trong bảng điều khiển).
            </p>
          )}
          <button
            type="button"
            className={BTN_GHOST}
            onClick={onColorMatch}
            disabled={!measured || !bookletInstance}
          >
            <span className="inline-flex items-center gap-1.5">
              <Palette className="h-4 w-4" /> So màu với bảng pH
            </span>
          </button>
          {measured && !bookletInstance && (
            <p className="text-xs text-amber-300">
              Cần có tập giấy pH trên bàn để so màu với bảng chuẩn.
            </p>
          )}
          {measured &&
            bookletInstance &&
            !bookletOpen &&
            st.phMatchHighlight !== true && (
              <p className="text-xs text-amber-300">
                Tập giấy đang gấp — bấm &ldquo;So màu&rdquo; sẽ tự mở tập
                giấy và khoanh sáng ô pH đúng.
              </p>
            )}
          {measured && (
            <p className="text-xs text-slate-400">
              Mẩu giấy đã đo giữ nguyên màu — xé mẩu mới để đo lại dung dịch
              khác.
            </p>
          )}
        </>
      )}

      {/* Kiến thức SGK: giấy vạn năng & quỳ tím. */}
      <details className="rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2">
        <summary className="cursor-pointer text-xs font-semibold text-sky-200">
          <Info className="mr-1 inline h-3.5 w-3.5" />
          Vì sao giấy đổi màu? (SGK — quỳ tím & giấy vạn năng)
        </summary>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {PH_PAPER_INFO_VI}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {LITMUS_EXPLANATION_VI}
        </p>
      </details>
    </div>
  );
};
