import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  AlertTriangle,
  Flame,
  Eye,
  Thermometer,
} from 'lucide-react';
import { CameraPreset, FurnaceState, GUIDED_STEPS } from '../kieu-du-lieu/lo';

interface ControlDockProps {
  state: FurnaceState;
  warningMessage: string | null;
  onUpdateState: (updater: (prev: FurnaceState) => FurnaceState) => void;
  onReset: () => void;
  onToggleAutoCycle: () => void;
  onApplyGuidedStep: (step: number) => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  state,
  warningMessage,
  onUpdateState,
  onReset,
  onToggleAutoCycle,
  onApplyGuidedStep,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        if (
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA'
        ) {
          setCollapsed((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const canSmelt =
    state.isCharging &&
    state.hotBlastActive &&
    state.hasIronOre &&
    state.hasCoke;

  const statusText = canSmelt
    ? state.hasLimestone
      ? 'Đang luyện gang ổn định'
      : 'Đang luyện gang (Thiếu đá vôi tạo xỉ)'
    : state.isCharging || state.hotBlastActive
    ? 'Chưa đủ điều kiện phản ứng'
    : 'Đang nghỉ · Sẵn sàng vận hành';

  const currentStepObj =
    GUIDED_STEPS.find((s) => s.step === state.activeStep) || GUIDED_STEPS[0];

  const cameraOptions: { id: CameraPreset; label: string }[] = [
    { id: 'front', label: 'Chính diện (Hình 13.6)' },
    { id: 'top', label: 'Đỉnh nạp liệu' },
    { id: 'hearth', label: 'Nồi lò & Cửa tháo' },
    { id: 'iso', label: 'Góc nghiêng 3D' },
  ];

  // Collapsed state: slim floating controls tucked cleanly at top-right so 3D furnace gets 100% width
  if (collapsed) {
    return (
      <div className="absolute top-3 right-3 z-20 pointer-events-none flex flex-col items-end gap-1.5 max-w-[260px]">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="pointer-events-auto px-3.5 py-2 rounded-lg bg-[#0F172A]/95 border border-slate-700 text-xs font-semibold text-slate-100 hover:text-white hover:border-sky-400 flex items-center gap-1.5 shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          title="Phím tắt: H"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>Mở bảng điều khiển (H)</span>
        </button>

        <div className="pointer-events-auto w-full rounded-lg bg-[#0F172A]/92 border border-slate-700/90 px-3 py-2 text-[11px] text-slate-300 shadow-lg space-y-1">
          <div className="font-semibold text-white truncate">{statusText}</div>
          <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
            <span className="text-orange-300">
              Đáy: {Math.round(state.hearthTemp)}°C
            </span>
            <span className="text-amber-300">
              Xỉ: {Math.round(state.slagLevel * 100)}%
            </span>
            <span className="text-red-300">
              Gang: {Math.round(state.ironLevel * 100)}%
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Expanded state: right-docked vertical sidebar alongside the 3D viewport (zero overlap with blast furnace)
  return (
    <aside
      aria-label="Bảng điều khiển lò luyện gang"
      className="relative z-20 h-full w-[310px] sm:w-[340px] shrink-0 bg-[#0F172A] border-l border-slate-800 flex flex-col text-slate-100 shadow-2xl"
    >
      {/* Top Collapse Bar + Status & Telemetry */}
      <div className="p-3 border-b border-slate-800 space-y-2.5 shrink-0 bg-[#0D1526]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white hover:border-slate-500 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            title="Phím tắt: H"
          >
            <span>Thu gọn bảng điều khiển (H)</span>
            <ChevronRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateState((prev) => ({
                ...prev,
                soundEnabled: !prev.soundEnabled,
              }))
            }
            className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
              state.soundEnabled
                ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
            }`}
            title={state.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh mô phỏng'}
            aria-label="Bật hoặc tắt âm thanh"
          >
            {state.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Compact Status & Telemetry Strip */}
        <div className="rounded-lg bg-slate-900/95 border border-slate-800 p-2.5 space-y-2">
          <div className="text-xs font-semibold text-white leading-snug">
            {statusText}
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <div className="rounded bg-slate-950/80 border border-slate-800/90 px-2 py-1">
              <div className="text-[10px] text-slate-400">Nhiệt độ đáy</div>
              <div className="font-mono font-bold tabular-nums text-orange-300">
                {Math.round(state.hearthTemp)}°C
              </div>
            </div>
            <div className="rounded bg-slate-950/80 border border-slate-800/90 px-2 py-1">
              <div className="text-[10px] text-slate-400">Xỉ lỏng</div>
              <div className="font-mono font-bold tabular-nums text-amber-300">
                {Math.round(state.slagLevel * 100)}%
              </div>
            </div>
            <div className="rounded bg-slate-950/80 border border-slate-800/90 px-2 py-1">
              <div className="text-[10px] text-slate-400">Gang (&gt;95% Fe)</div>
              <div className="font-mono font-bold tabular-nums text-red-300">
                {Math.round(state.ironLevel * 100)}%
              </div>
            </div>
          </div>
        </div>

        {/* Diagnostic Warning Banner if present */}
        {warningMessage && (
          <div className="rounded-lg bg-[#2A1215] border border-amber-500/70 px-3 py-2 text-xs text-amber-200 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-snug">{warningMessage}</span>
            </div>
            {state.ironTapOpen && state.ironLevel <= 0.02 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateState((prev) => ({ ...prev, ironTapOpen: false }))
                }
                className="w-full px-2.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                Đóng cửa tháo gang
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Control Sections */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {/* Auto-Cycle & Reset */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleAutoCycle}
            className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              state.autoCycleActive
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            {state.autoCycleActive ? (
              <>
                <Pause className="w-3.5 h-3.5 shrink-0" />
                <span>Tạm dừng</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>Chạy tự động</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Làm lại (Reset)</span>
          </button>
        </div>

        {/* 1. Nạp Nguyên Liệu (Đỉnh Lò) */}
        <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white whitespace-nowrap">
              1. Nạp nguyên liệu (Đỉnh lò)
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  isCharging: !prev.isCharging,
                  autoCycleActive: false,
                }))
              }
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.isCharging
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {state.isCharging ? 'Đang nạp' : 'Bật nạp liệu'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <label className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-slate-950/70 border border-slate-800 cursor-pointer text-[11px] font-medium text-[#FCA5A5] whitespace-nowrap">
              <input
                type="checkbox"
                checked={state.hasIronOre}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    hasIronOre: e.target.checked,
                  }))
                }
                className="accent-red-500 rounded"
              />
              <span>Quặng sắt</span>
            </label>

            <label className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-slate-950/70 border border-slate-800 cursor-pointer text-[11px] font-medium text-slate-200 whitespace-nowrap">
              <input
                type="checkbox"
                checked={state.hasCoke}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    hasCoke: e.target.checked,
                  }))
                }
                className="accent-slate-400 rounded"
              />
              <span>Than cốc</span>
            </label>

            <label className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-slate-950/70 border border-slate-800 cursor-pointer text-[11px] font-medium text-amber-100 whitespace-nowrap">
              <input
                type="checkbox"
                checked={state.hasLimestone}
                onChange={(e) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    hasLimestone: e.target.checked,
                  }))
                }
                className="accent-amber-400 rounded"
              />
              <span>Đá vôi</span>
            </label>
          </div>
        </div>

        {/* 2. Thổi Không Khí Nóng (2 Ống Dưới) */}
        <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white whitespace-nowrap">
              2. Không khí nóng
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  hotBlastActive: !prev.hotBlastActive,
                  autoCycleActive: false,
                }))
              }
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.hotBlastActive
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {state.hotBlastActive ? 'Đang thổi' : 'Bật gió nóng'}
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded border border-slate-800">
            <Flame className="w-3.5 h-3.5 text-orange-400 ml-1 shrink-0" />
            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  hotBlastIntensity: 'standard',
                }))
              }
              className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                state.hotBlastIntensity === 'standard'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Mức chuẩn
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  hotBlastIntensity: 'boost',
                }))
              }
              className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                state.hotBlastIntensity === 'boost'
                  ? 'bg-orange-950 text-orange-300 border border-orange-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Tăng cường
            </button>
          </div>
        </div>

        {/* 3. Tháo Xỉ (Trái - Cao) & Tháo Gang (Phải - Đáy) */}
        <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
          <div className="text-xs font-bold text-white">
            3. Tháo xỉ &amp; Tháo gang
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] leading-tight">
              <span className="font-bold text-amber-300">Cửa tháo xỉ (Trái)</span>
              <span className="ml-1.5 font-mono tabular-nums text-slate-400">
                {Math.round(state.slagLevel * 100)}%
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  slagTapOpen: !prev.slagTapOpen,
                  autoCycleActive: false,
                }))
              }
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.slagTapOpen
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {state.slagTapOpen ? 'Đang mở' : 'Mở tháo xỉ'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] leading-tight">
              <span className="font-bold text-red-300">Cửa tháo gang (Phải)</span>
              <span className="ml-1.5 font-mono tabular-nums text-slate-400">
                {Math.round(state.ironLevel * 100)}%
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  ironTapOpen: !prev.ironTapOpen,
                  autoCycleActive: false,
                }))
              }
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.ironTapOpen
                  ? 'bg-red-500 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {state.ironTapOpen ? 'Đang mở' : 'Mở tháo gang'}
            </button>
          </div>
        </div>

        {/* 4. Góc nhìn & Hiển thị */}
        <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
          <div className="text-xs font-bold text-white">Góc nhìn &amp; Hiển thị</div>
          <div className="grid grid-cols-2 gap-1.5">
            {cameraOptions.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() =>
                  onUpdateState((prev) => ({
                    ...prev,
                    cameraPreset: cam.id,
                  }))
                }
                className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors truncate cursor-pointer ${
                  state.cameraPreset === cam.id
                    ? 'bg-slate-700 text-white border border-slate-500'
                    : 'bg-slate-950/70 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
                title={cam.label}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  showLabels: !prev.showLabels,
                }))
              }
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                state.showLabels
                  ? 'bg-sky-950/80 border-sky-500/60 text-sky-200'
                  : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Nhãn SGK</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  showTemperatureZones: !prev.showTemperatureZones,
                }))
              }
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                state.showTemperatureZones
                  ? 'bg-amber-950/80 border-amber-500/60 text-amber-200'
                  : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Thermometer className="w-3.5 h-3.5 shrink-0" />
              <span>Vùng nhiệt độ</span>
            </button>
          </div>
        </div>

        {/* 5. Bước thực hành (6 bước) */}
        <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
          <div className="text-xs font-bold text-white">Bước thực hành</div>
          <div className="grid grid-cols-3 gap-1.5">
            {GUIDED_STEPS.map((st) => (
              <button
                key={st.step}
                type="button"
                onClick={() => onApplyGuidedStep(st.step)}
                className={`px-2 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  state.activeStep === st.step
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                }`}
                title={st.title}
              >
                Bước {st.step}
              </button>
            ))}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300">
            {currentStepObj.title}
          </p>
        </div>
      </div>
    </aside>
  );
};
