/** A belt's route: straight across it goes under, at an angle it goes round, with no way round it goes under. */
import { assert, assertEquals } from "@std/assert";
import { planRoute, type RouteInput } from "../paths/routing.ts";

const route = (more: Partial<RouteInput>, paths: string[] = [], walls: string[] = []) =>
  planRoute({
    start: { x: 0, y: 0 }, end: { x: 6, y: 0 }, belt: true, under: 4,
    buildings: [{ id: 1, cells: walls.map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) })) }],
    hasPath: (p) => paths.includes(`${p.x},${p.y}`), reasonOf: () => null, isWater: () => false, bridge: { cost: 0, max: 9, wood: 0 }, ...more,
  });

Deno.test("belt route: dragged straight across, it goes under", () => {
  const r = route({}, ["3,0"]);
  assertEquals([r.under, r.bad], [[{ x: 3, y: 0 }], []]);
});

Deno.test("belt route: at an angle it goes round a building, not under", () => {
  const r = route({ end: { x: 6, y: 3 } }, [], ["3,0", "0,2"]);
  assertEquals([r.under, r.bad], [[], []]);
  assert(!r.all.some((t) => t.x === 3 && t.y === 0));
});

Deno.test("belt route: a road with no way round, it goes under even at an angle", () => {
  const road = Array.from({ length: 401 }, (_, i) => `3,${i - 200}`);
  const r = route({ end: { x: 6, y: 3 } }, road);
  assertEquals([r.under.length, r.bad], [1, []]);
});

Deno.test("belt route: longer than the underground, it goes round", () => {
  const r = route({}, [], ["1,0", "2,0", "3,0", "4,0", "5,0"]);
  assertEquals([r.under, r.bad], [[], []]);
});
