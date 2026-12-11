import React from 'react';
import * as THREE from 'three';
import {
  BENT_IRON_BASE_MASS_G,
  type FeAgNO3RatioMode,
  computeFeAgNO3SolutionColors,
  resolveFeAgNO3Stoichiometry,
} from '../../phong-lab-3d/fe-agno3-3d';

interface FeAgNO3ReactionCardProps {
  visible: boolean;
  progress: number;
  isDipped: boolean;
  isReacting: boolean;
  isExcessAgNO3: boolean;
  molarRatioK?: number;
  ratioMode?: FeAgNO3RatioMode;
  ironMassG?: number;
  agNO3Mmol?: number;
  vesselLabel: string;
  expanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
  onChangeRatioMode?: (mode: FeAgNO3RatioMode, kOverride?: number) => void;
  onChangeMolarRatioK?: (k: number) => void;
  onChangeIronMassG?: (massG: number) => void;
  onReplayReaction?: () => void;
}

const _swatchBody = new THREE.Color();
const _swatchEmissive = new THREE.Color();
const _swatchCap = new THREE.Color();
const _swatchMeniscus = new THREE.Color();

/**
 * Thẻ Thông Tin Phản Ứng Fe + AgNO₃ theo 3 trường hợp tỉ lệ mol k = n_AgNO3 / n_Fe.
 * Tự động cập nhật phương trình, trạng thái lượng chất, sản phẩm và hiện tượng quan sát.
 */
export const FeAgNO3ReactionCard: React.FC<FeAgNO3ReactionCardProps> = ({
  visible,
  progress,
  isDipped,
  isReacting,
  isExcessAgNO3,
  molarRatioK,
  ratioMode = 'auto',
  ironMassG = BENT_IRON_BASE_MASS_G,
  agNO3Mmol = 30,
  vesselLabel,
  expanded,
  onToggleExpand,
  onClose,
  onChangeRatioMode,
  onChangeMolarRatioK,
  onChangeIronMassG,
  onReplayReaction,
}) => {
  if (!visible) return null;

  const clampedP = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clampedP * 100);
  const done = pct >= 99;

  const stoich = resolveFeAgNO3Stoichiometry({
    ironMassG,
    agNO3Mmol,
    ratioMode,
    molarRatioK: ratioMode !== 'auto' ? molarRatioK : undefined,
    excessAgNO3: isExcessAgNO3,
  });

  computeFeAgNO3SolutionColors(
    clampedP,
    isExcessAgNO3,
    _swatchBody,
    _swatchEmissive,
    _swatchCap,
    _swatchMeniscus,
    stoich.k,
  );
  const currentSwatchHex = `#${_swatchBody.getHexString().toUpperCase()}`;

  const statusText = !isDipped
    ? done
      ? stoich.feDissolvedCompletely
        ? 'Đã nhấc thanh sắt · Fe đã tan hết'
        : 'Đã rút thanh sắt · Còn lớp Ag↓ bám'
      : `Đã rút thanh sắt · ${pct}%`
    : done
      ? 'Phản ứng hoàn tất'
      : isReacting
        ? `Đang phản ứng · ${pct}%`
        : `Đang nhúng · ${pct}%`;

  const statusTone = !isDipped
    ? 'bg-slate-500/25 text-slate-200 border-slate-300/25'
    : done
      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-300/35'
      : 'bg-cyan-500/25 text-cyan-200 border-cyan-300/35';

  const qualBadgeClass =
    stoich.caseNumber === 1
      ? stoich.caseId === 'exact-fe2'
        ? 'bg-emerald-500/25 text-emerald-200 border-emerald-300/40'
        : 'bg-sky-500/25 text-sky-200 border-sky-300/40'
      : stoich.caseNumber === 2
        ? 'bg-lime-500/25 text-lime-200 border-lime-300/40'
        : 'bg-amber-500/25 text-amber-200 border-amber-300/40';

  const currentColorLabel =
    pct < 6
      ? 'Không màu'
      : stoich.caseNumber === 1
        ? stoich.colorLabelVi
        : stoich.caseNumber === 2
          ? pct < 45
            ? 'Thoáng xanh lục nhạt'
            : stoich.colorLabelVi
          : pct < 35
            ? 'Thoáng xanh lục nhạt (GĐ 1)'
            : stoich.colorLabelVi;

  if (!expanded) {
    return (
      <div className="pointer-events-auto max-w-[330px] rounded-xl border border-white/20 bg-slate-950/92 shadow-lg px-3 py-2 text-slate-100">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-emerald-300 truncate">
              {stoich.equationPrimary}
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {statusText} · {stoich.statusLabelVi}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleExpand}
              className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-300/30 text-[10px] font-semibold text-emerald-200 cursor-pointer transition-colors"
            >
              Xem chi tiết
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Ẩn thẻ phản ứng"
              className="w-6 h-6 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 text-xs flex items-center justify-center cursor-pointer transition-colors"
            >
              ×
            </button>
          </div>
        </div>
      </div>
    );
  }

  const modeButtons: Array<{ id: FeAgNO3RatioMode; label: string }> = [
    { id: 'auto', label: 'Tự động (mol)' },
    { id: 'deficient', label: 'Thiếu' },
    { id: 'exact-fe2', label: 'Vừa đủ Fe(II)' },
    { id: 'intermediate', label: 'Trung gian' },
    { id: 'excess-fe3', label: 'Dư Fe(III)' },
  ];

  const kDisplay = stoich.k.toFixed(2).replace('.', ',');
  const nFeMmolDisplay = (stoich.nFeMol * 1000).toFixed(2).replace('.', ',');
  const nAgMmolDisplay = (stoich.nAgNO3Mol * 1000).toFixed(2).replace('.', ',');

  return (
    <div className="pointer-events-auto w-[348px] sm:w-[376px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-110px)] overflow-y-auto rounded-2xl border border-white/25 bg-slate-950/94 shadow-2xl p-3.5 text-slate-100 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-extrabold tracking-wide text-emerald-300">
              🧪 PHẢN ỨNG Fe + AgNO₃
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
              TH {stoich.caseNumber}/3
            </span>
          </div>
          {vesselLabel && (
            <div className="text-[10px] text-slate-300 truncate mt-0.5">
              Vật chứa: {vesselLabel}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleExpand}
            className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-medium text-slate-200 cursor-pointer transition-colors"
          >
            Thu gọn
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Ẩn thẻ thông tin"
            className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs flex items-center justify-center cursor-pointer transition-colors"
          >
            ×
          </button>
        </div>
      </div>

      {/* Trạng thái chạy & màu dung dịch theo thời gian thực */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusTone}`}
        >
          {isDipped && !done && (
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-pulse" />
          )}
          {statusText}
        </span>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-200">
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/50 inline-block shadow-inner transition-colors duration-200"
            style={{ backgroundColor: currentSwatchHex }}
          />
          <span className="truncate max-w-[145px]" title={currentColorLabel}>
            {currentColorLabel}
          </span>
        </div>
      </div>

      {/* Thanh tiến trình chuyển màu mượt */}
      <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-150"
          style={{
            width: `${pct}%`,
            background:
              stoich.caseNumber === 1
                ? 'linear-gradient(90deg, #e2e8f0, #A8D5BA)'
                : stoich.caseNumber === 2
                  ? `linear-gradient(90deg, #A8D5BA, ${stoich.targetColorHex})`
                  : 'linear-gradient(90deg, #A8D5BA, #C88A2B)',
          }}
        />
      </div>

      {/* Tỉ lệ mol k = n(AgNO3) / n(Fe) & Bộ chọn chế độ định tính / định lượng */}
      <div className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">
            Tỉ lệ mol k = n(AgNO₃) / n(Fe)
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${qualBadgeClass}`}
          >
            {stoich.qualitativeTag} · k = {kDisplay}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-mono text-slate-200">
          <div className="bg-black/25 rounded-lg px-2 py-1">
            n(Fe) = <span className="text-white font-semibold">{nFeMmolDisplay} mmol</span>
          </div>
          <div className="bg-black/25 rounded-lg px-2 py-1">
            n(AgNO₃) = <span className="text-white font-semibold">{nAgMmolDisplay} mmol</span>
          </div>
        </div>

        {onChangeRatioMode && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1">
              {modeButtons.map((btn) => {
                const active = ratioMode === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => onChangeRatioMode(btn.id)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-500/30 border-emerald-300/60 text-emerald-100'
                        : 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-300'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>

            {ratioMode === 'auto' && onChangeIronMassG && (
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Khối lượng mẫu Fe:</span>
                  <span className="font-mono text-white font-semibold">
                    {ironMassG.toFixed(2).replace('.', ',')} g
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[0.1, 0.17, 0.22, 0.56, 8.5].map((presetG) => (
                    <button
                      key={presetG}
                      type="button"
                      onClick={() => onChangeIronMassG(presetG)}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono border cursor-pointer ${
                        Math.abs(ironMassG - presetG) < 0.015
                          ? 'bg-cyan-500/30 border-cyan-300/60 text-cyan-100'
                          : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-300'
                      }`}
                    >
                      {presetG.toFixed(2).replace('.', ',')}g
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(ratioMode === 'intermediate' ||
              ratioMode === 'deficient' ||
              ratioMode === 'excess-fe3') &&
              onChangeMolarRatioK && (
                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span>Điều chỉnh tỉ lệ k:</span>
                    <span className="font-mono text-amber-200 font-semibold">
                      k = {kDisplay}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={
                      ratioMode === 'deficient'
                        ? 0.2
                        : ratioMode === 'intermediate'
                          ? 2.05
                          : 3.0
                    }
                    max={
                      ratioMode === 'deficient'
                        ? 1.9
                        : ratioMode === 'intermediate'
                          ? 2.95
                          : 5.0
                    }
                    step={0.05}
                    value={
                      ratioMode === 'deficient'
                        ? Math.min(1.9, Math.max(0.2, stoich.k))
                        : ratioMode === 'intermediate'
                          ? Math.min(2.95, Math.max(2.05, stoich.k))
                          : Math.min(5.0, Math.max(3.0, stoich.k))
                    }
                    onChange={(e) => onChangeMolarRatioK(parseFloat(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
              )}
          </div>
        )}
      </div>

      {/* Phương trình hóa học */}
      <div className="rounded-xl bg-white/10 border border-white/15 px-2.5 py-2 space-y-1">
        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
          Phương trình hóa học
        </div>
        <div className="font-mono text-[12px] font-bold text-white leading-snug">
          {stoich.equationPrimary}
        </div>
        {stoich.equationSecondary && (
          <div className="font-mono text-[10.5px] text-amber-200/95 leading-snug">
            {stoich.equationSecondary}
          </div>
        )}
      </div>

      {/* Sản phẩm sau phản ứng */}
      <div className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2 space-y-1">
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
          Sản phẩm thu được
        </div>
        <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
          {stoich.productsListVi.map((prod) => (
            <li key={prod}>{prod}</li>
          ))}
        </ul>
      </div>

      {/* Giải thích & Hiện tượng */}
      <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-200">
        <div>
          <span className="font-bold text-cyan-200">Giải thích: </span>
          {stoich.explanationVi}
        </div>
        <div>
          <span className="font-bold text-emerald-200">Hiện tượng: </span>
          {stoich.phenomenonVi}
        </div>
      </div>

      {onReplayReaction && done && isDipped && (
        <button
          type="button"
          onClick={onReplayReaction}
          className="w-full py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-300/40 text-[11px] font-bold text-emerald-200 cursor-pointer transition-colors"
        >
          ↻ Chạy lại hiệu ứng chuyển màu
        </button>
      )}
    </div>
  );
};
