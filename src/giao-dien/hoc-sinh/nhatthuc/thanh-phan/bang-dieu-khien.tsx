/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { EclipseMode, Language } from '../kieu-du-lieu/mo-phong';
import { translations } from '../du-lieu/ban-dich';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Sun,
  Moon,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
} from 'lucide-react';

interface ControlPanelProps {
  mode: EclipseMode;
  setMode: (mode: EclipseMode) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  speed: number;
  setSpeed: (speed: number) => void;
  moonAngle: number;
  setMoonAngle: (angle: number | ((prev: number) => number)) => void;
  moonInclination: number;
  setMoonInclination: (val: number) => void;
  showRays: boolean;
  setShowRays: React.Dispatch<React.SetStateAction<boolean>>;
  showUmbraPenumbra: boolean;
  setShowUmbraPenumbra: React.Dispatch<React.SetStateAction<boolean>>;
  showLabels: boolean;
  setShowLabels: React.Dispatch<React.SetStateAction<boolean>>;
  showOrbitPath: boolean;
  setShowOrbitPath: React.Dispatch<React.SetStateAction<boolean>>;
  language: Language;
  onResetView: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  mode,
  setMode,
  isPlaying,
  setIsPlaying,
  speed,
  setSpeed,
  moonAngle,
  setMoonAngle,
  moonInclination,
  setMoonInclination,
  showRays,
  setShowRays,
  showUmbraPenumbra,
  setShowUmbraPenumbra,
  showLabels,
  setShowLabels,
  showOrbitPath,
  setShowOrbitPath,
  language,
  onResetView,
  onZoomIn,
  onZoomOut,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const t = translations[language];

  // Helper to switch mode and automatically set optimal demonstration angle
  const handleModeChange = (newMode: EclipseMode) => {
    setMode(newMode);
    if (newMode === 'solar_eclipse') {
      setMoonAngle(0); // perfect New Moon alignment
    } else {
      setMoonAngle(180); // perfect Full Moon alignment
    }
  };

  const handleStep = (direction: 'back' | 'forward') => {
    setIsPlaying(false);
    const step = 4;
    setMoonAngle((prev) => {
      const next = direction === 'forward' ? prev + step : prev - step;
      return (next + 360) % 360;
    });
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Collapse Toggle Pill */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="px-4 py-1 -mb-3 z-10 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700/80 rounded-full text-xs font-medium flex items-center gap-1.5 shadow-md transition-colors"
      >
        {isExpanded ? (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Thu gọn bảng điều khiển</span>
          </>
        ) : (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Mở rộng bảng điều khiển</span>
          </>
        )}
      </button>

      {/* Main Dock Container */}
      {isExpanded && (
        <div className="w-full bg-[#0b1120] border border-slate-800 rounded-2xl p-4 shadow-2xl flex flex-col gap-4">
          {/* Row 1: Primary Mode Switcher & Viewport Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => handleModeChange('solar_eclipse')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 ${
                  mode === 'solar_eclipse'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{t.solar_eclipse}</span>
              </button>
              <button
                onClick={() => handleModeChange('lunar_eclipse')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 ${
                  mode === 'lunar_eclipse'
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{t.lunar_eclipse}</span>
              </button>
            </div>

            {/* Inclination Mode: 0° vs 5° */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
              <span className="text-[11px] text-slate-400 px-2 font-medium">Góc nghiêng:</span>
              <button
                onClick={() => setMoonInclination(0)}
                className={`px-2.5 py-1 font-medium rounded-lg transition-colors ${
                  moonInclination === 0
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                0° (Lý tưởng)
              </button>
              <button
                onClick={() => setMoonInclination(5.14)}
                className={`px-2.5 py-1 font-medium rounded-lg transition-colors ${
                  moonInclination > 0
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                5.14° (Thực tế)
              </button>
            </div>

            {/* Viewport Zoom & Fullscreen Toolbar */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={onZoomIn}
                title={t.zoom_in}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={onZoomOut}
                title={t.zoom_out}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={onResetView}
                title={t.reset_view}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={onToggleFullscreen}
                title={isFullscreen ? t.exit_fullscreen : t.fullscreen}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Row 2: Playback Controls & Orbit Scrubber */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* Play / Step Buttons (lg:col-span-4) */}
            <div className="lg:col-span-4 flex items-center gap-2">
              <button
                onClick={() => handleStep('back')}
                title={t.step_backward}
                className="p-2 text-slate-300 hover:text-white bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all flex-1 shadow-md ${
                  isPlaying
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>{t.pause}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>{t.play}</span>
                  </>
                )}
              </button>

              <button
                onClick={() => handleStep('forward')}
                title={t.step_forward}
                className="p-2 text-slate-300 hover:text-white bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              {/* Speed Multiplier */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                {[0.5, 1, 2, 5].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSpeed(s)}
                    className={`px-2 py-1 rounded-lg font-medium transition-colors ${
                      speed === s
                        ? 'bg-slate-800 text-amber-400 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            {/* Orbit Angle Scrubber (lg:col-span-8) */}
            <div className="lg:col-span-8 flex flex-col gap-1.5 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Vị trí Mặt Trăng trên quỹ đạo:</span>
                </span>
                <span className="font-mono text-amber-400 font-semibold tabular-nums">
                  {Math.round(moonAngle)}°{' '}
                  <span className="text-slate-500 font-normal">
                    {Math.abs(moonAngle) < 15 || Math.abs(moonAngle - 360) < 15
                      ? '· Trăng non (Mùng 1)'
                      : Math.abs(moonAngle - 180) < 15
                      ? '· Trăng tròn (Rằm 15)'
                      : ''}
                  </span>
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="360"
                step="1"
                value={moonAngle}
                onChange={(e) => {
                  setIsPlaying(false);
                  setMoonAngle(parseFloat(e.target.value));
                }}
                className="w-full accent-amber-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />

              {/* Quick Jump Markers */}
              <div className="flex justify-between text-[10px] text-slate-500 px-1 font-mono">
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setMoonAngle(0);
                  }}
                  className="hover:text-amber-400 transition-colors"
                >
                  0° (Nhật thực)
                </button>
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setMoonAngle(90);
                  }}
                  className="hover:text-slate-300 transition-colors"
                >
                  90° (Thượng huyền)
                </button>
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setMoonAngle(180);
                  }}
                  className="hover:text-rose-400 transition-colors"
                >
                  180° (Nguyệt thực)
                </button>
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setMoonAngle(270);
                  }}
                  className="hover:text-slate-300 transition-colors"
                >
                  270° (Hạ huyền)
                </button>
              </div>
            </div>
          </div>

          {/* Row 3: Layer Display Toggles */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/80 text-xs">
            <span className="text-slate-400 flex items-center gap-1.5 font-medium">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              <span>Hiển thị:</span>
            </span>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
              <input
                type="checkbox"
                checked={showUmbraPenumbra}
                onChange={(e) => setShowUmbraPenumbra(e.target.checked)}
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>{t.umbra} & {t.penumbra}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
              <input
                type="checkbox"
                checked={showRays}
                onChange={(e) => setShowRays(e.target.checked)}
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>{t.light_rays}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
              <input
                type="checkbox"
                checked={showOrbitPath}
                onChange={(e) => setShowOrbitPath(e.target.checked)}
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>{t.orbit_path}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
              <input
                type="checkbox"
                checked={showLabels}
                onChange={(e) => setShowLabels(e.target.checked)}
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>{t.labels}</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
