/**
 * When something is drawn (the scene of the worker, the steps of the page): at most `fps` pictures a second (0: as many as the screen shows), and none at all while the
 * last picture is still right. One wake is waiting at a time, whoever asks. The clock is given, so it is tested without
 * a screen.
 */
import { nextFrame } from "./pace.ts";

export interface LoopClock {
  now(): number;
  /** The next picture of the screen. */
  screen(then: () => void): void;
  /** In `ms` milliseconds; the answer takes it back. */
  later(then: () => void, ms: number): () => void;
}

/** The clock of the page, or of a worker. */
export const screenClock: LoopClock = {
  now: () => performance.now(),
  screen: (then) => void requestAnimationFrame(then),
  later: (then, ms) => {
    const id = setTimeout(then, ms);
    return () => clearTimeout(id);
  },
};

/** A picture due later than this (ms) is waited for with a timer: the screen's own pictures are not listened to. */
const SOON = 12;

export class DrawLoop {
  private on = true;
  private fps = 0;
  private due = 0;
  /** A picture of the screen is asked for. */
  private asked = false;
  private timer: { at: number; stop: () => void } | null = null;

  /** `next`: the time (ms) the next picture is wanted, Infinity for none. */
  constructor(private clock: LoopClock, private next: () => number, private draw: (now: number) => void) {}

  pace(fps: number): void {
    // the wait of the old pace is forgotten: a hand that starts to move is followed at once
    if (fps !== this.fps) this.fps = fps, this.due = 0;
    this.wake();
  }
  run(on: boolean): void {
    this.on = on;
    if (!on) this.timer?.stop(), this.timer = null;
    this.wake();
  }

  /** Something may have changed: the next picture is planned again. */
  wake(): void {
    if (!this.on || this.asked) return;
    const now = this.clock.now(), at = Math.max(this.next(), this.fps ? this.due - 4 : 0);
    if (this.timer && (this.timer.at !== at || at - now <= SOON)) this.timer.stop(), this.timer = null;
    if (at === Infinity) return;
    if (at - now > SOON) {
      this.timer ??= { at, stop: this.clock.later(() => (this.timer = null, this.ask()), at - now - SOON / 2) };
    } else this.ask();
  }

  private ask(): void {
    if (this.asked) return;
    this.asked = true;
    this.clock.screen(() => {
      this.asked = false;
      if (!this.on) return;
      const now = this.clock.now();
      if (this.next() <= now) {
        const due = nextFrame(now, this.due, this.fps);
        if (due !== null) this.due = due, this.draw(now);
      }
      this.wake();
    });
  }
}
