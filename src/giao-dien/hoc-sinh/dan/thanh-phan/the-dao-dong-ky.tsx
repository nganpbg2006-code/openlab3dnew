import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { describeLoudness, GuitarStringSpec } from '../du-lieu/dan-ghi-ta';

export interface ActivePluckState {
  spec: GuitarStringSpec;
  force: number;
  pluckedAt: number;
  pluckCounter: number;
}

interface OscilloscopeCardProps {
  activePluck: ActivePluckState | null;
  currentForce: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function OscilloscopeCard({
  activePluck,
  currentForce,
  collapsed,
  onToggleCollapse,
}: OscilloscopeCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activePluckRef = useRef<ActivePluckState | null>(activePluck);
  activePluckRef.current = activePluck;

  // Real-time 2D Sine Wave Oscilloscope loop
  useEffect(() => {
    if (collapsed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const draw = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 268;
      const cssH = canvas.clientHeight || 86;
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Clean instrument dark-slate oscilloscope viewport
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle calibration grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      const cols = 8;
      const rows = 4;
      for (let c = 1; c < cols; c++) {
        const gx = (cssW / cols) * c;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, cssH);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const gy = (cssH / rows) * r;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cssW, gy);
        ctx.stroke();
      }

      // Center equilibrium axis (0 line)
      const midY = cssH / 2;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(cssW, midY);
      ctx.stroke();
      ctx.setLineDash([]);

      const pluck = activePluckRef.current;
      if (pluck) {
        const elapsedSec = Math.max(0, (now - pluck.pluckedAt) / 1000);
        // Smooth physical exponential envelope; retain gentle steady reference preview wave after decay
        const liveDecay = Math.exp(-pluck.spec.decayRate * 0.65 * elapsedSec);
        const envelope = Math.max(0.24, liveDecay);
        const maxWaveH = midY - 8;
        // Wave vertical amplitude scales directly with pluck force!
        const amplitudePx = maxWaveH * (0.18 + pluck.force * 0.82) * envelope;

        // Spatial cycle count strictly proportional to real string frequency:
        // 82 Hz (String 6) -> ~2.0 cycles; 330 Hz (String 1) -> ~8.05 cycles!
        const cycles = pluck.spec.frequency / 41.0;
        // Travelling phase speed also proportional to frequency
        const phaseShift = elapsedSec * (pluck.spec.frequency * 0.085);

        const waveColor = pluck.spec.pitchCategory === 'Bổng'
          ? '#38bdf8'
          : pluck.spec.pitchCategory === 'Trung bình'
            ? '#fbbf24'
            : '#f97316';

        // Soft outer glow stroke
        ctx.beginPath();
        ctx.strokeStyle = waveColor;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 5;
        for (let x = 0; x <= cssW; x += 2) {
          const u = x / cssW;
          const y = midY - Math.sin(u * Math.PI * 2 * cycles - phaseShift) * amplitudePx;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Crisp core oscilloscope trace
        ctx.beginPath();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = waveColor;
        ctx.lineWidth = 2.2;
        for (let x = 0; x <= cssW; x += 1.5) {
          const u = x / cssW;
          const y = midY - Math.sin(u * Math.PI * 2 * cycles - phaseShift) * amplitudePx;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Peak amplitude bracket markers on left side for visual physics clarity
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(8, midY - amplitudePx);
        ctx.lineTo(14, midY - amplitudePx);
        ctx.moveTo(11, midY - amplitudePx);
        ctx.lineTo(11, midY);
        ctx.stroke();
      } else {
        // Calm idle baseline before first pluck
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.moveTo(0, midY);
        ctx.lineTo(cssW, midY);
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [collapsed]);

  const loudness = describeLoudness(activePluck ? activePluck.force : currentForce);

  return (
    <aside
      className="pointer-events-auto absolute top-3 left-3 z-20 w-[min(312px,calc(100%-24px))] rounded-2xl border border-slate-200/95 bg-white/94 text-slate-900 shadow-[0_10px_30px_rgba(15,23,42,0.10)] transition-transform duration-200 sm:top-4 sm:left-4"
      aria-label="Bảng thông số dao động âm"
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold tracking-tight text-slate-900">
            KHTN 7 · Độ to & Độ cao của âm
          </h1>
          <p className="truncate text-xs text-slate-500">
            {activePluck
              ? `Dây số ${activePluck.spec.id} (${activePluck.spec.note}) · ${activePluck.spec.thicknessLabel}`
              : 'Bấm vào dây đàn (6 → 1) để quan sát'}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng bảng thông số' : 'Thu gọn bảng thông số'}
          title={collapsed ? 'Mở rộng bảng thông số' : 'Thu gọn bảng thông số'}
        >
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="border-t border-slate-200/80 px-4 pt-3 pb-3.5">
          {/* Active String Identity */}
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-xs font-medium text-slate-500">Dây đang gảy</div>
            <div className="text-right text-xs font-semibold text-slate-900">
              {activePluck ? (
                <>
                  <span>
                    Dây {activePluck.spec.id} ({activePluck.spec.note})
                  </span>
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-slate-600">
                    {activePluck.spec.materialLabel}
                  </span>
                </>
              ) : (
                <span className="font-normal text-slate-400">Chưa gảy dây</span>
              )}
            </div>
          </div>

          {/* Two Clean Quantitative Readout Columns */}
          <div className="mt-2.5 grid grid-cols-2 divide-x divide-slate-200/80 border-y border-slate-200/80 py-2.5">
            <div className="pr-3">
              <div className="text-[11px] font-medium text-slate-500">Tần số & Độ cao</div>
              <div className="mt-0.5 font-mono text-lg font-semibold leading-tight text-slate-900 tabular-nums">
                {activePluck ? `${activePluck.spec.frequency} Hz` : '— Hz'}
              </div>
              <div
                className="mt-0.5 text-xs font-semibold"
                style={{ color: activePluck ? activePluck.spec.accentColor : '#64748b' }}
              >
                {activePluck ? activePluck.spec.pitchLabel : 'Độ cao âm'}
              </div>
            </div>

            <div className="pl-3">
              <div className="text-[11px] font-medium text-slate-500">Biên độ & Độ to</div>
              <div className="mt-0.5 font-mono text-lg font-semibold leading-tight text-slate-900 tabular-nums">
                {loudness.percent}%
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-700">
                Âm {loudness.loudnessLabel.toLowerCase()} · {loudness.amplitudeLabel.replace('Biên độ ', '')}
              </div>
            </div>
          </div>

          {/* Real-Time 2D Oscilloscope */}
          <div className="mt-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500">
              <span className="font-medium text-slate-700">Dao động kí (Sóng âm)</span>
              <span className="font-mono tabular-nums text-slate-500">
                {activePluck
                  ? activePluck.spec.frequency >= 247
                    ? 'Sóng dày mau'
                    : activePluck.spec.frequency <= 110
                      ? 'Sóng thưa rộng'
                      : 'Sóng trung bình'
                  : 'Đồ thị hình sin'}
              </span>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0f172a]">
              <canvas
                ref={canvasRef}
                className="block h-[84px] w-full"
                aria-label="Đồ thị dao động kí mô phỏng sóng âm thời gian thực"
              />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
