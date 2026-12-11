import React from 'react';
import { X, ArrowRight, CheckCircle2, Flame, Layers } from 'lucide-react';
import { FurnaceState, GUIDED_STEPS } from '../kieu-du-lieu/lo';

interface KnowledgeModalsProps {
  state: FurnaceState;
  onCloseSteel: () => void;
  onCloseReactions: () => void;
  onCloseGuide: () => void;
  onApplyGuidedStep: (stepNumber: number) => void;
}

export const KnowledgeModals: React.FC<KnowledgeModalsProps> = ({
  state,
  onCloseSteel,
  onCloseReactions,
  onCloseGuide,
  onApplyGuidedStep,
}) => {
  return (
    <>
      {/* 1. Modal: Từ Gang Luyện Thành Thép (Mục II.2 SGK KHTN 6) */}
      {state.showSteelModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="relative w-full max-w-2xl rounded-xl bg-[#0F172A] border border-slate-700 p-6 text-slate-100 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium text-amber-400">
                  Khoa học tự nhiên 6 · Bài 13: Một số nguyên liệu (Mục II.2)
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  Từ Quặng Sắt → Gang → Luyện Thành Thép
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseSteel}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Đóng cửa sổ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sơ đồ chuỗi chuyển hóa 3 giai đoạn */}
            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
              <div className="rounded-lg bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-mono text-slate-400">01. NGUYÊN LIỆU ĐẦU VÀO</span>
                  <h3 className="mt-1 text-base font-bold text-amber-300">Quặng sắt + Phụ gia</h3>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    Quặng sắt được nghiền nhỏ, loại bỏ bớt tạp chất rồi nung với{' '}
                    <strong className="text-white">than cốc</strong> và{' '}
                    <strong className="text-white">đá vôi</strong> ở lò cao.
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                  Thiết bị: Lò cao (Hình 13.6)
                </div>
              </div>

              <div className="rounded-lg bg-slate-900 border border-red-500/40 p-4 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-mono text-red-400">02. SẢN PHẨM LÒ CAO</span>
                  <h3 className="mt-1 text-base font-bold text-red-300">Gang (&gt;95% Sắt)</h3>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    Thu được ở cửa đáy lò cao. Chứa{' '}
                    <strong className="text-white">hơn 95% sắt (Fe)</strong> và khoảng{' '}
                    <strong className="text-white">2% – 5% carbon (C)</strong> cùng một ít tạp chất (Si, Mn, S...).
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-red-300">
                  Tính chất: Cứng nhưng giòn, khó rèn/cán
                </div>
              </div>

              <div className="rounded-lg bg-slate-900 border border-sky-500/40 p-4 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-mono text-sky-400">03. SẢN PHẨM LUYỆN KIM</span>
                  <h3 className="mt-1 text-base font-bold text-sky-300">Thép (&lt;2% Carbon)</h3>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                    Từ gang người ta luyện thành thép bằng cách{' '}
                    <strong className="text-white">giảm lượng carbon</strong> và{' '}
                    <strong className="text-white">thêm các kim loại khác</strong> (Cr, Ni, Mn...).
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-sky-300">
                  Tính chất: Đàn hồi, dẻo, bền, rất nhiều công dụng
                </div>
              </div>
            </div>

            {/* Bảng so sánh trực quan Gang và Thép */}
            <div className="mt-5 rounded-lg border border-slate-800 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900/90 border-b border-slate-800 text-slate-300">
                    <th className="py-2.5 px-4 font-semibold">Tiêu chí đối chiếu</th>
                    <th className="py-2.5 px-4 font-semibold text-red-300">Gang (Pig Iron / Cast Iron)</th>
                    <th className="py-2.5 px-4 font-semibold text-sky-300">Thép (Steel)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-300">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-white">Hàm lượng Sắt (Fe)</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">&gt; 95%</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">&gt; 98% (hoặc hợp kim đặc biệt)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-white">Hàm lượng Carbon (C)</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-red-300">2% – 5% (Cao)</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-sky-300">&lt; 2% (Thấp)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-white">Đặc tính cơ học</td>
                    <td className="py-2.5 px-4">Cứng, giòn, dễ đúc khuôn nhưng không rèn/kéo sợi được</td>
                    <td className="py-2.5 px-4">Bền, dẻo, đàn hồi tốt, dễ cán tấm, kéo sợi và gia công</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-white">Ứng dụng thực tế</td>
                    <td className="py-2.5 px-4">Đúc nồi gang, nắp hố ga, bệ máy công nghiệp, luyện thép</td>
                    <td className="py-2.5 px-4">Xây dựng nhà cửa, cầu đường, khung xe, tàu thủy, dụng cụ y tế</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-400">
                Trích SGK KHTN 6 (Kết nối tri thức với cuộc sống) – Trang 66: &ldquo;Từ gang người ta lại luyện thành thép (giảm lượng carbon và có thêm các kim loại khác,...) có nhiều công dụng hơn.&rdquo;
              </p>
              <button
                type="button"
                onClick={onCloseSteel}
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Modal: Nguyên Lý Khoa Học & Phản Ứng Trong Lò Cao */}
      {state.showReactionsModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="relative w-full max-w-2xl rounded-xl bg-[#0F172A] border border-slate-700 p-6 text-slate-100 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium text-orange-400">
                  Giải thích khoa học · Cấu tạo &amp; Phản ứng trong Lò Cao
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  Vai Trò Nguyên Liệu &amp; Sự Phân Tầng Gang – Xỉ
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseReactions}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Đóng cửa sổ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs leading-relaxed text-slate-300">
              <div className="rounded-lg bg-slate-900 border border-slate-800 p-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                  1. Vai trò của 3 nguyên liệu nạp từ đỉnh lò
                </h3>
                <ul className="mt-2.5 space-y-2">
                  <li>
                    <strong className="text-[#FCA5A5]">Quặng sắt (chứa Fe₂O₃, Fe₃O₄):</strong> Nguồn cung cấp nguyên tố sắt chính để tạo thành gang.
                  </li>
                  <li>
                    <strong className="text-white">Than cốc (Carbon – C):</strong> Cháy trong luồng không khí nóng tỏa nhiệt độ rất cao (~1800°C) và tạo khí khử <span className="font-mono text-amber-300">CO</span> giúp khử oxit sắt thành sắt kim loại (<span className="font-mono">Fe₂O₃ + 3CO → 2Fe + 3CO₂</span>).
                  </li>
                  <li>
                    <strong className="text-amber-200">Đá vôi (CaCO₃):</strong> Nhiệt phân tạo vôi sống (<span className="font-mono">CaO</span>), kết hợp với tạp chất đất cát (<span className="font-mono">SiO₂</span>) trong quặng tạo thành <strong className="text-amber-300">xỉ lỏng (CaSiO₃)</strong> dễ chảy (<span className="font-mono">CaO + SiO₂ → CaSiO₃</span>).
                  </li>
                </ul>
              </div>

              <div className="rounded-lg bg-slate-900 border border-slate-800 p-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400 shrink-0" />
                  2. Tại sao Cửa tháo xỉ (Trái) luôn đặt cao hơn Cửa tháo gang (Phải)?
                </h3>
                <p className="mt-2">
                  Ở đáy lò (nồi lò), sắt nóng chảy hòa tan một lượng nhỏ carbon tạo thành <strong className="text-red-300">gang lỏng</strong> có khối lượng riêng lớn (<span className="font-mono tabular-nums">~7,0 g/cm³</span>) nên chìm xuống đáy lò.
                </p>
                <p className="mt-1.5">
                  Trong khi đó, <strong className="text-amber-300">xỉ lỏng</strong> có khối lượng riêng nhỏ hơn nhiều (<span className="font-mono tabular-nums">~2,5 – 3,0 g/cm³</span>) nên nổi lên trên lớp gang lỏng, vừa giúp tháo xỉ riêng ở cửa cao bên trái, vừa che phủ bảo vệ gang lỏng không bị không khí nóng oxi hóa trở lại.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onCloseReactions}
                className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white whitespace-nowrap transition-colors"
              >
                Đóng bảng giải thích
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Modal: Quy Trình Thí Nghiệm 6 Bước */}
      {state.showGuideModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="relative w-full max-w-2xl rounded-xl bg-[#0F172A] border border-slate-700 p-6 text-slate-100 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium text-emerald-400">
                  Hướng dẫn thực hành mô phỏng · 6 bước chuẩn
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  Quy Trình Vận Hành Lò Cao Sản Xuất Gang
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseGuide}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Đóng cửa sổ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {GUIDED_STEPS.map((item) => {
                const isActive = state.activeStep === item.step;
                return (
                  <div
                    key={item.step}
                    className={`rounded-lg border p-3.5 transition-colors ${
                      isActive
                        ? 'bg-slate-800/90 border-sky-500/70'
                        : 'bg-slate-900/70 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xs font-bold text-white flex items-center gap-2">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-sky-400' : 'text-slate-500'
                          }`}
                        />
                        {item.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyGuidedStep(item.step);
                          onCloseGuide();
                        }}
                        className="px-2.5 py-1 rounded bg-sky-600/20 hover:bg-sky-600 border border-sky-500/40 text-[11px] font-semibold text-sky-300 hover:text-white whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors"
                      >
                        Thực hiện bước {item.step}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300">{item.instruction}</p>
                    <p className="mt-1 text-[11px] text-amber-300/90">
                      Quan sát: {item.observation}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex justify-end pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onCloseGuide}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white whitespace-nowrap transition-colors"
              >
                Đóng hướng dẫn
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
