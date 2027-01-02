/** The arrow shown on the ground (foundry/trace.ts): short, with its shift to the side half way, as in a diagram. A flat ground made by hand. */
import { assert, assertEquals } from "@std/assert";
import { type Goal, trace as traced } from "../web/js/foundry/trace.ts";
import type { Dir, Plant } from "../web/js/foundry/types.ts";

const W = 30, at = (x: number, y: number) => y * W + x;
const ground = (houses: number[] = []): Plant => ({ grid: { x: 0, y: 0, w: W, h: W, level: new Int16Array(W * W), solid: new Uint8Array(W * W) }, machines: [], house: new Map(houses.map((c) => [c, 0])), ports: [], portAt: new Map(), tracks: [], nextId: 1, orders: [] }) as unknown as Plant;
const trace = (p: Plant, cell: number, d: Dir | undefined, goals: Goal[]) => traced(p, { cell, d, h: p.grid.level[cell], item: "x" }, goals);
/** The tiles where it turns, ends included. */
const corners = (cells: number[]) => cells.filter((c, i) => !i || i === cells.length - 1 || c - cells[i - 1] !== cells[i + 1] - c).map((c) => [c % W, Math.floor(c / W)]);
const go = (p: Plant, a: number, b: number, d?: Dir) => corners(trace(p, a, d, [{ cell: b }])!.cells);

Deno.test("straight on when it can; else the shift is half way", () => {
  assertEquals(go(ground(), at(2, 5), at(12, 5), 0), [[2, 5], [12, 5]]);
  assertEquals(go(ground(), at(2, 5), at(12, 11), 0), [[2, 5], [7, 5], [7, 11], [12, 11]]);
  assertEquals(go(ground(), at(2, 5), at(12, 11), 1), [[2, 5], [2, 8], [12, 8], [12, 11]]);
});
Deno.test("round a building, no longer than it must; never straight back", () => {
  const wall = Array.from({ length: 9 }, (_, i) => at(7, 2 + i)), p = ground(wall), cells = trace(p, at(2, 5), 0, [{ cell: at(12, 8) }])!.cells;
  assert(cells.every((c) => !wall.includes(c)));
  assertEquals(cells.length - 1, 10 + 6 + 3);
  const turnsBack = trace(ground(), at(10, 5), 0, [{ cell: at(4, 5) }])!.cells;
  assert(turnsBack[1] !== at(9, 5) && turnsBack.at(-1) === at(4, 5));
});
Deno.test("through a viaduct that is on the way, whole; it comes to an attraction the right way", () => {
  const p = ground();
  p.sections = [{ id: 1, name: "v", sign: "", color: 0, first: 0, both: true, path: Array.from({ length: 12 }, (_, i) => ({ cell: at(8 + i, 9), h: Math.min(i, 11 - i, 2), make: "belt" as const, fixed: 1 })) }];
  const got = trace(p, at(3, 7), 0, [{ cell: at(24, 8) }])!;
  assertEquals(got.taken.map(([a, b]) => [got.cells[a], got.cells[b]]), [[at(8, 9), at(19, 9)]]);
  for (let i = 1; i < got.cells.length; i++) assert([1, W].includes(Math.abs(got.cells[i] - got.cells[i - 1])), "a hole");
  const end = trace(ground(), at(20, 5), 2, [{ cell: at(10, 5), on: 0 }])!.cells;
  assert(end.at(-2) !== at(11, 5));
});
Deno.test("only what can be laid: it climbs over a track in its way from far enough, and goes into an attraction at its height", () => {
  const p = ground(), wall = Array.from({ length: W }, (_, y) => ({ cell: at(8, y), h: 0, make: "belt" as const }));
  p.tracks = [{ id: 7, from: { port: -1 }, path: wall, riders: [], stuck: "", stuckAt: 0 }];
  // (two levels to climb: not over it from the tile before)
  assert(trace(p, at(7, 5), 0, [{ cell: at(8, 5) }])!.cells.length > 2);
  const near = trace(p, at(7, 5), 0, [{ cell: at(12, 5) }])!.cells;
  assert(near.length - 1 > 5, "it takes the room to climb");
  assertEquals(go(p, at(3, 5), at(12, 5), 0), [[3, 5], [12, 5]]);
  // (over it at 2 or more, one tile is not enough to be down again)
  assertEquals(trace(p, at(3, 5), 0, [{ cell: at(9, 5), h: 0 }])?.cells.length === 7, false);
});
