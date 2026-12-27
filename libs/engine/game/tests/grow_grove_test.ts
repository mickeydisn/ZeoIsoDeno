/** The harvest camp's tree plantations: its nursery plants there only, and the trees outlast a save and a growth. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { tileKey } from "../graph.ts";
import { growMissing, groveOf } from "../growing.ts";
import type { GrowAsk } from "../growTypes.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import { supplyAround } from "../supply.ts";
import { withFarm } from "../nourriture.ts";
import type { Action, GameState, WorldView } from "../types.ts";
import { oldHut } from "./helpers.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const view: WorldView = { near: () => [] };

Deno.test("the nursery plants on the plantations only; the trees are cut, saved and kept", () => {
  let s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 2, calm: true, unlocks: rules.unlocks.filter((u) => (u.age ?? 1) <= 2).map((u) => u.id), placed: [], paths: {} });
  const asks: GrowAsk[] = [];
  const act = (a: Action) => {
    const r = reduce(s, a, rules, view);
    s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") throw new Error(`${a.type}: ${e.text}`);
      if (e.type === "growReady") asks.push(e.ask);
      if (e.type === "growFailed") throw new Error("growFailed");
    }
  };
  const fill = () => void (s.inventory = { size: 200, slots: rules.items.map((i) => ({ id: i.id, n: 60 })) });
  const put = (b: string, x: number, y: number) => {
    fill();
    act({ type: "move", x: x + 1, y });
    act({ type: "place", build: b, x, y, r: 0, cells: [{ x, y }] });
    const id = s.placed.at(-1)!.id;
    act({ type: "work", id, dt: 1000 });
    return id;
  };
  const hut = oldHut(s, 0, -1), pile = put("woodpile", -12, 1), id = put("grow_harvest1", 20, 1);
  const camp = () => s.placed.find((p) => p.id === id)!;
  const step = () => {
    act({ type: "tick", dt: 0.25 });
    const ask = asks.shift();
    if (ask) act({ type: "grown", id, answer: grow(normalizeConfig(structuredClone(BUILDINGS.grow_harvest1)), ask) });
  };
  const order = (kind: string) => {
    fill();
    act({ type: "growOrder", id, units: [{ kind, n: 1 }] });
    act({ type: "move", x: 21, y: 0 });
    for (const st of growMissing(rules, camp())) act({ type: "deposit", id, item: st.id, n: st.n });
    for (let i = 0; i < 400 && camp().grow!.order; i++) step();
  };
  for (let i = 0; i < 100; i++) step();
  camp().level = 3;
  for (const kind of ["yard", "worker", "wood", "nursery", "grove"]) order(kind);
  // one order: three or four pieces of two tiles by two
  const one = groveOf(camp()).length;
  assert(one === 12 || one === 16, `${one}`);
  const n = s.nextId++;
  s.citizens.push({ id: n, name: "a", home: hut, job: null, depot: null, phase: "idle", x: 0, y: -1, carry: null, route: [], leg: 0, timer: 0, why: null });
  s.placed.find((p) => p.id === pile)!.store = [{ id: "seed_tree", n: 40 }];
  for (let i = 0; i < 4 * 200; i++) step();
  const spots = new Set(groveOf(camp()).map((t) => tileKey(t.x, t.y)));
  const planted = Object.keys(s.planted ?? {});
  assert(planted.length > 0 && planted.every((k) => spots.has(k)), `${planted}`);
  // a woodcutter beside it finds them, grown
  s.time += 1000;
  const ex = rules.builds.find((b) => b.id === "gatherer")!.extractor!;
  const at = groveOf(camp())[0];
  assert(supplyAround(s, rules, withFarm(view, s)!, ex, at)! > 0);
  // a save keeps the plantation and its trees, and a growth does too
  s = parse(serialize(s)).state!;
  assertEquals(groveOf(camp()).length, one);
  const before = Object.keys(s.planted!);
  order("grove");
  assert(groveOf(camp()).length >= one + 12);
  assertEquals(before.filter((k) => !(k in s.planted!)), []);
});

Deno.test("an old farm with its nursery and plantation loads and goes on; what it had ordered of them is given back", () => {
  let s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const grow = { seed: 1, level: 0, names: [], grown: [[0, 0, 0, 0, 0]], closed: [], grove: [[2, 2]], done: [{ kind: "nursery", n: 1 }, { kind: "grove", n: 1 }], order: { units: [{ kind: "grove", n: 1 }], got: [{ id: "wood", n: 4 }] } };
  grow.names = ["CampSingle"] as never[];
  s.age = 2;
  s.placed = [
    { id: 1, build: "grow_farm2", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }, { x: 2, y: 2 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow } as never,
    { id: 2, build: "nursery_tree", part: { of: 1, kind: "nursery", n: 1 }, x: 1, y: 0, r: 0, cells: [{ x: 1, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null } as never,
  ];
  s.planted = { "2,2": { t: 0, sheet: "VoxTree", label: "vox_tree_oak" } };
  const wood = () => s.inventory.slots.reduce((n, x) => n + (x?.id === "wood" ? x.n : 0), 0), had = wood();
  s = parse(serialize(s)).state!;
  s = reduce(s, { type: "tick", dt: 0.25 }, rules, view).state;
  const farm = s.placed.find((p) => p.id === 1)!;
  assertEquals([farm.grow!.order, groveOf(farm).length, wood() - had, s.placed.length, Object.keys(s.planted!)], [undefined, 1, 4, 2, ["2,2"]]);
});
