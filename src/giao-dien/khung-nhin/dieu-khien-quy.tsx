import React from 'react';
import { Droplets, FlaskConical, Info, Layers, Scissors } from 'lucide-react';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';
import { LITMUS_EXPLANATION_VI } from '../../phong-lab-3d/giay-ph/dong-co';
import { LITMUS_STRIP_COUNT } from '../../phong-lab-3d/giay-quy-3d';

/**
 * Bảng điều khiển giấy quỳ tím trong device sheet của viewport
 * (chỉ đọc instanceState + gọi callback — KHÔNG tự ghi instanceState,
 * để việc đo / xé quỳ do LabViewport3D và App quản).
 *
 * Hai dạng:
 *  - Tập quỳ (litmus-paper-booklet-blue/red): lấy 1 mẩu quỳ, thông tin SGK.
 *  - Mẩu quỳ rời (litmus-paper-strip-blue/red): thẻ kết quả acid/base,
 *    nhỏ giọt từ pipette. Quỳ chỉ phân biệt acid / base, KHÔNG cho số pH.
 */
export interface LitmusControlsProps {
  instance: SceneInstance;
  /** true = tập quỳ, false = mẩu quỳ rời. */
  isBooklet: boolean;
  /** Màu gốc của quỳ: 'blue' (quỳ xanh) | 'red' (quỳ đỏ). */
  kind: 'blue' | 'red';
  onTearStrip: () => void;
  onDropFromPipette: () => void;
  /** Có pipette nào trên bàn đã hút dung dịch (để nhỏ 1 giọt lên quỳ). */
  canDropFromPipette: boolean;
  /** Tên dung dịch trong pipette (VD: "HCl 1 M") — null khi chưa có. */
  pipetteLiquidLabel: string | null;
}

const BTN_PRIMARY =
  'w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40';
const BTN_GHOST =
  'w-full rounded-lg border border-slate-500/40 bg-slate-500/10 px-3 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-500/20 disabled:cursor-not-allowed disabled:opacity-40';

export const LitmusControls: React.FC<LitmusControlsProps> = ({
  instance,
  isBooklet,
  kind,
  onTearStrip,
  onDropFromPipette,
  canDropFromPipette,
  pipetteLiquidLabel,
}) => {
  const st = instance.instanceState;
  const stripsLeft = st.litmusStripsLeft ?? LITMUS_STRIP_COUNT;
  const measured = st.litmusStripState === 'measured';
  const measuredPh =
    typeof st.litmusMeasuredPh === 'number' ? st.litmusMeasuredPh : null;
  const measuredColor =
    st.litmusMeasuredColorHex ??
    (kind === 'blue' ? '#2563EB' : '#DC2626');
  const kindVi = kind === 'blue' ? 'Quỳ xanh' : 'Quỳ đỏ';
  const phLabel =
    measuredPh === null
      ? '—'
      : measuredPh === 7
        ? 'pH = 7'
        : `pH ≈ ${Number.isInteger(measuredPh) ? measuredPh : measuredPh.toFixed(1)}`;

  return (
    <div className="space-y-3">
      {/* Trạng thái tập quỳ / mẩu quỳ */}
      <div className="flex items-center gap-2">
        <Layers className="h-4 w-4 shrink-0 text-sky-300" />
        <span className="text-sm font-semibold text-slate-100">
          {isBooklet ? `Tập giấy quỳ ${kind === 'blue' ? 'xanh' : 'đỏ'}` : `Mẩu giấy ${kindVi.toLowerCase()}`}
        </span>
        <span
          className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${
            isBooklet
              ? 'bg-slate-500/15 text-slate-300'
              : measured
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-amber-500/15 text-amber-300'
          }`}
        >
          {isBooklet ? 'Tập quỳ' : measured ? 'Đã đo' : 'Chưa đo'}
        </span>
      </div>

      {isBooklet ? (
        <>
          <p className="text-xs leading-relaxed text-slate-300">
            Còn <b className="text-amber-300">{stripsLeft}/{LITMUS_STRIP_COUNT}</b> mẩu
            quỳ {kind === 'blue' ? 'xanh' : 'đỏ'} trong tập. Bấm vào xấp quỳ
            màu trên bàn để xé 1 mẩu, rồi nhúng vào dung dịch để thử acid / base.
          </p>
          <button
            type="button"
            className={BTN_PRIMARY}
            onClick={onTearStrip}
            disabled={stripsLeft <= 0}
          >
            <span className="inline-flex items-center gap-1.5">
              <Scissors className="h-4 w-4" /> Lấy 1 mẩu {kindVi.toLowerCase()}
            </span>
          </button>
          {stripsLeft <= 0 && (
            <p className="text-xs text-amber-300">
              Tập quỳ đã hết mẩu — lấy tập quỳ mới từ tủ thiết bị.
            </p>
          )}
          <p className="text-xs leading-relaxed text-slate-400">
            Quỳ tím chỉ phân biệt acid / base (đỏ ↔ xanh), không cho số pH.
            Muốn biết pH gần đúng, dùng Giấy chỉ thị pH vạn năng.
          </p>
        </>
      ) : (
        <>
          {/* Thẻ kết quả quỳ tím (glassmorphism, nhỏ gọn). */}
          {measured && measuredPh !== null ? (
            <div className="rounded-xl border border-white/20 bg-slate-900/90 p-3 shadow-lg">
              <div className="flex items-center gap-3">
                <span
                  className="h-10 w-10 shrink-0 rounded-lg border border-black/20 shadow-inner"
                  style={{ backgroundColor: measuredColor }}
                  title={`Màu quỳ sau khi đo: ${measuredColor}`}
                />
                <div className="min-w-0">
                  <div className="text-base font-black leading-snug text-white">
                    {st.litmusMeasuredExplanation ?? phLabel}
                  </div>
                  <div className="mt-1 text-xs text-slate-300">{phLabel}</div>
                </div>
              </div>
              {st.litmusMeasuredSourceLabel && (
                <p className="mt-2 text-xs text-slate-200">
                  <FlaskConical className="mr-1 inline h-3.5 w-3.5" />
                  {st.litmusMeasuredSourceLabel}
                </p>
              )}
              {st.litmusBleaching && (
                <p className="mt-2 rounded-lg bg-amber-500/15 px-2 py-1 text-xs text-amber-200">
                  ⚠️ Nước bromine đang tẩy màu quỳ — màu sẽ nhạt dần sang
                  trắng ngà trong vài giây (tính oxi hóa của Br₂), không đọc
                  được acid/base từ mẩu quỳ này.
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-slate-300">
              Mẩu quỳ chưa đo. Kéo mẩu quỳ nhúng nhẹ đầu quỳ vào ống nghiệm
              đang có dung dịch, hoặc đặt quỳ lên bàn rồi nhỏ 1 giọt dung dịch
              từ pipette lên giữa dải quỳ. Quỳ đổi màu trong 0,8 giây.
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
                ? `Nhỏ 1 giọt ${pipetteLiquidLabel ?? 'dung dịch'} lên quỳ`
                : 'Nhỏ 1 giọt từ pipette lên quỳ'}
            </span>
          </button>
          {!canDropFromPipette && !measured && (
            <p className="text-xs text-amber-300">
              Chưa có pipette nào hút dung dịch trên bàn — dùng pipette hút
              dung dịch từ lọ trước (bấm vào pipette trong bảng điều khiển).
            </p>
          )}
          {measured && (
            <p className="text-xs text-slate-400">
              Mẩu quỳ đã đo giữ nguyên màu — xé mẩu mới để đo lại dung dịch
              khác. Quỳ đổi màu thuận nghịch trong dung dịch, nhưng mẩu đã
              nhúng thì không dùng lại.
            </p>
          )}
        </>
      )}

      {/* Kiến thức SGK: quỳ tím. */}
      <details className="rounded-lg border border-slate-500/30 bg-slate-800/40 px-3 py-2">
        <summary className="cursor-pointer text-xs font-semibold text-sky-200">
          <Info className="mr-1 inline h-3.5 w-3.5" />
          Vì sao quỳ tím đổi màu? (SGK — quỳ tím)
        </summary>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {LITMUS_EXPLANATION_VI}
        </p>
      </details>
    </div>
  );
};
