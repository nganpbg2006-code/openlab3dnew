import React from 'react';
import {
  ArrowDownUp,
  Droplets,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Repeat,
  RotateCcw,
  Video,
} from 'lucide-react';
import { SimulationState, isValveOpen } from '../mo-phong/vat-ly';

interface ControlPanelProps {
  snapshot: SimulationState;
  showLabelsAndArrows: boolean;
  onSinglePump: () => void;
  onToggleContinuousPump: () => void;
  onValveHoldStart: () => void;
  onValveHoldEnd: () => void;
  onToggleValveLock: () => void;
  onReset: () => void;
  onToggleLabels: () => void;
  onResetCamera: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  snapshot,
  showLabelsAndArrows,
  onSinglePump,
  onToggleContinuousPump,
  onValveHoldStart,
  onValveHoldEnd,
  onToggleValveLock,
  onReset,
  onToggleLabels,
  onResetCamera,
}) => {
  const valveOpen = isValveOpen(snapshot);

  return (
    <section
      aria-label="Bảng điều khiển thí nghiệm"
      className="pointer-events-auto w-full sm:w-[272px] rounded-xl bg-slate-900/95 border border-slate-700/80 shadow-lg text-slate-100 p-3 sm:p-3.5"
    >
      {/* Primary Pumping & Spray Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
        {/* 1. Single Pump Stroke */}
        <button
          type="button"
          onClick={onSinglePump}
          disabled={snapshot.continuousPump}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 active:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
        >
          <ArrowDownUp className="w-4 h-4 shrink-0" />
          <span>Bơm khí (1 nhịp)</span>
        </button>

        {/* 2. Hold-to-Spray Valve Button */}
        <button
          type="button"
          onPointerDown={onValveHoldStart}
          onPointerUp={onValveHoldEnd}
          onPointerLeave={onValveHoldEnd}
          onPointerCancel={onValveHoldEnd}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') onValveHoldStart();
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') onValveHoldEnd();
          }}
          className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap ${
            valveOpen
              ? 'bg-sky-500 text-white hover:bg-sky-400'
              : 'bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700'
          }`}
        >
          <Droplets className="w-4 h-4 shrink-0" />
          <span>{valveOpen ? 'Đang mở van phun' : 'Nhấn giữ: Mở van phun'}</span>
        </button>
      </div>

      {/* Toggle Switches */}
      <div className="mt-2.5 pt-2.5 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-1 gap-2">
        {/* Continuous Pump Toggle */}
        <button
          type="button"
          role="switch"
          aria-checked={snapshot.continuousPump}
          onClick={onToggleContinuousPump}
          className={`flex items-center justify-between gap-2 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            snapshot.continuousPump
              ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
              : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <Repeat className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Bơm liên tục</span>
          </span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 transition-colors shrink-0 ${
              snapshot.continuousPump ? 'bg-amber-400' : 'bg-slate-600'
            }`}
          >
            <span
              className={`block w-3 h-3 rounded-full bg-white transition-transform ${
                snapshot.continuousPump ? 'translate-x-3' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        {/* Lock Valve Open Switch (hands-free continuous spraying) */}
        <button
          type="button"
          role="switch"
          aria-checked={snapshot.isValveLockedOpen}
          onClick={onToggleValveLock}
          className={`flex items-center justify-between gap-2 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            snapshot.isValveLockedOpen
              ? 'bg-sky-500/15 border-sky-400/60 text-sky-200'
              : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            {snapshot.isValveLockedOpen ? (
              <LockOpen className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">Khóa mở van phun</span>
          </span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 transition-colors shrink-0 ${
              snapshot.isValveLockedOpen ? 'bg-sky-400' : 'bg-slate-600'
            }`}
          >
            <span
              className={`block w-3 h-3 rounded-full bg-white transition-transform ${
                snapshot.isValveLockedOpen ? 'translate-x-3' : 'translate-x-0'
              }`}
            />
          </span>
        </button>

        {/* Show Labels & Pressure Arrows Toggle */}
        <button
          type="button"
          role="switch"
          aria-checked={showLabelsAndArrows}
          onClick={onToggleLabels}
          className={`col-span-2 sm:col-span-1 flex items-center justify-between gap-2 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            showLabelsAndArrows
              ? 'bg-slate-800 border-slate-600 text-slate-100'
              : 'bg-slate-800/60 border-slate-700/80 text-slate-400 hover:bg-slate-800'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            {showLabelsAndArrows ? (
              <Eye className="w-3.5 h-3.5 shrink-0 text-sky-400" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">Nhãn bộ phận & Mũi tên áp suất</span>
          </span>
          <span
            className={`w-7 h-4 rounded-full p-0.5 transition-colors shrink-0 ${
              showLabelsAndArrows ? 'bg-sky-500' : 'bg-slate-600'
            }`}
          >
            <span
              className={`block w-3 h-3 rounded-full bg-white transition-transform ${
                showLabelsAndArrows ? 'translate-x-3' : 'translate-x-0'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Reset & Camera Actions */}
      <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex items-center gap-2">
        <button
          type="button"
          onClick={onReset}
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-100 font-medium text-xs transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>Châm đầy nước & Xả áp</span>
        </button>

        <button
          type="button"
          onClick={onResetCamera}
          title="Đặt lại góc nhìn mặc định"
          aria-label="Đặt lại góc nhìn mặc định"
          className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors shrink-0"
        >
          <Video className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};
