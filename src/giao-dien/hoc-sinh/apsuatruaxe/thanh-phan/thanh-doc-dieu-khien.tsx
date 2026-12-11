import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Gauge,
  Layers,
  RotateCcw,
  Scale,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  CameraPreset,
  SimulationDerived,
  SimulationParams,
} from '../kieu-du-lieu/mo-phong';

interface ControlDockProps {
  params: SimulationParams;
  derived: SimulationDerived;
  collapsed: boolean;
  cameraPreset: CameraPreset;
  onToggleCollapse: () => void;
  onChangeParams: (patch: Partial<SimulationParams>) => void;
  onAutoBalance: () => void;
  onReset: () => void;
  onSelectCamera: (preset: CameraPreset) => void;
}

export function ControlDock({
  params,
  derived,
  collapsed,
  cameraPreset,
  onToggleCollapse,
  onChangeParams,
  onAutoBalance,
  onReset,
  onSelectCamera,
}: ControlDockProps) {
  return (
    <section
      aria-label="Bảng điều khiển thí nghiệm"
      className="pointer-events-none absolute top-4 right-4 z-20 flex max-h-[calc(100%-2rem)] flex-col items-end"
    >
      {/* Collapse / Expand Toggle Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className={`pointer-events-auto inline-flex h-8 items-center gap-1.5 border border-slate-800 bg-[#0e131d]/95 px-3 text-xs font-medium text-slate-300 hover:text-white transition-colors shadow-sm whitespace-nowrap ${
          collapsed ? 'rounded-lg' : 'rounded-t-lg border-b-0'
        }`}
      >
        {collapsed ? (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Mở điều khiển (H)</span>
          </>
        ) : (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>Ẩn điều khiển (H)</span>
          </>
        )}
      </button>

      {/* Main Dock Panel */}
      {!collapsed && (
        <div className="pointer-events-auto w-[min(320px,calc(100%-2rem))] max-h-[calc(100%-4.5rem)] overflow-y-auto rounded-xl rounded-tr-none border border-slate-800 bg-[#0e131d]/95 p-3.5 shadow-xl space-y-3">
          {/* Sliders: Stacked vertically for right-side dock */}
          <div className="flex flex-col gap-3">
            {/* F1 Force */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-f1"
                  className="font-medium text-slate-200 whitespace-nowrap"
                >
                  Lực tác dụng F₁
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="input-f1"
                    type="number"
                    min={0}
                    max={1000}
                    step={10}
                    value={Math.round(params.f1)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        onChangeParams({
                          f1: Math.max(0, Math.min(1000, val)),
                        });
                      }
                    }}
                    className="w-16 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-right font-mono-tabular text-xs font-semibold text-slate-100 focus:border-sky-400 focus:outline-none"
                  />
                  <span className="font-mono-tabular text-slate-400">N</span>
                </div>
              </div>
              <input
                id="slider-f1"
                type="range"
                min={0}
                max={1000}
                step={10}
                value={params.f1}
                onChange={(e) =>
                  onChangeParams({ f1: Number(e.target.value) })
                }
                className="hydraulic-slider w-full"
              />
            </div>

            {/* Area Ratio S2/S1 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-ratio"
                  className="font-medium text-slate-200 whitespace-nowrap"
                >
                  Tỷ số tiết diện S₂/S₁
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="input-ratio"
                    type="number"
                    min={5}
                    max={50}
                    step={1}
                    value={params.areaRatio}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        onChangeParams({
                          areaRatio: Math.max(5, Math.min(50, Math.round(val))),
                        });
                      }
                    }}
                    className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-right font-mono-tabular text-xs font-semibold text-slate-100 focus:border-sky-400 focus:outline-none"
                  />
                  <span className="font-mono-tabular text-slate-400">lần</span>
                </div>
              </div>
              <input
                id="slider-ratio"
                type="range"
                min={5}
                max={50}
                step={1}
                value={params.areaRatio}
                onChange={(e) =>
                  onChangeParams({ areaRatio: Number(e.target.value) })
                }
                className="hydraulic-slider w-full"
              />
            </div>

            {/* Car Mass */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-mass"
                  className="font-medium text-slate-200 whitespace-nowrap"
                >
                  Khối lượng ô tô m
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="input-mass"
                    type="number"
                    min={500}
                    max={2500}
                    step={50}
                    value={params.carMass}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        onChangeParams({
                          carMass: Math.max(500, Math.min(2500, val)),
                        });
                      }
                    }}
                    className="w-16 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-right font-mono-tabular text-xs font-semibold text-slate-100 focus:border-sky-400 focus:outline-none"
                  />
                  <span className="font-mono-tabular text-slate-400">kg</span>
                </div>
              </div>
              <input
                id="slider-mass"
                type="range"
                min={500}
                max={2500}
                step={50}
                value={params.carMass}
                onChange={(e) =>
                  onChangeParams({ carMass: Number(e.target.value) })
                }
                className="hydraulic-slider w-full"
              />
            </div>
          </div>

          {/* Quick Actions & Visualization Toggles */}
          <div className="space-y-2 border-t border-slate-800/90 pt-3">
            <button
              type="button"
              onClick={onAutoBalance}
              className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
              title={`Đặt F₁ = ${Math.round(derived.f1EquilibriumN)} N để đạt cân bằng`}
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Cân bằng (F₂ = P)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeParams({ showCutaway: !params.showCutaway })
              }
              aria-pressed={params.showCutaway}
              className={`inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                params.showCutaway
                  ? 'border-sky-400/70 bg-sky-950/80 text-sky-300'
                  : 'border-amber-500/60 bg-amber-950/60 text-amber-300 hover:bg-amber-950/80'
              }`}
              title="Bật để xem mặt cắt ống ngầm Z = 0, tắt để xem mặt sàn gara rửa/sửa xe thực tế"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>
                Mặt cắt ống ngầm: {params.showCutaway ? 'BẬT' : 'TẮT'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onChangeParams({ showPascalArrows: !params.showPascalArrows })
                }
                aria-pressed={params.showPascalArrows}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  params.showPascalArrows
                    ? 'border-sky-500/60 bg-sky-950/70 text-sky-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100'
                }`}
              >
                <Gauge className="h-3.5 w-3.5 shrink-0" />
                <span>Tia Pascal</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeParams({ showForceVectors: !params.showForceVectors })
                }
                aria-pressed={params.showForceVectors}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  params.showForceVectors
                    ? 'border-sky-500/60 bg-sky-950/70 text-sky-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100'
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>Vectơ lực</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeParams({
                    leverRatio: params.leverRatio === 2 ? 1 : 2,
                  })
                }
                aria-pressed={params.leverRatio === 2}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  params.leverRatio === 2
                    ? 'border-sky-500/60 bg-sky-950/70 text-sky-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100'
                }`}
                title="Hiển thị lợi lực 2 lần của đòn bẩy tay ấn"
              >
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                <span>Đòn bẩy 2×</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeParams({
                    visualMagnify3x: !params.visualMagnify3x,
                  })
                }
                aria-pressed={params.visualMagnify3x}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  params.visualMagnify3x
                    ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100'
                }`}
                title="Phóng đại độ nâng h₂ trên mô hình 3D gấp 3 lần để dễ quan sát (số liệu bảng vẫn là giá trị thật)"
              >
                <span>{params.visualMagnify3x ? 'Phóng đại h₂ (3×)' : 'Tỉ lệ thật 1:1'}</span>
              </button>
            </div>
          </div>

          {/* Camera, Sound & Reset */}
          <div className="space-y-2 border-t border-slate-800/90 pt-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>Góc nhìn camera</span>
              </div>
              <div
                className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5"
                role="group"
                aria-label="Góc nhìn camera"
              >
                {(
                  [
                    [
                      'overview',
                      params.showCutaway
                        ? 'Mặt cắt (Mặc định)'
                        : 'Chính diện (Thực tế)',
                    ],
                    ['perspective25', 'Toàn cảnh 3D (25°)'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectCamera(key)}
                    className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                      cameraPreset === key
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                    title={label}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onChangeParams({ soundEnabled: !params.soundEnabled })
                }
                aria-pressed={params.soundEnabled}
                aria-label={params.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  params.soundEnabled
                    ? 'border-sky-500/60 bg-sky-950/70 text-sky-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-100'
                }`}
              >
                {params.soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>Âm thanh</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
