/** The walk of the mayor (../cityMayor/day/way.ts) on bare made ground: paths, buildings, water. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { walk } from "../cityMayor/day/walk.ts";
import { walkWay } from "../cityMayor/day/way.ts";
import type { MayorState } from "../cityMayor/types.ts";
import type { Ctx } from "../ctx.ts";
import type { GameState, Placed, Point, WorldView } from "../types.ts";
import { rules } from "./cityMayor.ts";

const line = (x0: number, x1: number, y: number): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => Array.from({ length: y1 - y0 + 1 }, (_, j) => line(x0, x1, y0 + j)).flat();
const house = (id: number, cells: Point[]): Placed => ({ id, build: "totem", x: cells[0].x, y: cells[0].y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null }) as unknown as Placed;
const game = (paths: Point[], placed: Placed[] = [], view?: WorldView): Ctx =>
  ({ s: { paths: Object.fromEntries(paths.map((p) => [`${p.x},${p.y}`, "earth"])), placed, harvested: {} } as unknown as GameState, rules, events: [], view });

/** The tiles walked over, one sample each fifth of a tile. */
function tiles(from: Point, way: readonly Point[]): Point[] {
  return way.flatMap((b, i) => {
    const a = i ? way[i - 1] : from, n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 5) || 1;
    return Array.from({ length: n + 1 }, (_, k) => ({ x: Math.round(a.x + (b.x - a.x) * k / n), y: Math.round(a.y + (b.y - a.y) * k / n) }));
  });
}
const onPath = (c: Ctx, from: Point, way: readonly Point[]) => {
  const t = tiles(from, way);
  return t.filter((p) => c.s.paths[`${p.x},${p.y}`]).length / t.length;
};
const into = (from: Point, way: readonly Point[], cells: Point[]) => tiles(from, way).some((p) => cells.some((q) => q.x === p.x && q.y === p.y));

Deno.test("walk: a goal far from any path is left for at the nearest tile of the path", () => {
  const c = game(line(0, 30, 0)), from = { x: 0, y: 0 }, to = { x: 25, y: 12 }, way = walkWay(c, from, to);
  assertEquals(way.at(-1), to);
  const left = way.findLast((p) => c.s.paths[`${p.x},${p.y}`])!;
  assert(left.x >= 18 && onPath(c, from, way) > 0.55, JSON.stringify(left));
});

Deno.test("walk: from off the paths he joins them, and from off to off too", () => {
  const c = game(line(0, 40, 0));
  assert(onPath(c, { x: 2, y: 7 }, walkWay(c, { x: 2, y: 7 }, { x: 38, y: 0 })) > 0.6);
  assert(onPath(c, { x: 2, y: 7 }, walkWay(c, { x: 2, y: 7 }, { x: 38, y: -7 })) > 0.5);
});

Deno.test("walk: a piece of path that leads nowhere is not taken; without paths he walks all the same", () => {
  const c = game([...line(0, 30, 6), ...rect(-8, -6, -6, -6)]), from = { x: 0, y: 0 }, way = walkWay(c, from, { x: 30, y: 0 });
  assert(way.every((p) => p.x > -2), JSON.stringify(way));
  assert(onPath(c, from, way) > 0.5);
  assertEquals(walkWay(game([]), from, { x: 12, y: 0 }).at(-1), { x: 12, y: 0 });
});

Deno.test("walk: no long tour for a goal a few tiles away", () => {
  const c = game([...line(0, 30, 2), ...line(0, 30, 20)]), from = { x: 0, y: 0 }, way = walkWay(c, from, { x: 5, y: 0 });
  assert(tiles(from, way).every((p) => p.y <= 2 && p.x <= 6));
});

Deno.test("walk: buildings and water are gone round, his own goal is entered", () => {
  const wall = rect(8, -6, 10, 6), wet = rect(16, -8, 17, 4), home = rect(24, -1, 26, 1);
  const view: WorldView = { water: (t) => t.filter((p) => wet.some((q) => q.x === p.x && q.y === p.y)) };
  const c = game([], [house(1, wall), house(2, home)], view), from = { x: 0, y: 0 }, way = walkWay(c, from, { x: 25, y: 0 });
  assert(!into(from, way, wall) && !into(from, way, wet), JSON.stringify(way));
  assertEquals(way.at(-1), { x: 25, y: 0 });
});

Deno.test("walk: a goal shut in by water is still reached", () => {
  const ring = rect(9, -1, 11, 1).filter((p) => p.x !== 10 || p.y !== 0);
  const view: WorldView = { water: (t) => t.filter((p) => ring.some((q) => q.x === p.x && q.y === p.y)) };
  assertEquals(walkWay(game([], [], view), { x: 0, y: 0 }, { x: 10, y: 0 }).at(-1), { x: 10, y: 0 });
});

Deno.test("walk: a building put up on his way is gone round", () => {
  const c = game([]), from = { x: 0, y: 0 }, wall = rect(9, -4, 11, 4);
  const m = { at: from, route: walkWay(c, from, { x: 20, y: 0 }) } as unknown as MayorState;
  const now: Ctx = { ...game([], [house(1, wall)]), speed: 1 };
  const passed: Point[] = [from];
  for (let i = 0; i < 2000 && !walk(now, m, 0.1); i++) passed.push(m.at!);
  assertEquals(m.at, { x: 20, y: 0 });
  assert(!into(from, passed, wall));
});

Deno.test("walk: the same ground and ends, the same way", () => {
  const c = game(line(0, 20, 3), [house(1, rect(6, -3, 8, 1))]);
  assertEquals(walkWay(c, { x: 0, y: -2 }, { x: 22, y: -5 }), walkWay(game(line(0, 20, 3), [house(1, rect(6, -3, 8, 1))]), { x: 0, y: -2 }, { x: 22, y: -5 }));
});

Deno.test("walk: along a slanting path he goes straight, no stairs, and never leaves it for a shorter cut", () => {
  // a street two tiles wide, two across for one down; then a narrow one in stairs, over water
  const wide = Array.from({ length: 40 }, (_, i) => [{ x: i, y: i >> 1 }, { x: i, y: (i >> 1) + 1 }]).flat(), c = game(wide);
  const way = walkWay(c, { x: 0, y: 0 }, { x: 39, y: 20 });
  assert(way.length <= 4 && onPath(c, { x: 0, y: 0 }, way) > 0.95, JSON.stringify(way));
  const bridge = Array.from({ length: 20 }, (_, i) => [{ x: i, y: i }, { x: i + 1, y: i }]).flat(), set = new Set(bridge.map((p) => `${p.x},${p.y}`));
  const sea = game(bridge, [], { water: (t) => t.filter((p) => !set.has(`${p.x},${p.y}`)) }), over = walkWay(sea, { x: 0, y: 0 }, { x: 20, y: 19 });
  assert(over.length <= 4 && onPath(sea, { x: 0, y: 0 }, over) > 0.95, JSON.stringify(over));
  const bend = game([...line(0, 20, 0), ...rect(20, 0, 20, 20)]), turn = walkWay(bend, { x: 0, y: 0 }, { x: 20, y: 20 });
  assert(onPath(bend, { x: 0, y: 0 }, turn) > 0.9, JSON.stringify(turn));
});
