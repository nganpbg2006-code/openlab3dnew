import { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronDown,
  ChevronUp,
  Gauge,
  Pause,
  Repeat,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ProcessStep, SimulationConfig, SimulationPhase } from '../vat-ly/kieu-du-lieu';

interface BottomControlDockProps {
  config: SimulationConfig;
  phase: SimulationPhase;
  activeStep: ProcessStep;
  strikeCount: number;
  pileMaxed: boolean;
  sunkCmRef: React.RefObject<HTMLSpanElement | null>;
  onLift: () => void;
  onDrop: () => void;
  onToggleAutoDrive: () => void;
  onToggleSlowMotion: () => void;
  onReset: () => void;
  onToggleSound: () => void;
}

interface StepInfo {
  step: ProcessStep;
  shortLabel: string;
  fullTitle: string;
  description: string;
  activeClass: string;
  bodyTintClass: string;
  titleColorClass: string;
}

const PROCESS_STEPS: StepInfo[] = [
  {
    step: 1,
    shortLabel: 'B1. Nâng',
    fullTitle: 'Bước 1 — Nâng đầu búa',
    description:
      'Tời kéo đầu búa nặng lên độ cao h. Đầu búa tích trữ Thế năng trọng trường cực đại (Wt = m·g·h), Động năng Wđ = 0.',
    activeClass: 'bg-blue-700 text-white border-blue-700 shadow-xs',
    bodyTintClass: 'bg-blue-50/90',
    titleColorClass: 'text-blue-900',
  },
  {
    step: 2,
    shortLabel: 'B2. Rơi',
    fullTitle: 'Bước 2 — Thả búa rơi tự do',
    description:
      'Đầu búa rơi nhanh dần đều xuống đỉnh cọc. Độ cao giảm → Thế năng giảm dần; Vận tốc tăng → Động năng tăng dần (Thế năng chuyển hóa thành Động năng).',
    activeClass: 'bg-orange-600 text-white border-orange-600 shadow-xs',
    bodyTintClass: 'bg-orange-50/90',
    titleColorClass: 'text-orange-900',
  },
  {
    step: 3,
    shortLabel: 'B3. Đập',
    fullTitle: 'Bước 3 — Va chạm đóng cọc',
    description:
      'Ngay trước khi chạm cọc, Thế năng = 0, Động năng đạt cực đại. Đầu búa đập mạnh vào cọc (kèm rung, bụi đất và tiếng đập), thực hiện công thắng lực cản của đất, đẩy cọc lún sâu xuống lòng đất.',
    activeClass: 'bg-amber-600 text-white border-amber-600 shadow-xs',
    bodyTintClass: 'bg-amber-50/90',
    titleColorClass: 'text-amber-950',
  },
  {
    step: 4,
    shortLabel: 'B4. Lặp',
    fullTitle: 'Bước 4 — Lặp lại chu kỳ',
    description:
      'Cáp tời kéo đầu búa lên cao trở lại để tiếp tục nhát đóng mới cho đến khi cọc ngập sâu vào các tầng đất.',
    activeClass: 'bg-emerald-700 text-white border-emerald-700 shadow-xs',
    bodyTintClass: 'bg-emerald-50/90',
    titleColorClass: 'text-emerald-950',
  },
];

export function BottomControlDock({
  config,
  phase,
  activeStep,
  strikeCount,
  pileMaxed,
  sunkCmRef,
  onLift,
  onDrop,
  onToggleAutoDrive,
  onToggleSlowMotion,
  onReset,
  onToggleSound,
}: BottomControlDockProps) {
  const [stepsCollapsed, setStepsCollapsed] = useState(false);
  const [previewStep, setPreviewStep] = useState<ProcessStep | null>(null);

  // Snap back to live phase tracking whenever simulation advances to a new step
  useEffect(() => {
    setPreviewStep(null);
  }, [activeStep, phase]);

  const displayedStep = previewStep ?? activeStep;
  const activeInfo = PROCESS_STEPS[displayedStep - 1];

  const isBusy = phase === 'falling' || phase === 'impacting';
  const canDrop = (phase === 'ready' || phase === 'lifting') && !pileMaxed;
  const needsLift = phase === 'rested' && !pileMaxed;

  return (
    <div
      className="pointer-events-auto shrink-0 flex flex-col gap-2 w-full"
      aria-label="Tiến trình đóng cọc và thanh điều khiển chính"
    >
      {/* 4-Step Visual Process Description Card */}
      <div className="overflow-hidden rounded-xl border border-slate-300/90 bg-white/97 text-slate-900 shadow-xl">
        {/* Header Row: Stats + Collapse Toggle + 4 Compact Step Tabs */}
        <div className="px-2.5 py-2 border-b border-slate-200 space-y-1.5 bg-slate-50/90">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="whitespace-nowrap">
                Nhát:{' '}
                <strong className="font-mono font-bold tabular-nums text-slate-950">
                  {strikeCount}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="whitespace-nowrap">
                Lún:{' '}
                <strong
                  ref={sunkCmRef}
                  className="font-mono font-bold tabular-nums text-rose-700"
                >
                  0.0
                </strong>{' '}
                cm
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStepsCollapsed((c) => !c)}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-amber-500"
              aria-label={stepsCollapsed ? 'Hiện mô tả 4 bước' : 'Thu gọn mô tả 4 bước'}
              title={stepsCollapsed ? 'Hiện mô tả 4 bước' : 'Thu gọn mô tả 4 bước'}
            >
              {stepsCollapsed ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div
            className="grid grid-cols-4 gap-1"
            role="tablist"
            aria-label="4 giai đoạn đóng cọc"
          >
            {PROCESS_STEPS.map((item) => {
              const isCurrent = item.step === displayedStep;
              return (
                <button
                  key={item.step}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => setPreviewStep(item.step === activeStep ? null : item.step)}
                  className={`rounded-md border px-1 py-1 text-[10px] font-bold transition-colors whitespace-nowrap text-center focus-visible:outline-2 focus-visible:outline-amber-500 ${
                    isCurrent
                      ? item.activeClass
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Step Description */}
        {!stepsCollapsed && (
          <div className={`px-2.5 py-2 text-[11px] leading-relaxed text-slate-800 ${activeInfo.bodyTintClass}`}>
            <div className={`font-bold mb-0.5 ${activeInfo.titleColorClass}`}>{activeInfo.fullTitle}</div>
            <p>{activeInfo.description}</p>
            {pileMaxed && (
              <p className="mt-1 font-bold text-rose-700">
                Cọc đã ngập sâu tối đa 250 cm — bấm Đặt lại để thử tiếp.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Compact Always-Visible Action Buttons Card */}
      <div className="rounded-xl border border-slate-300/90 bg-white/97 p-2 shadow-xl space-y-1.5">
        {/* Primary CTA: Thả búa (Đóng cọc) */}
        <button
          type="button"
          onClick={onDrop}
          disabled={!canDrop}
          className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-amber-600/40 bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-sm transition-colors hover:from-amber-300 hover:to-amber-400 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ArrowDownToLine className="h-4 w-4 shrink-0" />
          <span>Thả búa (Đóng cọc)</span>
        </button>

        {/* Row 2: Nâng búa + Đóng tự động */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onLift}
            disabled={isBusy || pileMaxed}
            className={`flex min-h-8.5 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-500 disabled:opacity-45 disabled:cursor-not-allowed ${
              needsLift
                ? 'border-blue-700 bg-blue-600 text-white hover:bg-blue-700 shadow-xs'
                : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
            }`}
          >
            <ArrowUpFromLine className="h-3.5 w-3.5 shrink-0" />
            <span>Nâng búa</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoDrive}
            aria-pressed={config.autoDrive}
            className={`flex min-h-8.5 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-500 ${
              config.autoDrive
                ? 'border-emerald-700 bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
            }`}
          >
            {config.autoDrive ? (
              <Pause className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Repeat className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{config.autoDrive ? 'Dừng tự động' : 'Đóng tự động'}</span>
          </button>
        </div>

        {/* Row 3: Quay chậm 0.25x + Đặt lại cọc + Âm thanh */}
        <div className="grid grid-cols-[1fr_auto_auto] gap-1.5">
          <button
            type="button"
            onClick={onToggleSlowMotion}
            aria-pressed={config.slowMotion}
            className={`flex min-h-8.5 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-500 ${
              config.slowMotion
                ? 'border-slate-900 bg-slate-900 text-amber-300 hover:bg-slate-800 shadow-xs'
                : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
            }`}
          >
            <Gauge className="h-3.5 w-3.5 shrink-0" />
            <span>Chậm 0.25x</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="flex min-h-8.5 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-800 transition-colors hover:bg-slate-100 hover:text-slate-950 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-500"
            title="Đặt lại cọc mới (Reset)"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Đặt lại</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={config.soundEnabled}
            className={`flex h-8.5 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
              config.soundEnabled
                ? 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
                : 'border-slate-200 bg-slate-100 text-slate-400 hover:text-slate-700'
            }`}
            aria-label={config.soundEnabled ? 'Tắt âm thanh va chạm' : 'Bật âm thanh va chạm'}
            title={config.soundEnabled ? 'Tắt âm thanh va chạm' : 'Bật âm thanh va chạm'}
          >
            {config.soundEnabled ? (
              <Volume2 className="h-4 w-4 shrink-0" />
            ) : (
              <VolumeX className="h-4 w-4 shrink-0" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
