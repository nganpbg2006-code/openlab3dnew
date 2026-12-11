import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  Square,
  Tag,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  CameraPresetId,
  DerivedPhysics,
  SimulationState,
} from '../vat-ly/mo-hinh-mo-phong';

interface ControlDeckProps {
  simState: SimulationState;
  derived: DerivedPhysics;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onToggleClock: () => void;
  onTogglePump: () => void;
  onRestoreAir: () => void;
  onReset: () => void;
  onSliderChange: (vacuumLevel: number) => void;
  onSelectCamera: (preset: CameraPresetId) => void;
  onToggleGlassFade: () => void;
  onToggleAnnotations: () => void;
  onToggleSound: () => void;
}

const CAMERA_PRESETS: { id: CameraPresetId; label: string }[] = [
  { id: 'overview', label: 'Toàn cảnh' },
  { id: 'front', label: 'Phía trước' },
  { id: 'top', label: 'Phía trên' },
  { id: 'clockClose', label: 'Cận cảnh đồng hồ' },
  { id: 'insideJar', label: 'Bên trong chuông' },
];

export const ControlDeck: React.FC<ControlDeckProps> = ({
  simState,
  derived,
  collapsed,
  onToggleCollapsed,
  onToggleClock,
  onTogglePump,
  onRestoreAir,
  onReset,
  onSliderChange,
  onSelectCamera,
  onToggleGlassFade,
  onToggleAnnotations,
  onToggleSound,
}) => {
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const sliderPct = Math.round(simState.vacuumLevel * 100);
  const currentCamLabel =
    CAMERA_PRESETS.find((c) => c.id === simState.cameraPreset)?.label ??
    'Toàn cảnh';

  return (
    <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[calc(100%-24px)]">
      {/* Tiny discrete collapse handle */}
      <button
        type="button"
        onClick={() => {
          setCameraMenuOpen(false);
          onToggleCollapsed();
        }}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#11141C]/90 border border-white/10 text-[11px] font-medium text-slate-400 hover:text-slate-100 hover:border-white/20 transition-colors whitespace-nowrap cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3 h-3" />
            Điều khiển
          </>
        ) : (
          <>
            <ChevronDown className="w-3 h-3" />
            Ẩn thanh
          </>
        )}
      </button>

      {/* Single Condensed Dark Floating Bar */}
      {!collapsed && (
        <div
          role="region"
          aria-label="Bảng điều khiển thí nghiệm"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#10131A]/95 border border-white/12 shadow-2xl"
        >
          {/* Clock ON/OFF */}
          <button
            type="button"
            onClick={onToggleClock}
            title={simState.clockRunning ? 'Tắt đồng hồ báo thức' : 'Bật đồng hồ báo thức'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              simState.clockRunning
                ? 'bg-emerald-500/18 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {simState.clockRunning ? (
              <Bell className="w-3.5 h-3.5" />
            ) : (
              <BellOff className="w-3.5 h-3.5" />
            )}
            {simState.clockRunning ? 'Tắt đồng hồ' : 'Bật đồng hồ'}
          </button>

          {/* Vacuum Pump START/STOP */}
          <button
            type="button"
            onClick={onTogglePump}
            title={simState.pumpRunning ? 'Dừng máy hút chân không' : 'Bật máy hút không khí'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              simState.pumpRunning
                ? 'bg-amber-500/20 border-amber-400/45 text-amber-200 hover:bg-amber-500/30'
                : 'bg-sky-500 border-sky-400 text-slate-950 hover:bg-sky-400'
            }`}
          >
            {simState.pumpRunning ? (
              <Square className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            {simState.pumpRunning ? 'Dừng hút' : 'Hút khí'}
          </button>

          {/* Restore Air */}
          <button
            type="button"
            onClick={onRestoreAir}
            title="Khôi phục không khí vào chuông"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              simState.restoringAir
                ? 'bg-teal-500/20 border-teal-400/40 text-teal-200'
                : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            Nạp khí
          </button>

          {/* Reset */}
          <button
            type="button"
            onClick={onReset}
            title="Đặt lại thí nghiệm"
            aria-label="Đặt lại thí nghiệm"
            className="inline-flex items-center justify-center p-1.5 rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <span className="hidden sm:inline-block w-px h-5 bg-white/10 mx-0.5" aria-hidden="true" />

          {/* Compact Inline Vacuum Slider */}
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex flex-col w-32 sm:w-40">
              <div className="flex items-center justify-between text-[10.5px] leading-none mb-1.5">
                <label htmlFor="vacuum-level-slider" className="text-slate-400 font-medium">
                  Mức hút
                </label>
                <span className="font-mono-tabular text-slate-200 font-semibold">
                  {sliderPct}% · {derived.pressureKpa.toFixed(1)} kPa
                </span>
              </div>
              <input
                id="vacuum-level-slider"
                type="range"
                min={0}
                max={100}
                step={0.5}
                value={Number((simState.vacuumLevel * 100).toFixed(1))}
                onChange={(e) => onSliderChange(Number(e.target.value) / 100)}
                className="lab-slider w-full"
                style={{
                  background: `linear-gradient(to right, #38bdf8 0%, #38bdf8 ${sliderPct}%, #272d3a ${sliderPct}%, #272d3a 100%)`,
                }}
              />
            </div>
          </div>

          <span className="hidden sm:inline-block w-px h-5 bg-white/10 mx-0.5" aria-hidden="true" />

          {/* Compact Camera View Dropdown (pops upward so zero bar bloat) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setCameraMenuOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cameraMenuOpen
                  ? 'bg-white/15 border-white/25 text-white'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-slate-400" />
              <span>{currentCamLabel}</span>
            </button>

            {cameraMenuOpen && (
              <div className="absolute bottom-full right-0 mb-2 w-44 p-1 rounded-lg bg-[#141821] border border-white/15 shadow-2xl flex flex-col gap-0.5">
                {CAMERA_PRESETS.map((cam) => {
                  const active = simState.cameraPreset === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => {
                        onSelectCamera(cam.id);
                        setCameraMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      {cam.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3 Compact Icon-Only Utility Toggles */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleGlassFade}
              title={
                simState.glassFaded
                  ? 'Hiện rõ chuông thủy tinh'
                  : 'Làm mờ chuông thủy tinh để xem bên trong'
              }
              aria-label="Làm mờ chuông thủy tinh"
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                simState.glassFaded
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {simState.glassFaded ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAnnotations}
              title={simState.showAnnotations ? 'Ẩn chú thích 3D' : 'Hiện chú thích 3D'}
              aria-label="Chú thích thiết bị 3D"
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                simState.showAnnotations
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={simState.soundEnabled ? 'Tắt âm thanh mô phỏng' : 'Bật âm thanh mô phỏng'}
              aria-label="Bật hoặc tắt âm thanh"
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                simState.soundEnabled
                  ? 'bg-white/5 border-white/10 text-sky-300 hover:bg-white/10'
                  : 'bg-white/5 border-white/10 text-slate-500 hover:text-slate-300'
              }`}
            >
              {simState.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
