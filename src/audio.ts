/** Retro 8-bit chiptune sound effects synthesized via Web Audio API. */
class RetroAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getOrCreateCtx(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.getOrCreateCtx();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  private async ensureReady(): Promise<AudioContext | null> {
    if (!this.enabled) return null;
    const ctx = this.getOrCreateCtx();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return null;
      }
    }
    return ctx;
  }

  private tone(freq: number, startOffset: number, duration: number, type: OscillatorType, gainVal: number): void {
    void this.ensureReady().then((ctx) => {
      if (!ctx) return;
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    });
  }

  public playSelect(): void {
    this.tone(520, 0, 0.055, 'square', 0.1);
  }

  public playCorrect(): void {
    this.tone(523.25, 0, 0.09, 'square', 0.14);
    this.tone(659.25, 0.07, 0.09, 'square', 0.14);
    this.tone(783.99, 0.14, 0.15, 'square', 0.16);
  }

  public playWrong(): void {
    this.tone(185, 0, 0.12, 'sawtooth', 0.14);
    this.tone(135, 0.09, 0.16, 'sawtooth', 0.14);
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, i * 0.09, 0.18, 'square', 0.16));
  }
}

export const retroAudio = new RetroAudio();
