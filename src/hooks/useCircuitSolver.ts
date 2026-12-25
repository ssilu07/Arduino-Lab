/** Solves the circuit 20 times a second and passes the result to the 3D scene, sound and (at 5 Hz) React. */

import { pumpWater } from '../engine/waterTank';
import { Dispatch, RefObject, SetStateAction, useEffect } from 'react';
import { audioSynth } from '../engine/AudioSynth';
import { solveCircuit } from '../engine/CircuitGraph';
import type { StageTelemetry } from '../three/ProjectStage3D';
import type { RoverTelemetry } from '../three/RoverArena3D';
import type { ThreeWorkbench } from '../three/ThreeWorkbench';
import {
  ArduinoPinId, CircuitAlert, CircuitComponent, JumperWire, MultimeterReading, PinElectricalState, ProbeTarget,
} from '../types/circuit';
import { NativeBridge } from '../utils/NativeBridge';
import type { useHardwareState } from './useHardwareState';

interface CircuitSolverOptions {
  hardware: ReturnType<typeof useHardwareState>;
  isRunningRef: RefObject<boolean>;
  componentsRef: RefObject<CircuitComponent[]>;
  wiresRef: RefObject<JumperWire[]>;
  workbenchRef: RefObject<ThreeWorkbench | null>;
  stageModeRef: RefObject<boolean>;
  activeProjectIdRef: RefObject<string>;
  roverArenaModeRef: RefObject<boolean>;
  burntAlertsSentRef: RefObject<Set<string>>;
  lastToneFreqsRef: RefObject<Map<string, number>>;
  redProbeRef: RefObject<ProbeTarget | null>;
  blackProbeRef: RefObject<ProbeTarget | null>;
  wasContinuityRef: RefObject<boolean>;
  pushAlert: (severity: CircuitAlert['severity'], title: string, message: string, autoMs?: number) => void;
  triggerUiShake: () => void;
  unlockBadge: (badgeId: string) => void;
  tickReaction: (waitLed: number, goLed: number) => void;
  setComponents: Dispatch<SetStateAction<CircuitComponent[]>>;
  setStageTelemetry: (t: StageTelemetry) => void;
  setRoverTelemetry: (t: RoverTelemetry) => void;
  setPinStates: (p: Record<ArduinoPinId, PinElectricalState>) => void;
  setMultimeterReading: (r: MultimeterReading) => void;
}

export function useCircuitSolver(options: CircuitSolverOptions) {
  const { pinStatesRef, pinInputsRef, lcdLinesRef, oledCommittedRef, oledVersionRef, sevenSegOverrideRef, getDhtRef, getUltrasonicRef } = options.hardware;
  const {
    isRunningRef, componentsRef, wiresRef, workbenchRef, stageModeRef, activeProjectIdRef, roverArenaModeRef, burntAlertsSentRef, lastToneFreqsRef, redProbeRef, blackProbeRef, wasContinuityRef, pushAlert, triggerUiShake, unlockBadge, tickReaction, setComponents, setStageTelemetry, setRoverTelemetry, setPinStates, setMultimeterReading,
  } = options;

  useEffect(() => {
    let uiTick = 0;
    let lastPumpAt = 0;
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
          tickReaction(
            result.componentStates['led_wait']?.brightness ?? 0,
            result.componentStates['led_go']?.brightness ?? 0
          );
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

      if (activeProjectIdRef.current === 'water-tank-alarm') {
        const now = performance.now();
        const pumpSpeed = result.componentStates['motor_pump']?.motorSpeed ?? 0;
        if (!isRunningRef.current || pumpSpeed <= 0) {
          lastPumpAt = now;
        } else if (now - lastPumpAt >= 200) {
          const seconds = Math.min(0.5, (now - lastPumpAt) / 1000);
          lastPumpAt = now;
          setComponents((prev) => pumpWater(prev, pumpSpeed, seconds));
        }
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
        unlockBadge('first-smoke');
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
    // Everything above is a ref, a state setter or a stable callback, so the loop starts once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pushAlert, tickReaction, unlockBadge]);
}
