import {
  Play,
  Pause,
  SlidersHorizontal,
  ZoomIn,
  Trees,
  Tag,
  RotateCcw,
  Sun,
  Moon,
  Droplets,
  Wind,
  Flame,
  X,
  Gauge,
} from 'lucide-react';
import type { ProcessMode, SimulationParams, ViewMode } from '../kieu-du-lieu/mo-phong';

export type EnvPreset = 'sunny' | 'night' | 'drought' | 'waterlogged';

interface ControlDockProps {
  params: SimulationParams;
  isNight: boolean;
  envPanelOpen: boolean;
  onToggleEnvPanel: () => void;
  onTogglePlay: () => void;
  onChangeProcessMode: (mode: ProcessMode) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onToggleLabels: () => void;
  onUpdateParam: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
  onCycleSpeed: () => void;
  onApplyPreset: (preset: EnvPreset) => void;
  onReset: () => void;
}

export function ControlDock({
  params,
  isNight,
  envPanelOpen,
  onToggleEnvPanel,
  onTogglePlay,
  onChangeProcessMode,
  onChangeViewMode,
  onToggleLabels,
  onUpdateParam,
  onCycleSpeed,
  onApplyPreset,
  onReset,
}: ControlDockProps) {
  const surfaceClass = isNight
    ? 'glass-surface-night text-slate-100'
    : 'glass-surface-day text-slate-900';

  const dividerClass = isNight ? 'bg-slate-700/80' : 'bg-slate-300/80';
  const mutedText = isNight ? 'text-slate-300' : 'text-slate-600';

  const lightStatus =
    params.lightIntensity === 0
      ? 'Ban đêm'
      : params.lightIntensity < 30
        ? 'Trời râm / Chiều tối'
        : params.lightIntensity < 70
          ? 'Nắng nhẹ'
          : 'Ban ngày nắng sáng';

  const moistureStatus =
    params.soilMoisture === 0
      ? 'Khô cằn'
      : params.soilMoisture < 28
        ? 'Đất rất khô'
        : params.soilMoisture >= 92
          ? 'Ngập úng (Kị khí)'
          : params.soilMoisture < 65
            ? 'Ẩm vừa'
            : 'Đủ nước';

  const co2Status =
    params.co2Level === 0
      ? 'Không có CO₂'
      : params.co2Level < 30
        ? 'Thiếu CO₂'
        : params.co2Level < 70
          ? 'Bình thường'
          : 'Dồi dào';

  const oxygenStatus =
    params.soilMoisture >= 92 || params.oxygenLevel < 22
      ? 'Thiếu O₂ (Lên men kị khí)'
      : params.oxygenLevel < 55
        ? 'O₂ trung bình'
        : 'Thoáng khí (Hiếu khí)';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center px-3 sm:bottom-5">
      {/* Environmental Conditions Popover Panel */}
      {envPanelOpen && (
        <div
          className={`pointer-events-auto mb-2.5 max-h-[68%] w-full max-w-[460px] overflow-y-auto rounded-2xl p-4 transition-colors duration-200 ${surfaceClass}`}
          role="dialog"
          aria-label="Điều chỉnh điều kiện môi trường"
        >
          <div className="flex items-center justify-between gap-2 pb-3">
            <div>
              <h2 className="text-sm font-bold tracking-tight">Điều kiện môi trường</h2>
              <p className={`text-xs ${mutedText}`}>
                Điều chỉnh ánh sáng, nước, CO₂ và O₂ để kiểm chứng quang hợp &amp; hô hấp
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleEnvPanel}
              aria-label="Đóng bảng điều kiện môi trường"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
                isNight
                  ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3">
            {/* 1. Light Intensity (Day / Night) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-light"
                  className="flex items-center gap-1.5 font-semibold"
                >
                  {params.lightIntensity === 0 ? (
                    <Moon className="h-3.5 w-3.5 text-indigo-400" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 text-amber-500" />
                  )}
                  <span>Cường độ ánh sáng (Ngày / Đêm)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11px] ${mutedText}`}>{lightStatus}</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      isNight ? 'text-amber-300' : 'text-amber-700'
                    }`}
                  >
                    {params.lightIntensity}%
                  </span>
                </div>
              </div>
              <input
                id="slider-light"
                type="range"
                min={0}
                max={100}
                step={1}
                value={params.lightIntensity}
                onChange={(e) => onUpdateParam('lightIntensity', Number(e.target.value))}
                className="photo-slider text-amber-500"
                style={{
                  background: `linear-gradient(to right, #f59e0b 0%, #f59e0b ${params.lightIntensity}%, ${
                    isNight ? '#334155' : '#e2e8f0'
                  } ${params.lightIntensity}%, ${isNight ? '#334155' : '#e2e8f0'} 100%)`,
                }}
              />
            </div>

            {/* 2. Soil Moisture (Water / Waterlogging) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-moisture"
                  className="flex items-center gap-1.5 font-semibold"
                >
                  <Droplets className="h-3.5 w-3.5 text-blue-600" />
                  <span>Độ ẩm đất (Nước / Ngập úng)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11px] ${mutedText}`}>{moistureStatus}</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      isNight ? 'text-blue-300' : 'text-blue-700'
                    }`}
                  >
                    {params.soilMoisture}%
                  </span>
                </div>
              </div>
              <input
                id="slider-moisture"
                type="range"
                min={0}
                max={100}
                step={1}
                value={params.soilMoisture}
                onChange={(e) => onUpdateParam('soilMoisture', Number(e.target.value))}
                className="photo-slider text-blue-600"
                style={{
                  background: `linear-gradient(to right, #2563eb 0%, #2563eb ${params.soilMoisture}%, ${
                    isNight ? '#334155' : '#e2e8f0'
                  } ${params.soilMoisture}%, ${isNight ? '#334155' : '#e2e8f0'} 100%)`,
                }}
              />
            </div>

            {/* 3. Oxygen Level (Aerobic vs Anaerobic Respiration) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-oxygen"
                  className="flex items-center gap-1.5 font-semibold"
                >
                  <Flame className="h-3.5 w-3.5 text-orange-500" />
                  <span>Lượng khí O₂ (Hô hấp)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11px] ${mutedText}`}>{oxygenStatus}</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      isNight ? 'text-orange-300' : 'text-orange-700'
                    }`}
                  >
                    {params.oxygenLevel}%
                  </span>
                </div>
              </div>
              <input
                id="slider-oxygen"
                type="range"
                min={0}
                max={100}
                step={1}
                value={params.oxygenLevel}
                onChange={(e) => onUpdateParam('oxygenLevel', Number(e.target.value))}
                className="photo-slider text-orange-500"
                style={{
                  background: `linear-gradient(to right, #f97316 0%, #f97316 ${params.oxygenLevel}%, ${
                    isNight ? '#334155' : '#e2e8f0'
                  } ${params.oxygenLevel}%, ${isNight ? '#334155' : '#e2e8f0'} 100%)`,
                }}
              />
            </div>

            {/* 4. CO2 Concentration */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-co2"
                  className="flex items-center gap-1.5 font-semibold"
                >
                  <Wind className="h-3.5 w-3.5 text-violet-500" />
                  <span>Lượng khí CO₂ (Quang hợp)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11px] ${mutedText}`}>{co2Status}</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      isNight ? 'text-violet-300' : 'text-violet-700'
                    }`}
                  >
                    {params.co2Level}%
                  </span>
                </div>
              </div>
              <input
                id="slider-co2"
                type="range"
                min={0}
                max={100}
                step={1}
                value={params.co2Level}
                onChange={(e) => onUpdateParam('co2Level', Number(e.target.value))}
                className="photo-slider text-violet-500"
                style={{
                  background: `linear-gradient(to right, #8b5cf6 0%, #8b5cf6 ${params.co2Level}%, ${
                    isNight ? '#334155' : '#e2e8f0'
                  } ${params.co2Level}%, ${isNight ? '#334155' : '#e2e8f0'} 100%)`,
                }}
              />
            </div>

            {/* 5. Simulation Speed Slider */}
            <div
              className={`border-t pt-2.5 ${
                isNight ? 'border-slate-700/70' : 'border-slate-200/80'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <label
                  htmlFor="slider-speed"
                  className="flex items-center gap-1.5 font-semibold"
                >
                  <Gauge className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Tốc độ chuyển động</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11px] ${mutedText}`}>
                    {params.speed < 0.75
                      ? 'Chậm (dễ quan sát)'
                      : params.speed > 1.35
                        ? 'Nhanh'
                        : 'Bình thường'}
                  </span>
                  <span
                    className={`font-mono-num font-semibold ${
                      isNight ? 'text-emerald-300' : 'text-emerald-700'
                    }`}
                  >
                    {params.speed.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}×
                  </span>
                </div>
              </div>
              <input
                id="slider-speed"
                type="range"
                min={0.25}
                max={2.5}
                step={0.05}
                value={params.speed}
                onChange={(e) => onUpdateParam('speed', Number(e.target.value))}
                className="photo-slider text-emerald-500"
                style={{
                  background: `linear-gradient(to right, #10b981 0%, #10b981 ${
                    ((params.speed - 0.25) / 2.25) * 100
                  }%, ${isNight ? '#334155' : '#e2e8f0'} ${
                    ((params.speed - 0.25) / 2.25) * 100
                  }%, ${isNight ? '#334155' : '#e2e8f0'} 100%)`,
                }}
              />
            </div>

            {/* Quick Verification Presets */}
            <div
              className={`flex flex-wrap items-center gap-1.5 border-t pt-2.5 ${
                isNight ? 'border-slate-700/70' : 'border-slate-200/80'
              }`}
            >
              <span className={`mr-1 text-[11px] font-medium ${mutedText}`}>Thử nhanh:</span>
              <button
                type="button"
                onClick={() => onApplyPreset('sunny')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  isNight
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Ngày nắng đủ ẩm
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('night')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  isNight
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Ban đêm (0% sáng)
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('drought')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  isNight
                    ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Đất khô hạn
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('waterlogged')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  isNight
                    ? 'bg-violet-950/80 text-violet-200 hover:bg-violet-900/80'
                    : 'bg-violet-50 text-violet-800 hover:bg-violet-100'
                }`}
              >
                Ngập úng (Kị khí)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ultra-Compact Floating Pill Bar */}
      <nav
        aria-label="Thanh điều khiển mô phỏng"
        className={`pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full px-2 py-1.5 transition-colors duration-200 sm:gap-1.5 sm:px-2.5 ${surfaceClass}`}
      >
        {/* Play / Pause */}
        <button
          type="button"
          onClick={onTogglePlay}
          title={params.isPlaying ? 'Tạm dừng mô phỏng' : 'Chạy mô phỏng'}
          className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
            params.isPlaying
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : isNight
                ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          {params.isPlaying ? (
            <>
              <Pause className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Tạm dừng</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Chạy</span>
            </>
          )}
        </button>

        {/* Process Mode Segmented Switch: Quang hợp | Hô hấp */}
        <div
          className={`flex shrink-0 items-center rounded-full p-0.5 ${
            isNight ? 'bg-slate-800/90' : 'bg-slate-200/75'
          }`}
          role="group"
          aria-label="Chọn quá trình hiển thị 3D"
        >
          <button
            type="button"
            onClick={() => onChangeProcessMode('photosynthesis')}
            className={`flex h-9 shrink-0 items-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
              params.processMode === 'photosynthesis'
                ? isNight
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-emerald-800 shadow-sm'
                : isNight
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Quang hợp
          </button>
          <button
            type="button"
            onClick={() => onChangeProcessMode('respiration')}
            className={`flex h-9 shrink-0 items-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-orange-500 ${
              params.processMode === 'respiration'
                ? isNight
                  ? 'bg-orange-600 text-white'
                  : 'bg-white text-orange-800 shadow-sm'
                : isNight
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hô hấp
          </button>
        </div>

        <div className={`mx-0.5 h-5 w-px shrink-0 ${dividerClass}`} aria-hidden="true" />

        {/* Environmental Conditions Popover Trigger */}
        <button
          type="button"
          onClick={onToggleEnvPanel}
          aria-expanded={envPanelOpen}
          className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
            envPanelOpen
              ? 'bg-sky-600 text-white hover:bg-sky-700'
              : isNight
                ? 'text-slate-200 hover:bg-slate-800'
                : 'text-slate-800 hover:bg-slate-100/90'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Môi trường</span>
        </button>

        {/* Quick Camera View Segmented Switch */}
        <div
          className={`flex shrink-0 items-center rounded-full p-0.5 ${
            isNight ? 'bg-slate-800/90' : 'bg-slate-200/75'
          }`}
          role="group"
          aria-label="Chuyển góc nhìn nhanh"
        >
          <button
            type="button"
            onClick={() => onChangeViewMode('overview')}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
              params.viewMode === 'overview'
                ? isNight
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-900 shadow-sm'
                : isNight
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Trees className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">Toàn cảnh</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode('leaf')}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
              params.viewMode === 'leaf'
                ? isNight
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-emerald-800 shadow-sm'
                : isNight
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ZoomIn className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">Tế bào lá</span>
          </button>
        </div>

        {/* Quick Speed Cycle */}
        <button
          type="button"
          onClick={onCycleSpeed}
          title="Nhấn để đổi nhanh tốc độ chuyển động (0.5×, 1×, 1.5×, 2×)"
          className={`flex h-10 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
            isNight
              ? 'bg-slate-800/80 text-emerald-300 hover:bg-slate-700'
              : 'bg-slate-100/90 text-slate-800 hover:bg-slate-200/80'
          }`}
        >
          <Gauge className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span className="font-mono-num">
            {params.speed.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}×
          </span>
        </button>

        {/* Toggle 3D Labels */}
        <button
          type="button"
          onClick={onToggleLabels}
          aria-pressed={params.showLabels}
          title="Bật hoặc tắt nhãn chú thích 3D"
          className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
            params.showLabels
              ? isNight
                ? 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : isNight
                ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
        >
          <Tag className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden lg:inline">Nhãn</span>
        </button>

        {/* Reset */}
        <button
          type="button"
          onClick={onReset}
          title="Đặt lại mô phỏng về mặc định"
          className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
            isNight
              ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
              : 'text-slate-700 hover:bg-slate-100/90 hover:text-slate-900'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        </button>
      </nav>
    </div>
  );
}
