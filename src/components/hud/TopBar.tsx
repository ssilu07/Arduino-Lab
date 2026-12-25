/** Top bar: project, rank, challenge, run/stop, sound and the tools menu. */

import React from 'react';
import { getRankProgress } from '../../data/GamificationData';
import {
  Award, Bot, Boxes, Camera, ChevronDown, Cpu, Crown, GraduationCap, LayoutGrid, Lightbulb, Link2, MoreHorizontal, Play, RotateCcw, Languages, Save, ScanLine, Share2, Square, Star, Tag, Trophy, Volume2, VolumeX, Zap,
} from 'lucide-react';
import { WorkbenchHUDProps } from './types';
import { t } from '../../i18n';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TopBar(props: WorkbenchHUDProps) {
  const {
    activeProject,
    challengeMode,
    onSelectProject,
    onOpenProjectHub,
    projectStars,
    onVerifyChallenge,
    hintLevel,
    onShowHint,
    ghostWiresVisible,
    onToggleGhostWires,
    completedChallenges,
    xpTotal,
    onOpenRankModal,
    unlockedBadgesCount,
    onAutoWireNext,
    missingWiresCount,
    isRunning,
    elapsedSec,
    onToggleRun,
    onResetBoard,
    onResetCamera,
    showLabels,
    onToggleLabels,
    xrayMode,
    onToggleXrayMode,
    performanceMode,
    onTogglePerformanceMode,
    onStartTutorial,
    muted,
    onToggleMute,
    onOpenCircuits,
    language,
    onToggleLanguage,
    onShareCircuit,
    roverArenaMode,
    onToggleRoverArena,
    isPro = false,
    onOpenProModal,
  } = props;
  const rankProgress = React.useMemo(() => getRankProgress(xpTotal), [xpTotal]);
  const [moreMenuOpen, setMoreMenuOpen] = React.useState(false);

  return (
    <>
      {/* ─── TOP FLOATING PILL BAR ───────────────────────────────────────── */}
      <header
        className={`@container fixed top-0 left-0 right-0 ${moreMenuOpen ? 'z-50' : 'z-30'} safe-px safe-top pointer-events-none`}
      >
        <div className="glass-panel pointer-events-auto rounded-2xl px-2.5 py-1.5 flex items-center justify-between gap-1.5 shadow-2xl shadow-cyan-950/60 border-teal-500/40">
          {/* Left: Mission Pill + Rank/XP + Challenge Toggle */}
          <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
            <div className="hidden @[440px]:flex w-7 h-7 rounded-xl bg-gradient-to-br from-[#00979D] to-cyan-400 items-center justify-center shadow-md shadow-cyan-500/30 shrink-0">
              <Cpu className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            </div>

            <button
              onClick={onOpenProjectHub}
              aria-label={t('Open Mission Hub')}
              data-testid="project-hub-trigger"
              title={t('Open Mission Hub & Blank Sandbox')}
              className="bg-slate-900/90 hover:bg-slate-800/95 border border-cyan-500/45 hover:border-cyan-400/80 text-slate-100 text-[11px] font-semibold rounded-xl px-2 py-1.5 flex-1 min-w-0 max-w-[175px] flex items-center gap-1 transition-all active:scale-[0.98] shadow-inner"
            >
              {activeProject.isSandbox ? (
                <Boxes className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              ) : (projectStars[activeProject.id] ?? (completedChallenges.has(activeProject.id) ? 3 : 0)) > 0 ? (
                <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
              ) : (
                <LayoutGrid className="w-3 h-3 text-cyan-300 shrink-0" />
              )}
              <span className="truncate flex-1 text-left">{t(activeProject.title)}</span>
              <ChevronDown className="w-3 h-3 text-cyan-300/80 shrink-0" />
            </button>

            <button
              onClick={onOpenRankModal}
              data-testid="rank-xp-pill"
              className="btn-3d btn-3d-slate px-2 py-1 rounded-xl text-[10px] font-display font-bold flex items-center gap-1 shrink-0 border-cyan-500/45"
              title={t('Lv.{0} {1} — Open Ranks & Badges ({2} unlocked)', rankProgress.level, rankProgress.current.title, unlockedBadgesCount)}
            >
              <Award className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="hidden @[480px]:inline text-cyan-300">L{rankProgress.level}</span>
              <span>{xpTotal} XP</span>
            </button>

            {!activeProject.isSandbox && (
              <button
                onClick={() => onSelectProject(activeProject.id, !challengeMode)}
                data-testid="challenge-mode-toggle"
                className={`btn-3d p-1.5 rounded-xl flex items-center justify-center shrink-0 ${
                  challengeMode ? 'btn-3d-amber' : 'btn-3d-slate'
                }`}
                title={challengeMode ? t('Exit Challenge Mode') : t('Switch to Challenge Mode (Build & Code Yourself)')}
                aria-label={t('Toggle Challenge Mode')}
              >
                <Trophy
                  className={`w-3.5 h-3.5 ${challengeMode ? 'text-slate-950' : 'text-amber-400'}`}
                />
              </button>
            )}
          </div>

          {/* Right: Prominent 3D RUN/STOP + PRO + Sound + More */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenProModal && !isPro && (
              <button
                onClick={onOpenProModal}
                data-testid="hud-pro-btn"
                className="btn-3d px-2 py-1.5 rounded-xl font-display text-[10px] font-extrabold tracking-wider flex items-center gap-1 bg-gradient-to-r from-amber-500/25 to-orange-500/25 border border-amber-400/60 text-amber-200 hover:brightness-110"
                title={t('Upgrade to ArduinoLab 3D PRO (Unlock All Projects & Remove Ads)')}
              >
                <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                <span>{'PRO'}</span>
              </button>
            )}
            <button
              data-tour="run-btn"
              onClick={onToggleRun}
              className={`btn-3d flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-display text-xs font-bold tracking-wider ${
                isRunning ? 'btn-3d-rose' : 'btn-3d-teal'
              }`}
            >
              {isRunning ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse-glow" />
                  <Square className="w-3 h-3 fill-current" />
                  <span>{t('STOP')}</span>
                  <span className="hidden @[450px]:inline font-mono-code text-[10px] bg-black/25 px-1 py-0.5 rounded">
                    {formatTimer(elapsedSec)}
                  </span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t('RUN')}</span>
                </>
              )}
            </button>

            <button
              onClick={onToggleMute}
              className="btn-3d btn-3d-slate p-1.5 rounded-xl"
              title={muted ? t('Unmute Sound & Haptics') : t('Mute Sound')}
              aria-label={t('Toggle Sound')}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setMoreMenuOpen((v) => !v)}
                className="btn-3d btn-3d-slate p-1.5 rounded-xl"
                title={t('Workbench Tools & Settings')}
                aria-label={t('More Workbench Tools')}
                aria-expanded={moreMenuOpen}
              >
                <MoreHorizontal className="w-3.5 h-3.5 text-slate-200" />
              </button>

              {moreMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 max-h-[calc(100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--bottom-clearance,env(safe-area-inset-bottom,0px))-76px)] overflow-y-auto glass-panel rounded-2xl p-1.5 border-cyan-500/40 shadow-2xl z-50 space-y-1"
                  onMouseLeave={() => setMoreMenuOpen(false)}
                >
                  <button
                    onClick={() => { setMoreMenuOpen(false); onOpenRankModal(); }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/15"
                  >
                    <span className="flex items-center gap-2">
                      <Award className="w-3.5 h-3.5 text-amber-400" />{t('Ranks & Badges')}</span>
                    <span className="text-[10px] font-mono-code font-bold text-cyan-300">
                      L{rankProgress.level}
                    </span>
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onToggleRoverArena(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/15"
                  >
                    <Bot className="w-3.5 h-3.5 text-amber-400" />
                    {roverArenaMode ? t('Exit Rover Arena') : t('Launch Rover Arena')}
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onResetBoard(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-rose-400" />{t('Reset Board & Wires')}</button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onResetCamera(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <Camera className="w-3.5 h-3.5 text-cyan-300" />{t('Reset 3D Camera')}</button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onToggleLabels(); }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <span className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-teal-300" />{t('3D Pin Labels')}</span>
                    <span className={`text-[10px] font-bold ${showLabels ? 'text-cyan-300' : 'text-slate-500'}`}>
                      {showLabels ? 'ON' : 'OFF'}
                    </span>
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onToggleXrayMode(); }}
                    data-testid="more-xray-toggle"
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <span className="flex items-center gap-2">
                      <ScanLine className="w-3.5 h-3.5 text-cyan-300" />{t('Breadboard X-Ray')}</span>
                    <span className={`text-[10px] font-bold ${xrayMode ? 'text-cyan-300' : 'text-slate-500'}`}>
                      {xrayMode ? 'ON' : 'OFF'}
                    </span>
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onTogglePerformanceMode(); }}
                    data-testid="performance-mode-toggle"
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <span className="flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5 text-amber-300" />{t('Graphics Quality')}</span>
                    <span className="text-[10px] font-bold text-amber-300">
                      {performanceMode ? t('Perf 1x') : 'HD 2x'}
                    </span>
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onOpenCircuits(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <Save className="w-3.5 h-3.5 text-emerald-400" />{t('My Circuits')}</button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onShareCircuit(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <Share2 className="w-3.5 h-3.5 text-cyan-300" />{t('Share Snapshot Card')}</button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onStartTutorial(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/15"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-amber-400" />{t('3D Guided Tour')}</button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onToggleLanguage(); }}
                    data-testid="language-toggle"
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <Languages className="w-3.5 h-3.5 text-teal-300" />
                    <span lang={language === 'hi' ? 'en' : 'hi'}>{language === 'hi' ? 'English' : 'हिन्दी'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Challenge Goal Pill (Compact with 1-Tap Auto-Wire) */}
        {challengeMode && (
          <div className="mt-1.5 glass-panel pointer-events-auto rounded-xl px-2.5 py-1.5 border-amber-500/45 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-[11px] text-amber-100 flex-1 min-w-[160px]">
              <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="line-clamp-1">{t(activeProject.challengeGoal)}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {missingWiresCount > 0 && (
                <button
                  onClick={onAutoWireNext}
                  className="btn-3d btn-3d-cyan px-2 py-1 rounded-lg text-[10px] font-display font-bold flex items-center gap-1"
                  title={t('1-Tap Auto-Wire next missing connection')}
                >
                  <Link2 className="w-3 h-3" />
                  <span>{t('Auto-Wire ({0})', missingWiresCount)}</span>
                </button>
              )}
              {hintLevel >= 2 && (
                <button
                  onClick={onToggleGhostWires}
                  data-testid="toggle-ghost-wires-btn"
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                    ghostWiresVisible
                      ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                      : 'bg-slate-900/80 border-slate-700 text-slate-400'
                  }`}
                >
                  {ghostWiresVisible ? t('Ghosts') : t('Ghosts OFF')}
                </button>
              )}
              <button
                onClick={onShowHint}
                disabled={hintLevel >= 3}
                data-testid="show-hint-btn"
                className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-cyan-500/15 border-cyan-400/50 text-cyan-200 disabled:opacity-50 flex items-center gap-1"
              >
                <Lightbulb className="w-3 h-3 text-cyan-300" />
                <span>{hintLevel === 0 ? t('Hint') : `${hintLevel}/3`}</span>
              </button>
              <button
                onClick={onVerifyChallenge}
                className="btn-3d btn-3d-amber px-2.5 py-1 rounded-lg font-display font-bold text-[10px]"
              >{t('Verify ★')}</button>
            </div>
          </div>
        )}
      </header>

    </>
  );
}
