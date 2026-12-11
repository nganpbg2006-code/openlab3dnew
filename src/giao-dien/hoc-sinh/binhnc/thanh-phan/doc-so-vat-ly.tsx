import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CircleOff,
  Droplets,
  ShieldAlert,
} from 'lucide-react';
import {
  getStatusExplanation,
  INITIAL_WATER_FILL,
  P0_KPA,
  PhysicsState,
  SPIGOT_FILL_LEVEL,
} from '../mo-phong/vat-ly';

interface PhysicsReadoutProps {
  state: PhysicsState;
}

export const PhysicsReadout: React.FC<PhysicsReadoutProps> = ({ state }) => {
  const [collapsed, setCollapsed] = useState(false);
  const { title, explanation, tone } = getStatusExplanation(state);

  const waterPercent = Math.round(state.waterFill * 100);
  const drainablePercent = Math.max(
    0,
    Math.round(
      ((state.waterFill - SPIGOT_FILL_LEVEL) /
        (INITIAL_WATER_FILL - SPIGOT_FILL_LEVEL)) *
        100
    )
  );

  const statusToneStyles = {
    flowing: {
      box: 'border-sky-700/70 bg-sky-950/75 text-sky-100',
      icon: <Droplets className="h-4 w-4 shrink-0 text-sky-400" />,
    },
    warning: {
      box: 'border-amber-700/70 bg-amber-950/75 text-amber-100',
      icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />,
    },
    blocked: {
      box: 'border-red-700/70 bg-red-950/75 text-red-100',
      icon: <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />,
    },
    neutral: {
      box: 'border-slate-700 bg-slate-800/80 text-slate-200',
      icon: <CircleOff className="h-4 w-4 shrink-0 text-slate-400" />,
    },
  }[tone];

  return (
    <aside
      aria-label="Thông số áp suất thời gian thực"
      className="pointer-events-auto absolute top-4 left-4 z-20 w-[calc(100%-196px)] max-w-[356px] rounded-xl border border-slate-700/80 bg-slate-900/95 shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-slate-400">
            Vật lí KHTN 8 · Áp suất chất lỏng &amp; khí quyển
          </p>
          <h1 className="truncate text-sm font-bold tracking-wide text-slate-50 sm:text-base">
            Thí nghiệm bình nước 20L
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-500"
          aria-expanded={!collapsed}
          title={collapsed ? 'Mở bảng thông số' : 'Thu gọn bảng thông số'}
        >
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="border-t border-slate-800 px-4 pb-4 pt-3 space-y-3">
          {/* Real-time Pressure Table */}
          <dl className="space-y-2 text-xs sm:text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-300">Áp suất khí quyển ngoài (p₀)</dt>
              <dd className="font-mono-tabular font-semibold text-slate-100">
                {P0_KPA.toFixed(2)} kPa
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-300">Áp suất khí trong bình (p_khí)</dt>
              <dd
                className={`font-mono-tabular font-semibold ${
                  state.airPressureKpa < P0_KPA - 0.15
                    ? 'text-amber-400'
                    : 'text-sky-400'
                }`}
              >
                {state.airPressureKpa.toFixed(2)} kPa
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-300">Áp suất cột nước (p_nước)</dt>
              <dd className="font-mono-tabular font-semibold text-blue-400">
                {state.waterPressureKpa.toFixed(2)} kPa
              </dd>
            </div>

            <div className="border-t border-slate-800 pt-2 flex items-center justify-between gap-2">
              <dt className="font-semibold text-slate-100">
                Áp suất tại vòi (p_trong)
              </dt>
              <dd className="font-mono-tabular font-bold text-white">
                {state.internalPressureKpa.toFixed(2)} kPa
              </dd>
            </div>
          </dl>

          {/* Subtle Water Level Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Mực nước trong bình</span>
              <span className="font-mono-tabular font-medium text-slate-200">
                {waterPercent}% (trên vòi: {drainablePercent}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-[width] duration-100"
                style={{ width: `${waterPercent}%` }}
              />
            </div>
          </div>

          {/* Dynamic Flow Status & Textbook Explanation */}
          <div className={`rounded-lg border p-2.5 ${statusToneStyles.box}`}>
            <div className="flex items-center gap-2">
              {statusToneStyles.icon}
              <span className="text-xs font-bold">{title}</span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-200/95">
              {explanation}
            </p>
          </div>
        </div>
      )}
    </aside>
  );
};
