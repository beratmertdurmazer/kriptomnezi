import { SoundscapeId } from '../types';

/**
 * Pure Procedural Web Audio API Soundscape Engine for Autobiographical Context Reinstatement
 * & Nervous System Grounding.
 *
 * Uses true equal-power overlap-add stereo circular crossfading (sin² + cos² = 1)
 * and prime-ratio multi-layering so loops have ZERO volume dip, ZERO click, and ZERO
 * perceptible restart seam.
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
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.24, this.ctx.currentTime, 0.25);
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

  /**
   * Generates a 2-channel stereo noise buffer with true equal-power overlap-add
   * circular crossfading across a 1.5-second tail->head overlap.
   * Because sin²(θ) + cos²(θ) = 1, RMS energy stays flat across the loop point forever.
   */
  private createSeamlessNoiseBuffer(
    type: 'pink' | 'brown',
    seconds: number
  ): AudioBuffer | null {
    if (!this.ctx) return null;
    const sr = this.ctx.sampleRate;
    const len = Math.round(sr * seconds);
    const xfade = Math.min(Math.round(sr * 1.5), Math.floor(len / 4));
    const totalGen = len + xfade;
    const warmup = 2048;

    const buf = this.ctx.createBuffer(2, len, sr);

    for (let ch = 0; ch < 2; ch++) {
      const raw = new Float32Array(totalGen);

      if (type === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = -warmup; i < totalGen; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.0168980;
          const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.055;
          b6 = w * 0.115926;
          if (i >= 0) raw[i] = sample;
        }
      } else {
        let lastOut = 0;
        for (let i = -warmup; i < totalGen; i++) {
          const w = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * w) / 1.02;
          if (i >= 0) raw[i] = lastOut * 1.4;
        }
      }

      // Copy main body, then equal-power blend the extra tail into the head
      const out = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        out[i] = raw[i];
      }
      for (let i = 0; i < xfade; i++) {
        const t = i / xfade;
        const headWeight = Math.sin(t * Math.PI * 0.5);
        const tailWeight = Math.cos(t * Math.PI * 0.5);
        out[i] = raw[i] * headWeight + raw[len + i] * tailWeight;
      }
    }

    return buf;
  }

  /** Creates a short tapered white-noise burst buffer for natural droplets / crackles. */
  private createBurstBuffer(durationSec = 0.028): AudioBuffer | null {
    if (!this.ctx) return null;
    const sr = this.ctx.sampleRate;
    const len = Math.max(64, Math.round(sr * durationSec));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.2) * Math.min(1, i / (len * 0.08));
      data[i] = (Math.random() * 2 - 1) * env;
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
      this.muted ? 0.0001 : 0.24,
      this.ctx.currentTime + 1.1
    );
    master.connect(this.ctx.destination);
    this.masterGain = master;

    if (id === 'rain') {
      // Layer 1 (19.3s): warm continuous window rain wash
      const washBuf = this.createSeamlessNoiseBuffer('pink', 19.3);
      // Layer 2 (13.7s prime-ratio): soft steady drizzle sheen (prevents any pattern perception)
      const drizzleBuf = this.createSeamlessNoiseBuffer('pink', 13.7);
      const dropBuf = this.createBurstBuffer(0.024);
      if (!washBuf || !drizzleBuf) return;

      const washSrc = this.ctx.createBufferSource();
      washSrc.buffer = washBuf;
      washSrc.loop = true;

      const lp1 = this.ctx.createBiquadFilter();
      lp1.type = 'lowpass';
      lp1.frequency.value = 1050;
      const hp1 = this.ctx.createBiquadFilter();
      hp1.type = 'highpass';
      hp1.frequency.value = 210;
      const g1 = this.ctx.createGain();
      g1.gain.value = 0.82;

      washSrc.connect(lp1);
      lp1.connect(hp1);
      hp1.connect(g1);
      g1.connect(master);
      washSrc.start();

      const drizzleSrc = this.ctx.createBufferSource();
      drizzleSrc.buffer = drizzleBuf;
      drizzleSrc.loop = true;

      const bp2 = this.ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.frequency.value = 2400;
      bp2.Q.value = 0.7;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.22;

      drizzleSrc.connect(bp2);
      bp2.connect(g2);
      g2.connect(master);
      drizzleSrc.start();

      this.activeNodes.push(washSrc, lp1, hp1, g1, drizzleSrc, bp2, g2);

      // Subtle organic window raindrop noise pips (randomly panned L/R)
      if (dropBuf) {
        const dropTimer = window.setInterval(() => {
          if (!this.ctx || !this.masterGain || this.muted) return;
          if (Math.random() > 0.52) return;
          const now = this.ctx.currentTime;
          const src = this.ctx.createBufferSource();
          src.buffer = dropBuf;

          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1200 + Math.random() * 2200;
          bp.Q.value = 3.2;

          const g = this.ctx.createGain();
          g.gain.value = 0.04 + Math.random() * 0.05;

          src.connect(bp);
          bp.connect(g);
          if (typeof this.ctx.createStereoPanner === 'function') {
            const pan = this.ctx.createStereoPanner();
            pan.pan.value = Math.random() * 1.4 - 0.7;
            g.connect(pan);
            pan.connect(this.masterGain);
          } else {
            g.connect(this.masterGain);
          }
          src.start(now);
        }, 210);
        this.activeTimers.push(dropTimer);
      }
    } else if (id === 'hearth') {
      const rumbleBuf = this.createSeamlessNoiseBuffer('brown', 21.1);
      const emberBuf = this.createSeamlessNoiseBuffer('pink', 14.9);
      const crackleBuf = this.createBurstBuffer(0.018);
      if (!rumbleBuf || !emberBuf) return;

      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = rumbleBuf;
      rumbleSrc.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 310;
      const g1 = this.ctx.createGain();
      g1.gain.value = 0.9;

      rumbleSrc.connect(lp);
      lp.connect(g1);
      g1.connect(master);
      rumbleSrc.start();

      const emberSrc = this.ctx.createBufferSource();
      emberSrc.buffer = emberBuf;
      emberSrc.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 0.9;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.16;

      emberSrc.connect(bp);
      bp.connect(g2);
      g2.connect(master);
      emberSrc.start();

      this.activeNodes.push(rumbleSrc, lp, g1, emberSrc, bp, g2);

      // Organic wooden stove crackles via filtered noise pops
      if (crackleBuf) {
        const crackleTimer = window.setInterval(() => {
          if (!this.ctx || !this.masterGain || this.muted) return;
          if (Math.random() > 0.36) return;
          const now = this.ctx.currentTime;
          const src = this.ctx.createBufferSource();
          src.buffer = crackleBuf;

          const f = this.ctx.createBiquadFilter();
          f.type = 'bandpass';
          f.frequency.value = 2100 + Math.random() * 2100;
          f.Q.value = 2.4;

          const g = this.ctx.createGain();
          g.gain.value = 0.06 + Math.random() * 0.08;

          src.connect(f);
          f.connect(g);
          g.connect(this.masterGain);
          src.start(now);
        }, 320);
        this.activeTimers.push(crackleTimer);
      }
    } else if (id === 'summer') {
      const airBuf = this.createSeamlessNoiseBuffer('pink', 19.7);
      if (!airBuf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = airBuf;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 480;
      src.connect(lp);
      lp.connect(master);
      src.start();
      this.activeNodes.push(src, lp);

      // Soft distant night cricket shimmer with organic pitch/timing jitter
      const cricketTimer = window.setInterval(() => {
        if (!this.ctx || !this.masterGain || this.muted) return;
        if (Math.random() > 0.5) return;
        const now = this.ctx.currentTime + Math.random() * 0.25;
        const baseFreq = 3350 + Math.random() * 240;
        const pulses = Math.random() > 0.4 ? 3 : 4;
        for (let p = 0; p < pulses; p++) {
          const t = now + p * 0.062;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(baseFreq + (p % 2) * 90, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.011, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + 0.055);
        }
      }, 1650);
      this.activeTimers.push(cricketTimer);
    } else if (id === 'breeze') {
      const breezeBuf = this.createSeamlessNoiseBuffer('pink', 22.3);
      if (!breezeBuf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = breezeBuf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;

      // Ultra-slow natural garden breeze swell (~0.09 Hz)
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 190;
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
