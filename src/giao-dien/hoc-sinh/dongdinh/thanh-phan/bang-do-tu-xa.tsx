import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, Layers, SlidersHorizontal, Tag } from 'lucide-react';
import {
  CameraPreset,
  PHYSICS,
  SimulationConfig,
  SimulationPhase,
  TelemetryFrame,
} from '../vat-ly/kieu-du-lieu';

export interface TelemetryPanelHandle {
  updateFrame: (frame: TelemetryFrame) => void;
}

interface TelemetryPanelProps {
  config: SimulationConfig;
  phase: SimulationPhase;
  strikeCount: number;
  activePreset: CameraPreset;
  onUpdateConfig: (partial: Partial<SimulationConfig>) => void;
  onSelectCamera: (preset: CameraPreset) => void;
}

function formatEnergyKj(joules: number): string {
  return `${(joules / 1000).toFixed(1)} kJ`;
}

export const TelemetryPanel = forwardRef<TelemetryPanelHandle, TelemetryPanelProps>(
  function TelemetryPanel(
    { config, phase, strikeCount, activePreset, onUpdateConfig, onSelectCamera },
    ref,
  ) {
    // Auto-collapse only on very narrow mobile screens so the 3D scene remains wide open
    const [collapsed, setCollapsed] = useState<boolean>(() =>
      typeof window !== 'undefined' ? window.innerWidth < 640 : false,
    );

    // Direct DOM refs for 60fps updates without React reconciliation overhead
    const heightValRef = useRef<HTMLSpanElement>(null);
    const velocityValRef = useRef<HTMLSpanElement>(null);
    const sunkValRef = useRef<HTMLSpanElement>(null);

    const wtBarRef = useRef<HTMLDivElement>(null);
    const wdBarRef = useRef<HTMLDivElement>(null);
    const wTotalBarRef = useRef<HTMLDivElement>(null);

    const wtTextRef = useRef<HTMLSpanElement>(null);
    const wdTextRef = useRef<HTMLSpanElement>(null);
    const wTotalTextRef = useRef<HTMLSpanElement>(null);

    useImperativeHandle(ref, () => ({
      updateFrame(frame: TelemetryFrame) {
        if (heightValRef.current) {
          heightValRef.current.textContent = frame.currentHeight.toFixed(1);
        }
        if (velocityValRef.current) {
          velocityValRef.current.textContent = frame.velocity.toFixed(1);
        }
        if (sunkValRef.current) {
          sunkValRef.current.textContent = frame.sunkCm.toFixed(1);
        }

        const scaleMax = Math.max(1, frame.wScaleMaxJoules);
        const wtPct = Math.min(100, Math.max(0, (frame.wtJoules / scaleMax) * 100));
        const wdPct = Math.min(100, Math.max(0, (frame.wdJoules / scaleMax) * 100));
        const wTotalPct = Math.min(100, Math.max(0, (frame.wTotalJoules / scaleMax) * 100));

        if (wtBarRef.current) {
          wtBarRef.current.style.transform = `scaleY(${wtPct / 100})`;
        }
        if (wdBarRef.current) {
          wdBarRef.current.style.transform = `scaleY(${wdPct / 100})`;
        }
        if (wTotalBarRef.current) {
          wTotalBarRef.current.style.transform = `scaleY(${wTotalPct / 100})`;
        }

        if (wtTextRef.current) wtTextRef.current.textContent = formatEnergyKj(frame.wtJoules);
        if (wdTextRef.current) wdTextRef.current.textContent = formatEnergyKj(frame.wdJoules);
        if (wTotalTextRef.current) {
          wTotalTextRef.current.textContent = formatEnergyKj(frame.wTotalJoules);
        }
      },
    }));

    const isBusy = phase === 'falling' || phase === 'impacting';
    const expectedPotentialKj = ((config.massKg * 10 * config.targetHeight) / 1000).toFixed(1);

    return (
      <section
        aria-label="Thông số, biểu đồ năng lượng và điều chỉnh búa"
        className={`pointer-events-auto flex flex-col w-full rounded-xl border border-slate-300/90 bg-white/97 text-slate-900 shadow-xl ${
          collapsed ? 'shrink-0' : 'min-h-0 flex-initial overflow-hidden'
        }`}
      >
        {/* Unified Deep-Navy Header */}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          className={`flex w-full shrink-0 items-center justify-between gap-2 bg-slate-900 px-3 py-2 text-left text-white transition-colors hover:bg-slate-800 rounded-xl focus-visible:outline-2 focus-visible:outline-amber-400 ${
            !collapsed ? 'rounded-b-none border-b border-slate-800' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <h1 className="text-xs font-bold tracking-tight text-white whitespace-nowrap">
              {collapsed ? 'Thông số & Năng lượng' : 'Năng lượng & Thông số búa'}
            </h1>
          </div>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200">
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </span>
        </button>

        {!collapsed && (
          <div className="p-2.5 space-y-2.5 min-h-0 overflow-y-auto panel-scroll">
            {/* 1. Compact 4-Column Kinematic & Penetration Strip */}
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100/90 p-1.5 border border-slate-200 text-center">
              <div>
                <div className="text-[10px] font-medium text-slate-600">Cao h</div>
                <div className="font-mono text-xs font-bold tabular-nums text-blue-700">
                  <span ref={heightValRef}>{config.targetHeight.toFixed(1)}</span>
                  <span className="text-[9px] font-sans text-slate-500">m</span>
                </div>
              </div>
              <div className="border-l border-slate-300/80">
                <div className="text-[10px] font-medium text-slate-600">Vận tốc</div>
                <div className="font-mono text-xs font-bold tabular-nums text-orange-600">
                  <span ref={velocityValRef}>0.0</span>
                  <span className="text-[9px] font-sans text-slate-500">m/s</span>
                </div>
              </div>
              <div className="border-l border-slate-300/80">
                <div className="text-[10px] font-medium text-slate-600">Số nhát</div>
                <div className="font-mono text-xs font-bold tabular-nums text-slate-900">
                  {strikeCount}
                </div>
              </div>
              <div className="border-l border-slate-300/80">
                <div className="text-[10px] font-medium text-slate-600">Độ lún</div>
                <div className="font-mono text-xs font-bold tabular-nums text-rose-700">
                  <span ref={sunkValRef}>0.0</span>
                  <span className="text-[9px] font-sans text-slate-500">cm</span>
                </div>
              </div>
            </div>

            {/* 2. Real-Time 3-Column Energy Bar Chart */}
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-900 px-2.5 py-2.5 border border-slate-800 text-white">
              {/* Thế năng Wt */}
              <div className="flex flex-col items-center">
                <span
                  ref={wtTextRef}
                  className="mb-1 font-mono text-[10px] font-semibold tabular-nums text-sky-300 whitespace-nowrap"
                >
                  {expectedPotentialKj} kJ
                </span>
                <div className="relative h-16 w-7.5 overflow-hidden rounded-t-md bg-slate-800 border border-slate-700">
                  <div
                    ref={wtBarRef}
                    className="absolute inset-0 origin-bottom bg-gradient-to-t from-blue-600 to-sky-400 will-change-transform"
                    style={{ transform: 'scaleY(1)' }}
                  />
                </div>
                <span className="mt-1 text-[10px] font-semibold text-slate-200 whitespace-nowrap">
                  Thế năng <span className="font-mono text-sky-300">Wt</span>
                </span>
              </div>

              {/* Động năng Wđ */}
              <div className="flex flex-col items-center">
                <span
                  ref={wdTextRef}
                  className="mb-1 font-mono text-[10px] font-semibold tabular-nums text-amber-300 whitespace-nowrap"
                >
                  0.0 kJ
                </span>
                <div className="relative h-16 w-7.5 overflow-hidden rounded-t-md bg-slate-800 border border-slate-700">
                  <div
                    ref={wdBarRef}
                    className="absolute inset-0 origin-bottom bg-gradient-to-t from-orange-600 to-amber-400 will-change-transform"
                    style={{ transform: 'scaleY(0)' }}
                  />
                </div>
                <span className="mt-1 text-[10px] font-semibold text-slate-200 whitespace-nowrap">
                  Động năng <span className="font-mono text-amber-300">Wđ</span>
                </span>
              </div>

              {/* Cơ năng W */}
              <div className="flex flex-col items-center">
                <span
                  ref={wTotalTextRef}
                  className="mb-1 font-mono text-[10px] font-semibold tabular-nums text-emerald-300 whitespace-nowrap"
                >
                  {expectedPotentialKj} kJ
                </span>
                <div className="relative h-16 w-7.5 overflow-hidden rounded-t-md bg-slate-800 border border-slate-700">
                  <div
                    ref={wTotalBarRef}
                    className="absolute inset-0 origin-bottom bg-gradient-to-t from-emerald-600 to-emerald-400 will-change-transform"
                    style={{ transform: 'scaleY(1)' }}
                  />
                </div>
                <span className="mt-1 text-[10px] font-semibold text-slate-200 whitespace-nowrap">
                  Cơ năng <span className="font-mono text-emerald-300">W</span>
                </span>
              </div>
            </div>

            {/* 3. Merged Sliders: Height h & Mass m */}
            <div className="space-y-2 border-t border-slate-200 pt-2">
              <div>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <label htmlFor="slider-height" className="text-[11px] font-semibold text-slate-800">
                    Độ cao nâng búa h
                  </label>
                  <span className="font-mono text-xs font-bold tabular-nums text-blue-700">
                    {config.targetHeight.toFixed(1)} m
                  </span>
                </div>
                <input
                  id="slider-height"
                  type="range"
                  min={PHYSICS.MIN_HEIGHT}
                  max={PHYSICS.MAX_HEIGHT}
                  step={0.5}
                  value={config.targetHeight}
                  disabled={isBusy}
                  onChange={(e) => onUpdateConfig({ targetHeight: parseFloat(e.target.value) })}
                  className="physics-slider"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <label htmlFor="slider-mass" className="text-[11px] font-semibold text-slate-800">
                    Khối lượng búa m
                  </label>
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-900">
                    {config.massKg} kg
                  </span>
                </div>
                <input
                  id="slider-mass"
                  type="range"
                  min={PHYSICS.MIN_MASS}
                  max={PHYSICS.MAX_MASS}
                  step={100}
                  value={config.massKg}
                  disabled={isBusy}
                  onChange={(e) => onUpdateConfig({ massKg: parseInt(e.target.value, 10) })}
                  className="physics-slider"
                />
              </div>
            </div>

            {/* 4. Compact View Toggles & Camera Presets */}
            <div className="space-y-2 border-t border-slate-200 pt-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={config.showCrossSection}
                  onClick={() => onUpdateConfig({ showCrossSection: !config.showCrossSection })}
                  className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-500 ${
                    config.showCrossSection
                      ? 'border-amber-600 bg-amber-500 text-slate-950 shadow-xs'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Layers className="h-3 w-3 shrink-0" />
                  <span>Mặt cắt đất</span>
                </button>

                <button
                  type="button"
                  aria-pressed={config.showLabels}
                  onClick={() => onUpdateConfig({ showLabels: !config.showLabels })}
                  className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-500 ${
                    config.showLabels
                      ? 'border-blue-700 bg-blue-600 text-white shadow-xs'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Tag className="h-3 w-3 shrink-0" />
                  <span>Nhãn 3D</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <div className="grid flex-1 grid-cols-3 gap-0.5 rounded-lg bg-slate-200/80 p-0.5">
                  {(
                    [
                      { id: 'overview', label: 'Toàn cảnh' },
                      { id: 'contact', label: 'Va chạm' },
                      { id: 'underground', label: 'Lòng đất' },
                    ] as { id: CameraPreset; label: string }[]
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectCamera(preset.id)}
                      className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-500 ${
                        activePreset === preset.id
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-700 hover:text-slate-950'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[10px] leading-snug text-slate-600">
                Bấm hoặc kéo trực tiếp <strong className="text-slate-900">Đầu búa 3D</strong> để thả rơi / đổi độ cao h.
              </p>
            </div>
          </div>
        )}
      </section>
    );
  },
);
