/**
 * When the music plays. It is rare: one piece, then 45 to 120 seconds with the ambience alone.
 * `tick` is called every 25 ms with the audio clock and gives each note up to 100 ms before its time.
 * No timer and no WebAudio here: the caller gives the clock and the random numbers.
 */
import { arrange, launchPiece, type Note, type Piece } from "./arrange.ts";

export const TICK_MS = 25;
export const AHEAD = 0.1;
/** The first piece comes soon after entering the world. */
export const FIRST_WAIT = 8;
export const SILENCE = { min: 45, max: 120 };

export class Conductor {
  private piece: Piece | null = null;
  private start = 0;
  private index = 0;
  private waitUntil: number | null = null;
  age = 1;

  constructor(private random: () => number = Math.random) {}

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
      this.begin(arrange(this.age), this.waitUntil);
    }
    const piece = this.piece!, notes = piece.notes;
    while (this.index < notes.length && this.start + notes[this.index].t < now + AHEAD) {
      const note = notes[this.index++], at = this.start + note.t;
      if (at > now - 0.2) emit(note, Math.max(now, at)); // a timer that was asleep drops what is too old
    }
    if (now >= this.start + piece.length) {
      this.piece = null;
      this.waitUntil = now + SILENCE.min + this.random() * (SILENCE.max - SILENCE.min);
    }
  }

  private begin(piece: Piece, at: number): void {
    this.piece = piece;
    this.start = at;
    this.index = 0;
  }
}
