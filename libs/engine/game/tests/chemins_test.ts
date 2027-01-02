/** The three kinds of path: speed, cost, refund, the fastest way, and the diagonals. */
import { assert, assertEquals } from "jsr:@std/assert";
import { route } from "../roads/graph.ts";
import { pathBill } from "../roads/roads.ts";
import { parse } from "../saves/save.ts";
import { STATE_VERSION } from "../state.ts";
import { walk } from "../people/walking.ts";
import type { Citizen, GameState, Point, WorldView } from "../types.ts";
import { act, game, give, rules } from "./helpers.ts";

const hut = (id: number, x: number, y: number) => ({ id, build: "hut", x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
const camp = (at: Point[]): GameState => ({ ...game(), placed: at.map((p, i) => hut(i + 1, p.x, p.y)), nextId: at.length + 1 });
const line = (x0: number, x1: number, y: number): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const lay = (s: GameState, tiles: Point[], kind?: "earth" | "planks" | "stone") => act(s, { type: "path", tiles, on: true, kind }).state;
const tilesOf = (r: Point[] | null) => r!.slice(1, -1).map((p) => `${p.x},${p.y}`);

Deno.test("a diagonal is shorter than the L", () => {
  const diagonal = [{ x: 1, y: 0 }, { x: 2, y: 1 }, { x: 3, y: 2 }, { x: 4, y: 3 }];
  const corner = [{ x: 2, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 }];
  const s = lay(camp([{ x: 0, y: 0 }, { x: 5, y: 4 }]), [...diagonal, ...corner]);
  assertEquals(tilesOf(route(s, 1, 2)), ["1,0", "2,1", "3,2", "4,3"]);
});

Deno.test("a corner closed by two obstacles cannot be cut", () => {
  const s = lay(camp([{ x: 0, y: 0 }, { x: 3, y: 3 }, { x: 2, y: 1 }, { x: 1, y: 2 }]), [{ x: 1, y: 1 }, { x: 2, y: 2 }]);
  assertEquals(route(s, 1, 2), null);
  // one side free: the corner passes
  assert(route({ ...s, placed: s.placed.slice(0, 3) }, 1, 2));
  // water closes a side like a building
  const water: WorldView = { water: (t) => t.filter((p) => p.x === 1 && p.y === 2) };
  assertEquals(route({ ...s, placed: s.placed.slice(0, 3) }, 1, 2, rules, water), null);
});

Deno.test("twelve cobbled tiles beat ten tiles of dirt track", () => {
  const ends = [{ x: 0, y: 0 }, { x: 11, y: 0 }];
  const short = line(1, 10, 0);
  const long = [{ x: 0, y: 1 }, ...line(0, 11, 2).slice(1, 11), { x: 11, y: 1 }];
  let s = give(camp(ends), { stone: 20 });
  s = lay(lay({ ...s, age: 3 }, short), long, "stone");
  assert(tilesOf(route(s, 1, 2, rules)).includes("5,2"));
  assertEquals(route(s, 1, 2, rules), route(structuredClone(s), 1, 2, rules)); // the same every time
});

Deno.test("planks cost wood from the bag then the reserve, and half comes back", () => {
  const tiles = line(1, 6, 0);
  const bare = camp([{ x: 0, y: 0 }]);
  assertEquals(act(bare, { type: "path", tiles, on: true, kind: "planks" }).state, bare); // refused: no wood
  const reserve = { ...hut(2, 0, 5), build: "woodpile", store: [{ id: "wood", n: 5 }] };
  let s: GameState = give({ ...bare, placed: [...bare.placed, reserve] }, { wood: 4 });
  s = lay(s, tiles); // the dirt track is free
  assertEquals(pathBill(s, rules, tiles, "planks"), { item: "wood", need: 6, have: 9, young: false });
  s = lay(s, tiles, "planks"); // improves it
  assertEquals(s.paths["1,0"], true);
  assertEquals([pathBill(s, rules, [], "planks").have, s.placed[1].store[0].n], [3, 3]);
  s = act(s, { type: "path", tiles, on: false }).state;
  assertEquals(pathBill(s, rules, [], "planks").have, 6);
});

Deno.test("an older save keeps its paths in planks, the dirt track loads as it is", () => {
  const s = lay(camp([{ x: 0, y: 0 }]), [{ x: 1, y: 0 }]);
  assertEquals(s.paths["1,0"], "earth");
  const old = { ...s, paths: { "1,0": true as const, "2,0": "earth" as const } };
  assertEquals(parse(JSON.stringify(old)).state!.paths, old.paths);
});

Deno.test("a carrier follows the diagonal", () => {
  const tiles = [{ x: 1, y: 0 }, { x: 2, y: 1 }, { x: 3, y: 2 }];
  const s = lay(camp([{ x: 0, y: 0 }, { x: 4, y: 2 }]), tiles);
  const walker = { id: 9, home: 1, x: 0, y: 0, phase: "home" as const, route: route(s, 1, 2)!, leg: 1, timer: 0, job: null, depot: null, carry: null } as Citizen;
  assertEquals(walker.route.slice(1, -1), tiles);
  // on every step it stays on the line of the two tiles it joins: it never goes round by an L
  const c = { s, rules, events: [] };
  let steps = 0;
  const seen: string[] = [];
  while (!walk(c, walker, 0.1)) {
    steps++;
    if (walker.x > 1 && walker.x < 3) assert(Math.abs(walker.y - (walker.x - 1)) < 1e-9, `${walker.x},${walker.y}`);
    seen.push(walker.x.toFixed(0));
  }
  assert(steps > 10 && seen.includes("2"));
});

Deno.test("paths: a save from before the calendar and the kinds loads in one go", () => {
  const { state, problems } = parse(JSON.stringify({ version: 3, time: 500, paths: { "1,1": true } }));
  assert(state);
  assertEquals(state.version, STATE_VERSION);
  assertEquals(state.paths["1,1"], true); // the old paths stay planks
  assert(state.clockStart !== undefined);
  assert(!problems.some((p) => p.startsWith("paths")));
});
