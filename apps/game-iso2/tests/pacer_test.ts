/** How often the page steps (pacer.ts, stageIso.ts): one loop only, calm when nobody plays, nothing when hidden. */
import { assert, assertEquals } from "@std/assert";
import type { LoopClock } from "../../../libs/engine/core/drawLoop.ts";
import { SceneCamera } from "../../../libs/engine/iso/camera.ts";
import { SETTINGS_KEY } from "../../../libs/web/gameUi/games/settings.ts";
import { memory } from "../../../libs/web/gameUi/tests/fakeScene.ts";
import { type Doing, paceOf } from "../web/js/play/speed/pacer.ts";
import { perfLines } from "../web/js/play/speed/perfMeter.ts";
import { lineOf, type PerfSample, remember, spikesOf } from "../web/js/play/speed/perfSpikes.ts";
import { firstFps } from "../web/js/play/saveMenu/saves.ts";
import { StageIso } from "../web/js/play/scene/stageIso.ts";

const calm: Doing = { paused: false, title: false, focused: true, swift: false, lively: false };

Deno.test("30 for the people, 60 only for the camera and the hand, never more than the limit, less when nobody touches the game", () => {
  assertEquals(paceOf(calm, 30), { page: 15, scene: 30, rest: false });
  assertEquals(paceOf({ ...calm, lively: true }, 30), { page: 30, scene: 30, rest: false });
  assertEquals(paceOf(calm, 60), { page: 15, scene: 30, rest: false });
  assertEquals(paceOf({ ...calm, swift: true }, 60), { page: 60, scene: 60, rest: false });
  assertEquals(paceOf({ ...calm, swift: true }, 30), { page: 30, scene: 30, rest: false });
  assertEquals(paceOf({ ...calm, swift: true }, 0), { page: 0, scene: 0, rest: false });
  assertEquals(paceOf({ ...calm, focused: false }, 60), { page: 10, scene: 15, rest: false });
  const stop = paceOf({ ...calm, paused: true }, 60);
  assert(stop.page <= 4 && stop.rest);
});

function stage() {
  let now = 0, steps = 0, screens: (() => void)[] = [];
  const timers = new Set<{ at: number; then: () => void }>(), sent: string[] = [], camera = new SceneCamera();
  const clock: LoopClock = {
    now: () => now,
    screen: (then) => void screens.push(then),
    later: (then, ms) => {
      const t = { at: now + ms, then };
      timers.add(t);
      return () => timers.delete(t);
    },
  };
  const run = (ms: number) => {
    const from = steps;
    for (const end = now + ms; now < end - 1e-6;) {
      now += 1000 / 120;
      for (const t of timers) if (t.at <= now) timers.delete(t), t.then();
      const all = screens;
      screens = [];
      for (const f of all) f();
    }
    return steps - from;
  };
  const scene = { mode: "player", lively: false, walk: { pos: { x: 0, y: 0 }, release() {} }, step: (): void => void steps++ };
  const client = { camera, pace: (fps: number, rest: boolean) => void sent.push(`${fps} ${rest}`), send: (what: string, m: unknown) => void sent.push(`${what} ${JSON.stringify(m)}`) };
  const s = new StageIso(scene as never, client as never, () => ({ prepare: () => false, land: { trim: () => {} } }) as never, () => {}, undefined, clock);
  s.apply({ fps: 60, textScale: 1 } as never);
  return { s, run, sent, camera, scene };
}

Deno.test("the page: one loop after two games opened, quick to a touch, still in a pause, nothing when hidden", () => {
  const doc = globalThis.document;
  Object.assign(globalThis, { document: { hasFocus: () => true, documentElement: { style: { setProperty() {} } } } });
  try {
    const { s, run, sent, camera, scene } = stage();
    s.start(), s.start(), s.newLand(), s.start();
    run(1000);
    const idle = run(2000) / 2;
    assert(idle >= 14 && idle <= 16, `${idle} steps a second at rest`);
    s.touch();
    const touched = run(900) / 0.9;
    assert(touched >= 28 && touched <= 32, `${touched} after a touch`);
    run(1000), scene.step = ((step) => () => (step(), camera.drag(1, 0)))(scene.step);
    run(200);
    const pulled = run(1000);
    assert(pulled >= 58 && pulled <= 61, `${pulled} while the camera moves`);
    assertEquals(sent.at(-1), "60 false");
    s.show(false), run(100);
    assertEquals(run(60_000), 0, "hidden");
    assert(sent.includes('run {"on":false}'));
    s.show(true);
    assert(run(500) > 0);
  } finally {
    Object.assign(globalThis, { document: doc });
  }
});

Deno.test("a pause steps four times a second at most", () => {
  const doc = globalThis.document;
  Object.assign(globalThis, { document: { hasFocus: () => true, documentElement: { style: { setProperty() {} } } } });
  try {
    const { s, run, sent } = stage();
    s.start(), run(1500), s.paused = true;
    run(500);
    assert(run(5000) <= 21);
    assert(sent.at(-1)!.endsWith("true"));
  } finally {
    Object.assign(globalThis, { document: doc });
  }
});

Deno.test("the settings kept with 30 pictures go up to 60 once; a choice made after stays", () => {
  const store = memory();
  store.setItem(SETTINGS_KEY, JSON.stringify({ fps: 30, muted: true }));
  firstFps(store);
  assertEquals(JSON.parse(store.getItem(SETTINGS_KEY)!), { fps: 60, muted: true });
  store.setItem(SETTINGS_KEY, JSON.stringify({ fps: 30 }));
  firstFps(store);
  assertEquals(JSON.parse(store.getItem(SETTINGS_KEY)!).fps, 30);
});

Deno.test("the meter says a share of a core", () => {
  const text = perfLines({ steps: 15, ms: 30, hud: 15, worst: 9 }, null, { workers: 0, sounds: 75, kept: 75, total: 0, done: true }, "x").join("\n");
  assert(text.includes("15 pas/s, 2.00 ms par pas (interface 1.00 ms)") && text.includes("3.0 % d'un cœur") && text.includes("75 gardés"));
});

Deno.test("spikes: slow pictures, drops and memory jumps, not a scene at rest", () => {
  const calmly: PerfSample = { at: 1000, fps: 30, followed: 30, wait: 17, late: 20, page: 5, heap: 400, drawing: 200, context: "hors bâtiment" };
  assertEquals(spikesOf(null, calmly), []);
  // nothing moves: no picture is no fault
  const rest = { ...calmly, fps: 0, followed: 0, wait: 0, late: 0 };
  assertEquals(spikesOf(null, rest), []);
  assert(lineOf(rest, []).text.startsWith("au repos"));
  const kinds = (s: Partial<PerfSample>) => spikesOf(calmly, { ...calmly, at: 2000, ...s }).map((x) => x.kind);
  assertEquals(kinds({ late: 150 }), ["slow"]);
  assertEquals(kinds({ page: 150 }), ["slow"]);
  assertEquals(kinds({ fps: 14, wait: 55 }), ["drop"]);
  assertEquals(kinds({ heap: 445 }), ["memory"]);
  assertEquals(kinds({ heap: 350 }), ["memory"]);
  assertEquals(kinds({ heap: 420, drawing: 240 }), ["memory"]);
  assertEquals(kinds({ heap: null }), []);
  // far apart: the page was hidden
  assertEquals(spikesOf(calmly, { ...calmly, at: 60_000, heap: 500 }), []);
  // ten at most, two minutes at most
  const one = spikesOf(null, { ...calmly, late: 150 })[0];
  const many = remember([], Array.from({ length: 14 }, (_, i) => ({ ...one, at: i * 1000 })), 14_000);
  assertEquals([many.length, many[0].at, remember(many, [], 200_000).length], [10, 4000, 0]);
  assertEquals(lineOf({ ...calmly, at: 2000 }, [{ ...one, at: 1000 }]).tone, "bad");
});
