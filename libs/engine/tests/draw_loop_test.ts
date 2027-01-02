/** When something is drawn (core/drawLoop.ts): one loop whoever asks, the limit kept, nothing when nothing is wanted. */
import { assert, assertEquals } from "@std/assert";
import { DrawLoop, type LoopClock } from "../core/drawLoop.ts";

/** A screen of `hz` pictures a second, and timers, moved by hand. */
function fakeClock(hz: number) {
  let now = 0, id = 0, wakes = 0;
  let screens: (() => void)[] = [];
  const timers = new Map<number, { at: number; then: () => void }>();
  const clock: LoopClock = {
    now: () => now,
    screen: (then) => void screens.push(then),
    later: (then, ms) => {
      const k = ++id;
      timers.set(k, { at: now + ms, then });
      return () => timers.delete(k);
    },
  };
  const run = (ms: number) => {
    for (const end = now + ms; now < end - 1e-6;) {
      now += 1000 / hz;
      for (const [k, t] of timers) if (t.at <= now) timers.delete(k), wakes++, t.then();
      const all = screens;
      screens = [];
      for (const f of all) wakes++, f();
    }
  };
  return { clock, run, waiting: () => screens.length + timers.size, wakes: () => wakes };
}

Deno.test("the limit is kept on every screen, and the screen is hardly listened to between two pictures", () => {
  for (const [hz, fps, want] of [[120, 30, 30], [60, 30, 30], [120, 60, 60], [120, 0, 120], [120, 15, 15]]) {
    let n = 0;
    const c = fakeClock(hz), loop = new DrawLoop(c.clock, () => 0, () => n++);
    loop.pace(fps), c.run(2000);
    assert(Math.abs(n / 2 - want) <= 1, `${hz} Hz, ${fps}: ${n / 2}`);
    assert(c.wakes() <= n * 3 + 4, `${c.wakes()} wakes for ${n} pictures`);
  }
});

Deno.test("nothing wanted: no picture, no timer; a change draws one", () => {
  let next = Infinity, n = 0;
  const c = fakeClock(120), loop = new DrawLoop(c.clock, () => next, () => (n++, next = Infinity));
  loop.pace(30), c.run(5000);
  assertEquals([n, c.wakes(), c.waiting()], [0, 0, 0]);
  next = 0, loop.wake(), loop.wake(), c.run(1000);
  assertEquals([n, c.waiting()], [1, 0]);
  // a step of an animation, later: one timer
  next = c.clock.now() + 500, loop.wake(), c.run(300);
  assertEquals(n, 1);
  c.run(300);
  assertEquals(n, 2);
});

Deno.test("asked for many times, one loop only; hidden, none", () => {
  let n = 0;
  const c = fakeClock(120), loop = new DrawLoop(c.clock, () => 0, () => (n++, loop.wake(), loop.wake()));
  for (let i = 0; i < 20; i++) loop.pace(30), loop.wake();
  c.run(1000);
  assert(n <= 31, `${n}`);
  assert(c.waiting() <= 1);
  loop.run(false), c.run(100);
  const was = n, wakes = c.wakes();
  c.run(10000);
  assertEquals([n, c.wakes(), c.waiting()], [was, wakes, 0]);
  loop.run(true), c.run(1000);
  assert(n >= was + 29);
});

Deno.test("led by another loop: one picture for each of its steps, and on without it when it stops", () => {
  for (const hz of [60, 120]) for (const late of [1, 4, 7]) {
    // the leader steps 60 times a second; its message comes `late` ms after a picture of the screen
    let sent = 0, n = 0;
    const seen: number[] = [], c = fakeClock(hz), step = hz / 60;
    const loop = new DrawLoop({ ...c.clock, now: () => c.clock.now() + late }, () => 0, () => (n++, seen.push(sent)));
    loop.pace(60);
    for (let i = 0; i < 60; i++) c.run(step * 1000 / hz), sent++, loop.lead();
    const shown = seen.slice(3);
    assert(shown.length > 50 && shown.every((x, i) => !i || x - shown[i - 1] === 1), `${hz} Hz: ${shown}`);
    const was = n;
    c.run(1000);
    assert(n - was > 50, `${n - was} pictures alone`);
  }
});

Deno.test("the time given is the one of the screen's picture, not of the late call", () => {
  const times: number[] = [];
  let now = 0, then: ((at?: number) => void) | null = null;
  const loop = new DrawLoop({ now: () => now, screen: (f) => void (then = f), later: () => () => {} }, () => 0, (t) => times.push(t));
  loop.wake();
  for (const late of [0, 5, 1, 7]) {
    const at = (times.length + 1) * 16, f = then!;
    now = at + late, f(at);
  }
  assertEquals(times, [16, 32, 48, 64]);
});
