import React, { useState } from 'react';
import { X, ArrowUp, ArrowDown, Scale, BookOpen } from 'lucide-react';
import { PumpPhase } from '../mo-phong/vat-ly';

interface KnowledgeModalProps {
  open: boolean;
  onClose: () => void;
  currentPhase: PumpPhase;
}

type KnowledgeTab = 'steps' | 'mechanisms' | 'glossary';

const GLOSSARY_ITEMS = [
  {
    term: 'Áp suất chất khí',
    definition:
      'Lực ép do các phân tử chất khí va chạm liên tục lên một đơn vị diện tích thành bình chứa. Áp suất tăng khi mật độ va chạm tăng (giảm thể tích bình hoặc thêm lượng khí vào bình).',
  },
  {
    term: 'Pít-tông (Piston)',
    definition:
      'Đĩa trụ di chuyển tịnh tiến dọc lòng xi-lanh kín. Pít-tông thay đổi thể tích khoang khí bên dưới để tạo chênh lệch áp suất hút khí trời vào và nén đẩy khí sang lốp.',
  },
  {
    term: 'Van xe (Van một chiều)',
    definition:
      'Cơ cấu chỉ cho dòng khí đi theo một chiều duy nhất từ ống bơm vào trong lốp khi áp suất nén thắng áp suất lốp, đồng thời đóng chặt ngăn khí thoát ngược ra ngoài.',
  },
  {
    term: 'Lốp xe (Vỏ & Săm)',
    definition:
      'Khoang chứa khí kín có thể tích gần như không đổi sau khi đã định hình. Khi lượng phân tử khí được bơm thêm liên tục, áp suất khí bên trong tăng giúp lốp căng cứng nâng đỡ xe.',
  },
];

export const KnowledgeModal: React.FC<KnowledgeModalProps> = ({
  open,
  onClose,
  currentPhase,
}) => {
  const [activeTab, setActiveTab] = useState<KnowledgeTab>('steps');

  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="knowledge-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90%] flex flex-col bg-[#111622] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden text-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2
              id="knowledge-modal-title"
              className="text-lg font-semibold text-slate-100 tracking-tight"
            >
              Kiến thức Vật lí — Nguyên lý Bơm Xe Đạp
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              KHTN Lớp 8 · Vật lí THPT · Áp suất chất khí &amp; Định luật Boyle
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400"
            aria-label="Đóng cửa sổ kiến thức"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Tab Selector */}
        <div className="px-6 pt-4">
          <div className="inline-flex items-center gap-1 p-1 bg-[#0b0f17] border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('steps')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'steps'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Nguyên lý 2 bước
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mechanisms')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'mechanisms'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Hai cách tăng áp suất
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('glossary')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'glossary'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Thuật ngữ cốt lõi
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm leading-relaxed text-slate-300">
          {activeTab === 'steps' && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border transition-colors ${
                  currentPhase === 'intake'
                    ? 'border-sky-500/70 bg-sky-950/40'
                    : 'border-slate-800 bg-[#161d2d]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-100">
                    <ArrowUp className="w-4 h-4 text-pink-400 shrink-0" />
                    <span>Bước 1: Kéo pít-tông lên (Kỳ hút khí)</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    p_bơm &lt; p₀
                  </span>
                </div>
                <p>
                  Khi kéo tay bơm đi lên, thể tích khoang dưới pít-tông tăng làm
                  áp suất khí trong xi-lanh giảm thấp hơn áp suất khí quyển (
                  <span className="font-mono text-slate-100">p₀ = 1.00 atm</span>
                  ). Chênh lệch áp suất đẩy{' '}
                  <strong className="text-slate-100">
                    van nạp mở gập xuống
                  </strong>{' '}
                  cho không khí bên ngoài tràn qua nắp trên và lỗ pít-tông điền
                  đầy xi-lanh. Cùng lúc đó, áp suất cao hơn từ phía lốp ép chặt{' '}
                  <strong className="text-slate-100">van xả đóng kín</strong>.
                </p>
              </div>

              <div
                className={`p-4 rounded-xl border transition-colors ${
                  currentPhase === 'compressing' || currentPhase === 'exhaust'
                    ? 'border-emerald-500/70 bg-emerald-950/35'
                    : 'border-slate-800 bg-[#161d2d]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-100">
                    <ArrowDown className="w-4 h-4 text-pink-400 shrink-0" />
                    <span>Bước 2: Đẩy pít-tông xuống (Kỳ nén &amp; đẩy khí)</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    p_bơm &gt; p_lốp
                  </span>
                </div>
                <p>
                  Khi ấn pít-tông xuống, áp suất trong khoang tăng vượt{' '}
                  <span className="font-mono text-slate-100">p₀</span> ép{' '}
                  <strong className="text-slate-100">van nạp đóng kín</strong>,
                  cô lập khối khí bên dưới. Thể tích giảm làm áp suất tăng nhanh
                  theo Định luật Boyle. Ngay khi áp suất ống bơm thắng áp suất
                  trong lốp (
                  <span className="font-mono text-slate-100">
                    p_bơm &gt; p_lốp
                  </span>
                  ),{' '}
                  <strong className="text-slate-100">
                    van xả và van xe bật mở
                  </strong>{' '}
                  đẩy khí nén vào lốp.
                </p>
              </div>

              <p className="text-xs text-slate-400">
                Mẹo quan sát: Bơm liên tiếp 5 nhịp và để ý ở các nhịp sau, bạn
                phải đẩy pít-tông xuống sâu hơn thì van xả mới mở (do áp suất
                trong lốp đã cao hơn).
              </p>
            </div>
          )}

          {activeTab === 'mechanisms' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-slate-100 font-semibold">
                <Scale className="w-4 h-4 text-sky-400" />
                <span>
                  So sánh 2 cơ chế làm tăng áp suất chất khí cùng xuất hiện khi
                  bơm xe
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#0b0f17] border-b border-slate-800 text-slate-300">
                      <th className="py-2.5 px-3.5 font-semibold">Vị trí</th>
                      <th className="py-2.5 px-3.5 font-semibold">
                        Yếu tố thay đổi
                      </th>
                      <th className="py-2.5 px-3.5 font-semibold">
                        Yếu tố giữ nguyên
                      </th>
                      <th className="py-2.5 px-3.5 font-semibold">Biểu thức</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    <tr className="bg-[#161d2d]">
                      <td className="py-3 px-3.5 font-semibold text-sky-400">
                        Bên trong ống bơm
                      </td>
                      <td className="py-3 px-3.5">
                        <strong className="text-slate-100">
                          Giảm thể tích
                        </strong>{' '}
                        (V_bơm giảm khi đẩy pít-tông xuống)
                      </td>
                      <td className="py-3 px-3.5">
                        Lượng khí không đổi (khi hai van đều đóng)
                      </td>
                      <td className="py-3 px-3.5 font-mono text-slate-100 whitespace-nowrap">
                        p · V = const
                      </td>
                    </tr>
                    <tr className="bg-[#161d2d]">
                      <td className="py-3 px-3.5 font-semibold text-emerald-400">
                        Bên trong lốp xe
                      </td>
                      <td className="py-3 px-3.5">
                        <strong className="text-slate-100">
                          Tăng lượng khí
                        </strong>{' '}
                        (n_lốp tăng thêm sau mỗi nhịp đẩy)
                      </td>
                      <td className="py-3 px-3.5">
                        Thể tích lốp gần như không đổi (V_lốp ≈ const)
                      </td>
                      <td className="py-3 px-3.5 font-mono text-slate-100 whitespace-nowrap">
                        p_lốp ∝ n_lốp
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="p-4 rounded-xl bg-[#161d2d] border border-slate-800 space-y-1.5">
                <div className="text-xs font-semibold text-slate-300">
                  Công thức tích lũy áp suất lốp sau N lần bơm (mô hình đẳng
                  nhiệt lý tưởng)
                </div>
                <div className="font-mono text-sm sm:text-base text-slate-100">
                  p_lốp(N) = p_lốp(0) + N · (p₀ · V₀) / V_lốp
                </div>
                <p className="text-xs text-slate-400">
                  Thử đổi kích cỡ lốp (3V₀, 5V₀, 8V₀) ở bảng điều khiển bên phải
                  để kiểm chứng: thể tích lốp càng lớn thì áp suất tăng càng
                  chậm theo mỗi nhịp bơm.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'glossary' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-slate-100 font-semibold">
                <BookOpen className="w-4 h-4 text-sky-400" />
                <span>4 khái niệm trọng tâm trong bài học</span>
              </div>
              <dl className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                {GLOSSARY_ITEMS.map((item) => (
                  <div key={item.term} className="p-4 bg-[#161d2d]">
                    <dt className="font-semibold text-slate-100 mb-1">
                      {item.term}
                    </dt>
                    <dd className="text-slate-300 text-sm">
                      {item.definition}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
