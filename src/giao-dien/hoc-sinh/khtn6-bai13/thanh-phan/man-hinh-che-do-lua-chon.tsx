import { ArrowRight, BookOpen, CheckCircle2, Scale } from 'lucide-react';
import type { SimulationMode } from '../du-lieu/noi-dung-hoa-hoc';

interface ModeSelectionScreenProps {
  completedModes: Record<SimulationMode, boolean>;
  onSelectMode: (mode: SimulationMode) => void;
  onOpenComparison: () => void;
  onOpenConclusion: () => void;
}

export function ModeSelectionScreen({
  completedModes,
  onSelectMode,
  onOpenComparison,
  onOpenConclusion,
}: ModeSelectionScreenProps) {
  const bothDone = completedModes.lime && completedModes.clinker;

  return (
    <main className="min-h-[calc(100vh-56px)] w-full bg-[#0B1120] px-4 py-8 text-slate-100 sm:px-8 lg:py-12">
      <div className="mx-auto max-w-[1160px]">
        {/* Lesson Hero Header */}
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
            <span>Mô phỏng công nghiệp Hóa học 3D</span>
            <span aria-hidden="true">·</span>
            <span>Hình 13.3 &amp; Hình 13.4 SGK</span>
          </div>
          <h1
            className="mt-2.5 text-3xl font-bold tracking-tight text-white sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Tìm hiểu quy trình sản xuất vôi sống và clinker
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-300">
            Quan sát trực quan hai dây chuyền nung công nghiệp bằng mô hình 3D tương tác: nung đá vôi trong lò đứng tạo vôi sống và nung phối liệu đất sét, đá vôi, cát trong lò quay tạo clinker sản xuất xi măng.
          </p>
        </div>

        {/* Two Process Selection Cards */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
          {/* Card 1: Lò nung vôi (Hình 13.3) */}
          <article className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111827] p-6 transition-colors hover:border-slate-700">
            <div>
              <div className="flex items-center justify-between gap-4 text-xs text-slate-400">
                <span>Chế độ 1 · Hình 13.3 SGK</span>
                {completedModes.lime && (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Đã hoàn thành quan sát
                  </span>
                )}
              </div>

              <h2 className="mt-2 text-xl font-bold text-white">
                Lò nung vôi (Lò đứng)
              </h2>

              {/* Clean Technical Schematic Preview of Hình 13.3 on dark blueprint surface */}
              <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-slate-800 bg-[#090E1A] p-4">
                <svg
                  viewBox="0 0 360 175"
                  className="h-full w-full max-w-[330px]"
                  role="img"
                  aria-label="Sơ đồ minh họa lò nung vôi đứng Hình 13.3"
                >
                  {/* Base */}
                  <rect x="118" y="138" width="124" height="22" rx="2" fill="#475569" />
                  <rect x="155" y="138" width="50" height="22" fill="#1E293B" />
                  {/* Vertical Shaft */}
                  <polygon points="145,28 215,28 228,138 132,138" fill="#334155" stroke="#64748B" strokeWidth="2" />
                  {/* Glowing Interior Cutaway */}
                  <polygon points="158,34 202,34 210,132 150,132" fill="#1E293B" />
                  <rect x="153" y="76" width="54" height="42" rx="4" fill="#EA580C" opacity="0.88" />
                  {/* Limestone & coal entering top */}
                  <polygon points="150,12 210,12 198,28 162,28" fill="#475569" />
                  <circle cx="172" cy="48" r="5" fill="#CBD5E1" />
                  <circle cx="187" cy="54" r="5" fill="#CBD5E1" />
                  <circle cx="178" cy="63" r="4" fill="#0F172A" stroke="#64748B" strokeWidth="1" />
                  {/* Gas outlet pipe right */}
                  <path d="M 212 42 L 265 42 L 265 110" fill="none" stroke="#64748B" strokeWidth="9" strokeLinejoin="round" />
                  <rect x="249" y="84" width="32" height="54" rx="3" fill="#475569" />
                  <rect x="260" y="34" width="10" height="50" fill="#64748B" />
                  {/* CO2 gas dots */}
                  <circle cx="265" cy="24" r="4.5" fill="#94A3B8" />
                  <circle cx="274" cy="14" r="6" fill="#CBD5E1" />
                  {/* Air inlet left */}
                  <path d="M 90 120 L 136 112" fill="none" stroke="#38BDF8" strokeWidth="6" strokeLinecap="round" />
                  <polygon points="142,111 131,106 132,117" fill="#38BDF8" />
                  {/* Quicklime output mound */}
                  <path d="M 164 160 Q 182 142 204 160 Z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.2" />
                  {/* Labels */}
                  <text x="16" y="32" fontSize="11" fill="#E2E8F0" fontWeight="600">Đá vôi + Than</text>
                  <line x1="98" y1="28" x2="144" y2="22" stroke="#64748B" strokeWidth="1.2" />
                  <text x="16" y="123" fontSize="11" fill="#38BDF8" fontWeight="600">Không khí</text>
                  <text x="288" y="45" fontSize="11" fill="#CBD5E1" fontWeight="600">Khí CO₂</text>
                  <text x="224" y="160" fontSize="11" fill="#34D399" fontWeight="600">Vôi sống (CaO)</text>
                </svg>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-300">
                Quan sát đá vôi (CaCO₃) và than đá được nạp từ phía trên, không khí thổi vào từ phía dưới, phản ứng phân hủy tại vùng nung đỏ cam tạo thành vôi sống (CaO) và khí CO₂ thoát ra.
              </p>

              <div className="mt-4 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5">
                <div className="text-xs text-slate-400">Phương trình hóa học</div>
                <div className="mt-0.5 font-formula text-sm font-semibold text-amber-300">
                  CaCO₃ → CaO + CO₂↑
                </div>
              </div>
            </div>

            <div className="mt-6 pt-2">
              <button
                type="button"
                onClick={() => onSelectMode('lime')}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap cursor-pointer"
              >
                <span>Mở mô phỏng Lò nung vôi 3D</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </article>

          {/* Card 2: Lò quay sản xuất clinker (Hình 13.4) */}
          <article className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111827] p-6 transition-colors hover:border-slate-700">
            <div>
              <div className="flex items-center justify-between gap-4 text-xs text-slate-400">
                <span>Chế độ 2 · Hình 13.4 SGK</span>
                {completedModes.clinker && (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Đã hoàn thành quan sát
                  </span>
                )}
              </div>

              <h2 className="mt-2 text-xl font-bold text-white">
                Lò quay sản xuất clinker
              </h2>

              {/* Clean Technical Schematic Preview of Hình 13.4 on dark blueprint surface */}
              <div className="mt-4 flex h-48 items-center justify-center rounded-lg border border-slate-800 bg-[#090E1A] p-4">
                <svg
                  viewBox="0 0 360 175"
                  className="h-full w-full max-w-[340px]"
                  role="img"
                  aria-label="Sơ đồ minh họa lò quay sản xuất clinker Hình 13.4"
                >
                  {/* Raw Material Bins Left */}
                  <rect x="12" y="102" width="38" height="36" rx="2" fill="#475569" />
                  <polygon points="14,102 31,90 48,102" fill="#C26D41" />
                  {/* Feed Conveyor */}
                  <line x1="48" y1="126" x2="88" y2="76" stroke="#94A3B8" strokeWidth="7" strokeLinecap="round" />
                  {/* Feed Tower & Exhaust */}
                  <rect x="86" y="64" width="22" height="74" fill="#475569" />
                  <rect x="92" y="28" width="10" height="36" fill="#64748B" />
                  <circle cx="97" cy="20" r="5" fill="#94A3B8" />
                  {/* Support Piers */}
                  <rect x="132" y="100" width="16" height="44" fill="#475569" />
                  <rect x="206" y="108" width="16" height="36" fill="#475569" />
                  {/* Inclined Rotary Kiln Drum */}
                  <g transform="rotate(6 175 88)">
                    <rect x="106" y="70" width="144" height="30" rx="2" fill="#334155" stroke="#94A3B8" strokeWidth="2" />
                    {/* Flame & Burning Zone inside right end */}
                    <rect x="180" y="75" width="66" height="20" rx="3" fill="#EA580C" opacity="0.9" />
                    <polygon points="246,85 204,78 204,92" fill="#FDE047" opacity="0.92" />
                    {/* Tires */}
                    <rect x="132" y="67" width="8" height="36" fill="#CBD5E1" />
                    <rect x="204" y="67" width="8" height="36" fill="#CBD5E1" />
                  </g>
                  {/* Firing Hood & Cooler */}
                  <rect x="248" y="80" width="26" height="42" fill="#475569" />
                  <rect x="252" y="122" width="32" height="22" fill="#64748B" stroke="#94A3B8" strokeWidth="1" />
                  {/* Output Conveyor & Clinker Mound */}
                  <line x1="284" y1="134" x2="316" y2="118" stroke="#94A3B8" strokeWidth="6" strokeLinecap="round" />
                  <path d="M 304 152 Q 326 122 348 152 Z" fill="#64748B" stroke="#94A3B8" strokeWidth="1" />
                  {/* Labels */}
                  <text x="10" y="156" fontSize="10.5" fill="#E2E8F0" fontWeight="600">Đất sét, đá vôi, cát</text>
                  <text x="148" y="56" fontSize="11" fill="#E2E8F0" fontWeight="600">Lò quay nằm nghiêng</text>
                  <text x="275" y="72" fontSize="10.5" fill="#FB923C" fontWeight="600">Chất đốt</text>
                  <text x="302" y="166" fontSize="11" fill="#34D399" fontWeight="600">CLINKER</text>
                </svg>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-300">
                Quan sát dây chuyền phối liệu đất sét, đá vôi và cát chạy trên băng tải vào lò quay nằm nghiêng xoay liên tục, được nung tạo hạt clinker xám đen, làm nguội và tập kết thành sản phẩm.
              </p>

              <div className="mt-4 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5">
                <div className="text-xs text-slate-400">Nguyên liệu và sản phẩm</div>
                <div className="mt-0.5 font-formula text-sm font-semibold text-amber-300">
                  Đá vôi + Đất sét + Cát → Clinker
                </div>
              </div>
            </div>

            <div className="mt-6 pt-2">
              <button
                type="button"
                onClick={() => onSelectMode('clinker')}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap cursor-pointer"
              >
                <span>Mở mô phỏng Lò quay Clinker 3D</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </article>
        </div>

        {/* Bottom Utility Strip: Comparison Table & Student Conclusions */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-semibold text-white">
              Tổng hợp kiến thức và so sánh hai quy trình
            </h3>
            <p className="mt-0.5 text-sm text-slate-400">
              {bothDone
                ? 'Bạn đã quan sát cả hai mô phỏng. Mở bảng so sánh hoặc kết luận bài học để ôn tập.'
                : 'Sau khi quan sát lần lượt hai quy trình, đối chiếu điểm khác biệt giữa lò đứng và lò quay.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenComparison}
              className="flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111827] px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Scale className="h-4 w-4 text-sky-400" />
              <span>So sánh hai quy trình</span>
            </button>
            <button
              type="button"
              onClick={onOpenConclusion}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                bothDone
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'border border-slate-700 bg-[#111827] text-slate-100 hover:bg-slate-800'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>Kết luận bài học</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
