/**
 * MicroQuizCard.tsx
 * Interactive 2-question electronics & Arduino comprehension check per project.
 * Features:
 * - Instant green/red feedback + sound/haptics + 1-line "Why?" explanation
 * - One-time +25 XP reward per project (tracked via localStorage)
 * - Triggers "Concept Ace" badge on 2/2 score
 * - Embeddable in Learn tab or standalone modal from Challenge Victory
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react';
import {
  PROJECT_QUIZZES,
  QUIZ_XP_REWARD,
  QuizScoreRecord,
} from '../data/GamificationData';
import { audioSynth } from '../engine/AudioSynth';
import { NativeBridge } from '../utils/NativeBridge';

interface MicroQuizCardProps {
  projectId: string;
  projectTitle: string;
  savedScore?: QuizScoreRecord;
  onCompleteQuiz: (projectId: string, score: number, total: number) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const MicroQuizCard: React.FC<MicroQuizCardProps> = ({
  projectId,
  projectTitle,
  savedScore,
  onCompleteQuiz,
}) => {
  const questions = PROJECT_QUIZZES[projectId];
  const [qIndex, setQIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);
  const [xpAwardedThisRun, setXpAwardedThisRun] = useState<boolean>(false);

  // Reset quiz progress whenever the user switches projects
  useEffect(() => {
    setQIndex(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
    setXpAwardedThisRun(false);
  }, [projectId]);

  if (!questions || questions.length === 0) return null;

  const total = questions.length;
  const currentQ = questions[qIndex] ?? questions[0];
  const alreadyAced = Boolean(savedScore && savedScore.bestScore >= total);
  const alreadyClaimedXp = Boolean(savedScore?.xpAwarded);

  const handleSelectOption = (optionIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === currentQ.correctIndex;
    if (isCorrect) {
      setScore((s) => s + 1);
      audioSynth.playGhostMatchChime();
      NativeBridge.hapticLight();
    } else {
      audioSynth.playButtonClick(false);
      NativeBridge.hapticMedium();
    }
  };

  const handleNext = () => {
    NativeBridge.hapticLight();
    if (qIndex < total - 1) {
      setQIndex((i) => i + 1);
      setSelectedOption(null);
      return;
    }

    const finalScore = score;
    const willAwardXp = !alreadyClaimedXp && finalScore > 0;
    setXpAwardedThisRun(willAwardXp);
    setFinished(true);
    if (finalScore === total) {
      audioSynth.playSuccessChime();
      NativeBridge.hapticHeavy();
    }
    onCompleteQuiz(projectId, finalScore, total);
  };

  const handleRetry = () => {
    audioSynth.playButtonClick(true);
    NativeBridge.hapticLight();
    setQIndex(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
    setXpAwardedThisRun(false);
  };

  return (
    <div
      data-testid="micro-quiz-card"
      className="rounded-2xl bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-teal-950/50 border border-cyan-500/35 p-3 space-y-2.5 shadow-lg"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
            <Brain className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-xs text-cyan-200 truncate">
              Quick Concept Check · +{QUIZ_XP_REWARD} XP
            </div>
            <div className="text-[10px] text-slate-400 truncate">{projectTitle}</div>
          </div>
        </div>

        {alreadyAced ? (
          <span
            data-testid="quiz-aced-pill"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 text-[10px] font-bold shrink-0"
          >
            <CheckCircle2 className="w-3 h-3" />
            Aced {total}/{total}
          </span>
        ) : savedScore ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold shrink-0">
            Best {savedScore.bestScore}/{savedScore.total}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] font-mono-code font-bold shrink-0">
            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
            +{QUIZ_XP_REWARD} XP
          </span>
        )}
      </div>

      {/* Body: Question Flow vs Summary */}
      {!finished ? (
        <div className="space-y-2.5">
          {/* Progress dots */}
          <div className="flex items-center justify-between text-[10px] font-mono-code text-slate-400">
            <span>
              Question {qIndex + 1} of {total}
            </span>
            <div className="flex items-center gap-1">
              {questions.map((q, idx) => (
                <span
                  key={q.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === qIndex
                      ? 'w-5 bg-cyan-400'
                      : idx < qIndex
                      ? 'w-2.5 bg-emerald-400'
                      : 'w-2.5 bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Question Text */}
          <p className="text-xs font-semibold text-white leading-snug">{currentQ.question}</p>

          {/* 4 Options */}
          <div className="space-y-1.5">
            {currentQ.options.map((option, idx) => {
              const answered = selectedOption !== null;
              const isSelected = selectedOption === idx;
              const isCorrect = idx === currentQ.correctIndex;

              let btnClass =
                'bg-slate-950/75 hover:bg-slate-800/85 border-slate-700/80 text-slate-200 hover:border-cyan-400/50';
              if (answered) {
                if (isCorrect) {
                  btnClass =
                    'bg-emerald-500/20 border-emerald-400/70 text-emerald-100 shadow-sm shadow-emerald-500/20';
                } else if (isSelected && !isCorrect) {
                  btnClass = 'bg-rose-500/20 border-rose-400/70 text-rose-100';
                } else {
                  btnClass = 'bg-slate-950/50 border-slate-800/70 text-slate-500 opacity-70';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  data-testid={`quiz-option-${idx}`}
                  data-correct={isCorrect ? 'true' : 'false'}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full text-left px-2.5 py-2 rounded-xl border text-[11px] leading-snug transition-all flex items-start gap-2 ${btnClass} ${
                    !answered ? 'active:scale-[0.99]' : ''
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md font-mono-code font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 border ${
                      answered && isCorrect
                        ? 'bg-emerald-500/30 border-emerald-400/60 text-emerald-200'
                        : answered && isSelected && !isCorrect
                        ? 'bg-rose-500/30 border-rose-400/60 text-rose-200'
                        : 'bg-slate-900 border-slate-700 text-cyan-300'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="flex-1">{option}</span>
                  {answered && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  {answered && isSelected && !isCorrect && (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant 1-line "Why?" Explanation + Next CTA */}
          {selectedOption !== null && (
            <div className="space-y-2 pt-0.5">
              <div
                data-testid="quiz-explanation"
                className={`rounded-xl px-3 py-2 border text-[11px] leading-snug ${
                  selectedOption === currentQ.correctIndex
                    ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-100'
                    : 'bg-amber-950/60 border-amber-500/45 text-amber-100'
                }`}
              >
                <span className="font-display font-bold uppercase tracking-wide text-[10px] mr-1.5 text-cyan-300">
                  Why?
                </span>
                {currentQ.explanation}
              </div>

              <button
                type="button"
                data-testid="quiz-next-btn"
                onClick={handleNext}
                className="btn-3d btn-3d-teal w-full py-1.5 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <span>{qIndex < total - 1 ? 'Next Question' : 'Finish Quiz'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Summary Screen */
        <div
          data-testid="quiz-summary"
          className="rounded-xl bg-slate-950/75 border border-slate-800 p-3 text-center space-y-2.5"
        >
          <div className="flex items-center justify-center gap-2">
            {score === total ? (
              <Sparkles className="w-5 h-5 text-amber-400" />
            ) : (
              <Brain className="w-5 h-5 text-cyan-400" />
            )}
            <span className="font-display font-bold text-base text-white">
              Score: {score}/{total}
            </span>
          </div>

          <p className="text-[11px] text-slate-300 leading-snug">
            {score === total
              ? 'Spot on! You mastered the core electronics & Arduino concepts for this build.'
              : score > 0
              ? 'Nice work! Review the explanations and retry for a perfect 2/2 to unlock Concept Ace.'
              : 'Good warm-up! Read the Learn Guide below and try again.'}
          </p>

          {xpAwardedThisRun ? (
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 font-display font-bold text-[11px]">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              +{QUIZ_XP_REWARD} XP Earned!
            </div>
          ) : alreadyClaimedXp ? (
            <div className="text-[10px] text-slate-400 font-mono-code">
              +{QUIZ_XP_REWARD} XP already claimed for this project
            </div>
          ) : null}

          <button
            type="button"
            data-testid="quiz-retry-btn"
            onClick={handleRetry}
            className={`btn-3d w-full py-1.5 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 ${
              score < total ? 'btn-3d-amber' : 'btn-3d-slate'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{score < total ? 'Retry Quiz' : 'Practice Again'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
