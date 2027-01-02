/** The junctions with the patches of resources: every need of the age linked, slopes, the ground of its posts, nothing built on a seam, the next age that only adds. */
import { assert, assertEquals } from "@std/assert";
import { PATH_STEP } from "../land/gradeTypes.ts";
import { type Need, Patches } from "../streets/patches.ts";
import { planStreets, type StreetAsk, type StreetPlan } from "../streets/plan.ts";
import { box, landAt, plotsAlong, within } from "../streets/plots.ts";
import { far, keyOf, type Tile, tileOf } from "../streets/tiles.ts";

const tilesOf = (x0: number, x1: number, y0: number, y1: number): Tile[] => Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, (_, i) => ({ x: x0 + i % (x1 - x0 + 1), y: y0 + Math.floor(i / (x1 - x0 + 1)) }));
const HALL = tilesOf(0, 3, 0, 3), hall = new Set(HALL.map((t) => keyOf(t.x, t.y)));
const need = (item: string, age: number, n: number, radius: number, more: Partial<Need> = {}): Need => ({ key: item, item, age, n, radius, build: `${item}_post`, ...more });
const NEEDS = [need("wood", 1, 6, 5, { quarter: "grow_harvest1" }), need("flax", 1, 6, 5, { quarter: "grow_harvest1" }), need("iron", 2, 4, 4), need("clay", 2, 4, 4), need("oil", 7, 4, 4)];
/** Two woods, a field of flax; an iron seam, an oil seam near the city, a clay seam nobody has seen. */
const disc = (x: number, y: number, r: number) => tilesOf(x - r, x + r, y - r, y + r).filter((t) => far(t, { x, y }) <= r);
const ON: Record<string, Tile[]> = { wood: [...disc(-52, 30, 8), ...disc(100, -90, 8)], flax: disc(48, 34, 7), iron: disc(-70, -62, 4), clay: disc(20, 118, 4), oil: disc(26, -22, 3) };
const level = (x: number, y: number) => Math.round(4 * Math.sin(x / 24) * Math.cos(y / 28));
const patches = new Patches({
  needs: NEEDS, centre: { x: 2, y: 2 }, reach: 128, known: (_x, y) => y < 100,
  view: { water: () => false, of: (item) => ON[item].map((t) => ({ ...t, sheet: "", label: item, pieces: item === "wood" || item === "flax" ? undefined : 100 })) },
});
const PICKS = { land: box(-11, 11, -2, 11), start: box(-4, 2, -1, 6), climb: 2 }, sizes = { picks: PICKS, hamlet: { land: box(-7, 7, -2, 11), start: PICKS.start, climb: 2 }, post: () => ({ w: 3, h: 3 }) };
const askOf = (age: number, more: Partial<StreetAsk> = {}, sources: string[] = []): StreetAsk => ({ seed: 1, hall: HALL, paths: new Set(), ground: { free: (x, y) => !hall.has(keyOf(x, y)), level }, more: 10, patches: { patches, age, sources: new Set(sources), sizes }, ...more });
const laid = (ask: StreetAsk, p: StreetPlan) => new Set([...ask.paths, ...[...p.place, ...p.widen, ...p.roads.flatMap((r) => r.camp.lanes), ...p.streets.flatMap((s) => s.tiles)].map((t) => keyOf(t.x, t.y))]);
/** What can be walked to from the town hall. */
function reached(tiles: Set<string>): Set<string> {
  const seen = new Set([keyOf(-1, -1)]);
  for (const k of seen) for (const d of tilesOf(-1, 1, -1, 1)) {
    const t = tileOf(k), n = keyOf(t.x + d.x, t.y + d.y);
    if (tiles.has(n)) seen.add(n);
  }
  return seen;
}
const first = askOf(1), one = planStreets(first);

Deno.test("age 1: each need is linked to the town hall, by streets a path can climb, its quarter has its ground", () => {
  assertEquals(one.lacks, []);
  assertEquals(one.roads.flatMap((r) => r.camp.serves).sort(), ["flax", "wood"]);
  const tiles = laid(first, one), way = reached(tiles);
  assertEquals(way.size, tiles.size);
  for (const { line } of one.streets) line.forEach((t, i) => assert(!i || Math.abs(level(t.x, t.y) - level(line[i - 1].x, line[i - 1].y)) <= PATH_STEP));
  for (const { patch, camp } of one.roads) {
    const start = landAt(PICKS.start, camp.plot!, camp.plot!.side);
    assert(tilesOf(start.x0, start.x1, start.y0, start.y1).some((t) => patches.around(patch.need, t, start).length >= patch.need.n));
  }
  assertEquals(planStreets(first), one);
});

Deno.test("no street, no camp and no city quarter on a seam a later age needs", () => {
  const tiles = laid(first, one), kept = new Set([...patches.ore, ...one.reserved].map((t) => keyOf(t.x, t.y)));
  assert(patches.ore.length > 60 && patches.ore.every((t) => !tiles.has(keyOf(t.x, t.y)) && !one.roads.some((r) => within(r.camp.plot!.land, t.x, t.y))));
  const camps = one.roads.map((r) => r.camp.plot!.land), ground = { free: (x: number, y: number) => first.ground.free(x, y) && !kept.has(keyOf(x, y)), level };
  let n = 0;
  for (const p of plotsAlong({ size: box(-11, 10, -2, 14), along: [...tiles].map(tileOf), street: (x, y) => tiles.has(keyOf(x, y)), kept: camps, ground, worth: (t) => far(t, HALL[0]) })) {
    assert(patches.ore.every((t) => !within(p.land, t.x, t.y)));
    if (++n > 40) break;
  }
  assert(n > 10);
});

Deno.test("age 2 adds its seams to the city that stands: nothing moves, a seam nobody has seen is said", () => {
  const paths = laid(first, one), lands = one.roads.map((r) => r.camp.plot!.land), taken = (x: number, y: number) => hall.has(keyOf(x, y)) || lands.some((b) => within(b, x, y));
  const ask = askOf(2, { paths, ground: { free: (x, y) => !taken(x, y), level } }, ["wood", "flax"]), two = planStreets(ask);
  assertEquals(two.roads.map((r) => r.patch.need.key), ["iron"]);
  assertEquals(two.lacks, [{ key: "clay", why: "none_known" }]);
  assertEquals(two.drop, []);
  assert(two.streets.every((s) => s.tiles.every((t) => !taken(t.x, t.y))));
  const [{ camp, patch }] = two.roads, tiles = laid(ask, two);
  assertEquals(reached(tiles).size, tiles.size);
  assert(camp.posts.length > 0 && camp.posts.every((b) => patches.around(patch.need, { x: b.x0 + 1, y: b.y0 + 1 }).length >= patch.need.n && patches.ore.every((t) => !within(b, t.x, t.y))));
});
