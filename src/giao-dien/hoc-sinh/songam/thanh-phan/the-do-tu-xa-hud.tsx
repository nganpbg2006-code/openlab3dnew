import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Radio,
  Volume2,
  Waves,
} from 'lucide-react';
import {
  ECHO_DISTANCE_THRESHOLD,
  ECHO_TIME_THRESHOLD,
  SceneMode,
  SimulationTelemetry,
  SOUND_SPEED_AIR,
  SOUND_SPEED_SEA,
} from '../kieu-du-lieu/mo-phong';

interface HudTelemetryCardProps {
  sceneMode: SceneMode;
  telemetry: SimulationTelemetry;
  playbackSpeed: number;
}

function formatViNumber(val: number, decimals = 2): string {
  return val.toFixed(decimals).replace('.', ',');
}

function formatSpeedBadge(speed: number): string {
  const s = Number(speed.toFixed(2));
  return `${String(s).replace('.', ',')}×`;
}

export function HudTelemetryCard({
  sceneMode,
  telemetry,
  playbackSpeed,
}: HudTelemetryCardProps) {
  const [collapsed, setCollapsed] = useState(false);

  const isOcean = sceneMode === 'ocean';
  const { phase, elapsedTime, totalTime, measuredDepth, measuredDistance, hasEcho } = telemetry;

  // Dynamic values for Scene 1 step-by-step calculation
  const displayTime = phase === 'idle' ? totalTime : elapsedTime;
  const roundTripDist = SOUND_SPEED_SEA * displayTime;
  const computedDepth = roundTripDist / 2;

  // Dynamic explanation sentence
  const getExplanation = (): string => {
    if (isOcean) {
      if (phase === 'idle') {
        return 'Nhấn "Phát sóng siêu âm" để đo thời gian sóng đi từ đáy tàu xuống đáy biển và phản xạ trở lại.';
      }
      if (phase === 'outgoing') {
        return 'Sóng siêu âm (> 20.000 Hz) đang truyền thẳng đứng từ đáy tàu xuống đáy biển với tốc độ 1500 m/s.';
      }
      if (phase === 'returning') {
        return 'Sóng đã gặp đáy biển, phản xạ ngược lên (màu cam) hướng về bộ thu dưới đáy tàu.';
      }
      return `Sau ${formatViNumber(totalTime, 2)} s thu được sóng phản xạ → Độ sâu đáy biển là h = ${Math.round(measuredDepth)} m.`;
    } else {
      if (phase === 'outgoing') {
        return 'Âm thanh đang truyền trong không khí (340 m/s) từ nguồn phát tới bức tường phản xạ.';
      }
      if (phase === 'returning') {
        return 'Âm thanh chạm tường và phản xạ quay ngược trở lại tai người nghe.';
      }
      if (hasEcho) {
        return `Khoảng cách d = ${formatViNumber(measuredDistance, 1)} m ≥ 11,35 m nên t = ${formatViNumber(totalTime, 3)} s ≥ 1/15 s → Tai phân biệt rõ âm phản xạ, NGHE THẤY TIẾNG VANG.`;
      }
      return `Khoảng cách d = ${formatViNumber(measuredDistance, 1)} m < 11,35 m nên t = ${formatViNumber(totalTime, 3)} s < 1/15 s → Âm phản xạ đến gần như cùng lúc âm trực tiếp, KHÔNG nghe thấy tiếng vang.`;
    }
  };

  // Ratio for Scene 2 echo threshold bar (capped visually at 0.18s)
  const maxBarSec = 0.18;
  const thresholdPct = (ECHO_TIME_THRESHOLD / maxBarSec) * 100;
  const currentPct = Math.min((totalTime / maxBarSec) * 100, 100);

  return (
    <aside
      className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 w-[calc(100%-24px)] max-w-[336px] rounded-2xl hud-surface-dark text-slate-100 transition-all duration-200"
      aria-label="Bảng thông số vật lí thời gian thực"
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {isOcean ? (
            <Waves className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <h1 className="text-[13px] font-bold tracking-tight text-white truncate">
              {isOcean ? 'Đo độ sâu biển · Hình 14.2' : 'Tiếng vang · Phòng lớn & nhỏ'}
            </h1>
            <p className="text-[11px] text-slate-300/90 truncate">
              KHTN 7 · Phản xạ âm · Tốc độ {formatSpeedBadge(playbackSpeed)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
          aria-label={collapsed ? 'Mở rộng bảng thông số' : 'Thu gọn bảng thông số'}
          title={collapsed ? 'Mở rộng' : 'Thu gọn'}
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {/* Collapsible Body */}
      {!collapsed && (
        <div className="px-3.5 pb-3.5 pt-0.5 space-y-2.5 border-t border-white/10">
          {isOcean ? (
            <>
              {/* Key metrics grid */}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div>
                  <div className="text-[10px] text-slate-400">Tốc độ v</div>
                  <div className="font-mono-tabular text-xs font-semibold text-sky-300">
                    {SOUND_SPEED_SEA} m/s
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Thời gian t</div>
                  <div className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {formatViNumber(phase === 'idle' ? 0 : elapsedTime, 2)} s
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Độ sâu h</div>
                  <div className="font-mono-tabular text-xs font-bold text-white">
                    {Math.round(measuredDepth)} m
                  </div>
                </div>
              </div>

              {/* Step-by-step physics formula breakdown */}
              <div className="rounded-xl bg-slate-950/65 border border-white/10 px-2.5 py-2 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span>1. Quãng đường đi &amp; về:</span>
                  <span className="font-mono-tabular text-sky-200 font-semibold">
                    s = v × t = {Math.round(roundTripDist)} m
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-200">
                  <span>2. Độ sâu của biển:</span>
                  <span className="font-mono-tabular text-emerald-300 font-bold">
                    h = (v × t)/2 = {Math.round(computedDepth)} m
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Scene 2 metrics */}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div>
                  <div className="text-[10px] text-slate-400">Tốc độ v</div>
                  <div className="font-mono-tabular text-xs font-semibold text-sky-300">
                    {SOUND_SPEED_AIR} m/s
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Khoảng cách d</div>
                  <div className="font-mono-tabular text-xs font-semibold text-white">
                    {formatViNumber(measuredDistance, 1)} m
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Thời gian t</div>
                  <div className="font-mono-tabular text-xs font-semibold text-amber-300">
                    {formatViNumber(phase === 'idle' ? totalTime : elapsedTime, 3)} s
                  </div>
                </div>
              </div>

              {/* Echo Threshold Comparison Bar & Verdict */}
              <div className="rounded-xl bg-slate-950/65 border border-white/10 px-2.5 py-2 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">Ngưỡng tiếng vang (1/15 s ≈ 0,067 s)</span>
                  <span className="font-mono-tabular font-semibold text-slate-200">
                    t = {formatViNumber(totalTime, 3)} s
                  </span>
                </div>

                {/* Visual bar comparing t vs 1/15 s */}
                <div className="relative h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      hasEcho ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${currentPct}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white"
                    style={{ left: `${thresholdPct}%` }}
                    title={`Ngưỡng 1/15 s (d = ${ECHO_DISTANCE_THRESHOLD} m)`}
                  />
                </div>

                {/* Explicit icon + text verdict (no color-only signaling) */}
                <div
                  className={`flex items-center gap-1.5 text-xs font-bold ${
                    hasEcho ? 'text-amber-300' : 'text-sky-300'
                  }`}
                >
                  {hasEcho ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>NGHE THẤY TIẾNG VANG (t ≥ 1/15 s)</span>
                    </>
                  ) : (
                    <>
                      <Radio className="w-3.5 h-3.5 shrink-0" />
                      <span>KHÔNG NGHE THẤY TIẾNG VANG (t &lt; 1/15 s)</span>
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Auto-updating concise Vietnamese explanation */}
          <div className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-slate-200/95">
            <Info className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{getExplanation()}</p>
          </div>
        </div>
      )}
    </aside>
  );
}
