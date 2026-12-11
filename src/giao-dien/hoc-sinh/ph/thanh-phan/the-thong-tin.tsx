import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import {
  ANTHOCYANIN_NOTE,
  CabbageExperimentState,
  DISTINCTION_NOTE,
  getHydrangeaEducationalInfo,
  SceneMode,
} from '../du-lieu/khoa-hoc-ph';

interface InfoCardProps {
  sceneMode: SceneMode;
  hydrangeaPh: number;
  cabbageState: CabbageExperimentState;
}

export function InfoCard({ sceneMode, hydrangeaPh, cabbageState }: InfoCardProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [showCompare, setShowCompare] = useState(false);

  const isHydrangea = sceneMode === 'hydrangea';
  const hydrangeaInfo = getHydrangeaEducationalInfo(hydrangeaPh);
  const formattedPh = hydrangeaPh.toFixed(1).replace('.', ',');

  const testedCount =
    Number(cabbageState.tested.acid) +
    Number(cabbageState.tested.neutral) +
    Number(cabbageState.tested.base);

  const cabbageSwatchHex =
    testedCount > 0 ? '#a855f7' : cabbageState.extracted ? '#7c3aed' : '#94a3b8';

  const cabbageStatusTitle =
    testedCount === 3
      ? 'Đã nhận biết đủ 3 dung dịch'
      : testedCount > 0
        ? `Đã thử ${testedCount}/3 cốc`
        : cabbageState.extracted
          ? 'Đã chiết Anthocyanin'
          : cabbageState.extracting
            ? 'Đang chiết bắp cải tím...'
            : 'Bước 1/2 · Chưa chiết';

  return (
    <aside
      aria-label="Thông tin thí nghiệm và giải thích khoa học"
      className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 w-[calc(100%-24px)] max-w-[348px] rounded-2xl bg-[#0c121e]/93 border border-white/10 shadow-xl shadow-black/55 text-slate-100 tracking-[0.01em] transition-transform duration-200"
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="min-w-0 flex items-center gap-2.5">
          {/* Static color swatch (no pulsing) */}
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-[4px] shrink-0 border border-white/25"
            style={{ backgroundColor: isHydrangea ? hydrangeaInfo.accentHex : cabbageSwatchHex }}
          />
          <div className="min-w-0">
            {isHydrangea ? (
              <div className="flex items-baseline gap-2">
                <span className="font-mono-num text-base font-bold tracking-tight text-white whitespace-nowrap">
                  pH {formattedPh}
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-semibold text-slate-200 truncate">
                  {hydrangeaInfo.environmentLabel}
                </span>
              </div>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-bold tracking-tight text-white truncate">
                  {cabbageStatusTitle}
                </span>
              </div>
            )}
            {!collapsed && (
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {isHydrangea
                  ? 'KHTN 8 · Hoa cẩm tú cầu & độ pH đất'
                  : 'KHTN 8 · Bắp cải tím — Chất chỉ thị pH tự nhiên'}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng giải thích' : 'Thu gọn giải thích'}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {/* Expandable Scientific Content */}
      {!collapsed && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 space-y-2.5">
          {isHydrangea ? (
            <>
              <div>
                <div className="text-xs font-semibold text-white">{hydrangeaInfo.headline}</div>
                <p className="text-xs leading-relaxed text-slate-300 mt-1">
                  {hydrangeaInfo.mechanism}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 pt-1.5 border-t border-white/8">
                <span className="truncate">
                  Màu hiển thị:{' '}
                  <strong className="font-semibold text-slate-100">{hydrangeaInfo.colorName}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowCompare((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0 py-1 px-1.5 rounded-md hover:bg-sky-400/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{showCompare ? 'Ẩn chú thích' : 'Anthocyanin & Al³⁺'}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {testedCount === 0 && !cabbageState.extracted && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-white">
                    Bài toán nhận biết 3 dung dịch không màu
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    Cả 3 dung dịch đều trong suốt giống hệt nhau. Làm sao biết cốc nào là Acid,
                    Trung tính hay Base?
                  </p>
                </div>
              )}

              {testedCount === 0 && cabbageState.extracted && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-violet-300">
                    Thu được dung dịch Anthocyanin (chất chỉ thị pH tự nhiên)
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    Bấm trực tiếp vào từng cốc trong suốt (1, 2, 3) hoặc bấm{' '}
                    <strong className="font-semibold text-white">2. Nhỏ thử cả 3 cốc</strong> để
                    kiểm tra sự đổi màu.
                  </p>
                </div>
              )}

              {testedCount > 0 && (
                <div className="space-y-2">
                  {/* Inline unboxed color key (clean typography + static swatches) */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        cabbageState.tested.acid ? 'text-rose-300 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{
                          backgroundColor: cabbageState.tested.acid ? '#f43f5e' : '#334155',
                        }}
                      />
                      Đỏ = Acid
                    </span>
                    <span className="text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        cabbageState.tested.neutral
                          ? 'text-violet-300 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{
                          backgroundColor: cabbageState.tested.neutral ? '#a855f7' : '#334155',
                        }}
                      />
                      Tím = Trung tính
                    </span>
                    <span className="text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        cabbageState.tested.base
                          ? 'text-emerald-300 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{
                          backgroundColor: cabbageState.tested.base ? '#10b981' : '#334155',
                        }}
                      />
                      Xanh = Base
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-200">
                    Nhờ hợp chất Anthocyanin trong bắp cải tím đổi màu đặc trưng theo pH (Đỏ = Acid,
                    Tím = Trung tính, Xanh = Base), ta dễ dàng phân biệt được cả 3 dung dịch giống
                    như dùng quỳ tím!
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 pt-1.5 border-t border-white/8">
                <span className="truncate">
                  Chỉ thị: <strong className="font-semibold text-slate-100">Anthocyanin tự do</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowCompare((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0 py-1 px-1.5 rounded-md hover:bg-sky-400/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{showCompare ? 'Ẩn chú thích' : 'Anthocyanin & Al³⁺'}</span>
                </button>
              </div>
            </>
          )}

          {showCompare && (
            <div className="pt-2 border-t border-white/10 space-y-1.5 text-[11.5px] leading-relaxed text-slate-300">
              <p>
                <strong className="font-semibold text-white">Vai trò Anthocyanin: </strong>
                {ANTHOCYANIN_NOTE}
              </p>
              <p>
                <strong className="font-semibold text-white">Phân biệt cơ chế: </strong>
                {DISTINCTION_NOTE}
              </p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
