/**
 * When something is drawn (the scene of the worker, the steps of the page): at most `fps` pictures a second (0: as many as the screen shows), and none at all while the
 * last picture is still right. One wake is waiting at a time, whoever asks. The clock is given, so it is tested without
 * a screen.
 */
import { nextFrame } from "./pace.ts";

export interface LoopClock {
  now(): number;
  /** The next picture of the screen. `at`: the time of that picture, the same step from one to the next, however late the call. */
  screen(then: (at?: number) => void): void;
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
/** Led by another loop, a picture is waited for this many of its steps, then drawn all the same; ms at least. */
const LED_STEPS = 1.1, LED_MS = 18;

export class DrawLoop {
  private on = true;
  private fps = 0;
  private due = 0;
  /** Another loop leads until then, and what it sent last is not drawn yet. */
  private led = -Infinity;
  private fresh = false;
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

  /**
   * The loop of another thread moved something (the camera): its steps give the pictures, one each, at the next one of the
   * screen. Two loops of the same rate side by side show a step twice, then two at once.
   */
  lead(): void {
    this.led = this.clock.now() + Math.max(LED_MS, this.fps ? LED_STEPS * 1000 / this.fps : 0);
    this.fresh = true;
    this.wake();
  }
  /** From when a picture may be drawn. */
  private from(now: number): number {
    return this.fresh ? 0 : Math.max(this.fps ? this.due - 4 : 0, now < this.led ? this.led : 0);
  }

  /** Something may have changed: the next picture is planned again. */
  wake(): void {
    if (!this.on || this.asked) return;
    const now = this.clock.now(), at = Math.max(this.next(), this.from(this.clock.now()));
    if (this.timer && (this.timer.at !== at || at - now <= SOON)) this.timer.stop(), this.timer = null;
    if (at === Infinity) return;
    if (at - now > SOON) {
      this.timer ??= { at, stop: this.clock.later(() => (this.timer = null, this.ask()), at - now - SOON / 2) };
    } else this.ask();
  }

  private ask(): void {
    if (this.asked) return;
    this.asked = true;
    this.clock.screen((at) => {
      this.asked = false;
      if (!this.on) return;
      const now = this.clock.now(), time = at ?? now;
      if (this.next() <= now && (this.fresh || now >= this.led)) {
        const due = nextFrame(time, this.fresh ? 0 : this.due, this.fps);
        if (due !== null) this.due = due, this.fresh = false, this.draw(time);
      }
      this.wake();
    });
  }
}
