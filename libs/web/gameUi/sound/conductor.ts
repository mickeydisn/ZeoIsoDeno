/**
 * When the music plays. It is rare: one piece, then 45 to 120 seconds with the ambience alone.
 * `tick` is called four times a second with the audio clock and gives each note a little before its time.
 * No timer and no WebAudio here: the caller gives the clock and the random numbers.
 */
import { arrange, launchPiece, type Note, type Piece } from "./arrange.ts";

export const TICK_MS = 250;
/** More than two ticks: a late timer never leaves a hole. */
export const AHEAD = 0.6;
/** The first piece comes soon after entering the world. */
export const FIRST_WAIT = 8;
export const SILENCE = { min: 45, max: 120 };
/** The silences of the slow pieces (compose.ts): 2 to 5 minutes of ambience alone. */
export const LONG_SILENCE = { min: 120, max: 300 };

/** Plays a recorded piece and calls `ended` after it. */
export type Track = (url: string, ended: () => void) => void;

export class Conductor {
  private piece: Piece | null = null;
  private start = 0;
  private index = 0;
  private waitUntil: number | null = null;
  age = 1;
  night = false;
  /** Recorded pieces by age (iso-config/game-music/): played instead of the written ones. */
  recorded: Readonly<Record<string, string>> = {};
  track: Track | null = null;
  /** Starts a piece of the Sound Workshop for this age; false: there is none, the written notes are played. */
  workshop: ((age: number, night: boolean, ended: (failed?: boolean) => void) => boolean) | null = null;
  private broken = false;

  constructor(
    private random: () => number = Math.random,
    private write: (age: number, night: boolean, random: () => number) => Piece = arrange,
    private silence: { min: number; max: number } = SILENCE,
  ) {}

  /** Is a piece being played at time `now`? */
  playing(): boolean {
    return !!this.piece;
  }

  /** Everything stops; the next piece waits as at the beginning. */
  stop(): void {
    this.piece = null;
    this.waitUntil = null;
  }

  /** The rocket leaves: its music starts at once, whatever was playing. */
  launch(now: number): void {
    this.begin(launchPiece(), now);
  }

  tick(now: number, emit: (note: Note, at: number) => void): void {
    if (!this.piece) {
      this.waitUntil ??= now + FIRST_WAIT;
      if (now + AHEAD < this.waitUntil) return;
      const url = this.recorded[String(this.age)];
      if (url && this.track) this.outside((ended) => this.track!(url, ended));
      else if (!this.workshop || this.broken || !this.outside((ended) => this.workshop!(this.age, this.night, ended))) this.begin(this.write(this.age, this.night, this.random), this.waitUntil);
    }
    const piece = this.piece!, notes = piece.notes;
    while (this.index < notes.length && this.start + notes[this.index].t < now + AHEAD) {
      const note = notes[this.index++], at = this.start + note.t;
      if (at > now - 0.2) emit(note, Math.max(now, at)); // a timer that was asleep drops what is too old
    }
    if (now >= this.start + piece.length) {
      this.piece = null;
      this.waitUntil = now + this.silence.min + this.random() * (this.silence.max - this.silence.min);
    }
  }

  /** A piece played elsewhere: no note here, and its end is told by the player of it. `failed`: the written notes next time. */
  private outside(play: (ended: (failed?: boolean) => void) => boolean | void): boolean {
    const piece = { notes: [], length: Infinity };
    const started = play((failed) => {
      this.broken ||= !!failed;
      if (this.piece === piece) piece.length = 0;
    });
    if (started !== false) this.begin(piece, this.waitUntil!);
    return started !== false;
  }

  private begin(piece: Piece, at: number): void {
    this.piece = piece;
    this.start = at;
    this.index = 0;
  }
}
