/**
 * App.tsx
 * Holds the workbench state and connects the 3D scene, circuit solver, sketch interpreter and HUD.
 * Self-contained behaviour lives in ./hooks, saving and undo in ./workspace.
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  SerialEntry,
} from './types/circuit';
import { ROBOTICS_PROJECTS, SANDBOX_PROJECT } from './data/ProjectsData';
import {
  getEngineerRank,
  PROJECT_QUIZZES,
} from './data/GamificationData';
import { buildCodeSkeletonHint } from './data/CodeSkeletonHints';
import { PhoneFrame } from './components/PhoneFrame';
import { useCircuitSolver } from './hooks/useCircuitSolver';
import { useGamification } from './hooks/useGamification';
import { useHardwareState } from './hooks/useHardwareState';
import { useReactionGame } from './hooks/useReactionGame';
import { useShareCard } from './hooks/useShareCard';
import { useWorkspaceHistory } from './hooks/useWorkspaceHistory';
import { getLanguage, Language, localizeProject, setLanguage, t } from './i18n';
import { findMissingWires } from './workspace/challenge';
import { migrateLegacySave } from './workspace/library';
import { KEYS, readJson, readText, writeText } from './workspace/storage';
import { createComponentState, findProjectById, parseWorkspace, Workspace, workspaceFromProject } from './workspace/workspace';
const MyCircuitsModal = lazy(() =>
  import('./components/MyCircuitsModal').then((m) => ({ default: m.MyCircuitsModal }))
);
const ProjectHubModal = lazy(() =>
  import('./components/ProjectHubModal').then((m) => ({ default: m.ProjectHubModal }))
);
const RankBadgesModal = lazy(() =>
  import('./components/RankBadgesModal').then((m) => ({ default: m.RankBadgesModal }))
);
import {
  createInitialPinStates,
  getAutoWireColor,
} from './engine/CircuitGraph';
import {
  ArduinoInterpreter,
  DebugState,
  ExecutionSpeed,
  validateArduinoCode,
} from './engine/ArduinoInterpreter';
import { audioSynth } from './engine/AudioSynth';
import { CameraPreset, ThreeWorkbench } from './three/ThreeWorkbench';
import { StageTelemetry } from './three/ProjectStage3D';
import { RoverTelemetry } from './three/RoverArena3D';
import { COMPONENT_CATALOG } from './data/ComponentCatalog';
import { WorkbenchHUD } from './components/WorkbenchHUD';
import { getProjectTutorialSteps, TutorialOverlay } from './components/TutorialOverlay';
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
import { holdShortPresses } from './workspace/buttonHold';
import { monetizationService, type MonetizationState } from './utils/MonetizationService';



export default function App() {
  // ─── Project & Circuit State ──────────────────────────────────────────────
  const [initial] = useState<Workspace>(() => {
    migrateLegacySave();
    return parseWorkspace(readJson(KEYS.workspace)) ?? workspaceFromProject(ROBOTICS_PROJECTS[0]);
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(initial.activeProjectId);
  const [challengeMode, setChallengeMode] = useState<boolean>(initial.challengeMode);
  const {
    completedChallenges, projectStars, xpTotal, xpToast, unlockedBadges, badgeToast, completedQuizzes,
    awardXp, unlockBadge, completeQuiz, completeChallenge, recordHandMadeWire,
  } = useGamification();
  const [circuitsOpen, setCircuitsOpen] = useState<boolean>(false);
  const [language, setLanguageState] = useState<Language>(getLanguage);
  const [projectHubOpen, setProjectHubOpen] = useState<boolean>(false);
  const [proModalOpen, setProModalOpen] = useState<boolean>(false);
  const [rewardGate, setRewardGate] = useState<RewardGateContext | null>(null);
  const [monetization, setMonetization] = useState<MonetizationState>(() => monetizationService.getState());
  const [challengeCompleteModal, setChallengeCompleteModal] = useState<{ title: string; stars: number } | null>(null);
  const [rankModalOpen, setRankModalOpen] = useState<boolean>(false);
  const [uiShake, setUiShake] = useState<boolean>(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(initial.hintLevel);
  const [ghostWiresVisible, setGhostWiresVisible] = useState<boolean>(initial.challengeMode && initial.hintLevel >= 2);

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
    return readText(KEYS.tourDone) !== 'true';
  });
  const [tutorialStep, setTutorialStep] = useState<number>(0);
  const [performanceMode, setPerformanceMode] = useState<boolean>(() => {
    try {
      const saved = readText(KEYS.perfMode);
      if (saved !== null) return saved === 'true';
      const cores = navigator.hardwareConcurrency ?? 8;
      const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
      return cores <= 4 || mem <= 4;
    } catch {
      return false;
    }
  });
  const [xrayMode, setXrayMode] = useState<boolean>(() => {
    return readText(KEYS.xrayMode) === 'true';
  });
  const [jumpToLineSignal, setJumpToLineSignal] = useState<{ line: number; token: number } | null>(null);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPreset>('iso');
  const [roverArenaMode, setRoverArenaMode] = useState<boolean>(
    !initial.challengeMode && Boolean(findProjectById(initial.activeProjectId).launchRoverArena)
  );
  const [stageMode, setStageMode] = useState<boolean>(false);
  const [solarAutoSweep, setSolarAutoSweep] = useState<boolean>(false);
  const [stageTelemetry, setStageTelemetry] = useState<StageTelemetry>({
    projectId: initial.activeProjectId,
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

  const [pinStates, setPinStates] = useState<Record<ArduinoPinId, PinElectricalState>>(createInitialPinStates);
  const [serialLogs, setSerialLogs] = useState<SerialEntry[]>([]);
  const [alerts, setAlerts] = useState<CircuitAlert[]>([]);

  const triggerUiShake = useCallback(() => {
    setUiShake(true);
    window.setTimeout(() => setUiShake(false), 380);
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
  const challengeModeRef = useRef<boolean>(challengeMode);
  challengeModeRef.current = challengeMode;
  const breakpointsRef = useRef<Set<number>>(breakpoints);
  const executionSpeedRef = useRef<ExecutionSpeed>(executionSpeed);
  const appendSerial = useCallback((text: string, isInput = false) => {
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, '0');
    const timestamp = `${two(now.getMinutes())}:${two(now.getSeconds())}.${Math.floor(now.getMilliseconds() / 100)}`;
    const id = `s_${now.getTime()}_${Math.random().toString(36).slice(2, 6)}`;
    setSerialLogs((prev) => [...prev.slice(-140), { id, timestamp, text, isInput }]);
  }, []);
  const flashSerialLed = useCallback(() => workbenchRef.current?.flashTxLed(), []);
  const hardware = useHardwareState(flashSerialLed, appendSerial);
  const { buildBridge, resetHardware } = hardware;
  const burntAlertsSentRef = useRef<Set<string>>(new Set());
  const lastToneFreqsRef = useRef<Map<string, number>>(new Map());

  componentsRef.current = components;
  wiresRef.current = wires;
  isRunningRef.current = isRunning;
  breakpointsRef.current = breakpoints;
  executionSpeedRef.current = executionSpeed;

  // `language` is a dependency because the project text is translated.
  const activeProject = useMemo(
    () => localizeProject(findProjectById(activeProjectId)),
    [activeProjectId, language]
  );
  const projects = useMemo(() => ROBOTICS_PROJECTS.map(localizeProject), [language]);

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


  const missingProjectWires = useMemo(
    () => (challengeMode ? findMissingWires(activeProject, components, wires) : []),
    [challengeMode, activeProject, components, wires]
  );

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

  const setReactionButton = useCallback((pressed: boolean) => {
    setComponents((prev) =>
      prev.map((c) => (c.id === 'btn_react' ? { ...c, state: { ...c.state, pressed } } : c))
    );
  }, []);
  const {
    reactionBestMs, reactionLastMs, reactionPhase, reactionIsNewBest,
    handleReactionSmashRef, handleReactionButtonPress, tickReaction,
  } = useReactionGame({
    active: activeProjectId === 'reaction-time-game',
    isRunningRef, workbenchRef, pushAlert, setButtonPressed: setReactionButton,
  });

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
          recordHandMadeWire();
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
      onButtonPressChange: holdShortPresses((componentId, pressed) => {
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
      }),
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
        pushAlert('info', t('Arduino Reset'), t('Reset button pressed — MCU restarted.'));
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
    writeText(KEYS.perfMode, String(performanceMode));
  }, [performanceMode]);

  useEffect(() => {
    workbenchRef.current?.setXrayMode(xrayMode);
    writeText(KEYS.xrayMode, String(xrayMode));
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

  const { shareCardUrl, setShareCardUrl, handleShareCircuit, handleDownloadShareCard, handleShareOrCopyCard } =
    useShareCard({
      workbenchRef, activeProject, components, wires, code, completedChallenges, projectStars, pushAlert,
      reactionScoreMs: reactionLastMs ?? reactionBestMs,
    });

  // ─── Capacitor Android Native Polish (StatusBar + Hardware Back Button) ───
  const circuitsOpenRef = useRef<boolean>(circuitsOpen);
  circuitsOpenRef.current = circuitsOpen;
  const proModalOpenRef = useRef<boolean>(proModalOpen);
  proModalOpenRef.current = proModalOpen;
  const tutorialActiveRef = useRef<boolean>(tutorialActive);
  tutorialActiveRef.current = tutorialActive;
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
    if (circuitsOpen && !monetization.adsRemoved) {
      monetizationService.prepareInterstitialOnIntent();
    }
  }, [circuitsOpen, monetization.adsRemoved]);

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
      if (proModalOpenRef.current) {
        setProModalOpen(false);
        setRewardGate(null);
        NativeBridge.hapticLight();
        return true;
      }
      if (shareCardUrlRef.current) {
        setShareCardUrl(null);
        NativeBridge.hapticLight();
        return true;
      }
      if (circuitsOpenRef.current) {
        setCircuitsOpen(false);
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
      if (tutorialActiveRef.current) {
        setTutorialActive(false);
        writeText(KEYS.tourDone, 'true');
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
      pushAlert('info', t('Press Back Again'), t('Tap Back again to exit ArduinoLab 3D.'), 2000);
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

  useCircuitSolver({
    hardware, isRunningRef, componentsRef, wiresRef, workbenchRef, stageModeRef, activeProjectIdRef, roverArenaModeRef, burntAlertsSentRef, lastToneFreqsRef, redProbeRef, blackProbeRef, wasContinuityRef, pushAlert, triggerUiShake, unlockBadge, tickReaction, setComponents, setStageTelemetry, setRoverTelemetry, setPinStates, setMultimeterReading,
  });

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
    resetHardware();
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
      writeText(KEYS.tourDone, 'true');
    }
  }, [tutorialActive, tutorialStep, activeProjectId, isRunning, activeTab, drawerOpen]);

  const startSimulation = useCallback(() => {
    if (syntaxErrors.length > 0) {
      pushAlert('error', t('Compile Error'), t('Line {0}: {1}', syntaxErrors[0].line, syntaxErrors[0].message));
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
        pushAlert('error', t('Runtime Error (Line {0})', err.line), err.message);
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
      awardXp(10, t('CIRCUIT WORKING!'));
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
    appendSerial(`> ${trimmed}`, true);
    interpreterRef.current?.pushSerialInput(trimmed);
  }, [appendSerial]);

  const handleToggleRun = () => {
    NativeBridge.hapticLight();
    if (isRunning) stopSimulation();
    else startSimulation();
  };

  // ─── Project Selection & Challenge Mode ───────────────────────────────────
  const applySelectProject = useCallback((projectId: string, asChallenge: boolean) => {
    NativeBridge.hapticLight();
    stopSimulation();
    const targetProject = localizeProject(findProjectById(projectId));
    const data = workspaceFromProject(targetProject);
    const effectiveChallenge = targetProject.isSandbox ? false : asChallenge;

    setActiveProjectId(targetProject.id);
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
      pushAlert('success', t('Blank Sandbox Ready'), t('Spawn 3D parts from the tray below and tap Pin A → Pin B to wire your circuit!'), 4500);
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
      setCode(`// CHALLENGE: ${targetProject.title}\n// Goal: ${targetProject.challengeGoal}\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  delay(200);\n}`);
      pushAlert('info', t('Challenge Started: {0}', targetProject.title), targetProject.challengeGoal, 6000);
    } else {
      setComponents(data.components);
      setWires(data.wires);
      setBlocks(data.blocks);
      setCode(data.code);
      setStageMode(false);
      setRoverArenaMode(Boolean(targetProject.launchRoverArena));
      pushAlert('success', t('Loaded: {0}', targetProject.title), targetProject.description, 4500);
    }
  }, [pushAlert, stopSimulation]);

  const handleSelectProject = (projectId: string, asChallenge: boolean) => {
    const targetProject = localizeProject(findProjectById(projectId));
    if (!monetizationService.isProjectUnlocked(targetProject.id, targetProject.difficulty)) {
      NativeBridge.hapticLight();
      setRewardGate({
        kind: 'project',
        projectId: targetProject.id,
        title: t('Unlock "{0}"', targetProject.title),
        subtitle: t('{0} mission — watch a short ad to unlock for this session, or upgrade to PRO to unlock all 15+ projects permanently.', targetProject.difficulty),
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
      pushAlert('warning', t('Missing Parts'), t('Add required component(s): {0}', missing.join(', ')));
      return;
    }
    if (wires.length < checks.minWires) {
      pushAlert('warning', t('Incomplete Wiring'), t('Need at least {0} jumper wires (currently {1}).', checks.minWires, wires.length));
      return;
    }
    if (syntaxErrors.length > 0) {
      pushAlert('error', t('Fix Code Errors'), t('Line {0}: {1}', syntaxErrors[0].line, syntaxErrors[0].message));
      return;
    }
    const missingCode = (checks.codeMustContain ?? []).filter((kw) => !code.includes(kw));
    if (missingCode.length > 0) {
      pushAlert('warning', t('Code Incomplete'), t('Your sketch should use: {0}', missingCode.join(', ')));
      return;
    }

    // Success! Award 3 Stars (0 hints), 2 Stars (1-2 hints), or 1 Star (3 hints)
    const stars = hintLevel === 0 ? 3 : hintLevel <= 2 ? 2 : 1;
    audioSynth.playSuccessChime();
    NativeBridge.hapticHeavy();
    completeChallenge(activeProject.id, stars);
    if (hintLevel === 0) {
      unlockBadge('zero-hint-hero');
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
      awardXp(25, t('ALL WIRES CONNECTED!'));
    }
  }, [missingProjectWires, awardXp, wires.length]);

  const handleAutoWireNext = useCallback(() => {
    if (missingProjectWires.length === 0) return;
    if (!monetizationService.hasHint3Access(activeProject.id)) {
      setRewardGate({
        kind: 'hint3',
        projectId: activeProject.id,
        title: t('Unlock Auto-Wire & C++ Hint'),
        subtitle: t('Watch a short ad to unlock Auto-Wire & Hint 3 for this mission, or go PRO for unlimited access.'),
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
        pushAlert('info', t('Hint 1/3: Required Parts'), t('Place the pulsing part(s) from the Parts tray: {0}', missingRequiredTypes.join(', ')), 5500);
      } else {
        pushAlert('success', t('Hint 1/3: Parts Ready!'), t('All required component types are already on your workbench.'), 4000);
      }
    } else if (nextLevel === 2) {
      setGhostWiresVisible(true);
      pushAlert('info', t('Hint 2/3: 3D Ghost Wires ON'), t('Follow the pulsing cyan 3D ghost wires to connect each pin. They vanish automatically as you wire them!'), 6000);
    } else if (nextLevel === 3) {
      setCodeMode('cpp');
      setDrawerOpen(true);
      setActiveTab('code');
      const skeleton = buildCodeSkeletonHint(activeProject);
      setCode((prev) => (prev.includes('// ── HINT 3: C++ SKELETON') ? prev : `${skeleton}\n\n${prev}`));
      pushAlert('info', t('Hint 3/3: Code Skeleton Added'), t('Inserted commented C++ pseudocode at the top of your editor without overwriting your code.'), 5500);
    }
  };

  const handleShowHint = () => {
    if (!challengeMode || hintLevel >= 3) return;
    const nextLevel = (hintLevel + 1) as 1 | 2 | 3;
    if (nextLevel === 3 && !monetizationService.hasHint3Access(activeProject.id)) {
      setRewardGate({
        kind: 'hint3',
        projectId: activeProject.id,
        title: t('Unlock Hint 3: Full C++ Skeleton'),
        subtitle: t('Hints 1 & 2 are free! Watch a short ad to unlock the C++ skeleton for this mission, or go PRO.'),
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
      state: createComponentState(type),
    };

    setComponents((prev) => [...prev, newComp]);
    setSelectedComponentId(newComp.id);
    audioSynth.playWireSnap();
    pushAlert('info', t('Spawned {0}', newComp.label), t('Tap any pin on this part, then tap an Arduino or Breadboard pin to wire it.'), 3000);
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
    pushAlert('success', t('LED Replaced'), t('Fresh LED installed! Make sure a 220Ω resistor is in series before connecting 5V.'));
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
    pushAlert('info', t('Workbench Cleared'), t('Spawn components from the Parts tray or pick a Robotics Project above.'));
  };

  // ─── Undo, Auto-Save & Saved Circuits ─────────────────────────────────────
  const restoreWorkspace = useCallback((w: Workspace) => {
    if (w.activeProjectId !== activeProjectIdRef.current || w.challengeMode !== challengeModeRef.current) {
      stopSimulation();
      setStageMode(false);
      setRoverArenaMode(!w.challengeMode && Boolean(findProjectById(w.activeProjectId).launchRoverArena));
      setTutorialStep(0);
    }
    setPendingPin(null);
    setSelectedWireId(null);
    setSelectedComponentId(null);
    setRedProbe(null);
    setBlackProbe(null);
    setMultimeterReading(null);
    workbenchRef.current?.setCodeHighlightPins([], []);
    setActiveProjectId(w.activeProjectId);
    setChallengeMode(w.challengeMode);
    setHintLevel(w.hintLevel);
    setGhostWiresVisible(w.challengeMode && w.hintLevel >= 2);
    setComponents(w.components);
    setWires(w.wires);
    setBlocks(w.blocks);
    setCode(w.code);
  }, [stopSimulation]);

  const workspace: Workspace = { activeProjectId, challengeMode, hintLevel, components, wires, blocks, code };
  const { canUndo, canRedo, undo, redo } = useWorkspaceHistory(workspace, restoreWorkspace);

  const openCircuit = (w: Workspace, name: string) => {
    stopSimulation();
    setBreakpoints(new Set());
    setSerialLogs([]);
    burntAlertsSentRef.current.clear();
    restoreWorkspace(w);
    setCircuitsOpen(false);
    audioSynth.playSuccessChime();
    pushAlert('success', t('Opened: {0}', name), t('Use Undo to go back to your previous circuit.'));
    monetizationService.showInterstitialIfReady().catch(() => {});
  };

  const importCircuitFile = (w: Workspace, name: string) => {
    // An imported file must not open a mission that is still locked. The circuit itself works in the sandbox.
    const project = findProjectById(w.activeProjectId);
    const unlocked = monetizationService.isProjectUnlocked(project.id, project.difficulty);
    openCircuit(unlocked ? w : { ...w, activeProjectId: SANDBOX_PROJECT.id }, name);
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

  return (
    <PhoneFrame shake={uiShake} modalOpen={projectHubOpen || rankModalOpen || circuitsOpen || proModalOpen}>
    {/* 3D WebGL Workbench Canvas */}
    <div
      ref={canvasHostRef}
      className="absolute inset-x-0 top-0"
      style={{ bottom: 'var(--canvas-bottom-clearance, 0px)' }}
    />

    {/* Mobile-First Glassmorphic HUD */}
    <WorkbenchHUD
        projects={projects}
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
        onCompleteQuiz={completeQuiz}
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
      title: t('Unlock X-Ray Breadboard Mode'),
      subtitle: t('Watch a short ad for a 30-minute Pro Tools trial, or upgrade to PRO forever.'),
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
        onOpenCircuits={() => setCircuitsOpen(true)}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => {
          NativeBridge.hapticLight();
          undo();
        }}
        onRedo={() => {
          NativeBridge.hapticLight();
          redo();
        }}
        language={language}
        onToggleLanguage={() => {
          const next: Language = language === 'hi' ? 'en' : 'hi';
          setLanguage(next);
          setLanguageState(next);
        }}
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
      title: t('Unlock Virtual Multimeter & Oscilloscope'),
      subtitle: t('Watch a short ad for a 30-minute Pro Tools trial, or upgrade to PRO forever.'),
      onUnlocked: () => {
        setProbeMode(true);
        setPendingPin(null);
        pushAlert('info', t('Probe / Meter Mode Active'), t('Tap any two pins to attach Red (+) and Black (−) multimeter probes.'), 3200);
      },
    });
    setProModalOpen(true);
    return;
          }
          setProbeMode(next);
          if (next) {
    setPendingPin(null);
    pushAlert('info', t('Probe / Meter Mode Active'), t('Tap any two pins to attach Red (+) and Black (−) multimeter probes.'), 3200);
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
        {circuitsOpen && (
          <MyCircuitsModal
            workspace={workspace}
            suggestedName={activeProject.title}
            onOpenCircuit={openCircuit}
            onImportCircuit={importCircuitFile}
            onClose={() => setCircuitsOpen(false)}
          />
        )}
        {projectHubOpen && (
          <ProjectHubModal
    open={projectHubOpen}
    onClose={() => setProjectHubOpen(false)}
    projects={projects}
    sandboxProject={localizeProject(SANDBOX_PROJECT)}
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
    writeText(KEYS.tourDone, 'true');
    audioSynth.playSuccessChime();
          } else {
    setTutorialStep((s) => s + 1);
          }
        }}
        onSkip={() => {
          setTutorialActive(false);
          writeText(KEYS.tourDone, 'true');
        }}
    />
    </PhoneFrame>
  );
}
