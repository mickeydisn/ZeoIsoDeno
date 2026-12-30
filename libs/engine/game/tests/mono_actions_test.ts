/** The monorail in the rules (mono/): stations, track, roads, signals, goods carried, demolishing, saves. */
import { assert, assertEquals } from "@std/assert";
import { count } from "../goods/inventory.ts";
import { stepMono } from "../mono/run.ts";
import { amountOf } from "../goods/piles.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import type { Ctx } from "../ctx.ts";
import type { MonoOp, MonoStep } from "../mono/types.ts";
import type { Action, BuildDef, GameState, Placed, Rules } from "../types.ts";
import { game, give, refused, rules as base } from "./helpers.ts";

const wood = (n: number) => [{ id: "wood", n }];
const R: Rules = structuredClone(base);
R.settings.mono = { needs: "mono", ground: wood(1), raised: wood(2), signal: wood(1), station: wood(10), stop: wood(5), depot: wood(8), depotAway: 3, train: wood(4), wagon: wood(2), maxWagons: 4, wagonCap: 20, loadRate: 4, speed: 3, reach: 6, perQuarter: 2 };
const quarter = (id: string, like: string, family: string) =>
  R.builds.push({ ...R.builds.find((b) => b.id === like)!, id, grows: { config: id, family, reach: 8, kinds: [] } } as unknown as BuildDef);
quarter("q_store", "woodpile", "store");
quarter("q_harvest", "woodpile", "harvest");
quarter("q_home", "hut", "home");
quarter("q_craft", "woodpile", "craft");
Object.assign(R.builds.at(-1)!, { role: "workshop", workshop: { in: wood(2), out: [{ id: "rope", n: 1 }], seconds: 5, inCap: 12, outCap: 8 } });

const placed = (id: number, build: string, x: number, store: Record<string, number> = {}): Placed => ({
  id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }, { x: x + 1, y: 0 }], age: 1, progress: 1, built: true, worker: null, supply: null, input: [],
  store: Object.entries(store).map(([id, n]) => ({ id, n })), grow: { seed: 1, level: 0, names: [""], grown: [[0, 0, 0, 0, 0]], closed: [], done: [] },
} as unknown as Placed);

function world(): GameState {
  const s = give(game(), { wood: 200 });
  s.unlocks.push("mono");
  s.placed.push(placed(901, "q_store", 0), placed(902, "q_harvest", 12, { wood: 30 }), placed(903, "q_home", 30));
  s.placed[1].conf = { keep: { wood: 12 } };
  s.nextId = 1000;
  return s;
}

const act = (s: GameState, a: Action) => reduce(s, a, R);
const mono = (s: GameState, op: MonoOp) => act(s, { type: "mono", ...op } as Action);
const ok = (s: GameState, a: Action) => {
  const r = act(s, a);
  assertEquals(refused(r.events), undefined);
  return r.state;
};
const does = (s: GameState, op: MonoOp) => ok(s, { type: "mono", ...op } as Action);
const no = (s: GameState, op: MonoOp) => refused(mono(s, op).events)?.reason;
const bag = (s: GameState) => count(s.inventory, "wood");

const stations = (s: GameState) => does(does(s, { op: "station", of: 901, x: 0, y: 4, turn: 0 }), { op: "station", of: 902, x: 12, y: 4, turn: 0 });
const between: MonoStep[] = [
  { key: "2,4", tile: { h: 3, links: 5, station: 1 } },
  ...Array.from({ length: 9 }, (_, i) => ({ key: `${i + 3},4`, tile: { h: 3, links: 5 } })),
  { key: "12,4", tile: { h: 3, links: 5, station: 2 } },
];
const linked = (s = world()) => does(stations(s), { op: "track", steps: between });
/** A line that climbs from the ground: (0,20) flat, three climbs, (4,20) up. */
const climb: MonoStep[] = [
  { key: "0,20", tile: { h: 0, links: 1 } },
  ...[0, 1, 2].map((h) => ({ key: `${h + 1},20`, tile: { h, links: 5, up: 0 as const } })),
  { key: "4,20", tile: { h: 3, links: 4 } },
];
const road = (s: GameState, tiles: [number, number][]) => act(s, { type: "path", tiles: tiles.map(([x, y]) => ({ x, y })), on: true });

Deno.test("a station stands near a storage or a harvest quarter only", () => {
  const s = world();
  assertEquals(no(s, { op: "station", of: 901, x: 0, y: 20, turn: 0 }), "mono_station_far");
  assertEquals(no(s, { op: "station", of: 903, x: 30, y: 4, turn: 0 }), "mono_station_kind");
  const two = stations(s);
  assertEquals(two.mono!.stations.map((x) => x.kind), ["station", "stop"]);
  assertEquals(bag(two), 200 - 15);
});

Deno.test("a line is paid for its new tiles and erasing gives it back", () => {
  const s = linked();
  assertEquals(bag(s), 185 - 18);
  assertEquals(no(s, { op: "erase", tiles: ["2,4"] }), "mono_bad_track");
  const off = does(s, { op: "erase", tiles: ["3,4", "4,4"] });
  assertEquals([bag(off), off.mono!.track["5,4"].links], [185 - 14, 1]);
  assertEquals(no(s, { op: "track", steps: [{ key: "5,9", tile: { h: 3, links: 1 } }] }), "mono_bad_track");
  assertEquals(refused(act({ ...s, player: { x: 5, y: 6 } }, { type: "place", build: "campfire", x: 5, y: 4, r: 0, cells: [{ x: 5, y: 4 }] }).events)?.reason, "ground_taken");
});

Deno.test("a road goes under a raised line, not over a climb, and across flat ground track only", () => {
  const under = road(linked(), [[7, 3], [7, 4], [7, 5]]);
  assert(under.state.paths["7,4"]);
  const up = does(world(), { op: "track", steps: climb });
  assertEquals(refused(road(up, [[2, 20]]).events)?.reason, "path_nothing");
  const flat = does(world(), { op: "track", steps: [0, 1, 2, 3, 4, 5].map((x) => ({ key: `${x},30`, tile: { h: 0, links: x === 0 ? 1 : x === 5 ? 4 : 5 } })) });
  const across = road(flat, [[2, 29], [2, 30], [2, 31], [3, 29], [3, 30], [3, 31]]).state;
  assert(across.paths["2,30"] && across.paths["3,30"]);
  const along = road(flat, [[1, 30], [2, 30], [3, 30], [4, 30]]).state;
  assert(!along.paths["3,30"]); // three in a row would run on the line
});

Deno.test("signals stand on plain flat line, and are given back", () => {
  const s = linked();
  const set = { side: 0 as const, kind: "block" as const };
  assertEquals(no(s, { op: "signal", key: "1,4", signal: set }), "mono_in_station");
  assertEquals(no(s, { op: "signal", key: "6,4", signal: { side: 1, kind: "path" } }), "mono_signal_place");
  const one = does(s, { op: "signal", key: "6,4", signal: set });
  const turned = does(one, { op: "signal", key: "6,4", signal: { side: 2, kind: "path", both: true } });
  assertEquals([bag(turned), bag(does(turned, { op: "signal", key: "6,4", signal: null }))], [bag(s) - 1, bag(s)]);
});

/** A depot at (6, 14), its line going up to a branch of the line between the stations. */
const ramp: MonoStep[] = [
  { key: "6,12", tile: { h: 0, links: 10, station: 3 } },
  { key: "6,11", tile: { h: 0, links: 10 } },
  ...[10, 9, 8].map((y, i) => ({ key: `6,${y}`, tile: { h: i, links: 10, up: 3 as const } })),
  ...[7, 6, 5].map((y) => ({ key: `6,${y}`, tile: { h: 3, links: 10 } })),
  { key: "6,4", tile: { h: 3, links: 7 } },
];
const railed = () => does(does(linked(), { op: "depot", x: 6, y: 14, turn: 3 }), { op: "track", steps: ramp });
const run = (s: GameState, seconds: number): GameState => {
  const c: Ctx = { s: structuredClone(s), rules: R, events: [] };
  for (let i = 0; i < seconds * 4; i++) stepMono(c, 0.25);
  return c.s;
};

Deno.test("a depot stands away from the quarters, and its shut end joins nothing", () => {
  assertEquals(no(world(), { op: "depot", x: 3, y: 0, turn: 3 }), "mono_depot_near");
  const s = railed();
  assertEquals(no(s, { op: "track", steps: [{ key: "6,14", tile: { h: 0, links: 10, station: 3 } }, { key: "6,15", tile: { h: 0, links: 8 } }] }), "mono_bad_track");
});

Deno.test("a train built in the depot carries from the harvest to the storage, never below what is kept", () => {
  let s = does(railed(), { op: "newLine", orders: [{ station: 2, take: "all", drop: false, until: "done" }, { station: 1, take: "none", drop: true, until: "done" }] });
  const line = s.mono!.lines[0].id;
  s = does(s, { op: "train", depot: 3, wagons: 0, line });
  const id = s.mono!.trains[0].id;
  s = run(does(s, { op: "wagons", id, wagons: 1 }), 100);
  const [store, harvest] = [901, 902].map((n) => amountOf(s.placed.find((p) => p.id === n)!.store, "wood"));
  assertEquals([store, harvest], [18, 12]);
  assertEquals(no(s, { op: "wagons", id, wagons: 2 }), "mono_in_depot");
  assertEquals(run(does(s, { op: "home", id, home: true }), 60).mono!.trains[0].depot, 3);
  assertEquals(run(does(s, { op: "removeLine", id: line }), 60).mono!.trains[0].depot, 3);
});

Deno.test("a train brings a workshop quarter what it works with, and takes away what it makes", () => {
  const start = world();
  start.placed.push({ ...placed(904, "q_craft", 12), y: 0, store: [{ id: "rope", n: 5 }] } as Placed);
  start.placed = start.placed.filter((p) => p.id !== 902);
  start.placed.find((p) => p.id === 901)!.store = [{ id: "wood", n: 10 }];
  let s = does(does(start, { op: "station", of: 901, x: 0, y: 4, turn: 0 }), { op: "station", of: 904, x: 12, y: 4, turn: 0 });
  assertEquals(s.mono!.stations.map((x) => x.kind), ["station", "stop"]);
  s = does(does(does(s, { op: "track", steps: between }), { op: "depot", x: 6, y: 14, turn: 3 }), { op: "track", steps: ramp });
  s = does(s, { op: "newLine", orders: [{ station: 1, take: ["wood"], drop: true, until: "done" }, { station: 2, take: ["rope"], drop: true, until: "done" }] });
  s = run(does(s, { op: "train", depot: 3, wagons: 2, line: s.mono!.lines[0].id }), 200);
  const [store, craft] = [901, 904].map((n) => s.placed.find((p) => p.id === n)!);
  assertEquals([amountOf(craft.input, "wood"), amountOf(craft.store, "rope"), amountOf(store.store, "rope")], [10, 0, 5]);
});

Deno.test("a line of signals is set at once, or not at all", () => {
  const s = linked(), at = (key: string) => ({ key, signal: { side: 0 as const, kind: "path" as const } });
  assertEquals(Object.keys(does(s, { op: "signals", set: [at("4,4"), at("7,4"), at("10,4")] }).mono!.signals).length, 3);
  assertEquals(no(s, { op: "signals", set: [at("4,4"), at("1,4")] }), "mono_in_station");
});

Deno.test("a demolished quarter takes its station and the stops there", () => {
  let s = does(linked(), { op: "newLine", orders: [{ station: 1, take: "none", drop: true, until: "done" }] });
  s = ok({ ...s, player: { x: 0, y: 1 } }, { type: "dismantle", id: 901 });
  assertEquals(s.mono!.stations.map((x) => x.of), [902]);
  assertEquals([s.mono!.track["1,4"], s.mono!.lines[0].orders], [undefined, []]);
});

Deno.test("the monorail is read back from a save", () => {
  let s = does(does(railed(), { op: "newLine" }), { op: "train", depot: 3, wagons: 1 });
  s = does(s, { op: "signal", key: "8,4", signal: { side: 0, kind: "path" } });
  assertEquals(parse(serialize(s)).state!.mono, s.mono);
});
