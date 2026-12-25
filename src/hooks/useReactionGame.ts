/** Phases, scoring and controls of the reaction time project. */

import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { audioSynth } from '../engine/AudioSynth';
import type { ReactionPhase } from '../three/ProjectStage3D';
import type { ThreeWorkbench } from '../three/ThreeWorkbench';
import { CircuitAlert } from '../types/circuit';
import { NativeBridge } from '../utils/NativeBridge';
import { KEYS, readText, writeText } from '../workspace/storage';
import { t } from '../i18n';

interface ReactionGameOptions {
  active: boolean;
  isRunningRef: RefObject<boolean>;
  workbenchRef: RefObject<ThreeWorkbench | null>;
  pushAlert: (severity: CircuitAlert['severity'], title: string, message: string) => void;
  setButtonPressed: (pressed: boolean) => void;
}

function readBest(): number | null {
  const n = parseInt(readText(KEYS.reactionBest) ?? '', 10);
  return n > 0 && n < 60000 ? n : null;
}

export function useReactionGame({ active, isRunningRef, workbenchRef, pushAlert, setButtonPressed }: ReactionGameOptions) {
  const [reactionBestMs, setReactionBestMs] = useState<number | null>(readBest);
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

  const handleReactionSmash = useCallback(() => {
    if (!active) return;
    if (!isRunningRef.current) {
      pushAlert('info', t('Press RUN first'), t('Start the simulation, wait for GREEN + beep, then smash!'));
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
      pushAlert('error', t('Too Early!'), t('False start! Wait until the Green LED lights up.'));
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
        writeText(KEYS.reactionBest, String(elapsedMs));
        audioSynth.playSuccessChime();
        NativeBridge.hapticHeavy();
        const tier =
          elapsedMs < 180 ? 'GODLIKE' : elapsedMs < 250 ? 'PRO' : elapsedMs < 350 ? 'FAST' : 'GOOD';
        pushAlert('success', t('New Personal Best: {0} ms!', elapsedMs), t('{0} reflex speed saved! Tap Share Score to brag.', tier));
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
  }, [active, isRunningRef, pushAlert, workbenchRef]);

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
    setButtonPressed(pressed);
  }, [setButtonPressed]);

  // Reset reflex transient state when switching projects
  useEffect(() => {
    if (!active) {
      reactionGoStartRef.current = null;
      reactionHoldUntilRef.current = 0;
      reactionPhaseRef.current = 'READY';
      reactionNewBestRef.current = false;
      setReactionPhase('READY');
      setReactionIsNewBest(false);
    }
  }, [active]);

  // Keyboard Space shortcut for Reaction Time Game (ignored when typing in editor/inputs)
  useEffect(() => {
    if (!active) return;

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
  }, [active, handleReactionButtonPress]);

  /** Follows the WAIT and GO LEDs. Called by the solver loop. */
  const tickReaction = useCallback((waitLed: number, goLed: number) => {
    const now = performance.now();
    const running = isRunningRef.current;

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

    workbenchRef.current?.setReactionGameState({
      phase: reactionPhaseRef.current,
      lastMs: reactionLastRef.current,
      bestMs: reactionBestRef.current,
      isNewBest: reactionNewBestRef.current,
    });
  }, [isRunningRef, workbenchRef]);

  return {
    reactionBestMs, reactionLastMs, reactionPhase, reactionIsNewBest,
    handleReactionSmashRef, handleReactionButtonPress, tickReaction,
  };
}
