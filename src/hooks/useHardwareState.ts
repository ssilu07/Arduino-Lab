/** Pin, display and sensor state shared by the running sketch and the circuit solver. */

import { useCallback, useRef } from 'react';
import { ArduinoHardwareBridge } from '../engine/ArduinoInterpreter';
import { audioSynth } from '../engine/AudioSynth';
import { createInitialPinStates } from '../engine/CircuitGraph';
import { ArduinoPinId, OledDrawCommand, PinElectricalState, PinMode } from '../types/circuit';

export function useHardwareState(onSerialActivity: () => void, onSerialLine: (text: string) => void) {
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

  const buildBridge = useCallback((): ArduinoHardwareBridge => {
    const appendSerial = (text: string, newline: boolean) => {
      onSerialActivity();
      if (!newline) {
        serialLineBufferRef.current += text;
        return;
      }
      const fullLine = serialLineBufferRef.current + text;
      serialLineBufferRef.current = '';
      onSerialLine(fullLine);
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
  }, [onSerialActivity, onSerialLine]);

  const resetHardware = useCallback(() => {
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
  }, []);

  return {
    pinStatesRef, pinInputsRef, lcdLinesRef, oledCommittedRef, oledVersionRef, sevenSegOverrideRef,
    getDhtRef, getUltrasonicRef, buildBridge, resetHardware,
  };
}
