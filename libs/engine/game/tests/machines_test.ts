import { limit } from "./calibrate.ts";
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { flows } from "../goods/flows.ts";
import { nextVein } from "../goods/flowsMachines.ts";
import { jamFactor, loadFactor, wearStep } from "../roads/traffic.ts";
import { checkRules, formatRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameEvent, GameState, Placed } from "../types.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const build = (id: string, more: Record<string, unknown>) => ({ id, name: id, building: id, look: id, role: "other", age: 1, seconds: 1, cost: [], ...more });
const file = {
  ...raw,
  settings: { ...raw.settings, pathKinds: { earth: { speed: 1 }, rail: { speed: 3, load: 4 }, belt: { speed: 1 } } },
  texts: { ...raw.texts, no_power: "x", power_low: "x", upgrade_no: "x", upgrade_monument: "x", reconvert_no: "x" },
  builds: [
    ...raw.builds,
    build("saw", { role: "workshop", workshop: { in: [{ id: "wood", n: 1 }], out: [{ id: "stone", n: 1 }], seconds: 5, inCap: 10, outCap: 100 } }),
    build("shed", {}),
    build("wind", { power: { gives: 5 } }),
    build("store", { role: "depot", capacity: 1000, upgrades: ["bigstore"], cost: [{ id: "wood", n: 4 }] }),
    build("bigstore", { role: "depot", capacity: 2000, cost: [{ id: "wood", n: 10 }] }),
    build("robots", { role: "relay", porters: 2, robots: true }),
    build("quarry", { role: "post", extractor: { item: "stone", perMin: 6, need: 0, radius: 3, vein: "v" }, reconvert: ["store"] }),
  ],
};
const checked = checkRules(file);
// the quarter of the current is added to a copy: the fixture itself is written back as it is
const rules = structuredClone(checked.rules);
rules.settings.current = { from: 5, need: { "5": 2 }, needs: "lines", line: [] };
rules.builds.push({ ...rules.builds.find((b) => b.id === "shed")!, id: "works", age: 5, grows: { config: "works", family: "craft", reach: 8, kinds: [{ id: "wind", name: "wind", cost: [] }] } as never });

const put = (s: GameState, id: string, x: number, y: number, more: Partial<Placed> = {}): Placed => {
  const p: Placed = { id: s.nextId++, build: id, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
  s.placed.push(p);
  return p;
};
const fresh = () => newGame(rules, { seed: 1 });
/** A quarter that feeds itself: the belts near it have current. */
const plant = (s: GameState, x: number, y: number) => {
  const q = put(s, "works", x, y, { grow: { seed: 1, level: 0, names: [""], grown: [[0, 0, 0, 0, 0]], closed: [], done: [] } });
  put(s, "wind", x, y, { part: { of: q.id, kind: "wind", n: 1 } as never });
};
const act = (s: GameState, a: Action) => reduce(s, a, rules);
const pass = (s: GameState, seconds: number) => {
  for (let i = 0; i < seconds * 4; i++) s = act(s, { type: "tick", dt: 0.25 }).state;
  return s;
};
const line = (x0: number, x1: number, y: number) => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const stock = (s: GameState, id: number, list: "store" | "input", item: string) => s.placed.find((p) => p.id === id)![list].find((x) => x.id === item)?.n ?? 0;

Deno.test("machines: the fixture is accepted and written back the same", () => {
  assertEquals(checked.problems.filter((p) => /power|robots|upgrade|reconvert/.test(p)), []);
  const text = formatRules(checked.rules);
  assertEquals(formatRules(checkRules(JSON.parse(text)).rules), text);
});

Deno.test("belt: carries from a reserve to a workshop with no citizen, only with power; saved", () => {
  let s = fresh();
  s.inventory = { ...s.inventory, slots: [{ id: "iron_ingot", n: 20 }] };
  const from = put(s, "store", 0, 3, { store: [{ id: "wood", n: 50 }] });
  const to = put(s, "bigstore", 8, 3);
  s.paths = Object.fromEntries(line(1, 7, 3).map((p) => [`${p.x},${p.y}`, "belt"]));
  s.belts = [{ tiles: line(1, 7, 3).map((p) => `${p.x},${p.y}`), acc: 0 }];
  s = pass(s, 2);
  assertEquals(stock(s, to.id, "store", "wood"), 0);
  assertEquals(flows(s, rules).belts![0].why?.code, "no_power");
  plant(s, 2, 5);
  s = pass(s, 5); // the pieces ride the line first: a little over 3 seconds
  assert(stock(s, to.id, "store", "wood") >= 12);
  assertEquals(stock(s, from.id, "store", "wood") + stock(s, to.id, "store", "wood") + s.belts![0].line!.length, 50);
  assertEquals(parse(serialize(s)).state!.belts, s.belts);
});

Deno.test("strap: carries like the belt, four times slower, and says what it carries", () => {
  let s = fresh();
  put(s, "store", 0, 3, { store: [{ id: "wood", n: 50 }] });
  const to = put(s, "bigstore", 8, 3);
  const tiles = line(1, 7, 3).map((p) => `${p.x},${p.y}`);
  s.paths = Object.fromEntries(tiles.map((k) => [k, "strap"]));
  s.belts = [{ tiles, acc: 0 }];
  s = pass(s, 16); // no current anywhere: the strap still runs; 13 seconds of ride first
  const got = stock(s, to.id, "store", "wood");
  assert(got >= 2 && got <= 8, `carried ${got}`);
  assertEquals(s.belts![0].item, "wood");
  assertEquals(parse(serialize(s)).state!.belts, s.belts);
});

Deno.test("belt: the stroke keeps its direction and erasing cuts it", () => {
  let s = fresh();
  const free = checkRules({ ...file, settings: { ...file.settings, pathKinds: { ...file.settings.pathKinds, belt: { speed: 1 } } } }).rules;
  free.settings.pathKinds.belt = { speed: 1 };
  s = reduce(s, { type: "path", tiles: line(1, 5, 0).reverse(), on: true, kind: "belt" }, free).state;
  assertEquals(s.belts![0].tiles[0], "5,0");
  s = reduce(s, { type: "path", tiles: [{ x: 3, y: 0 }], on: false }, free).state;
  assertEquals(s.belts!.map((b) => b.tiles), [["5,0", "4,0"], ["2,0", "1,0"]]);
});

Deno.test("upgrade: pays the difference, keeps the stock; refused for another build or a taken ground", () => {
  const s = fresh();
  const p = put(s, "store", 0, 0, { store: [{ id: "wood", n: 5 }] });
  s.inventory = { ...s.inventory, slots: [{ id: "wood", n: 8 }] };
  const r = act(s, { type: "upgrade", id: p.id, build: "bigstore" });
  assertEquals(r.state.placed.at(-1)!.build, "bigstore");
  assertEquals(r.state.placed.at(-1)!.store, [{ id: "wood", n: 5 }]);
  assertEquals(r.state.inventory.slots, []); // 10 - half of 4
  assertEquals(act(s, { type: "upgrade", id: p.id, build: "saw" }).state, s);
  put(s, "shed", 1, 0);
  assertEquals(act(s, { type: "upgrade", id: p.id, build: "bigstore", cells: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }).state, s);
});

Deno.test("reconvert: only an empty mine", () => {
  const s = fresh();
  s.inventory = { ...s.inventory, slots: [{ id: "wood", n: 8 }] };
  const q = put(s, "quarry", 0, 0);
  assertEquals(act(s, { type: "reconvert", id: q.id, into: "store" }).state, s);
  q.empty = "vein_empty";
  assertEquals(act(s, { type: "reconvert", id: q.id, into: "store" }).state.placed.at(-1)!.build, "store");
});

Deno.test("robots: a robot relay carries with no citizen", () => {
  let s = fresh();
  s.paths = Object.fromEntries(line(1, 9, 1).map((p) => [`${p.x},${p.y}`, "earth"]));
  put(s, "store", 0, 1, { store: [{ id: "wood", n: 30 }] });
  put(s, "robots", 5, 2);
  const saw = put(s, "saw", 10, 1);
  s = pass(s, 30);
  assertEquals(s.citizens.length, 0);
  assertEquals(s.robots!.length, 2);
  assert(stock(s, saw.id, "input", "wood") > 0);
});

Deno.test("save: robots and belts read back the same, and play on the same", () => {
  let s = fresh();
  s.paths = Object.fromEntries(line(1, 9, 1).map((p) => [`${p.x},${p.y}`, "earth"]));
  s.paths["1,5"] = s.paths["2,5"] = "belt";
  s.belts = [{ tiles: ["1,5", "2,5"], acc: 0.25 }];
  put(s, "store", 0, 1, { store: [{ id: "wood", n: 30 }] });
  put(s, "robots", 5, 2);
  put(s, "saw", 10, 1);
  plant(s, 3, 2);
  const same = (a: GameState, b: GameState, at: string) => assertEquals(JSON.parse(serialize(a)), JSON.parse(serialize(b)), at);
  for (let i = 1; i <= 30; i++) {
    s = pass(s, 1);
    const back = parse(serialize(s));
    assertEquals(back.problems, []);
    same(back.state!, s, `read back after ${i} s`);
    same(pass(back.state!, 20), pass(s, 20), `played on from ${i} s`);
  }
  assertEquals([s.robots!.length, s.belts!.length], [2, 1]);
});

Deno.test("traffic: a crowded tile slows, never under 0.4; rails carry more; trails wear in", () => {
  assertEquals(rules.settings.trailSteps, undefined); // off without numbers
  assertEquals(rules.settings.pathKinds.earth.cap, undefined);
  const s = fresh();
  const set = rules.settings;
  const slow = { ...rules, settings: { ...set, pathKinds: { ...set.pathKinds, earth: { speed: 1, cap: 10 } }, trailSteps: 2 } };
  s.paths = { "1,0": "earth" };
  s.traffic = { "1,0": [20, 0] };
  assertEquals(jamFactor(s, rules, "1,0"), 1);
  assertEquals(jamFactor(s, slow, "1,0"), 0.5);
  s.traffic = { "1,0": [200, 0] };
  assertEquals(jamFactor(s, slow, "1,0"), 0.4);
  s.paths = { "1,0": "rail", "2,0": "rail" };
  assertEquals(loadFactor(s, rules, line(0, 3, 0)), 4);
  const c = { s, rules: slow, events: [] as GameEvent[] };
  wearStep(c, { x: 5, y: 5 });
  wearStep(c, { x: 5, y: 5 });
  assertEquals(c.s.paths["5,5"], "earth");
  assertEquals(c.events, [{ type: "trail", x: 5, y: 5 }]);
});

Deno.test("performance: 300 buildings with power and belts, under 4 ms a step", () => {
  let s = fresh();
  s.paths = {};
  for (let row = 0; row < 15; row++) {
    const y = row * 4;
    for (let x = 0; x < 60; x++) s.paths[`${x},${y + 1}`] = "earth";
    plant(s, 45, y + 3);
    for (let i = 1; i < 18; i++) put(s, "saw", i * 3 - (i > 15 ? 47 : 0), y + (i > 15 ? 2 : 0));
    put(s, "store", 50, y + 3, { store: [{ id: "wood", n: 500 }] });
    s.paths[`51,${y + 3}`] = s.paths[`52,${y + 3}`] = "belt";
    (s.belts ??= []).push({ tiles: [`51,${y + 3}`, `52,${y + 3}`], acc: 0 });
    put(s, "bigstore", 53, y + 3);
  }
  assert(s.placed.length >= 300);
  s = pass(s, 2);
  // the best of three runs: other programs of the PC can only slow a run down
  let ms = Infinity;
  for (let i = 0; i < 3; i++) {
    const t = performance.now();
    s = pass(s, 25);
    ms = Math.min(ms, (performance.now() - t) / 100);
  }
  console.log(`machines: ${ms.toFixed(2)} ms a step`);
  assert(ms < limit(4), `${ms} ms a step`);
});

Deno.test("flows: the next vein of a mine, out of its reach", () => {
  const s = fresh();
  const q = put(s, "quarry", 0, 0);
  const rule = rules.harvest.find((h) => h.gives?.id === "stone")!;
  const at = (x: number) => ({ x, y: 0, sheet: rule.sheet, label: rule.label?.replace("*", "v") ?? "v" });
  const view = { near: () => [at(2), at(9), at(7)] };
  const ex = rules.builds.find((b) => b.id === "quarry")!.extractor!;
  delete ex.vein;
  assertEquals(nextVein(s, rules, q, ex, view), { x: 7, y: 0, distance: 7 });
});

const way = (cells: [number, number][]) => cells.map(([x, y]) => `${x},${y}`);

Deno.test("belt: the pieces ride it, fill it when the end is full, and are counted", () => {
  let s = fresh();
  put(s, "store", 0, 3, { store: [{ id: "wood", n: 500 }] });
  const saw = put(s, "saw", 8, 3, { built: true });
  const tiles = way([[1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]]);
  s.paths = Object.fromEntries(tiles.map((k) => [k, "strap"]));
  s.belts = [{ tiles, acc: 0 }];
  s = pass(s, 2);
  assert(s.belts![0].line!.length > 0 && stock(s, saw.id, "input", "wood") === 0, "on the way");
  s = pass(s, 60);
  assertEquals(stock(s, saw.id, "input", "wood"), 10);
  const full = s.belts![0].line!;
  assertEquals(full.length, 27);
  assertEquals(pass(s, 5).belts![0].line, full);
});

Deno.test("belt: a branch takes one piece in two, a line ending beside another pours onto it", () => {
  let s = fresh();
  put(s, "store", 0, 3, { store: [{ id: "wood", n: 500 }] });
  put(s, "store", 0, 8, { store: [{ id: "stone", n: 500 }] });
  const a = put(s, "bigstore", 9, 3), b = put(s, "bigstore", 6, 9);
  const main = way([[1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]]);
  const branch = way([[4, 4], [4, 5], [4, 6], [4, 7], [4, 8], [5, 8], [6, 8]]);
  s.paths = Object.fromEntries([...main, ...branch].map((k) => [k, "strap"]));
  s.belts = [{ tiles: main, acc: 0 }, { tiles: branch, acc: 0 }];
  s = pass(s, 60);
  const x = stock(s, a.id, "store", "wood"), y = stock(s, b.id, "store", "wood");
  assert(x > 20 && y > 20 && Math.abs(x - y) <= 6, `${x} / ${y}`);
  // a third line from the stones ends beside the main one
  const join = way([[1, 8], [2, 8], [2, 7], [2, 6], [2, 5], [2, 4]]);
  for (const k of join) s.paths[k] = "strap";
  s.belts!.push({ tiles: join, acc: 0 });
  s = pass(s, 60);
  assert(stock(s, a.id, "store", "stone") + stock(s, b.id, "store", "stone") > 10, "joined");
});

Deno.test("belt: two kinds on one line never block each other, full or not", () => {
  let s = fresh();
  put(s, "store", 0, 3, { store: [{ id: "wood", n: 500 }, { id: "stone", n: 500 }] });
  const to = put(s, "bigstore", 8, 3);
  const tiles = way([[1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]]);
  s.paths = Object.fromEntries(tiles.map((k) => [k, "strap"]));
  s.belts = [{ tiles, acc: 0 }];
  s = pass(s, 90);
  assert(stock(s, to.id, "store", "wood") > 20 && stock(s, to.id, "store", "stone") > 20);
});
