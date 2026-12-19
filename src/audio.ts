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
      void ctx.resume().then(() => {
        // browsers only allow sound after the first user gesture: start any music that is waiting
        if (this.musicWanted && !this.musicGain) this.startMusic(this.musicWanted);
      });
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

  /** Short blip for any button press. */
  public playClick(): void {
    this.tone(880, 0, 0.035, 'square', 0.07);
  }

  /** Descending figure when a street's name is revealed (guesses used up or revealed on purpose). */
  public playReveal(): void {
    const notes = [659.25, 587.33, 523.25, 392.0];
    notes.forEach((n, i) => this.tone(n, i * 0.08, 0.14, 'triangle', 0.18));
  }

  // --- Music: title loop in the menus, quieter loop during play ---

  private musicWanted: MusicTrack | null = null;
  private musicPlaying: MusicTrack | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;

  /** Ask for a music loop; it starts as soon as audio is allowed and enabled. */
  public startMusic(track: MusicTrack): void {
    if (this.musicWanted === track && this.musicGain) return;
    this.musicWanted = track;
    if (this.musicPlaying !== track) this.haltMusic();
    void this.ensureReady().then((ctx) => {
      if (!ctx || ctx.state !== 'running' || this.musicWanted !== track || this.musicGain) return;
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = MUSIC[track].volume;
      this.musicGain.connect(ctx.destination);
      this.musicPlaying = track;
      this.scheduleLoop(ctx, MUSIC[track], ctx.currentTime + 0.05);
    });
  }

  public stopMusic(): void {
    this.musicWanted = null;
    this.haltMusic();
  }

  /** Call after toggling `enabled`, so the music follows the sound setting. */
  public syncMusic(): void {
    if (!this.enabled) {
      this.haltMusic();
    } else if (this.musicWanted) {
      this.startMusic(this.musicWanted);
    }
  }

  private haltMusic(): void {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    const gain = this.musicGain;
    this.musicGain = null;
    this.musicPlaying = null;
    if (gain && this.ctx) {
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.08);
      setTimeout(() => gain.disconnect(), 150);
    }
  }

  private scheduleLoop(ctx: AudioContext, song: Song, t0: number): void {
    const gain = this.musicGain;
    if (!gain) return;
    const spb = 60 / song.bpm;
    const length = this.scheduleVoice(ctx, gain, song.lead, 'square', 0.05, t0, spb);
    this.scheduleVoice(ctx, gain, song.bass, 'triangle', 0.09, t0, spb);
    const next = t0 + length;
    const wait = (next - ctx.currentTime - 0.15) * 1000;
    this.musicTimer = window.setTimeout(() => {
      if (this.musicGain === gain) this.scheduleLoop(ctx, song, next);
    }, Math.max(0, wait));
  }

  private scheduleVoice(
    ctx: AudioContext,
    out: AudioNode,
    seq: [number, number][],
    type: OscillatorType,
    gainVal: number,
    t0: number,
    spb: number
  ): number {
    let t = t0;
    for (const [midi, beats] of seq) {
      const dur = beats * spb;
      if (midi > 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), t);
        g.gain.setValueAtTime(gainVal, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.06, dur * 0.9));
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + dur);
      }
      t += dur;
    }
    return t - t0;
  }
}

export type MusicTrack = 'title' | 'game';

/** Notes are [MIDI note (0 = rest), length in beats]. Both loops are original compositions. */
interface Song {
  bpm: number;
  volume: number;
  lead: [number, number][];
  bass: [number, number][];
}

const MUSIC: Record<MusicTrack, Song> = {
  // "Korttelikartoitus" — D dorian, menus
  title: {
    bpm: 116,
    volume: 1,
    lead: [
      [62, 1], [69, 1], [67, 0.5], [65, 0.5], [64, 0.5], [65, 0.5], [67, 1.5], [71, 0.5], [69, 2],
      [74, 1], [72, 0.5], [71, 0.5], [69, 1], [67, 1], [65, 0.5], [67, 0.5], [69, 0.5], [65, 0.5], [62, 2],
      [62, 0.5], [64, 0.5], [65, 0.5], [67, 0.5], [69, 1], [71, 1], [72, 1.5], [71, 0.5], [69, 1],
      [67, 0.5], [64, 0.5], [62, 3], [0, 1],
    ],
    bass: [
      [38, 2], [45, 2], [43, 2], [45, 2], [38, 2], [43, 2], [41, 2], [38, 2],
      [38, 2], [43, 2], [45, 2], [45, 2], [38, 4],
    ],
  },
  // "Ratikkarytmi" — G major, quietly behind the game
  game: {
    bpm: 150,
    volume: 0.45,
    lead: [
      [67, 0.5], [0, 0.5], [71, 0.5], [74, 0.5], [0, 0.5], [71, 0.5], [72, 0.5], [74, 0.5], [76, 1],
      [74, 0.5], [71, 0.5], [0, 0.5], [67, 0.5], [69, 1], [67, 0.5], [0, 0.5], [71, 0.5], [74, 0.5],
      [0, 0.5], [79, 0.5], [78, 0.5], [76, 0.5], [74, 1], [72, 0.5], [71, 0.5], [69, 0.5], [71, 0.5],
      [67, 1.5], [0, 0.5],
    ],
    bass: [
      [43, 0.5], [0, 0.5], [50, 0.5], [0, 0.5], [43, 0.5], [0, 0.5], [50, 0.5], [0, 0.5],
      [48, 0.5], [0, 0.5], [52, 0.5], [0, 0.5], [50, 0.5], [0, 0.5], [54, 0.5], [0, 0.5],
      [43, 0.5], [0, 0.5], [50, 0.5], [0, 0.5], [48, 0.5], [0, 0.5], [52, 0.5], [0, 0.5],
      [50, 0.5], [0, 0.5], [50, 0.5], [0, 0.5], [43, 1], [0, 1],
    ],
  },
};

export const retroAudio = new RetroAudio();
