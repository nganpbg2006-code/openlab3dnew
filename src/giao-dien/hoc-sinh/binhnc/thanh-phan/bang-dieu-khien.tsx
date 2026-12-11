import React, { useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  ChevronDown,
  ChevronUp,
  Droplets,
  Lock,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import { PhysicsState } from '../mo-phong/vat-ly';
import { CameraPreset } from './khung-nhin-phong-lab';

interface ControlPanelProps {
  state: PhysicsState;
  onToggleHole: () => void;
  onToggleTap: () => void;
  onReset: () => void;
  onToggleArrows: () => void;
  activePreset: CameraPreset | null;
  onSelectPreset: (preset: CameraPreset) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  state,
  onToggleHole,
  onToggleTap,
  onReset,
  onToggleArrows,
  activePreset,
  onSelectPreset,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section
      aria-label="Bảng điều khiển thí nghiệm"
      className="pointer-events-auto absolute bottom-4 right-4 z-20 w-[calc(100%-32px)] max-w-[336px] rounded-xl border border-slate-700/80 bg-slate-900/95 shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <span className="text-xs font-bold tracking-wide text-slate-100">
          Điều khiển thí nghiệm
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-500"
          aria-expanded={!collapsed}
        >
          <span>{collapsed ? 'Mở rộng' : 'Thu gọn'}</span>
          {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {!collapsed && (
        <div className="border-t border-slate-800 p-3.5 space-y-2.5">
          {/* Switch 1: Vent Hole on Cap */}
          <button
            type="button"
            onClick={onToggleHole}
            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sky-500 ${
              state.holeOpen
                ? 'border-sky-700/80 bg-sky-950/75 text-sky-100 hover:bg-sky-900/60'
                : 'border-orange-700/80 bg-orange-950/75 text-orange-100 hover:bg-orange-900/60'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {state.holeOpen ? (
                <Unlock className="h-4 w-4 shrink-0 text-sky-400" />
              ) : (
                <Lock className="h-4 w-4 shrink-0 text-orange-400" />
              )}
              <span className="truncate">Lỗ nhỏ trên nắp:</span>
            </span>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                state.holeOpen
                  ? 'bg-sky-600 text-white'
                  : 'bg-orange-600 text-white'
              }`}
            >
              {state.holeOpen ? 'ĐANG MỞ' : 'ĐANG BỊT KÍN'}
            </span>
          </button>

          {/* Switch 2: Water Spigot */}
          <button
            type="button"
            onClick={onToggleTap}
            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sky-500 ${
              state.tapOpen
                ? 'border-emerald-700/80 bg-emerald-950/75 text-emerald-100 hover:bg-emerald-900/60'
                : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Droplets
                className={`h-4 w-4 shrink-0 ${
                  state.tapOpen ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              <span className="truncate">Vòi nước:</span>
            </span>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                state.tapOpen
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-600 text-white'
              }`}
            >
              {state.tapOpen ? 'MỞ' : 'ĐÓNG'}
            </span>
          </button>

          {/* Pressure Arrows Toggle */}
          <button
            type="button"
            onClick={onToggleArrows}
            className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-500 ${
              state.showArrows
                ? 'border-indigo-700/70 bg-indigo-950/65 text-indigo-100 hover:bg-indigo-900/50'
                : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <ArrowUpDown
                className={`h-4 w-4 shrink-0 ${
                  state.showArrows ? 'text-indigo-400' : 'text-slate-500'
                }`}
              />
              <span className="truncate">
                Hiển thị mũi tên áp suất (p₀, p_khí, p_nước)
              </span>
            </span>
            <span className="shrink-0 text-[11px] font-bold text-slate-200 whitespace-nowrap">
              {state.showArrows ? 'BẬT' : 'TẮT'}
            </span>
          </button>

          {/* Camera Preset Strip & Reset Button */}
          <div className="pt-1.5 border-t border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="text-[11px] font-medium text-slate-400">
                Góc quan sát:
              </span>
              <div className="flex flex-1 items-center gap-1">
                {(
                  [
                    { id: 'overview', label: 'Toàn cảnh' },
                    { id: 'cap', label: 'Nắp bình' },
                    { id: 'spigot', label: 'Vòi nước' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      activePreset === preset.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onReset}
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 active:bg-slate-600 focus-visible:outline-2 focus-visible:outline-sky-500"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-300" />
              <span className="whitespace-nowrap">Châm đầy lại bình (Reset)</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
