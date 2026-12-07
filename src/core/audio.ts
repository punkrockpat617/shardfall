/**
 * All sound is synthesized with WebAudio at runtime: zero audio files,
 * zero load time, zero licensing. Good enough for a jam-scale game.
 *
 * Browsers block audio until the first tap/click, so Game calls unlock()
 * from a user gesture.
 */
class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastShoot = 0;
  muted = false;

  unlock(): void {
    // A phone can close the audio context under memory pressure. If that
    // happened, build a fresh one instead of throwing on every sound.
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.master = null;
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    let ctx: AudioContext;
    try {
      ctx = new Ctor();
    } catch {
      return; // audio is optional; silence beats a crash
    }
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.5;
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
      }
    } catch {
      // ignored on purpose
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted || ctx.state === 'closed') return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio is cosmetic: never let it break the game loop.
    }
  }

  private noise(dur: number, vol: number, cutoff: number, delay = 0): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.muted || ctx.state === 'closed') return;
    try {
      const t0 = ctx.currentTime + delay;
      const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(gain).connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch {
      // ignored on purpose
    }
  }

  shoot(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    try {
      const now = ctx.currentTime;
      if (now - this.lastShoot < 0.035) return; // avoid clipping at high fire rates
      this.lastShoot = now;
    } catch {
      return;
    }
    this.tone(760, 360, 0.07, 'square', 0.045);
  }

  hit(): void {
    this.noise(0.06, 0.12, 1600);
  }

  kill(): void {
    this.tone(320, 120, 0.14, 'sawtooth', 0.05);
    this.noise(0.1, 0.08, 900);
  }

  hurt(): void {
    this.tone(190, 70, 0.24, 'sawtooth', 0.12);
    this.noise(0.16, 0.14, 600);
  }

  pickup(): void {
    this.tone(880, 1320, 0.07, 'sine', 0.035);
  }

  levelUp(): void {
    this.tone(523, 523, 0.1, 'triangle', 0.09);
    this.tone(659, 659, 0.1, 'triangle', 0.09, 0.08);
    this.tone(1046, 1046, 0.2, 'triangle', 0.09, 0.16);
  }

  pulse(): void {
    this.tone(140, 60, 0.18, 'sine', 0.09);
    this.noise(0.12, 0.06, 500);
  }

  dead(): void {
    this.tone(300, 60, 0.9, 'sawtooth', 0.12);
    this.noise(0.6, 0.1, 400);
  }

  victory(): void {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => this.tone(n, n, 0.24, 'triangle', 0.09, i * 0.11));
  }

  /** the boss arrives */
  boss(): void {
    this.tone(70, 42, 1.2, 'sawtooth', 0.14);
    this.tone(140, 92, 0.9, 'square', 0.045, 0.04);
    this.noise(0.7, 0.1, 320);
  }

  /** a ground slam lands */
  slam(): void {
    this.tone(96, 32, 0.5, 'sine', 0.16);
    this.noise(0.34, 0.15, 260);
  }

  bossDown(): void {
    this.tone(220, 38, 1.3, 'sawtooth', 0.13);
    this.noise(0.9, 0.12, 420);
    [392, 523, 659, 784].forEach((n, i) =>
      this.tone(n, n, 0.3, 'triangle', 0.085, 0.45 + i * 0.1),
    );
  }

  ui(): void {
    this.tone(640, 720, 0.06, 'square', 0.04);
  }
}

export const sfx = new Sfx();
