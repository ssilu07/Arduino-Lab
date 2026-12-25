/** Challenge victory with stars and confetti. */

import { PROJECT_QUIZZES } from '../../data/GamificationData';
import { QUIZ_XP_REWARD } from '../../data/GamificationData';
import {
  Brain, Share2, Star,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function VictoryModal(props: WorkbenchHUDProps) {
  const {
    activeProject,
    challengeCompleteModal,
    onCloseChallengeModal,
    onStartQuizFromVictory,
    onShareCircuit,
  } = props;

  return (
    <>
      {/* ─── CHALLENGE VICTORY 3-STAR MODAL + CONFETTI ───────────────────── */}
      {challengeCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 md:backdrop-blur-sm p-4 safe-top modal-safe-bottom">
          {/* Procedural Confetti Pieces */}
          <div className="fixed inset-0 pointer-events-none overflow-hidden">
            {Array.from({ length: 28 }).map((_, i) => (
              <div
                key={i}
                className="confetti-piece absolute w-2.5 h-4 rounded-sm"
                style={{
                  left: `${(i * 3.7) % 100}%`,
                  top: '-20px',
                  backgroundColor: ['#06b6d4', '#f59e0b', '#22c55e', '#ec4899', '#a855f7'][i % 5],
                  animationDelay: `${(i % 7) * 0.12}s`,
                }}
              />
            ))}
          </div>

          <div role="dialog" aria-modal="true" aria-label={challengeCompleteModal.title} className="glass-panel rounded-3xl p-6 max-w-sm w-full max-h-full overflow-y-auto text-center border-amber-400/50 shadow-2xl space-y-4 relative">
            <div className="flex justify-center gap-2">
              {[1, 2, 3].map((s) => {
                const earned = s <= challengeCompleteModal.stars;
                return (
                  <Star
                    key={s}
                    className={`w-10 h-10 transition-all ${
                      earned
                        ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_12px_rgba(245,158,11,0.8)]'
                        : 'text-slate-700 fill-slate-800/50'
                    }`}
                  />
                );
              })}
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white">
                {challengeCompleteModal.stars === 3 ? t('Challenge Mastered!') : t('Challenge Complete ({0}/3 ★)', challengeCompleteModal.stars)}
              </h2>
              <p className="text-sm text-cyan-200 mt-1">{t(challengeCompleteModal.title)}</p>
              <p className="text-xs text-slate-400 mt-2">{t('Your 3D circuit wiring and Arduino code passed all engineering checks!')}</p>
            </div>
            <div className="flex flex-col gap-2">
              {!activeProject.isSandbox && PROJECT_QUIZZES[activeProject.id] && (
                <button
                  onClick={onStartQuizFromVictory}
                  data-testid="victory-quiz-cta"
                  className="btn-3d btn-3d-cyan w-full py-2.5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Brain className="w-4 h-4" />{t('Take 2-Question Quiz (+{0} XP)', QUIZ_XP_REWARD)}
                </button>
              )}
              <button
                onClick={() => {
                  onCloseChallengeModal();
                  onShareCircuit();
                }}
                className="btn-3d btn-3d-amber w-full py-2.5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />{t('Share Victory Card')}</button>
              <button
                onClick={onCloseChallengeModal}
                className="btn-3d btn-3d-teal w-full py-2.5 rounded-xl font-display font-bold text-sm"
              >{t('Keep Experimenting')}</button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
