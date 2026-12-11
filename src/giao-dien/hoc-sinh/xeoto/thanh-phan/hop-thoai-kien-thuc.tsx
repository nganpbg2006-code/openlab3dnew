import { Volume2, X } from 'lucide-react';
import {
  DEEP_CONCEPT_CARDS,
  KNOWLEDGE_SUMMARY_TABLE,
  LEARNING_OBJECTIVES,
  PARTICLE_COLOR_LEGEND,
  SCIENTIFIC_LIMITATIONS,
} from '../du-lieu/noi-dung-giao-duc';
import { NarrationChapterId } from '../kieu-du-lieu/mo-phong';

interface KnowledgeModalProps {
  open: boolean;
  onClose: () => void;
  onListenChapter: (chapterId: NarrationChapterId) => void;
}

const CARD_TO_CHAPTER: Record<string, NarrationChapterId> = {
  'engine-co-source': 'engine',
  'why-convert': 'why',
  'what-is-catalyst': 'catalyst',
  'honeycomb-structure': 'catalyst',
  'how-it-works': 'nox',
};

export function KnowledgeModal({ open, onClose, onListenChapter }: KnowledgeModalProps) {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="knowledge-modal-title"
      onClick={onClose}
    >
      <div
        className="study-scroll max-h-[90%] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-[#101929] p-5 text-slate-100 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2
              id="knowledge-modal-title"
              className="text-lg font-bold tracking-tight text-white sm:text-xl"
            >
              Kiến thức trọng tâm & Giải thích chi tiết
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Bộ xúc tác xử lí khí thải ô tô · Bám sát nội dung SGK THCS
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ kiến thức"
            className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1. Core Q&A Explanations (Why convert? Catalyst? Honeycomb structure? How it works?) */}
        <section className="mt-5">
          <h3 className="text-sm font-semibold text-teal-300">
            1. Giải thích chi tiết từng nội dung
          </h3>
          <div className="mt-3 space-y-3">
            {DEEP_CONCEPT_CARDS.map((card, idx) => {
              const chapterId = CARD_TO_CHAPTER[card.id] ?? 'overview';
              return (
                <div
                  key={card.id}
                  className="rounded-lg border border-slate-800 bg-[#121c2e] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-sm font-semibold text-white leading-snug">
                      <span className="font-formula text-teal-400 mr-1.5 tabular-nums">
                        0{idx + 1}.
                      </span>
                      {card.question}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onListenChapter(chapterId);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/12 px-2 py-1 text-[11px] font-semibold text-teal-200 transition-colors hover:bg-teal-500/25 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>Nghe & xem 3D</span>
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed sm:text-sm">
                    {card.answer}
                  </p>
                  <p className="mt-2 text-xs font-medium text-teal-300">
                    Ghi nhớ: {card.keyTakeaway}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Particle Color Legend (Red, Amber-Yellow, Dark Gray, Blue, Green) */}
        <section className="mt-6">
          <h3 className="text-sm font-semibold text-teal-300">
            2. Chú thích màu sắc các hạt 3D trong mô phỏng (minh họa)
          </h3>
          <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-800">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-xs font-semibold text-slate-300">
                  <th className="px-3.5 py-2.5">Màu hạt minh họa</th>
                  <th className="px-3.5 py-2.5">Chất khí</th>
                  <th className="px-3.5 py-2.5">Ý nghĩa & vị trí</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {PARTICLE_COLOR_LEGEND.map((item) => (
                  <tr key={item.id} className="bg-[#121c2e]">
                    <td className="px-3.5 py-2.5 font-medium text-slate-100 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center -space-x-0.5" aria-hidden="true">
                          {item.secondarySwatchClass && (
                            <span
                              className={`h-3 w-3 rounded-full ring-1 ring-slate-900 ${item.secondarySwatchClass}`}
                            />
                          )}
                          <span
                            className={`h-3 w-3 rounded-full ring-1 ring-slate-900 ${item.swatchClass}`}
                          />
                        </span>
                        <span>{item.colorName}</span>
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-formula font-semibold text-teal-200 whitespace-nowrap">
                      {item.formula}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-300 leading-relaxed">
                      <span>{item.meaning}</span>
                      <span className="text-slate-500"> · </span>
                      <span className="text-slate-400">{item.stage}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Summary Table (Section 5 of spec) */}
        <section className="mt-6">
          <h3 className="text-sm font-semibold text-teal-300">
            3. Bảng kiến thức tóm tắt theo SGK
          </h3>
          <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-xs font-semibold text-slate-300">
                  <th className="px-3.5 py-2.5 w-2/5">Thành phần / khí</th>
                  <th className="px-3.5 py-2.5">Nội dung theo SGK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {KNOWLEDGE_SUMMARY_TABLE.map((row) => (
                  <tr key={row.component} className="bg-[#121c2e]">
                    <td className="px-3.5 py-2.5 font-medium text-slate-100 align-top">
                      {row.component}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-300 leading-relaxed">
                      {row.content}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Learning Objectives */}
        <section className="mt-6">
          <h3 className="text-sm font-semibold text-teal-300">
            4. Mục tiêu học tập
          </h3>
          <ol className="mt-2.5 space-y-2 text-sm text-slate-300 leading-relaxed">
            {LEARNING_OBJECTIVES.map((obj, index) => (
              <li key={obj} className="flex gap-2.5">
                <span className="font-formula text-xs font-semibold text-teal-400 pt-0.5 tabular-nums">
                  0{index + 1}.
                </span>
                <span>{obj}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* 5. Scientific Integrity & Illustration Note */}
        <section className="mt-6 rounded-lg border border-slate-800 bg-slate-900/70 p-4">
          <h3 className="text-sm font-semibold text-amber-300">
            5. Ghi chú khoa học và phạm vi minh họa
          </h3>
          <ul className="mt-2 space-y-2 text-xs text-slate-300 leading-relaxed">
            {SCIENTIFIC_LIMITATIONS.map((note) => (
              <li key={note} className="flex gap-2">
                <span className="text-slate-500" aria-hidden="true">
                  –
                </span>
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-5 flex justify-end border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-400 cursor-pointer"
          >
            Quay lại mô phỏng 3D
          </button>
        </div>
      </div>
    </div>
  );
}
