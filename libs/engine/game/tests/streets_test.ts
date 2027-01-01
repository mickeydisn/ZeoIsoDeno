/** The plan of the streets round a town hall: five ways, two wide, plots off the streets, the ways out, the relief and the water, the pylon, a village taken over. */
import { assert, assertEquals } from "@std/assert";
import { PATH_STEP } from "../land/gradeTypes.ts";
import { CLIMB } from "../quarters/heights.ts";
import { DEFAULT_SETTINGS } from "../rules/defaults.ts";
import { ARMS, planStreets, type StreetAsk, type StreetPlan } from "../streets/plan.ts";
import { type Box, box, cross, type Plot, plotsAlong } from "../streets/plots.ts";
import { SQUARE } from "../streets/route.ts";
import { Terrain } from "../streets/terrain.ts";
import { far, keyOf, type Tile, tileOf } from "../streets/tiles.ts";

const square = (x: number, y: number, side: number): Tile[] => Array.from({ length: side * side }, (_, i) => ({ x: x + i % side, y: y + Math.floor(i / side) }));
const HALL = square(0, 0, 4);
const askOf = (more: Partial<StreetAsk> = {}): StreetAsk => {
  const built = new Set([HALL, ...more.buildings ?? []].flat().map((t) => keyOf(t.x, t.y)));
  return { seed: 1, hall: HALL, paths: new Set(), ground: { free: (x, y) => !built.has(keyOf(x, y)), level: () => 0 }, more: 12, ...more };
};
/** The streets once the plan is laid. */
function laid(ask: StreetAsk, plan: StreetPlan): Set<string> {
  const out = new Set(ask.paths);
  for (const t of plan.drop) out.delete(keyOf(t.x, t.y));
  for (const t of [...plan.place, ...plan.widen, ...plan.spurs.flat(), ...plan.streets.flatMap((s) => s.tiles)]) out.add(keyOf(t.x, t.y));
  return out;
}
const wide = (tiles: Set<string>, t: Tile) => SQUARE.some(([ox, oy]) => SQUARE.every(([dx, dy]) => tiles.has(keyOf(t.x - ox + dx, t.y - oy + dy))));
/** How many tiles are joined to the first one. */
function joined(tiles: Set<string>): number {
  const seen = new Set([[...tiles][0]]);
  for (const k of seen) {
    const { x, y } = tileOf(k);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (tiles.has(keyOf(x + dx, y + dy))) seen.add(keyOf(x + dx, y + dy));
  }
  return seen.size;
}

Deno.test("a new city: five ways from the town hall, streets two wide and in one piece, the same each time", () => {
  const ask = askOf({ more: 24 }), plan = planStreets(ask), tiles = laid(ask, plan);
  assertEquals(plan.graph.nodes[0].links.length, ARMS);
  assert([...tiles].every((k) => wide(tiles, tileOf(k))));
  assertEquals(joined(tiles), tiles.size);
  assert(HALL.every((t) => !tiles.has(keyOf(t.x, t.y))));
  assertEquals(planStreets(ask), plan);
});

/** The plots of `n` quarters, one after the other, each as near the town hall as it can. */
function settle(ask: StreetAsk, plan: StreetPlan, n: number): { tiles: Set<string>; plots: Plot[] } {
  const tiles = laid(ask, plan), way = new Set([...plan.kept, ...plan.ways.flatMap((w) => w.corridor)].map((t) => keyOf(t.x, t.y))), plots: Plot[] = [];
  for (let i = 0; i < n; i++) {
    const p = plotsAlong({ size: box(-11, 11, -2, 14), along: [...tiles].map(tileOf), street: (x, y) => tiles.has(keyOf(x, y)) || way.has(keyOf(x, y)), kept: plots.map((q) => q.land), ground: ask.ground, worth: (t) => far(t, HALL[0]) }).next().value;
    if (!p) break;
    plots.push(p);
    for (const t of p.lane) tiles.add(keyOf(t.x, t.y));
  }
  return { tiles, plots };
}
const over = (b: Box): Tile[] => Array.from({ length: (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1) }, (_, i) => ({ x: b.x0 + i % (b.x1 - b.x0 + 1), y: b.y0 + Math.floor(i / (b.x1 - b.x0 + 1)) }));
/** Round hills and hollows, and a river six tiles wide. */
const river = (x: number, y: number) => Math.abs(x - 45 - 6 * Math.sin(y / 30)) < 3;
const HILLS: StreetAsk = askOf({
  ground: { free: (x, y) => !river(x, y) && !HALL.some((t) => t.x === x && t.y === y), level: (x, y) => Math.round(6 * Math.sin(x / 13) * Math.cos(y / 15)), water: river },
});

Deno.test("after its quarters the city is still open: streets that lead out, free ground before them", () => {
  const ask = askOf(), plan = planStreets(ask), { tiles, plots } = settle(ask, plan, 24);
  // twelve crossings near one another: the mayor lays one street more when they are full
  assert(plots.length >= 12 && plan.ways.length >= 4);
  assert(plots.every((p, i) => plots.every((q, j) => i === j || !cross(p.land, q.land)) && over(p.land).every((t) => !tiles.has(keyOf(t.x, t.y)))));
  const taken = new Set([...tiles, ...plots.flatMap((p) => over(p.land)).map((t) => keyOf(t.x, t.y))]);
  for (const w of plan.ways) {
    const line = w.corridor.filter((t) => far(t, plan.graph.nodes[w.node]) > 3);
    assert(line.length && line.every((t) => !taken.has(keyOf(t.x, t.y))));
  }
  // no other dead end
  plan.graph.nodes.forEach((n, i) => assert(n.links.length > 1 || plan.ways.some((w) => w.node === i)));
});

Deno.test("on hills: crossings on flat ground, main streets along the contours, streets a path can climb, one bridge at a time, no quarter on water", () => {
  const plan = planStreets(HILLS), land = new Terrain(HILLS.ground, HALL[0]), { level } = HILLS.ground, mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const nodes = plan.graph.nodes.slice(plan.old), about = nodes.flatMap((n) => [[12, 0], [-12, 0], [0, 12], [0, -12]].map(([x, y]) => ({ x: n.x + x, y: n.y + y })));
  assert(mean(nodes.map((n) => land.uneven(n.x, n.y))) < 0.7 * mean(about.map((n) => land.uneven(n.x, n.y))));
  // the main streets keep their level: two places as far apart, anywhere on these hills, seldom do
  const rise = (a: Tile, b: Tile) => Math.abs(land.soft(Math.round(a.x), Math.round(a.y)) - land.soft(Math.round(b.x), Math.round(b.y))), flat = (l: number[]) => l.filter((v) => v <= 1.5).length / l.length;
  const ends = plan.streets.map((s) => [s.line[0], s.line[s.line.length - 1]]), any = ends.flatMap(([a, b]) => about.map((t) => rise(t, { x: t.x + b.x - a.x, y: t.y + b.y - a.y })));
  assert(flat(ends.map(([a, b]) => rise(a, b))) > 1.5 * flat(any));
  for (const s of plan.streets) {
    const wet = s.tiles.filter((t) => river(t.x, t.y)).length;
    assert(wet <= DEFAULT_SETTINGS.bridgeMax);
    if (!wet) s.line.forEach((t, i) => assert(!i || Math.abs(level(t.x, t.y) - level(s.line[i - 1].x, s.line[i - 1].y)) <= PATH_STEP));
  }
  const { plots } = settle(HILLS, plan, 24);
  assert(plots.length >= 6, `${plots.length} plots`);
  assert(plots.every((p) => over(p.land).every((t) => !river(t.x, t.y) && Math.abs(level(t.x, t.y) - level(p.x, p.y)) <= CLIMB)));
});

Deno.test("the pylon pulls the new streets to its side", () => {
  const mean = (plan: StreetPlan) => plan.graph.nodes.reduce((n, p) => n + p.x, 0) / plan.graph.nodes.length;
  assert(mean(planStreets(askOf({ pull: { x: 90, y: 0 } }))) > mean(planStreets(askOf())) + 15);
});

Deno.test("a village by hand is taken over: joined, widened, its buildings left alone, new streets from its nodes", () => {
  const row = (x0: number, x1: number, y: number) => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y })), col = (x: number, y0: number, y1: number) => row(y0, y1, x).map((t) => ({ x, y: t.x }));
  const stub = [{ x: -20, y: 3 }, ...row(-19, -12, 4)];
  const paths = new Set([...row(-34, -3, 1), ...row(6, 40, 1), ...col(40, 1, 34), ...col(20, -30, 1), ...col(-34, -26, 1), { x: -20, y: 2 }, ...stub].map((t) => keyOf(t.x, t.y)));
  const buildings = [square(24, 4, 12), square(-30, -16, 10), square(54, 6, 6)], ask = askOf({ paths, buildings }), plan = planStreets(ask), tiles = laid(ask, plan);
  assert(plan.old > 4);
  assertEquals(joined(tiles), tiles.size);
  assert(buildings.flat().every((t) => !tiles.has(keyOf(t.x, t.y))));
  for (const b of buildings) assert(b.some((t) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => tiles.has(keyOf(t.x + dx, t.y + dy))))));
  // the doubled end goes, all the rest stays and is two wide
  assert(plan.drop.length > 0 && plan.drop.every((t) => t.y > 1 && t.x <= -12 && t.x >= -20));
  assertEquals([...paths].filter((k) => !tiles.has(k)).length <= plan.drop.length, true);
  assert([...tiles].filter((k) => wide(tiles, tileOf(k))).length / tiles.size > 0.97);
  assert(plan.streets.some((s) => s.a > 0 && s.a < plan.old && s.b >= plan.old));
});

Deno.test("a town hall on a land nobody has seen: no street, and no failure", () => {
  const plan = planStreets(askOf({ ground: { free: (x, y) => x > 40 && y > 40, level: () => 0 } }));
  assertEquals([plan.streets, plan.place], [[], []]);
});
