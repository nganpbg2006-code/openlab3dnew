import React from 'react';
import { BookOpen, Droplets, FlaskConical, Sparkles, X } from 'lucide-react';
import {
  MNEMONIC_TOKENS,
  type ReactivityElement,
} from '../../phong-lab-3d/day-hoat-dong/du-lieu-day-hoat-dong';

interface ReactivityElementInfoCardProps {
  element: ReactivityElement;
  onClose: () => void;
}

export const ReactivityElementInfoCard: React.FC<
  ReactivityElementInfoCardProps
> = ({ element, onClose }) => {
  return (
    <aside
      aria-label={`Thông tin hóa học của ${element.viName}`}
      className="fixed z-40 right-3 top-14 bottom-16 sm:right-5 sm:top-16 sm:bottom-auto sm:max-h-[calc(100vh-145px)] w-[min(388px,calc(100vw-24px))] flex flex-col rounded-2xl border border-white/15 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Top gradient accent stripe */}
      <div
        className="h-1.5 w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, ${element.gradientTopHex}, ${element.colorHex})`,
        }}
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3.5 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 text-white font-extrabold text-2xl shadow-lg border border-white/25"
            style={{
              background: `linear-gradient(155deg, ${element.gradientTopHex}, ${element.gradientBottomHex})`,
            }}
          >
            {element.symbol}
          </div>

          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h2 className="text-lg font-bold text-slate-50 truncate">
                {element.viName}
              </h2>
              <span className="text-xs font-medium text-slate-400 truncate">
                {element.iupacName}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
              <span className="font-mono-tabular font-semibold text-slate-100">
                M = {element.atomicMass}
              </span>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-tabular">
                Vị trí {element.position}/12
              </span>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span
                className="font-semibold"
                style={{ color: element.gradientTopHex }}
              >
                {element.groupLabel}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          aria-label="Đóng thẻ thông tin"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto lab-scroll px-5 py-4 space-y-4">
        {/* Characteristic Reactions (SGK KHTN 9) */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 tracking-wide">
            <FlaskConical className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Tính chất hóa học đặc trưng (SGK KHTN 9)</span>
          </div>

          {/* 1. Reaction with Water */}
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                Tác dụng với nước (H₂O)
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  element.waterReaction.reacts
                    ? 'text-emerald-400'
                    : 'text-slate-400'
                }`}
              >
                {element.waterReaction.reacts
                  ? 'Có phản ứng'
                  : 'Không phản ứng'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {element.waterReaction.summary}
            </p>
            {element.waterReaction.equations && (
              <div className="pt-1 space-y-1">
                {element.waterReaction.equations.map((eq) => (
                  <div
                    key={eq}
                    className="font-mono-tabular text-[11.5px] text-sky-300 bg-slate-950/75 border border-white/10 rounded-lg px-2.5 py-1.5"
                  >
                    {eq}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Reaction with Dilute Acids */}
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200">
                Dung dịch acid loãng (HCl, H₂SO₄)
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  element.acidReaction.reacts
                    ? 'text-emerald-400'
                    : 'text-slate-400'
                }`}
              >
                {element.acidReaction.reacts
                  ? 'Giải phóng H₂'
                  : element.isNonMetalLandmark
                    ? 'Ranh giới (H)'
                    : 'Không phản ứng'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {element.acidReaction.summary}
            </p>
            {element.acidReaction.equations && (
              <div className="pt-1 space-y-1">
                {element.acidReaction.equations.map((eq) => (
                  <div
                    key={eq}
                    className="font-mono-tabular text-[11.5px] text-amber-300 bg-slate-950/75 border border-white/10 rounded-lg px-2.5 py-1.5"
                  >
                    {eq}
                  </div>
                ))}
              </div>
            )}
            {element.acidReaction.note && (
              <p className="text-[11px] text-amber-300/90 leading-snug pt-0.5">
                Lưu ý: {element.acidReaction.note}
              </p>
            )}
          </div>

          {/* 3. Reaction with Salt Solutions */}
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200">
                Đẩy kim loại yếu khỏi dung dịch muối
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  element.saltReaction.reacts
                    ? 'text-emerald-400'
                    : 'text-slate-400'
                }`}
              >
                {element.saltReaction.reacts
                  ? 'Có phản ứng'
                  : 'Hạn chế / Không'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {element.saltReaction.summary}
            </p>
            {element.saltReaction.equations && (
              <div className="pt-1 space-y-1">
                {element.saltReaction.equations.map((eq) => (
                  <div
                    key={eq}
                    className="font-mono-tabular text-[11.5px] text-emerald-300 bg-slate-950/75 border border-white/10 rounded-lg px-2.5 py-1.5"
                  >
                    {eq}
                  </div>
                ))}
              </div>
            )}
            {element.saltReaction.note && (
              <p className="text-[11px] text-slate-400 leading-snug pt-0.5">
                {element.saltReaction.note}
              </p>
            )}
          </div>
        </div>

        {/* Textbook Key Fact */}
        <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3 text-xs text-slate-300 leading-relaxed flex gap-2.5">
          <BookOpen className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <p>{element.keyFact}</p>
        </div>

        {/* Mnemonic Phrase with active word highlight */}
        <div className="rounded-xl border border-white/10 bg-slate-950/80 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Mẹo nhớ nhanh dãy hoạt động
            </span>
            <span
              className="font-mono-tabular text-[11px] font-bold"
              style={{ color: element.gradientTopHex }}
            >
              “{element.mnemonicWord}” = {element.symbol}
            </span>
          </div>
          <p className="text-[13px] leading-relaxed text-slate-400 flex flex-wrap gap-x-1.5 gap-y-1">
            {MNEMONIC_TOKENS.map((token, idx) => {
              const isMatch = token.elementId === element.id;
              return (
                <span
                  key={`${token.word}-${idx}`}
                  className={
                    isMatch
                      ? 'px-1.5 py-0.5 rounded-md font-bold text-slate-950 shadow-sm'
                      : token.elementId
                        ? 'text-slate-300'
                        : 'text-slate-500'
                  }
                  style={
                    isMatch
                      ? { backgroundColor: element.gradientTopHex }
                      : undefined
                  }
                >
                  {token.word}
                </span>
              );
            })}
          </p>
        </div>
      </div>
    </aside>
  );
};
