import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  EyeOff,
  FlaskConical,
  Flower2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  CabbageExperimentState,
  HYDRANGEA_SLIDER_GRADIENT,
  SceneMode,
  SoilAmendmentType,
} from '../du-lieu/khoa-hoc-ph';

interface ControlDockProps {
  sceneMode: SceneMode;
  hydrangeaPh: number;
  showCutaway: boolean;
  cabbageState: CabbageExperimentState;
  onSceneChange: (mode: SceneMode) => void;
  onHydrangeaPhChange: (ph: number) => void;
  onToggleCutaway: () => void;
  onTriggerAmendment: (type: SoilAmendmentType) => void;
  onStartExtraction: () => void;
  onTestAllBeakers: () => void;
  onReset: () => void;
}

export function ControlDock({
  sceneMode,
  hydrangeaPh,
  showCutaway,
  cabbageState,
  onSceneChange,
  onHydrangeaPhChange,
  onToggleCutaway,
  onTriggerAmendment,
  onStartExtraction,
  onTestAllBeakers,
  onReset,
}: ControlDockProps) {
  const [dockHidden, setDockHidden] = useState(false);

  const isHydrangea = sceneMode === 'hydrangea';
  const allTested =
    cabbageState.tested.acid && cabbageState.tested.neutral && cabbageState.tested.base;

  return (
    <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[calc(100%-20px)] max-w-[920px] pointer-events-none">
      {/* Collapse / Expand Dock Handle */}
      <button
        type="button"
        onClick={() => setDockHidden((v) => !v)}
        aria-expanded={!dockHidden}
        className="pointer-events-auto mb-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0c121e]/92 border border-white/12 text-[11px] font-semibold text-slate-300 hover:text-white shadow-md shadow-black/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
      >
        {dockHidden ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Mở bảng điều khiển</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Thu gọn</span>
          </>
        )}
      </button>

      {/* Main Compact Floating Pill Bar */}
      {!dockHidden && (
        <div className="pointer-events-auto w-full rounded-2xl sm:rounded-full bg-[#0c121e]/94 border border-white/12 shadow-2xl shadow-black/60 px-2.5 py-2 sm:px-3.5 sm:py-2 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 text-slate-100">
          {/* 1. Scene Switcher Segmented Control */}
          <div
            role="tablist"
            aria-label="Chọn thí nghiệm 3D"
            className="flex items-center p-1 bg-slate-900/95 border border-white/8 rounded-xl sm:rounded-full shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isHydrangea}
              onClick={() => onSceneChange('hydrangea')}
              className={`flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg sm:rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isHydrangea
                  ? 'bg-slate-100 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flower2 className="w-3.5 h-3.5 shrink-0" />
              <span>Hoa cẩm tú cầu</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isHydrangea}
              onClick={() => onSceneChange('cabbage')}
              className={`flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg sm:rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !isHydrangea
                  ? 'bg-slate-100 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
              <span>Bắp cải tím</span>
            </button>
          </div>

          {isHydrangea ? (
            <>
              {/* Scene 1: Compact pH Slider with Real-Time Spectrum Bar */}
              <div className="flex items-center gap-2.5 flex-1 min-w-[180px] px-1">
                <label
                  htmlFor="ph-range-slider"
                  className="text-xs font-semibold text-slate-300 whitespace-nowrap shrink-0"
                >
                  Độ pH
                </label>
                <div className="relative flex-1 flex flex-col justify-center">
                  <div
                    aria-hidden="true"
                    className="w-full h-2.5 rounded-full pointer-events-none"
                    style={{ background: HYDRANGEA_SLIDER_GRADIENT }}
                  />
                  <input
                    id="ph-range-slider"
                    type="range"
                    min={4.0}
                    max={8.5}
                    step={0.1}
                    value={hydrangeaPh}
                    onChange={(e) => onHydrangeaPhChange(parseFloat(e.target.value))}
                    aria-label="Thanh trượt điều chỉnh độ pH đất"
                    className="ph-slider absolute inset-0 w-full h-full m-0"
                  />
                </div>
                <span className="font-mono-num text-xs font-bold text-white w-10 text-right shrink-0">
                  {hydrangeaPh.toFixed(1)}
                </span>
              </div>

              {/* Scene 1: Soil Amendments, Cutaway Toggle & Reset */}
              <div className="flex items-center justify-end gap-1.5 flex-wrap sm:flex-nowrap shrink-0">
                <button
                  type="button"
                  onClick={() => onTriggerAmendment('sulfur')}
                  title="Rắc lưu huỳnh / phèn chua để giảm pH (acid hóa đất)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl sm:rounded-full bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 border border-amber-400/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Phèn chua −pH</span>
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerAmendment('lime')}
                  title="Rắc vôi bột để tăng pH (kiềm hóa đất)"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl sm:rounded-full bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 border border-teal-400/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Vôi bột +pH</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleCutaway}
                  aria-pressed={showCutaway}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl sm:rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showCutaway
                      ? 'bg-sky-500/18 text-sky-300 border-sky-400/35 hover:bg-sky-500/28'
                      : 'bg-slate-800/80 text-slate-400 border-white/10 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {showCutaway ? (
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>Mặt cắt & Al³⁺</span>
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  title="Đặt lại thí nghiệm và góc nhìn"
                  aria-label="Đặt lại thí nghiệm"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl sm:rounded-full bg-white/8 text-slate-300 hover:bg-white/15 hover:text-white border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Đặt lại</span>
                </button>
              </div>
            </>
          ) : (
            /* Scene 2: Clean 2-Step Guided Buttons + Thử lại (Reset) */
            <div className="flex flex-1 items-center justify-end gap-2 flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={onStartExtraction}
                disabled={cabbageState.extracting}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl sm:rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cabbageState.extracted
                    ? 'bg-violet-500/15 text-violet-300 border-violet-400/35'
                    : 'bg-violet-600 text-white border-violet-400/60 hover:bg-violet-500 shadow-sm shadow-violet-950/50'
                }`}
              >
                {cabbageState.extracted ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>1. Chiết nước bắp cải tím</span>
              </button>

              <button
                type="button"
                onClick={onTestAllBeakers}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl sm:rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  allTested
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35 hover:bg-emerald-500/25'
                    : cabbageState.extracted
                      ? 'bg-sky-600 text-white border-sky-400/60 hover:bg-sky-500 shadow-sm shadow-sky-950/50'
                      : 'bg-sky-500/15 text-sky-300 border-sky-400/30 hover:bg-sky-500/25'
                }`}
              >
                <Droplets className="w-3.5 h-3.5 shrink-0" />
                <span>2. Nhỏ thử cả 3 cốc</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Đưa 3 cốc trở về trạng thái trong suốt ban đầu"
                aria-label="Thử lại thí nghiệm"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl sm:rounded-full bg-white/8 text-slate-300 hover:bg-white/15 hover:text-white border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Thử lại</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
