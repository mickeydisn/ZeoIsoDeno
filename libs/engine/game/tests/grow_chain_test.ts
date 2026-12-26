/**
 * The whole chain of a growing craft yard, with the real rules and the real generator: a reserve, a porter relay and
 * the yard on one village path. The porters bring the wood to the carpenter part, take the planks back to the reserve,
 * and walk the yard by its free cells only. In the age-1 yard they bring the lesson to the school.
 */
import { assert, assertEquals, assertThrows } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { layoutOf } from "../../generator/building/grow/layout.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { growMissing } from "../growing.ts";
import { limitSet, productLimits, startLimit } from "../limits.ts";
import type { GrowAsk } from "../growTypes.ts";
import { availableBuilds, checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import { intakeOf, tableRecipes } from "../tableWork.ts";
import { growSize } from "../upgrade.ts";
import type { Action, GameState, Placed, Rules } from "../types.ts";
import { oldHut } from "./helpers.ts";

const { rules, problems } = checkRules(JSON.parse(await readGameText()));

const amount = (l: readonly { id: string; n: number }[], id: string) => l.reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
const config = (p: Placed) => normalizeConfig(structuredClone(BUILDINGS[rules.builds.find((b) => b.id === p.build)!.grows!.config]));

/** What the pictures of a yard leave free: its cells but those where something solid stands. The rules find it by themselves (courts.ts). */
function walkable(p: Placed): Set<string> {
  const solid = new Set(layoutOf(config(p), p.grow!.names, p.grow!.grown, p.grow!.closed).filter((t) => !t.walk).map((t) => `${t.x + p.x},${t.y + p.y}`));
  return new Set(p.cells.map((c) => `${c.x},${c.y}`).filter((k) => !solid.has(k)));
}

function village(build: string, units: { kind: string; n: number }[]) {
  let s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 3, unlocks: rules.unlocks.map((u) => u.id), placed: [], paths: {} });
  const asks: GrowAsk[] = [];
  const act = (a: Action) => {
    const r = reduce(s, a, rules);
    s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") throw new Error(`${a.type}: ${e.text}`);
      if (e.type === "growReady") asks.push(e.ask);
      if (e.type === "growFailed") throw new Error("growFailed");
    }
  };
  const fill = () => {
    s.inventory = { size: 200, slots: rules.items.map((i) => ({ id: i.id, n: 60 })) };
  };
  const put = (b: string, x: number, y: number) => {
    fill();
    act({ type: "move", x: x + 1, y });
    act({ type: "place", build: b, x, y, r: 0, cells: [{ x, y }] });
    const id = s.placed.at(-1)!.id;
    act({ type: "work", id, dt: 1000 });
    return id;
  };
  const huts = [0, -2, -4, -6].map((x) => oldHut(s, x, -1));
  const pile = put("woodpile", 6, 1), relay = put("relay", 10, 1), yard = put(build, 20, 1);
  act({ type: "path", tiles: Array.from({ length: 41 }, (_, i) => ({ x: i - 8, y: 0 })), on: true });
  const placed = (id: number) => s.placed.find((p) => p.id === id)!;
  const answer = () => {
    const ask = asks.shift()!;
    act({ type: "grown", id: yard, answer: grow(config(placed(yard)), ask) });
  };
  const until = (done: () => boolean) => {
    for (let i = 0; i < 4000 && !done(); i++) act({ type: "tick", dt: 0.25 });
    assert(done(), "waited too long");
  };
  until(() => asks.length > 0);
  answer();
  for (const unit of units) {
    fill();
    act({ type: "growOrder", id: yard, units: [unit] });
    act({ type: "move", x: 21, y: 0 });
    for (const st of growMissing(rules, placed(yard))) act({ type: "deposit", id: yard, item: st.id, n: st.n });
    until(() => asks.length > 0);
    answer();
  }
  // the people of "+ 5 habitants" (freePlay.ts), the wood and the food in the reserve
  for (let i = 0; i < 6; i++) {
    const id = s.nextId++;
    s.citizens.push({ id, name: `n${id}`, home: huts[i % huts.length], job: null, depot: null, phase: "idle", x: -(i % 4) * 2, y: -1, carry: null, route: [], leg: 0, timer: 0, why: null });
  }
  placed(pile).store = [{ id: "wood", n: 30 }, { id: "root", n: 8 }];
  s.inventory.slots = [];
  act({ type: "move", x: 0, y: 3 });
  return { s: () => s, act, placed, pile, relay, yard };
}

/** Three game hours or so: what was seen of the chain of the carpenter part. */
function run(v: ReturnType<typeof village>, kind: string) {
  const seen = { porter: false, wood: false, made: false, stored: 0, inside: 0, walls: new Set<string>() };
  const part = () => v.s().placed.find((p) => p.part?.of === v.yard && p.build === kind)!;
  for (let i = 0; i < 4 * 600; i++) {
    v.act({ type: "tick", dt: 0.25 });
    const s = v.s(), yard = v.placed(v.yard), own = new Set(yard.cells.map((c) => `${c.x},${c.y}`)), walk = walkable(yard);
    seen.wood ||= amount(part().input, "wood") > 0;
    seen.made ||= amount(part().store, "plank") > 0;
    seen.stored = Math.max(seen.stored, amount(v.placed(v.pile).store, "plank"));
    for (const z of s.citizens) {
      if (z.job !== v.relay) continue;
      seen.porter = true;
      const k = `${Math.round(z.x)},${Math.round(z.y)}`;
      if (!own.has(k) || s.paths[k]) continue;
      seen.inside++;
      if (!walk.has(k)) seen.walls.add(k);
    }
  }
  const s = v.s();
  const report = () => JSON.stringify({ ...seen, walls: [...seen.walls], part: part(), jobs: s.citizens.map((z) => [z.job, z.phase, z.why?.code]) });
  return { seen, report };
}

Deno.test("the real rules hold", () => assertEquals(problems, []));

Deno.test("grow_craft2: the porters feed the carpenter part and take its planks to the reserve", () => {
  const v = village("grow_craft2", [{ kind: "worker", n: 1 }, { kind: "carpenter", n: 1 }]);
  const { seen, report } = run(v, "carpenter");
  assert(seen.porter && seen.wood && seen.made && seen.stored > 0, report());
  assert(seen.inside > 0, report());
  assertEquals([...seen.walls], [], report());
});

// no relay is needed at the camp: what is brought by hand is turned into goods by its workers
Deno.test("grow_craft1: a worker runs the flat stone of the camp; the player picks the recipe", () => {
  const v = village("grow_craft1", [{ kind: "worker", n: 1 }, { kind: "slab", n: 1 }]);
  const part = () => v.s().placed.find((p) => p.part?.of === v.yard && p.part.kind === "slab")!;
  const def = () => rules.builds.find((b) => b.id === part().build)!;
  assertEquals([def().tableOf, def().role, def().workshop!.out[0].id], ["slab", "workshop", "tablet"]);
  assert(!availableBuilds(v.s(), rules).some((b) => b.tableOf));
  assert(tableRecipes(rules, v.s(), part()).length > 1);
  v.s().inventory = { size: 200, slots: def().workshop!.in.map((i) => ({ id: i.id, n: 20 })) };
  v.act({ type: "move", x: part().x, y: part().y });
  for (const i of def().workshop!.in) v.act({ type: "deposit", id: part().id, item: i.id, n: i.n * 2 });
  for (let i = 0; i < 200 && part().cycle === undefined; i++) v.act({ type: "tick", dt: 0.25 });
  // the table is taken while the worker makes a batch
  assertThrows(() => v.act({ type: "craft", recipe: "peg" }), Error, "Un travailleur fabrique");
  for (let i = 0; i < 4 * 120; i++) v.act({ type: "tick", dt: 0.25 });
  assertEquals(amount(part().store, "tablet"), 2);
  v.act({ type: "configure", id: part().id, set: { recipes: ["peg"] } });
  assertEquals(def().workshop!.out[0].id, "peg");
});

// a save made when the table was worked by hand
Deno.test("grow_craft1: a table part of an older save is taken over by the workers", () => {
  const v = village("grow_craft1", [{ kind: "hearth", n: 1 }]);
  const part = () => v.s().placed.find((p) => p.part?.of === v.yard && p.part.kind === "hearth")!;
  part().build = "hearth";
  v.act({ type: "tick", dt: 0.25 });
  assertEquals(rules.builds.find((b) => b.id === part().build)!.tableOf, "hearth");
});

Deno.test("grow_craft1: the porters bring the lesson to the school part", () => {
  const v = village("grow_craft1", [{ kind: "worker", n: 1 }, { kind: "school", n: 1 }]);
  const s = v.s();
  s.unlocks = s.unlocks.filter((id) => id !== "peche");
  v.placed(v.pile).store.push({ id: "tablet", n: 4 });
  v.act({ type: "research", unlock: "peche" });
  const { seen, report } = run(v, "school");
  assert(seen.porter && v.s().unlocks.includes("peche"), report());
  assert(seen.inside > 0, report());
  assertEquals([...seen.walls], [], report());
});

Deno.test("grow_craft1: a table part takes its ticked recipes in turn", () => {
  const v = village("grow_craft1", [{ kind: "worker", n: 1 }, { kind: "slab", n: 1 }]);
  const part = () => v.s().placed.find((p) => p.part?.of === v.yard && p.part.kind === "slab")!;
  assertThrows(() => v.act({ type: "configure", id: part().id, set: { recipes: [] } }), Error);
  assertThrows(() => v.act({ type: "configure", id: part().id, set: { recipes: ["nope"] } }), Error);
  v.act({ type: "configure", id: part().id, set: { recipes: ["tablet", "peg"] } });
  assertEquals(tableRecipes(rules, v.s(), part()).filter((r) => r.on).map((r) => r.id).sort(), ["peg", "tablet"]);
  const needs = intakeOf(rules, part())!.in;
  v.s().inventory = { size: 200, slots: needs.map((i) => ({ id: i.id, n: 40 })) };
  v.act({ type: "move", x: part().x, y: part().y });
  for (const i of needs) v.act({ type: "deposit", id: part().id, item: i.id, n: i.n * 4 });
  for (let i = 0; i < 4 * 300; i++) v.act({ type: "tick", dt: 0.25 });
  for (const item of ["tablet", "peg"]) assert(amount(part().store, item) + amount(v.placed(v.pile).store, item) > 0, JSON.stringify(part()));
});

Deno.test("grow_craft2: a level opens a bigger size; an older save counts as the level its size needs", () => {
  const v = village("grow_craft2", [{ kind: "worker", n: 1 }]);
  const yard = () => v.placed(v.yard);
  assertEquals([growSize(v.s(), rules, yard())!.max, growSize(v.s(), rules, yard())!.next!.max], [16, 24]);
  yard().grow!.done = [{ kind: "yard", n: 20 }];
  assertEquals([growSize(v.s(), rules, yard())!.level, growSize(v.s(), rules, yard())!.max], [2, 24]);
});

Deno.test("grow_craft1: each product of a table part has its limit; the one at it is skipped", () => {
  const v = village("grow_craft1", [{ kind: "worker", n: 1 }, { kind: "slab", n: 1 }]);
  const part = () => v.s().placed.find((p) => p.part?.of === v.yard && p.part.kind === "slab")!;
  v.act({ type: "configure", id: part().id, set: { recipes: ["tablet", "peg"] } });
  v.act({ type: "configure", id: part().id, set: limitSet(rules, part(), "tablet", 1) });
  v.placed(v.pile).store = [{ id: "tablet", n: 1 }];
  const needs = intakeOf(rules, part())!.in;
  v.s().inventory = { size: 200, slots: needs.map((i) => ({ id: i.id, n: 40 })) };
  v.act({ type: "move", x: part().x, y: part().y });
  for (const i of needs) v.act({ type: "deposit", id: part().id, item: i.id, n: i.n * 4 });
  for (let i = 0; i < 4 * 200; i++) v.act({ type: "tick", dt: 0.25 });
  const all = (item: string) => amount(part().store, item) + amount(v.placed(v.pile).store, item);
  assertEquals(all("tablet"), 1);
  assert(all("peg") > 0 && !part().enough, JSON.stringify(part()));
  assertEquals(productLimits(v.s(), rules, part()).map((x) => [x.item, x.limit, x.enough]), [["tablet", 1, true], ["peg", 60, false]]);
  v.act({ type: "configure", id: part().id, set: limitSet(rules, part(), "peg", 1) });
  v.act({ type: "tick", dt: 0.25 });
  assert(part().enough);
});

Deno.test("a new building that makes something stops at one stack: a part of a growing one, one placed alone, every recipe ticked later; the player may lift it", () => {
  const v = village("grow_craft1", [{ kind: "worker", n: 1 }, { kind: "slab", n: 1 }]);
  const part = () => v.s().placed.find((p) => p.part?.of === v.yard && p.part.kind === "slab")!, limits = () => productLimits(v.s(), rules, part()).map((x) => x.limit);
  assertEquals(limits(), [60]);
  v.act({ type: "configure", id: part().id, set: { recipes: ["tablet", "peg"] } });
  assertEquals(limits(), [60, 60]);
  v.act({ type: "configure", id: part().id, set: limitSet(rules, part(), "peg", null) });
  assertEquals(limits(), [60, null]);
  const alone = (build: string) => {
    const p = { build } as Placed;
    startLimit(rules, p);
    return p.conf;
  };
  assertEquals(rules.builds.filter((b) => b.workshop || b.extractor).filter((b) => alone(b.id)?.stopAt !== 60).map((b) => b.id), []);
  assertEquals(rules.builds.filter((b) => b.role === "depot" || b.houses).filter((b) => alone(b.id)).map((b) => b.id), []);
});

Deno.test("a harvest post stops at its limit, counting what it holds when no reserve is linked", () => {
  const v = village("grow_craft1", [{ kind: "worker", n: 1 }]);
  const post = rules.builds.find((b) => b.extractor && b.role === "post")!, item = post.extractor!.item, id = 900;
  v.s().placed.push({ id, build: post.id, x: 40, y: 5, r: 0, cells: [{ x: 40, y: 5 }], age: 1, progress: 1, built: true, store: [{ id: item, n: 5 }], input: [], worker: null, supply: null });
  v.act({ type: "configure", id, set: limitSet(rules, v.placed(id), item, 5) });
  v.act({ type: "tick", dt: 0.25 });
  assertEquals(productLimits(v.s(), rules, v.placed(id)), [{ item, limit: 5, have: 5, enough: true }]);
  v.placed(id).store = [{ id: item, n: 4 }];
  v.act({ type: "tick", dt: 0.25 });
  assert(!v.placed(id).enough);
});
