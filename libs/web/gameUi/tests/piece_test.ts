/** The slow music of the Sound Workshop: its files, its notes, its mix. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { lufs, peakOf } from "../sound/render/measure.ts";
import { mixdown, soften, wavOf } from "../sound/music/mixdown.ts";
import { isPiece, lengthOf, type Morceau, pieceProblems, piecesFor, planOf } from "../sound/music/piece.ts";
import { readSoundFile, soundProblems } from "../sound/render/render.ts";
import { Sound, type Synth } from "../sound/sound.ts";
import { asksOf, renderTone, toneOf, tonesFor } from "../sound/music/tones.ts";

const DIR = new URL("../../../../iso-config/game-sounds/", import.meta.url);
const files: Record<string, unknown> = {};
for (const e of Deno.readDirSync(DIR)) files[e.name.replace(".json", "")] = JSON.parse(Deno.readTextFileSync(new URL(e.name, DIR)));
const pieces = Object.values(files).filter(isPiece) as Morceau[], names = new Set(Object.keys(files));
const piece = (id: string) => files[`morceau-${id}`] as Morceau;

Deno.test("every piece is playable, and every age has music by day, by night and in the rain", () => {
  for (const p of pieces) assertEquals(pieceProblems(p, names), [], p.id);
  for (const n of names) if (n.startsWith("ins-")) assertEquals(soundProblems(files[n]), [], n);
  for (let age = 1; age <= 8; age++) {
    for (const m of ["jour", "nuit", "pluie"] as const) assert(piecesFor(pieces, age, m).some((p) => p.moment === m), `age ${age}, ${m}`);
  }
});

Deno.test("a piece lasts 2 to 5 minutes, enters slowly, and is another one with another seed", () => {
  for (const p of pieces) {
    const a = planOf(p), b = planOf(p, p.graine + 1);
    assert(a.length > 120 && a.length < 300, `${p.id}: ${a.length}`);
    assertEquals(a, planOf(p));
    assert(JSON.stringify(a.notes) !== JSON.stringify(b.notes), p.id);
    assert(a.notes.every((n) => n.t >= 0 && n.t < lengthOf(p) && n.midi > 12 && n.midi < 110 && n.vel > 0 && n.vel <= 1), p.id);
    const first = p.couches.filter((c) => c.volume[0] > 0).length;
    assert(first < p.couches.length, `${p.id}: everything enters at once`);
  }
});

Deno.test("a piece asks for few notes, each near its rendering", () => {
  for (const p of pieces) {
    const plan = planOf(p);
    assert(asksOf(plan, files, 22050).length <= 32, p.id);
    for (const n of plan.notes) {
      const { play } = toneOf(readSoundFile(files[plan.strips[n.track].instrument]), n.midi);
      assert(play === 0 || (play > 0.83 && play < 1.2), `${p.id}: ${play}`);
    }
  }
});

Deno.test("the loop in time lasts a whole number of its rounds", () => {
  const ask = asksOf(planOf(piece("signal-calme")), files, 22050).find((a) => a.key.startsWith("ins-sequence|"))!, clip = renderTone(ask);
  const round = 16 * 60 / 82 / 4, rounds = clip.data[0].length / clip.rate / round;
  assertAlmostEquals(rounds, Math.round(rounds), 0.001);
});

Deno.test("an extract does not clip, is not too loud, and has two different sides", () => {
  const plan = planOf(piece("matin-au-village")), x = mixdown(plan, tonesFor(plan, files, 16000), files, 16000, 100, 108), lu = lufs(x, 16000);
  assert(peakOf(x[0]) < 0.95 && peakOf(x[1]) < 0.95);
  assert(lu > -28 && lu < -15, `${lu}`);
  assert(x[0].some((v, i) => Math.abs(v - x[1][i]) > 0.01));
  assert(soften(50) < 1 && soften(0.5) === 0.5);
  assertEquals(new DataView(wavOf(x, 16000).buffer).getUint32(24, true), 16000);
});

Deno.test("the game plays the pieces of the Workshop, then keeps silent, and goes back to the written notes if one fails", async () => {
  const seen = { now: 0, notes: 0, tick: () => {}, plans: [] as { length: number; ended: () => void }[] }, none = () => {};
  const synth: Synth = {
    now: () => seen.now, rate: 22050, tones: none, sample: none, loop: none, stopSamples: none, stopMusic: none, layers: none, volumes: none,
    note: () => void seen.notes++, piece: (plan, _t, _f, ended) => void seen.plans.push({ length: plan.length, ended }),
  };
  const sound = new Sound(() => synth, (_ms, f) => (seen.tick = f, none), () => 0.5);
  sound.bank.files = files;
  let fails = false;
  sound.bank.tones = () => fails ? Promise.reject(new Error("no worker")) : Promise.resolve(new Map());
  sound.setVolumes({ music: 1, ambience: 0, effects: 1, interface: 1 });
  sound.unlock();
  sound.setAge(3);
  sound.ambient(true);
  const run = async (seconds: number) => {
    for (const end = seen.now + seconds; seen.now < end; seen.now += 0.25) seen.tick();
    await new Promise((r) => setTimeout(r));
  };
  await run(10);
  assertEquals([seen.plans.length, seen.notes], [1, 0]);
  await run(100);
  assertEquals(seen.plans.length, 1, "one at a time");
  seen.plans[0].ended();
  await run(60);
  assertEquals(seen.plans.length, 1, "a silence after it");
  fails = true;
  const warn = console.warn;
  console.warn = none;
  await run(300);
  await run(600);
  console.warn = warn;
  assertEquals(seen.plans.length, 1);
  assert(seen.notes > 0, "the written notes");
});
