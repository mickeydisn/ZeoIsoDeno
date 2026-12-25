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
import { growCrew, growMissing } from "../growing.ts";
import type { GrowAsk } from "../growTypes.ts";
import { availableBuilds, checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import { tableRecipes } from "../tableWork.ts";
import type { Action, GameState, Placed, Rules, WorldView } from "../types.ts";

const { rules, problems } = checkRules(JSON.parse(await readGameText()));

const amount = (l: readonly { id: string; n: number }[], id: string) => l.reduce((n, s) => n + (s.id === id ? s.n : 0), 0);
const config = (p: Placed) => normalizeConfig(structuredClone(BUILDINGS[rules.builds.find((b) => b.id === p.build)!.grows!.config]));

/** As the page sees a yard (growings.ts): its cells but those where something solid stands. */
const view: WorldView = {
  walkable(p) {
    if (!p.grow?.grown.length) return null;
    const solid = new Set(layoutOf(config(p), p.grow.names, p.grow.grown, p.grow.closed).filter((t) => !t.walk).map((t) => `${t.x + p.x},${t.y + p.y}`));
    return new Set(p.cells.map((c) => `${c.x},${c.y}`).filter((k) => !solid.has(k)));
  },
};

function village(build: string, units: { kind: string; n: number }[]) {
  let s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 3, unlocks: rules.unlocks.map((u) => u.id), placed: [], paths: {} });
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
  const huts = [0, -2, -4, -6].map((x) => put("hut", x, -1));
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
    const s = v.s(), yard = v.placed(v.yard), own = new Set(yard.cells.map((c) => `${c.x},${c.y}`)), walk = view.walkable!(yard)!;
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
  const report = () => JSON.stringify({ ...seen, walls: [...seen.walls], crew: growCrew(s, rules, v.yard), part: part(), jobs: s.citizens.map((z) => [z.job, z.phase, z.why?.code]) });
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
  v.act({ type: "configure", id: part().id, set: { recipe: "peg" } });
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
