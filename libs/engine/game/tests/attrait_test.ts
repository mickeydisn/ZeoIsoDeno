/**
 * The appeal of the decorations: citizens arrive sooner, never more than `appealCap` sooner.
 *
 *   deno test -A libs/engine/game/tests/attrait_test.ts
 */
import { assert, assertAlmostEquals } from "@std/assert";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules((raw) => {
  raw.builds.push({ id: "deco", name: "Décor", building: "x", look: "x", role: "decor", age: 1, seconds: 1, cost: [], appeal: 8 });
});
const { sim, until, hamlet } = harness(R);

/** Seconds between the first citizen and the next one, with `n` decorations built. */
function delay(n: number): number {
  const s = hamlet([]).s;
  const first = until(s, (x) => x.citizens.length >= 1).s;
  // the decorations are added by hand: placing them is already tested with the other buildings
  const decos = Array.from({ length: n }, (_, i) => ({ ...first.placed[0], id: 1000 + i, build: "deco", cells: [{ x: 60 + i, y: 5 }] }));
  const next = sim({ ...first, arrivalAt: null, placed: [...first.placed, ...decos] }, { type: "tick", dt: 0.25 }).state;
  return next.arrivalAt! - next.time;
}

Deno.test("attrait : 3 décors = arrivée plus rapide, plafond de 30 % respecté", () => {
  const every = R.settings.arrivalEvery;
  assertAlmostEquals(delay(0), every);
  assert(delay(3) < delay(0));
  assertAlmostEquals(delay(3), every * (1 - 0.24));
  assertAlmostEquals(delay(20), every * 0.7);
});
