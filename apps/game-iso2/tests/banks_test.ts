/** Reeds and foam: on water beside land only, sparse, the same at each opening, never beside what is built. */
import { assert, assertEquals } from "@std/assert";
import { Banks } from "../web/js/play/land/banks.ts";

/** A river along y, from x = 0 to 3, through land. */
const river = (x: number) => x >= 0 && x <= 3;
const none = () => false, at = { x: 2, y: 0 };

Deno.test("banks: reeds and foam on the edges of the water only, sparse, the same every time", () => {
  const one = new Banks(river).things(at, {}, none), two = new Banks(river).things(at, {}, none);
  assertEquals(one, two);
  assert(one.length > 0);
  for (const g of one) assert((g.x === 0 && g.dir === "SW") || (g.x === 3 && g.dir === "NE"), JSON.stringify(g));
  // two banks of 112 tiles: a small share of them
  assert(one.length < 224 / 3, `${one.length} pieces`);
  assert(one.some((g) => g.label === "canal_reeds") && one.some((g) => g.label === "water_foam"));
});

Deno.test("banks: bare beside a path, a bridge or a building", () => {
  const all = new Banks(river).things(at, {}, none), path = new Banks(river).things(at, {}, (x) => x === -1);
  assert(all.some((g) => g.x === 0));
  assertEquals(path.filter((g) => g.x <= 0), []);
  assertEquals(path.filter((g) => g.x === 3), all.filter((g) => g.x === 3));
  assertEquals(new Banks(river).things(at, {}, () => true), []);
});

Deno.test("banks: a new canal gets its reeds", () => {
  const canals = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`${20},${i}`, 1]));
  const made = new Banks(() => false).things(at, canals, none);
  assert(made.length > 0 && made.length < 30, `${made.length}`);
  for (const g of made) assert(g.x === 20 && `${g.x},${g.y}` in canals);
});
