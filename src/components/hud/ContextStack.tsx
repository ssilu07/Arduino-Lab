/** Alerts and contextual cards on the left edge. */

import {
  X, Zap,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { RoverCard } from './RoverCard';
import { SelectionCards } from './SelectionCards';
import { StageCard } from './StageCard';
import { t } from '../../i18n';

export function ContextStack(props: WorkbenchHUDProps) {
  const {
    challengeMode,
    alerts,
    onDismissAlert,
  } = props;

  return (
    <>
      {/* ─── FLOATING ALERTS & CONTEXTUAL CHIPS (Unified Non-Overlapping Stack on Mobile) ─── */}
      <div
        className={`fixed left-2.5 right-2.5 sm:right-auto z-40 flex flex-col gap-1.5 sm:max-w-[260px] pointer-events-none overflow-y-auto ${
          challengeMode
            ? 'top-[calc(132px+var(--safe-top,env(safe-area-inset-top,0px)))] max-h-[calc(100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-var(--dock-safe-bottom,0px)-248px)]'
            : 'top-[calc(62px+var(--safe-top,env(safe-area-inset-top,0px)))] max-h-[calc(100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-var(--dock-safe-bottom,0px)-178px)]'
        }`}
      >
        {/* Alerts Stack (Compact on Mobile, sits cleanly above contextual cards so nothing is occluded) */}
        {alerts.map((a) => (
          <div
            key={a.id}
            role={a.severity === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto glass-panel rounded-xl px-2.5 py-1.5 text-[11px] shadow-xl border flex items-start gap-2 max-w-[355px] sm:max-w-xs ${
              a.severity === 'error'
                ? 'border-rose-500/60 bg-rose-950/90 text-rose-100'
                : a.severity === 'success'
                ? 'border-emerald-500/60 bg-emerald-950/90 text-emerald-100'
                : a.severity === 'warning'
                ? 'border-amber-500/60 bg-amber-950/90 text-amber-100'
                : 'border-cyan-500/50 bg-slate-900/95 text-slate-100'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0 mt-0.5 text-current" />
            <div className="flex-1 min-w-0">
              <div className="font-bold leading-tight">{t(a.title)}</div>
              <div className="text-[10px] opacity-85 leading-snug line-clamp-2">{t(a.message)}</div>
            </div>
            <button aria-label={t('Dismiss message')} onClick={() => onDismissAlert(a.id)} className="opacity-70 hover:opacity-100 shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        <div className="flex flex-col gap-2 max-w-[240px]">
        <StageCard {...props} />
        <RoverCard {...props} />
        <SelectionCards {...props} />
        </div>
      </div>

    </>
  );
}
