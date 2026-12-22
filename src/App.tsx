/**
 * App.tsx
 * Main controller for ArduinoLab 3D: Bot & Circuit Simulator.
 * Integrates:
 * - ThreeWorkbench (3D scene, Arduino Uno R3, Breadboard, 8 interactive 3D components, curved jumper wires)
 * - CircuitGraph (netlist solver, breadboard continuity, short-circuit & LED overcurrent burnout detector)
 * - ArduinoInterpreter (non-blocking async C++ & Visual Block execution engine)
 * - AudioSynth (100% offline Web Audio API piezo tones, clicks, wire snaps, servo hum, POP explosion)
 * - WorkbenchHUD (mobile-first glassmorphic UI, 5 robotics projects, Challenge Mode, localStorage save)
 */

import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import {
  ArduinoPinId,
  CircuitAlert,
  CircuitComponent,
  CodeBlock,
  ComponentType,
  DrawerTab,
  JumperWire,
  MultimeterReading,
  OledDrawCommand,
  PinElectricalState,
  PinMode,
  PinRef,
  ProbeTarget,
  SerialEntry,
} from './types/circuit';
import { ROBOTICS_PROJECTS, SANDBOX_PROJECT } from './data/ProjectsData';
import {
  ACHIEVEMENT_BADGES,
  getEngineerRank,
  PROJECT_QUIZZES,
  QUIZ_XP_REWARD,
  QuizScoreRecord,
} from './data/GamificationData';
import { RoboticsProject } from './types/circuit';
const ProjectHubModal = lazy(() =>
  import('./components/ProjectHubModal').then((m) => ({ default: m.ProjectHubModal }))
);
const RankBadgesModal = lazy(() =>
  import('./components/RankBadgesModal').then((m) => ({ default: m.RankBadgesModal }))
);
import {
  createInitialPinStates,
  getAutoWireColor,
  solveCircuit,
} from './engine/CircuitGraph';
import {
  ArduinoHardwareBridge,
  ArduinoInterpreter,
  DebugState,
  ExecutionSpeed,
  validateArduinoCode,
} from './engine/ArduinoInterpreter';
import { audioSynth } from './engine/AudioSynth';
import { CameraPreset, ThreeWorkbench } from './three/ThreeWorkbench';
import { StageTelemetry, ReactionPhase } from './three/ProjectStage3D';
import { RoverTelemetry } from './three/RoverArena3D';
import { COMPONENT_CATALOG, WorkbenchHUD } from './components/WorkbenchHUD';
import { getProjectTutorialSteps, TutorialOverlay } from './components/TutorialOverlay';
import { dataUrlToBlob, generateShareCardPng } from './utils/ShareCardGenerator';
import {
  findCodeLinesForComponent,
  findConnectedComponentsForPins,
  getComponentArduinoPins,
} from './utils/CodePinMapper';
import { NativeBridge } from './utils/NativeBridge';
import type { RewardGateContext } from './components/ProUpgradeModal';
const ProUpgradeModal = lazy(() =>
  import('./components/ProUpgradeModal').then((m) => ({ default: m.ProUpgradeModal }))
);
import { monetizationService, type MonetizationState } from './utils/MonetizationService';

const STORAGE_KEY = 'arduinolab3d_saved_v1';
const CHALLENGES_KEY = 'arduinolab3d_challenges_v1';
const STARS_KEY = 'arduinolab3d_stars_v1';
const XP_KEY = 'arduinolab3d_xp_v1';
const BADGES_KEY = 'arduinolab3d_badges_v1';
const QUIZZES_KEY = 'arduinolab3d_quizzes_v1';
const CUSTOM_WIRES_KEY = 'arduinolab3d_custom_wires_v1';
const PERF_MODE_KEY = 'arduinolab3d_perf_mode_v1';
const XRAY_MODE_KEY = 'arduinolab3d_xray_v1';
const TOUR_DONE_KEY = 'arduinolab3d_tour_done_v1';
const REACTION_BEST_KEY = 'arduinolab3d_reaction_best_ms';

function buildCodeSkeletonHint(project: RoboticsProject): string {
  const skeletons: Record<string, string> = {
    'smart-traffic-light': [
      '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
      '// Red = D11, Yellow = D10, Green = D9 (with 220Ω resistors)',
      '// In setup():',
      '//   pinMode(11, OUTPUT); pinMode(10, OUTPUT); pinMode(9, OUTPUT);',
      '// In loop():',
      '//   digitalWrite(9, HIGH);  delay(2000); // Green ON',
      '//   digitalWrite(9, LOW);',
      '//   digitalWrite(10, HIGH); delay(1000); // Yellow ON',
      '//   digitalWrite(10, LOW);',
      '//   digitalWrite(11, HIGH); delay(2000); // Red ON',
      '//   digitalWrite(11, LOW);',
      '// ──────────────────────────────────────────────────────────',
    ].join('\n'),
    'ultrasonic-parking-radar': [
      '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
      '// HC-SR04: Trig=D7, Echo=D6 | Buzzer=D8 | LED=D11',
      '// In setup(): pinMode(11, OUTPUT); lcd.begin(16, 2);',
      '// In loop():',
      '//   int dist = readUltrasonic(7, 6);',
      '//   lcd.clear(); lcd.print("Dist: " + String(dist) + " cm");',
      '//   if (dist < 30) { digitalWrite(11, HIGH); tone(8, 1400); delay(90); noTone(8); }',
      '//   else { digitalWrite(11, LOW); noTone(8); }',
      '// ──────────────────────────────────────────────────────────',
    ].join('\n'),
    'automated-barrier-gate': [
      '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
      '// HC-SR04: Trig=D7, Echo=D6 | Servo=D9 | Green LED=D11',
      '// In setup(): gateServo.attach(9); pinMode(11, OUTPUT);',
      '// In loop():',
      '//   int dist = readUltrasonic(7, 6);',
      '//   if (dist < 25) { gateServo.write(90); digitalWrite(11, HIGH); }',
      '//   else { gateServo.write(0); digitalWrite(11, LOW); }',
      '// ──────────────────────────────────────────────────────────',
    ].join('\n'),
    'potentiometer-dimmer-fan': [
      '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
      '// Potentiometer=A0 | RGB LED=D9,D10,D11 | Servo=D6',
      '// In loop():',
      '//   int raw = analogRead(A0);',
      '//   int pwm = map(raw, 0, 1023, 0, 255);',
      '//   int angle = map(raw, 0, 1023, 0, 180);',
      '//   analogWrite(9, pwm); dialServo.write(angle);',
      '// ──────────────────────────────────────────────────────────',
    ].join('\n'),
    'mini-arduino-piano': [
      '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
      '// Buttons=D2,D3,D4 (INPUT_PULLUP) | Buzzer=D8 | LED=D11',
      '// In setup(): pinMode(2, INPUT_PULLUP); pinMode(3, INPUT_PULLUP); pinMode(4, INPUT_PULLUP);',
      '// In loop():',
      '//   if (digitalRead(2) == LOW) tone(8, 523);',
      '//   else if (digitalRead(3) == LOW) tone(8, 659);',
      '//   else if (digitalRead(4) == LOW) tone(8, 784);',
      '//   else noTone(8);',
      '// ──────────────────────────────────────────────────────────',
    ].join('\n'),
    'autonomous-obstacle-rover': [
      '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
      '// L298N: ENA=D5, IN1=D2, IN2=D3, ENB=D6, IN3=D4, IN4=D7 | Sonar=D9/D8',
      '// In loop():',
      '//   int dist = readUltrasonic(9, 8);',
      '//   if (dist < 25) { /* reverse & turn */ }',
      '//   else { analogWrite(5, 200); analogWrite(6, 200); /* drive forward */ }',
      '// ──────────────────────────────────────────────────────────',
    ].join('\n'),
    'reaction-time-game': [
      '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
      '// Button=D2 (INPUT_PULLUP) | GO LED=D9 | WAIT LED=D11 | Buzzer=D8',
      '// In setup(): pinMode(2, INPUT_PULLUP); pinMode(9, OUTPUT); pinMode(11, OUTPUT);',
      '// In loop():',
      '//   digitalWrite(9, LOW); digitalWrite(11, HIGH);',
      '//   delay(1200 + random(400, 1800));',
      '//   digitalWrite(11, LOW); digitalWrite(9, HIGH);',
      '//   int startMs = millis();',
      '//   while (digitalRead(2) == HIGH) { delay(10); }',
      '//   int reaction = millis() - startMs;',
      '//   lcd.print("TIME: " + String(reaction) + " ms");',
      '// ──────────────────────────────────────────────────────────',
    ].join('\n'),
  };

  if (skeletons[project.id]) return skeletons[project.id];

  const requiredFns = (project.challengeChecks.codeMustContain ?? []).join(', ');
  return [
    '// ── HINT 3: C++ SKELETON ──────────────────────────────────',
    `// Goal: ${project.challengeGoal}`,
    requiredFns ? `// Required functions: ${requiredFns}` : '// Use setup() for pinMode() and loop() for logic.',
    '// ──────────────────────────────────────────────────────────',
  ].join('\n');
}

function cloneProject(p: RoboticsProject) {
  return {
    project: p,
    components: JSON.parse(JSON.stringify(p.components)) as CircuitComponent[],
    wires: JSON.parse(JSON.stringify(p.wires)) as JumperWire[],
    blocks: JSON.parse(JSON.stringify(p.blocks)) as CodeBlock[],
    code: p.code,
  };
}

function cloneProjectData(projectIndex: number) {
  const p = ROBOTICS_PROJECTS[projectIndex] ?? ROBOTICS_PROJECTS[0];
  return cloneProject(p);
}

function findProjectById(projectId?: string): RoboticsProject {
  if (projectId === SANDBOX_PROJECT.id) return SANDBOX_PROJECT;
  return ROBOTICS_PROJECTS.find((p) => p.id === projectId) ?? ROBOTICS_PROJECTS[0];
}

function loadInitialWorkspace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        activeProjectId?: string;
        components?: CircuitComponent[];
        wires?: JumperWire[];
        blocks?: CodeBlock[];
        code?: string;
      };
      if (Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
        const matchedProject = findProjectById(parsed.activeProjectId);
        const components = parsed.components.map((c) => ({
          ...c,
          position: {
            x: Number(c.position?.x ?? 0),
            y: Number(c.position?.y ?? 0),
            z: Number(c.position?.z ?? 0),
          },
          rotationY: typeof c.rotationY === 'number' ? c.rotationY : 0,
        }));
        return {
          project: matchedProject,
          components,
          wires: parsed.wires,
          blocks: Array.isArray(parsed.blocks) ? parsed.blocks : matchedProject.blocks,
          code: typeof parsed.code === 'string' ? parsed.code : matchedProject.code,
        };
      }
    }
  } catch {
    // Fallback to default starter project if localStorage is unavailable or malformed
  }
  return cloneProjectData(0);
}

export default function App() {
  // ─── Project & Circuit State ──────────────────────────────────────────────
  const initial = useMemo(() => loadInitialWorkspace(), []);
  const [activeProjectId, setActiveProjectId] = useState<string>(initial.project.id);
  const [challengeMode, setChallengeMode] = useState<boolean>(false);
  const [completedChallenges, setCompletedChallenges] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(CHALLENGES_KEY);
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });
  const [projectStars, setProjectStars] = useState<Record<string, number>>(() => {
    const merged: Record<string, number> = {};
    try {
      const rawDone = localStorage.getItem(CHALLENGES_KEY);
      if (rawDone) {
        const doneIds = JSON.parse(rawDone) as string[];
        if (Array.isArray(doneIds)) {
          for (const id of doneIds) {
            merged[id] = 3;
          }
        }
      }
      const rawStars = localStorage.getItem(STARS_KEY);
      if (rawStars) {
        const parsed = JSON.parse(rawStars) as Record<string, number>;
        if (parsed && typeof parsed === 'object') {
          for (const [id, val] of Object.entries(parsed)) {
            const clamped = Math.max(1, Math.min(3, Math.round(Number(val) || 0)));
            if (clamped > 0) merged[id] = clamped;
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return merged;
  });
  const [projectHubOpen, setProjectHubOpen] = useState<boolean>(false);
  const [proModalOpen, setProModalOpen] = useState<boolean>(false);
  const [rewardGate, setRewardGate] = useState<RewardGateContext | null>(null);
  const [monetization, setMonetization] = useState<MonetizationState>(() => monetizationService.getState());
  const [challengeCompleteModal, setChallengeCompleteModal] = useState<{ title: string; stars: number } | null>(null);
  const [xpTotal, setXpTotal] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(XP_KEY);
      return raw ? Math.max(0, Number(raw) || 0) : 50;
    } catch {
      return 50;
    }
  });
  const [xpToast, setXpToast] = useState<{ id: number; text: string } | null>(null);
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BADGES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [completedQuizzes, setCompletedQuizzes] = useState<Record<string, QuizScoreRecord>>(() => {
    try {
      const raw = localStorage.getItem(QUIZZES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, QuizScoreRecord>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [rankModalOpen, setRankModalOpen] = useState<boolean>(false);
  const [badgeToast, setBadgeToast] = useState<{ id: number; title: string; xpReward: number } | null>(null);
  const [uiShake, setUiShake] = useState<boolean>(false);
  const [fullscreenPreview, setFullscreenPreview] = useState<boolean>(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !NativeBridge.isNativePlatform() && window.innerWidth >= 640;
  });
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [ghostWiresVisible, setGhostWiresVisible] = useState<boolean>(false);
  const [shareCardUrl, setShareCardUrl] = useState<string | null>(null);

  const [components, setComponents] = useState<CircuitComponent[]>(initial.components);
  const [wires, setWires] = useState<JumperWire[]>(initial.wires);
  const [blocks, setBlocks] = useState<CodeBlock[]>(initial.blocks);
  const [code, setCode] = useState<string>(initial.code);
  const [codeMode, setCodeMode] = useState<'blocks' | 'cpp'>('cpp');

  // ─── Simulation & UI State ────────────────────────────────────────────────
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<DrawerTab>('components');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [tutorialActive, setTutorialActive] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TOUR_DONE_KEY) !== 'true';
    } catch {
      return false;
    }
  });
  const [tutorialStep, setTutorialStep] = useState<number>(0);
  const [performanceMode, setPerformanceMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PERF_MODE_KEY);
      if (saved !== null) return saved === 'true';
      const cores = navigator.hardwareConcurrency ?? 8;
      const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
      return cores <= 4 || mem <= 4;
    } catch {
      return false;
    }
  });
  const [xrayMode, setXrayMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(XRAY_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [jumpToLineSignal, setJumpToLineSignal] = useState<{ line: number; token: number } | null>(null);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPreset>('iso');
  const [roverArenaMode, setRoverArenaMode] = useState<boolean>(Boolean(initial.project.launchRoverArena));
  const [stageMode, setStageMode] = useState<boolean>(false);
  const [solarAutoSweep, setSolarAutoSweep] = useState<boolean>(false);
  const [stageTelemetry, setStageTelemetry] = useState<StageTelemetry>({
    projectId: initial.project.id,
    primaryLabel: 'Stage',
    primaryValue: 'Ready',
    secondaryLabel: 'Mode',
    secondaryValue: '3D',
  });
  const [roverTelemetry, setRoverTelemetry] = useState<RoverTelemetry>({
    distanceCm: 50,
    leftSpeed: 0,
    rightSpeed: 0,
    x: 0,
    z: 2.5,
    headingDeg: 0,
  });

  // ─── Reaction Time Reflex Game State ──────────────────────────────────────
  const [reactionBestMs, setReactionBestMs] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(REACTION_BEST_KEY);
      if (!raw) return null;
      const n = parseInt(raw, 10);
      return Number.isFinite(n) && n > 0 && n < 60000 ? n : null;
    } catch {
      return null;
    }
  });
  const [reactionLastMs, setReactionLastMs] = useState<number | null>(null);
  const [reactionPhase, setReactionPhase] = useState<ReactionPhase>('READY');
  const [reactionIsNewBest, setReactionIsNewBest] = useState<boolean>(false);

  const reactionBestRef = useRef<number | null>(reactionBestMs);
  reactionBestRef.current = reactionBestMs;
  const reactionLastRef = useRef<number | null>(reactionLastMs);
  reactionLastRef.current = reactionLastMs;
  const reactionPhaseRef = useRef<ReactionPhase>(reactionPhase);
  reactionPhaseRef.current = reactionPhase;
  const reactionNewBestRef = useRef<boolean>(reactionIsNewBest);
  reactionNewBestRef.current = reactionIsNewBest;
  const reactionGoStartRef = useRef<number | null>(null);
  const reactionHoldUntilRef = useRef<number>(0);

  const [pinStates, setPinStates] = useState<Record<ArduinoPinId, PinElectricalState>>(createInitialPinStates);
  const [serialLogs, setSerialLogs] = useState<SerialEntry[]>([]);
  const [alerts, setAlerts] = useState<CircuitAlert[]>([]);

  const awardXp = useCallback((amount: number, label: string) => {
    if (amount > 0) {
      setXpTotal((prev) => {
        const next = prev + amount;
        try {
          localStorage.setItem(XP_KEY, String(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
    const id = Date.now();
    setXpToast({ id, text: amount > 0 ? `+${amount} XP · ${label}` : label });
    window.setTimeout(() => {
      setXpToast((cur) => (cur?.id === id ? null : cur));
    }, 2200);
  }, []);

  const unlockedBadgesRef = useRef<string[]>(unlockedBadges);
  unlockedBadgesRef.current = unlockedBadges;

  const customWireCountRef = useRef<number>((() => {
    try {
      return Math.max(0, Number(localStorage.getItem(CUSTOM_WIRES_KEY)) || 0);
    } catch {
      return 0;
    }
  })());

  const unlockBadge = useCallback(
    (badgeId: string) => {
      if (unlockedBadgesRef.current.includes(badgeId)) return;
      const badge = ACHIEVEMENT_BADGES.find((b) => b.id === badgeId);
      if (!badge) return;

      const next = [...unlockedBadgesRef.current, badgeId];
      unlockedBadgesRef.current = next;
      setUnlockedBadges(next);
      try {
        localStorage.setItem(BADGES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }

      audioSynth.playGhostMatchChime();
      NativeBridge.hapticMedium();
      awardXp(badge.xpReward, badge.title);

      const toastId = Date.now() + Math.floor(Math.random() * 1000);
      setBadgeToast({ id: toastId, title: badge.title, xpReward: badge.xpReward });
      window.setTimeout(() => {
        setBadgeToast((cur) => (cur?.id === toastId ? null : cur));
      }, 3600);
    },
    [awardXp]
  );

  const unlockBadgeRef = useRef<(badgeId: string) => void>(unlockBadge);
  unlockBadgeRef.current = unlockBadge;

  const completedQuizzesRef = useRef<Record<string, QuizScoreRecord>>(completedQuizzes);
  completedQuizzesRef.current = completedQuizzes;

  const handleCompleteQuiz = useCallback(
    (projectId: string, score: number, total: number) => {
      const existing = completedQuizzesRef.current[projectId];
      const shouldAwardXp = !existing?.xpAwarded && score > 0;
      const bestScore = Math.max(existing?.bestScore ?? 0, score);
      const nextRecord: QuizScoreRecord = {
        bestScore,
        total,
        xpAwarded: Boolean(existing?.xpAwarded || shouldAwardXp),
      };
      const next = { ...completedQuizzesRef.current, [projectId]: nextRecord };
      completedQuizzesRef.current = next;
      setCompletedQuizzes(next);
      try {
        localStorage.setItem(QUIZZES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }

      if (shouldAwardXp) {
        awardXp(QUIZ_XP_REWARD, 'QUIZ COMPLETE!');
      }
      if (score >= total && total > 0) {
        unlockBadgeRef.current('quiz-whiz');
      }
      monetizationService.showInterstitialIfReady().catch(() => {});
    },
    [awardXp]
  );

  const triggerUiShake = useCallback(() => {
    setUiShake(true);
    window.setTimeout(() => setUiShake(false), 380);
  }, []);

  useEffect(() => {
    if (NativeBridge.isNativePlatform()) return;
    const onResize = () => setIsDesktopViewport(window.innerWidth >= 640);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (projectHubOpenRef.current || rankModalOpenRef.current) return;
        setFullscreenPreview(false);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // ─── Virtual Multimeter & Oscilloscope State ──────────────────────────────
  const [probeMode, setProbeMode] = useState<boolean>(false);
  const [redProbe, setRedProbe] = useState<ProbeTarget | null>(null);
  const [blackProbe, setBlackProbe] = useState<ProbeTarget | null>(null);
  const [multimeterReading, setMultimeterReading] = useState<MultimeterReading | null>(null);

  // ─── Debugger State ───────────────────────────────────────────────────────
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set());
  const [executionSpeed, setExecutionSpeed] = useState<ExecutionSpeed>(1);
  const [debugState, setDebugState] = useState<DebugState>({
    currentLine: null,
    paused: false,
    variables: {},
  });

  const [pendingPin, setPendingPin] = useState<{ ref: PinRef; label: string } | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [hoverPin, setHoverPin] = useState<{ label: string; hint?: string; x: number; y: number } | null>(null);

  // ─── Live Mutable Refs for 60 FPS / Interpreter Bridge ────────────────────
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const workbenchRef = useRef<ThreeWorkbench | null>(null);
  const interpreterRef = useRef<ArduinoInterpreter | null>(null);

  const componentsRef = useRef<CircuitComponent[]>(components);
  const wiresRef = useRef<JumperWire[]>(wires);
  const isRunningRef = useRef<boolean>(isRunning);
  const roverArenaModeRef = useRef<boolean>(roverArenaMode);
  roverArenaModeRef.current = roverArenaMode;
  const stageModeRef = useRef<boolean>(stageMode);
  stageModeRef.current = stageMode;
  const activeProjectIdRef = useRef<string>(activeProjectId);
  activeProjectIdRef.current = activeProjectId;
  const breakpointsRef = useRef<Set<number>>(breakpoints);
  const executionSpeedRef = useRef<ExecutionSpeed>(executionSpeed);
  const pinStatesRef = useRef<Record<ArduinoPinId, PinElectricalState>>(createInitialPinStates());
  const pinInputsRef = useRef<Record<string, { digital: 0 | 1; analog: number }>>({});
  const servoPinsRef = useRef<Map<string, ArduinoPinId>>(new Map());
  const lcdLinesRef = useRef<[string, string]>(['                ', '                ']);
  const lcdCursorRef = useRef<{ col: number; row: number }>({ col: 0, row: 0 });
  const oledStagingRef = useRef<OledDrawCommand[]>([]);
  const oledCommittedRef = useRef<OledDrawCommand[]>([]);
  const oledVersionRef = useRef<number>(0);
  const oledCursorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sevenSegOverrideRef = useRef<{ digit: number | null; dp: boolean }>({ digit: null, dp: false });
  const getDhtRef = useRef<(pin?: ArduinoPinId) => { temperature: number; humidity: number }>(() => ({
    temperature: 24,
    humidity: 55,
  }));
  const serialLineBufferRef = useRef<string>('');
  const getUltrasonicRef = useRef<(t: ArduinoPinId, e: ArduinoPinId) => number>(() => 42);
  const burntAlertsSentRef = useRef<Set<string>>(new Set());
  const lastToneFreqsRef = useRef<Map<string, number>>(new Map());

  componentsRef.current = components;
  wiresRef.current = wires;
  isRunningRef.current = isRunning;
  breakpointsRef.current = breakpoints;
  executionSpeedRef.current = executionSpeed;

  const activeProject = useMemo(
    () => findProjectById(activeProjectId),
    [activeProjectId]
  );

  const engineerRank = useMemo(() => getEngineerRank(xpTotal), [xpTotal]);

  const missingRequiredTypes = useMemo(() => {
    if (!challengeMode) return [];
    const present = new Set(components.map((c) => c.type));
    return activeProject.challengeChecks.requiredTypes.filter((t) => !present.has(t));
  }, [challengeMode, components, activeProject]);

  const highlightedComponentTypes = useMemo(
    () => (challengeMode && hintLevel >= 1 ? new Set<ComponentType>(missingRequiredTypes) : new Set<ComponentType>()),
    [challengeMode, hintLevel, missingRequiredTypes]
  );

  const missingProjectWires = useMemo<JumperWire[]>(() => {
    if (!challengeMode) return [];

    // Map template component IDs (e.g. 'res_r') to user-spawned component IDs of the same type
    const templateToUserId = new Map<string, string>();
    const usedUserIds = new Set<string>();

    for (const tc of activeProject.components) {
      if (components.some((uc) => uc.id === tc.id)) {
        templateToUserId.set(tc.id, tc.id);
        usedUserIds.add(tc.id);
      }
    }
    for (const tc of activeProject.components) {
      if (templateToUserId.has(tc.id)) continue;
      const match = components.find((uc) => uc.type === tc.type && !usedUserIds.has(uc.id));
      if (match) {
        templateToUserId.set(tc.id, match.id);
        usedUserIds.add(match.id);
      }
    }

    const remapPin = (pin: PinRef): PinRef | null => {
      if (!pin.startsWith('comp:')) return pin;
      const parts = pin.split(':');
      if (parts.length < 3) return null;
      const userId = templateToUserId.get(parts[1]);
      if (!userId) return null;
      return `comp:${userId}:${parts.slice(2).join(':')}`;
    };

    const result: JumperWire[] = [];
    for (const tw of activeProject.wires) {
      const from = remapPin(tw.from);
      const to = remapPin(tw.to);
      if (!from || !to) continue;

      const alreadyConnected = wires.some(
        (w) => (w.from === from && w.to === to) || (w.from === to && w.to === from)
      );
      if (!alreadyConnected) {
        result.push({ id: `ghost_${tw.id}`, from, to, color: tw.color });
      }
    }
    return result;
  }, [challengeMode, activeProject, components, wires]);

  const ghostWires = useMemo<JumperWire[]>(
    () => (challengeMode && ghostWiresVisible ? missingProjectWires : []),
    [challengeMode, ghostWiresVisible, missingProjectWires]
  );

  const ghostWiresRef = useRef<JumperWire[]>(ghostWires);
  ghostWiresRef.current = ghostWires;

  const syntaxErrors = useMemo(() => validateArduinoCode(code), [code]);

  // ─── Toast / Alert Helper ─────────────────────────────────────────────────
  const pushAlert = useCallback(
    (severity: CircuitAlert['severity'], title: string, message: string, autoMs = 4500) => {
      const id = `al_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setAlerts((prev) => [{ id, severity, title, message, timestamp: Date.now() }, ...prev].slice(0, 4));
      if (autoMs > 0) {
        window.setTimeout(() => {
          setAlerts((prev) => prev.filter((a) => a.id !== id));
        }, autoMs);
      }
    },
    []
  );

  // ─── Hardware Bridge for ArduinoInterpreter ───────────────────────────────
  const buildBridge = useCallback((): ArduinoHardwareBridge => {
    const appendSerial = (text: string, newline: boolean) => {
      workbenchRef.current?.flashTxLed();
      if (!newline) {
        serialLineBufferRef.current += text;
        return;
      }
      const fullLine = serialLineBufferRef.current + text;
      serialLineBufferRef.current = '';
      const now = new Date();
      const ts = `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}.${String(Math.floor(now.getMilliseconds() / 100))}`;
      setSerialLogs((prev) => [
        ...prev.slice(-140),
        { id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, timestamp: ts, text: fullLine },
      ]);
    };

    return {
      pinMode: (pin: ArduinoPinId, mode: PinMode) => {
        const st = pinStatesRef.current[pin];
        if (st) st.mode = mode;
      },
      digitalWrite: (pin: ArduinoPinId, value: 0 | 1) => {
        const st = pinStatesRef.current[pin];
        if (!st) return;
        st.mode = 'OUTPUT';
        st.digitalValue = value;
        st.pwmValue = null;
        st.voltage = value ? 5 : 0;
      },
      digitalRead: (pin: ArduinoPinId) => {
        return pinInputsRef.current[pin]?.digital ?? 0;
      },
      analogWrite: (pin: ArduinoPinId, value: number) => {
        const st = pinStatesRef.current[pin];
        if (!st) return;
        st.mode = 'OUTPUT';
        st.pwmValue = value;
        st.digitalValue = value > 127 ? 1 : 0;
        st.voltage = (value / 255) * 5;
      },
      analogRead: (pin: ArduinoPinId) => {
        const val = pinInputsRef.current[pin]?.analog ?? 0;
        const st = pinStatesRef.current[pin];
        if (st) {
          st.analogValue = val;
          st.voltage = (val / 1023) * 5;
        }
        return val;
      },
      servoAttach: (servoName: string, pin: ArduinoPinId) => {
        servoPinsRef.current.set(servoName, pin);
        const st = pinStatesRef.current[pin];
        if (st) st.mode = 'OUTPUT';
      },
      servoWrite: (servoName: string, angle: number) => {
        const clamped = Math.max(0, Math.min(180, Math.round(angle)));
        const pin = servoPinsRef.current.get(servoName) ?? servoPinsRef.current.values().next().value;
        if (!pin) return;
        const st = pinStatesRef.current[pin];
        if (st) {
          const prev = st.activeServoAngle ?? 0;
          if (Math.abs(clamped - prev) >= 3) {
            audioSynth.playServoHum(clamped - prev);
          }
          st.activeServoAngle = clamped;
          st.voltage = 2.5;
        }
      },
      tone: (pin: ArduinoPinId, freq: number, durationMs?: number) => {
        const st = pinStatesRef.current[pin];
        if (st) {
          st.mode = 'OUTPUT';
          st.activeToneFreq = Math.round(freq);
          st.voltage = 2.5;
        }
        if (durationMs && durationMs > 0) {
          window.setTimeout(() => {
            const cur = pinStatesRef.current[pin];
            if (cur && cur.activeToneFreq === Math.round(freq)) {
              cur.activeToneFreq = 0;
              cur.voltage = 0;
            }
          }, durationMs);
        }
      },
      noTone: (pin: ArduinoPinId) => {
        const st = pinStatesRef.current[pin];
        if (st) {
          st.activeToneFreq = 0;
          st.voltage = 0;
        }
      },
      lcdClear: () => {
        lcdLinesRef.current = ['                ', '                '];
        lcdCursorRef.current = { col: 0, row: 0 };
      },
      lcdSetCursor: (col: number, row: number) => {
        lcdCursorRef.current = {
          col: Math.max(0, Math.min(15, Math.floor(col))),
          row: Math.max(0, Math.min(1, Math.floor(row))),
        };
      },
      lcdPrint: (text: string) => {
        const { col, row } = lcdCursorRef.current;
        const chars = lcdLinesRef.current[row].padEnd(16, ' ').split('');
        for (let i = 0; i < text.length && col + i < 16; i++) {
          chars[col + i] = text[i];
        }
        lcdLinesRef.current[row] = chars.join('').slice(0, 16);
        lcdCursorRef.current.col = Math.min(16, col + text.length);
      },
      oledClear: () => {
        oledStagingRef.current = [];
        oledCursorRef.current = { x: 0, y: 0 };
      },
      oledSetCursor: (x: number, y: number) => {
        oledCursorRef.current = {
          x: Math.max(0, Math.min(127, Math.floor(x))),
          y: Math.max(0, Math.min(63, Math.floor(y))),
        };
      },
      oledPrint: (text: string) => {
        const hasNewline = text.endsWith('\n');
        const clean = hasNewline ? text.slice(0, -1) : text;
        const { x, y } = oledCursorRef.current;
        if (clean.length > 0) {
          oledStagingRef.current.push({ op: 'text', x, y, text: clean });
        }
        if (hasNewline) {
          oledCursorRef.current = { x: 0, y: Math.min(56, y + 10) };
        } else {
          oledCursorRef.current = { x: Math.min(127, x + clean.length * 6), y };
        }
      },
      oledDrawRect: (x: number, y: number, w: number, h: number) => {
        oledStagingRef.current.push({ op: 'rect', x, y, w, h });
      },
      oledDrawCircle: (x: number, y: number, r: number) => {
        oledStagingRef.current.push({ op: 'circle', x, y, r });
      },
      oledDrawLine: (x1: number, y1: number, x2: number, y2: number) => {
        oledStagingRef.current.push({ op: 'line', x1, y1, x2, y2 });
      },
      oledDisplay: () => {
        oledCommittedRef.current = [...oledStagingRef.current];
        oledVersionRef.current += 1;
      },
      dhtReadTemperature: (pin?: ArduinoPinId) => {
        return getDhtRef.current(pin).temperature;
      },
      dhtReadHumidity: (pin?: ArduinoPinId) => {
        return getDhtRef.current(pin).humidity;
      },
      displayDigit: (num: number, dp = false) => {
        sevenSegOverrideRef.current = {
          digit: num >= 0 && num <= 9 ? Math.trunc(num) : null,
          dp: Boolean(dp),
        };
      },
      serialBegin: () => {
        // Ready at 9600 baud
      },
      serialPrint: appendSerial,
      readUltrasonic: (trig: ArduinoPinId, echo: ArduinoPinId) => {
        return getUltrasonicRef.current(trig, echo);
      },
    };
  }, []);

  // ─── Initialize Three.js Workbench ────────────────────────────────────────
  const pendingPinRef = useRef<{ ref: PinRef; label: string } | null>(null);
  pendingPinRef.current = pendingPin;
  const probeModeRef = useRef<boolean>(probeMode);
  probeModeRef.current = probeMode;
  const redProbeRef = useRef<ProbeTarget | null>(redProbe);
  redProbeRef.current = redProbe;
  const blackProbeRef = useRef<ProbeTarget | null>(blackProbe);
  blackProbeRef.current = blackProbe;
  const wasContinuityRef = useRef<boolean>(false);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const wb = new ThreeWorkbench(host, {
      onPinTap: (pinRef, label) => {
        if (probeModeRef.current) {
          setPendingPin(null);
          setSelectedWireId(null);
          setSelectedComponentId(null);

          if (!redProbeRef.current || (redProbeRef.current && blackProbeRef.current)) {
            setRedProbe({ ref: pinRef, label });
            setBlackProbe(null);
            setMultimeterReading(null);
            wasContinuityRef.current = false;
            audioSynth.playButtonClick(true);
            NativeBridge.hapticLight();
          } else {
            setBlackProbe({ ref: pinRef, label });
            wasContinuityRef.current = false;
            audioSynth.playWireSnap();
            NativeBridge.hapticMedium();
          }
          return;
        }

        const currentPending = pendingPinRef.current;
        if (!currentPending) {
          setPendingPin({ ref: pinRef, label });
          setSelectedWireId(null);
          setSelectedComponentId(null);
          audioSynth.playButtonClick(true);
          NativeBridge.hapticLight();
          return;
        }
        if (currentPending.ref === pinRef) {
          setPendingPin(null);
          NativeBridge.hapticLight();
          return;
        }
        // Create new jumper wire between currentPending.ref and pinRef
        const matchedGhost = ghostWiresRef.current.some(
          (gw) =>
            (gw.from === currentPending.ref && gw.to === pinRef) ||
            (gw.from === pinRef && gw.to === currentPending.ref)
        );
        const isDuplicate = wiresRef.current.some(
          (w) =>
            (w.from === currentPending.ref && w.to === pinRef) ||
            (w.from === pinRef && w.to === currentPending.ref)
        );
        if (!isDuplicate) {
          setWires((prev) => {
            const duplicate = prev.some(
              (w) =>
                (w.from === currentPending.ref && w.to === pinRef) ||
                (w.from === pinRef && w.to === currentPending.ref)
            );
            if (duplicate) return prev;
            const color = getAutoWireColor(currentPending.ref, pinRef, prev.length);
            return [
              ...prev,
              {
                id: `wire_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                from: currentPending.ref,
                to: pinRef,
                color,
              },
            ];
          });
          customWireCountRef.current += 1;
          try {
            localStorage.setItem(CUSTOM_WIRES_KEY, String(customWireCountRef.current));
          } catch {
            // ignore
          }
          if (customWireCountRef.current >= 5) {
            unlockBadgeRef.current('wire-smith');
          }
        }
        if (matchedGhost) {
          audioSynth.playGhostMatchChime();
        } else {
          audioSynth.playWireSnap();
        }
        NativeBridge.hapticMedium();
        setPendingPin(null);
      },
      onWireTap: (wireId) => {
        if (pendingPinRef.current) return;
        setSelectedWireId((prev) => (prev === wireId ? null : wireId));
        setSelectedComponentId(null);
        audioSynth.playButtonClick(true);
        NativeBridge.hapticLight();
      },
      onComponentTap: (componentId) => {
        if (pendingPinRef.current) return;
        setSelectedComponentId(componentId);
        setSelectedWireId(null);
      },
      onComponentMove: (componentId, position) => {
        setComponents((prev) =>
          prev.map((c) => (c.id === componentId ? { ...c, position } : c))
        );
        setSelectedComponentId(componentId);
        setSelectedWireId(null);
        audioSynth.playWireSnap();
        NativeBridge.hapticMedium();
      },
      onButtonPressChange: (componentId, pressed) => {
        audioSynth.playButtonClick(pressed);
        if (pressed) {
          NativeBridge.hapticMedium();
        } else {
          NativeBridge.hapticLight();
        }
        setComponents((prev) =>
          prev.map((c) => (c.id === componentId ? { ...c, state: { ...c.state, pressed } } : c))
        );
        if (componentId === 'btn_react' && pressed && activeProjectIdRef.current === 'reaction-time-game') {
          handleReactionSmashRef.current();
        }
      },
      onSwitchToggle: (componentId) => {
        audioSynth.playButtonClick(true);
        NativeBridge.hapticLight();
        setComponents((prev) =>
          prev.map((c) =>
            c.id === componentId ? { ...c, state: { ...c.state, pressed: !c.state.pressed } } : c
          )
        );
      },
      onPotentiometerChange: (componentId, value) => {
        setComponents((prev) =>
          prev.map((c) =>
            c.id === componentId ? { ...c, state: { ...c.state, potValue: value } } : c
          )
        );
      },
      onObstacleDistanceChange: (componentId, distanceCm) => {
        setComponents((prev) =>
          prev.map((c) =>
            c.id === componentId ? { ...c, state: { ...c.state, distanceCm } } : c
          )
        );
      },
      onLightLevelChange: (componentId, lightLevel) => {
        setComponents((prev) =>
          prev.map((c) =>
            c.id === componentId ? { ...c, state: { ...c.state, lightLevel } } : c
          )
        );
      },
      onBoardResetTap: () => {
        audioSynth.playButtonClick(true);
        stopSimulation();
        pushAlert('info', 'Arduino Reset', 'Reset button pressed — MCU restarted.');
      },
      onHoverPinChange: (info) => {
        setHoverPin(info);
      },
    });

    workbenchRef.current = wb;
    wb.setLabelsVisible(showLabels);
    wb.setPerformanceMode(performanceMode);
    wb.setXrayMode(xrayMode);
    wb.setDrawerOpen(drawerOpen, true);
    wb.syncCircuit(componentsRef.current, wiresRef.current);

    return () => {
      wb.dispose();
      workbenchRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync 3D circuit geometry whenever components or wires change
  useEffect(() => {
    workbenchRef.current?.syncCircuit(components, wires);
  }, [components, wires]);

  // Sync Challenge Mode translucent 3D ghost wires
  useEffect(() => {
    workbenchRef.current?.syncGhostWires(ghostWires);
  }, [ghostWires]);

  useEffect(() => {
    workbenchRef.current?.setPendingPin(pendingPin?.ref ?? null);
  }, [pendingPin]);

  useEffect(() => {
    workbenchRef.current?.setSelectedWire(selectedWireId);
  }, [selectedWireId]);

  useEffect(() => {
    workbenchRef.current?.setLabelsVisible(showLabels);
  }, [showLabels]);

  useEffect(() => {
    workbenchRef.current?.setPerformanceMode(performanceMode);
    try {
      localStorage.setItem(PERF_MODE_KEY, String(performanceMode));
    } catch {
      // ignore storage errors
    }
  }, [performanceMode]);

  useEffect(() => {
    workbenchRef.current?.setXrayMode(xrayMode);
    try {
      localStorage.setItem(XRAY_MODE_KEY, String(xrayMode));
    } catch {
      // ignore storage errors
    }
  }, [xrayMode]);

  // Auto-clear Code -> 3D highlight beacons when code drawer is closed or switched away
  useEffect(() => {
    if (!drawerOpen || activeTab !== 'code') {
      workbenchRef.current?.setCodeHighlightPins([], []);
    }
  }, [drawerOpen, activeTab]);

  useEffect(() => {
    workbenchRef.current?.setDrawerOpen(drawerOpen, false);
  }, [drawerOpen]);

  useEffect(() => {
    workbenchRef.current?.setProbeMode(probeMode);
  }, [probeMode]);

  // ─── Capacitor Android Native Polish (StatusBar + Hardware Back Button) ───
  const shareCardUrlRef = useRef<string | null>(shareCardUrl);
  shareCardUrlRef.current = shareCardUrl;
  const projectHubOpenRef = useRef<boolean>(projectHubOpen);
  projectHubOpenRef.current = projectHubOpen;
  const rankModalOpenRef = useRef<boolean>(rankModalOpen);
  rankModalOpenRef.current = rankModalOpen;
  const challengeModalRef = useRef<{ title: string; stars: number } | null>(challengeCompleteModal);
  challengeModalRef.current = challengeCompleteModal;
  const drawerOpenRef = useRef<boolean>(drawerOpen);
  drawerOpenRef.current = drawerOpen;
  const lastBackTapRef = useRef<number>(0);

  // Just-in-time AdMob preloads (high show rate, zero wasted cold-start requests)
  useEffect(() => {
    if (projectHubOpen && !monetization.isPro) {
      monetizationService.prepareRewardedOnIntent();
      monetizationService.prepareInterstitialOnIntent();
    }
  }, [projectHubOpen, monetization.isPro]);

  useEffect(() => {
    if (shareCardUrl && !monetization.adsRemoved) {
      monetizationService.prepareInterstitialOnIntent();
    }
  }, [shareCardUrl, monetization.adsRemoved]);

  useEffect(() => {
    if (drawerOpen && activeTab === 'learn' && !monetization.adsRemoved) {
      monetizationService.prepareInterstitialOnIntent();
    }
  }, [drawerOpen, activeTab, monetization.adsRemoved]);

  useEffect(() => {
    NativeBridge.configureStatusBar();
    const unsubMonetization = monetizationService.subscribe((next) => {
      setMonetization(next);
    });
    monetizationService.initialize().then(() => {
      monetizationService.showBanner().catch(() => {});
    });

    const unregister = NativeBridge.registerBackButtonHandler(() => {
      // 1. Close open modals or drawer first
      if (shareCardUrlRef.current) {
        setShareCardUrl(null);
        NativeBridge.hapticLight();
        return true;
      }
      if (projectHubOpenRef.current) {
        setProjectHubOpen(false);
        NativeBridge.hapticLight();
        return true;
      }
      if (rankModalOpenRef.current) {
        setRankModalOpen(false);
        NativeBridge.hapticLight();
        return true;
      }
      if (challengeModalRef.current) {
        setChallengeCompleteModal(null);
        NativeBridge.hapticLight();
        return true;
      }
      if (drawerOpenRef.current) {
        setDrawerOpen(false);
        NativeBridge.hapticLight();
        return true;
      }

      // 2. Cancel pending wire second
      if (pendingPinRef.current) {
        setPendingPin(null);
        NativeBridge.hapticLight();
        return true;
      }

      // 3. Double-tap at root to exit app
      const now = Date.now();
      if (now - lastBackTapRef.current < 2000) {
        return false; // triggers NativeBridge -> CapApp.exitApp()
      }
      lastBackTapRef.current = now;
      NativeBridge.hapticLight();
      pushAlert('info', 'Press Back Again', 'Tap Back again to exit ArduinoLab 3D.', 2000);
      return true;
    });

    return () => {
      unsubMonetization();
      unregister();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    workbenchRef.current?.setProbes(redProbe?.ref ?? null, blackProbe?.ref ?? null);
  }, [redProbe, blackProbe]);

  useEffect(() => {
    workbenchRef.current?.setRoverArenaMode(roverArenaMode);
  }, [roverArenaMode]);

  useEffect(() => {
    if (roverArenaMode) return;
    workbenchRef.current?.setStageMode(stageMode, activeProjectId);
  }, [stageMode, activeProjectId, roverArenaMode]);

  // ─── Automatic Gamification Badge Triggers ────────────────────────────────
  useEffect(() => {
    if (redProbe && blackProbe && multimeterReading) {
      unlockBadge('scope-scientist');
    }
  }, [redProbe, blackProbe, multimeterReading, unlockBadge]);

  useEffect(() => {
    if (stageMode || roverArenaMode) {
      unlockBadge('stage-explorer');
    }
  }, [stageMode, roverArenaMode, unlockBadge]);

  useEffect(() => {
    if (completedChallenges.size >= 5) {
      unlockBadge('master-maker');
    }
  }, [completedChallenges.size, unlockBadge]);

  // Turn off Solar Tracker auto-sweep if switching project or leaving Live 3D Stage
  useEffect(() => {
    if (!stageMode || activeProjectId !== 'solar-tracker-bot') {
      setSolarAutoSweep(false);
    }
  }, [stageMode, activeProjectId]);

  // Smoothly sweep the 3D Sun Orb across East (165°) ↔ West (15°) when Auto Sweep is ON
  useEffect(() => {
    if (!solarAutoSweep || !stageMode || activeProjectId !== 'solar-tracker-bot') return;
    let t = 0;
    const id = window.setInterval(() => {
      t += 0.045;
      const angle = Math.round(90 + Math.sin(t) * 68); // 22° .. 158°
      workbenchRef.current?.setSolarSunAngle(angle);
    }, 60);
    return () => window.clearInterval(id);
  }, [solarAutoSweep, stageMode, activeProjectId]);

  // ─── Reaction Time Reflex Game Core Handler & Space Shortcut ─────────────
  const handleReactionSmash = useCallback(() => {
    if (activeProjectIdRef.current !== 'reaction-time-game') return;
    if (!isRunningRef.current) {
      pushAlert('info', 'Press RUN first', 'Start the simulation, wait for GREEN + beep, then smash!');
      return;
    }

    const now = performance.now();
    const currentPhase = reactionPhaseRef.current;

    if (currentPhase === 'WAIT') {
      // False-start detection!
      reactionPhaseRef.current = 'FOUL';
      reactionNewBestRef.current = false;
      reactionHoldUntilRef.current = now + 900;
      setReactionPhase('FOUL');
      setReactionIsNewBest(false);
      audioSynth.playErrorBuzz();
      NativeBridge.hapticHeavy();
      pushAlert('error', 'Too Early!', 'False start! Wait until the Green LED lights up.');
      workbenchRef.current?.setReactionGameState({
        phase: 'FOUL',
        lastMs: reactionLastRef.current,
        bestMs: reactionBestRef.current,
        isNewBest: false,
      });
      return;
    }

    if (currentPhase === 'GO' && reactionGoStartRef.current !== null) {
      const elapsedMs = Math.max(1, Math.round(now - reactionGoStartRef.current));
      reactionGoStartRef.current = null;
      reactionLastRef.current = elapsedMs;
      setReactionLastMs(elapsedMs);

      const prevBest = reactionBestRef.current;
      const isNewBest = prevBest === null || elapsedMs < prevBest;
      if (isNewBest) {
        reactionBestRef.current = elapsedMs;
        setReactionBestMs(elapsedMs);
        try {
          localStorage.setItem(REACTION_BEST_KEY, String(elapsedMs));
        } catch {
          // ignore storage quota errors
        }
        audioSynth.playSuccessChime();
        NativeBridge.hapticHeavy();
        const tier =
          elapsedMs < 180 ? 'GODLIKE' : elapsedMs < 250 ? 'PRO' : elapsedMs < 350 ? 'FAST' : 'GOOD';
        pushAlert('success', `New Personal Best: ${elapsedMs} ms!`, `${tier} reflex speed saved! Tap Share Score to brag.`);
      } else {
        audioSynth.playWireSnap();
        NativeBridge.hapticMedium();
      }

      reactionNewBestRef.current = isNewBest;
      reactionPhaseRef.current = 'RESULT';
      reactionHoldUntilRef.current = now + 1500;
      setReactionIsNewBest(isNewBest);
      setReactionPhase('RESULT');
      workbenchRef.current?.setReactionGameState({
        phase: 'RESULT',
        lastMs: elapsedMs,
        bestMs: reactionBestRef.current,
        isNewBest,
      });
    }
  }, [pushAlert]);

  const handleReactionSmashRef = useRef(handleReactionSmash);
  handleReactionSmashRef.current = handleReactionSmash;

  const handleReactionButtonPress = useCallback((pressed: boolean) => {
    audioSynth.playButtonClick(pressed);
    if (pressed) {
      NativeBridge.hapticMedium();
      handleReactionSmashRef.current();
    } else {
      NativeBridge.hapticLight();
    }
    setComponents((prev) =>
      prev.map((c) => (c.id === 'btn_react' ? { ...c, state: { ...c.state, pressed } } : c))
    );
  }, []);

  // Reset reflex transient state when switching projects
  useEffect(() => {
    if (activeProjectId !== 'reaction-time-game') {
      reactionGoStartRef.current = null;
      reactionHoldUntilRef.current = 0;
      reactionPhaseRef.current = 'READY';
      reactionNewBestRef.current = false;
      setReactionPhase('READY');
      setReactionIsNewBest(false);
    }
  }, [activeProjectId]);

  // Keyboard Space shortcut for Reaction Time Game (ignored when typing in editor/inputs)
  useEffect(() => {
    if (activeProjectId !== 'reaction-time-game') return;

    const isEditableTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      e.preventDefault();
      handleReactionButtonPress(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;
      handleReactionButtonPress(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeProjectId, handleReactionButtonPress]);

  // ─── Real-Time Electrical Solver Loop (20 Hz 3D/audio, ~5 Hz dirty-checked React UI) ───
  useEffect(() => {
    let uiTick = 0;
    let lastRunning = isRunningRef.current;
    let lastPinSig = '';
    let lastStageSig = '';
    let lastRoverSig = '';
    let lastMeterSig = '';

    const interval = window.setInterval(() => {
      if (document.hidden) return;

      const result = solveCircuit(componentsRef.current, wiresRef.current, {
        pins: pinStatesRef.current,
        lcdLines: lcdLinesRef.current,
        oledCommands: oledCommittedRef.current,
        oledVersion: oledVersionRef.current,
        sevenSegOverride: sevenSegOverrideRef.current,
        isRunning: isRunningRef.current,
      });

      pinInputsRef.current = result.pinInputs;
      getDhtRef.current = result.getDhtReading;
      workbenchRef.current?.updatePinStates(pinStatesRef.current);

      const runningChanged = isRunningRef.current !== lastRunning;
      lastRunning = isRunningRef.current;
      const shouldUpdateUi = runningChanged || uiTick % 4 === 0;
      uiTick++;

      if (stageModeRef.current && workbenchRef.current) {
        if (activeProjectIdRef.current === 'reaction-time-game') {
          const now = performance.now();
          const running = isRunningRef.current;
          const waitLed = result.componentStates['led_wait']?.brightness ?? 0;
          const goLed = result.componentStates['led_go']?.brightness ?? 0;

          let nextPhase = reactionPhaseRef.current;
          if (!running) {
            reactionGoStartRef.current = null;
            if (nextPhase !== 'READY' && now >= reactionHoldUntilRef.current) {
              nextPhase = 'READY';
            }
          } else if (goLed > 0.2) {
            if (reactionGoStartRef.current === null) {
              reactionGoStartRef.current = now;
            }
            if (nextPhase !== 'GO' && now >= reactionHoldUntilRef.current) {
              nextPhase = 'GO';
            }
          } else if (waitLed > 0.2) {
            reactionGoStartRef.current = null;
            if (nextPhase !== 'WAIT' && now >= reactionHoldUntilRef.current) {
              nextPhase = 'WAIT';
            }
          }

          if (nextPhase !== reactionPhaseRef.current) {
            reactionPhaseRef.current = nextPhase;
            setReactionPhase(nextPhase);
            if (nextPhase !== 'RESULT') {
              reactionNewBestRef.current = false;
              setReactionIsNewBest(false);
            }
          }

          workbenchRef.current.setReactionGameState({
            phase: reactionPhaseRef.current,
            lastMs: reactionLastRef.current,
            bestMs: reactionBestRef.current,
            isNewBest: reactionNewBestRef.current,
          });
        }
        if (shouldUpdateUi) {
          const st = workbenchRef.current.getStageTelemetry();
          const stageSig = `${st.projectId}|${st.primaryLabel}|${st.primaryValue}|${st.secondaryLabel}|${st.secondaryValue}|${st.solarTracker ? `${st.solarTracker.sunAngle}:${st.solarTracker.panelAngle}:${st.solarTracker.efficiency}` : ''}|${st.radarScanner ? `${st.radarScanner.angleDeg}:${st.radarScanner.distanceCm}:${st.radarScanner.status}:${st.radarScanner.blips.length}` : ''}|${st.reactionGame ? `${st.reactionGame.phase}:${st.reactionGame.lastMs}:${st.reactionGame.bestMs}` : ''}`;
          if (stageSig !== lastStageSig) {
            lastStageSig = stageSig;
            setStageTelemetry(st);
          }
        }
      }
      if (roverArenaModeRef.current && workbenchRef.current) {
        getUltrasonicRef.current = () => workbenchRef.current?.getRoverUltrasonicCm() ?? 400;
        workbenchRef.current.setRoverWheelSpeeds(
          result.roverWheelSpeeds.left,
          result.roverWheelSpeeds.right
        );
        if (shouldUpdateUi) {
          const rt = workbenchRef.current.getRoverTelemetry();
          const roverSig = `${rt.distanceCm}|${rt.leftSpeed}|${rt.rightSpeed}|${rt.x.toFixed(1)}|${rt.z.toFixed(1)}|${rt.headingDeg}`;
          if (roverSig !== lastRoverSig) {
            lastRoverSig = roverSig;
            setRoverTelemetry(rt);
          }
        }
      } else if (stageModeRef.current && activeProjectIdRef.current === 'ultrasonic-radar-scanner' && workbenchRef.current) {
        getUltrasonicRef.current = () => workbenchRef.current?.getRadarUltrasonicCm() ?? 120;
      } else {
        getUltrasonicRef.current = result.getUltrasonicDistance;
      }

      // Sync subtle procedural DC motor hum proportional to active motor PWM speed
      const motorIntensity = isRunningRef.current
        ? Math.max(
            Math.abs(result.roverWheelSpeeds.left),
            Math.abs(result.roverWheelSpeeds.right)
          )
        : 0;
      audioSynth.setMotorHum(motorIntensity);

      // Handle newly burnt LEDs (viral POP explosion + smoke + sparks + trauma shake!)
      if (result.newlyBurntLedIds.length > 0) {
        audioSynth.playPopExplosion();
        NativeBridge.hapticHeavy();
        triggerUiShake();
        unlockBadgeRef.current('first-smoke');
        result.newlyBurntLedIds.forEach((id) => {
          workbenchRef.current?.triggerLedBurnEffect(id);
          workbenchRef.current?.triggerShortCircuitEffect(id);
        });
        setComponents((prev) =>
          prev.map((c) =>
            result.newlyBurntLedIds.includes(c.id)
              ? { ...c, state: { ...c.state, burnt: true, brightness: 0 } }
              : c
          )
        );
      }

      // Surface unique alerts (burnout / short circuit)
      for (const al of result.alerts) {
        if (!burntAlertsSentRef.current.has(al.id)) {
          burntAlertsSentRef.current.add(al.id);
          pushAlert(al.severity, al.title, al.message, 6000);
          if (al.severity === 'error' && result.newlyBurntLedIds.length === 0) {
            audioSynth.playPopExplosion();
            NativeBridge.hapticHeavy();
            triggerUiShake();
            workbenchRef.current?.triggerShortCircuitEffect();
          }
        }
      }

      // Sync Piezo Buzzer Web Audio tones
      const activeBuzzers = new Set<string>();
      for (const comp of componentsRef.current) {
        if (comp.type === 'buzzer') {
          const freq = result.componentStates[comp.id]?.buzzerFreq ?? 0;
          if (freq > 0 && isRunningRef.current) {
            activeBuzzers.add(comp.id);
            audioSynth.playTone(comp.id, freq);
            lastToneFreqsRef.current.set(comp.id, freq);
          } else if (lastToneFreqsRef.current.has(comp.id)) {
            audioSynth.stopTone(comp.id);
            lastToneFreqsRef.current.delete(comp.id);
          }
        }
      }

      // Update 3D workbench visuals directly (zero React re-render overhead at 60 FPS)
      const d13 = pinStatesRef.current.D13;
      const pin13Brightness = d13
        ? d13.pwmValue !== null
          ? d13.pwmValue / 255
          : d13.digitalValue
        : 0;
      workbenchRef.current?.updateSimulationVisuals(
        result.componentStates,
        result.activeWireIds,
        pin13Brightness,
        isRunningRef.current
      );

      // Update Pinout Map UI snapshot (~5 Hz throttle + dirty check)
      if (shouldUpdateUi) {
        let pinSig = '';
        const ps = pinStatesRef.current;
        for (const k in ps) {
          const p = ps[k as ArduinoPinId];
          pinSig += `${k}:${p.mode}:${p.digitalValue}:${p.pwmValue ?? ''}:${p.analogValue}:${p.activeServoAngle ?? ''}:${p.activeToneFreq ?? ''}|`;
        }
        if (pinSig !== lastPinSig) {
          lastPinSig = pinSig;
          setPinStates({ ...ps });
        }
      }

      // Update Virtual Multimeter & Oscilloscope differential reading
      if (redProbeRef.current && blackProbeRef.current) {
        const reading = result.measureProbes(redProbeRef.current.ref, blackProbeRef.current.ref);
        if (shouldUpdateUi) {
          const meterSig = `${redProbeRef.current.ref}|${blackProbeRef.current.ref}|${reading.voltageDiff.toFixed(2)}|${reading.redVoltage.toFixed(2)}|${reading.blackVoltage.toFixed(2)}|${reading.continuity ? 1 : 0}|${reading.resistanceOhms ?? ''}|${reading.signalKind}|${reading.pwmDuty ?? ''}|${reading.frequencyHz ?? ''}`;
          if (meterSig !== lastMeterSig) {
            lastMeterSig = meterSig;
            setMultimeterReading(reading);
          }
        }
        if (reading.continuity && !wasContinuityRef.current) {
          audioSynth.playContinuityBeep();
        }
        wasContinuityRef.current = reading.continuity;
      } else {
        lastMeterSig = '';
        wasContinuityRef.current = false;
      }
    }, 50);

    return () => {
      window.clearInterval(interval);
      audioSynth.stopAllTones();
    };
  }, [pushAlert]);

  // ─── Simulation Elapsed Timer ─────────────────────────────────────────────
  useEffect(() => {
    if (!isRunning) {
      setElapsedSec(0);
      return;
    }
    if (debugState.paused) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isRunning, debugState.paused]);

  // ─── Simulation Start / Stop ──────────────────────────────────────────────
  const stopSimulation = useCallback(() => {
    interpreterRef.current?.stop();
    interpreterRef.current = null;
    audioSynth.stopAllTones();
    lastToneFreqsRef.current.clear();
    pinStatesRef.current = createInitialPinStates();
    servoPinsRef.current.clear();
    lcdLinesRef.current = ['                ', '                '];
    lcdCursorRef.current = { col: 0, row: 0 };
    oledStagingRef.current = [];
    oledCommittedRef.current = [];
    oledVersionRef.current += 1;
    oledCursorRef.current = { x: 0, y: 0 };
    sevenSegOverrideRef.current = { digit: null, dp: false };
    serialLineBufferRef.current = '';
    setPinStates(createInitialPinStates());
    setDebugState({ currentLine: null, paused: false, variables: {} });
    setIsRunning(false);
  }, []);

  // ─── Game-Style 3D Tutorial Guide Sync & Auto-Advance ─────────────────────
  useEffect(() => {
    const wb = workbenchRef.current;
    if (!wb) return;
    if (!tutorialActive) {
      wb.setTutorialGuide({ mode: 'none' });
      return;
    }
    const steps = getProjectTutorialSteps(activeProjectId);
    const step = steps[tutorialStep];
    if (step?.guide) {
      wb.setTutorialGuide(step.guide);
    } else {
      wb.setTutorialGuide({ mode: 'none' });
    }
    if (step?.targetSelector === '[data-tour="learn-tab"]' && !drawerOpen) {
      setDrawerOpen(true);
    }
  }, [tutorialActive, tutorialStep, activeProjectId, drawerOpen]);

  useEffect(() => {
    if (!tutorialActive) return;
    const steps = getProjectTutorialSteps(activeProjectId);
    const step = steps[tutorialStep];
    if (step?.id === 'run-sim' && isRunning) {
      audioSynth.playSuccessChime();
      setTutorialStep(1);
    } else if (step?.id === 'learn-tab' && activeTab === 'learn' && drawerOpen) {
      audioSynth.playSuccessChime();
      setTutorialActive(false);
      try {
        localStorage.setItem(TOUR_DONE_KEY, 'true');
      } catch {
        // ignore
      }
    }
  }, [tutorialActive, tutorialStep, activeProjectId, isRunning, activeTab, drawerOpen]);

  const startSimulation = useCallback(() => {
    if (syntaxErrors.length > 0) {
      pushAlert('error', 'Compile Error', `Line ${syntaxErrors[0].line}: ${syntaxErrors[0].message}`);
      setActiveTab('code');
      setDrawerOpen(true);
      return;
    }
    stopSimulation();
    burntAlertsSentRef.current.clear();

    const bridge = buildBridge();
    const interp = new ArduinoInterpreter(
      bridge,
      (err) => {
        pushAlert('error', `Runtime Error (Line ${err.line})`, err.message);
        stopSimulation();
      },
      (nextDebug) => {
        setDebugState(nextDebug);
      }
    );
    interp.setBreakpoints(breakpointsRef.current);
    interp.setExecutionSpeed(executionSpeedRef.current);
    interpreterRef.current = interp;
    setIsRunning(true);
    interp.start(code);
    unlockBadge('first-run');
    if (wires.length > 0) {
      awardXp(10, 'CIRCUIT WORKING!');
    }
  }, [syntaxErrors, stopSimulation, buildBridge, code, pushAlert, wires.length, awardXp, unlockBadge]);

  const handleToggleBreakpoint = useCallback((line: number) => {
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      interpreterRef.current?.setBreakpoints(next);
      return next;
    });
  }, []);

  const handleClearBreakpoints = useCallback(() => {
    const empty = new Set<number>();
    setBreakpoints(empty);
    interpreterRef.current?.setBreakpoints(empty);
  }, []);

  const handleExecutionSpeedChange = useCallback((speed: ExecutionSpeed) => {
    setExecutionSpeed(speed);
    interpreterRef.current?.setExecutionSpeed(speed);
  }, []);

  const handlePauseResume = useCallback(() => {
    const interp = interpreterRef.current;
    if (!interp) return;
    if (interp.isPaused()) {
      interp.resume();
    } else {
      interp.pause();
    }
  }, []);

  const handleStepOver = useCallback(() => {
    interpreterRef.current?.stepOver();
  }, []);

  const handleSendSerial = useCallback((cmd: string) => {
    const trimmed = cmd.trim();
    if (!trimmed) return;
    const now = new Date();
    const ts = `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}.${String(Math.floor(now.getMilliseconds() / 100))}`;
    setSerialLogs((prev) => [
      ...prev.slice(-140),
      {
        id: `sin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        text: `> ${trimmed}`,
        isInput: true,
      },
    ]);
    interpreterRef.current?.pushSerialInput(trimmed);
  }, []);

  const handleToggleRun = () => {
    NativeBridge.hapticLight();
    if (isRunning) stopSimulation();
    else startSimulation();
  };

  // ─── Project Selection & Challenge Mode ───────────────────────────────────
  const applySelectProject = useCallback((projectId: string, asChallenge: boolean) => {
    NativeBridge.hapticLight();
    stopSimulation();
    const targetProject = findProjectById(projectId);
    const data = cloneProject(targetProject);
    const effectiveChallenge = targetProject.isSandbox ? false : asChallenge;

    setActiveProjectId(data.project.id);
    setTutorialStep(0);
    setChallengeMode(effectiveChallenge);
    setHintLevel(0);
    setGhostWiresVisible(false);
    setPendingPin(null);
    setSelectedWireId(null);
    setSelectedComponentId(null);
    workbenchRef.current?.setCodeHighlightPins([], []);
    setRedProbe(null);
    setBlackProbe(null);
    setMultimeterReading(null);
    wasContinuityRef.current = false;
    setBreakpoints(new Set());
    burntAlertsSentRef.current.clear();
    setSerialLogs([]);

    if (targetProject.isSandbox) {
      setRoverArenaMode(false);
      setStageMode(false);
      setComponents([]);
      setWires([]);
      setBlocks(data.blocks);
      setCode(data.code);
      setActiveTab('components');
      setDrawerOpen(true);
      setActiveCameraPreset('iso');
      workbenchRef.current?.setCameraPreset('iso');
      pushAlert(
        'success',
        'Blank Sandbox Ready',
        'Spawn 3D parts from the tray below and tap Pin A → Pin B to wire your circuit!',
        4500
      );
      return;
    }

    if (effectiveChallenge) {
      setRoverArenaMode(false);
      setStageMode(false);
      // Challenge mode gives an empty workbench + starter template to build yourself!
      setComponents([]);
      setWires([]);
      setBlocks([
        { id: 'c_setup', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
        { id: 'c_loop', section: 'loop', kind: 'delay', params: { ms: 200 } },
      ]);
      setCode(`// CHALLENGE: ${data.project.title}\n// Goal: ${data.project.challengeGoal}\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  delay(200);\n}`);
      pushAlert('info', `Challenge Started: ${data.project.title}`, data.project.challengeGoal, 6000);
    } else {
      setComponents(data.components);
      setWires(data.wires);
      setBlocks(data.blocks);
      setCode(data.code);
      setStageMode(false);
      setRoverArenaMode(Boolean(data.project.launchRoverArena));
      pushAlert('success', `Loaded: ${data.project.title}`, data.project.description, 4500);
    }
  }, [pushAlert, stopSimulation]);

  const handleSelectProject = (projectId: string, asChallenge: boolean) => {
    const targetProject = findProjectById(projectId);
    if (!monetizationService.isProjectUnlocked(targetProject.id, targetProject.difficulty)) {
      NativeBridge.hapticLight();
      setRewardGate({
        kind: 'project',
        projectId: targetProject.id,
        title: `Unlock "${targetProject.title}"`,
        subtitle: `${targetProject.difficulty} mission — watch a short ad to unlock for this session, or upgrade to PRO to unlock all 9+ projects permanently.`,
        onUnlocked: () => applySelectProject(projectId, asChallenge),
      });
      setProModalOpen(true);
      return;
    }
    applySelectProject(projectId, asChallenge);
  };

  const handleVerifyChallenge = () => {
    if (activeProject.isSandbox) return;
    const checks = activeProject.challengeChecks;
    const presentTypes = new Set(components.map((c) => c.type));
    const missing = checks.requiredTypes.filter((t) => !presentTypes.has(t));

    if (missing.length > 0) {
      pushAlert('warning', 'Missing Parts', `Add required component(s): ${missing.join(', ')}`);
      return;
    }
    if (wires.length < checks.minWires) {
      pushAlert('warning', 'Incomplete Wiring', `Need at least ${checks.minWires} jumper wires (currently ${wires.length}).`);
      return;
    }
    if (syntaxErrors.length > 0) {
      pushAlert('error', 'Fix Code Errors', `Line ${syntaxErrors[0].line}: ${syntaxErrors[0].message}`);
      return;
    }
    const missingCode = (checks.codeMustContain ?? []).filter((kw) => !code.includes(kw));
    if (missingCode.length > 0) {
      pushAlert('warning', 'Code Incomplete', `Your sketch should use: ${missingCode.join(', ')}`);
      return;
    }

    // Success! Award 3 Stars (0 hints), 2 Stars (1-2 hints), or 1 Star (3 hints)
    const stars = hintLevel === 0 ? 3 : hintLevel <= 2 ? 2 : 1;
    audioSynth.playSuccessChime();
    NativeBridge.hapticHeavy();
    awardXp(50, 'CHALLENGE COMPLETE!');
    const nextDone = new Set(completedChallenges);
    nextDone.add(activeProject.id);
    setCompletedChallenges(nextDone);
    setProjectStars((prev) => {
      const best = Math.max(prev[activeProject.id] ?? 0, stars);
      const nextStars = { ...prev, [activeProject.id]: best };
      try {
        localStorage.setItem(STARS_KEY, JSON.stringify(nextStars));
      } catch {
        // ignore storage errors
      }
      return nextStars;
    });
    try {
      localStorage.setItem(CHALLENGES_KEY, JSON.stringify(Array.from(nextDone)));
    } catch {
      // ignore storage errors
    }
    if (hintLevel === 0) {
      unlockBadge('zero-hint-hero');
    }
    if (nextDone.size >= 5) {
      unlockBadge('master-maker');
    }
    setChallengeCompleteModal({ title: activeProject.title, stars });
  };

  const executeAutoWireNext = useCallback(() => {
    if (missingProjectWires.length === 0) return;
    const next = missingProjectWires[0];
    const newWire: JumperWire = {
      id: `wire_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: next.from,
      to: next.to,
      color: next.color || getAutoWireColor(next.from, next.to, wires.length),
    };
    setWires((prev) => [...prev, newWire]);
    audioSynth.playGhostMatchChime();
    NativeBridge.hapticMedium();
    if (missingProjectWires.length === 1) {
      awardXp(25, 'ALL WIRES CONNECTED!');
    }
  }, [missingProjectWires, awardXp, wires.length]);

  const handleAutoWireNext = useCallback(() => {
    if (missingProjectWires.length === 0) return;
    if (!monetizationService.hasHint3Access(activeProject.id)) {
      setRewardGate({
        kind: 'hint3',
        projectId: activeProject.id,
        title: 'Unlock Auto-Wire & C++ Hint',
        subtitle: 'Watch a short ad to unlock Auto-Wire & Hint 3 for this mission, or go PRO for unlimited access.',
        onUnlocked: () => executeAutoWireNext(),
      });
      setProModalOpen(true);
      return;
    }
    executeAutoWireNext();
  }, [missingProjectWires.length, activeProject.id, executeAutoWireNext]);

  const applyHintLevel = (nextLevel: 1 | 2 | 3) => {
    setHintLevel(nextLevel);
    audioSynth.playButtonClick(true);

    if (nextLevel === 1) {
      setDrawerOpen(true);
      setActiveTab('components');
      if (missingRequiredTypes.length > 0) {
        pushAlert(
          'info',
          'Hint 1/3: Required Parts',
          `Place the pulsing part(s) from the Parts tray: ${missingRequiredTypes.join(', ')}`,
          5500
        );
      } else {
        pushAlert(
          'success',
          'Hint 1/3: Parts Ready!',
          'All required component types are already on your workbench.',
          4000
        );
      }
    } else if (nextLevel === 2) {
      setGhostWiresVisible(true);
      pushAlert(
        'info',
        'Hint 2/3: 3D Ghost Wires ON',
        'Follow the pulsing cyan 3D ghost wires to connect each pin. They vanish automatically as you wire them!',
        6000
      );
    } else if (nextLevel === 3) {
      setCodeMode('cpp');
      setDrawerOpen(true);
      setActiveTab('code');
      const skeleton = buildCodeSkeletonHint(activeProject);
      setCode((prev) => (prev.includes('// ── HINT 3: C++ SKELETON') ? prev : `${skeleton}\n\n${prev}`));
      pushAlert(
        'info',
        'Hint 3/3: Code Skeleton Added',
        'Inserted commented C++ pseudocode at the top of your editor without overwriting your code.',
        5500
      );
    }
  };

  const handleShowHint = () => {
    if (!challengeMode || hintLevel >= 3) return;
    const nextLevel = (hintLevel + 1) as 1 | 2 | 3;
    if (nextLevel === 3 && !monetizationService.hasHint3Access(activeProject.id)) {
      setRewardGate({
        kind: 'hint3',
        projectId: activeProject.id,
        title: 'Unlock Hint 3: Full C++ Skeleton',
        subtitle: 'Hints 1 & 2 are free! Watch a short ad to unlock the C++ skeleton for this mission, or go PRO.',
        onUnlocked: () => applyHintLevel(3),
      });
      setProModalOpen(true);
      return;
    }
    applyHintLevel(nextLevel);
  };

  // ─── Component & Wire Actions ─────────────────────────────────────────────
  const handleSpawnComponent = (type: ComponentType) => {
    const meta = COMPONENT_CATALOG.find((c) => c.type === type);
    const count = components.length;
    const col = count % 5;
    const row = Math.floor(count / 5);
    const x = -4.2 + col * 2.2;
    const z = -2.4 - row * 1.9;

    const newComp: CircuitComponent = {
      id: `${type.replace('-', '_')}_${Date.now().toString(36)}`,
      type,
      label: `${meta?.name ?? type}`,
      position: { x, y: 0, z },
      rotationY: 0,
      state:
        type === 'potentiometer'
          ? { potValue: 512 }
          : type === 'ultrasonic'
          ? { distanceCm: 35 }
          : type === 'servo'
          ? { servoAngle: 0 }
          : type === 'dc-motor'
          ? { motorSpeed: 0 }
          : type === 'l298n'
          ? { l298nPowered: false, channelASpeed: 0, channelBSpeed: 0 }
          : type === 'lcd1602'
          ? { lcdPowered: false, lcdLines: ['                ', '                '] }
          : type === 'oled128x64'
          ? { oledPowered: false, oledCommands: [], oledVersion: 0 }
          : type === 'dht11'
          ? { temperature: 24, humidity: 55 }
          : type === 'ldr'
          ? { lightLevel: 512 }
          : type === 'seven-seg'
          ? { segments: { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, dp: 0 } }
          : type === 'led-rgb'
          ? { rgb: { r: 0, g: 0, b: 0 }, burnt: false }
          : { brightness: 0, burnt: false, pressed: false },
    };

    setComponents((prev) => [...prev, newComp]);
    setSelectedComponentId(newComp.id);
    audioSynth.playWireSnap();
    pushAlert('info', `Spawned ${newComp.label}`, 'Tap any pin on this part, then tap an Arduino or Breadboard pin to wire it.', 3000);
  };

  const handleDeleteWire = (wireId: string) => {
    setWires((prev) => prev.filter((w) => w.id !== wireId));
    setSelectedWireId(null);
    audioSynth.playButtonClick(false);
  };

  const handleRotateComponent = useCallback((compId: string) => {
    setComponents((prev) =>
      prev.map((c) => {
        if (c.id !== compId) return c;
        const nextQuarterTurn = (Math.round((c.rotationY ?? 0) / (Math.PI / 2)) + 1) % 4;
        return { ...c, rotationY: nextQuarterTurn * (Math.PI / 2) };
      })
    );
    audioSynth.playWireSnap();
  }, []);

  // Keyboard shortcut: Press 'R' to rotate the currently selected component 90°
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'r' && e.key !== 'R') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!selectedComponentId) return;
      e.preventDefault();
      handleRotateComponent(selectedComponentId);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedComponentId, handleRotateComponent]);

  const handleDeleteComponent = (compId: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== compId));
    setWires((prev) => prev.filter((w) => !w.from.startsWith(`comp:${compId}:`) && !w.to.startsWith(`comp:${compId}:`)));
    setSelectedComponentId(null);
    audioSynth.playButtonClick(false);
  };

  const handleReplaceBurntLed = (compId: string) => {
    burntAlertsSentRef.current.delete(`burn-${compId}`);
    setComponents((prev) =>
      prev.map((c) => (c.id === compId ? { ...c, state: { ...c.state, burnt: false, brightness: 0 } } : c))
    );
    audioSynth.playWireSnap();
    pushAlert('success', 'LED Replaced', 'Fresh LED installed! Make sure a 220Ω resistor is in series before connecting 5V.');
  };

  const handleResetBoard = () => {
    stopSimulation();
    setComponents([]);
    setWires([]);
    setPendingPin(null);
    setSelectedWireId(null);
    setSelectedComponentId(null);
    workbenchRef.current?.setCodeHighlightPins([], []);
    setRedProbe(null);
    setBlackProbe(null);
    setMultimeterReading(null);
    wasContinuityRef.current = false;
    setSerialLogs([]);
    burntAlertsSentRef.current.clear();
    pushAlert('info', 'Workbench Cleared', 'Spawn components from the Parts tray or pick a Robotics Project above.');
  };

  const handleSaveLocal = () => {
    try {
      const normalizedComponents = components.map((c) => ({
        ...c,
        position: { x: c.position.x, y: c.position.y, z: c.position.z },
        rotationY: c.rotationY ?? 0,
      }));
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ activeProjectId, components: normalizedComponents, wires, blocks, code })
      );
      audioSynth.playSuccessChime();
      pushAlert('success', 'Circuit Saved', 'Your 3D circuit and Arduino sketch were saved to local storage.');
    } catch {
      pushAlert('error', 'Save Failed', 'Unable to write to localStorage.');
    }
  };

  const handleShareCircuit = async () => {
    const snapshotDataUrl = workbenchRef.current?.captureSnapshotDataUrl() ?? '';
    let highlightMetric: string | undefined;
    if (activeProject.id === 'reaction-time-game') {
      const score = reactionLastMs ?? reactionBestMs;
      if (score !== null) {
        const tier =
          score < 180 ? 'GODLIKE REFLEX' : score < 250 ? 'PRO REFLEX' : score < 350 ? 'FAST REFLEX' : 'REFLEX RUN';
        highlightMetric = `${score} ms · ${tier}`;
      }
    }
    try {
      const cardDataUrl = await generateShareCardPng({
        snapshotDataUrl,
        projectTitle: activeProject.title,
        isCompleted: completedChallenges.has(activeProject.id),
        stars: projectStars[activeProject.id] ?? 3,
        partsCount: components.length,
        wiresCount: wires.length,
        code,
        highlightMetric,
      });
      setShareCardUrl(cardDataUrl);
      audioSynth.playSuccessChime();
    } catch {
      pushAlert('error', 'Snapshot Failed', 'Unable to capture the 3D circuit snapshot.');
    }
  };

  const handleDownloadShareCard = () => {
    if (!shareCardUrl) return;
    const slug = activeProject.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = shareCardUrl;
    link.download = `arduinolab-3d-${slug || 'circuit'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    audioSynth.playSuccessChime();
    pushAlert('success', 'PNG Downloaded!', 'Your 1200×675 ArduinoLab 3D snapshot card was saved.');
    monetizationService.showInterstitialIfReady().catch(() => {});
  };

  const handleShareOrCopyCard = async () => {
    if (!shareCardUrl) return;
    const blob = dataUrlToBlob(shareCardUrl);
    const filename = 'arduinolab-3d-snapshot.png';
    const file = new File([blob], filename, { type: 'image/png' });

    if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `ArduinoLab 3D — ${activeProject.title}`,
          text: `Check out my 3D Arduino robotics build (${components.length} parts, ${wires.length} wires)!`,
          files: [file],
        });
        pushAlert('success', 'Shared!', 'Your 3D circuit snapshot card was shared.');
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        audioSynth.playSuccessChime();
        pushAlert('success', 'Image Copied!', 'PNG snapshot copied to clipboard — ready to paste!');
        return;
      }
    } catch {
      // Fallback below if clipboard image write is blocked
    }

    handleDownloadShareCard();
  };

  const selectedWire = useMemo(
    () => wires.find((w) => w.id === selectedWireId) ?? null,
    [wires, selectedWireId]
  );

  const selectedComponent = useMemo(
    () => components.find((c) => c.id === selectedComponentId) ?? null,
    [components, selectedComponentId]
  );

  // 3D Component -> Code Highlight sync
  const linkedComponentInfo = useMemo(() => {
    if (!selectedComponent) return null;
    const lines = findCodeLinesForComponent(selectedComponent.id, wires, code);
    const pins = getComponentArduinoPins(selectedComponent.id, wires, components);
    return {
      label: selectedComponent.label,
      pins,
      lines,
    };
  }, [selectedComponent, wires, code, components]);

  const highlightedCodeLines = useMemo(
    () => new Set<number>(linkedComponentInfo?.lines ?? []),
    [linkedComponentInfo]
  );

  // Code -> 3D Hardware Highlight handler
  const handleHighlightCodePins = useCallback(
    (pins: ArduinoPinId[]) => {
      if (pins.length === 0) {
        workbenchRef.current?.setCodeHighlightPins([], []);
        return;
      }
      const connectedCompIds = findConnectedComponentsForPins(pins, wiresRef.current, componentsRef.current);
      workbenchRef.current?.setCodeHighlightPins(pins, connectedCompIds);
    },
    []
  );

  const handleInspectComponentInCode = useCallback(() => {
    if (!linkedComponentInfo || linkedComponentInfo.lines.length === 0) return;
    NativeBridge.hapticLight();
    audioSynth.playButtonClick(true);
    setCodeMode('cpp');
    setActiveTab('code');
    setDrawerOpen(true);
    setJumpToLineSignal({ line: linkedComponentInfo.lines[0], token: Date.now() });
    if (selectedComponent && linkedComponentInfo.pins.length > 0) {
      workbenchRef.current?.setCodeHighlightPins(linkedComponentInfo.pins, [selectedComponent.id]);
    }
  }, [linkedComponentInfo, selectedComponent]);

  const showPhoneFrame = isDesktopViewport && !fullscreenPreview;

  return (
    <div
      className={
        showPhoneFrame
          ? 'studio-backdrop relative w-screen h-[100dvh] flex items-center justify-center p-4 overflow-hidden'
          : 'relative w-screen h-[100dvh] overflow-hidden bg-slate-950'
      }
    >
      {/* Stable Phone Frame Wrapper (never unmounts <main> or WebGL canvas!) */}
      <div
        className={
          showPhoneFrame
            ? 'relative aspect-[9/16] h-[min(94dvh,860px)] max-w-[calc(100vw-24px)] rounded-[46px] p-[9px] bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 shadow-[0_28px_90px_rgba(0,0,0,0.85),0_0_50px_rgba(0,151,157,0.18)] border border-slate-600/60'
            : 'relative w-full h-full'
        }
      >
        {showPhoneFrame && (
          <>
            <div className="absolute -left-[3px] top-28 w-[3px] h-10 rounded-l bg-slate-600" />
            <div className="absolute -left-[3px] top-42 w-[3px] h-14 rounded-l bg-slate-600" />
            <div className="absolute -right-[3px] top-36 w-[3px] h-16 rounded-r bg-slate-600" />
          </>
        )}

        <div
          className={
            showPhoneFrame
              ? 'relative w-full h-full rounded-[38px] overflow-hidden bg-slate-950 ring-1 ring-black'
              : 'relative w-full h-full'
          }
        >
          {showPhoneFrame && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-50 w-24 h-5 rounded-full bg-black border border-slate-800/80 flex items-center justify-end px-2 shadow-md">
              <span className="w-2 h-2 rounded-full bg-slate-900 ring-1 ring-cyan-900/60" />
            </div>
          )}

          <main
            id={showPhoneFrame ? 'mobile-frame-viewport' : undefined}
            className={`relative w-full h-full overflow-hidden bg-slate-950 select-none ${
              showPhoneFrame ? 'mobile-frame-viewport rounded-[38px]' : ''
            } ${uiShake ? 'animate-ui-shake' : ''}`}
          >
            {/* 3D WebGL Workbench Canvas */}
            <div
              ref={canvasHostRef}
              className="absolute inset-x-0 top-0"
              style={{ bottom: 'var(--canvas-bottom-clearance, 0px)' }}
            />

            {/* Mobile-First Glassmorphic HUD */}
            <WorkbenchHUD
        projects={ROBOTICS_PROJECTS}
        activeProject={activeProject}
        challengeMode={challengeMode}
        onSelectProject={handleSelectProject}
        onOpenProjectHub={() => {
          audioSynth.playButtonClick(true);
          NativeBridge.hapticLight();
          setProjectHubOpen(true);
        }}
        projectStars={projectStars}
        onVerifyChallenge={handleVerifyChallenge}
        hintLevel={hintLevel}
        onShowHint={handleShowHint}
        ghostWiresVisible={ghostWiresVisible}
        onToggleGhostWires={() => setGhostWiresVisible((v) => !v)}
        highlightedComponentTypes={highlightedComponentTypes}
        challengeCompleteModal={challengeCompleteModal}
        onCloseChallengeModal={() => setChallengeCompleteModal(null)}
        completedChallenges={completedChallenges}
        xpTotal={xpTotal}
        xpToast={xpToast}
        onOpenRankModal={() => {
          audioSynth.playButtonClick(true);
          NativeBridge.hapticLight();
          setRankModalOpen(true);
        }}
        unlockedBadgesCount={unlockedBadges.length}
        badgeToast={badgeToast}
        completedQuizzes={completedQuizzes}
        onCompleteQuiz={handleCompleteQuiz}
        onStartQuizFromVictory={() => {
          audioSynth.playButtonClick(true);
          NativeBridge.hapticLight();
          setChallengeCompleteModal(null);
          setActiveTab('learn');
          setDrawerOpen(true);
        }}
        onAutoWireNext={handleAutoWireNext}
        missingWiresCount={missingProjectWires.length}
        isRunning={isRunning}
        elapsedSec={elapsedSec}
        onToggleRun={handleToggleRun}
        onResetBoard={handleResetBoard}
        onResetCamera={() => {
          setActiveCameraPreset('iso');
          workbenchRef.current?.setCameraPreset('iso');
        }}
        showLabels={showLabels}
        onToggleLabels={() => {
          NativeBridge.hapticLight();
          setShowLabels((v) => !v);
        }}
        xrayMode={xrayMode}
        onToggleXrayMode={() => {
          NativeBridge.hapticLight();
          if (!xrayMode && !monetizationService.hasProToolsAccess()) {
            setRewardGate({
              kind: 'pro-tools',
              title: 'Unlock X-Ray Breadboard Mode',
              subtitle: 'Watch a short ad for a 30-minute Pro Tools trial, or upgrade to PRO forever.',
              onUnlocked: () => {
                audioSynth.playButtonClick(true);
                setXrayMode(true);
              },
            });
            setProModalOpen(true);
            return;
          }
          audioSynth.playButtonClick(true);
          setXrayMode((v) => !v);
        }}
        performanceMode={performanceMode}
        onTogglePerformanceMode={() => {
          NativeBridge.hapticLight();
          setPerformanceMode((v) => !v);
        }}
        onStartTutorial={() => {
          setTutorialStep(0);
          setTutorialActive(true);
        }}
        activeCameraPreset={activeCameraPreset}
        onSelectCameraPreset={(preset) => {
          NativeBridge.hapticLight();
          setActiveCameraPreset(preset);
          workbenchRef.current?.setCameraPreset(preset, selectedComponentId);
        }}
        muted={muted}
        onToggleMute={() => {
          NativeBridge.hapticLight();
          const next = !muted;
          setMuted(next);
          audioSynth.setMuted(next);
        }}
        onSaveLocal={handleSaveLocal}
        onShareCircuit={handleShareCircuit}
        shareCardUrl={shareCardUrl}
        onCloseShareModal={() => setShareCardUrl(null)}
        onDownloadShareCard={handleDownloadShareCard}
        onShareOrCopyCard={handleShareOrCopyCard}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => {
          NativeBridge.hapticLight();
          setDrawerOpen((o) => !o);
        }}
        activeTab={activeTab}
        onTabChange={(tab) => {
          NativeBridge.hapticLight();
          setActiveTab(tab);
        }}
        codeMode={codeMode}
        onCodeModeChange={setCodeMode}
        blocks={blocks}
        onBlocksChange={(nextBlocks, generatedCode) => {
          setBlocks(nextBlocks);
          setCode(generatedCode);
        }}
        code={code}
        onCodeChange={setCode}
        syntaxErrors={syntaxErrors}
        serialLogs={serialLogs}
        onClearSerial={() => setSerialLogs([])}
        onSendSerial={handleSendSerial}
        debugState={debugState}
        breakpoints={breakpoints}
        onToggleBreakpoint={handleToggleBreakpoint}
        onClearBreakpoints={handleClearBreakpoints}
        executionSpeed={executionSpeed}
        onExecutionSpeedChange={handleExecutionSpeedChange}
        onPauseResume={handlePauseResume}
        onStepOver={handleStepOver}
        onHighlightCodePins={handleHighlightCodePins}
        highlightedCodeLines={highlightedCodeLines}
        linkedComponentInfo={linkedComponentInfo}
        jumpToLineSignal={jumpToLineSignal}
        onInspectComponentInCode={handleInspectComponentInCode}
        onSpawnComponent={handleSpawnComponent}
        pinStates={pinStates}
        pendingPin={pendingPin}
        onCancelPendingPin={() => setPendingPin(null)}
        selectedWire={selectedWire}
        onDeleteWire={handleDeleteWire}
        selectedComponent={selectedComponent}
        onRotateComponent={handleRotateComponent}
        onDeleteComponent={handleDeleteComponent}
        onReplaceBurntLed={handleReplaceBurntLed}
        onUpdatePotValue={(id, val) =>
          setComponents((prev) =>
            prev.map((c) => (c.id === id ? { ...c, state: { ...c.state, potValue: val } } : c))
          )
        }
        onUpdateObstacleDist={(id, cm) =>
          setComponents((prev) =>
            prev.map((c) => (c.id === id ? { ...c, state: { ...c.state, distanceCm: cm } } : c))
          )
        }
        onUpdateDhtTemp={(id, temp) =>
          setComponents((prev) =>
            prev.map((c) => (c.id === id ? { ...c, state: { ...c.state, temperature: temp } } : c))
          )
        }
        onUpdateDhtHumidity={(id, hum) =>
          setComponents((prev) =>
            prev.map((c) => (c.id === id ? { ...c, state: { ...c.state, humidity: hum } } : c))
          )
        }
        onUpdateLightLevel={(id, level) =>
          setComponents((prev) =>
            prev.map((c) => (c.id === id ? { ...c, state: { ...c.state, lightLevel: level } } : c))
          )
        }
        onClearSelection={() => setSelectedComponentId(null)}
        probeMode={probeMode}
        onToggleProbeMode={() => {
          NativeBridge.hapticLight();
          const next = !probeMode;
          if (next && !monetizationService.hasProToolsAccess()) {
            setRewardGate({
              kind: 'pro-tools',
              title: 'Unlock Virtual Multimeter & Oscilloscope',
              subtitle: 'Watch a short ad for a 30-minute Pro Tools trial, or upgrade to PRO forever.',
              onUnlocked: () => {
                setProbeMode(true);
                setPendingPin(null);
                pushAlert('info', 'Probe / Meter Mode Active', 'Tap any two pins to attach Red (+) and Black (−) multimeter probes.', 3200);
              },
            });
            setProModalOpen(true);
            return;
          }
          setProbeMode(next);
          if (next) {
            setPendingPin(null);
            pushAlert('info', 'Probe / Meter Mode Active', 'Tap any two pins to attach Red (+) and Black (−) multimeter probes.', 3200);
          }
        }}
        redProbe={redProbe}
        blackProbe={blackProbe}
        multimeterReading={multimeterReading}
        onSwapProbes={() => {
          if (!redProbe || !blackProbe) return;
          setRedProbe(blackProbe);
          setBlackProbe(redProbe);
          audioSynth.playButtonClick(true);
        }}
        onClearProbes={() => {
          setRedProbe(null);
          setBlackProbe(null);
          setMultimeterReading(null);
          wasContinuityRef.current = false;
          audioSynth.playButtonClick(false);
        }}
        hoverPin={hoverPin}
        alerts={alerts}
        onDismissAlert={(id) => setAlerts((prev) => prev.filter((a) => a.id !== id))}
        roverArenaMode={roverArenaMode}
        onToggleRoverArena={() => {
          NativeBridge.hapticLight();
          if (!roverArenaMode) {
            setStageMode(false);
            if (activeProjectId !== 'autonomous-obstacle-rover') {
              handleSelectProject('autonomous-obstacle-rover', false);
            } else {
              setRoverArenaMode(true);
            }
          } else {
            setRoverArenaMode(false);
          }
        }}
        onResetRoverArena={() => {
          workbenchRef.current?.resetRoverArena();
          audioSynth.playButtonClick(true);
        }}
        roverTelemetry={roverTelemetry}
        stageMode={stageMode}
        onToggleStageMode={() => {
          if (activeProject.isSandbox) return;
          NativeBridge.hapticLight();
          if (activeProjectId === 'autonomous-obstacle-rover') {
            setRoverArenaMode((v) => !v);
            return;
          }
          setRoverArenaMode(false);
          setStageMode((v) => !v);
        }}
        stageTelemetry={stageTelemetry}
        solarAutoSweep={solarAutoSweep}
        onToggleSolarAutoSweep={() => {
          NativeBridge.hapticLight();
          setSolarAutoSweep((v) => !v);
        }}
        onUpdateSolarSunAngle={(angleDeg) => {
          setSolarAutoSweep(false);
          workbenchRef.current?.setSolarSunAngle(angleDeg);
        }}
        onReactionSmash={handleReactionButtonPress}
        onShareScore={handleShareCircuit}
        reactionBestMs={reactionBestMs}
        reactionLastMs={reactionLastMs}
        reactionPhase={reactionPhase}
        reactionIsNewBest={reactionIsNewBest}
        isPro={monetization.isPro}
        onOpenProModal={() => {
          setRewardGate(null);
          setProModalOpen(true);
        }}
      />

      <Suspense fallback={null}>
        {projectHubOpen && (
          <ProjectHubModal
            open={projectHubOpen}
            onClose={() => setProjectHubOpen(false)}
            projects={ROBOTICS_PROJECTS}
            sandboxProject={SANDBOX_PROJECT}
            activeProjectId={activeProject.id}
            challengeMode={challengeMode}
            completedChallenges={completedChallenges}
            projectStars={projectStars}
            xpTotal={xpTotal}
            rank={engineerRank}
            onSelectProject={handleSelectProject}
            isPro={monetization.isPro}
            isProjectUnlocked={(pid, diff) => monetizationService.isProjectUnlocked(pid, diff)}
            onOpenProModal={() => {
              setRewardGate(null);
              setProModalOpen(true);
            }}
          />
        )}

        {proModalOpen && (
          <ProUpgradeModal
            open={proModalOpen}
            onClose={() => {
              setProModalOpen(false);
              setRewardGate(null);
            }}
            monetization={monetization}
            gateContext={rewardGate}
          />
        )}

        {rankModalOpen && (
          <RankBadgesModal
            open={rankModalOpen}
            onClose={() => setRankModalOpen(false)}
            xpTotal={xpTotal}
            unlockedBadgeIds={unlockedBadges}
            completedChallengesCount={completedChallenges.size}
            totalProjectsCount={ROBOTICS_PROJECTS.length}
            quizzesPassedCount={
              Object.values(completedQuizzes).filter((q) => q.bestScore >= q.total && q.total > 0).length
            }
            totalQuizzesCount={Object.keys(PROJECT_QUIZZES).length}
          />
        )}
      </Suspense>

      <TutorialOverlay
        active={tutorialActive}
        projectId={activeProject.id}
        projectTitle={activeProject.title}
        stepIndex={tutorialStep}
        drawerOpen={drawerOpen}
        onPrev={() => setTutorialStep((s) => Math.max(0, s - 1))}
        onNext={() => {
          const total = getProjectTutorialSteps(activeProject.id).length;
          if (tutorialStep >= total - 1) {
            setTutorialActive(false);
            try {
              localStorage.setItem(TOUR_DONE_KEY, 'true');
            } catch {
              // ignore
            }
            audioSynth.playSuccessChime();
          } else {
            setTutorialStep((s) => s + 1);
          }
        }}
        onSkip={() => {
          setTutorialActive(false);
          try {
            localStorage.setItem(TOUR_DONE_KEY, 'true');
          } catch {
            // ignore
          }
        }}
            />
          </main>

          {showPhoneFrame && (
            <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-50 w-28 h-1 rounded-full bg-white/30" />
          )}
        </div>
      </div>

      {/* Desktop Studio Controls & Badge (placed after main so they never affect flow) */}
      {isDesktopViewport && (
        <>
          <button
            key="frame-preview-toggle"
            data-testid="frame-preview-toggle"
            onClick={() => setFullscreenPreview((f) => !f)}
            style={{
              position: 'fixed',
              zIndex: 50,
              ...(showPhoneFrame ? { top: 16, right: 16 } : { bottom: 84, right: 12 }),
            }}
            className="btn-3d btn-3d-slate px-3 py-1.5 rounded-xl text-xs font-display font-bold flex items-center gap-1.5"
            title={showPhoneFrame ? 'Expand to Fullscreen Desktop View' : 'Switch to 9:16 Mobile Frame Preview'}
          >
            {showPhoneFrame ? (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>Fullscreen</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
                <span>9:16 Phone</span>
              </>
            )}
          </button>

          {showPhoneFrame && (
            <div
              style={{ position: 'fixed', top: 16, left: 16, zIndex: 40 }}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full glass-chip text-[11px] text-slate-300"
            >
              <Smartphone className="w-3.5 h-3.5 text-teal-400" />
              <span className="font-display font-bold text-cyan-200">9:16 Mobile Preview</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">Drag to orbit · Tap pins to wire</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
