import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  FlaskConical,
  Globe,
  Layers,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StepForward,
  Tag,
} from 'lucide-react';
import {
  CLINKER_CAMERA_PRESETS,
  CLINKER_STAGES,
  CLINKER_THERMAL_ZONES,
  LIME_STAGES,
  type CameraPreset,
  type PlayState,
  type SimulationMode,
} from '../du-lieu/noi-dung-hoa-hoc';

interface ControlDockProps {
  mode: SimulationMode;
  playState: PlayState;
  speed: number;
  cameraPreset: CameraPreset;
  cutawayMode: boolean;
  showAnnotations: boolean;
  showEquation: boolean;
  stageIndex: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onSpeedUp: () => void;
  onSpeedDown: () => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onSetCutaway: (enabled: boolean) => void;
  onToggleAnnotations: () => void;
  onToggleEquation: () => void;
}

export function ControlDock({
  mode,
  playState,
  speed,
  cameraPreset,
  cutawayMode,
  showAnnotations,
  showEquation,
  stageIndex,
  onStart,
  onPause,
  onResume,
  onReset,
  onSpeedUp,
  onSpeedDown,
  onSelectCamera,
  onSetCutaway,
  onToggleAnnotations,
  onToggleEquation,
}: ControlDockProps) {
  const [collapsed, setCollapsed] = useState(false);

  const stages = mode === 'lime' ? LIME_STAGES : CLINKER_STAGES;
  const activeStage = stages[Math.min(stageIndex, stages.length - 1)];

  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex w-[calc(100%-24px)] max-w-[1080px] -translate-x-1/2 flex-col items-center">
      {/* Collapse / Expand Handle (Zen / Full-view toggle) */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0F172A]/95 px-3 py-1 text-xs font-medium text-slate-200 shadow-sm transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        aria-expanded={!collapsed}
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? 'Hiện bảng điều khiển' : 'Ẩn bảng điều khiển'}</span>
      </button>

      {/* Main Unified Control Dock (solid rgba background, zero backdrop-filter over WebGL) */}
      <div
        className={`pointer-events-auto w-full overflow-hidden rounded-xl border border-slate-700/90 bg-[#0F172A]/95 text-slate-100 shadow-xl transition-transform duration-200 ${
          collapsed ? 'translate-y-[120%] pointer-events-none h-0 border-0' : 'translate-y-0'
        }`}
      >
        {/* Top Stage Progress Strip */}
        <div className="border-b border-slate-800 px-4 py-2">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-orange-400">
                {playState === 'idle'
                  ? 'Sẵn sàng mô phỏng — Nhấn "Bắt đầu" để quan sát quy trình'
                  : activeStage.title}
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-300">{activeStage.description}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-slate-400">
              {stages.map((st, idx) => {
                const isActive = playState !== 'idle' && idx === stageIndex;
                const isDone = playState !== 'idle' && idx < stageIndex;
                return (
                  <span
                    key={st.id}
                    className={`flex items-center gap-1 whitespace-nowrap ${
                      isActive
                        ? 'font-semibold text-white'
                        : isDone
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                    }`}
                  >
                    <span className="tabular-nums">{st.id}.</span>
                    <span className="hidden lg:inline">{st.shortTitle}</span>
                    {idx < stages.length - 1 && (
                      <span aria-hidden="true" className="mx-0.5 text-slate-600">
                        /
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* 4 Thermal Zones Reference Bar (shown in Clinker Cutaway Mode B) */}
          {mode === 'clinker' && cutawayMode && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-800/90 pt-2 text-[11px] text-slate-300">
              <span className="font-semibold text-slate-400 whitespace-nowrap">
                Các vùng nhiệt (mô phỏng tham khảo):
              </span>
              {CLINKER_THERMAL_ZONES.map((z) => (
                <span key={z.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: z.color }}
                  />
                  <span>{z.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Mode 2 Dedicated 7-Camera Preset Strip */}
        {mode === 'clinker' && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-[#0B1120]/60 px-3 py-1.5 sm:px-4">
            <span className="inline-flex items-center gap-1 pr-1 text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
              <Camera className="h-3.5 w-3.5" />
              <span>Góc nhìn:</span>
            </span>
            {CLINKER_CAMERA_PRESETS.map((preset) => {
              const active = cameraPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectCamera(preset.id)}
                  title={preset.label}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        )}

        {/* Primary Playback, Speed, Shell Cutaway / View & Overlay Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
          {/* Playback Controls: 1. Bắt đầu, 2. Tạm dừng, 3. Tiếp tục, 4. Reset */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onStart}
              className="flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Bắt đầu</span>
            </button>

            <button
              type="button"
              onClick={onPause}
              disabled={playState !== 'running'}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Tạm dừng</span>
            </button>

            <button
              type="button"
              onClick={onResume}
              disabled={playState !== 'paused'}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <StepForward className="h-3.5 w-3.5" />
              <span>Tiếp tục</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>

          {/* Speed Controls: 5. Tăng tốc độ, 6. Giảm tốc độ */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 p-1">
            <button
              type="button"
              onClick={onSpeedDown}
              disabled={speed <= 0.25}
              title="Giảm tốc độ mô phỏng"
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Giảm tốc</span>
            </button>
            <span className="px-2 font-formula text-xs font-semibold text-amber-300 tabular-nums whitespace-nowrap">
              {speed.toFixed(2)}x
            </span>
            <button
              type="button"
              onClick={onSpeedUp}
              disabled={speed >= 2.5}
              title="Tăng tốc độ mô phỏng"
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Tăng tốc</span>
            </button>
          </div>

          {/* View Mode (Mode A Exterior / Mode B Cutaway for Clinker; Interior / Overview for Lime) + Overlays */}
          <div className="flex flex-wrap items-center gap-1.5">
            {mode === 'clinker' ? (
              <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800/90 p-0.5">
                <button
                  type="button"
                  onClick={() => onSetCutaway(false)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !cutawayMode
                      ? 'bg-slate-200 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Bên ngoài</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetCutaway(true)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cutawayMode
                      ? 'bg-orange-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Mặt cắt lò</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800/90 p-0.5">
                <button
                  type="button"
                  onClick={() => onSelectCamera('interior')}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === 'interior'
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Bên trong lò</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectCamera('overview')}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === 'overview'
                      ? 'bg-slate-200 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Toàn cảnh</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleAnnotations}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showAnnotations
                  ? 'border-emerald-500/70 bg-emerald-600/25 text-emerald-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Chú thích</span>
            </button>

            <button
              type="button"
              onClick={onToggleEquation}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showEquation
                  ? 'border-amber-500/70 bg-amber-600/25 text-amber-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Phương trình</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
