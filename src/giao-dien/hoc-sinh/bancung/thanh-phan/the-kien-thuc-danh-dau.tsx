import React from 'react';
import { BookOpen, X } from 'lucide-react';

interface KnowledgeHighlightCardProps {
  potentialEnergyJ: number;
  drawCm: number;
  onClose: () => void;
}

export const KnowledgeHighlightCard: React.FC<KnowledgeHighlightCardProps> = ({
  potentialEnergyJ,
  drawCm,
  onClose,
}) => {
  const isStoringEnergy = drawCm > 1;

  return (
    <aside
      aria-label="Kiến thức trọng tâm SGK KHTN 9"
      className="pointer-events-auto w-full sm:w-[320px] rounded-xl bg-[#0b1220]/96 border border-slate-700 shadow-2xl text-slate-100 overflow-hidden"
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-800 bg-[#111c33] flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
          <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>SGK KHTN 9 · Trọng tâm</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          title="Ẩn bảng kiến thức"
          aria-label="Ẩn bảng kiến thức"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-2.5 space-y-2 text-[11.5px] leading-snug text-slate-200">
        {/* 1. Thế năng đàn hồi (Highlighted dynamically with live Wt) */}
        <div
          className={`rounded-lg border p-2 transition-colors ${
            isStoringEnergy
              ? 'bg-amber-950/55 border-amber-500/80'
              : 'bg-[#121c31] border-slate-700/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span className="font-display font-bold text-white">
              – Thế năng đàn hồi
            </span>
            <span className="font-mono-tabular text-[11px] font-bold text-amber-400">
              Wt = {potentialEnergyJ.toFixed(2)} J
            </span>
          </div>
          <p className="text-slate-300">
            Xuất hiện khi vật bị{' '}
            <strong className="text-white">biến dạng đàn hồi</strong>, như cây
            cung đang bị kéo căng (<strong className="text-orange-400">Hình 2.4</strong>).
          </p>
        </div>

        {/* 2. Thế năng tĩnh điện */}
        <div className="rounded-lg bg-[#121c31] border border-slate-700/80 p-2 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <div className="font-display font-bold text-white mb-0.5">
              – Thế năng tĩnh điện
            </div>
            <p className="text-slate-300">
              Tạo ra do lực tương tác giữa các điện tích đặt cạnh nhau.
            </p>
          </div>
          <svg
            viewBox="0 0 72 40"
            className="w-[62px] h-[36px] shrink-0"
            aria-hidden="true"
          >
            <line
              x1="22"
              y1="20"
              x2="50"
              y2="20"
              stroke="#38bdf8"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
            <path
              d="M11 20 L4 20 M7 17 L4 20 L7 23"
              stroke="#fb923c"
              strokeWidth="1.8"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M61 20 L68 20 M65 17 L68 20 L65 23"
              stroke="#fb923c"
              strokeWidth="1.8"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="20" cy="20" r="8" fill="#0284c7" />
            <text
              x="20"
              y="23.5"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="11"
              fontWeight="700"
            >
              +
            </text>
            <circle cx="52" cy="20" r="8" fill="#0284c7" />
            <text
              x="52"
              y="23.5"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="11"
              fontWeight="700"
            >
              +
            </text>
          </svg>
        </div>

        {/* Hình 2.4 caption strip */}
        <div className="flex items-center gap-2 pt-0.5">
          <span className="px-2 py-0.5 rounded bg-orange-600 text-white text-[10.5px] font-bold whitespace-nowrap shrink-0">
            Hình 2.4
          </span>
          <span className="text-[11px] font-medium text-slate-200 truncate">
            Cây cung kéo căng tích trữ thế năng đàn hồi
          </span>
        </div>
      </div>
    </aside>
  );
};
