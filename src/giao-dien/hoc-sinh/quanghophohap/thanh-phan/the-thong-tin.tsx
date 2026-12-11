import { ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import {
  RESPIRATION_SUMMARY_TEXT,
  type ProcessMode,
  type SimulationMetrics,
} from '../kieu-du-lieu/mo-phong';

interface InfoCardProps {
  metrics: SimulationMetrics;
  processMode: ProcessMode;
  onChangeProcessMode: (mode: ProcessMode) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function InfoCard({
  metrics,
  processMode,
  onChangeProcessMode,
  collapsed,
  onToggleCollapse,
}: InfoCardProps) {
  const { photosynthesis, respiration, isNight } = metrics;
  const isAnaerobic = respiration.pathway === 'anaerobic';
  const isRespiration = processMode === 'respiration';

  const photoBarColor =
    photosynthesis.statusKind === 'optimal'
      ? 'bg-emerald-500'
      : photosynthesis.statusKind === 'moderate'
        ? 'bg-amber-500'
        : photosynthesis.statusKind === 'low'
          ? 'bg-orange-500'
          : 'bg-slate-400';

  const photoTextColor =
    photosynthesis.statusKind === 'optimal'
      ? isNight
        ? 'text-emerald-300'
        : 'text-emerald-700'
      : photosynthesis.statusKind === 'moderate'
        ? isNight
          ? 'text-amber-300'
          : 'text-amber-700'
        : photosynthesis.statusKind === 'low'
          ? isNight
            ? 'text-orange-300'
            : 'text-orange-700'
          : isNight
            ? 'text-rose-300'
            : 'text-rose-700';

  const respBarColor = isAnaerobic
    ? 'bg-violet-500'
    : respiration.statusKind === 'optimal'
      ? 'bg-orange-500'
      : 'bg-amber-500';

  const respTextColor = isAnaerobic
    ? isNight
      ? 'text-violet-300'
      : 'text-violet-700'
    : isNight
      ? 'text-orange-300'
      : 'text-orange-700';

  const surfaceClass = isNight
    ? 'glass-surface-night text-slate-100'
    : 'glass-surface-day text-slate-900';

  const mutedText = isNight ? 'text-slate-300' : 'text-slate-600';
  const dividerClass = isNight ? 'border-slate-700/70' : 'border-slate-200/85';

  return (
    <aside
      className={`pointer-events-auto absolute top-3 left-3 z-20 flex max-h-[calc(100%-108px)] w-[calc(100%-24px)] max-w-[356px] flex-col rounded-2xl transition-colors duration-200 sm:top-4 sm:left-4 ${surfaceClass}`}
      aria-label={isRespiration ? 'Thông tin quá trình hô hấp' : 'Thông tin quá trình quang hợp'}
    >
      {/* Header row */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium">
            <span className={mutedText}>Khoa học Tự nhiên 8</span>
            <span className={mutedText} aria-hidden="true">
              ·
            </span>
            <span
              className={
                isRespiration
                  ? isNight
                    ? 'text-orange-300'
                    : 'text-orange-700'
                  : isNight
                    ? 'text-emerald-300'
                    : 'text-emerald-700'
              }
            >
              {isRespiration ? 'Hô hấp tế bào' : 'Biến đổi hóa học'}
            </span>
          </div>
          <h1 className="mt-0.5 truncate text-[15px] font-bold tracking-tight">
            {isRespiration ? 'Quá trình hô hấp ở thực vật' : 'Quá trình quang hợp ở thực vật'}
          </h1>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng bảng thông tin' : 'Thu gọn bảng thông tin'}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
            isNight
              ? 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900'
          }`}
        >
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {/* Compact live meter always visible even when collapsed */}
      <div className={`shrink-0 border-t px-4 py-2.5 ${dividerClass}`}>
        {!isRespiration ? (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className={`text-xs font-medium ${mutedText}`}>Tốc độ quang hợp</span>
              <div className="flex items-baseline gap-2">
                <span className={`text-xs font-semibold ${photoTextColor}`}>
                  {photosynthesis.statusLabel}
                </span>
                <span className="font-mono-num text-sm font-semibold">
                  {photosynthesis.rate}%
                </span>
              </div>
            </div>
            <div
              className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${
                isNight ? 'bg-slate-800' : 'bg-slate-200/90'
              }`}
              role="progressbar"
              aria-valuenow={photosynthesis.rate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tốc độ quang hợp"
            >
              <div
                className={`h-full rounded-full transition-all duration-200 ${photoBarColor}`}
                style={{ width: `${photosynthesis.rate}%` }}
              />
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className={`text-xs font-medium ${mutedText}`}>Cường độ hô hấp</span>
              <div className="flex items-baseline gap-2">
                <span className={`text-xs font-semibold ${respTextColor}`}>
                  {respiration.statusLabel}
                </span>
                <span className="font-mono-num text-sm font-semibold">
                  {respiration.rate}%
                </span>
              </div>
            </div>
            <div
              className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${
                isNight ? 'bg-slate-800' : 'bg-slate-200/90'
              }`}
              role="progressbar"
              aria-valuenow={respiration.rate}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Cường độ hô hấp"
            >
              <div
                className={`h-full rounded-full transition-all duration-200 ${respBarColor}`}
                style={{ width: `${respiration.rate}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Knowledge & Equation Body */}
      {!collapsed && (
        <div
          className={`min-h-0 flex-1 space-y-3 overflow-y-auto border-t px-4 pt-3 pb-3.5 ${dividerClass}`}
        >
          {/* Process Switcher synced directly with 3D scene: Quang hợp | Hô hấp */}
          <div
            className={`grid grid-cols-2 gap-1 rounded-xl p-1 ${
              isNight ? 'bg-slate-800/85' : 'bg-slate-200/70'
            }`}
            role="tablist"
            aria-label="Chọn quá trình hiển thị"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRespiration}
              onClick={() => onChangeProcessMode('photosynthesis')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500 ${
                !isRespiration
                  ? isNight
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white text-emerald-800 shadow-sm'
                  : isNight
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quá trình quang hợp
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRespiration}
              onClick={() => onChangeProcessMode('respiration')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-orange-500 ${
                isRespiration
                  ? isNight
                    ? 'bg-orange-600 text-white'
                    : 'bg-white text-orange-800 shadow-sm'
                  : isNight
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quá trình hô hấp
            </button>
          </div>

          {isRespiration ? (
            <div className="space-y-3">
              {/* Respiration Word Equation (Dynamic: Aerobic vs Anaerobic) */}
              <div>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <p className={`text-[11px] font-semibold tracking-wide ${mutedText}`}>
                    Phương trình chữ hô hấp
                  </p>
                  <span className={`text-[11px] font-semibold ${respTextColor}`}>
                    {respiration.pathwayLabel}
                  </span>
                </div>

                <div
                  className={`rounded-xl border px-3 py-2.5 text-[12px] leading-relaxed ${
                    isNight
                      ? 'border-slate-700/70 bg-slate-800/60'
                      : 'border-slate-200/80 bg-slate-50/85'
                  }`}
                >
                  {isAnaerobic ? (
                    <>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
                        <span className={isNight ? 'text-yellow-300' : 'text-amber-700'}>
                          Chất hữu cơ (Glucose)
                        </span>
                        <span className={`text-[11px] font-medium ${mutedText}`}>
                          (Thiếu O₂ · Ngập úng)
                        </span>
                      </div>
                      <div className="my-1 flex items-center gap-1.5 text-[11px]">
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isNight ? 'text-violet-300' : 'text-violet-600'
                          }`}
                        />
                        <span className={isNight ? 'text-violet-200' : 'text-violet-700'}>
                          Phân giải kị khí (Lên men)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
                        <span className={isNight ? 'text-purple-300' : 'text-purple-700'}>
                          CO₂
                        </span>
                        <span className={mutedText}>+</span>
                        <span className={isNight ? 'text-slate-200' : 'text-slate-700'}>
                          Chất lên men
                        </span>
                        <span className={mutedText}>+</span>
                        <span className={isNight ? 'text-amber-300' : 'text-amber-700'}>
                          Ít năng lượng (ATP)
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
                        <span className={isNight ? 'text-yellow-300' : 'text-amber-700'}>
                          Chất hữu cơ (Glucose)
                        </span>
                        <span className={mutedText}>+</span>
                        <span className={isNight ? 'text-sky-300' : 'text-sky-700'}>
                          Oxygen (O₂)
                        </span>
                      </div>
                      <div className="my-1 flex items-center gap-1.5 text-[11px]">
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isNight ? 'text-orange-300' : 'text-orange-600'
                          }`}
                        />
                        <span className={isNight ? 'text-orange-200' : 'text-orange-700'}>
                          Oxi hóa sinh học tại Ti thể
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
                        <span className={isNight ? 'text-purple-300' : 'text-purple-700'}>
                          CO₂
                        </span>
                        <span className={mutedText}>+</span>
                        <span className={isNight ? 'text-cyan-300' : 'text-cyan-700'}>
                          H₂O
                        </span>
                        <span className={mutedText}>+</span>
                        <span className={isNight ? 'text-orange-300' : 'text-orange-700'}>
                          Năng lượng (ATP + Nhiệt)
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Live ATP yield readout */}
                <div className="mt-2 flex items-center justify-between text-[11.5px]">
                  <span className={mutedText}>Hiệu suất tạo ATP &amp; nhiệt năng</span>
                  <span className={`font-mono-num font-semibold ${respTextColor}`}>
                    {respiration.atpYield}% · {isAnaerobic ? 'Ít năng lượng' : 'Nhiều năng lượng'}
                  </span>
                </div>
              </div>

              {/* Complete User-Requested Respiration Knowledge Passage */}
              <div className={`border-t pt-2.5 ${dividerClass}`}>
                <p className={`mb-1.5 text-[11px] font-semibold tracking-wide ${mutedText}`}>
                  Khái niệm &amp; vai trò hô hấp ở thực vật
                </p>
                <p
                  className={`text-[12px] leading-[1.6] ${
                    isNight ? 'text-slate-200' : 'text-slate-700'
                  }`}
                >
                  {RESPIRATION_SUMMARY_TEXT}
                </p>
              </div>

              {/* Live Contextual Observation */}
              <p className={`border-t pt-2 text-[11.5px] leading-relaxed ${dividerClass} ${mutedText}`}>
                {respiration.explanation}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Photosynthesis Word Equation */}
              <div>
                <p className={`mb-1.5 text-[11px] font-semibold tracking-wide ${mutedText}`}>
                  Phương trình chữ quang hợp
                </p>
                <div
                  className={`rounded-xl border px-3 py-2.5 text-[12px] leading-relaxed ${
                    isNight
                      ? 'border-slate-700/70 bg-slate-800/60'
                      : 'border-slate-200/80 bg-slate-50/85'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
                    <span className={isNight ? 'text-blue-300' : 'text-blue-700'}>Nước</span>
                    <span className={mutedText}>+</span>
                    <span className={isNight ? 'text-violet-300' : 'text-violet-700'}>
                      Carbon dioxide (CO₂)
                    </span>
                  </div>

                  <div className="my-1 flex items-center gap-1.5 text-[11px]">
                    <ArrowRight
                      className={`h-3.5 w-3.5 shrink-0 ${
                        photosynthesis.rate > 0
                          ? isNight
                            ? 'text-amber-300'
                            : 'text-amber-600'
                          : 'text-slate-400'
                      }`}
                    />
                    <span className={isNight ? 'text-amber-200/90' : 'text-amber-700'}>
                      Ánh sáng mặt trời, Diệp lục
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold">
                    <span
                      className={
                        photosynthesis.rate > 0
                          ? isNight
                            ? 'text-yellow-300'
                            : 'text-amber-700'
                          : 'text-slate-400 line-through'
                      }
                    >
                      Chất hữu cơ (Glucose, tinh bột)
                    </span>
                    <span className={mutedText}>+</span>
                    <span
                      className={
                        photosynthesis.rate > 0
                          ? isNight
                            ? 'text-rose-300'
                            : 'text-rose-600'
                          : 'text-slate-400 line-through'
                      }
                    >
                      Oxygen (O₂)
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-[12px] leading-relaxed">
                <p className={isNight ? 'text-slate-200' : 'text-slate-700'}>
                  <span className="font-semibold">Vì sao là sự biến đổi hóa học?</span> Quá trình
                  quang hợp biến đổi nước và khí CO₂ thành{' '}
                  <span className="font-semibold">chất mới</span> là chất hữu cơ (glucose, tinh
                  bột) và khí oxygen.
                </p>
                <p className={`text-[11.5px] ${mutedText}`}>{photosynthesis.explanation}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
