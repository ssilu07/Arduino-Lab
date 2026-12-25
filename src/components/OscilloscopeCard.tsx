/**
 * OscilloscopeCard.tsx
 * Compact glassmorphic Virtual Multimeter & 60 FPS Real-Time Oscilloscope Card.
 * - Digital multimeter readout: DC Voltage (V), Continuity (0.0 Ω · CONTINUITY), Resistance (Ω)
 * - 60 FPS HTML5 <canvas> scrolling waveform (0V to 5V grid, auto-scales to 10V for VIN):
 *   * True square wave with exact duty cycle (duty / 255) for analogWrite() PWM signals
 *   * Live frequency-scaled square wave for tone(pin, freq) signals
 *   * Smooth real-time scrolling voltage trace for analogRead / Potentiometer & DC signals
 */

import React, { useEffect, useRef } from 'react';
import { Activity, ArrowLeftRight, Volume2, X } from 'lucide-react';
import { MultimeterReading, ProbeTarget } from '../types/circuit';
import { t } from '../i18n';

interface OscilloscopeCardProps {
  redProbe: ProbeTarget;
  blackProbe: ProbeTarget;
  reading: MultimeterReading;
  onSwapProbes: () => void;
  onClearProbes: () => void;
}

function formatResistance(ohms: number): string {
  if (ohms >= 1000) {
    const k = ohms / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)} kΩ`;
  }
  return `${ohms} Ω`;
}

export const OscilloscopeCard: React.FC<OscilloscopeCardProps> = ({
  redProbe,
  blackProbe,
  reading,
  onSwapProbes,
  onClearProbes,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readingRef = useRef<MultimeterReading>(reading);
  readingRef.current = reading;

  // Ring buffer for smooth analog / DC scrolling trace (220 samples @ 60 FPS ≈ 3.6s history)
  const historyRef = useRef<number[]>(new Array(220).fill(0));
  const phaseRef = useRef<number>(0);

  // Reset history when probe pair changes so trace starts cleanly
  useEffect(() => {
    const v = Math.abs(readingRef.current.voltageDiff);
    historyRef.current = new Array(220).fill(v);
  }, [redProbe.ref, blackProbe.ref]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (document.hidden) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = readingRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 312;
      const cssH = canvas.clientHeight || 110;

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Layout padding
      const padL = 28;
      const padR = 8;
      const padT = 10;
      const padB = 14;
      const plotW = cssW - padL - padR;
      const plotH = cssH - padT - padB;

      // Determine vertical voltage scale (0..5V standard, auto-expand to 0..10V for VIN 9V)
      const peakAbsV = Math.max(Math.abs(cur.voltageDiff), cur.redVoltage, cur.blackVoltage);
      const maxV = peakAbsV > 5.2 ? 10 : 5;
      const vToY = (v: number) => {
        const clamped = Math.max(0, Math.min(maxV, v));
        return padT + plotH * (1 - clamped / maxV);
      };

      // 1. Oscilloscope CRT/OLED dark background
      ctx.fillStyle = '#040b18';
      ctx.fillRect(0, 0, cssW, cssH);

      // 2. Subtle oscilloscope graticule grid
      ctx.strokeStyle = 'rgba(30, 58, 95, 0.45)';
      ctx.lineWidth = 1;
      const vSteps = maxV === 10 ? [0, 2.5, 5, 7.5, 10] : [0, 1, 2.5, 4, 5];
      for (const gv of vSteps) {
        const y = Math.round(vToY(gv)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
      }

      const hDivs = 8;
      for (let i = 0; i <= hDivs; i++) {
        const x = Math.round(padL + (plotW * i) / hDivs) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
      }

      // 3. Y-axis voltage labels (0V, 2.5V, 5V or 0V, 5V, 10V)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
      ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const labels = maxV === 10 ? [0, 5, 10] : [0, 2.5, 5];
      for (const lv of labels) {
        const text = Number.isInteger(lv) ? `${lv}V` : `${lv.toFixed(1)}V`;
        ctx.fillText(text, padL - 4, vToY(lv));
      }

      // 4. Trace color by signal kind
      const traceColor =
        cur.signalKind === 'continuity'
          ? '#f59e0b'
          : cur.signalKind === 'pwm' || cur.signalKind === 'servo'
          ? '#22d3ee'
          : cur.signalKind === 'tone'
          ? '#c084fc'
          : cur.signalKind === 'analog'
          ? '#a3e635'
          : '#34d399';

      // Advance phase for periodic signals (PWM / Tone / Servo)
      if (cur.signalKind === 'pwm' || cur.signalKind === 'servo') {
        const duty = cur.pwmDuty ?? 0;
        const cyclesVisible = cur.signalKind === 'servo' ? 3 : 4.5;
        phaseRef.current = (phaseRef.current + dt * 1.35) % 1;

        // Average DC dashed reference line
        const avgV = Math.abs(cur.voltageDiff);
        const avgY = vToY(avgV);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, avgY);
        ctx.lineTo(padL + plotW, avgY);
        ctx.stroke();
        ctx.restore();

        // Draw crisp square wave
        const highY = vToY(5);
        const lowY = vToY(0);

        ctx.save();
        ctx.strokeStyle = traceColor;
        ctx.lineWidth = 2;
        ctx.shadowColor = traceColor;
        ctx.shadowBlur = 7;
        ctx.beginPath();

        if (duty <= 0.004) {
          ctx.moveTo(padL, lowY);
          ctx.lineTo(padL + plotW, lowY);
        } else if (duty >= 0.996) {
          ctx.moveTo(padL, highY);
          ctx.lineTo(padL + plotW, highY);
        } else {
          const samples = Math.max(120, Math.floor(plotW));
          let prevHigh: boolean | null = null;
          for (let i = 0; i <= samples; i++) {
            const x = padL + (i / samples) * plotW;
            const cyclePos = ((i / samples) * cyclesVisible + phaseRef.current) % 1;
            const isHigh = cyclePos < duty;
            const y = isHigh ? highY : lowY;
            if (prevHigh === null) {
              ctx.moveTo(x, y);
            } else {
              if (isHigh !== prevHigh) {
                ctx.lineTo(x, prevHigh ? highY : lowY);
              }
              ctx.lineTo(x, y);
            }
            prevHigh = isHigh;
          }
        }
        ctx.stroke();
        ctx.restore();
      } else if (cur.signalKind === 'tone') {
        const freq = cur.frequencyHz ?? 440;
        // Visually scale cycles across screen with log frequency so pitch changes are clear
        const cyclesVisible = Math.max(4, Math.min(18, Math.round(3 + Math.log2(Math.max(50, freq) / 50) * 2.4)));
        phaseRef.current = (phaseRef.current + dt * (1.5 + cyclesVisible * 0.14)) % 1;

        const highY = vToY(5);
        const lowY = vToY(0);
        const samples = Math.max(160, Math.floor(plotW));

        ctx.save();
        ctx.strokeStyle = traceColor;
        ctx.lineWidth = 1.9;
        ctx.shadowColor = traceColor;
        ctx.shadowBlur = 7;
        ctx.beginPath();

        let prevHigh: boolean | null = null;
        for (let i = 0; i <= samples; i++) {
          const x = padL + (i / samples) * plotW;
          const cyclePos = ((i / samples) * cyclesVisible + phaseRef.current) % 1;
          const isHigh = cyclePos < 0.5;
          const y = isHigh ? highY : lowY;
          if (prevHigh === null) {
            ctx.moveTo(x, y);
          } else {
            if (isHigh !== prevHigh) {
              ctx.lineTo(x, prevHigh ? highY : lowY);
            }
            ctx.lineTo(x, y);
          }
          prevHigh = isHigh;
        }
        ctx.stroke();
        ctx.restore();
      } else {
        // Real-time scrolling analog / DC / continuity waveform
        const hist = historyRef.current;
        const sampleV = cur.continuity ? 0 : Math.abs(cur.voltageDiff);
        hist.push(sampleV);
        if (hist.length > 220) hist.shift();

        // Subtle fill gradient under curve
        const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
        grad.addColorStop(0, cur.signalKind === 'analog' ? 'rgba(163, 230, 53, 0.22)' : 'rgba(52, 211, 153, 0.18)');
        grad.addColorStop(1, 'rgba(4, 11, 24, 0.0)');

        ctx.beginPath();
        for (let i = 0; i < hist.length; i++) {
          const x = padL + (i / (hist.length - 1)) * plotW;
          const y = vToY(hist[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(padL + plotW, padT + plotH);
        ctx.lineTo(padL, padT + plotH);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Glowing phosphor trace
        ctx.save();
        ctx.strokeStyle = traceColor;
        ctx.lineWidth = 2.1;
        ctx.shadowColor = traceColor;
        ctx.shadowBlur = 7;
        ctx.beginPath();
        for (let i = 0; i < hist.length; i++) {
          const x = padL + (i / (hist.length - 1)) * plotW;
          const y = vToY(hist[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Leading-edge glowing beam dot
        const lastY = vToY(hist[hist.length - 1]);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(padL + plotW - 1, lastY, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle polarity indicator on negative differential readings
      if (!cur.continuity && cur.voltageDiff < -0.05) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
        ctx.font = '700 9px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText('INV (-)', padL + plotW - 4, padT + 2);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Format primary digital readout & secondary telemetry line
  const dutyPct = reading.pwmDuty !== null ? Math.round(reading.pwmDuty * 100) : null;
  const signedVoltage = `${reading.voltageDiff >= 0 ? '+' : ''}${reading.voltageDiff.toFixed(2)} V`;

  let modeBadge = 'DC VOLT';
  let modeBadgeCls = 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40';
  let telemetryLine = `V(+): ${reading.redVoltage.toFixed(2)}V · V(-): ${reading.blackVoltage.toFixed(2)}V`;

  if (reading.continuity) {
    modeBadge = 'CONTINUITY';
    modeBadgeCls = 'bg-amber-500/25 text-amber-200 border-amber-400/50';
    telemetryLine = 'Same conductive net · Shorted path';
  } else if (reading.signalKind === 'pwm') {
    modeBadge = 'PWM';
    modeBadgeCls = 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50';
    telemetryLine = `Duty: ${dutyPct ?? 0}% · ~${reading.frequencyHz ?? 490} Hz`;
  } else if (reading.signalKind === 'tone') {
    modeBadge = 'TONE';
    modeBadgeCls = 'bg-purple-500/25 text-purple-200 border-purple-400/50';
    telemetryLine = `Freq: ${reading.frequencyHz ?? 0} Hz · Square Wave`;
  } else if (reading.signalKind === 'servo') {
    modeBadge = 'SERVO';
    modeBadgeCls = 'bg-sky-500/25 text-sky-200 border-sky-400/50';
    telemetryLine = `Duty: ${((reading.pwmDuty ?? 0) * 100).toFixed(1)}% · ${reading.frequencyHz ?? 50} Hz`;
  } else if (reading.signalKind === 'analog') {
    modeBadge = 'ANALOG';
    modeBadgeCls = 'bg-lime-500/20 text-lime-200 border-lime-400/45';
    telemetryLine =
      reading.analogValue !== null
        ? `ADC: ${reading.analogValue} / 1023 · Live Analog`
        : `V(+): ${reading.redVoltage.toFixed(2)}V · V(-): ${reading.blackVoltage.toFixed(2)}V`;
  }

  return (
    <div
      data-testid="oscilloscope-card"
      className="pointer-events-auto glass-panel rounded-2xl p-2.5 border-cyan-400/45 shadow-2xl shadow-black/70 w-full space-y-2"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
          <Activity className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="font-display text-[11px] font-bold tracking-wider uppercase text-cyan-100 truncate">{t('Multimeter & Scope')}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onSwapProbes}
            className="p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-cyan-200 transition-colors"
            title={t('Swap Red (+) and Black (-) Probes')}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClearProbes}
            className="p-1 rounded-lg bg-slate-800/80 hover:bg-rose-600/70 text-slate-300 hover:text-white transition-colors"
            title={t('Detach Probes')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Probe Target Pills */}
      <div className="flex items-center gap-1.5 text-[11px] font-mono-code">
        <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 truncate">
          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
          <strong>+</strong>
          <span className="truncate">{redProbe.label}</span>
        </span>
        <span className="text-slate-500">↔</span>
        <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-500/50 text-slate-200 truncate">
          <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />
          <strong>−</strong>
          <span className="truncate">{blackProbe.label}</span>
        </span>
      </div>

      {/* Digital Multimeter Readout */}
      <div className="rounded-xl bg-slate-950/90 border border-slate-800/90 px-3 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          {reading.continuity ? (
            <div className="flex items-center gap-1.5 font-mono-code text-base font-extrabold text-amber-300 tracking-tight">
              <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{t('0.0 Ω · CONTINUITY')}</span>
            </div>
          ) : reading.resistanceOhms !== null && Math.abs(reading.voltageDiff) < 0.05 ? (
            <div className="font-mono-code text-lg font-extrabold text-amber-300 tracking-tight">
              {formatResistance(reading.resistanceOhms)}
            </div>
          ) : (
            <div className="flex items-baseline gap-2">
              <span className="font-mono-code text-xl font-extrabold text-cyan-200 tracking-tight">
                {signedVoltage}
              </span>
              {reading.resistanceOhms !== null && (
                <span className="font-mono-code text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-400/35 px-1.5 py-0.5 rounded-md">
                  {formatResistance(reading.resistanceOhms)}
                </span>
              )}
            </div>
          )}

          <div className="text-[11px] font-mono-code text-slate-400 mt-0.5 truncate">
            {telemetryLine}
          </div>
        </div>

        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 ${modeBadgeCls}`}>
          {modeBadge}
        </span>
      </div>

      {/* 60 FPS Live Scrolling Oscilloscope Canvas */}
      <div className="rounded-xl overflow-hidden border border-cyan-500/25 bg-[#040b18] relative">
        <canvas ref={canvasRef} className="block w-full h-[110px]" />
      </div>
    </div>
  );
};
