/** The music: the theme fits its scales, the pieces have the right length and voices, the silences, the scheduler. */
import { BEATS_PER_BAR, CHORDS, MELODY, midiOf, type Mode, SCALES, triad } from "../sound/theme.ts";
import { scoreOf, SCORES } from "../sound/scores.ts";
import { arrange, launchPiece, type Note } from "../sound/arrange.ts";
import { AHEAD, Conductor, FIRST_WAIT, SILENCE, TICK_MS } from "../sound/conductor.ts";

function ok(v: unknown, what: string): void {
  if (!v) throw new Error(what);
}

const inScale = (n: Note, age: number) => SCALES[scoreOf(age).mode].includes((n.midi - scoreOf(age).root + 120) % 12);

Deno.test("theme: full bars, strong beats on the chord, it ends long on the tonic", () => {
  ok(MELODY.length === CHORDS.length, "one chord per bar");
  MELODY.forEach((bar, i) => {
    ok(bar.reduce((s, [, b]) => s + b, 0) === BEATS_PER_BAR, `bar ${i} is not full`);
    const first = bar[0][0]!;
    ok(triad(CHORDS[i]).some((d) => (first - d) % 7 === 0), `bar ${i} does not start on its chord`);
  });
  ok(MELODY.at(-1)!.at(-1)![0] === 0 && MELODY.at(-1)!.at(-1)![1] === 4, "ending");
});

Deno.test("theme: no diminished chord in any scale used", () => {
  for (const mode of Object.keys(SCALES) as Mode[]) {
    for (const c of CHORDS) {
      const [a, , b] = triad(c).map((d) => midiOf(60, mode, d));
      ok(b - a === 7, `${mode} chord ${c}`);
    }
  }
});

Deno.test("music: nine ages, 60 to 90 s, in their scale, ending on the tonic", () => {
  ok(SCORES.length === 9, "nine scores");
  for (let age = 1; age <= 9; age++) {
    const p = arrange(age), score = scoreOf(age);
    ok(p.length >= 60 && p.length <= 90, `age ${age}: ${p.length} s`);
    for (const n of p.notes) {
      ok(n.part === "drums" || inScale(n, age), `age ${age}: ${n.voice} ${n.midi} out of the scale`);
      ok(n.t >= 0 && n.t + n.dur <= p.length && n.dur > 0, `age ${age}: a note outside the piece`);
    }
    const last = p.notes.filter((n) => n.part === "melody").at(-1)!;
    ok((last.midi - score.root) % 12 === 0, `age ${age} does not end on the tonic`);
  }
});

Deno.test("music: each age has its own voices", () => {
  const voices = (age: number) => [...new Set(arrange(age).notes.map((n) => n.voice))].sort().join(",");
  ok(voices(1) === "drum,flute", `age 1: ${voices(1)}`);
  ok(new Set(SCORES.map((_, i) => voices(i + 1))).size === 9, "two ages sound alike");
  for (const [age, v] of [[2, "wood"], [3, "bell"], [4, "choir"], [5, "reed"], [6, "tick"], [7, "chuff"], [8, "radio"], [9, "synth"]] as const) {
    ok(voices(age).includes(v), `age ${age} without ${v}`);
  }
});

Deno.test("music: the launch of the rocket builds up in its scale", () => {
  const p = launchPiece();
  ok(p.length > 45 && p.length < 90, `${p.length} s`);
  ok(p.notes.every((n) => n.part === "drums" || inScale(n, 9)), "out of the scale");
  ok(p.notes[0].t === 0 && p.notes.every((n, i) => !i || n.t >= p.notes[i - 1].t), "in order");
});

/** Runs the conductor on a fake clock, as the 25 ms timer would. */
function run(conductor: Conductor, seconds: number) {
  const emitted: { at: number; now: number; note: Note }[] = [];
  for (let i = 0; i * TICK_MS / 1000 < seconds; i++) {
    const now = i * TICK_MS / 1000;
    conductor.tick(now, (note, at) => emitted.push({ at, now, note }));
  }
  return emitted;
}

Deno.test("scheduler: each note once, at most 100 ms ahead, then a real silence", () => {
  const c = new Conductor(() => 0);
  c.age = 3;
  const piece = arrange(3), end = FIRST_WAIT + piece.length;
  const played = run(c, end + SILENCE.min - 1);
  ok(played.length === piece.notes.length, `${played.length} of ${piece.notes.length}`);
  ok(played.every((p) => p.at >= p.now && p.at - p.now <= AHEAD + 1e-9), "too early or too late");
  ok(Math.abs(played[0].at - FIRST_WAIT) < 0.05 && !c.playing(), "first piece");
  const again = new Conductor(() => 1);
  again.age = 3;
  const two = run(again, end + SILENCE.max + 1);
  ok(Math.abs(two[piece.notes.length].at - (end + SILENCE.max)) < 0.1, "silence of 120 s");
});

Deno.test("scheduler: the launch starts at once and stop forgets everything", () => {
  const c = new Conductor(() => 0);
  c.launch(10);
  const got: Note[] = [];
  c.tick(10, (n) => got.push(n));
  ok(got.length > 0 && c.playing(), "launch");
  c.stop();
  ok(!c.playing(), "stop");
});
