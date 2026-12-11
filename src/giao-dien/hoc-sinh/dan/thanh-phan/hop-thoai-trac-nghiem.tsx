import { useState } from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, Play, RotateCcw, X } from 'lucide-react';
import {
  evaluateQuizAnswer,
  QUIZ_HINT_CHIPS,
  QuizEvaluationResult,
  STANDARD_SGK_ANSWER,
} from '../du-lieu/dan-ghi-ta';

interface QuizModalProps {
  open: boolean;
  onClose: () => void;
  onReplayCompare: () => void;
  isComparing: boolean;
}

export function QuizModal({
  open,
  onClose,
  onReplayCompare,
  isComparing,
}: QuizModalProps) {
  const [choice, setChoice] = useState<'different' | 'same' | null>(null);
  const [explanation, setExplanation] = useState('');
  const [result, setResult] = useState<QuizEvaluationResult | null>(null);

  if (!open) return null;

  const handleAppendHint = (phrase: string) => {
    setExplanation((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return phrase;
      if (trimmed.toLowerCase().includes(phrase.toLowerCase())) return prev;
      const endsWithPunct = /[.,;!?]$/.test(trimmed);
      return `${trimmed}${endsWithPunct ? ' ' : ', '}${phrase}`;
    });
  };

  const handleCheck = () => {
    setResult(evaluateQuizAnswer(choice, explanation));
  };

  const handleReset = () => {
    setChoice(null);
    setExplanation('');
    setResult(null);
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90%] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-xs font-semibold text-amber-700">
              Câu hỏi SGK KHTN 7 · Bài 13
            </p>
            <h2
              id="quiz-modal-title"
              className="mt-1 text-lg font-bold leading-snug text-slate-900"
              style={{ textWrap: 'balance' }}
            >
              Âm phát ra từ dây số 1 và dây số 6 của cây đàn ghita có gì khác nhau?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
            aria-label="Đóng hộp thoại ô đố"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 px-6 py-5">
          {/* Quick audio replay helper */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/80">
            <span className="text-xs font-medium text-slate-600">
              Cần nghe lại để so sánh độ cao giữa dây 6 (82 Hz) và dây 1 (330 Hz)?
            </span>
            <button
              type="button"
              onClick={onReplayCompare}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold whitespace-nowrap text-slate-800 shadow-xs ring-1 ring-slate-300 transition-colors hover:bg-slate-100"
            >
              <Play className="h-3.5 w-3.5 fill-current text-amber-700" />
              <span>{isComparing ? 'Đang phát...' : 'Nghe lại Dây 6 & 1'}</span>
            </button>
          </div>

          {/* Part 1: Quick Choice */}
          <div>
            <p className="text-sm font-semibold text-slate-900">
              1. Âm phát ra từ dây số 1 và dây số 6 có khác nhau không?
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setChoice('different')}
                className={`flex h-11 items-center justify-center rounded-xl border text-sm font-semibold transition-colors ${
                  choice === 'different'
                    ? 'border-amber-700 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                Có khác nhau
              </button>
              <button
                type="button"
                onClick={() => setChoice('same')}
                className={`flex h-11 items-center justify-center rounded-xl border text-sm font-semibold transition-colors ${
                  choice === 'same'
                    ? 'border-amber-700 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                Không khác nhau
              </button>
            </div>
          </div>

          {/* Part 2: Free Explanation + Hint Chips */}
          <div>
            <label htmlFor="quiz-explanation" className="block text-sm font-semibold text-slate-900">
              2. Giải thích vì sao âm thanh giữa các dây đàn lại khác nhau:
            </label>
            <textarea
              id="quiz-explanation"
              rows={3}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Nhập lý do vì sao âm thanh giữa các dây đàn lại khác nhau (gợi ý: độ dày dây, tần số dao động, độ cao âm)..."
              className="mt-2 w-full select-text rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20 focus:outline-none"
            />

            {/* Quick Hint Insert Buttons */}
            <div className="mt-2.5">
              <p className="text-xs font-medium text-slate-500">
                Thẻ gợi ý nhanh (bấm để thêm vào câu trả lời):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {QUIZ_HINT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleAppendHint(chip)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Evaluation Result & Standard SGK Answer */}
          {result && (
            <div
              className={`rounded-xl border p-4 ${
                result.status === 'correct'
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : result.status === 'partial'
                    ? 'border-amber-200 bg-amber-50/70'
                    : 'border-rose-200 bg-rose-50/70'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {result.status === 'correct' ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                ) : result.status === 'partial' ? (
                  <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                ) : (
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3
                      className={`text-sm font-bold ${
                        result.status === 'correct'
                          ? 'text-emerald-900'
                          : result.status === 'partial'
                            ? 'text-amber-900'
                            : 'text-rose-900'
                      }`}
                    >
                      {result.title}
                    </h3>
                    <span className="text-xs text-slate-600">
                      Độ dày dây: {result.matchedConcepts.size ? 'Đạt' : 'Chưa nêu'} · Tần số:{' '}
                      {result.matchedConcepts.frequency ? 'Đạt' : 'Chưa nêu'} · Độ cao:{' '}
                      {result.matchedConcepts.pitch ? 'Đạt' : 'Chưa nêu'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{result.feedback}</p>

                  {/* Standard Concise SGK Solution */}
                  <div className="mt-3 border-t border-slate-200/90 pt-3">
                    <p className="text-xs font-bold text-slate-900">Lời giải chuẩn SGK KHTN 7:</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-800">
                      {STANDARD_SGK_ANSWER}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Làm lại</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleCheck}
              disabled={choice === null}
              className="inline-flex h-10 items-center rounded-xl bg-amber-700 px-5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              Kiểm tra đáp án
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
