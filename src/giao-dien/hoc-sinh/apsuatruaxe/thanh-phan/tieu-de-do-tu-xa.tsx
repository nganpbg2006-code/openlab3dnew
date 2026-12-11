import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Scale,
} from 'lucide-react';
import { SimulationDerived, SimulationParams } from '../kieu-du-lieu/mo-phong';

interface TelemetryHeaderProps {
  params: SimulationParams;
  derived: SimulationDerived;
  onOpenGuide: () => void;
}

function formatNum(value: number, decimals = 0): string {
  return value.toLocaleString('vi-VN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function TelemetryHeader({
  params,
  derived,
  onOpenGuide,
}: TelemetryHeaderProps) {
  const [expanded, setExpanded] = useState(true);

  const statusConfig = {
    insufficient: {
      label: 'Chưa đủ lực nâng',
      detail: 'F₂ < P xe',
      colorClass: 'text-amber-300 bg-amber-950/60 border-amber-800/70',
      Icon: ArrowDown,
    },
    balanced: {
      label: 'Cân bằng tĩnh',
      detail: 'F₂ = P xe',
      colorClass: 'text-sky-300 bg-sky-950/60 border-sky-800/70',
      Icon: Scale,
    },
    lifting: {
      label: 'Đang nâng ô tô',
      detail: 'F₂ > P xe',
      colorClass: 'text-emerald-300 bg-emerald-950/60 border-emerald-800/70',
      Icon: ArrowUp,
    },
  }[derived.status];

  const StatusIcon = statusConfig.Icon;

  return (
    <aside
      aria-label="Thông số vật lí máy nén thủy lực"
      className="pointer-events-auto absolute top-4 left-4 z-20 w-[min(368px,calc(100%-2rem))] rounded-xl border border-slate-800 bg-[#0e131d]/95 shadow-lg"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <h1 className="font-display text-base font-semibold tracking-tight text-slate-100 truncate">
            Máy nén thủy lực
          </h1>
          <p className="mt-0.5 text-xs text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
            <span>KHTN 8</span>
            <span aria-hidden="true">·</span>
            <span>Bài 16</span>
            <span aria-hidden="true">·</span>
            <span>Hình 16.5</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
            title="Giải thích nguyên lí SGK KHTN 8"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            <span>Nguyên lí</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Thu gọn bảng số liệu' : 'Mở rộng bảng số liệu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/90 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable 2-Column Branch Comparison */}
      {expanded && (
        <div className="border-t border-slate-800/90 px-4 py-3 space-y-2.5">
          {/* Status & Load Summary */}
          <div
            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${statusConfig.colorClass}`}
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <StatusIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{statusConfig.label}</span>
            </span>
            <span className="font-mono-tabular whitespace-nowrap">
              {statusConfig.detail} ({formatNum(derived.pLoadN)} N)
            </span>
          </div>

          {/* Comparison Table: Small Branch vs Large Branch */}
          <div className="grid grid-cols-[1.1fr_1fr_1fr] gap-x-2 gap-y-1.5 text-xs">
            <div className="text-slate-400 font-medium">Đại lượng</div>
            <div className="text-right font-semibold text-slate-300">
              Nhánh nhỏ
            </div>
            <div className="text-right font-semibold text-sky-400">
              Nhánh lớn
            </div>

            <div className="text-slate-400">Tiết diện S</div>
            <div className="text-right font-mono-tabular text-slate-100">
              {formatNum(derived.s1Cm2)} cm²
            </div>
            <div className="text-right font-mono-tabular text-slate-100">
              {formatNum(derived.s2Cm2)} cm²
            </div>

            <div className="text-slate-400">Lực F</div>
            <div className="text-right font-mono-tabular font-medium text-rose-400">
              {formatNum(params.f1)} N
            </div>
            <div className="text-right font-mono-tabular font-semibold text-emerald-400">
              {formatNum(derived.f2N)} N
            </div>

            <div className="text-slate-300 font-medium">Áp suất p</div>
            <div className="text-right font-mono-tabular font-semibold text-sky-400">
              {formatNum(derived.pressureKpa, 1)} kPa
            </div>
            <div className="text-right font-mono-tabular font-semibold text-sky-400">
              {formatNum(derived.pressureKpa, 1)} kPa
            </div>

            <div className="text-slate-400">Dịch chuyển h</div>
            <div className="text-right font-mono-tabular text-slate-100">
              ↓ {formatNum(derived.h1Cm, 2)} cm
            </div>
            <div className="text-right font-mono-tabular text-slate-100">
              ↑ {formatNum(derived.h2Cm, 2)} cm
            </div>
          </div>

          {/* Footer Ratio & Lever Detail */}
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
            <span className="font-mono-tabular">
              F₂/F₁ = S₂/S₁ = {params.areaRatio}×
            </span>
            {params.leverRatio === 2 ? (
              <span className="font-mono-tabular text-sky-400 font-medium">
                Lực tay ấn đòn bẩy: {formatNum(derived.fHandN)} N
              </span>
            ) : (
              <span>Kéo tay nắm cam trên đòn bẩy 3D</span>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
