/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Language } from '../kieu-du-lieu/mo-phong';
import { translations, misconceptionsData, quizQuestionsData } from '../du-lieu/ban-dich';
import { CheckCircle2, XCircle, HelpCircle, BookOpen, RotateCcw, AlertTriangle, ShieldCheck } from 'lucide-react';

interface MisconceptionsAndQuizProps {
  language: Language;
  activeSubTab: 'misconceptions' | 'quiz';
  setActiveSubTab: (tab: 'misconceptions' | 'quiz') => void;
}

export const MisconceptionsAndQuiz: React.FC<MisconceptionsAndQuizProps> = ({
  language,
  activeSubTab,
  setActiveSubTab,
}) => {
  const t = translations[language];
  const misconceptions = misconceptionsData[language];
  const questions = quizQuestionsData[language];

  // Quiz state
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [showResults, setShowResults] = useState(false);

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (showResults) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q) => {
      if (selectedAnswers[q.id] === q.correctIndex) {
        score++;
      }
    });
    return score;
  };

  const handleResetQuiz = () => {
    setSelectedAnswers({});
    setShowResults(false);
  };

  const score = calculateScore();

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      {/* Sub-tab Navigation */}
      <div className="flex items-center gap-2 p-1 bg-slate-900 rounded-xl border border-slate-800 w-fit self-center">
        <button
          onClick={() => setActiveSubTab('misconceptions')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 ${
            activeSubTab === 'misconceptions'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>{t.tab_misconceptions}</span>
        </button>
        <button
          onClick={() => setActiveSubTab('quiz')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 ${
            activeSubTab === 'quiz'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>{t.tab_quiz}</span>
        </button>
      </div>

      {/* 1. MISCONCEPTIONS VIEW */}
      {activeSubTab === 'misconceptions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {misconceptions.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between gap-4 transition-all hover:border-slate-700 shadow-md"
            >
              <div className="flex flex-col gap-2.5">
                {/* Myth Tag */}
                <div className="flex items-start gap-2.5">
                  <div className="p-1 rounded bg-rose-950/70 text-rose-400 border border-rose-800/60 shrink-0 mt-0.5">
                    <XCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider block mb-0.5">
                      Hiểu lầm thường gặp
                    </span>
                    <h3 className="text-sm font-semibold text-slate-200 leading-snug">
                      "{item.myth}"
                    </h3>
                  </div>
                </div>

                {/* Fact Box */}
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-200 font-medium leading-relaxed">
                    {item.fact}
                  </div>
                </div>

                {/* Detailed Scientific Rationale */}
                <p className="text-xs text-slate-400 leading-relaxed pl-1">
                  {item.detail}
                </p>
              </div>

              {/* Actionable recommendation */}
              <div className="pt-3 border-t border-slate-800/60 text-[11px] text-amber-300/90 flex items-center gap-1.5 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{item.recommendation}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. INTERACTIVE QUIZ VIEW */}
      {activeSubTab === 'quiz' && (
        <div className="flex flex-col gap-6">
          {/* Header & Score Bar */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">{t.quiz_title}</h2>
              <p className="text-xs text-slate-400">
                Trả lời 5 câu hỏi để củng cố kiến thức bóng tối và chuyển động thiên thể.
              </p>
            </div>

            {showResults ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">{t.quiz_score}</span>
                  <span className="text-xl font-bold text-amber-400 tabular-nums">
                    {score} / {questions.length}
                  </span>
                </div>
                <button
                  onClick={handleResetQuiz}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.quiz_restart}</span>
                </button>
              </div>
            ) : (
              <button
                disabled={Object.keys(selectedAnswers).length < questions.length}
                onClick={() => setShowResults(true)}
                className={`px-5 py-2.5 text-xs font-semibold rounded-xl transition-all shadow-md ${
                  Object.keys(selectedAnswers).length === questions.length
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                }`}
              >
                Nộp bài & Xem kết quả ({Object.keys(selectedAnswers).length}/{questions.length})
              </button>
            )}
          </div>

          {/* Question List */}
          <div className="flex flex-col gap-4">
            {questions.map((q, qIndex) => {
              const selected = selectedAnswers[q.id];
              const isAnswered = selected !== undefined;
              const isCorrect = isAnswered && selected === q.correctIndex;

              return (
                <div
                  key={q.id}
                  className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col gap-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {qIndex + 1}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      {q.question}
                    </h3>
                  </div>

                  {/* Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-9">
                    {q.options.map((opt, optIndex) => {
                      const isChosen = selected === optIndex;
                      let optionStyle =
                        'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/40';

                      if (showResults) {
                        if (optIndex === q.correctIndex) {
                          optionStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-medium';
                        } else if (isChosen && optIndex !== q.correctIndex) {
                          optionStyle = 'bg-rose-950/60 border-rose-500 text-rose-300';
                        } else {
                          optionStyle = 'bg-slate-950/40 border-slate-900 text-slate-500 opacity-60';
                        }
                      } else if (isChosen) {
                        optionStyle =
                          'bg-amber-500/20 border-amber-500 text-amber-200 font-medium shadow-sm';
                      }

                      return (
                        <button
                          key={optIndex}
                          disabled={showResults}
                          onClick={() => handleSelectOption(q.id, optIndex)}
                          className={`p-3 text-left text-xs rounded-xl border transition-all flex items-start gap-2.5 ${optionStyle}`}
                        >
                          <span className="w-4 h-4 rounded-full border border-current flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                            {String.fromCharCode(65 + optIndex)}
                          </span>
                          <span className="leading-relaxed">{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Scientific Explanation & SGK Reference after submitting */}
                  {showResults && (
                    <div
                      className={`ml-9 p-3.5 rounded-xl border text-xs flex flex-col gap-2 ${
                        isCorrect
                          ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-200'
                          : 'bg-rose-950/40 border-rose-800/60 text-rose-200'
                      }`}
                    >
                      <div className="font-semibold flex items-center gap-1.5">
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            <span>{t.quiz_correct}</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 text-rose-400" />
                            <span>{t.quiz_wrong}</span>
                          </>
                        )}
                      </div>
                      <p className="text-slate-300 leading-relaxed">{q.explanation}</p>
                      <div className="pt-2 border-t border-slate-800/60 text-[11px] text-slate-400 flex items-center gap-1.5 font-medium">
                        <BookOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>
                          {t.sgk_ref_label}: {q.sgkReference}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
