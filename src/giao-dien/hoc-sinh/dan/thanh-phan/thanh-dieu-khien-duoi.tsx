import { Eye, HelpCircle, Play, Volume2 } from 'lucide-react';
import { describeLoudness } from '../du-lieu/dan-ghi-ta';
import { CameraViewMode } from '../canh/khung-nhin-dan-ghi-ta';

interface BottomControlBarProps {
  pluckForce: number;
  onChangeForce: (value: number) => void;
  viewMode: CameraViewMode;
  onToggleView: () => void;
  isComparing: boolean;
  onCompareStrings: () => void;
  onOpenQuiz: () => void;
}

export function BottomControlBar({
  pluckForce,
  onChangeForce,
  viewMode,
  onToggleView,
  isComparing,
  onCompareStrings,
  onOpenQuiz,
}: BottomControlBarProps) {
  const loudness = describeLoudness(pluckForce);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-2 px-3 sm:bottom-5">
      {/* Subtle 1-line keyboard & direct plucking cue (desktop only to keep mobile ultra-clean) */}
      <p className="hidden rounded-full bg-white/88 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200/80 md:block">
        Bấm trực tiếp vào dây đàn trên mô hình 3D hoặc phím 1–6 để gảy · Kéo nền để xoay góc nhìn
      </p>

      {/* Compact Floating Pill Dock */}
      <nav
        aria-label="Thanh điều khiển mô phỏng đàn Ghita"
        className="pointer-events-auto flex max-w-[min(940px,100%)] flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-200/95 bg-white/95 px-3 py-2 shadow-[0_12px_32px_rgba(15,23,42,0.12)] sm:flex-nowrap sm:rounded-full sm:px-3.5 sm:py-2"
      >
        {/* 1. Quick Compare String 6 & String 1 */}
        <button
          type="button"
          onClick={onCompareStrings}
          className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 sm:text-[13px] ${
            isComparing
              ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-400'
              : 'bg-slate-100 text-slate-800 hover:bg-slate-200/80'
          }`}
        >
          <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
          <span>{isComparing ? 'Đang so sánh 6 & 1...' : 'So sánh Dây 1 & Dây 6'}</span>
        </button>

        {/* Divider */}
        <span className="hidden h-6 w-px bg-slate-200 sm:block" aria-hidden="true" />

        {/* 2. Pluck Force (Amplitude) Slider */}
        <div className="flex h-10 shrink-0 items-center gap-2.5 rounded-full bg-slate-50 px-3 ring-1 ring-slate-200/80">
          <Volume2 className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <label
            htmlFor="pluck-force-slider"
            className="text-xs font-semibold whitespace-nowrap text-slate-700"
          >
            Lực gảy
          </label>
          <input
            id="pluck-force-slider"
            type="range"
            min={0.15}
            max={1}
            step={0.01}
            value={pluckForce}
            onChange={(e) => onChangeForce(parseFloat(e.target.value))}
            className="guitar-slider w-20 sm:w-24"
            aria-label="Điều chỉnh lực gảy dây đàn (biên độ dao động)"
          />
          <span className="min-w-[68px] text-right font-mono text-xs font-semibold whitespace-nowrap text-slate-800 tabular-nums">
            {loudness.forceWord} {loudness.percent}%
          </span>
        </div>

        {/* Divider */}
        <span className="hidden h-6 w-px bg-slate-200 sm:block" aria-hidden="true" />

        {/* 3. Camera View Switcher */}
        <button
          type="button"
          onClick={onToggleView}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-slate-100 px-3.5 text-xs font-semibold whitespace-nowrap text-slate-800 transition-colors hover:bg-slate-200/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 sm:text-[13px]"
        >
          <Eye className="h-4 w-4 shrink-0 text-slate-600" />
          <span>{viewMode === 'closeup' ? 'Góc nhìn: Toàn đàn' : 'Góc nhìn: Cận cảnh'}</span>
        </button>

        {/* 4. Prominent Primary Action: SGK Quiz */}
        <button
          type="button"
          onClick={onOpenQuiz}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-amber-700 px-4 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition-colors hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 sm:text-[13px]"
        >
          <HelpCircle className="h-4 w-4 shrink-0" />
          <span>Ô đố kiểm tra</span>
        </button>
      </nav>
    </div>
  );
}
