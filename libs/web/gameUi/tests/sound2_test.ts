import { assert, assertEquals, assertNotEquals } from "https://deno.land/std/assert/mod.ts";
import { compose, PIECE_SECONDS } from "../sound/music/compose.ts";
import { drawOf, SPREAD } from "../sound/effects/draws.ts";
import { toolHead } from "../sound/effects/toolHeads.ts";
import { moodOf } from "../sound/music/moods.ts";
import { swell, wildCalls, wildLevels, NO_LIFE } from "../sound/effects/wild.ts";
import { ambienceMix, OPEN_PLACE } from "../sound/effects/ambience.ts";

/** A seeded random, so a piece is the same at every run. */
const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

Deno.test("sound2: draws differ, stay near the recipe, and draw 0 is the recipe", () => {
  const recipe = { format: 1, id: "x", duree: 1, graine: 3, couches: [{ gen: "matiere", p: { freq: 300 }, gain: 0, debut: 0 }] };
  assertEquals(drawOf(recipe, 0), recipe);
  const freqs = [1, 2, 3, 4].map((i) => (drawOf(recipe, i).couches[0].p as { freq: number }).freq);
  assertEquals(new Set(freqs).size, 4);
  for (const f of freqs) assert(Math.abs(f / 300 - 1) < 2 * SPREAD.pitch);
  assertEquals(drawOf(recipe, 2), drawOf(recipe, 2));
  assertEquals(drawOf(recipe, 2).couches[0].debut, 0);
});

Deno.test("sound2: each tier of tool has its own head", () => {
  const heads = [1, 2, 3, 4, 5].map((t) => `${toolHead(t)!.name}@${toolHead(t)!.pitch}`);
  assertEquals(new Set(heads).size, 5);
  assertEquals(toolHead(undefined), undefined);
});

Deno.test("sound2: every age has a slow sparse piece of 2 to 4 minutes, sparser at night", () => {
  assertEquals([1, 3, 5, 6, 8].map((a) => moodOf(a).id), ["os", "bois", "fer", "courant", "vide"]);
  for (let age = 1; age <= 8; age++) {
    const day = compose(age, false, seeded(age)), night = compose(age, true, seeded(age));
    assert(day.length > PIECE_SECONDS.min - 25 && day.length < PIECE_SECONDS.max + 25, `length ${day.length}`);
    assert(day.notes.length / day.length < 2.5, "sparse");
    if (age < 8) assert(night.notes.length < day.notes.length, `age ${age}: ${night.notes.length} at night`); // the last age is empty already
    assert(night.notes.every((n) => n.part !== "drums"));
  }
  assertNotEquals(compose(1, false, seeded(1)).notes, compose(1, false, seeded(2)).notes);
});

Deno.test("sound2: the ambience rises, rests, and follows the place", () => {
  const values = Array.from({ length: 600 }, (_, t) => swell(t, 37, 0.3));
  assert(Math.max(...values) > 0.8 && values.filter((v) => v === 0).length > 30, "rises and rests");
  const life = { ...NO_LIFE, forest: 1, people: 1 };
  const levels = wildLevels(ambienceMix({ ...OPEN_PLACE, forest: 1 }, "clear", 0), life, 0, 10);
  assert(levels.leaves! > 0);
  assertEquals(wildLevels(ambienceMix(OPEN_PLACE, "clear", 0), NO_LIFE, 0, 10).leaves, 0);
  assert(wildCalls(life, 1, 1000, seeded(5)).some((c) => c.name === "owl"));
  assert(!wildCalls(life, 0, 1000, seeded(5)).some((c) => c.name === "owl"));
});
