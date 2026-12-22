import { assert, assertEquals } from "jsr:@std/assert";
import { linkTiles, noPathNear } from "../placeAdvice.ts";
import { route } from "../graph.ts";
import type { BuildDef, GameState } from "../types.ts";

const state = (paths: Record<string, string>) => ({ paths }) as unknown as GameState;
const post = { role: "post" } as BuildDef, decor = { role: "decor" } as BuildDef;

Deno.test("no path near: a warning for a building, never for decoration or with a path close by", () => {
  assert(noPathNear(state({}), post, [{ x: 0, y: 0 }]));
  assert(noPathNear(state({ "3,0": "earth" }), post, [{ x: 0, y: 0 }]));
  assert(noPathNear(state({ "1,0": "belt" }), post, [{ x: 0, y: 0 }]), "a belt is not a road");
  assert(!noPathNear(state({ "2,2": "earth" }), post, [{ x: 0, y: 0 }]));
  assert(!noPathNear(state({}), decor, [{ x: 0, y: 0 }]));
});

Deno.test("the tiles that link two buildings: the shortest way, around what is in the way, or none", () => {
  const from = [{ x: 0, y: 0 }], to = [{ x: 4, y: 0 }];
  assertEquals(linkTiles(from, to, () => true), [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }]);
  const way = linkTiles(from, to, (p) => !(p.x === 2 && p.y === 0))!;
  assert(way.length > 3 && !way.some((p) => p.x === 2 && p.y === 0));
  const s = { paths: Object.fromEntries(way.map((p) => [`${p.x},${p.y}`, "earth"])), placed: [{ id: 1, x: 0, y: 0, cells: from }, { id: 2, x: 4, y: 0, cells: to }] };
  assert(route(s as unknown as GameState, 1, 2), "the graph sees the two linked");
  assertEquals(linkTiles(from, to, () => false), null);
  assertEquals(linkTiles(from, [{ x: 90, y: 0 }], () => true), null, "too far");
});
