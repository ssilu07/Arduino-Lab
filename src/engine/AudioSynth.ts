/**
 * AudioSynth.ts
 * 100% offline Web Audio API procedural sound synthesizer for ArduinoLab 3D.
 * Zero external audio assets — generates piezo square-wave tones, mechanical
 * switch clicks, wire snap clicks, LED overcurrent POP explosions, servo gear hum,
 * and achievement chimes.
 */

interface ActiveTone {
  osc: OscillatorNode;
  gain: GainNode;
  freq: number;
}

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeTones = new Map<string, ActiveTone>();
  private muted = false;
  private lastServoHumTime = 0;
  private motorHumOsc: OscillatorNode | null = null;
  private motorHumFilter: BiquadFilterNode | null = null;
  private motorHumGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAllTones();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.015);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Play continuous piezo buzzer tone (square wave) for a given pin/component key */
  public playTone(key: string, frequency: number): void {
    const freq = Math.max(31, Math.min(8000, Math.round(frequency)));
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const existing = this.activeTones.get(key);
    if (existing) {
      if (Math.abs(existing.freq - freq) > 1) {
        existing.osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.008);
        existing.freq = freq;
      }
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    // Soft attack to prevent speaker pop
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.012);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();

    this.activeTones.set(key, { osc, gain, freq });
  }

  /** Stop piezo tone on a given pin/component key */
  public stopTone(key: string): void {
    const existing = this.activeTones.get(key);
    if (!existing) return;
    this.activeTones.delete(key);

    if (this.ctx) {
      const now = this.ctx.currentTime;
      try {
        existing.gain.gain.cancelScheduledValues(now);
        existing.gain.gain.setValueAtTime(Math.max(0.0001, existing.gain.gain.value), now);
        existing.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
        existing.osc.stop(now + 0.025);
      } catch {
        try {
          existing.osc.stop();
        } catch {
          // ignore
        }
      }
    }
  }

  public stopAllTones(): void {
    for (const key of Array.from(this.activeTones.keys())) {
      this.stopTone(key);
    }
    this.stopMotorHum();
  }

  /** Subtle procedural DC gear motor hum proportional to normalized speed (0..1) */
  public setMotorHum(speedIntensity: number): void {
    const clamped = Math.max(0, Math.min(1, speedIntensity));
    if (clamped < 0.03 || this.muted) {
      this.stopMotorHum();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const targetFreq = 75 + clamped * 155; // 75Hz..230Hz gear whirr
    const targetGain = 0.018 + clamped * 0.048;

    if (!this.motorHumOsc || !this.motorHumGain || !this.motorHumFilter) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(targetFreq, now);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240 + clamped * 320, now);
      filter.Q.value = 3.0;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(targetGain, now + 0.06);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);

      this.motorHumOsc = osc;
      this.motorHumFilter = filter;
      this.motorHumGain = gain;
    } else {
      this.motorHumOsc.frequency.setTargetAtTime(targetFreq, now, 0.05);
      this.motorHumFilter.frequency.setTargetAtTime(240 + clamped * 320, now, 0.05);
      this.motorHumGain.gain.setTargetAtTime(targetGain, now, 0.05);
    }
  }

  public stopMotorHum(): void {
    if (!this.motorHumOsc || !this.motorHumGain) return;
    const osc = this.motorHumOsc;
    const gain = this.motorHumGain;
    this.motorHumOsc = null;
    this.motorHumFilter = null;
    this.motorHumGain = null;

    if (this.ctx) {
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        osc.stop(now + 0.06);
      } catch {
        try {
          osc.stop();
        } catch {
          // ignore
        }
      }
    }
  }

  /** Crisp mechanical button click sound */
  public playButtonClick(down = true): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(down ? 1400 : 950, now);
    osc.frequency.exponentialRampToValueAtTime(down ? 240 : 180, now + 0.028);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /** Tactile jumper wire plug-in snap */
  public playWireSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.035);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Subtle SG90 servo micro-gear hum burst */
  public playServoHum(deltaAngle: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const nowMs = performance.now();
    if (nowMs - this.lastServoHumTime < 90) return;
    this.lastServoHumTime = nowMs;

    const now = ctx.currentTime;
    const duration = Math.min(0.28, Math.max(0.07, Math.abs(deltaAngle) / 360));

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.linearRampToValueAtTime(175, now + duration * 0.6);
    osc.frequency.linearRampToValueAtTime(125, now + duration);

    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.5;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  /** Viral LED overcurrent "POP!" explosion (white noise crack + low thump) */
  public playPopExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;

    // 1. Sharp crack noise burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.16));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.95, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    noise.connect(hp);
    hp.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(now);

    // 2. Low-end pop thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);

    oscGain.gain.setValueAtTime(0.8, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /** Crisp multimeter continuity test beep (~2400 Hz) */
  public playContinuityBeep(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2420, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.008);
    gain.gain.setValueAtTime(0.32, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Low arcade foul buzzer tone for false starts / errors */
  public playErrorBuzz(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(135, now + 0.24);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.012);
    gain.gain.setValueAtTime(0.28, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /** Celebration chime for completing a Robotics Challenge */
  public playSuccessChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const start = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.28, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /** Subtle positive 2-note chime when a user wire matches a 3D ghost wire */
  public playGhostMatchChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const notes = [659.25, 987.77]; // E5 -> B5
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const start = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }
}

export const audioSynth = new AudioSynth();
