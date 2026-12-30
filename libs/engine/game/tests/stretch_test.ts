import { assert, assertEquals } from "jsr:@std/assert";
import { stretchAt, stretches } from "../streets/stretch.ts";
import type { GameState, PathTile } from "../types.ts";
import { count } from "../goods/inventory.ts";
import { act, game, give } from "./helpers.ts";

function map(rects: [number, number, number, number, PathTile?][]): GameState["paths"] {
  const paths: GameState["paths"] = {};
  for (const [x0, y0, x1, y1, v = "earth"] of rects) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) paths[`${x},${y}`] = v;
  }
  return paths;
}
const keys = (l: { x: number; y: number }[] | null) => new Set((l ?? []).map((t) => `${t.x},${t.y}`));

Deno.test("a two wide cross: four stretches, full width, no tile left out", () => {
  const paths = map([[0, 20, 41, 21], [20, 0, 21, 41]]), all = stretches(paths);
  assertEquals(all.length, 4);
  assertEquals(all.reduce((n, s) => n + s.length, 0), Object.keys(paths).length);
  const west = keys(stretchAt(paths, 3, 20));
  assert(west.has("0,20") && west.has("0,21") && west.has("14,21"));
  assert(!west.has("30,20") && !west.has("20,3"));
  assert(stretchAt(paths, 20, 20), "the crossing tiles go with a neighbour");
});

Deno.test("a bend and a street passing near cut nothing; rails are no road", () => {
  const paths = map([[0, 0, 30, 1], [29, 0, 30, 30], [0, 4, 20, 5], [0, 10, 20, 10, "rail"]]);
  assertEquals(stretches(paths).length, 2);
  assert(keys(stretchAt(paths, 0, 0)).has("30,30"));
  assertEquals(stretchAt(paths, 3, 10), null);
});

Deno.test("repave pays the better kind, and undoing gives the old one back", () => {
  const tiles = Array.from({ length: 10 }, (_, x) => ({ x, y: 0 }));
  const start = act({ ...give(game(), { wood: 20, stone: 20 }), age: 3 }, { type: "path", tiles, on: true, kind: "planks" }).state;
  const done = act(start, { type: "repave", tiles, kind: "stone" }).state;
  assertEquals([done.paths["4,0"], count(done.inventory, "stone"), count(done.inventory, "wood")], ["stone", 10, 15]);
  const back = act(done, { type: "repave", tiles, kind: "stone", back: tiles.map(() => "planks" as const) }).state;
  assertEquals([back.paths["4,0"], count(back.inventory, "stone"), count(back.inventory, "wood")], [true, 15, 10]);
});
