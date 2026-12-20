import { SoundscapeId } from '../types';

/**
 * Pure Procedural Web Audio API Soundscape Engine for Autobiographical Context Reinstatement
 * & Nervous System Grounding. Zero external audio files — 100% offline on mobile & desktop.
 */
class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private activeId: SoundscapeId = 'none';
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimers: number[] = [];
  private muted = false;

  public getActiveId(): SoundscapeId {
    return this.activeId;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.22, this.ctx.currentTime, 0.25);
    }
  }

  public async unlock(): Promise<void> {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // ignore gesture race
      }
    }
  }

  private createNoiseBuffer(type: 'pink' | 'brown', seconds = 5): AudioBuffer | null {
    if (!this.ctx) return null;
    const sr = this.ctx.sampleRate;
    const len = sr * seconds;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);

    if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        let sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.055;
        b6 = w * 0.115926;

        const fade = Math.min(2400, len / 8);
        if (i < fade) sample *= i / fade;
        else if (i > len - fade) sample *= (len - i) / fade;
        data[i] = sample;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * w) / 1.02;
        let sample = lastOut * 1.4;
        const fade = Math.min(2400, len / 8);
        if (i < fade) sample *= i / fade;
        else if (i > len - fade) sample *= (len - i) / fade;
        data[i] = sample;
      }
    }

    return buf;
  }

  public stop(): void {
    this.activeTimers.forEach((id) => window.clearInterval(id));
    this.activeTimers = [];

    if (this.masterGain && this.ctx) {
      const g = this.masterGain;
      const nodes = [...this.activeNodes];
      const now = this.ctx.currentTime;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      } catch {
        // ignore
      }
      window.setTimeout(() => {
        nodes.forEach((n) => {
          try {
            if ('stop' in n && typeof (n as AudioBufferSourceNode).stop === 'function') {
              (n as AudioBufferSourceNode).stop();
            }
            n.disconnect();
          } catch {
            // ignore
          }
        });
        try {
          g.disconnect();
        } catch {
          // ignore
        }
      }, 420);
    }

    this.activeNodes = [];
    this.masterGain = null;
    this.activeId = 'none';
  }

  public async play(id: SoundscapeId): Promise<void> {
    if (id === 'none') {
      this.stop();
      return;
    }
    if (id === this.activeId && this.masterGain) return;

    this.stop();
    await this.unlock();
    if (!this.ctx) return;

    this.activeId = id;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    master.gain.linearRampToValueAtTime(
      this.muted ? 0.0001 : 0.22,
      this.ctx.currentTime + 1.1
    );
    master.connect(this.ctx.destination);
    this.masterGain = master;

    if (id === 'rain') {
      const buf = this.createNoiseBuffer('pink', 5);
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1150;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 260;

      src.connect(lp);
      lp.connect(hp);
      hp.connect(master);
      src.start();
      this.activeNodes.push(src, lp, hp);

      // Gentle random window raindrop taps
      const dropTimer = window.setInterval(() => {
        if (!this.ctx || !this.masterGain || this.muted) return;
        if (Math.random() > 0.65) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 900 + Math.random() * 900;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.45, now + 0.045);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.035, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.06);
      }, 240);
      this.activeTimers.push(dropTimer);
    } else if (id === 'hearth') {
      const buf = this.createNoiseBuffer('brown', 5);
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;

      src.connect(lp);
      lp.connect(master);
      src.start();
      this.activeNodes.push(src, lp);

      // Soft warm wooden crackles
      const crackleTimer = window.setInterval(() => {
        if (!this.ctx || !this.masterGain || this.muted) return;
        if (Math.random() > 0.42) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220 + Math.random() * 480, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.025);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.038);
      }, 360);
      this.activeTimers.push(crackleTimer);
    } else if (id === 'summer') {
      const buf = this.createNoiseBuffer('pink', 5);
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      src.connect(lp);
      lp.connect(master);
      src.start();
      this.activeNodes.push(src, lp);

      // Very distant soft night cricket pulse
      const cricketTimer = window.setInterval(() => {
        if (!this.ctx || !this.masterGain || this.muted) return;
        if (Math.random() > 0.55) return;
        const now = this.ctx.currentTime;
        for (let p = 0; p < 3; p++) {
          const t = now + p * 0.065;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(3400 + (p % 2) * 140, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.012, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + 0.055);
        }
      }, 1500);
      this.activeTimers.push(cricketTimer);
    } else if (id === 'breeze') {
      const buf = this.createNoiseBuffer('pink', 5);
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;

      // Slow breathing LFO (~0.11 Hz -> gentle ocean/garden breeze swell)
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 210;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      src.connect(filter);
      filter.connect(master);
      src.start();
      this.activeNodes.push(src, filter, lfo, lfoGain);
    }
  }

  /** Warm singing-bowl chime for breathing exhale or symbolic emotional release. */
  public async playBowlChime(freq = 293.66): Promise<void> {
    if (this.muted) return;
    await this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    [freq, freq * 1.5].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.025, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 2.5);
    });
  }

  /**
   * EMDR-inspired gentle stereo-panned bilateral tone (left <-> right).
   * Uses StereoPannerNode when supported, with clean mono fallback.
   */
  public async playBilateralTone(side: 'left' | 'right'): Promise<void> {
    if (this.muted) return;
    await this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(side === 'left' ? 261.63 : 329.63, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(side === 'left' ? -0.82 : 0.82, now);
      g.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      g.connect(this.ctx.destination);
    }

    osc.start(now);
    osc.stop(now + 0.38);
  }
}

export const ambientSound = new AmbientSoundEngine();

export const SOUNDSCAPE_LABELS: Record<SoundscapeId, string> = {
  none: 'Sessiz',
  rain: 'Pencere Yağmuru',
  hearth: 'Sıcak Soba',
  summer: 'Yaz Akşamı',
  breeze: 'Bahçe Rüzgarı',
};
