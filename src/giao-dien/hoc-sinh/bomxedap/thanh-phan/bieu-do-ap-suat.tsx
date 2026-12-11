import React from 'react';
import { P_MAX_SAFE, PressureSample } from '../mo-phong/vat-ly';

interface PressureChartProps {
  history: PressureSample[];
  pPump: number;
  pTire: number;
}

export const PressureChart: React.FC<PressureChartProps> = ({
  history,
  pPump,
  pTire,
}) => {
  const width = 300;
  const height = 104;
  const padLeft = 26;
  const padRight = 8;
  const padTop = 10;
  const padBottom = 14;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minP = 0.8;
  const maxP = 4.4;

  const toY = (p: number) => {
    const clamped = Math.max(minP, Math.min(maxP, p));
    const norm = (clamped - minP) / (maxP - minP);
    return padTop + (1 - norm) * plotH;
  };

  const count = history.length;
  const toX = (i: number) => {
    if (count <= 1) return padLeft;
    return padLeft + (i / (count - 1)) * plotW;
  };

  const pumpPoints = history
    .map((pt, i) => `${toX(i).toFixed(1)},${toY(pt.pPump).toFixed(1)}`)
    .join(' ');
  const tirePoints = history
    .map((pt, i) => `${toX(i).toFixed(1)},${toY(pt.pTire).toFixed(1)}`)
    .join(' ');

  const safeLimitY = toY(P_MAX_SAFE);
  const lastX = count > 1 ? toX(count - 1) : padLeft;

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
        <span className="font-medium text-slate-200">Đồ thị áp suất (atm)</span>
        <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-sky-400 font-medium">
            <span className="w-2.5 h-0.5 bg-sky-400 inline-block" />
            p_bơm
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
            <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" />
            p_lốp
          </span>
        </div>
      </div>

      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[104px] bg-[#0b101b] border border-slate-800 rounded-xl overflow-visible"
        role="img"
        aria-label="Biểu đồ áp suất ống bơm và áp suất lốp xe theo thời gian"
      >
        {/* Horizontal reference gridlines at 1, 2, 3, 4 atm */}
        {[1, 2, 3, 4].map((val) => {
          const y = toY(val);
          const isMax = val === 4;
          return (
            <g key={val}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={isMax ? '#ef4444' : '#1e293b'}
                strokeWidth={isMax ? 1 : 0.9}
                strokeDasharray={isMax ? '3 2' : undefined}
              />
              <text
                x={padLeft - 5}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[9px]"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Vertical axis line */}
        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={height - padBottom}
          stroke="#334155"
          strokeWidth={1}
        />

        {/* Safe limit text */}
        <text
          x={width - padRight - 2}
          y={safeLimitY - 3}
          textAnchor="end"
          className="fill-red-400 font-mono text-[9px] font-semibold"
        >
          Giới hạn 4.0
        </text>

        {/* Pump pressure curve */}
        {count > 1 && (
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth={1.8}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={pumpPoints}
          />
        )}

        {/* Tire pressure curve */}
        {count > 1 && (
          <polyline
            fill="none"
            stroke={
              pTire >= 3.98 ? '#f87171' : pTire >= 3.2 ? '#fbbf24' : '#34d399'
            }
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={tirePoints}
          />
        )}

        {/* Live current value markers */}
        <circle cx={lastX} cy={toY(pPump)} r={2.8} fill="#38bdf8" />
        <circle
          cx={lastX}
          cy={toY(pTire)}
          r={3.2}
          fill={
            pTire >= 3.98 ? '#f87171' : pTire >= 3.2 ? '#fbbf24' : '#34d399'
          }
        />
      </svg>
    </div>
  );
};
