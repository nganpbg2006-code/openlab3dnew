import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { QUIZ_QUESTIONS } from '../du-lieu/noi-dung-giao-duc';
import { playClickSound, playQuizFeedbackSound } from '../tien-ich/am-thanh';

interface QuizModalProps {
  open: boolean;
  soundEnabled: boolean;
  onClose: () => void;
}

export function QuizModal({ open, soundEnabled, onClose }: QuizModalProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  if (!open) return null;

  const answeredCount = Object.keys(selectedAnswers).length;
  const totalCount = QUIZ_QUESTIONS.length;
  const correctCount = QUIZ_QUESTIONS.reduce((acc, q) => {
    return acc + (selectedAnswers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);
  const allAnswered = answeredCount === totalCount;

  const handleSelectOption = (questionId: number, optionIdx: number, correctIdx: number) => {
    if (selectedAnswers[questionId] !== undefined) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    playQuizFeedbackSound(soundEnabled, optionIdx === correctIdx);
  };

  const handleReset = () => {
    playClickSound(soundEnabled);
    setSelectedAnswers({});
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-modal-title"
      onClick={onClose}
    >
      <div
        className="study-scroll max-h-[90%] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-[#101929] p-5 text-slate-100 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2
              id="quiz-modal-title"
              className="text-lg font-bold tracking-tight text-white sm:text-xl"
            >
              Câu hỏi kiểm tra nhanh
            </h2>
            <p className="mt-1 text-xs text-slate-400 tabular-nums">
              Đã trả lời {answeredCount}/{totalCount} câu · Đúng {correctCount}/{totalCount}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Làm lại</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ kiểm tra"
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary Banner when all 5 questions are completed */}
        {allAnswered && (
          <div className="mt-4 rounded-lg border border-teal-500/40 bg-teal-950/40 px-4 py-3 text-sm text-teal-100">
            <span className="font-semibold tabular-nums">
              Hoàn thành: {correctCount}/{totalCount} câu trả lời chính xác.
            </span>{' '}
            <span className="text-teal-200/90">
              {correctCount === totalCount
                ? 'Bạn đã nắm vững toàn bộ nội dung SGK về bộ xúc tác xử lí khí thải ô tô.'
                : 'Hãy xem lại phần giải thích bên dưới hoặc quan sát lại mô phỏng 3D rồi thử lại nhé.'}
            </span>
          </div>
        )}

        {/* Question List (All 5 questions from Section 6 of spec) */}
        <div className="mt-5 space-y-5">
          {QUIZ_QUESTIONS.map((q, qIdx) => {
            const chosen = selectedAnswers[q.id];
            const isAnswered = chosen !== undefined;
            const isCorrect = chosen === q.correctIndex;

            return (
              <div
                key={q.id}
                className="rounded-lg border border-slate-800 bg-[#121c2e] p-4"
              >
                <p className="text-sm font-semibold text-white leading-snug">
                  <span className="font-formula text-teal-400 mr-1.5 tabular-nums">
                    Câu {qIdx + 1}.
                  </span>
                  {q.question}
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isThisChosen = chosen === optIdx;
                    const isThisCorrect = optIdx === q.correctIndex;

                    let style =
                      'border-slate-700/80 bg-slate-900/60 text-slate-200 hover:border-slate-500 hover:bg-slate-800/80';

                    if (isAnswered) {
                      if (isThisCorrect) {
                        style =
                          'border-emerald-500/70 bg-emerald-950/50 text-emerald-100';
                      } else if (isThisChosen && !isThisCorrect) {
                        style = 'border-rose-500/70 bg-rose-950/50 text-rose-100';
                      } else {
                        style =
                          'border-slate-800 bg-slate-900/30 text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectOption(q.id, optIdx, q.correctIndex)}
                        className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors sm:text-sm ${style} ${
                          isAnswered ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <span>
                          <span className="font-formula mr-2 text-slate-400">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          {opt}
                        </span>
                        {isAnswered && isThisCorrect && (
                          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                        {isAnswered && isThisChosen && !isThisCorrect && (
                          <X className="h-4 w-4 shrink-0 text-rose-400" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <p
                    className={`mt-3 text-xs leading-relaxed ${
                      isCorrect ? 'text-emerald-300' : 'text-amber-200'
                    }`}
                  >
                    <span className="font-semibold">
                      {isCorrect ? 'Chính xác: ' : 'Giải thích theo SGK: '}
                    </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
          >
            Đặt lại bài làm
          </button>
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
