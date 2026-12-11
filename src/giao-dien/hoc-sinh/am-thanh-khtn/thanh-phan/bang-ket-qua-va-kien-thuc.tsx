import React, { useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  DerivedPhysics,
  LAB_QUIZ_QUESTIONS,
  SimulationState,
} from '../vat-ly/mo-hinh-mo-phong';

export type DrawerMode = 'closed' | 'results' | 'knowledge';

interface ResultsAndKnowledgePanelProps {
  drawerMode: DrawerMode;
  simState: SimulationState;
  derived: DerivedPhysics;
  onChangeMode: (mode: DrawerMode) => void;
  onSelectModeAir: () => void;
  onSelectModeVacuum: () => void;
  onJumpToPracticalVacuum: () => void;
  onJumpToIdealVacuum: () => void;
}

export const ResultsAndKnowledgePanel: React.FC<ResultsAndKnowledgePanelProps> = ({
  drawerMode,
  simState,
  derived,
  onChangeMode,
  onSelectModeAir,
  onSelectModeVacuum,
  onJumpToPracticalVacuum,
  onJumpToIdealVacuum,
}) => {
  const [answers, setAnswers] = useState<Record<number, string>>({});

  if (drawerMode === 'closed') return null;

  const answeredCount = Object.keys(answers).length;
  const correctCount = LAB_QUIZ_QUESTIONS.filter(
    (q) => answers[q.id] === q.correctId,
  ).length;

  const regimeColors =
    derived.regime === 'ideal_vacuum'
      ? {
          box: 'bg-red-500/10 border-red-400/25',
          title: 'text-red-300',
          result: 'text-red-100',
          bar: 'bg-red-500',
        }
      : derived.regime === 'practical_vacuum'
        ? {
            box: 'bg-amber-500/10 border-amber-400/25',
            title: 'text-amber-300',
            result: 'text-amber-100',
            bar: 'bg-amber-400',
          }
        : derived.regime === 'low_pressure'
          ? {
              box: 'bg-sky-500/10 border-sky-400/25',
              title: 'text-sky-300',
              result: 'text-sky-100',
              bar: 'bg-sky-400',
            }
          : {
              box: 'bg-emerald-500/10 border-emerald-400/25',
              title: 'text-emerald-300',
              result: 'text-emerald-100',
              bar: 'bg-emerald-400',
            };

  const soundBarsCount = 12;
  const activeSoundBars = Math.round(derived.audibleLevel * soundBarsCount);

  return (
    <aside
      aria-label="Bảng kết quả và kiến thức thí nghiệm"
      className="absolute top-14 right-3 bottom-20 z-30 w-[min(350px,calc(100%-24px))] rounded-xl bg-[#10131A]/96 border border-white/12 shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Compact Drawer Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-1 p-0.5 bg-white/5 rounded-lg">
          <button
            type="button"
            onClick={() => onChangeMode('results')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              drawerMode === 'results'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Kết quả đo
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('knowledge')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              drawerMode === 'knowledge'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Kết luận & Câu hỏi
          </button>
        </div>

        <button
          type="button"
          onClick={() => onChangeMode('closed')}
          aria-label="Đóng bảng"
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto lab-scroll p-3.5 space-y-4">
        {drawerMode === 'results' ? (
          <>
            {/* Quick Mode Switcher */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onSelectModeAir}
                className={`px-2.5 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                  derived.regime === 'atmospheric' && !simState.pumpRunning
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/8'
                }`}
              >
                <div className="text-xs font-semibold">Chế độ 1</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Có không khí
                </div>
              </button>
              <button
                type="button"
                onClick={onSelectModeVacuum}
                className={`px-2.5 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                  simState.pumpRunning || derived.isIdealVacuum
                    ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                    : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/8'
                }`}
              >
                <div className="text-xs font-semibold">Chế độ 2</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Hút không khí
                </div>
              </button>
            </div>

            {/* Required Status & Result Box */}
            <div className={`p-3 rounded-lg border ${regimeColors.box}`}>
              <div className="text-[10.5px] font-medium text-slate-400">
                TRẠNG THÁI
              </div>
              <div className={`text-sm font-bold mt-0.5 ${regimeColors.title}`}>
                {derived.statusLabel}
              </div>

              <div className="h-px bg-white/10 my-2" />

              <div className="text-[10.5px] font-medium text-slate-400">
                KẾT QUẢ
              </div>
              <div className={`text-xs font-semibold mt-0.5 leading-snug ${regimeColors.result}`}>
                {derived.resultLabel}
              </div>
            </div>

            {/* Quantitative Telemetry */}
            <div className="space-y-3">
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-xs text-slate-400">Áp suất trong chuông</span>
                  <span className="font-mono-tabular text-sm font-bold text-slate-100">
                    {derived.pressureKpa.toFixed(1)}{' '}
                    <span className="text-[11px] font-normal text-slate-400">kPa</span>
                  </span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${regimeColors.bar}`}
                    style={{ width: `${derived.airPercent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-lg bg-white/4 border border-white/8">
                  <div className="text-[11px] text-slate-400">Không khí</div>
                  <div className="font-mono-tabular text-base font-bold text-slate-100 mt-0.5">
                    {derived.airPercent}%
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white/4 border border-white/8">
                  <div className="text-[11px] text-slate-400">Âm thanh nghe được</div>
                  <div className="font-mono-tabular text-base font-bold text-slate-100 mt-0.5">
                    {derived.soundDb}{' '}
                    <span className="text-[11px] font-normal text-slate-400">dB</span>
                  </div>
                </div>
              </div>

              {/* Acoustic Meter */}
              <div className="p-2.5 rounded-lg bg-white/4 border border-white/8">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                    {derived.audibleLevel > 0.01 ? (
                      <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-red-400" />
                    )}
                    Sóng âm ra ngoài
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    {!simState.clockRunning
                      ? 'Đồng hồ tắt'
                      : derived.isIdealVacuum
                        ? 'Không truyền âm'
                        : derived.isPracticalVacuum
                          ? 'Rất yếu'
                          : derived.airDensity < 0.75
                            ? 'Nhỏ dần'
                            : 'Nghe rõ'}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-1 h-2.5">
                  {Array.from({ length: soundBarsCount }).map((_, idx) => {
                    const lit = idx < activeSoundBars;
                    const barColor =
                      idx >= 9
                        ? 'bg-emerald-400'
                        : idx >= 4
                          ? 'bg-sky-400'
                          : 'bg-amber-400';
                    return (
                      <div
                        key={idx}
                        className={`rounded-xs transition-colors duration-150 ${
                          lit ? barColor : 'bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Clock Vibration Note */}
              <div className="p-2.5 rounded-lg bg-white/3 border border-white/8 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Đồng hồ báo thức</span>
                  <span
                    className={`font-semibold ${
                      simState.clockRunning ? 'text-emerald-300' : 'text-slate-500'
                    }`}
                  >
                    {simState.clockRunning ? 'Vẫn đang rung chuông' : 'Đang tắt'}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-400 leading-relaxed">
                  {derived.scientificNote}
                </p>
              </div>

              {/* Practical vs Ideal Vacuum Quick Comparison */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-medium text-slate-400">
                  So sánh nhanh mức chân không
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onJumpToPracticalVacuum}
                    className="px-2.5 py-2 text-left rounded-lg border border-white/10 bg-white/4 hover:border-amber-400/40 hover:bg-amber-500/10 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-slate-200">
                      Chân không thực tế
                    </div>
                    <div className="font-mono-tabular text-[10.5px] text-amber-300 mt-0.5">
                      ~5,0 kPa · Rất yếu
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={onJumpToIdealVacuum}
                    className="px-2.5 py-2 text-left rounded-lg border border-white/10 bg-white/4 hover:border-red-400/40 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-slate-200">
                      Chân không lý tưởng
                    </div>
                    <div className="font-mono-tabular text-[10.5px] text-red-300 mt-0.5">
                      0,0 kPa · Tắt hẳn
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Knowledge & Interactive Quiz Tab */
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-white/4 border border-white/10 space-y-2">
              <h2 className="text-xs font-bold text-slate-100">
                KẾT LUẬN THÍ NGHIỆM
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Khi chuông báo thức đặt trong chuông thủy tinh có không khí, ta nghe được âm thanh.
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Khi hút dần không khí ra khỏi chuông, âm thanh nghe được nhỏ dần.
              </p>
              <p className="text-xs font-semibold text-sky-300 leading-relaxed">
                Điều đó chứng tỏ âm thanh cần môi trường vật chất để truyền và không truyền được trong chân không.
              </p>
            </div>

            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-200">
                Câu hỏi tương tác ({correctCount}/{LAB_QUIZ_QUESTIONS.length})
              </h3>
              {answeredCount > 0 && (
                <button
                  type="button"
                  onClick={() => setAnswers({})}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Làm lại
                </button>
              )}
            </div>

            <div className="space-y-3">
              {LAB_QUIZ_QUESTIONS.map((q) => {
                const selected = answers[q.id];
                const isCorrect = selected === q.correctId;

                return (
                  <div
                    key={q.id}
                    className="p-3 rounded-lg border border-white/10 bg-white/3 space-y-2"
                  >
                    <p className="text-xs font-semibold text-slate-100 leading-snug">
                      {q.id}. {q.question}
                    </p>

                    <div className="space-y-1.5">
                      {q.options.map((opt) => {
                        const isPicked = selected === opt.id;
                        const isRightOpt = opt.id === q.correctId;
                        let style =
                          'border-white/10 bg-white/4 text-slate-300 hover:bg-white/8';
                        if (selected) {
                          if (isRightOpt) {
                            style =
                              'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 font-medium';
                          } else if (isPicked) {
                            style = 'border-red-400/40 bg-red-500/15 text-red-200';
                          } else {
                            style = 'border-white/6 bg-transparent text-slate-500';
                          }
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                            }
                            className={`w-full text-left px-2.5 py-1.5 rounded-md border text-[11.5px] leading-relaxed transition-colors cursor-pointer flex items-start gap-2 ${style}`}
                          >
                            <span className="font-mono-tabular font-bold uppercase shrink-0 mt-0.5">
                              {opt.id}.
                            </span>
                            <span className="flex-1">{opt.text}</span>
                            {selected && isRightOpt && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            )}
                            {selected && isPicked && !isRightOpt && (
                              <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selected && (
                      <div
                        className={`p-2 rounded-md text-[11px] leading-relaxed border ${
                          isCorrect
                            ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
                            : 'bg-amber-500/10 border-amber-400/25 text-amber-200'
                        }`}
                      >
                        <span className="font-semibold">
                          {isCorrect ? 'Chính xác: ' : 'Giải thích: '}
                        </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
