import React from 'react';
import {
  PanelRightClose,
  PanelRightOpen,
  Play,
  Square,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import {
  SimulationState,
  TIRE_PRESETS,
  TireSizeId,
  Y_MAX,
  Y_MIN,
  formatAtm,
  formatKpa,
  getPressureLevel,
} from '../mo-phong/vat-ly';
import { CameraPresetId } from '../mo-phong/canh-bom';
import { PressureChart } from './bieu-do-ap-suat';

interface ControlDockProps {
  state: SimulationState;
  collapsed: boolean;
  onToggleCollapse: () => void;
  autoCycling: boolean;
  slowMotion: boolean;
  onToggleSlowMotion: () => void;
  onTriggerAutoCycle: () => void;
  onSliderChange: (y: number) => void;
  onSelectTireSize: (id: TireSizeId) => void;
  cameraPreset: CameraPresetId;
  onSelectCameraPreset: (preset: CameraPresetId) => void;
  onReset: () => void;
}

const PHASE_COPY: Record<SimulationState['phase'], string> = {
  idle: 'Kéo tay cầm chữ T trong không gian 3D hoặc kéo thanh trượt bên dưới.',
  intake: 'Đang kéo lên — Van nạp mở, khí trời tràn vào xi-lanh (p_bơm ≈ 1,00 atm).',
  compressing: 'Đang nén khí — Cả hai van đóng, thể tích giảm làm áp suất xi-lanh tăng.',
  exhaust: 'Đang đẩy khí vào lốp — p_bơm thắng p_lốp, van xả & van xe mở.',
  overpressure: 'Đạt ngưỡng quá áp an toàn (4,00 atm) — Nhấn Đặt lại để xả khí.',
};

export const ControlDock: React.FC<ControlDockProps> = ({
  state,
  collapsed,
  onToggleCollapse,
  autoCycling,
  slowMotion,
  onToggleSlowMotion,
  onTriggerAutoCycle,
  onSliderChange,
  onSelectTireSize,
  cameraPreset,
  onSelectCameraPreset,
  onReset,
}) => {
  const pressureLevel = getPressureLevel(state.pTire);

  const tireCardStyles =
    pressureLevel === 'danger'
      ? 'border-red-500/50 bg-red-950/40'
      : pressureLevel === 'optimal'
        ? 'border-amber-500/45 bg-amber-950/30'
        : 'border-slate-800 bg-[#161d2d]';

  const tireValueColor =
    pressureLevel === 'danger'
      ? 'text-red-400'
      : pressureLevel === 'optimal'
        ? 'text-amber-400'
        : 'text-emerald-400';

  const tireLevelText =
    pressureLevel === 'danger'
      ? 'Quá áp'
      : pressureLevel === 'optimal'
        ? 'Căng chuẩn'
        : 'Bình thường';

  if (collapsed) {
    return (
      <div className="absolute right-3 sm:right-4 bottom-4 md:top-1/2 md:bottom-auto md:-translate-y-1/2 z-30">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="h-11 px-3.5 rounded-xl bg-[#111622] border border-slate-700 text-slate-100 hover:bg-[#1a2234] hover:border-slate-600 shadow-xl inline-flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap"
          aria-expanded={false}
          title="Mở bảng điều khiển bên phải (H)"
        >
          <PanelRightOpen className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Bảng điều khiển</span>
          <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
            {formatAtm(state.pTire)} atm
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Bảng điều khiển mô phỏng bơm xe đạp"
      className="absolute inset-y-0 right-0 z-30 w-[min(372px,92%)] md:static md:w-[368px] lg:w-[392px] shrink-0 h-full bg-[#111622] border-l border-slate-800 flex flex-col shadow-2xl md:shadow-none"
    >
      {/* Sidebar Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-100 tracking-tight">
            Bảng điều khiển &amp; Đo áp suất
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Thông số tức thời · Phím tắt H để thu gọn
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-10 h-10 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 inline-flex items-center justify-center transition-colors shrink-0"
          aria-label="Thu gọn bảng điều khiển"
          title="Thu gọn bảng điều khiển (H)"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Control Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Overpressure Safety Alert */}
        {state.overpressured && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-950/75 border border-red-500/60 text-red-100 space-y-2.5"
          >
            <div className="flex items-start gap-2 text-xs font-medium leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>
                Áp suất vượt giới hạn an toàn của lốp (4,00 atm)! Đã khóa thao
                tác đẩy thêm.
              </span>
            </div>
            <button
              type="button"
              onClick={onReset}
              className="w-full h-9 rounded-lg bg-red-500 hover:bg-red-400 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Xả khí &amp; Đặt lại thí nghiệm</span>
            </button>
          </div>
        )}

        {/* Section 1: Dual Pressure Gauges */}
        <div className="space-y-2.5">
          {/* Cylinder Pressure Card */}
          <div className="p-3.5 rounded-xl border border-slate-800 bg-[#161d2d]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-200">
                Áp suất ống bơm (p_bơm)
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                V = {(state.vPump * 100).toFixed(0)}% V₀
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 my-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono tabular-nums text-sky-400">
                  {formatAtm(state.pPump)}
                </span>
                <span className="text-xs font-mono text-slate-400">atm</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {formatKpa(state.pPump)} kPa
              </span>
            </div>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800">
              <span className="text-slate-400">Van nạp (trên pít-tông)</span>
              <span
                className={`font-semibold font-mono text-[11px] ${
                  state.inletValveOpen ? 'text-indigo-400' : 'text-slate-500'
                }`}
              >
                {state.inletValveOpen ? 'ĐANG MỞ (Hút khí)' : 'ĐÓNG'}
              </span>
            </div>
          </div>

          {/* Tire Pressure Card */}
          <div className={`p-3.5 rounded-xl border transition-colors ${tireCardStyles}`}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-200">
                Áp suất lốp xe (p_lốp)
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                {tireLevelText} · {state.strokeCount} nhịp
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 my-1.5">
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-2xl font-bold font-mono tabular-nums ${tireValueColor}`}
                >
                  {formatAtm(state.pTire)}
                </span>
                <span className="text-xs font-mono text-slate-400">atm</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {formatKpa(state.pTire)} kPa
              </span>
            </div>

            {/* Tire Inflation Fullness Bar */}
            {(() => {
              const fillPct = Math.round(
                Math.max(0, Math.min(100, ((state.pTire - 1.0) / 2.85) * 100))
              );
              const fillLabel = state.overpressured
                ? 'Quá áp'
                : fillPct < 12
                  ? 'Xẹp thiếu hơi'
                  : fillPct < 42
                    ? 'Hơi non'
                    : fillPct < 80
                      ? 'Đang đầy dần'
                      : 'Căng đầy';
              const barColor =
                pressureLevel === 'danger'
                  ? 'bg-red-500'
                  : pressureLevel === 'optimal'
                    ? 'bg-amber-400'
                    : 'bg-emerald-400';
              return (
                <div className="mb-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Độ đầy lốp: {fillLabel}</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {fillPct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${barColor}`}
                      style={{ width: `${Math.max(4, fillPct)}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800">
              <span className="text-slate-400">Van xả &amp; Van xe</span>
              <span
                className={`font-semibold font-mono text-[11px] ${
                  state.outletValveOpen ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                {state.outletValveOpen ? 'ĐANG MỞ (Khí vào lốp)' : 'ĐÓNG'}
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Real-Time Pressure Chart */}
        <PressureChart
          history={state.history}
          pPump={state.pPump}
          pTire={state.pTire}
        />

        {/* Section 3: Piston Manipulation & Auto-Pump */}
        <div className="pt-3 border-t border-slate-800 space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label
                htmlFor="piston-position-slider"
                className="font-semibold text-slate-200"
              >
                Vị trí pít-tông
              </label>
              <span className="font-mono tabular-nums text-[11px] text-sky-400">
                {(state.yPiston * 100).toFixed(0)}% hành trình
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                Đáy
              </span>
              <input
                id="piston-position-slider"
                type="range"
                min={Y_MIN}
                max={Y_MAX}
                step={0.005}
                value={state.yPiston}
                onChange={(e) => onSliderChange(parseFloat(e.target.value))}
                className="pump-slider w-full h-8"
                aria-label="Điều chỉnh vị trí pít-tông"
              />
              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                Đỉnh
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">
              {PHASE_COPY[state.phase]}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onTriggerAutoCycle}
              disabled={state.overpressured && !autoCycling}
              className={`h-10 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                autoCycling
                  ? 'bg-slate-700 text-white hover:bg-slate-600'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
              }`}
            >
              {autoCycling ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Dừng bơm</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Bơm 1 nhịp</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleSlowMotion}
              className={`h-10 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                slowMotion
                  ? 'bg-indigo-950/70 border-indigo-500/60 text-indigo-300'
                  : 'bg-[#161d2d] border-slate-700 text-slate-300 hover:text-slate-100 hover:border-slate-600'
              }`}
              title="Bật chế độ quay chậm để quan sát chi tiết van đóng mở"
            >
              {slowMotion ? 'Quay chậm 0.4×' : 'Tốc độ 1×'}
            </button>
          </div>
        </div>

        {/* Section 4: Tire Volume Parameter */}
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              Thể tích lốp xe (V_lốp)
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {TIRE_PRESETS[state.tireSizeId].volume.toFixed(0)}·V₀
            </span>
          </div>
          <div
            className="grid grid-cols-3 gap-1 p-1 bg-[#0b0f17] border border-slate-800 rounded-lg"
            role="group"
            aria-label="Chọn thể tích lốp xe"
          >
            {(Object.keys(TIRE_PRESETS) as TireSizeId[]).map((id) => {
              const preset = TIRE_PRESETS[id];
              const active = state.tireSizeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTireSize(id)}
                  title={preset.description}
                  className={`h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {id === 'small'
                    ? 'Nhỏ 3V₀'
                    : id === 'standard'
                      ? 'Chuẩn 5V₀'
                      : 'Lớn 8V₀'}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {TIRE_PRESETS[state.tireSizeId].description}
          </p>
        </div>

        {/* Section 5: Camera Angle Presets */}
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <span className="block text-xs font-semibold text-slate-200">
            Góc nhìn camera 3D
          </span>
          <div
            className="grid grid-cols-3 gap-1 p-1 bg-[#0b0f17] border border-slate-800 rounded-lg"
            role="group"
            aria-label="Chọn góc nhìn camera"
          >
            {(
              [
                ['front', 'Chính diện'],
                ['valves', 'Cận van'],
                ['overview', 'Góc 3D'],
              ] as [CameraPresetId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCameraPreset(id)}
                className={`h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  cameraPreset === id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
