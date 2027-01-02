import { assert, assertEquals } from "@std/assert";
import { gradeLandOf, gradeLine } from "../land/grade.ts";
import { routeHill } from "../streets/hillRoute.ts";
import { streetTiles } from "../streets/route.ts";
import { add, count } from "../goods/inventory.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameEvent, GameState, Point, WorldView } from "../types.ts";
import { R } from "./hameau.ts";
import { PATH_STEP } from "../land/gradeTypes.ts";

/** A hill three levels high across the way. */
const level = (x: number, _y: number) => x < 6 ? 0 : x < 14 ? 3 : 0;
const ground = { level, water: () => false };
const view: WorldView = {
  grade: (kind, tiles, s, o) => gradeLine(kind, tiles, gradeLandOf(s, ground), o),
  growLand: (s) => ({ water: ground.water, level: (x, y) => s.earth?.[`${x},${y}`] ?? level(x, y) }),
};
const line: Point[] = Array.from({ length: 20 }, (_, x) => ({ x, y: 0 }));

function game(wood = 40): GameState {
  const s = newGame(R, { start: { x: 0, y: 3 } });
  s.inventory = add(s.inventory, R.items, "wood", wood).inv;
  return s;
}
function act(s: GameState, a: Action) {
  return reduce(s, a, R, view);
}
function work(s: GameState, seconds = 30): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds && s.roadWorks; t += 0.2) {
    const r = act(s, { type: "tick", dt: 0.2 });
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}
const road: Action = { type: "road", tiles: line, kind: "planks", flat: true };

Deno.test("a road is laid tile after tile, then is as one laid by hand, at the same price", () => {
  const hand = act(game(), { type: "path", tiles: line, on: true, kind: "planks" }).state;
  const ordered = act(game(), road);
  assertEquals(ordered.events.filter((e) => e.type === "refused"), []);
  assertEquals([Object.keys(ordered.state.paths).length, count(ordered.state.inventory, "wood")], [0, 40]);
  const early = work(ordered.state, 1).state;
  const n = Object.keys(early.paths).length;
  assert(n > 0 && n < line.length, `${n} tiles after a second`);
  const done = work(early);
  assertEquals(done.state.roadWorks, undefined);
  assertEquals(done.state.paths, hand.paths);
  assertEquals(count(done.state.inventory, "wood"), count(hand.inventory, "wood"));
  assertEquals(done.events.filter((e) => e.type === "roadDone").length, 1);
  // the slope along the road is one a path takes
  const at = (x: number) => done.state.earth?.[`${x},0`] ?? level(x, 0);
  assert(line.slice(1).every(({ x }) => Math.abs(at(x) - at(x - 1)) <= PATH_STEP));
});

Deno.test("two tiles wide", () => {
  const r = act(game(80), { ...road, width: 2 });
  const done = work(r.state).state;
  assertEquals(Object.keys(done.paths).length, 42);
  assertEquals(count(done.inventory, "wood"), 80 - 42);
});

Deno.test("in a big city the road is laid whole, once its ground has settled", () => {
  let s = game(), times = 0;
  s.paths = Object.fromEntries(Array.from({ length: 5100 }, (_, i) => [`${i % 100},${50 + Math.floor(i / 100)}`, true as const]));
  s = act(s, road).state;
  for (let i = 0; i < 120 && s.roadWorks; i++) {
    const was = Object.keys(s.paths).length;
    s = act(s, { type: "tick", dt: 0.25 }).state;
    if (Object.keys(s.paths).length !== was) times++;
  }
  assertEquals([times, line.every((t) => !!s.paths[`${t.x},${t.y}`]), s.roadWorks], [1, true, undefined]);
});

Deno.test("a tile built over meanwhile is passed over, the rest is laid; a stop keeps what is done", () => {
  let s = act(game(), road).state;
  s.placed.push({ id: 999, build: "granary", x: 10, y: 0, r: 0, cells: [{ x: 10, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  const done = work(s);
  assertEquals(Object.keys(done.state.paths).length, line.length - 1);
  assertEquals(done.events.filter((e) => e.type === "roadRefused").length, 1);
  const end = done.events.find((e) => e.type === "roadDone");
  assert(end?.type === "roadDone" && end.refused === 1 && end.text);

  s = work(act(game(), road).state, 1).state;
  const laid = Object.keys(s.paths).length, stopped = act(s, { type: "roadCancel", id: s.roadWorks!.list[0].id }).state;
  assertEquals([stopped.roadWorks, Object.keys(stopped.paths).length, count(stopped.inventory, "wood")], [undefined, laid, 40 - laid]);
});

Deno.test("a save in the middle goes on where it was", () => {
  const half = work(act(game(), road).state, 1).state;
  const read = parse(serialize(half)).state!;
  assertEquals(read.roadWorks, half.roadWorks);
  assertEquals(work(read).state.paths, work(half).state.paths);
});

Deno.test("refused as by hand: not enough wood, nothing ordered", () => {
  const r = act(game(3), road);
  assertEquals(r.events.map((e) => e.type), ["refused"]);
  assertEquals(r.state.roadWorks, undefined);
});

Deno.test("taken back half way: the tiles come off, the ground is as before", () => {
  const ordered = act(game(), road).state, earth = ordered.roadWorks!.list[0].earth;
  const back = Array.from({ length: earth.length / 5 }, (_, i): [number, number, null] => [earth[5 * i], earth[5 * i + 1], null]);
  const half = work(ordered, 1.5).state;
  const undone = act(half, { type: "roadCancel", id: half.roadWorks!.list[0].id, back: { tiles: line, earth: back } }).state;
  assertEquals([undone.roadWorks, undone.paths, undone.earth], [undefined, {}, {}]);
});

// ---------- the relief of the works, two tiles wide ----------

type Heights = (x: number, y: number) => number;
/** Orders a road two tiles wide on a land of its own, lays it all, and gives the levels after. */
function lay(height: Heights, line: Point[]) {
  const land = { level: height, water: () => false };
  const own: WorldView = {
    grade: (kind, tiles, s, o) => gradeLine(kind, tiles, gradeLandOf(s, land), o),
    growLand: (s) => ({ water: land.water, level: (x, y) => s.earth?.[`${x},${y}`] ?? height(x, y) }),
  };
  const start = game(400), ordered = reduce(start, { type: "road", tiles: line, width: 2, kind: "planks", flat: true }, R, own).state;
  let s = ordered;
  for (let i = 0; i < 400 && s.roadWorks; i++) s = reduce(s, { type: "tick", dt: 0.2 }, R, own).state;
  const moved = Object.keys(s.earth ?? {}).map((k) => k.split(",").map(Number));
  return { s, ordered, own, moved, at: (x: number, y: number) => s.earth?.[`${x},${y}`] ?? height(x, y), laid: Object.keys(s.paths) };
}
const east = (n: number, y = 0): Point[] => Array.from({ length: n }, (_, x) => ({ x, y }));
const distance = (laid: string[], x: number, y: number) => Math.min(...laid.map((k) => k.split(",").map(Number)).map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y))));

Deno.test("a regular hillside: a narrow earthwork, the climbs across the whole width, no pillar nor hole, undone exactly", () => {
  const height: Heights = (x, y) => Math.floor(x / 3) + Math.floor(y / 2);
  const line = east(18), r = lay(height, line);
  assertEquals(r.laid.length, 38);
  for (const [x, y] of r.moved) assert(distance(r.laid, x, y) <= 2, `${x},${y}`);
  for (let x = 0; x < 19; x++) {
    assertEquals(r.at(x, 0), r.at(x, 1), `two lanes at ${x}`);
    if (x) assert(Math.abs(r.at(x, 0) - r.at(x - 1, 0)) <= 1, `step at ${x}`);
  }
  for (const [x, y] of r.moved) {
    const beside = [r.at(x + 1, y), r.at(x - 1, y), r.at(x, y + 1), r.at(x, y - 1)];
    assert(r.at(x, y) <= Math.max(...beside) && r.at(x, y) >= Math.min(...beside), `alone at ${x},${y}`);
  }
  const back = r.ordered.roadWorks!.list[0].earth;
  const earth = Array.from({ length: back.length / 5 }, (_, i): [number, number, null] => [back[5 * i], back[5 * i + 1], null]);
  const tiles = r.laid.map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) }));
  const undone = reduce(r.s, { type: "roadCancel", id: 0, back: { tiles, earth } }, R, r.own).state;
  assertEquals([undone.paths, undone.earth], [{}, {}]);
});

Deno.test("no climb in a bend nor in a diagonal, and no thin spot", () => {
  const diagonal = Array.from({ length: 8 }, (_, i) => i).flatMap((i) => [{ x: 7 + i, y: i }, { x: 8 + i, y: i + 1 }]);
  const line = [...east(7), ...diagonal, ...Array.from({ length: 7 }, (_, i) => ({ x: 16 + i, y: 8 }))];
  const r = lay((x) => Math.floor(x / 4), line);
  // every tile of the road is in a square of two by two of it
  const laid = new Set(r.laid);
  for (const k of laid) {
    const [x, y] = k.split(",").map(Number);
    assert([[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([c, d]) => laid.has(`${x + a + c},${y + b + d}`))), `thin at ${k}`);
  }
  // the levels change only between columns of a straight run
  for (let i = 8; i < 15; i++) assertEquals(r.at(7 + i - 7, i - 7), r.at(7, 0), `diagonal at ${i}`);
});

Deno.test("a flat stretch with a small bump is one level", () => {
  const r = lay((x) => x === 8 || x === 9 ? 1 : 0, east(20));
  for (const k of r.laid) {
    const [x, y] = k.split(",").map(Number);
    assertEquals(r.at(x, y), 0, k);
  }
});

// ---------- clean climbs, and what is already there ----------

const open = (held: (x: number, y: number) => boolean = () => false, shut: (x: number, y: number) => boolean = () => false, height: Heights = () => 0) => ({ level: height, free: (x: number, y: number) => !shut(x, y), held });

Deno.test("up a steep hill: the climbs are straight and across the whole width, never in a bend, and little earth moves", () => {
  // one level a tile: straight up it cannot be, the road slants
  const height: Heights = (x, y) => Math.max(0, Math.min(6, x - 8 + Math.floor(y / 6)));
  const line = routeHill({ x: 0, y: 0 }, { x: 22, y: 4 }, open(undefined, undefined, height))!;
  assert(line);
  const r = lay(height, line);
  assertEquals(r.ordered.roadWorks?.list.length, 1);
  const road = new Set(r.laid);
  for (const k of road) {
    const [x, y] = k.split(",").map(Number);
    for (const [a, b] of [[x + 1, y], [x, y + 1]]) if (road.has(`${a},${b}`)) assert(Math.abs(r.at(a, b) - r.at(x, y)) <= 1, `step at ${a},${b}`);
  }
  // a square of two by two of the line is flat, or two flat rows one level apart
  for (const c of line) {
    const [a, b, d, e] = [r.at(c.x, c.y), r.at(c.x + 1, c.y), r.at(c.x, c.y + 1), r.at(c.x + 1, c.y + 1)];
    assert((a === b && d === e) || (a === d && b === e), `twisted at ${c.x},${c.y}`);
  }
  assert(r.moved.length < r.laid.length, `${r.moved.length} tiles moved`);
});

Deno.test("a building and a way beside are not moved, nor one tile around them; a clean road goes round", () => {
  const height: Heights = (x, y) => x >= 9 && x < 13 && y < 3 ? 1 : 0;
  const house = { id: 999, build: "granary", x: 10, y: 3, r: 0, cells: [{ x: 10, y: 3 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
  const way = [{ x: 4, y: -2 }, { x: 4, y: -3 }];
  const near = (x: number, y: number) => [house.cells[0], ...way].some((c) => Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1);
  const line = routeHill({ x: 0, y: 1 }, { x: 20, y: 1 }, open(near, (x, y) => x === 10 && y === 3, height))!;
  const s = game(400);
  s.placed.push(house);
  for (const t of way) s.paths[`${t.x},${t.y}`] = "earth";
  const land = { level: height, water: () => false };
  const own: WorldView = { grade: (kind, tiles, st, o) => gradeLine(kind, tiles, gradeLandOf(st, land), o) };
  let now = reduce(s, { type: "road", tiles: line, width: 2, kind: "planks", flat: true }, R, own).state;
  for (let i = 0; i < 400 && now.roadWorks; i++) now = reduce(now, { type: "tick", dt: 0.2 }, R, own).state;
  assertEquals(Object.keys(now.paths).length, way.length + streetTiles(line).length);
  for (const k of Object.keys(now.earth ?? {})) assert(!near(...k.split(",").map(Number) as [number, number]), `moved ${k}`);
});

Deno.test("a deposit beside the road: the ground under it is flattened, no way is laid on it", () => {
  const height: Heights = (x, y) => x >= 7 && x <= 9 && y >= 1 ? 4 : 0;
  const land = { level: height, water: () => false };
  const own: WorldView = { grade: (kind, tiles, s, o) => gradeLine(kind, tiles, gradeLandOf(s, land), o), amount: (x, y) => x === 8 && y === 2 ? 50 : undefined };
  const order = (line: Point[]) => reduce(game(400), { type: "road", tiles: line, width: 2, kind: "planks", flat: true }, R, own);
  let now = order(east(18)).state;
  for (let i = 0; i < 400 && now.roadWorks; i++) now = reduce(now, { type: "tick", dt: 0.2 }, R, own).state;
  assert(now.earth?.["8,2"] !== undefined && now.earth["8,2"] < 4);
  assertEquals([now.paths["8,2"], own.amount!(8, 2)], [undefined, 50]);
  // across it: refused, nothing laid
  const over = order(east(18, 2));
  assertEquals([over.events.map((e) => e.type), over.state.roadWorks], [["refused"], undefined]);
});
