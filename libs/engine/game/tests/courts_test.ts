/** The courts of the growing buildings as ways: who crosses them, what they serve, and what happens when they change. */
import { assert, assertEquals } from "@std/assert";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { tileLayer } from "../../generator/building/config/model.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { layoutOf } from "../../generator/building/grow/layout.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { courtOf, isWayTile, openOf } from "../people/courts.ts";
import { courtsChanged } from "../people/detour.ts";
import type { GrowCell } from "../growing/types.ts";
import { newGraphIndex, route, routeSpan } from "../roads/graph.ts";
import { joinTiles } from "../sites/placeAdvice.ts";
import { parse, serialize } from "../saves/save.ts";
import { loadFactor } from "../roads/traffic.ts";
import { walk } from "../people/walking.ts";
import type { Citizen, GameState, Placed, Point, WorldView } from "../types.ts";
import { act, game, refused, rules } from "./helpers.ts";

const hut = (id: number, x: number, y: number): Placed => ({ id, build: "hut", x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
/** A grown building drawn as text: "." court, "#" a house, "=" a fence, "," a bush. Its first corner at (x, y). */
function yard(id: number, x: number, y: number, rows: string[], level = 0): Placed {
  const names = ["YardIn", "HouseWall", "FenceWall", "Prop"], grown: GrowCell[] = [];
  rows.forEach((row, j) => [...row].forEach((c, i) => c !== " " && grown.push([i, j, ".#=,".indexOf(c), 0, 0])));
  return { ...hut(id, x, y), cells: grown.map(([i, j]) => ({ x: x + i, y: y + j })), grow: { seed: 1, level, names, grown, closed: [], done: [] } };
}
const line = (x0: number, x1: number, y: number): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const camp = (placed: Placed[], tiles: Point[]): GameState => ({ ...game(), placed, nextId: 90, paths: Object.fromEntries(tiles.map((t) => [`${t.x},${t.y}`, "earth" as const])) });
const keys = (r: Point[] | null) => r!.map((p) => `${p.x},${p.y}`);

// hut 1 at (0,0), hut 2 at (10,0): a path on each side of a building of five by three, and a long way round
const west = line(1, 2, 0), east = line(8, 9, 0), round = [...line(1, 9, -6), ...[1, 9].flatMap((x) => [-5, -4, -3, -2, -1].map((y) => ({ x, y })))];
const between = (rows: string[], more: Point[] = round, level = 0) => camp([hut(1, 0, 0), hut(2, 10, 0), yard(3, 3, -1, rows, level)], [...west, ...east, ...more]);
const OPEN = ["#####", ".....", "#####"], CUT = ["#####", "..#..", "#####"];

/** What the sites about a court grow here. */
const SITES: Record<string, string[]> = {
  grow_home1: ["hut", "patch", "thing1"], grow_home2: ["cabin2", "lodge2", "hall2", "garden2", "thing2"], grow_home3: ["wing3", "gate3", "house3", "turret3", "thing3"], grow_home4: ["town4", "gate4", "step4", "cafe4", "thing4"],
  grow_research1: ["elder"], grow_research2: ["long"], grow_research3: ["script"], grow_research4: ["wing"],
  grow_craft4: ["hall4", "paper4", "mill4", "canteen4", "forge3", "thing4"],
  grow_craft5: ["hall5", "foundry5", "gate5", "draw5", "thing5"], grow_home5: ["block5", "brick5", "gate5", "cafe5", "thing5"],
  grow_craft6: ["hall6", "dynamo6", "gate6", "crystal6", "thing6"], grow_home6: ["ring6", "wave6", "gate6", "pods6", "thing6"],
  grow_research5: ["study5", "press5", "gate5", "lab6", "gadget6"], grow_store5: ["dock5", "cellar5", "gate5", "rack6", "gadget6"],
};

Deno.test("courts: the names tell the ways, for every growing building there is", () => {
  let seen = 0;
  for (const [id, raw] of Object.entries(BUILDINGS)) {
    if (!id.startsWith("grow_")) continue;
    const cfg = normalizeConfig(structuredClone(raw));
    for (const t of [...cfg.startTileOptions, ...cfg.listFaceKey]) {
      const layer = tileLayer(t);
      assertEquals(isWayTile(t.name!), ["FP", "path"].includes(layer) || layer.startsWith("gallery") || t.name === "FenceGate", `${id}: ${t.name} (${layer})`);
    }
    for (const seed of [1, 2]) {
      // the sites about a court (homes, research) have no yard: a row of houses, with a passage in it from age 3 on
      const site = id in SITES, units = (SITES[id] ?? ["FP"]).map((target) => ({ target, bias: "radial" as const, targetFirst: true, steps: site ? 1 : 2 }));
      const a = grow(cfg, { config: id, seed, units, blocked: [], reach: site ? 20 : 10 });
      if (!a.ok) { assert(!site, `${id} ${seed}: ${a.why}`); continue; }
      if (site) assert(courtOf({ ...hut(1, 0, 0), cells: a.grown.concat(a.closed).map(([x, y]) => ({ x, y })), grow: { seed, level: 0, names: a.names, grown: a.grown, closed: a.closed, done: [] } }).size >= 8, id);
      const cells = [...new Set([...a.grown, ...a.closed].map((c) => `${c[0]},${c[1]}`))].map((k) => k.split(",").map(Number)).map(([x, y]) => ({ x, y }));
      const p = { ...hut(1, 0, 0), cells, grow: { seed, level: 0, names: a.names, grown: a.grown, closed: a.closed, done: [] } };
      // the free cells of the rules are those of the pictures
      const solid = new Set(layoutOf(cfg, a.names, a.grown, a.closed).filter((t) => !t.walk).map((t) => `${t.x},${t.y}`));
      assertEquals([...openOf(p)!].sort(), cells.map((c) => `${c.x},${c.y}`).filter((k) => !solid.has(k)).sort(), `${id} ${seed}`);
      for (const k of courtOf(p)) assert(!solid.has(k), `${id} ${seed}: ${k}`);
      seen++;
    }
  }
  assert(seen > 10, `${seen}`);
});

Deno.test("courts: a court is crossed when it is shorter, its walls never", () => {
  const way = keys(route(between(OPEN), 1, 2));
  for (const x of [3, 4, 5, 6, 7]) assert(way.includes(`${x},0`), way.join(" "));
  assertEquals(way.length, 11);
  // cut by a house, by a fence, by a bush: they go round
  for (const c of ["#", "=", ","]) {
    const s = between([OPEN[0], `..${c}..`, OPEN[2]]), long = keys(route(s, 1, 2));
    assert(long.includes("5,-6") && !long.some((k) => ["3,0", "5,0"].includes(k)), long.join(" "));
  }
  assertEquals(route(between(CUT, []), 1, 2), null);
  // two walls corner to corner are not squeezed between
  assertEquals(route(between(["#####", "..#..", "##.##"], []), 1, 2), null);
});

Deno.test("courts: walked as plain earth, a good road round wins", () => {
  const s = between(OPEN, [...line(2, 8, 2), { x: 2, y: 1 }, { x: 8, y: 1 }]);
  assert(keys(route(s, 1, 2, rules)).includes("5,0"));
  for (const k of Object.keys(s.paths)) s.paths[k] = "stone";
  assert(keys(route({ ...s, paths: { ...s.paths } }, 1, 2, rules)).includes("5,2"));
});

Deno.test("courts: a building beside a court is served by it, and so is one that only a court links", () => {
  // hut 4 touches the court on its far side, no path near it
  const s = camp([hut(1, 0, 0), yard(3, 3, -1, ["###", "...", "#.#"]), hut(4, 4, 2)], west);
  assert(route(s, 1, 4) && route(s, 4, 1) && route(s, 3, 4) && route(s, 4, 3));
  assert(routeSpan(s, 1, 4)! < 7);
  assertEquals(joinTiles(s, rules, 4, () => true), [], "no path is laid for it");
  // the building itself is served by the paths that touch it, as before
  assertEquals(keys(route(s, 1, 3)).slice(0, 3), ["0,0", "1,0", "2,0"]);
});

Deno.test("courts: one level is climbed, a higher wall of earth is not", () => {
  const land = (z: number): WorldView => ({ growLand: () => ({ level: () => z, water: () => false }) });
  const at = (path: number, court: number) => route(between(OPEN, [], court), 1, 2, rules, land(path)) !== null;
  assertEquals([at(0, 0), at(0, 1), at(1, 0), at(2, 0), at(0, 2), at(3, 0)], [true, true, true, true, false, false]);
});

Deno.test("courts: the same ways with the land and without it, asked twice, and after a save", () => {
  const s = between(OPEN), flat: WorldView = { growLand: () => ({ level: () => 0, water: () => false }) }, way = route(s, 1, 2);
  assertEquals(route(s, 1, 2, rules, flat), way);
  assertEquals(route(structuredClone(s), 1, 2), way);
  // nothing new is written: a save of before has all that is needed
  const old = parse(serialize(s)).state!;
  assertEquals(route(old, 1, 2), way);
  assertEquals(act(old, { type: "tick", dt: 0.25 }).events.filter((e) => e.type === "refused"), []);
});

Deno.test("courts: a carrier on its way goes round the wall that grew, and arrives", () => {
  const s = between(OPEN), way = route(s, 1, 2)!, z = { id: 9, home: 1, x: 2, y: 0, phase: "home", route: way, leg: 3, timer: 0, job: null, depot: null, carry: null } as unknown as Citizen;
  s.citizens = [z];
  const p = s.placed[2], wall = yard(3, 3, -1, CUT), c = { s, rules, events: [] };
  p.grow = wall.grow;
  courtsChanged(c, p);
  assert(keys(z.route).includes("5,-6"), keys(z.route).join(" "));
  const walls = new Set(p.cells.map((k) => `${k.x},${k.y}`).filter((k) => !openOf(p)!.has(k)));
  let n = 0;
  for (; n < 2000 && !walk(c, z, 0.05); n++) assert(!walls.has(`${Math.round(z.x)},${Math.round(z.y)}`), `in a wall at ${z.x},${z.y}`);
  assertEquals([z.x, z.y, n < 2000], [10, 0, true]);
  // with no other way it goes on straight: never stuck
  const t = between(OPEN, []), y = { ...z, x: 2, y: 0, route: route(t, 1, 2)!, leg: 3 }, before = y.route;
  t.citizens = [y], t.placed[2].grow = wall.grow;
  courtsChanged({ s: t, rules, events: [] }, t.placed[2]);
  assertEquals(y.route, before);
});

Deno.test("courts: who has no route, an empty one or a finished one is left alone when a building changes", () => {
  const s = between(CUT), done = route(between(OPEN), 1, 2)!;
  const ways = [{}, { route: [] }, { route: [], leg: 0 }, { route: done, leg: done.length }];
  s.citizens = ways.map((w, i) => ({ id: 20 + i, home: 1, x: 0, y: 0, job: null, ...w })) as unknown as Citizen[];
  s.robots = structuredClone(s.citizens);
  const before = structuredClone([s.citizens, s.robots]);
  courtsChanged({ s, rules, events: [] }, s.placed[2]);
  assertEquals([s.citizens, s.robots], before);
  s.robots = undefined;
  courtsChanged({ s, rules, events: [] }, s.placed[2]);
});

Deno.test("courts: a building taken down or moved is no way any more, for the routes kept too", () => {
  const s = between(OPEN), kept = newGraphIndex(), ask = (g: GameState) => keys(route(g, 1, 2, rules, undefined, kept));
  assert(ask(s).includes("5,0"));
  const r = act(s, { type: "dismantle", id: 3, remote: true });
  assertEquals([refused(r.events), r.state.placed.length], [undefined, 2]);
  assert(ask(r.state).includes("5,-6"));
  const moved = structuredClone(s), p = moved.placed[2];
  p.y += 20, p.cells = p.cells.map((c) => ({ x: c.x, y: c.y + 20 }));
  assert(ask(moved).includes("5,-6"));
});

Deno.test("courts: a trip by rail keeps its load up to the court of the building; a court crossed on the way does not carry it", () => {
  const r = structuredClone(rules);
  r.settings.pathKinds.rail.load = 4;
  const s = { ...game(), paths: { "0,0": "rail" as const, "1,0": "rail" as const, "3,0": "rail" as const } };
  const at = (...xs: number[]) => loadFactor(s, r, xs.map((x) => ({ x, y: 0 })));
  assertEquals([at(-2, -1, 0, 1, 2), at(0, 1, 2, 3)], [4, 1]);
});

Deno.test("courts: the squares of ages 5 and 6 are walked all round what stands in their middle", () => {
  for (const court of ["Turntable", "Plaza", "Loop", "Lagoon", "Orrery", "Depot"]) {
    const open = Array.from({ length: 25 }, (_, i) => i).filter((i) => isWayTile(`${court}Lone${i}`));
    assertEquals(open, Array.from({ length: 25 }, (_, i) => i).filter((i) => i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19), court);
  }
});
