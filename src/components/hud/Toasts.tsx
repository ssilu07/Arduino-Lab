/** XP and badge toasts plus the magnified pin tooltip. */

import React from 'react';
import {
  Star, Trophy,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

export function Toasts(props: WorkbenchHUDProps) {
  const {
    xpToast,
    badgeToast,
    hoverPin,
  } = props;
  // Adjust hoverPin coordinates when inside the desktop 9:16 phone frame viewport
  const adjustedHoverPin = React.useMemo(() => {
    if (!hoverPin) return null;
    const host = typeof document !== 'undefined' ? document.getElementById('mobile-frame-viewport') : null;
    if (!host) return hoverPin;
    const hr = host.getBoundingClientRect();
    return {
      label: hoverPin.label,
      hint: hoverPin.hint,
      x: Math.max(8, Math.min(hr.width - 150, hoverPin.x - hr.left)),
      y: Math.max(40, Math.min(hr.height - 52, hoverPin.y - hr.top)),
    };
  }, [hoverPin]);

  return (
    <>
      {/* ─── FLOATING +XP / CIRCUIT WORKING TOAST ────────────────────────── */}
      {xpToast && !badgeToast && (
        <div
          key={xpToast.id}
          className="fixed top-24 left-1/2 z-50 pointer-events-none animate-float-xp"
        >
          <div className="px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-teal-300 text-slate-950 font-display font-bold text-xs tracking-wide shadow-[0_0_24px_rgba(251,191,36,0.65)] border border-white/50 flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 fill-slate-950" />
            <span>{xpToast.text}</span>
          </div>
        </div>
      )}

      {/* ─── ACHIEVEMENT BADGE UNLOCKED BANNER ───────────────────────────── */}
      {badgeToast && (
        <div
          key={badgeToast.id}
          data-testid="badge-unlocked-toast"
          className="fixed top-[calc(64px+var(--safe-top,env(safe-area-inset-top,0px)))] left-1/2 -translate-x-1/2 z-50 pointer-events-none w-[calc(100%-24px)] max-w-xs"
        >
          <div className="glass-panel rounded-2xl px-3.5 py-2.5 border-amber-400/75 bg-gradient-to-r from-slate-950/95 via-amber-950/75 to-slate-950/95 shadow-[0_0_32px_rgba(245,158,11,0.45)] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center shrink-0 shadow-md shadow-amber-500/40">
              <Trophy className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-display font-bold uppercase tracking-wider text-amber-300">{t('Badge Unlocked!')}</div>
              <div className="text-xs font-bold text-white truncate">
                {t(badgeToast.title)}{' '}
                <span className="font-mono-code text-emerald-300">(+{badgeToast.xpReward} XP)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── FLOATING MAGNIFIED PIN TOOLTIP ──────────────────────────────── */}
      {adjustedHoverPin && (
        <div
          className="fixed z-40 pointer-events-none px-2.5 py-1 rounded-xl bg-slate-950/95 border-2 border-cyan-400 text-cyan-100 font-mono-code text-xs font-extrabold shadow-[0_0_18px_rgba(6,182,212,0.55)]"
          style={{ left: adjustedHoverPin.x + 12, top: adjustedHoverPin.y - (adjustedHoverPin.hint ? 48 : 34) }}
        >
          <div>{adjustedHoverPin.label}</div>
          {adjustedHoverPin.hint && (
            <div className="text-[10px] font-sans font-semibold text-amber-300 leading-tight mt-0.5">
              {adjustedHoverPin.hint}
            </div>
          )}
        </div>
      )}

    </>
  );
}
