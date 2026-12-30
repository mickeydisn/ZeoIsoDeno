/** The joints: the small way a quarter opens by itself to a path of the player that touches a side (joints.ts). */
import { assert, assertEquals } from "@std/assert";
import { courtTiles, jointTiles, openOf } from "../people/courts.ts";
import { route } from "../roads/graph.ts";
import type { GrowCell } from "../growing/types.ts";
import type { GameState, Placed, Point, WorldView } from "../types.ts";
import { game, rules } from "./helpers.ts";

/** A quarter drawn as text, its first corner at (3, -1): "." court, "," grass, "p" plants, "#" a house, "=" a fence, "f" a field. */
function quarter(rows: string[], build = "grow_home1"): Placed {
  const names = ["YardIn", "Grass", "Plants1A", "HouseWall", "FenceWall", "FieldLone0"], grown: GrowCell[] = [];
  rows.forEach((row, j) => [...row].forEach((c, i) => grown.push([i, j, ".,p#=f".indexOf(c), 0, 0])));
  return { id: 3, build, x: 3, y: -1, r: 0, cells: grown.map(([i, j]) => ({ x: 3 + i, y: -1 + j })), progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { seed: 1, level: 0, names, grown, closed: [], done: [] } } as Placed;
}
const hut = (id: number, x: number): Placed => ({ id, build: "hut", x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
const camp = (placed: Placed[], tiles: string[]): GameState => ({ ...game(), placed, nextId: 90, paths: Object.fromEntries(tiles.map((t) => [t, "earth" as const])) });
/** A path down each side of the quarter (x 2 and x 10), with its hut. */
const WEST = ["1,0", "2,-1", "2,0", "2,1"], EAST = ["10,-1", "10,0", "10,1", "11,0"];
const OPEN = [",pp#pp,", "#,,.,,#", "#p,#,p#"];
const keys = (r: Point[] | null) => r!.map((p) => `${p.x},${p.y}`);
const sorted = (s: GameState, p = s.placed.at(-1)!) => [...jointTiles(s, p)].sort();

Deno.test("joints: a path along a side opens one, over the grass, to the nearest inner way", () => {
  const s = camp([quarter(OPEN)], WEST);
  assertEquals(sorted(s), ["3,-1", "4,-1", "4,0", "5,0"]);
  assert(["3,-1", "4,-1", "4,0", "5,0"].every((k) => courtTiles(s).has(k) && openOf(s.placed[0], s)!.has(k)));
  // the same paths, the same joint; no path, none
  assertEquals(sorted(structuredClone(s)), ["3,-1", "4,-1", "4,0", "5,0"]);
  assertEquals(sorted(camp([quarter(OPEN)], [])), []);
});

Deno.test("joints: paths on two opposite sides cross the quarter, plants give way", () => {
  const s = camp([hut(1, 0), hut(2, 12), quarter([",pp#pp,", "ppp.ppp", "#p,#,p#"])], [...WEST, ...EAST]);
  const way = keys(route(s, 1, 2));
  for (const x of [3, 4, 5, 6, 7, 8, 9]) assert(way.includes(`${x},0`), way.join(" "));
  // without the joint no way at all
  assertEquals(route({ ...s, placed: s.placed.map((p) => ({ ...p, build: p.grow ? "house" : p.build })) }, 1, 2), null);
});

Deno.test("joints: a side all in walls or fences opens none", () => {
  for (const wall of ["#", "="]) assertEquals(sorted(camp([quarter([",,,#,,,", `${wall},,.,,${wall}`, ",,,#,,,"])], ["2,0", "10,0"])), []);
});

Deno.test("joints: a height step too big opens none", () => {
  const land = (z: number): WorldView => ({ growLand: () => ({ level: () => z, water: () => false }) });
  const at = (z: number) => {
    const s = camp([hut(1, 0), hut(2, 12), quarter(OPEN)], [...WEST, ...EAST]);
    return route(s, 1, 2, rules, land(z)) !== null;
  };
  assertEquals([at(0), at(2), at(3), at(-2)], [true, true, false, false]);
});

Deno.test("joints: a craft yard and a store join too", () => {
  for (const build of ["grow_craft2", "grow_stone"]) assertEquals(sorted(camp([quarter(OPEN, build)], WEST)), ["3,-1", "4,-1", "4,0", "5,0"]);
});

Deno.test("joints: a store goes round its crates and buildings, porters come through", () => {
  const s = camp([hut(1, 0), hut(2, 12), quarter([",pp#pp,", ",,=.#,,", ",,,,,,,"], "grow_store2")], [...WEST, ...EAST]);
  // the crates ("=") and the shed ("#") are on the straight line
  const tiles = sorted(s);
  assert(tiles.length > 0 && !tiles.includes("5,0") && !tiles.includes("7,0"), tiles.join(" "));
  assert(route(s, 1, 2) !== null && route(s, 2, 1) !== null);
});

Deno.test("joints: a farm joins round its fields, never over them", () => {
  const rows = (mid: string) => quarter([",,,f,,,", mid, ",,,f,,,"], "grow_farm2");
  assertEquals(sorted(camp([rows(",f,.,,,")], WEST)).includes("4,0"), false);
  assert(sorted(camp([rows(",f,.,,,")], WEST)).length > 0);
  assertEquals(sorted(camp([rows("ff,.,,,")], ["1,0", "2,0"])), []);
});
