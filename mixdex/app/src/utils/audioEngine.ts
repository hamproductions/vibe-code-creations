export type CueKind = 'down' | 'beat' | 'word' | 'clap' | 'count' | 'countFirst';

/**
 * Zero-dependency Web Audio API synthesizer for MIXDEX Beat Pacer & Chain Blitz.
 * Uses subtle concert kick, hi-hat click, and filtered-noise clap sounds.
 */
class MixAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private cues: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    return this.muted ? null : this.openContext();
  }

  private openContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
  }

  /** Play a beat click: beat 1 = punchy kick, beats 2-4 = crisp tick, countIn = rim click. */
  public playBeat(beatNumber: number, isCountIn = false, isClap = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isClap) {
      this.triggerClap(ctx, now);
      return;
    }

    if (isCountIn) {
      this.triggerRim(ctx, now, beatNumber === 1 ? 1050 : 780);
      return;
    }

    if (beatNumber === 1) {
      this.triggerKick(ctx, now);
    } else {
      this.triggerTick(ctx, now, beatNumber === 3 ? 660 : 520);
    }
  }

  /** Audio clock in seconds. Runs while muted, so the words keep moving. */
  public now(): number | null {
    return this.openContext()?.currentTime ?? null;
  }

  public latency(): number {
    return this.ctx?.outputLatency || this.ctx?.baseLatency || 0;
  }

  public cueAt(kind: CueKind, time: number): void {
    const ctx = this.ensureContext();
    const out = this.cueBus();
    if (!ctx || !out) return;
    const at = Math.max(time, ctx.currentTime);
    if (kind === 'clap') this.triggerClap(ctx, at, out);
    else if (kind === 'down') this.triggerKick(ctx, at, out);
    else if (kind === 'beat') this.triggerTick(ctx, at, 520, out);
    else if (kind === 'word') this.triggerRim(ctx, at, 1320, out);
    else this.triggerRim(ctx, at, kind === 'countFirst' ? 1050 : 780, out);
  }

  public async loadClip(url: string): Promise<AudioBuffer | null> {
    const ctx = this.openContext();
    if (!ctx) return null;
    const response = await fetch(url);
    if (!response.ok) return null;
    return ctx.decodeAudioData(await response.arrayBuffer());
  }

  public clipAt(clip: AudioBuffer, time: number, offset: number, duration: number): void {
    const ctx = this.ensureContext();
    const out = this.cueBus();
    if (!ctx || !out) return;
    const source = ctx.createBufferSource();
    source.buffer = clip;
    source.connect(out);
    source.start(time, offset, duration);
  }

  private cueBus(): GainNode | null {
    if (!this.ctx) return null;
    if (!this.cues) {
      this.cues = this.ctx.createGain();
      this.cues.connect(this.ctx.destination);
    }
    return this.cues;
  }

  public cancelCues(): void {
    this.cues?.disconnect();
    this.cues = null;
  }

  public playCorrect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880, now + 0.055);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playMiss(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  private triggerKick(ctx: AudioContext, time: number, out: AudioNode = ctx.destination): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.09);
    gain.gain.setValueAtTime(0.32, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.13);
  }

  private triggerTick(
    ctx: AudioContext,
    time: number,
    freq: number,
    out: AudioNode = ctx.destination
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  private triggerRim(
    ctx: AudioContext,
    time: number,
    freq: number,
    out: AudioNode = ctx.destination
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.16, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  private triggerClap(ctx: AudioContext, time: number, out: AudioNode = ctx.destination): void {
    const bufferSize = Math.floor(ctx.sampleRate * 0.09);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, time);
    filter.Q.setValueAtTime(1.1, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(time);
  }
}

export const audioEngine = new MixAudioEngine();
