/** Footsteps, ambience, and the WebAudio part on a fake context: every source stops, every node is let go. */
import { arrange } from "../sound/music/arrange.ts";
import { ambienceMix, OPEN_PLACE, smallSounds } from "../sound/effects/ambience.ts";
import { limitCurve, makeSynth } from "../sound/engine.ts";
import { RECIPES } from "../sound/effects/effects.ts";
import { groundKind, PITCH_SPREAD, STEP_RECIPES, StepMeter, stepTones, STRIDE, type Ground } from "../sound/effects/steps.ts";
import { VOICES } from "../sound/music/voices.ts";
import { fakeAudio } from "./fakeAudio.ts";

function ok(v: unknown, what: string): void {
  if (!v) throw new Error(what);
}

Deno.test("steps: 40 to 80 ms of noise per ground, pitch within 10 %", () => {
  for (const [ground, tones] of Object.entries(STEP_RECIPES)) {
    ok(tones[0].wave === "noise" && tones.every((t) => t.dur >= 0.04 && t.dur <= 0.08), ground);
    for (const r of [0, 0.5, 1]) {
      const k = stepTones(ground as Ground, r)[0].from / tones[0].from;
      ok(Math.abs(k - 1) <= PITCH_SPREAD + 1e-9, `${ground} pitch ${k}`);
    }
  }
});

Deno.test("steps: the ground under the feet", () => {
  const at = { dry: true, path: false, snow: false, color: null };
  ok(groundKind({ ...at, color: [80, 140, 60] }) === "grass", "grass");
  ok(groundKind({ ...at, color: [150, 110, 70] }) === "earth", "earth");
  ok(groundKind({ ...at, color: [128, 126, 120] }) === "stone", "stone");
  ok(groundKind({ ...at, color: [235, 238, 240] }) === "snow" && groundKind({ ...at, snow: true }) === "snow", "snow");
  ok(groundKind({ ...at, dry: false }) === "water" && groundKind({ ...at, dry: false, path: true }) === "wood", "water and bridge");
});

Deno.test("steps: one step per stride, none when standing or moved far away", () => {
  const m = new StepMeter();
  m.moved(1, 0, 0);
  let steps = 0;
  for (let i = 1; i <= 100; i++) if (m.moved(1, i * STRIDE / 10, 0)) steps++;
  ok(steps === 10, `${steps} steps`);
  ok(!m.moved(1, 10 * STRIDE, 0) && !m.moved(1, 500, 0), "standing or jumped");
});

Deno.test("ambience: it follows the place, the weather and the hour", () => {
  const forest = { ...OPEN_PLACE, forest: 1 };
  ok(ambienceMix(forest, "clear", 0).birds === 1 && ambienceMix(forest, "clear", 1).birds === 0, "birds by day");
  ok(ambienceMix(forest, "clear", 1).crickets === 1, "crickets by night");
  ok(ambienceMix({ ...OPEN_PLACE, water: 1 }, "clear", 0).river === 1 && ambienceMix(OPEN_PLACE, "clear", 0).river === 0, "river");
  ok(ambienceMix(OPEN_PLACE, "rain", 0).rain === 1 && ambienceMix(OPEN_PLACE, "rain", 0).thunder === 1, "storm");
  ok(ambienceMix(OPEN_PLACE, "snow", 0).wind > ambienceMix(OPEN_PLACE, "clear", 0).wind, "snow wind");
  ok(ambienceMix({ ...OPEN_PLACE, village: 1 }, "clear", 0).works === 1, "works");
  ok(smallSounds(ambienceMix(OPEN_PLACE, "clear", 0), 1, () => 0).length === 0, "nothing in an empty place");
  ok(smallSounds(ambienceMix(forest, "clear", 0), 1, () => 0).some((s) => s.kind === "birds"), "a bird");
});

Deno.test("limiter: quiet sounds unchanged, never reaches 1", () => {
  ok(limitCurve(0.5) === 0.5 && limitCurve(-0.5) === -0.5, "quiet");
  ok([1, 2, 50].every((x) => limitCurve(x) < 1 && limitCurve(-x) > -1), "loud");
});

Deno.test("no node leak: every source starts once, is stopped, and its nodes are disconnected", () => {
  const f = fakeAudio();
  const synth = makeSynth(f.ctx, () => 0.5);
  const fixed = f.nodes.length;
  for (const voice of new Set(Object.keys(VOICES))) synth.note({ t: 0, dur: 0.5, midi: 60, voice: voice as keyof typeof VOICES, vel: 1, part: "melody" }, 0);
  for (let age = 1; age <= 9; age++) for (const n of arrange(age).notes.slice(0, 40)) synth.note(n, n.t);
  let done = 0;
  for (const r of Object.values(RECIPES)) synth.tones(r, "effects", 1, () => done++);
  synth.layers({ wind: 1, river: 1, rain: 1 });
  synth.layers(null);
  const made = f.nodes.slice(fixed);
  ok(made.filter((n) => n.kind === "source").every((n) => n.starts === 1 && n.stops.length >= 1), "a source never stops");
  f.endAll();
  const left = made.filter((n) => !n.cut);
  ok(left.length === 0, `${left.length} nodes still connected (${[...new Set(left.map((n) => n.kind))]})`);
  ok(done === Object.keys(RECIPES).length, "done once each");
});
