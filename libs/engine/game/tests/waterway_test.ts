import { assert, assertEquals } from "@std/assert";
import { findWaterway } from "../water/waterway.ts";
import type { Point } from "../types.ts";

/** A map drawn in text: "~" is water; `at` reads it. */
const water = (rows: string[]) => (tiles: Point[]) => tiles.filter((t) => rows[t.y]?.[t.x] === "~");
/** Every tile of the legs of a way. */
const walked = (way: Point[]) => way.slice(1).flatMap((b, i) => {
  const a = way[i], n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + Math.sign(b.x - a.x) * k, y: a.y + Math.sign(b.y - a.y) * k }));
});

const LAKE = [
  "..............",
  ".~~~~~~~~~~~~.",
  ".~~~~~~~~~~~~.",
  ".~~~~~..~~~~~.",
  ".~~~~~..~~~~~.",
  ".~~~~~..~~~~~.",
  ".~~~~~~~~~~~~.",
  "..............",
];

Deno.test("waterway: goes round the island, never over land", () => {
  const way = findWaterway({ x: 0, y: 4 }, { x: 13, y: 4 }, water(LAKE))!;
  assert(way.length >= 2);
  for (const p of walked(way)) assertEquals(LAKE[p.y][p.x], "~", `${p.x},${p.y} is land`);
  assert(Math.abs(way[0].x - 0) <= 2 && Math.abs(way[way.length - 1].x - 13) <= 2, "from quay to quay");
});

Deno.test("waterway: a bridge across the whole lake stops the boat", () => {
  const bridges = new Set(Array.from({ length: 6 }, (_, i) => `9,${i + 1}`));
  const way = findWaterway({ x: 0, y: 4 }, { x: 13, y: 4 }, water(LAKE), bridges);
  // the far side is only reached up to the bridge
  assert(way!.every((p) => p.x < 9));
});

Deno.test("waterway: no water near the place, no way", () => {
  assertEquals(findWaterway({ x: 0, y: 0 }, { x: 30, y: 0 }, () => []), null);
});

Deno.test("waterway: two lakes that do not touch give no way to a far place", () => {
  const rows = [`~~~~~${".".repeat(60)}~~~~~`];
  assertEquals(findWaterway({ x: 0, y: 0 }, { x: 69, y: 0 }, water(rows)), null);
});
