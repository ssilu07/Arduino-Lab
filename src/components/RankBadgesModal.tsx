/**
 * RankBadgesModal.tsx
 * Engineer Profile, Rank Progression & Unlockable Achievement Badges modal for ArduinoLab 3D.
 * Styled in the app's Cyber-Dark Glassmorphic aesthetic (glass-panel, btn-3d, font-display, font-mono-code).
 */

import React, { useEffect, useMemo } from 'react';
import {
  Activity,
  Award,
  Brain,
  Cable,
  CheckCircle2,
  Flame,
  Globe,
  Lock,
  Power,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENT_BADGES,
  BadgeIconName,
  ENGINEER_RANKS,
  getRankProgress,
} from '../data/GamificationData';
import { audioSynth } from '../engine/AudioSynth';
import { NativeBridge } from '../utils/NativeBridge';

interface RankBadgesModalProps {
  open: boolean;
  onClose: () => void;
  xpTotal: number;
  unlockedBadgeIds: string[];
  completedChallengesCount: number;
  totalProjectsCount: number;
  quizzesPassedCount: number;
  totalQuizzesCount: number;
}

function renderBadgeIcon(iconName: BadgeIconName, className: string) {
  switch (iconName) {
    case 'power':
      return <Power className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'cable':
      return <Cable className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
  }
}

export const RankBadgesModal: React.FC<RankBadgesModalProps> = ({
  open,
  onClose,
  xpTotal,
  unlockedBadgeIds,
  completedChallengesCount,
  totalProjectsCount,
  quizzesPassedCount,
  totalQuizzesCount,
}) => {
  const rankProgress = useMemo(() => getRankProgress(xpTotal), [xpTotal]);
  const unlockedSet = useMemo(() => new Set(unlockedBadgeIds), [unlockedBadgeIds]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        audioSynth.playButtonClick(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const unlockedCount = ACHIEVEMENT_BADGES.filter((b) => unlockedSet.has(b.id)).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:backdrop-blur-sm p-2.5 sm:p-4 safe-top modal-safe-bottom"
      onClick={() => {
        audioSynth.playButtonClick(false);
        NativeBridge.hapticLight();
        onClose();
      }}
      data-testid="rank-badges-modal"
    >
      <div
        className="glass-panel rounded-3xl w-full max-w-lg max-h-full flex flex-col overflow-hidden border-cyan-400/45 shadow-[0_0_60px_rgba(6,182,212,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-4 py-3.5 border-b border-slate-800/80 bg-slate-950/70 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 via-yellow-300 to-teal-300 flex items-center justify-center text-slate-950 shrink-0 shadow-lg"
              style={{ boxShadow: `0 0 22px ${rankProgress.current.glowColor}` }}
            >
              <Award className="w-5 h-5 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Engineer Profile
              </div>
              <h2 className="font-display font-bold text-base text-white truncate leading-tight">
                Ranks &amp; Achievements
              </h2>
            </div>
          </div>

          <button
            onClick={() => {
              audioSynth.playButtonClick(false);
              NativeBridge.hapticLight();
              onClose();
            }}
            className="btn-3d btn-3d-slate p-1.5 rounded-xl shrink-0"
            aria-label="Close Ranks & Badges"
            data-testid="close-rank-badges-modal"
          >
            <X className="w-4 h-4 text-slate-300" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
          {/* Current Engineer Rank Card */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-cyan-950/60 border border-cyan-500/35 p-3.5 space-y-3 shadow-inner">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-display font-bold border ${rankProgress.current.badgeClasses}`}
                  >
                    LV. {rankProgress.level}
                  </span>
                  <span className="font-display font-bold text-base sm:text-lg text-white truncate">
                    {rankProgress.current.title}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {rankProgress.next
                    ? `${rankProgress.xpToNext} XP to ${rankProgress.next.title} (Lv. ${rankProgress.next.level})`
                    : 'Maximum Engineer Rank unlocked — true Arduino Master!'}
                </p>
              </div>

              <div className="text-right shrink-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-mono-code font-bold text-xs">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span data-testid="modal-xp-total">{xpTotal} XP</span>
                </div>
              </div>
            </div>

            {/* Animated XP Progress Bar */}
            <div className="space-y-1">
              <div className="w-full h-2.5 rounded-full bg-slate-950/90 border border-slate-800 overflow-hidden p-[1px]">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${rankProgress.current.barGradient} transition-all duration-700 ease-out`}
                  style={{ width: `${Math.max(4, rankProgress.progressPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono-code text-slate-400">
                <span>{rankProgress.current.minXp} XP</span>
                <span className="text-cyan-300 font-bold">{rankProgress.progressPct}%</span>
                <span>{rankProgress.next ? `${rankProgress.next.minXp} XP` : 'MAX'}</span>
              </div>
            </div>

            {/* Mini 6-Rank Ladder */}
            <div className="grid grid-cols-6 gap-1 pt-1">
              {ENGINEER_RANKS.map((r) => {
                const reached = xpTotal >= r.minXp;
                const isCurrent = r.level === rankProgress.level;
                return (
                  <div
                    key={r.level}
                    title={`Lv.${r.level} ${r.title} (${r.minXp} XP)`}
                    className={`rounded-lg px-1 py-1 text-center border transition-all ${
                      isCurrent
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                        : reached
                        ? 'bg-teal-500/15 border-teal-500/35 text-teal-300'
                        : 'bg-slate-950/60 border-slate-800/80 text-slate-600'
                    }`}
                  >
                    <div className="font-display font-bold text-[10px] leading-none">L{r.level}</div>
                    <div className="font-mono-code text-[8px] mt-0.5 truncate">{r.minXp}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Stats Strip */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-900/85 border border-slate-800/90 px-2.5 py-2 text-center">
              <div className="text-[10px] text-slate-400 font-semibold">Challenges</div>
              <div className="font-mono-code font-bold text-sm text-amber-300 mt-0.5">
                {completedChallengesCount}/{totalProjectsCount}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/85 border border-slate-800/90 px-2.5 py-2 text-center">
              <div className="text-[10px] text-slate-400 font-semibold">Quizzes Passed</div>
              <div className="font-mono-code font-bold text-sm text-cyan-300 mt-0.5">
                {quizzesPassedCount}/{totalQuizzesCount}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/85 border border-slate-800/90 px-2.5 py-2 text-center">
              <div className="text-[10px] text-slate-400 font-semibold">Badges</div>
              <div className="font-mono-code font-bold text-sm text-emerald-300 mt-0.5" data-testid="modal-badges-count">
                {unlockedCount}/{ACHIEVEMENT_BADGES.length}
              </div>
            </div>
          </div>

          {/* Achievement Badges Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-display font-bold uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>Lab Achievement Badges</span>
              </h3>
              <span className="text-[10px] font-mono-code text-slate-400">
                {unlockedCount} of {ACHIEVEMENT_BADGES.length} unlocked
              </span>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
              {ACHIEVEMENT_BADGES.map((badge) => {
                const isUnlocked = unlockedSet.has(badge.id);
                return (
                  <div
                    key={badge.id}
                    data-testid={`badge-card-${badge.id}`}
                    data-unlocked={isUnlocked ? 'true' : 'false'}
                    className={`rounded-2xl border p-2.5 transition-all flex flex-col justify-between gap-2 ${
                      isUnlocked
                        ? `${badge.cardClasses} shadow-lg`
                        : 'border-slate-800/90 bg-slate-950/75 opacity-65'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                          isUnlocked
                            ? badge.iconBgClasses
                            : 'bg-slate-900 border-slate-800 text-slate-500'
                        }`}
                      >
                        {isUnlocked ? (
                          renderBadgeIcon(badge.iconName, 'w-4 h-4')
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 rounded-md font-mono-code text-[9px] font-bold border ${
                            isUnlocked
                              ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                              : 'bg-slate-900 border-slate-800 text-slate-500'
                          }`}
                        >
                          +{badge.xpReward} XP
                        </span>
                        {isUnlocked && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                      </div>
                    </div>

                    <div>
                      <div
                        className={`font-display font-bold text-xs leading-tight ${
                          isUnlocked ? 'text-white' : 'text-slate-400'
                        }`}
                      >
                        {badge.title}
                      </div>
                      <p
                        className={`text-[10px] leading-snug mt-0.5 ${
                          isUnlocked ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {badge.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
