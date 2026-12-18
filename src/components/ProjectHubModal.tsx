/**
 * ProjectHubModal.tsx
 * Visual Project Hub (Mission Map) + Blank Sandbox (Free Build Mode) modal for ArduinoLab 3D.
 * Features:
 * - Gamification header with Engineer Rank, XP progress bar, Challenges Cleared, and Total Stars
 * - Featured Blank Sandbox Hero Card with cyan/teal glow
 * - Difficulty filter pills (All, Beginner, Intermediate, Advanced) with live counts
 * - Responsive 1-col (mobile / 9:16 frame) / 2-col (wide desktop) Mission Cards Grid
 * - Per-project hardware chips, 3D Scene / Rover Arena badges, 3-star ratings, Explore Lab & Challenge actions
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bot,
  Boxes,
  CloudSun,
  Compass,
  Crown,
  Gauge,
  Hash,
  Lock,
  Music,
  Play,
  Radar,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  TrafficCone,
  Trophy,
  X,
} from 'lucide-react';
import { ComponentType, RoboticsProject } from '../types/circuit';
import { getRankProgress } from '../data/GamificationData';
import { audioSynth } from '../engine/AudioSynth';
import { NativeBridge } from '../utils/NativeBridge';

export interface EngineerRankInfo {
  title: string;
  tier: number;
  currentXp: number;
  minXp: number;
  nextXp: number | null;
  nextTitle: string | null;
  progressPct: number;
}

export function getEngineerRank(xp: number): EngineerRankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  const progress = getRankProgress(safeXp);
  return {
    title: progress.current.title,
    tier: progress.level,
    currentXp: safeXp,
    minXp: progress.current.minXp,
    nextXp: progress.next?.minXp ?? null,
    nextTitle: progress.next?.title ?? null,
    progressPct: progress.progressPct,
  };
}

type DifficultyFilter = 'All' | 'Beginner' | 'Intermediate' | 'Advanced';

interface ProjectHubModalProps {
  open: boolean;
  onClose: () => void;
  projects: RoboticsProject[];
  sandboxProject: RoboticsProject;
  activeProjectId: string;
  challengeMode: boolean;
  completedChallenges: Set<string>;
  projectStars: Record<string, number>;
  xpTotal: number;
  rank: EngineerRankInfo;
  onSelectProject: (projectId: string, asChallenge: boolean) => void;
  isPro?: boolean;
  isProjectUnlocked?: (projectId: string, difficulty: string) => boolean;
  onOpenProModal?: () => void;
}

const COMPONENT_CHIP_LABEL: Record<ComponentType, string> = {
  'led-red': 'LEDs',
  'led-green': 'LEDs',
  'led-blue': 'LED',
  'led-yellow': 'LED',
  'led-rgb': 'RGB LED',
  'resistor-220': '220Ω',
  'resistor-1k': '1kΩ',
  'resistor-10k': '10kΩ',
  button: 'Buttons',
  switch: 'Switch',
  potentiometer: 'Potentiometer',
  servo: 'SG90 Servo',
  ultrasonic: 'HC-SR04',
  buzzer: 'Buzzer',
  lcd1602: '16×2 LCD',
  'dc-motor': 'DC Motors',
  l298n: 'L298N',
  oled128x64: 'OLED',
  dht11: 'DHT11',
  ldr: 'LDR',
  'seven-seg': '7-Seg',
};

function getProjectIcon(projectId: string) {
  switch (projectId) {
    case 'smart-traffic-light':
      return { Icon: TrafficCone, accent: 'from-emerald-500/25 to-amber-500/20 border-emerald-400/40 text-emerald-300' };
    case 'ultrasonic-parking-radar':
      return { Icon: Radar, accent: 'from-cyan-500/25 to-teal-500/20 border-cyan-400/40 text-cyan-300' };
    case 'automated-barrier-gate':
      return { Icon: ShieldCheck, accent: 'from-sky-500/25 to-indigo-500/20 border-sky-400/40 text-sky-300' };
    case 'potentiometer-dimmer-fan':
      return { Icon: Gauge, accent: 'from-fuchsia-500/25 to-purple-500/20 border-fuchsia-400/40 text-fuchsia-300' };
    case 'mini-arduino-piano':
      return { Icon: Music, accent: 'from-violet-500/25 to-cyan-500/20 border-violet-400/40 text-violet-300' };
    case 'autonomous-obstacle-rover':
      return { Icon: Bot, accent: 'from-rose-500/25 to-amber-500/20 border-rose-400/45 text-rose-300' };
    case 'smart-weather-station':
      return { Icon: CloudSun, accent: 'from-sky-500/25 to-cyan-500/20 border-sky-400/40 text-sky-300' };
    case 'auto-street-light':
      return { Icon: Sun, accent: 'from-amber-500/25 to-yellow-500/20 border-amber-400/45 text-amber-300' };
    case 'digital-7seg-counter':
      return { Icon: Hash, accent: 'from-rose-500/25 to-orange-500/20 border-rose-400/40 text-rose-300' };
    default:
      return { Icon: Compass, accent: 'from-cyan-500/25 to-teal-500/20 border-cyan-400/40 text-cyan-300' };
  }
}

function getDifficultyBadgeClasses(difficulty: RoboticsProject['difficulty']): string {
  switch (difficulty) {
    case 'Beginner':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40';
    case 'Intermediate':
      return 'bg-amber-500/20 text-amber-300 border-amber-400/40';
    case 'Advanced':
      return 'bg-rose-500/20 text-rose-300 border-rose-400/45';
    default:
      return 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40';
  }
}

function getHardwareChips(project: RoboticsProject): string[] {
  const seen = new Set<string>();
  const chips: string[] = [];
  for (const c of project.components) {
    const label = COMPONENT_CHIP_LABEL[c.type];
    if (label && !seen.has(label)) {
      seen.add(label);
      chips.push(label);
    }
  }
  return chips.slice(0, 4);
}

export const ProjectHubModal: React.FC<ProjectHubModalProps> = ({
  open,
  onClose,
  projects,
  sandboxProject,
  activeProjectId,
  challengeMode,
  completedChallenges,
  projectStars,
  xpTotal,
  rank,
  onSelectProject,
  isPro = false,
  isProjectUnlocked,
  onOpenProModal,
}) => {
  const [filter, setFilter] = useState<DifficultyFilter>('All');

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

  const counts = useMemo(() => {
    let beginner = 0;
    let intermediate = 0;
    let advanced = 0;
    for (const p of projects) {
      if (p.difficulty === 'Beginner') beginner++;
      else if (p.difficulty === 'Intermediate') intermediate++;
      else if (p.difficulty === 'Advanced') advanced++;
    }
    return { All: projects.length, Beginner: beginner, Intermediate: intermediate, Advanced: advanced };
  }, [projects]);

  const totalStarsEarned = useMemo(() => {
    return projects.reduce((sum, p) => {
      const earned = projectStars[p.id] ?? (completedChallenges.has(p.id) ? 3 : 0);
      return sum + Math.min(3, Math.max(0, earned));
    }, 0);
  }, [projects, projectStars, completedChallenges]);

  const maxStars = projects.length * 3;
  const challengesClearedCount = useMemo(
    () => projects.filter((p) => completedChallenges.has(p.id)).length,
    [projects, completedChallenges]
  );

  const indexedProjects = useMemo(
    () =>
      projects
        .map((project, idx) => ({ project, levelNumber: idx + 1 }))
        .filter(({ project }) => filter === 'All' || project.difficulty === filter),
    [projects, filter]
  );

  if (!open) return null;

  const isSandboxActive = activeProjectId === sandboxProject.id;

  const handleFilterClick = (next: DifficultyFilter) => {
    setFilter(next);
    audioSynth.playButtonClick(true);
    NativeBridge.hapticLight();
  };

  const handlePickProject = (projectId: string, asChallenge: boolean) => {
    audioSynth.playButtonClick(true);
    NativeBridge.hapticLight();
    onSelectProject(projectId, asChallenge);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 backdrop-blur-md p-2.5 sm:p-4 safe-top safe-bottom"
      onClick={() => {
        audioSynth.playButtonClick(false);
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="ArduinoLab 3D Mission Hub"
      data-testid="project-hub-modal"
    >
      <div
        className="@container glass-panel w-full max-w-4xl max-h-full rounded-3xl border-cyan-500/45 shadow-[0_0_60px_rgba(6,182,212,0.22)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── HEADER & GAMIFICATION BANNER ──────────────────────────────── */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-3 border-b border-slate-800/85 bg-gradient-to-b from-slate-900/90 to-slate-950/75 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00979D] to-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-500/30 shrink-0">
                <Compass className="w-4 h-4 text-slate-950 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm @[520px]:text-base text-white tracking-wide truncate">
                  ArduinoLab 3D · Mission Hub
                </h2>
                <p className="text-[10px] text-slate-400 truncate">
                  Pick a guided robotics mission or build from scratch in Sandbox
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenProModal && (
                <button
                  type="button"
                  onClick={() => {
                    audioSynth.playButtonClick(true);
                    NativeBridge.hapticLight();
                    onOpenProModal();
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border transition ${
                    isPro
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                      : 'bg-gradient-to-r from-amber-500/25 to-orange-500/20 border-amber-400/55 text-amber-200 hover:brightness-110'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isPro ? 'PRO' : 'Go PRO'}</span>
                </button>
              )}
              <button
                onClick={() => {
                  audioSynth.playButtonClick(false);
                  onClose();
                }}
                className="btn-3d btn-3d-slate p-1.5 rounded-xl shrink-0"
                aria-label="Close Mission Hub"
                data-testid="close-project-hub-btn"
              >
                <X className="w-4 h-4 text-slate-200" />
              </button>
            </div>
          </div>

          {/* Compact Gamification Bar */}
          <div className="rounded-2xl bg-slate-900/85 border border-cyan-500/25 p-2.5 flex flex-col @[560px]:flex-row @[560px]:items-center gap-2.5">
            {/* Engineer Rank + XP Bar */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 font-display font-bold text-cyan-200 truncate">
                  <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span data-testid="engineer-rank-title">{rank.title}</span>
                </span>
                <span className="font-mono-code text-[10px] text-amber-300 font-bold shrink-0">
                  {rank.nextXp !== null ? `${xpTotal} / ${rank.nextXp} XP` : `${xpTotal} XP · MAX`}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00979D] via-cyan-400 to-amber-400 transition-all duration-500"
                  style={{ width: `${rank.progressPct}%` }}
                />
              </div>
            </div>

            {/* Challenges & Stars Counters */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex-1 @[560px]:flex-none rounded-xl bg-slate-950/85 border border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <div className="leading-tight">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400">Cleared</div>
                  <div className="font-mono-code text-[11px] font-bold text-emerald-300">
                    {challengesClearedCount} / {projects.length}
                  </div>
                </div>
              </div>

              <div className="flex-1 @[560px]:flex-none rounded-xl bg-slate-950/85 border border-slate-800 px-2.5 py-1.5 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                <div className="leading-tight">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400">Stars</div>
                  <div className="font-mono-code text-[11px] font-bold text-amber-300" data-testid="total-stars-count">
                    ★ {totalStarsEarned} / {maxStars}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── SCROLLABLE HUB BODY ───────────────────────────────────────── */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5">
          {/* Featured Blank Sandbox Hero Card */}
          <div className="relative rounded-2xl p-[1.5px] bg-gradient-to-r from-cyan-400/75 via-teal-400/70 to-emerald-400/75 shadow-[0_0_28px_rgba(6,182,212,0.2)]">
            <div className="rounded-[15px] bg-gradient-to-br from-slate-900/95 via-slate-950/95 to-cyan-950/75 p-3 @[560px]:p-3.5 flex flex-col @[560px]:flex-row @[560px]:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400/25 to-teal-500/25 border border-cyan-400/50 flex items-center justify-center shrink-0 shadow-inner">
                  <Boxes className="w-5 h-5 text-cyan-300" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-display font-bold text-sm text-white">
                      Blank Sandbox (Free Build)
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono-code text-[9px] font-bold uppercase">
                      Free Mode
                    </span>
                    {isSandboxActive && (
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-mono-code text-[9px] font-extrabold uppercase">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Start with a clean Arduino Uno &amp; Breadboard — wire anything you imagine.
                  </p>
                </div>
              </div>

              <button
                onClick={() => handlePickProject(sandboxProject.id, false)}
                data-testid="launch-sandbox-btn"
                className="btn-3d btn-3d-teal px-3.5 py-2 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Launch Sandbox</span>
              </button>
            </div>
          </div>

          {/* Difficulty Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((level) => {
              const active = filter === level;
              return (
                <button
                  key={level}
                  onClick={() => handleFilterClick(level)}
                  data-testid={`filter-pill-${level.toLowerCase()}`}
                  className={`px-2.5 py-1 @[520px]:px-3 @[520px]:py-1.5 rounded-full text-[10px] @[520px]:text-[11px] font-display font-bold border transition-all shrink-0 flex items-center gap-1 ${
                    active
                      ? 'bg-cyan-500/25 border-cyan-400/65 text-cyan-100 shadow-sm shadow-cyan-500/25'
                      : 'bg-slate-900/75 border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  <span>{level}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full font-mono-code text-[9px] @[520px]:text-[10px] ${
                      active ? 'bg-cyan-400/25 text-cyan-200' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {counts[level]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Visual Project Cards Grid (1-col mobile/9:16, 2-col wide desktop) */}
          <div className="grid grid-cols-1 @[580px]:grid-cols-2 gap-3">
            {indexedProjects.map(({ project, levelNumber }) => {
              const isActive = activeProjectId === project.id;
              const unlocked = isProjectUnlocked
                ? isProjectUnlocked(project.id, project.difficulty)
                : true;
              const earnedStars = projectStars[project.id] ?? (completedChallenges.has(project.id) ? 3 : 0);
              const { Icon, accent } = getProjectIcon(project.id);
              const hardwareChips = getHardwareChips(project);
              const levelLabel = `#${String(levelNumber).padStart(2, '0')}`;

              return (
                <article
                  key={project.id}
                  data-testid={`project-card-${project.id}`}
                  className={`rounded-2xl p-3 flex flex-col justify-between gap-2.5 border transition-all ${
                    isActive
                      ? 'bg-gradient-to-br from-cyan-950/65 via-slate-900/95 to-slate-950/95 border-cyan-400/65 shadow-[0_0_24px_rgba(6,182,212,0.18)]'
                      : 'bg-slate-900/75 border-slate-800/90 hover:border-cyan-500/40 hover:bg-slate-900/90'
                  }`}
                >
                  {/* Top Row: Icon + Badges + Stars */}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl bg-gradient-to-br border flex items-center justify-center shrink-0 ${accent}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono-code text-[10px] font-bold text-slate-400">
                              {levelLabel}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md border text-[9px] font-bold uppercase tracking-wide ${getDifficultyBadgeClasses(
                                project.difficulty
                              )}`}
                            >
                              {project.difficulty}
                            </span>
                            {isActive && (
                              <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/25 border border-cyan-400/55 text-cyan-200 font-mono-code text-[9px] font-extrabold uppercase">
                                {challengeMode ? 'ACTIVE · CHALLENGE' : 'ACTIVE'}
                              </span>
                            )}
                            {!unlocked && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 font-mono-code text-[9px] font-bold uppercase inline-flex items-center gap-0.5">
                                <Lock className="w-2.5 h-2.5" /> PRO / Ad
                              </span>
                            )}
                          </div>
                          <h3 className="font-display font-bold text-sm text-white leading-tight truncate mt-0.5">
                            {project.title}
                          </h3>
                        </div>
                      </div>

                      {/* 3-Star Display */}
                      <div
                        className="flex items-center gap-0.5 shrink-0 pt-0.5"
                        title={earnedStars > 0 ? `${earnedStars}/3 Stars Earned` : 'Complete Challenge to earn stars'}
                      >
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= earnedStars
                                ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]'
                                : 'text-slate-700 fill-slate-800/50'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Subtitle & 1-line description */}
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-mono-code text-teal-300/90 truncate">
                        {project.subtitle}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                        {project.description}
                      </p>
                    </div>

                    {/* Hardware Preview Chips + 3D Scene / Rover Arena Badge */}
                    <div className="flex flex-wrap items-center gap-1">
                      {hardwareChips.map((chip) => (
                        <span
                          key={chip}
                          className="px-1.5 py-0.5 rounded-md bg-slate-950/80 border border-slate-700/80 text-slate-300 font-mono-code text-[9px] font-semibold"
                        >
                          {chip}
                        </span>
                      ))}
                      {project.launchRoverArena ? (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-200 font-mono-code text-[9px] font-bold flex items-center gap-1">
                          <Bot className="w-2.5 h-2.5" />
                          Rover Arena
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 font-mono-code text-[9px] font-bold flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5" />
                          3D Scene
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons: Explore Lab & Challenge ★ */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => handlePickProject(project.id, false)}
                      data-testid={`explore-btn-${project.id}`}
                      className="btn-3d btn-3d-slate py-1.5 px-2.5 rounded-xl font-display font-bold text-[11px] flex items-center justify-center gap-1.5 text-cyan-100"
                    >
                      <Play className="w-3 h-3 text-cyan-300 fill-cyan-300" />
                      <span>Explore Lab</span>
                    </button>
                    <button
                      onClick={() => handlePickProject(project.id, true)}
                      data-testid={`challenge-btn-${project.id}`}
                      className="btn-3d btn-3d-amber py-1.5 px-2.5 rounded-xl font-display font-bold text-[11px] flex items-center justify-center gap-1"
                    >
                      <Star className="w-3 h-3 fill-slate-950 text-slate-950" />
                      <span>Challenge ★</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
