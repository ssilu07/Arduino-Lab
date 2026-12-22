/**
 * WorkbenchHUD.tsx
 * Sleek Cyber-Dark Glassmorphic HUD for ArduinoLab 3D:
 * - Top Bar: Brand, Project Selector, Challenge Mode toggle, RUN/STOP with live timer & pulsing LED, Reset, Mute, Share
 * - Floating Contextual Controls: Pending Wire banner, Selected Wire delete chip, Selected Component inspector (Pot/Obstacle slider, Burn repair, Delete)
 * - Collapsible Bottom Drawer (Mobile) / Side Panel (Desktop): Components Tray, Code (Blocks/C++), Serial Monitor, Live Pinout Map
 * - Challenge Victory 3-Star Celebration & Shareable Circuit Card Modal
 */

import React, { useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Bot,
  Box,
  Boxes,
  Brain,
  Camera,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Crown,
  Crosshair,
  Download,
  Flame,
  Gauge,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutGrid,
  Lightbulb,
  Link2,
  MoreHorizontal,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  ScanLine,
  Share2,
  Sparkles,
  Square,
  Star,
  Tag,
  Terminal,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { COMPONENT_GUIDES, ComponentGuideInfo } from '../data/ComponentGuideData';
import { CameraPreset } from '../three/ThreeWorkbench';
import {
  ArduinoPinId,
  CircuitAlert,
  CircuitComponent,
  CodeBlock,
  ComponentType,
  DrawerTab,
  JumperWire,
  MultimeterReading,
  PinElectricalState,
  PinRef,
  ProbeTarget,
  RoboticsProject,
  SerialEntry,
  SyntaxErrorInfo,
} from '../types/circuit';
const CodeEditorDrawer = React.lazy(() =>
  import('./CodeEditorDrawer').then((m) => ({ default: m.CodeEditorDrawer }))
);
const SerialMonitorView = React.lazy(() =>
  import('./CodeEditorDrawer').then((m) => ({ default: m.SerialMonitorView }))
);
import { OscilloscopeCard } from './OscilloscopeCard';
import { MicroQuizCard } from './MicroQuizCard';
import {
  getRankProgress,
  PROJECT_QUIZZES,
  QUIZ_XP_REWARD,
  QuizScoreRecord,
} from '../data/GamificationData';
import { DebugState, ExecutionSpeed } from '../engine/ArduinoInterpreter';
import { ReactionPhase, StageTelemetry } from '../three/ProjectStage3D';
import { RoverTelemetry } from '../three/RoverArena3D';

export const COMPONENT_CATALOG: {
  type: ComponentType;
  name: string;
  tag: string;
  accent: string;
}[] = [
  { type: 'led-red', name: 'Red LED', tag: '2V / PWM', accent: 'bg-red-500/20 border-red-500/40 text-red-300' },
  { type: 'led-green', name: 'Green LED', tag: '2V / PWM', accent: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' },
  { type: 'led-blue', name: 'Blue LED', tag: '3V / PWM', accent: 'bg-blue-500/20 border-blue-500/40 text-blue-300' },
  { type: 'led-yellow', name: 'Yellow LED', tag: '2V / PWM', accent: 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300' },
  { type: 'led-rgb', name: 'RGB LED', tag: '3-Ch PWM', accent: 'bg-fuchsia-500/20 border-fuchsia-500/40 text-fuchsia-300' },
  { type: 'resistor-220', name: '220Ω Resistor', tag: 'LED Safe', accent: 'bg-amber-500/20 border-amber-500/40 text-amber-200' },
  { type: 'resistor-1k', name: '1kΩ Resistor', tag: 'Pull/Limit', accent: 'bg-amber-600/20 border-amber-500/40 text-amber-200' },
  { type: 'resistor-10k', name: '10kΩ Resistor', tag: 'Pull-Down', accent: 'bg-orange-500/20 border-orange-500/40 text-orange-200' },
  { type: 'button', name: 'Push Button', tag: 'Tactile', accent: 'bg-rose-500/20 border-rose-500/40 text-rose-200' },
  { type: 'switch', name: 'Slide Switch', tag: 'SPST', accent: 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200' },
  { type: 'potentiometer', name: 'Potentiometer', tag: '0–1023 A0', accent: 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200' },
  { type: 'servo', name: 'SG90 Servo', tag: '0°–180°', accent: 'bg-sky-500/20 border-sky-500/40 text-sky-200' },
  { type: 'ultrasonic', name: 'HC-SR04 Sonar', tag: '2–400 cm', accent: 'bg-teal-500/20 border-teal-500/40 text-teal-200' },
  { type: 'buzzer', name: 'Piezo Buzzer', tag: 'tone() Hz', accent: 'bg-purple-500/20 border-purple-500/40 text-purple-200' },
  { type: 'lcd1602', name: 'LCD 16x2', tag: '2-Line Text', accent: 'bg-green-500/20 border-green-500/40 text-green-200' },
  { type: 'oled128x64', name: 'OLED 128x64', tag: 'I2C Graphics', accent: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200' },
  { type: 'dht11', name: 'DHT11 Sensor', tag: 'Temp & Hum', accent: 'bg-sky-500/20 border-sky-400/50 text-sky-200' },
  { type: 'ldr', name: 'LDR + Sun Orb', tag: 'Light 0–1023', accent: 'bg-amber-400/20 border-amber-400/50 text-amber-200' },
  { type: 'seven-seg', name: '7-Segment LED', tag: 'a–g + DP', accent: 'bg-rose-500/20 border-rose-400/50 text-rose-200' },
  { type: 'dc-motor', name: 'DC Gear Motor', tag: 'TT + Wheel', accent: 'bg-yellow-500/20 border-yellow-400/50 text-yellow-200' },
  { type: 'l298n', name: 'L298N Driver', tag: 'Dual H-Bridge', accent: 'bg-red-600/25 border-red-500/50 text-red-200' },
];

interface WorkbenchHUDProps {
  projects: RoboticsProject[];
  activeProject: RoboticsProject;
  challengeMode: boolean;
  onSelectProject: (projectId: string, asChallenge: boolean) => void;
  onOpenProjectHub: () => void;
  projectStars: Record<string, number>;
  onVerifyChallenge: () => void;
  hintLevel: 0 | 1 | 2 | 3;
  onShowHint: () => void;
  ghostWiresVisible: boolean;
  onToggleGhostWires: () => void;
  highlightedComponentTypes: Set<ComponentType>;
  challengeCompleteModal: { title: string; stars: number } | null;
  onCloseChallengeModal: () => void;
  completedChallenges: Set<string>;
  xpTotal: number;
  xpToast: { id: number; text: string } | null;
  onOpenRankModal: () => void;
  unlockedBadgesCount: number;
  badgeToast: { id: number; title: string; xpReward: number } | null;
  completedQuizzes: Record<string, QuizScoreRecord>;
  onCompleteQuiz: (projectId: string, score: number, total: number) => void;
  onStartQuizFromVictory: () => void;
  onAutoWireNext: () => void;
  missingWiresCount: number;

  isRunning: boolean;
  elapsedSec: number;
  onToggleRun: () => void;
  onResetBoard: () => void;
  onResetCamera: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  xrayMode: boolean;
  onToggleXrayMode: () => void;
  performanceMode: boolean;
  onTogglePerformanceMode: () => void;
  onStartTutorial: () => void;
  activeCameraPreset: CameraPreset;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  muted: boolean;
  onToggleMute: () => void;
  onSaveLocal: () => void;
  onShareCircuit: () => void;
  shareCardUrl: string | null;
  onCloseShareModal: () => void;
  onDownloadShareCard: () => void;
  onShareOrCopyCard: () => void;

  // Drawer state
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;

  // Code & Serial & Debugger
  codeMode: 'blocks' | 'cpp';
  onCodeModeChange: (m: 'blocks' | 'cpp') => void;
  blocks: CodeBlock[];
  onBlocksChange: (blocks: CodeBlock[], generatedCode: string) => void;
  code: string;
  onCodeChange: (code: string) => void;
  syntaxErrors: SyntaxErrorInfo[];
  serialLogs: SerialEntry[];
  onClearSerial: () => void;
  onSendSerial: (cmd: string) => void;
  debugState: DebugState;
  breakpoints: Set<number>;
  onToggleBreakpoint: (line: number) => void;
  onClearBreakpoints: () => void;
  executionSpeed: ExecutionSpeed;
  onExecutionSpeedChange: (speed: ExecutionSpeed) => void;
  onPauseResume: () => void;
  onStepOver: () => void;
  // Code <-> 3D Sync Highlight
  onHighlightCodePins: (pins: ArduinoPinId[], label?: string) => void;
  highlightedCodeLines: Set<number>;
  linkedComponentInfo: { label: string; pins: ArduinoPinId[]; lines: number[] } | null;
  jumpToLineSignal: { line: number; token: number } | null;
  onInspectComponentInCode: () => void;

  // Hardware & Selection
  onSpawnComponent: (type: ComponentType) => void;
  pinStates: Record<ArduinoPinId, PinElectricalState>;
  pendingPin: { ref: PinRef; label: string } | null;
  onCancelPendingPin: () => void;
  selectedWire: JumperWire | null;
  onDeleteWire: (wireId: string) => void;
  selectedComponent: CircuitComponent | null;
  onRotateComponent: (compId: string) => void;
  onDeleteComponent: (compId: string) => void;
  onReplaceBurntLed: (compId: string) => void;
  onUpdatePotValue: (compId: string, val: number) => void;
  onUpdateObstacleDist: (compId: string, cm: number) => void;
  onUpdateDhtTemp: (compId: string, temp: number) => void;
  onUpdateDhtHumidity: (compId: string, hum: number) => void;
  onUpdateLightLevel: (compId: string, level: number) => void;
  onClearSelection: () => void;

  // Virtual Multimeter & Oscilloscope
  probeMode: boolean;
  onToggleProbeMode: () => void;
  redProbe: ProbeTarget | null;
  blackProbe: ProbeTarget | null;
  multimeterReading: MultimeterReading | null;
  onSwapProbes: () => void;
  onClearProbes: () => void;

  // Hover & Alerts
  hoverPin: { label: string; hint?: string; x: number; y: number } | null;
  alerts: CircuitAlert[];
  onDismissAlert: (id: string) => void;

  // 3D Rover Arena Mode
  roverArenaMode: boolean;
  onToggleRoverArena: () => void;
  onResetRoverArena: () => void;
  roverTelemetry: RoverTelemetry;
  stageMode: boolean;
  onToggleStageMode: () => void;
  stageTelemetry: StageTelemetry;
  solarAutoSweep?: boolean;
  onToggleSolarAutoSweep?: () => void;
  onUpdateSolarSunAngle?: (angleDeg: number) => void;
  onReactionSmash?: (pressed: boolean) => void;
  onShareScore?: () => void;
  reactionBestMs?: number | null;
  reactionLastMs?: number | null;
  reactionPhase?: ReactionPhase;
  reactionIsNewBest?: boolean;

  // Monetization / PRO
  isPro?: boolean;
  onOpenProModal?: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const WorkbenchHUD: React.FC<WorkbenchHUDProps> = (props) => {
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
    highlightedComponentTypes,
    challengeCompleteModal,
    onCloseChallengeModal,
    completedChallenges,
    xpTotal,
    xpToast,
    onOpenRankModal,
    unlockedBadgesCount,
    badgeToast,
    completedQuizzes,
    onCompleteQuiz,
    onStartQuizFromVictory,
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
    activeCameraPreset,
    onSelectCameraPreset,
    muted,
    onToggleMute,
    onSaveLocal,
    onShareCircuit,
    shareCardUrl,
    onCloseShareModal,
    onDownloadShareCard,
    onShareOrCopyCard,
    drawerOpen,
    onToggleDrawer,
    activeTab,
    onTabChange,
    codeMode,
    onCodeModeChange,
    blocks,
    onBlocksChange,
    code,
    onCodeChange,
    syntaxErrors,
    serialLogs,
    onClearSerial,
    onSendSerial,
    debugState,
    breakpoints,
    onToggleBreakpoint,
    onClearBreakpoints,
    executionSpeed,
    onExecutionSpeedChange,
    onPauseResume,
    onStepOver,
    onHighlightCodePins,
    highlightedCodeLines,
    linkedComponentInfo,
    jumpToLineSignal,
    onInspectComponentInCode,
    onSpawnComponent,
    pinStates,
    pendingPin,
    onCancelPendingPin,
    selectedWire,
    onDeleteWire,
    selectedComponent,
    onRotateComponent,
    onDeleteComponent,
    onReplaceBurntLed,
    onUpdatePotValue,
    onUpdateObstacleDist,
    onUpdateDhtTemp,
    onUpdateDhtHumidity,
    onUpdateLightLevel,
    onClearSelection,
    probeMode,
    onToggleProbeMode,
    redProbe,
    blackProbe,
    multimeterReading,
    onSwapProbes,
    onClearProbes,
    hoverPin,
    alerts,
    onDismissAlert,
    roverArenaMode,
    onToggleRoverArena,
    onResetRoverArena,
    roverTelemetry,
    stageMode,
    onToggleStageMode,
    stageTelemetry,
    solarAutoSweep = false,
    onToggleSolarAutoSweep,
    onUpdateSolarSunAngle,
    onReactionSmash,
    onShareScore,
    reactionBestMs = null,
    reactionLastMs = null,
    reactionPhase = 'READY',
    reactionIsNewBest = false,
    isPro = false,
    onOpenProModal,
  } = props;

  const pinList = Object.values(pinStates);
  const rankProgress = React.useMemo(() => getRankProgress(xpTotal), [xpTotal]);
  const [activePartGuide, setActivePartGuide] = useState<ComponentGuideInfo | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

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
      {/* ─── TOP FLOATING PILL BAR ───────────────────────────────────────── */}
      <header className="@container fixed top-0 left-0 right-0 z-30 safe-px safe-top pointer-events-none">
        <div className="glass-panel pointer-events-auto rounded-2xl px-2.5 py-1.5 flex items-center justify-between gap-1.5 shadow-2xl shadow-cyan-950/60 border-teal-500/40">
          {/* Left: Mission Pill + Rank/XP + Challenge Toggle */}
          <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
            <div className="hidden @[440px]:flex w-7 h-7 rounded-xl bg-gradient-to-br from-[#00979D] to-cyan-400 items-center justify-center shadow-md shadow-cyan-500/30 shrink-0">
              <Cpu className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            </div>

            <button
              onClick={onOpenProjectHub}
              aria-label="Open Mission Hub"
              data-testid="project-hub-trigger"
              title="Open Mission Hub & Blank Sandbox"
              className="bg-slate-900/90 hover:bg-slate-800/95 border border-cyan-500/45 hover:border-cyan-400/80 text-slate-100 text-[11px] font-semibold rounded-xl px-2 py-1.5 flex-1 min-w-0 max-w-[175px] flex items-center gap-1 transition-all active:scale-[0.98] shadow-inner"
            >
              {activeProject.isSandbox ? (
                <Boxes className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              ) : (projectStars[activeProject.id] ?? (completedChallenges.has(activeProject.id) ? 3 : 0)) > 0 ? (
                <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
              ) : (
                <LayoutGrid className="w-3 h-3 text-cyan-300 shrink-0" />
              )}
              <span className="truncate flex-1 text-left">{activeProject.title}</span>
              <ChevronDown className="w-3 h-3 text-cyan-300/80 shrink-0" />
            </button>

            <button
              onClick={onOpenRankModal}
              data-testid="rank-xp-pill"
              className="btn-3d btn-3d-slate px-2 py-1 rounded-xl text-[10px] font-display font-bold flex items-center gap-1 shrink-0 border-cyan-500/45"
              title={`Lv.${rankProgress.level} ${rankProgress.current.title} — Open Ranks & Badges (${unlockedBadgesCount} unlocked)`}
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
                title={challengeMode ? 'Exit Challenge Mode' : 'Switch to Challenge Mode (Build & Code Yourself)'}
                aria-label="Toggle Challenge Mode"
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
                title="Upgrade to ArduinoLab 3D PRO (Unlock All Projects & Remove Ads)"
              >
                <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                <span>PRO</span>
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
                  <span>STOP</span>
                  <span className="hidden @[450px]:inline font-mono-code text-[10px] bg-black/25 px-1 py-0.5 rounded">
                    {formatTimer(elapsedSec)}
                  </span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>RUN</span>
                </>
              )}
            </button>

            <button
              onClick={onToggleMute}
              className="btn-3d btn-3d-slate p-1.5 rounded-xl"
              title={muted ? 'Unmute Sound & Haptics' : 'Mute Sound'}
              aria-label="Toggle Sound"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setMoreMenuOpen((v) => !v)}
                className="btn-3d btn-3d-slate p-1.5 rounded-xl"
                title="Workbench Tools & Settings"
                aria-label="More Workbench Tools"
              >
                <MoreHorizontal className="w-3.5 h-3.5 text-slate-200" />
              </button>

              {moreMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 glass-panel rounded-2xl p-1.5 border-cyan-500/40 shadow-2xl z-50 space-y-1"
                  onMouseLeave={() => setMoreMenuOpen(false)}
                >
                  <button
                    onClick={() => { setMoreMenuOpen(false); onOpenRankModal(); }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/15"
                  >
                    <span className="flex items-center gap-2">
                      <Award className="w-3.5 h-3.5 text-amber-400" />
                      Ranks &amp; Badges
                    </span>
                    <span className="text-[10px] font-mono-code font-bold text-cyan-300">
                      L{rankProgress.level}
                    </span>
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onToggleRoverArena(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/15"
                  >
                    <Bot className="w-3.5 h-3.5 text-amber-400" />
                    {roverArenaMode ? 'Exit Rover Arena' : 'Launch Rover Arena'}
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onResetBoard(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                    Reset Board &amp; Wires
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onResetCamera(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <Camera className="w-3.5 h-3.5 text-cyan-300" />
                    Reset 3D Camera
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onToggleLabels(); }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <span className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-teal-300" />
                      3D Pin Labels
                    </span>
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
                      <ScanLine className="w-3.5 h-3.5 text-cyan-300" />
                      Breadboard X-Ray
                    </span>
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
                      <Zap className="w-3.5 h-3.5 text-amber-300" />
                      Graphics Quality
                    </span>
                    <span className="text-[10px] font-bold text-amber-300">
                      {performanceMode ? 'Perf 1x' : 'HD 2x'}
                    </span>
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onSaveLocal(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <Save className="w-3.5 h-3.5 text-emerald-400" />
                    Save Circuit
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onShareCircuit(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-800/80"
                  >
                    <Share2 className="w-3.5 h-3.5 text-cyan-300" />
                    Share Snapshot Card
                  </button>
                  <button
                    onClick={() => { setMoreMenuOpen(false); onStartTutorial(); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/15"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
                    3D Guided Tour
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
              <span className="line-clamp-1">{activeProject.challengeGoal}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {missingWiresCount > 0 && (
                <button
                  onClick={onAutoWireNext}
                  className="btn-3d btn-3d-cyan px-2 py-1 rounded-lg text-[10px] font-display font-bold flex items-center gap-1"
                  title="1-Tap Auto-Wire next missing connection"
                >
                  <Link2 className="w-3 h-3" />
                  <span>Auto-Wire ({missingWiresCount})</span>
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
                  {ghostWiresVisible ? 'Ghosts' : 'Ghosts OFF'}
                </button>
              )}
              <button
                onClick={onShowHint}
                disabled={hintLevel >= 3}
                data-testid="show-hint-btn"
                className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-cyan-500/15 border-cyan-400/50 text-cyan-200 disabled:opacity-50 flex items-center gap-1"
              >
                <Lightbulb className="w-3 h-3 text-cyan-300" />
                <span>{hintLevel === 0 ? 'Hint' : `${hintLevel}/3`}</span>
              </button>
              <button
                onClick={onVerifyChallenge}
                className="btn-3d btn-3d-amber px-2.5 py-1 rounded-lg font-display font-bold text-[10px]"
              >
                Verify ★
              </button>
            </div>
          </div>
        )}
      </header>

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
              <div className="text-[10px] font-display font-bold uppercase tracking-wider text-amber-300">
                Badge Unlocked!
              </div>
              <div className="text-xs font-bold text-white truncate">
                {badgeToast.title}{' '}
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

      {/* ─── FLOATING ALERTS & CONTEXTUAL CHIPS (Unified Non-Overlapping Stack on Mobile) ─── */}
      <div
        className={`fixed left-2.5 right-2.5 sm:right-auto z-40 flex flex-col gap-1.5 sm:max-w-[260px] pointer-events-none ${
          challengeMode
            ? 'top-[calc(132px+var(--safe-top,env(safe-area-inset-top,0px)))]'
            : 'top-[calc(62px+var(--safe-top,env(safe-area-inset-top,0px)))]'
        }`}
      >
        {/* Alerts Stack (Compact on Mobile, sits cleanly above contextual cards so nothing is occluded) */}
        {alerts.map((a) => (
          <div
            key={a.id}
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
              <div className="font-bold leading-tight">{a.title}</div>
              <div className="text-[10px] opacity-85 leading-snug line-clamp-2">{a.message}</div>
            </div>
            <button onClick={() => onDismissAlert(a.id)} className="opacity-70 hover:opacity-100 shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        <div className="flex flex-col gap-2 max-w-[240px]">
        {stageMode && (
          <div className="pointer-events-auto glass-panel rounded-xl p-2.5 border-cyan-400/50 space-y-2 text-xs shadow-xl" data-testid="live-stage-card">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-cyan-200 flex items-center gap-1.5 text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Live 3D Scene
              </span>
              <button
                onClick={onToggleStageMode}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-semibold"
              >
                Circuit View
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 font-mono-code text-[10px]">
              <div className="rounded-lg px-2 py-1 bg-slate-900/85 border border-slate-700/80 text-cyan-300">
                <div className="text-[9px] text-slate-400 uppercase">{stageTelemetry.primaryLabel}</div>
                <div className="font-bold truncate">{stageTelemetry.primaryValue}</div>
              </div>
              <div className="rounded-lg px-2 py-1 bg-slate-900/85 border border-slate-700/80 text-amber-300">
                <div className="text-[9px] text-slate-400 uppercase">{stageTelemetry.secondaryLabel}</div>
                <div className="font-bold truncate">{stageTelemetry.secondaryValue}</div>
              </div>
            </div>

            {(activeProject.id === 'automated-barrier-gate' || activeProject.id === 'ultrasonic-parking-radar') && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Car Distance</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => onUpdateObstacleDist(activeProject.id === 'automated-barrier-gate' ? 'us_gate' : 'us1', 15)}
                      className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[9px] font-bold"
                    >
                      Near (15cm)
                    </button>
                    <button
                      onClick={() => onUpdateObstacleDist(activeProject.id === 'automated-barrier-gate' ? 'us_gate' : 'us1', 65)}
                      className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[9px] font-bold"
                    >
                      Far
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={5}
                  max={120}
                  value={
                    parseInt(stageTelemetry.secondaryValue, 10) ||
                    parseInt(stageTelemetry.primaryValue, 10) ||
                    45
                  }
                  onChange={(e) =>
                    onUpdateObstacleDist(
                      activeProject.id === 'automated-barrier-gate' ? 'us_gate' : 'us1',
                      Number(e.target.value)
                    )
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {activeProject.id === 'potentiometer-dimmer-fan' && (
              <div className="space-y-1">
                <div className="text-[10px] text-slate-300">Drag 3D Knob or Slide</div>
                <input
                  type="range"
                  min={0}
                  max={1023}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 512}
                  onChange={(e) => onUpdatePotValue('pot1', Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {activeProject.id === 'auto-street-light' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>Sun Light</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => onUpdateLightLevel('ldr_st', 80)}
                      className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9px] font-bold"
                    >
                      Night
                    </button>
                    <button
                      onClick={() => onUpdateLightLevel('ldr_st', 900)}
                      className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300 text-[9px] font-bold"
                    >
                      Day
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1023}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 512}
                  onChange={(e) => onUpdateLightLevel('ldr_st', Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            )}

            {activeProject.id === 'solar-tracker-bot' && (() => {
              const st = stageTelemetry.solarTracker;
              const sunAngle = st?.sunAngle ?? 115;
              const panelAngle = st?.panelAngle ?? 90;
              const efficiency = st?.efficiency ?? 0;
              const watts = st?.watts ?? 0;
              const volts = st?.volts ?? 0;
              const barColor =
                efficiency >= 82
                  ? 'bg-emerald-400'
                  : efficiency >= 52
                    ? 'bg-amber-400'
                    : 'bg-rose-400';

              return (
                <div className="space-y-1.5 pt-0.5">
                  <div className="grid grid-cols-2 gap-1.5 font-mono-code text-[10px]">
                    <div className="rounded-lg px-2 py-1 bg-slate-900/80 border border-amber-500/30 text-amber-200">
                      <div className="text-[8px] text-slate-400 uppercase">Sun Angle</div>
                      <div className="font-bold">{sunAngle}°</div>
                    </div>
                    <div className="rounded-lg px-2 py-1 bg-slate-900/80 border border-cyan-500/30 text-cyan-200">
                      <div className="text-[8px] text-slate-400 uppercase">Panel Angle</div>
                      <div className="font-bold">{panelAngle}°</div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[9px] font-mono-code">
                      <span className="text-slate-400 uppercase">Tracking Efficiency</span>
                      <span className={efficiency >= 82 ? 'text-emerald-300 font-bold' : efficiency >= 52 ? 'text-amber-300 font-bold' : 'text-rose-300 font-bold'}>
                        {efficiency}% · {watts.toFixed(1)}W / {volts.toFixed(1)}V
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-150 ${barColor}`}
                        style={{ width: `${Math.max(0, Math.min(100, efficiency))}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[9px] text-slate-400">
                      <span>East (165°)</span>
                      <span>Drag Sun Orb</span>
                      <span>West (15°)</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={165}
                      value={sunAngle}
                      onChange={(e) => onUpdateSolarSunAngle?.(Number(e.target.value))}
                      className="w-full accent-amber-400"
                      style={{ direction: 'rtl' }}
                    />
                  </div>

                  <div className="flex gap-1">
                    <button
                      onClick={() => onToggleSolarAutoSweep?.()}
                      className={`flex-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors ${
                        solarAutoSweep
                          ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                          : 'bg-slate-800/90 hover:bg-slate-700 border-slate-600/80 text-slate-200'
                      }`}
                    >
                      {solarAutoSweep ? 'Stop Sweep' : 'Auto Sweep Sun'}
                    </button>
                  </div>
                </div>
              );
            })()}

            {activeProject.id === 'ultrasonic-radar-scanner' && (() => {
              const rs = stageTelemetry.radarScanner;
              const angleDeg = rs?.angleDeg ?? 90;
              const distCm = rs?.distanceCm ?? 120;
              const status = rs?.status ?? 'CLEAR';
              const blips = rs?.blips ?? [];
              const targets = rs?.targets ?? [];
              const maxCm = 60;
              const cx = 110;
              const cy = 108;
              const maxR = 92;

              const sweepRad = (angleDeg * Math.PI) / 180;
              const sx = cx + Math.cos(sweepRad) * maxR;
              const sy = cy - Math.sin(sweepRad) * maxR;

              const beamHalf = (9 * Math.PI) / 180;
              const bx1 = cx + Math.cos(sweepRad - beamHalf) * maxR;
              const by1 = cy - Math.sin(sweepRad - beamHalf) * maxR;
              const bx2 = cx + Math.cos(sweepRad + beamHalf) * maxR;
              const by2 = cy - Math.sin(sweepRad + beamHalf) * maxR;

              const sweepColor = status === 'ALERT' ? '#ef4444' : status === 'LOCKED' ? '#f59e0b' : '#10b981';
              const statusPill =
                status === 'ALERT'
                  ? 'bg-rose-500/20 border-rose-400/60 text-rose-300'
                  : status === 'LOCKED'
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300';

              const nearestCm = targets.length > 0 ? Math.min(...targets.map((t) => t.distanceCm)) : distCm;

              return (
                <div className="space-y-1.5 pt-0.5">
                  <div className="rounded-xl bg-[#03110d]/95 border border-emerald-500/40 p-1.5 shadow-inner">
                    <svg
                      viewBox="0 0 220 120"
                      className="w-full h-auto block select-none"
                      aria-label="Live Ultrasonic Radar Scope"
                    >
                      <defs>
                        <radialGradient id="radarPhosphor" cx="50%" cy="90%" r="85%">
                          <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="#03110d" stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <path
                        d={`M ${cx - maxR} ${cy} A ${maxR} ${maxR} 0 0 1 ${cx + maxR} ${cy} Z`}
                        fill="url(#radarPhosphor)"
                      />
                      {[15, 30, 45, 60].map((cm) => {
                        const r = (cm / maxCm) * maxR;
                        return (
                          <g key={cm}>
                            <path
                              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                              fill="none"
                              stroke={cm === 60 ? '#34d399' : '#10b981'}
                              strokeOpacity={cm === 60 ? 0.85 : 0.35}
                              strokeWidth={cm === 60 ? 1.4 : 0.9}
                              strokeDasharray={cm === 15 ? '3 3' : undefined}
                            />
                            <text
                              x={cx + 2}
                              y={cy - r + 9}
                              fill="#6ee7b7"
                              fontSize="6.5"
                              fontFamily="monospace"
                              opacity="0.85"
                            >
                              {cm}
                            </text>
                          </g>
                        );
                      })}
                      {[15, 45, 90, 135, 165].map((deg) => {
                        const rad = (deg * Math.PI) / 180;
                        const x2 = cx + Math.cos(rad) * maxR;
                        const y2 = cy - Math.sin(rad) * maxR;
                        return (
                          <line
                            key={deg}
                            x1={cx}
                            y1={cy}
                            x2={x2}
                            y2={y2}
                            stroke="#10b981"
                            strokeOpacity={deg === 90 ? 0.45 : 0.22}
                            strokeWidth="0.8"
                          />
                        );
                      })}
                      <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="#34d399" strokeWidth="1.2" strokeOpacity="0.8" />

                      {/* Translucent sweep beam wedge */}
                      <path
                        d={`M ${cx} ${cy} L ${bx1} ${by1} A ${maxR} ${maxR} 0 0 0 ${bx2} ${by2} Z`}
                        fill={sweepColor}
                        fillOpacity="0.22"
                      />
                      <line x1={cx} y1={cy} x2={sx} y2={sy} stroke={sweepColor} strokeWidth="1.8" strokeLinecap="round" />

                      {/* Persistent fading radar blips */}
                      {blips.map((b, idx) => {
                        const br = Math.min(maxR, (b.distanceCm / maxCm) * maxR);
                        const brad = (b.angleDeg * Math.PI) / 180;
                        const px = cx + Math.cos(brad) * br;
                        const py = cy - Math.sin(brad) * br;
                        const op = Math.max(0.12, 1 - b.age / 2.6);
                        return (
                          <circle
                            key={`${b.angleDeg}-${idx}`}
                            cx={px}
                            cy={py}
                            r={b.alert ? 3.8 : 2.9}
                            fill={b.alert ? '#ef4444' : '#34d399'}
                            fillOpacity={op}
                          />
                        );
                      })}

                      {/* Turret origin dot */}
                      <circle cx={cx} cy={cy} r="3.2" fill="#34d399" />
                    </svg>
                  </div>

                  <div className="grid grid-cols-3 gap-1 font-mono-code text-[9px]">
                    <div className="rounded-lg px-1.5 py-1 bg-slate-900/85 border border-emerald-500/30 text-emerald-200">
                      <div className="text-[7px] text-slate-400 uppercase">Angle</div>
                      <div className="font-bold">{angleDeg}°</div>
                    </div>
                    <div className="rounded-lg px-1.5 py-1 bg-slate-900/85 border border-cyan-500/30 text-cyan-200">
                      <div className="text-[7px] text-slate-400 uppercase">Nearest</div>
                      <div className="font-bold">{nearestCm <= 60 ? `${nearestCm}cm` : '--'}</div>
                    </div>
                    <div className={`rounded-lg px-1.5 py-1 border flex flex-col justify-center ${statusPill}`}>
                      <div className="text-[7px] opacity-75 uppercase">Status</div>
                      <div className="font-bold truncate">{status === 'ALERT' ? 'PROX!' : status}</div>
                    </div>
                  </div>
                  <p className="text-[9px] text-slate-400 leading-tight">
                    Drag the 3D target pillars inside the semicircle to test live sonar echoes.
                  </p>
                </div>
              );
            })()}

            {activeProject.id === 'smart-weather-station' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-300">
                  <span>Temp / Humidity</span>
                  <span className="font-mono-code text-cyan-300">
                    {stageTelemetry.primaryValue} · {stageTelemetry.secondaryValue}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={parseInt(stageTelemetry.primaryValue, 10) || 24}
                  onChange={(e) => onUpdateDhtTemp('dht_wx', Number(e.target.value))}
                  className="w-full accent-orange-400"
                />
                <input
                  type="range"
                  min={20}
                  max={90}
                  value={parseInt(stageTelemetry.secondaryValue, 10) || 55}
                  onChange={(e) => onUpdateDhtHumidity('dht_wx', Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>
            )}

            {(activeProject.id === 'mini-arduino-piano' || activeProject.id === 'digital-7seg-counter') && (
              <p className="text-[10px] text-slate-300 leading-snug">
                {!isRunning
                  ? 'Tap RUN above, then tap the 3D keys/button directly!'
                  : 'Tap the 3D keys/button directly to play & interact!'}
              </p>
            )}

            {activeProject.id === 'reaction-time-game' && (() => {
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
                      {phaseLabel}
                    </span>
                    {tier && (
                      <span className="text-[10px] font-mono-code font-bold text-amber-300">
                        {tier}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 font-mono-code">
                    <div className="rounded-lg bg-slate-950/75 border border-slate-700/70 px-2.5 py-1.5">
                      <div className="text-[9px] text-slate-400 uppercase tracking-wider">Last Time</div>
                      <div className={`text-sm font-black ${reactionPhase === 'RESULT' && reactionIsNewBest ? 'text-cyan-300' : 'text-emerald-300'}`} data-testid="reaction-last-ms">
                        {reactionLastMs !== null ? `${reactionLastMs} ms` : '-- ms'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/75 border border-slate-700/70 px-2.5 py-1.5">
                      <div className="text-[9px] text-slate-400 uppercase tracking-wider">Best</div>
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
                    {reactionPhase === 'GO' ? '⚡ SMASH NOW!' : 'SMASH! (Space)'}
                  </button>

                  {onShareScore && (
                    <button
                      type="button"
                      onClick={onShareScore}
                      className="w-full py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/80 text-cyan-200 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                      data-testid="reaction-share-btn"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share Score
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        )}
        {roverArenaMode && (
          <div className="pointer-events-auto glass-panel rounded-xl p-3 border-amber-400/45 space-y-2 text-xs shadow-xl" data-testid="rover-telemetry-card">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-amber-200 flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-cyan-400" />
                3D Rover Arena
              </span>
              <button
                onClick={onResetRoverArena}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-semibold"
              >
                Reset Rover
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono-code text-[11px]">
              <div
                className={`rounded-lg px-2 py-1.5 border ${
                  roverTelemetry.distanceCm < 25
                    ? 'bg-orange-500/20 border-orange-400/60 text-orange-200'
                    : 'bg-slate-900/80 border-slate-700/80 text-cyan-300'
                }`}
              >
                <div className="text-[9px] text-slate-400 uppercase">Sonar</div>
                <div className="font-bold" data-testid="rover-sonar-cm">{roverTelemetry.distanceCm} cm</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 bg-slate-900/80 border border-slate-700/80 text-emerald-300">
                <div className="text-[9px] text-slate-400 uppercase">Left M1</div>
                <div className="font-bold" data-testid="rover-left-pct">{Math.round(roverTelemetry.leftSpeed * 100)}%</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 bg-slate-900/80 border border-slate-700/80 text-sky-300">
                <div className="text-[9px] text-slate-400 uppercase">Right M2</div>
                <div className="font-bold" data-testid="rover-right-pct">{Math.round(roverTelemetry.rightSpeed * 100)}%</div>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 leading-snug">
              Drag the 3 orange blocks on the floor to test real-time HC-SR04 obstacle avoidance.
            </p>
          </div>
        )}

        {probeMode && !(redProbe && blackProbe) && (
          <div className="pointer-events-auto glass-chip rounded-xl px-3 py-2 border-rose-400/55 flex items-center justify-between gap-2 text-xs">
            <span className="text-rose-100">
              {!redProbe ? (
                <>
                  <strong className="text-rose-300">Probe Mode:</strong> Tap pin for{' '}
                  <strong className="text-rose-400">Red (+)</strong>
                </>
              ) : (
                <>
                  <strong className="text-rose-400">Red (+)</strong> on{' '}
                  <strong className="font-mono-code text-white">{redProbe.label}</strong> → tap{' '}
                  <strong className="text-slate-200">Black (−)</strong>
                </>
              )}
            </span>
            <button
              onClick={onClearProbes}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
              title="Clear Probes"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {pendingPin && (
          <div className="pointer-events-auto glass-chip rounded-xl px-3 py-2 border-cyan-400/60 flex items-center justify-between gap-2 text-xs">
            <span className="text-cyan-200">
              Wiring from <strong className="font-mono-code text-white">{pendingPin.label}</strong> → tap target pin
            </span>
            <button
              onClick={onCancelPendingPin}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {selectedWire && (
          <div className="pointer-events-auto glass-chip rounded-xl px-3 py-2 border-sky-400/50 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-full shrink-0 border border-white/30" style={{ background: selectedWire.color }} />
              <span className="truncate font-mono-code text-[11px] text-slate-200">
                {selectedWire.from.replace('arduino:', '').replace('comp:', '')} ↔ {selectedWire.to.replace('arduino:', '').replace('comp:', '')}
              </span>
            </div>
            <button
              onClick={() => onDeleteWire(selectedWire.id)}
              className="px-2 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
            >
              <Trash2 className="w-3 h-3" />
              Cut
            </button>
          </div>
        )}

        {selectedComponent && (
          <div className="pointer-events-auto glass-panel rounded-xl p-3 min-w-[205px] border-teal-400/40 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-teal-200 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-cyan-400" />
                {selectedComponent.label}
              </span>
              <button onClick={onClearSelection} className="text-slate-400 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-code bg-slate-900/70 rounded-lg px-2 py-1 border border-slate-800/80">
              <span>
                X:{selectedComponent.position.x.toFixed(2)} Z:{selectedComponent.position.z.toFixed(2)}
              </span>
              <span className="text-cyan-300">
                {((Math.round(((selectedComponent.rotationY ?? 0) * 180) / Math.PI) % 360) + 360) % 360}°
              </span>
            </div>

            <button
              onClick={() => onRotateComponent(selectedComponent.id)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-cyan-100 font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-95"
              title="Rotate component 90° clockwise (Shortcut: R)"
            >
              <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
              <span>Rotate 90°</span>
              <kbd className="ml-1 px-1.5 py-0.5 text-[10px] font-mono-code rounded bg-slate-950/70 border border-cyan-400/30 text-cyan-300">
                R
              </kbd>
            </button>

            {selectedComponent.type === 'potentiometer' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Knob Value (A0..A5)</span>
                  <span className="font-mono-code text-cyan-300">{selectedComponent.state.potValue ?? 512} / 1023</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1023}
                  value={selectedComponent.state.potValue ?? 512}
                  onChange={(e) => onUpdatePotValue(selectedComponent.id, Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            )}

            {selectedComponent.type === 'ultrasonic' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Obstacle Distance</span>
                  <span className="font-mono-code text-amber-300">{selectedComponent.state.distanceCm ?? 35} cm</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={200}
                  value={selectedComponent.state.distanceCm ?? 35}
                  onChange={(e) => onUpdateObstacleDist(selectedComponent.id, Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            )}

            {selectedComponent.type === 'dht11' && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Temperature</span>
                    <span className="font-mono-code text-orange-300">{selectedComponent.state.temperature ?? 24}°C</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={selectedComponent.state.temperature ?? 24}
                    onChange={(e) => onUpdateDhtTemp(selectedComponent.id, Number(e.target.value))}
                    className="w-full accent-orange-400"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Humidity</span>
                    <span className="font-mono-code text-sky-300">{selectedComponent.state.humidity ?? 55}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={90}
                    value={selectedComponent.state.humidity ?? 55}
                    onChange={(e) => onUpdateDhtHumidity(selectedComponent.id, Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              </div>
            )}

            {selectedComponent.type === 'ldr' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Sun Orb Light (A0..A5)</span>
                  <span className="font-mono-code text-amber-300">{selectedComponent.state.lightLevel ?? 512} / 1023</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1023}
                  value={selectedComponent.state.lightLevel ?? 512}
                  onChange={(e) => onUpdateLightLevel(selectedComponent.id, Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
                <p className="text-[10px] text-slate-400">Drag the glowing 3D Sun orb up/down or slide here.</p>
              </div>
            )}

            {selectedComponent.state.burnt && (
              <button
                onClick={() => onReplaceBurntLed(selectedComponent.id)}
                className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-semibold flex items-center justify-center gap-1.5"
              >
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Replace Burnt LED
              </button>
            )}

            {linkedComponentInfo && linkedComponentInfo.lines.length > 0 && (
              <button
                onClick={onInspectComponentInCode}
                data-testid="inspect-in-code-btn"
                className="w-full px-2.5 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/35 border border-teal-400/50 text-teal-100 font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                title="Open Code tab and jump to lines controlling this component"
              >
                <Code2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>Inspect in Code</span>
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-cyan-500/25 text-cyan-200 font-mono-code text-[10px]">
                  {linkedComponentInfo.lines.length}L
                </span>
              </button>
            )}

            <button
              onClick={() => onDeleteComponent(selectedComponent.id)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 font-semibold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Component
            </button>
          </div>
        )}
        </div>
      </div>

      {/* ─── SMART CAMERA PRESETS + X-RAY FLOATING PILL (BOTTOM-LEFT) ────── */}
      <div
        className={`fixed left-2.5 right-2.5 sm:right-auto z-30 pointer-events-none flex flex-col items-start gap-1.5 transition-all duration-300 ${
          drawerOpen
            ? 'bottom-[calc(min(50dvh,100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-84px)+10px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
            : 'bottom-[calc(68px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
        }`}
      >
        {xrayMode && !stageMode && !roverArenaMode && (
          <div
            data-testid="xray-legend-pill"
            className="glass-chip pointer-events-auto rounded-full px-3 py-1 border-cyan-400/45 text-[10px] font-medium text-slate-200 shadow-lg shadow-cyan-950/50 flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
          >
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.9)]" />
              <span className="text-red-200 font-semibold">Red = +5V Rail</span>
            </span>
            <span className="text-slate-500">·</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.9)]" />
              <span className="text-sky-200 font-semibold">Blue = GND Rail</span>
            </span>
            <span className="text-slate-500">·</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
              <span className="text-amber-200 font-semibold">Vertical Bars = 5 Connected Holes</span>
            </span>
          </div>
        )}

        <div className="glass-panel pointer-events-auto rounded-full p-1 flex items-center gap-1 shadow-2xl shadow-black/60 border-cyan-500/30">
          {(
            [
              { id: 'iso', label: 'Iso View', shortLabel: 'Iso', icon: Box, title: 'Default 3/4 studio view' },
              {
                id: 'top',
                label: 'Top-Down Wiring',
                shortLabel: 'Top',
                icon: LayoutGrid,
                title: 'Overhead view for effortless pin wiring',
              },
              {
                id: 'focus',
                label: 'Focus Selected',
                shortLabel: 'Focus',
                icon: Crosshair,
                title: selectedComponent
                  ? `Zoom onto ${selectedComponent.label}`
                  : 'Zoom onto Arduino Uno',
              },
            ] as const
          ).map((preset) => {
            const Icon = preset.icon;
            const active = activeCameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => onSelectCameraPreset(preset.id)}
                title={preset.title}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-display font-bold transition-all active:scale-95 ${
                  active
                    ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 shadow-sm shadow-cyan-500/20'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{preset.shortLabel}</span>
              </button>
            );
          })}

          {!stageMode && !roverArenaMode && (
            <>
              <span className="w-px h-3.5 bg-slate-700/80 mx-0.5" />
              <button
                onClick={onToggleXrayMode}
                data-testid="xray-mode-toggle"
                title="Toggle Breadboard X-Ray Mode (shows internal copper strips & connected nets)"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-display font-bold transition-all active:scale-95 ${
                  xrayMode
                    ? 'bg-amber-400/25 text-amber-200 border border-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                <ScanLine className="w-3 h-3 shrink-0" />
                <span>X-Ray</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ─── LIVE MINI OSCILLOSCOPE & MULTIMETER CARD ─────────────────────── */}
      {redProbe && blackProbe && multimeterReading && (
        <div
          className={`fixed left-2.5 z-30 w-[calc(100%-20px)] max-w-[348px] pointer-events-none transition-all duration-300 ${
            drawerOpen
              ? 'bottom-[calc(min(50dvh,100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-84px)+48px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
              : 'bottom-[calc(108px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
          }`}
        >
          <OscilloscopeCard
            redProbe={redProbe}
            blackProbe={blackProbe}
            reading={multimeterReading}
            onSwapProbes={onSwapProbes}
            onClearProbes={onClearProbes}
          />
        </div>
      )}

      {/* ─── BOTTOM THUMB-ZONE DOCK & MOBILE BOTTOM SHEET ────────────────── */}
      <aside
        data-testid="bottom-dock"
        className={`fixed z-30 left-0 right-0 transition-all duration-300 ease-out ${
          drawerOpen
            ? 'h-[calc(min(50dvh,100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-84px)+var(--dock-safe-bottom,0px))]'
            : 'h-[calc(62px+var(--dock-safe-bottom,0px))]'
        }`}
        style={{ bottom: 'var(--ad-dock-bottom, 0px)' }}
      >
        <div className="glass-panel h-full rounded-t-3xl flex flex-col overflow-hidden shadow-2xl shadow-black/80 border-t border-cyan-500/35 safe-bottom">
          {/* Primary Ergonomic Thumb-Zone Dock */}
          <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 border-b border-slate-800/80 shrink-0 bg-slate-950/75">
            <div className={`grid ${activeProject.isSandbox ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5 flex-1`}>
              <button
                onClick={() => {
                  onTabChange('components');
                  if (!drawerOpen || activeTab !== 'components') {
                    if (!drawerOpen) onToggleDrawer();
                  } else {
                    onToggleDrawer();
                  }
                }}
                className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                  drawerOpen && activeTab === 'components'
                    ? 'btn-3d-teal'
                    : 'btn-3d-slate'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Parts</span>
              </button>

              <button
                onClick={() => {
                  onTabChange('code');
                  if (!drawerOpen || activeTab !== 'code') {
                    if (!drawerOpen) onToggleDrawer();
                  } else {
                    onToggleDrawer();
                  }
                }}
                className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                  drawerOpen && activeTab === 'code'
                    ? 'btn-3d-cyan'
                    : 'btn-3d-slate'
                }`}
              >
                <Code2 className="w-3.5 h-3.5 shrink-0" />
                <span>Code</span>
              </button>

              <button
                onClick={onToggleProbeMode}
                data-testid="probe-mode-toggle"
                className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                  probeMode ? 'btn-3d-rose' : 'btn-3d-slate'
                }`}
                title="Toggle Virtual Multimeter & Oscilloscope Scope"
              >
                <Gauge className="w-3.5 h-3.5 shrink-0" />
                <span>Scope</span>
              </button>

              {!activeProject.isSandbox &&
                (activeProject.id === 'autonomous-obstacle-rover' ? (
                  <button
                    onClick={onToggleRoverArena}
                    data-testid="rover-arena-toggle"
                    data-tour="rover-btn"
                    className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                      roverArenaMode ? 'btn-3d-amber' : 'btn-3d-slate'
                    }`}
                    title="Toggle 3D Autonomous Rover Arena"
                  >
                    <Bot className="w-3.5 h-3.5 shrink-0" />
                    <span>Rover</span>
                  </button>
                ) : (
                  <button
                    onClick={onToggleStageMode}
                    data-testid="stage-mode-toggle"
                    data-tour="stage-btn"
                    className={`btn-3d flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl font-display text-[11px] font-bold ${
                      stageMode ? 'btn-3d-amber' : 'btn-3d-slate'
                    }`}
                    title="Open Real-World 3D Visual Simulation for this project"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>3D Scene</span>
                  </button>
                ))}
            </div>

            {drawerOpen && (
              <button
                onClick={onToggleDrawer}
                className="btn-3d btn-3d-slate p-1.5 shrink-0 rounded-xl"
                title="Collapse Sheet"
                aria-label="Collapse Sheet"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Secondary Sheet Sub-Tabs when Drawer is Open (Learn / Serial / Pins) */}
          {drawerOpen && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/70 border-b border-slate-800/80 shrink-0 overflow-x-auto">
              {(
                [
                  { id: 'components', label: '3D Parts', icon: Layers },
                  { id: 'code', label: 'Code & Blocks', icon: Code2 },
                  { id: 'learn', label: 'Learn', icon: BookOpen },
                  { id: 'serial', label: 'Serial', icon: Terminal },
                  { id: 'pinout', label: 'Pins', icon: Activity },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    data-tour={tab.id === 'learn' ? 'learn-tab' : undefined}
                    onClick={() => onTabChange(tab.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{tab.label}</span>
                    {tab.id === 'serial' && serialLogs.length > 0 && (
                      <span className="px-1.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[9px]">
                        {serialLogs.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Drawer Content */}
          {drawerOpen && (
            <div className="flex-1 min-h-0 p-3 overflow-hidden">
              {/* TAB 1: COMPONENTS CATALOG */}
              {activeTab === 'components' && (
                <div className="h-full flex flex-col gap-2">
                  <div className="text-[11px] text-slate-400 flex items-center justify-between">
                    <span>Tap any part to spawn on the 3D workbench. Tap Pin A → Pin B to wire!</span>
                  </div>
                  <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 pr-1">
                    {COMPONENT_CATALOG.map((item) => {
                      const isMissingHint = highlightedComponentTypes.has(item.type);
                      return (
                        <div
                          key={item.type}
                          className={`relative rounded-xl border border-b-[4px] transition-all active:translate-y-[2px] active:border-b-[2px] ${item.accent} ${
                            isMissingHint
                              ? 'animate-pulse ring-2 ring-amber-400/90 shadow-lg shadow-amber-500/25'
                              : ''
                          }`}
                        >
                          <button
                            onClick={() => onSpawnComponent(item.type)}
                            data-part-type={item.type}
                            className="w-full h-full text-left p-2.5 pr-9 hover:brightness-125 active:scale-95 transition-all"
                          >
                            {isMissingHint && (
                              <span className="inline-block mb-1 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-extrabold tracking-wide">
                                NEEDED
                              </span>
                            )}
                            <div className="text-xs font-bold leading-tight">{item.name}</div>
                            <div className="text-[10px] opacity-75 font-mono-code mt-0.5">{item.tag}</div>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCopiedSnippet(false);
                              setActivePartGuide(COMPONENT_GUIDES[item.type]);
                            }}
                            title={`How ${item.name} works & sample code`}
                            className="absolute top-1.5 right-1.5 w-7 h-7 flex items-center justify-center rounded-lg bg-slate-950/65 hover:bg-slate-900 text-slate-300 hover:text-cyan-300 border border-white/10 transition-colors"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: CODE (BLOCKS + C++) */}
              {activeTab === 'code' && (
                <React.Suspense
                  fallback={
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      Loading Code Editor…
                    </div>
                  }
                >
                  <CodeEditorDrawer
                    mode={codeMode}
                    onModeChange={onCodeModeChange}
                    blocks={blocks}
                    onBlocksChange={onBlocksChange}
                    code={code}
                    onCodeChange={onCodeChange}
                    syntaxErrors={syntaxErrors}
                    isRunning={isRunning}
                    debugState={debugState}
                    breakpoints={breakpoints}
                    onToggleBreakpoint={onToggleBreakpoint}
                    onClearBreakpoints={onClearBreakpoints}
                    executionSpeed={executionSpeed}
                    onExecutionSpeedChange={onExecutionSpeedChange}
                    onPauseResume={onPauseResume}
                    onStepOver={onStepOver}
                    onHighlightPins={onHighlightCodePins}
                    highlightedCodeLines={highlightedCodeLines}
                    linkedComponentInfo={linkedComponentInfo}
                    jumpToLineSignal={jumpToLineSignal}
                  />
                </React.Suspense>
              )}

              {/* TAB 2B: LEARN GUIDE (MICRO-QUIZ + HOW IT WORKS + WIRING TABLE) */}
              {activeTab === 'learn' && (
                <div className="h-full overflow-y-auto pr-1 space-y-3 text-xs">
                  {!activeProject.isSandbox && PROJECT_QUIZZES[activeProject.id] && (
                    <MicroQuizCard
                      projectId={activeProject.id}
                      projectTitle={activeProject.title}
                      savedScore={completedQuizzes[activeProject.id]}
                      onCompleteQuiz={onCompleteQuiz}
                    />
                  )}

                  <div className="rounded-xl bg-gradient-to-br from-cyan-950/70 to-slate-900/90 border border-cyan-500/30 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-200 text-sm">{activeProject.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-semibold border border-cyan-400/30">
                        {activeProject.difficulty}
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {activeProject.learnGuide?.howItWorks ?? activeProject.description}
                    </p>
                    <button
                      onClick={() => {
                        onToggleDrawer();
                        onStartTutorial();
                      }}
                      className="btn-3d btn-3d-amber w-full py-1.5 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Start 3D Step-by-Step Tutorial</span>
                    </button>
                  </div>

                  {activeProject.learnGuide?.keyConcepts && (
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        Code &amp; Electronics Concepts
                      </h4>
                      <div className="space-y-1.5">
                        {activeProject.learnGuide.keyConcepts.map((kc) => (
                          <div
                            key={kc.term}
                            className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2"
                          >
                            <div className="font-mono-code font-bold text-teal-300 text-[11px]">{kc.term}</div>
                            <div className="text-slate-300 text-[11px] mt-0.5 leading-snug">{kc.explanation}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeProject.learnGuide?.wiringTable && (
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        Pin-by-Pin Wiring Guide
                      </h4>
                      <div className="rounded-xl border border-slate-800 overflow-hidden">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead className="bg-slate-900 text-slate-400">
                            <tr>
                              <th className="py-1.5 px-2">Arduino</th>
                              <th className="py-1.5 px-2">Connect To</th>
                              <th className="py-1.5 px-2">Why</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70 bg-slate-950/70">
                            {activeProject.learnGuide.wiringTable.map((row, idx) => (
                              <tr key={idx}>
                                <td className="py-1.5 px-2 font-mono-code font-bold text-cyan-300">{row.from}</td>
                                <td className="py-1.5 px-2 font-mono-code text-slate-200">{row.to}</td>
                                <td className="py-1.5 px-2 text-slate-400">{row.purpose}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SERIAL MONITOR */}
              {activeTab === 'serial' && (
                <React.Suspense
                  fallback={
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      Loading Serial Monitor…
                    </div>
                  }
                >
                  <SerialMonitorView
                    logs={serialLogs}
                    onClear={onClearSerial}
                    onSendCommand={onSendSerial}
                    isRunning={isRunning}
                  />
                </React.Suspense>
              )}

              {/* TAB 4: LIVE PINOUT MAP */}
              {activeTab === 'pinout' && (
                <div className="h-full overflow-y-auto pr-1">
                  <table className="w-full text-left border-collapse font-mono-code text-[11px]">
                    <thead className="sticky top-0 bg-slate-950/95 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-1.5 px-2">Pin</th>
                        <th className="py-1.5 px-2">Mode</th>
                        <th className="py-1.5 px-2">Live State</th>
                        <th className="py-1.5 px-2 text-right">Voltage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {pinList.map((p) => {
                        const isPower = p.pin === '5V' || p.pin === '3.3V' || p.pin === 'VIN' || p.pin.startsWith('GND');
                        const isAnalog = p.pin.startsWith('A');
                        let badgeCls = 'bg-slate-800 text-slate-400';
                        let stateLabel = 'LOW 0V';

                        if (p.pin === '5V' || p.pin === 'VIN') {
                          badgeCls = 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
                          stateLabel = p.pin === '5V' ? 'RAIL 5.0V' : 'RAIL 9.0V';
                        } else if (p.pin === '3.3V') {
                          badgeCls = 'bg-orange-500/20 text-orange-300 border border-orange-500/40';
                          stateLabel = 'RAIL 3.3V';
                        } else if (p.pin.startsWith('GND')) {
                          badgeCls = 'bg-slate-800 text-slate-400';
                          stateLabel = 'GROUND 0V';
                        } else if (p.activeToneFreq && p.activeToneFreq > 0) {
                          badgeCls = 'bg-purple-500/25 text-purple-200 border border-purple-400/50';
                          stateLabel = `TONE ${p.activeToneFreq}Hz`;
                        } else if (p.activeServoAngle !== undefined) {
                          badgeCls = 'bg-amber-500/25 text-amber-200 border border-amber-400/50';
                          stateLabel = `SERVO ${Math.round(p.activeServoAngle)}°`;
                        } else if (p.pwmValue !== null) {
                          badgeCls = 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50';
                          stateLabel = `PWM ${p.pwmValue}`;
                        } else if (isAnalog && p.analogValue > 0) {
                          badgeCls = 'bg-lime-500/20 text-lime-200 border border-lime-500/40';
                          stateLabel = `ANALOG ${p.analogValue}`;
                        } else if (p.digitalValue === 1) {
                          badgeCls = 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50';
                          stateLabel = 'HIGH 5V';
                        }

                        return (
                          <tr key={p.pin} className="hover:bg-slate-900/50">
                            <td className="py-1.5 px-2 font-bold text-slate-200">{p.pin}</td>
                            <td className="py-1.5 px-2 text-slate-400">{isPower ? 'PWR' : p.mode}</td>
                            <td className="py-1.5 px-2">
                              <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${badgeCls}`}>
                                {stateLabel}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-300">
                              {p.voltage.toFixed(1)}V
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* ─── DEDICATED SOLID ADMOB BANNER DOCK (ZERO CONTENT OVERLAP) ───── */}
      <div
        className="ad-banner-dock-bg"
        aria-hidden="true"
        data-testid="ad-banner-dock-bg"
      />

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

          <div className="glass-panel rounded-3xl p-6 max-w-sm w-full max-h-full overflow-y-auto text-center border-amber-400/50 shadow-2xl space-y-4 relative">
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
                {challengeCompleteModal.stars === 3
                  ? 'Challenge Mastered!'
                  : `Challenge Complete (${challengeCompleteModal.stars}/3 ★)`}
              </h2>
              <p className="text-sm text-cyan-200 mt-1">{challengeCompleteModal.title}</p>
              <p className="text-xs text-slate-400 mt-2">
                Your 3D circuit wiring and Arduino code passed all engineering checks!
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {!activeProject.isSandbox && PROJECT_QUIZZES[activeProject.id] && (
                <button
                  onClick={onStartQuizFromVictory}
                  data-testid="victory-quiz-cta"
                  className="btn-3d btn-3d-cyan w-full py-2.5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Brain className="w-4 h-4" />
                  Take 2-Question Quiz (+{QUIZ_XP_REWARD} XP)
                </button>
              )}
              <button
                onClick={() => {
                  onCloseChallengeModal();
                  onShareCircuit();
                }}
                className="btn-3d btn-3d-amber w-full py-2.5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                Share Victory Card
              </button>
              <button
                onClick={onCloseChallengeModal}
                className="btn-3d btn-3d-teal w-full py-2.5 rounded-xl font-display font-bold text-sm"
              >
                Keep Experimenting
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── SHAREABLE 3D CIRCUIT SNAPSHOT MODAL ─────────────────────────── */}
      {shareCardUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:backdrop-blur-sm p-4 safe-top modal-safe-bottom"
          onClick={onCloseShareModal}
        >
          <div
            className="glass-panel rounded-3xl p-4 sm:p-6 max-w-3xl w-full max-h-full overflow-y-auto border-cyan-500/40 shadow-[0_0_60px_rgba(6,182,212,0.25)] space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-400 flex items-center justify-center text-slate-950 shadow-lg shadow-cyan-500/30">
                  <Share2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                    Share 3D Circuit Snapshot
                  </h2>
                  <p className="text-xs text-slate-400">
                    1200×675 HD PNG Card • Ready for social &amp; lab reports
                  </p>
                </div>
              </div>
              <button
                onClick={onCloseShareModal}
                className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-slate-400 hover:text-white transition-colors"
                title="Close Preview"
                aria-label="Close Share Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-cyan-400/40 bg-slate-950 shadow-[0_0_30px_rgba(6,182,212,0.2)]">
              <img
                src={shareCardUrl}
                alt="ArduinoLab 3D Shareable Circuit Card"
                className="w-full h-auto block select-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                onClick={onDownloadShareCard}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-bold text-sm hover:brightness-110 active:scale-[0.98] transition-all shadow-lg shadow-cyan-500/25"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>
              <button
                onClick={onShareOrCopyCard}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 font-semibold text-sm active:scale-[0.98] transition-all"
              >
                <Copy className="w-4 h-4" />
                <span>Copy Image / Share</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── COMPONENT DATASHEET & SAMPLE CODE MODAL (?) ─────────────────── */}
      {activePartGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 md:backdrop-blur-sm p-4 safe-top modal-safe-bottom"
          onClick={() => setActivePartGuide(null)}
        >
          <div
            className="glass-panel rounded-3xl p-5 max-w-md w-full max-h-full overflow-y-auto border-cyan-400/50 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  Component Datasheet
                </span>
                <h3 className="text-base font-extrabold text-white">{activePartGuide.title}</h3>
              </div>
              <button
                onClick={() => setActivePartGuide(null)}
                className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{activePartGuide.summary}</p>

            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-teal-300">Pinout</div>
              {activePartGuide.pins.map((p) => (
                <div key={p.name} className="flex items-start gap-2 text-[11px]">
                  <span className="font-mono-code font-bold text-cyan-300 shrink-0 min-w-[78px]">
                    {p.name}
                  </span>
                  <span className="text-slate-300">{p.role}</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-[11px] text-amber-200">
              <strong className="text-amber-300">Pro Tip:</strong> {activePartGuide.tip}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sample Arduino C++
                </span>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(activePartGuide.snippet);
                      setCopiedSnippet(true);
                      window.setTimeout(() => setCopiedSnippet(false), 1800);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300 font-semibold"
                >
                  {copiedSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedSnippet ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <pre className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 font-mono-code text-[11px] text-emerald-300 overflow-x-auto">
                {activePartGuide.snippet}
              </pre>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
