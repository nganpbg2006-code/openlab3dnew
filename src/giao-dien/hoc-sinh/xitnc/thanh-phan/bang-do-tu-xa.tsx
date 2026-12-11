import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Droplets,
  Gauge,
  Lock,
  Wind,
} from 'lucide-react';
import {
  getContextualExplanation,
  getNozzleStatusLabel,
  MAX_PRESSURE_KPA,
  P_ATM_KPA,
  SimulationState,
  V_TOTAL_ML,
} from '../mo-phong/vat-ly';

interface TelemetryPanelProps {
  snapshot: SimulationState;
}

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({ snapshot }) => {
  const [collapsed, setCollapsed] = useState(false);

  const deltaP = snapshot.pressureKpa - P_ATM_KPA;
  const waterPct = Math.round(snapshot.waterRatio * 100);
  const waterMl = Math.round(snapshot.waterRatio * V_TOTAL_ML);
  const pressurePct = Math.min(100, Math.max(0, (snapshot.pressureKpa / MAX_PRESSURE_KPA) * 100));
  const p0MarkerPct = (P_ATM_KPA / MAX_PRESSURE_KPA) * 100;

  const statusLabel = getNozzleStatusLabel(snapshot.nozzleStatus);
  const explanation = getContextualExplanation(snapshot);

  const renderStatusIcon = () => {
    switch (snapshot.nozzleStatus) {
      case 'closed':
        return <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
      case 'spraying_strong':
      case 'spraying_medium':
      case 'spraying_weak':
        return <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
      case 'no_pressure':
        return <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
      case 'empty_air_hiss':
      case 'empty':
        return <Wind className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    }
  };

  const statusTextColor =
    snapshot.nozzleStatus === 'no_pressure'
      ? 'text-amber-300'
      : snapshot.nozzleStatus.startsWith('spraying')
        ? 'text-sky-300'
        : 'text-slate-200';

  return (
    <aside
      aria-label="Thông số thí nghiệm thời gian thực"
      className="pointer-events-auto w-full sm:w-[304px] rounded-xl bg-slate-900/95 border border-slate-700/80 shadow-lg text-slate-100"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800">
        <div className="min-w-0">
          <h1 className="text-sm font-bold tracking-tight text-slate-50 truncate">
            Bình xịt nước đơn giản
          </h1>
          <p className="text-[11px] text-slate-400">
            KHTN 8 · Hình 16.11 · Thí nghiệm áp suất
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng bảng thông số' : 'Thu gọn bảng thông số'}
          className="sm:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors shrink-0"
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {/* Metrics Body */}
      {!collapsed && (
        <div className="p-3.5 space-y-3">
          {/* Pressure Readout Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 px-2.5 py-2">
              <div className="text-[11px] font-medium text-slate-400">
                Áp suất khí quyển (p₀)
              </div>
              <div className="mt-0.5 text-sm font-semibold text-slate-100 font-mono-num">
                {P_ATM_KPA.toFixed(1)} <span className="text-xs font-normal text-slate-400">kPa</span>
              </div>
            </div>

            <div className="rounded-lg bg-slate-800/80 border border-slate-700/70 px-2.5 py-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-slate-400 truncate">
                  Trong bình (p_khí)
                </span>
                <Gauge className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              </div>
              <div className="mt-0.5 text-sm font-bold text-sky-300 font-mono-num">
                {snapshot.pressureKpa.toFixed(1)}{' '}
                <span className="text-xs font-normal text-slate-400">kPa</span>
              </div>
            </div>
          </div>

          {/* Comparative Pressure Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-slate-300 font-medium">Độ chênh áp (p_khí − p₀)</span>
              <span
                className={`font-mono-num font-semibold ${
                  deltaP > 1 ? 'text-sky-300' : 'text-slate-400'
                }`}
              >
                {deltaP > 0.2 ? `+${deltaP.toFixed(1)} kPa` : '0.0 kPa (Cân bằng)'}
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500 transition-all duration-100"
                style={{ width: `${pressurePct}%` }}
              />
              {/* Atmospheric pressure marker p0 */}
              <div
                title="Mốc áp suất khí quyển p₀ = 101.3 kPa"
                className="absolute top-0 bottom-0 w-0.5 bg-slate-200"
                style={{ left: `${p0MarkerPct}%` }}
              />
            </div>
          </div>

          {/* Water Remaining & Nozzle Status */}
          <div className="space-y-2 pt-0.5">
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-slate-300 font-medium">Lượng nước còn lại</span>
                <span className="font-mono-num font-semibold text-slate-100">
                  {waterPct}% · {waterMl} mL
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
              <span className="text-slate-400 font-medium whitespace-nowrap">Vòi phun</span>
              <span className={`inline-flex items-center gap-1.5 font-semibold ${statusTextColor}`}>
                {renderStatusIcon()}
                <span>{statusLabel}</span>
              </span>
            </div>
          </div>

          {/* Contextual Auto-Updating Physics Explanation */}
          <div className="pt-2 border-t border-slate-800">
            <p className="text-xs leading-relaxed text-slate-300">
              {explanation}
            </p>
          </div>
        </div>
      )}
    </aside>
  );
};
