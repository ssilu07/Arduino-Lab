import { DebugState, ExecutionSpeed } from '../../engine/ArduinoInterpreter';
import { QuizScoreRecord } from '../../data/GamificationData';
import { Language } from '../../i18n';
import { CameraPreset } from '../../three/ThreeWorkbench';
import { ReactionPhase, StageTelemetry } from '../../three/ProjectStage3D';
import { RoverTelemetry } from '../../three/RoverArena3D';
import {
  ArduinoPinId, CircuitAlert, CircuitComponent, CodeBlock, ComponentType, DrawerTab, JumperWire, MultimeterReading,
  PinElectricalState, PinRef, ProbeTarget, RoboticsProject, SerialEntry, SyntaxErrorInfo,
} from '../../types/circuit';

export interface WorkbenchHUDProps {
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
  onOpenCircuits: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  language: Language;
  onToggleLanguage: () => void;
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
