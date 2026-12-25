/** Reaction time game controls and scores. */

import {
  Share2,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function ReactionGameCard(props: WorkbenchHUDProps) {
  const {
    onReactionSmash,
    onShareScore,
    reactionBestMs = null,
    reactionLastMs = null,
    reactionPhase = 'READY',
    reactionIsNewBest = false,
  } = props;
  const phasePill =
    reactionPhase === 'GO'
      ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-200 animate-pulse'
      : reactionPhase === 'WAIT'
        ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
        : reactionPhase === 'FOUL'
          ? 'bg-red-600/30 border-red-400/80 text-red-200'
          : reactionPhase === 'RESULT'
            ? reactionIsNewBest
              ? 'bg-cyan-500/25 border-cyan-300/80 text-cyan-200'
              : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
            : 'bg-slate-800/90 border-slate-600/70 text-slate-300';

  const phaseLabel =
    reactionPhase === 'WAIT'
      ? 'WAIT...'
      : reactionPhase === 'GO'
        ? 'GO!'
        : reactionPhase === 'FOUL'
          ? 'FOUL!'
          : reactionPhase === 'RESULT'
            ? reactionIsNewBest
              ? 'NEW BEST!'
              : 'NICE!'
            : 'READY';

  const scoreRef = reactionLastMs;
  const tier =
    scoreRef === null
      ? null
      : scoreRef < 180
        ? 'GODLIKE'
        : scoreRef < 250
          ? 'PRO'
          : scoreRef < 350
            ? 'FAST'
            : 'KEEP TRYING';

  return (
      <div className="space-y-2 pt-1" data-testid="reaction-hud-card">
        <div className="flex items-center justify-between gap-2">
          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold tracking-wider uppercase ${phasePill}`}>
            {t(phaseLabel)}
          </span>
          {tier && (
            <span className="text-[10px] font-mono-code font-bold text-amber-300">
              {t(tier)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 font-mono-code">
          <div className="rounded-lg bg-slate-950/75 border border-slate-700/70 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400 uppercase tracking-wider">{t('Last Time')}</div>
            <div className={`text-sm font-black ${reactionPhase === 'RESULT' && reactionIsNewBest ? 'text-cyan-300' : 'text-emerald-300'}`} data-testid="reaction-last-ms">
              {reactionLastMs !== null ? `${reactionLastMs} ms` : '-- ms'}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/75 border border-slate-700/70 px-2.5 py-1.5">
            <div className="text-[9px] text-slate-400 uppercase tracking-wider">{t('Best')}</div>
            <div className="text-sm font-black text-sky-300" data-testid="reaction-best-ms">
              {reactionBestMs !== null ? `${reactionBestMs} ms` : '-- ms'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onPointerDown={() => onReactionSmash?.(true)}
          onPointerUp={() => onReactionSmash?.(false)}
          onPointerLeave={() => onReactionSmash?.(false)}
          onPointerCancel={() => onReactionSmash?.(false)}
          className={`w-full py-2.5 rounded-xl font-black text-xs tracking-wider uppercase border transition-all active:scale-95 select-none shadow-lg ${
            reactionPhase === 'GO'
              ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-slate-950 shadow-emerald-500/40'
              : reactionPhase === 'WAIT'
                ? 'bg-rose-950/80 border-rose-500/60 text-rose-200'
                : 'bg-cyan-600 hover:bg-cyan-500 border-cyan-300/70 text-white shadow-cyan-500/25'
          }`}
          data-testid="reaction-smash-btn"
        >
          {reactionPhase === 'GO' ? t('⚡ SMASH NOW!') : t('SMASH! (Space)')}
        </button>

        {onShareScore && (
          <button
            type="button"
            onClick={onShareScore}
            className="w-full py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/80 text-cyan-200 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
            data-testid="reaction-share-btn"
          >
            <Share2 className="w-3.5 h-3.5" />{t('Share Score')}</button>
        )}
      </div>
  );
}
