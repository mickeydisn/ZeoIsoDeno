import { assert, assertEquals } from "jsr:@std/assert";
import { joinTiles, linkTiles, noPathNear } from "../sites/placeAdvice.ts";
import { route } from "../roads/graph.ts";
import type { BuildDef, GameState, Rules } from "../types.ts";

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

Deno.test("a new building joins the paths that serve another one, not a piece of path left alone", () => {
  const rules = { builds: [{ id: "hut", role: "home" }, { id: "post", role: "post" }] } as unknown as Rules;
  const at = (id: number, build: string, x: number, y: number) => ({ id, build, cells: [{ x, y }] });
  const s = { placed: [at(1, "hut", 0, 0), at(2, "post", 8, 0)], paths: { "7,0": "earth", "6,0": "earth", "2,2": "earth" } } as unknown as GameState;
  const tiles = joinTiles(s, rules, 1, () => true)!;
  assertEquals(tiles.length, 5, JSON.stringify(tiles));
  const joined = { ...s, paths: { ...s.paths, ...Object.fromEntries(tiles.map((t) => [`${t.x},${t.y}`, "earth"])) } } as GameState;
  assert(route(joined, 1, 2), "its people can walk to the post");
  assertEquals(joinTiles(joined, rules, 1, () => true), [], "nothing more to lay");
  assertEquals(joinTiles({ ...s, paths: {} }, rules, 1, () => true), null, "no path in the village yet");
});

Deno.test("a far mine is joined to the paths of the homes, not to those of another far post", () => {
  const at = (id: number, build: string, x: number) => ({ id, build, built: true, x, y: 0, cells: [{ x, y: 0 }] });
  const rules = { builds: [{ id: "hut", houses: 2 }, { id: "mine" }] } as never;
  const s = { placed: [at(1, "hut", 0), at(2, "mine", 60), at(3, "mine", 70)], paths: { "1,0": "earth", "61,0": "earth" } } as never;
  const tiles = joinTiles(s, rules, 3, () => true)!;
  assert(tiles.length > 50 && tiles.length < 80 && tiles.some((t) => t.x === 2), `${tiles?.length}`);
});
