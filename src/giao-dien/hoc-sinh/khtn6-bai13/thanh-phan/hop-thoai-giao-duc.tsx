import { CheckCircle2, X } from 'lucide-react';
import {
  COMPARISON_ROWS,
  CONCLUSIONS,
  KNOWLEDGE_DATA,
  type SimulationMode,
} from '../du-lieu/noi-dung-hoa-hoc';

export type ActiveModal = 'none' | 'knowledge' | 'comparison' | 'conclusion';

interface EducationalModalsProps {
  activeModal: ActiveModal;
  currentMode: SimulationMode;
  completedModes: Record<SimulationMode, boolean>;
  onClose: () => void;
  onSwitchMode: (mode: SimulationMode) => void;
}

export function EducationalModals({
  activeModal,
  currentMode,
  completedModes,
  onClose,
  onSwitchMode,
}: EducationalModalsProps) {
  if (activeModal === 'none') return null;

  const knowledge = KNOWLEDGE_DATA[currentMode];

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-[#111827] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-800 bg-[#111827] px-6 py-4">
          <div>
            <div className="text-xs font-medium text-slate-400">
              {activeModal === 'knowledge'
                ? 'Bảng kiến thức Hóa học'
                : activeModal === 'comparison'
                  ? 'Đối chiếu hai quy trình công nghiệp'
                  : 'Tổng kết nội dung bài học'}
            </div>
            <h2 className="mt-0.5 text-lg font-bold text-white">
              {activeModal === 'knowledge'
                ? knowledge.heading
                : activeModal === 'comparison'
                  ? 'So sánh quy trình nung vôi và sản xuất clinker'
                  : 'Kết luận cho học sinh'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {activeModal === 'knowledge' && (
            <div className="space-y-6">
              {/* Switch between Mode 1 and Mode 2 knowledge inside the panel */}
              <div className="flex items-center gap-1 rounded-lg bg-[#0B1120] p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => onSwitchMode('lime')}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    currentMode === 'lime'
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Chế độ 1: Nung vôi
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchMode('clinker')}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    currentMode === 'clinker'
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Chế độ 2: Sản xuất clinker
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">Nguyên liệu</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                    {knowledge.rawMaterials.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-white">Sản phẩm</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                    {knowledge.products.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-5">
                <h3 className="text-sm font-semibold text-white">Diễn biến quá trình</h3>
                <ol className="mt-2 space-y-2 text-sm leading-relaxed text-slate-300">
                  {knowledge.process.map((step, idx) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <span className="font-formula text-xs font-semibold text-slate-400 pt-0.5 tabular-nums">
                        0{idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4">
                <div className="text-xs font-medium text-slate-400">
                  {currentMode === 'lime' ? 'Phương trình hóa học' : 'Sơ đồ biến đổi'}
                </div>
                <div className="mt-1 font-formula text-lg font-semibold text-amber-300">
                  {knowledge.equation}
                </div>
                <div className="mt-1 text-xs text-slate-300">{knowledge.equationCaption}</div>
              </div>

              <div className="border-t border-slate-800 pt-5">
                <h3 className="text-sm font-semibold text-white">
                  Nhận diện vật liệu trong mô hình 3D
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {knowledge.materialLegend.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-2.5"
                    >
                      <span
                        className="h-6 w-6 shrink-0 rounded-md border border-slate-600"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">{item.name}</div>
                        <div className="text-[11px] text-slate-400">{item.note}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeModal === 'comparison' && (
            <div>
              <p className="text-sm text-slate-300">
                Bảng đối chiếu đặc điểm chính giữa quy trình nung vôi (Hình 13.3) và quy trình sản xuất clinker xi măng (Hình 13.4).
              </p>
              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0B1120] text-xs font-semibold text-slate-300">
                      <th className="px-4 py-3">Nội dung</th>
                      <th className="px-4 py-3">Nung vôi</th>
                      <th className="px-4 py-3">Sản xuất clinker</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-200">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.criterion} className="hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-semibold text-white">{row.criterion}</td>
                        <td className="px-4 py-3">{row.lime}</td>
                        <td className="px-4 py-3">{row.clinker}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeModal === 'conclusion' && (
            <div className="space-y-5">
              {/* Completion Progress Summary */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 border-b border-slate-800 pb-4">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2
                    className={`h-4 w-4 ${completedModes.lime ? 'text-emerald-400' : 'text-slate-600'}`}
                  />
                  <span>
                    Thí nghiệm 1 (Lò nung vôi):{' '}
                    <strong className="text-white">
                      {completedModes.lime ? 'Đã hoàn thành' : 'Chưa chạy hết chu trình'}
                    </strong>
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-700">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2
                    className={`h-4 w-4 ${completedModes.clinker ? 'text-emerald-400' : 'text-slate-600'}`}
                  />
                  <span>
                    Thí nghiệm 2 (Lò quay clinker):{' '}
                    <strong className="text-white">
                      {completedModes.clinker ? 'Đã hoàn thành' : 'Chưa chạy hết chu trình'}
                    </strong>
                  </span>
                </span>
              </div>

              <div className="space-y-4">
                <section className="rounded-lg border border-slate-800 bg-[#0B1120] p-4">
                  <div className="text-xs font-semibold text-orange-400">THÍ NGHIỆM 1</div>
                  <h3 className="mt-1 text-base font-bold text-white">
                    {CONCLUSIONS.experiment1.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {CONCLUSIONS.experiment1.text}
                  </p>
                  <div className="mt-2.5 font-formula text-sm font-semibold text-amber-300">
                    {CONCLUSIONS.experiment1.equation}
                  </div>
                </section>

                <section className="rounded-lg border border-slate-800 bg-[#0B1120] p-4">
                  <div className="text-xs font-semibold text-sky-400">THÍ NGHIỆM 2</div>
                  <h3 className="mt-1 text-base font-bold text-white">
                    {CONCLUSIONS.experiment2.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {CONCLUSIONS.experiment2.text}
                  </p>
                </section>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
