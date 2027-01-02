/** The current (current/CURRENT.md): quarters fed by their generator, by lines and by train track; lamps and wires. */
import { assert, assertEquals } from "@std/assert";
import { currentFactor, currentNets, liveWires, quarterLit, stepCurrent } from "../current/current.ts";
import { planWire, postAt } from "../current/wires.ts";
import { count } from "../goods/inventory.ts";
import { stationCells } from "../mono/net.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { Ctx } from "../ctx.ts";
import type { Action, BuildDef, GameState, Placed } from "../types.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const rules = checkRules(raw).rules;
rules.settings.current = { from: 5, need: { "5": 2 }, needs: "lines", line: [{ id: "wood", n: 1 }] };
const build = (id: string, more: Partial<BuildDef>) =>
  rules.builds.push({ id, name: id, building: id, look: id, role: "other", age: 1, seconds: 1, cost: [], ...more } as BuildDef);
build("works", { age: 5, grows: { config: "works", family: "craft", reach: 8, kinds: ["engine", "wind", "sun"].map((id) => ({ id, name: id, cost: [] })) } as unknown as BuildDef["grows"] });
build("engine", { power: { gives: 2, fuel: { item: "wood", perMin: 6 } } });
build("wind", { power: { gives: 1 } });
build("sun", { power: { gives: 4, sun: true } });

const base = (id: number, build: string, x: number, y: number): Placed => ({
  id, build, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null,
});
function world(): GameState {
  const s = newGame(rules, { seed: 1 });
  s.unlocks.push("lines");
  s.inventory = { ...s.inventory, slots: [{ id: "wood", n: 50 }] };
  s.nextId = 100;
  return s;
}
/** A quarter of two tiles, from (x, 0) to the east. */
function quarter(s: GameState, x: number): Placed {
  const q = { ...base(s.nextId++, "works", x, 0), grow: { seed: 1, level: 0, names: [""], grown: [], closed: [], done: [] } } as Placed;
  q.cells = [{ x, y: 0 }, { x: x + 1, y: 0 }];
  s.placed.push(q);
  return q;
}
function generator(s: GameState, q: Placed, build: string, fuel = 0): Placed {
  const p = { ...base(s.nextId++, build, q.x, q.y), part: { of: q.id, kind: build, n: 1 } } as Placed;
  if (fuel) p.input = [{ id: "wood", n: fuel }];
  s.placed.push(p);
  return p;
}
const road = (s: GameState, x0: number, x1: number, y: number) => {
  for (let x = x0; x <= x1; x++) s.paths[`${x},${y}`] = "earth";
};
const step = (s: GameState, dt = 0.25) => stepCurrent({ s, rules, events: [] } as unknown as Ctx, dt);
const act = (s: GameState, a: Action) => {
  const r = reduce(s, a, rules);
  assertEquals(r.events.find((e) => e.type === "refused"), undefined);
  return r.state;
};
const wood = (s: GameState) => count(s.inventory, "wood");

Deno.test("current: its own generator, shared when weak, nothing without fuel", () => {
  const s = world();
  const a = quarter(s, 0), engine = generator(s, a, "wind");
  assertEquals(currentFactor(s, rules, a), 0.5);
  assertEquals(currentFactor(s, rules, engine), 1); // a generator needs none
  engine.build = "engine";
  s.time += 1;
  assertEquals(currentFactor(s, rules, a), 0);
  engine.input = [{ id: "wood", n: 2 }];
  s.time += 1;
  assertEquals(currentFactor(s, rules, a), 1);
  step(s); // nobody at work: nothing burns
  assertEquals(engine.input, [{ id: "wood", n: 2 }]);
  engine.helped = s.time + 10;
  step(s);
  assertEquals(engine.input, [{ id: "wood", n: 1 }]);
});

Deno.test("current: the pylon is put at the road and lit; a line feeds the next quarter", () => {
  let s = world();
  const a = quarter(s, 0), b = quarter(s, 8);
  generator(s, a, "engine", 5);
  road(s, 0, 9, 1);
  s = act(s, { type: "tick", dt: 0.25 });
  const at = (id: number) => s.placed.find((p) => p.id === id)!;
  assertEquals(at(a.id).grow!.pylon, { x: 0, y: 1, side: 3 });
  assert(quarterLit(s, rules, at(a.id)));
  assert(!quarterLit(s, rules, at(b.id)));
  const plan = planWire(s, rules, "0,1", "8,1");
  assert("steps" in plan);
  s = act(s, { type: "wire", op: "lay", steps: plan.steps });
  assertEquals(wood(s), 50 - 9);
  assertEquals(currentNets(s, rules).find((n) => n.quarters.length === 2)?.needed, 4);
  assertEquals([currentFactor(s, rules, at(a.id)), currentFactor(s, rules, at(b.id))], [0.5, 0.5]);
  assertEquals(liveWires(s, rules).size, 9);
  assertEquals(["0,1", "1,1", "2,1", "8,1"].map((k) => postAt(s, k)), [true, false, true, true]);
  const loaded = parse(serialize(s)).state!;
  assertEquals(loaded.wires, s.wires);
  assertEquals(loaded.placed.find((p) => p.id === a.id)!.grow!.pylon, at(a.id).grow!.pylon);
});

Deno.test("current: the train track conducts, by a station or by a line towards it", () => {
  const s = world();
  const a = quarter(s, 0), b = quarter(s, 8);
  generator(s, a, "sun");
  road(s, 8, 8, 1);
  const track: Record<string, { h: number; links: number }> = {};
  for (let x = 0; x <= 7; x++) track[`${x},2`] = { h: 3, links: 5 };
  const station = { id: 1, kind: "stop" as const, name: "a", of: a.id, x: 0, y: 2, turn: 0 as const, level: 0 };
  assert(stationCells("stop", 0, 2, 0).length > 0);
  s.mono = { track, signals: {}, stations: [station], trains: [], lines: [] };
  s.wires = { "8,1": 1 << 2 }; // to the west: the last tile of the track
  s.time = 60;
  step(s);
  assertEquals(currentFactor(s, rules, b), 0); // the track ends at (7, 2), not beside the road
  s.mono = { ...s.mono, track: { ...track, "7,1": { h: 3, links: 2 }, "7,2": { h: 3, links: 12 } } };
  assertEquals(currentFactor(s, rules, b), 1);
});

Deno.test("current: the sun gives by day only", () => {
  const s = world();
  const a = quarter(s, 0);
  generator(s, a, "sun");
  assertEquals(currentFactor(s, rules, a), 1);
  assertEquals(currentFactor({ ...s, time: 16 * 60 }, rules, a), 0);
});

Deno.test("current: a removed road takes its wire, the price comes back, the pylon moves or goes", () => {
  let s = world();
  const a = quarter(s, 0);
  generator(s, a, "wind");
  road(s, 0, 3, 1);
  s = act(s, { type: "tick", dt: 0.25 });
  const plan = planWire(s, rules, "0,1", "3,1");
  assert("steps" in plan);
  s = act(s, { type: "wire", op: "lay", steps: plan.steps });
  s = act(s, { type: "path", tiles: [{ x: 0, y: 1 }], on: false });
  assertEquals(Object.keys(s.wires!).sort(), ["1,1", "2,1", "3,1"]);
  assertEquals(s.wires!["1,1"], 1);
  assertEquals(wood(s), 50 - 3);
  s = act(s, { type: "tick", dt: 0.25 });
  assertEquals(s.placed.find((p) => p.id === a.id)!.grow!.pylon, { x: 1, y: 1, side: 3 });
  s = act(s, { type: "wire", op: "erase", tiles: ["1,1", "2,1", "3,1"] });
  assertEquals([s.wires, wood(s)], [undefined, 50]);
});
