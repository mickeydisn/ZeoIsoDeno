/** « Dernier métro »: the same line from the same seed, always a way through, all of it on the notes, and how a run ends. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { type Act, LANES, Line } from "../web/js/metro/line.ts";
import { Run } from "../web/js/metro/run.ts";
import { AGE_BEATS, BAR, beatAt, type Level, secondsAt } from "../web/js/metro/score.ts";
import { DAY_SEED } from "../web/js/metro/day.ts";
import { INSTRUMENTS, tones } from "../web/js/metro/tones.ts";
import { metroSounds } from "../kits.ts";
import { pathFrom } from "../../../libs/server/webApp.ts";

const LEVELS: Level[] = ["easy", "normal", "hard"], BARS = 24 * 4;
const at = (r: Run, beat: number) => { while (r.beat < beat && !r.over) r.step(1 / 120); };
/** Somebody who does what the way says, `late` beats after. */
function plays(r: Run, beats: number, late = 0): void {
  const ways: { at: number; act: Act }[] = [], line = new Line(r.seed, r.level);
  for (let n = 0; n * BAR < beats; n++) ways.push(...line.piece(n).way);
  for (const w of ways) at(r, w.at + late), r.act(w.act);
  at(r, beats);
}

Deno.test("the sounds are read from the folder: all six, and the tones of the bass, the lead and the kick come out", async () => {
  const sounds = await metroSounds(pathFrom(import.meta.url, "../../../iso-config/game-sounds"));
  assertEquals(Object.keys(sounds).sort(), [...INSTRUMENTS].sort());
  const seen = new Set<string>();
  for (const t of tones(sounds)) {
    seen.add(t.voice);
    if (["kick", "bass", "lead"].every((v) => seen.has(v))) break;
  }
  assert(["kick", "bass", "lead"].every((v) => seen.has(v)), [...seen].join(" "));
});

Deno.test("one seed is one line, and one day is one seed", () => {
  const all = (seed: number) => { const l = new Line(seed, "normal"); return JSON.stringify(Array.from({ length: 60 }, (_, n) => l.piece(n))); };
  assertEquals(all(7), all(7));
  assert(all(7) !== all(8));
  assertEquals(DAY_SEED(new Date(2026, 11, 31, 1)), DAY_SEED(new Date(2026, 11, 31, 23)));
  assert(DAY_SEED(new Date(2026, 11, 31)) !== DAY_SEED(new Date(2027, 0, 1)));
});

Deno.test("there is always a way through, at each level, faster and faster, a little early or late", () => {
  for (const level of LEVELS) for (const seed of [1, 2]) for (const late of [0, 0.12]) {
    const r = new Run(seed, level);
    plays(r, BARS * BAR, late);
    assert(!r.over && r.stumbled < 0, `${level} ${seed} ${late}: ${JSON.stringify(r.events.filter((e) => e.what === "end" || e.what === "stumble")[0])} at ${r.beat}`);
    if (!late) assert(r.perfects > 100 && r.times === 8 && r.coins > 300, `${level} ${seed}: ${r.perfects} ${r.coins}`);
  }
});

Deno.test("obstacles and coins fall on the notes, and a train leaves the lane beside it open", () => {
  for (const level of LEVELS) {
    const l = new Line(11, level), all = Array.from({ length: BARS }, (_, n) => ({ bar: new Line(11, level).score.bar(n), piece: l.piece(n) }));
    const obstacles = all.flatMap((a) => a.piece.obstacles);
    for (const { bar, piece } of all) {
      for (const o of piece.obstacles) assert(bar.accents.includes(o.at));
      assertEquals(piece.coins.map((c) => c.at), bar.melody.map((m) => m.at));
    }
    for (const kind of ["crate", "gap", "gantry", "train"]) assert(obstacles.filter((o) => o.kind === kind).length > 8, kind);
    for (const t of obstacles) if (t.kind === "train") assert(LANES.some((lane) => Math.abs(lane - t.lane) === 1 && !obstacles.some((o) => o.lane === lane && o.at < t.at + 0.9 && o.at + o.long > t.at - 1.2)));
  }
});

Deno.test("a blow on the side makes one stumble, a second one ends the run, and the shield takes one", () => {
  const start = () => {
    const r = new Run(3, "normal"), train = (lane: -1 | 0 | 1, from: number, long: number) => ({ kind: "train" as const, lane, at: from, long, done: false });
    for (const p of r.pieces) p.obstacles.length = 0;
    r.pieces[0].obstacles.push(train(1, 1, 12));
    return r;
  };
  const r = start();
  at(r, 3), r.act("right"), at(r, 4);
  assert(!r.over && r.stumbled > 3 && r.lane === 0);
  at(r, 6), r.act("right"), at(r, 7);
  assert(r.over);
  const s = start();
  s.shield = true, at(s, 3), s.act("right"), at(s, 4);
  assert(!s.over && !s.shield && s.stumbled < 0);
  const front = start();
  front.pieces[0].obstacles[0].lane = 0, at(front, 2);
  assert(front.over);
});

Deno.test("a held game goes on in time: seconds and beats agree through the ages, however it is cut", () => {
  for (const beat of [-4, 0, 3.5, AGE_BEATS, AGE_BEATS + 1, AGE_BEATS * 5 + 7.25]) assertAlmostEquals(beatAt("hard", secondsAt("hard", beat)), beat, 1e-6);
  const a = new Run(5, "normal"), b = new Run(5, "normal");
  for (let i = 0; i < 240; i++) a.step(1 / 60);
  for (let i = 0; i < 60; i++) b.step(1 / 30), b.step(0), b.step(1 / 30);
  assertAlmostEquals(a.beat, b.beat, 1e-6), assertAlmostEquals(a.time, 4, 1e-6);
});
