/**
 * The orders of the capsule: a pace held in a row, one plan of the future out of three.
 * The orders are added here to the fixture rules (the fixture itself has none).
 */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { drawPlans, openOrders } from "../goals/objectives.ts";
import { checkRules, formatRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import { give } from "./helpers.ts";
import type { Action, GameEvent, GameState } from "../types.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const PLANS = ["p_carry", "p_walk", "p_posts", "p_build", "p_houses"];
const effects = [{ carry: 20 }, { walk: 0.4 }, { posts: 0.5 }, { builders: 2 }, { houses: 1 }];
raw.unlocks.push(...PLANS.map((id, i) => ({ id, name: id, text: id, cost: [{ id: "wood", n: 1 }], seconds: 1, effects: effects[i] })));
raw.orders = [{ id: "o1", text: "6 wood a minute", age: 1, item: "wood", perMin: 6, seconds: 120, plans: PLANS }];
for (const c of ["order_unknown", "order_busy", "order_none", "order_choose", "plan_unknown"]) raw.texts[c] = c;
const { rules, problems } = checkRules(raw);

const game = (seed = 7) => newGame(rules, { seed });
const act = (s: GameState, a: Action) => reduce(s, a, rules);
const refusedAs = (events: GameEvent[]) => events.flatMap((e) => e.type === "refused" ? [e.reason] : [])[0];

/** `seconds` of game, a building bringing `perMin` wood a minute (one piece at a time, written in the log). */
function supply(s: GameState, seconds: number, perMin: number) {
  const events: GameEvent[] = [];
  let due = 0;
  for (let t = 0; t < seconds; t++) {
    s = structuredClone(s);
    for (due += perMin / 60; due >= 1 - 1e-9; due--) s.stats.recent.push({ t: s.time, item: "wood", n: 1, kind: "in", from: 99 });
    const r = act(s, { type: "tick", dt: 1 });
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

const taken = (seed = 7) => act(game(seed), { type: "takeOrder", order: "o1" }).state;

Deno.test("orders: the rules are read and written back", () => {
  assertEquals(problems, []);
  assertEquals(checkRules(JSON.parse(formatRules(rules))).rules.orders, rules.orders);
});

Deno.test("orders: nothing is added to a game that takes none", () => {
  const { state } = supply(game(), 300, 30);
  assert(!("order" in state) && !("offer" in state) && !("ordersDone" in state) && !("plansRefused" in state));
});

Deno.test("orders: a pace held long enough gives three plans, one is kept", () => {
  const before = supply(taken(), 100, 12);
  assert(before.state.order!.held > 0 && !before.state.offer);
  const { state, events } = supply(before.state, 100, 12);
  assertEquals(state.offer!.length, 3);
  assertEquals(new Set(state.offer).size, 3);
  assertEquals(state.ordersDone, ["o1"]);
  assertEquals(state.order, undefined);
  assert(events.some((e) => e.type === "orderDone"));
  assertEquals(refusedAs(act(state, { type: "takeOrder", order: "o1" }).events), "order_choose");
  const plan = state.offer![1];
  const chosen = act(state, { type: "choosePlan", plan });
  assert(chosen.state.unlocks.includes(plan));
  assertEquals(chosen.state.offer, undefined);
  assertEquals(openOrders(chosen.state, rules), []);
  assertEquals(refusedAs(act(chosen.state, { type: "choosePlan", plan: state.offer![0] }).events), "plan_unknown");
});

Deno.test("orders: a pace that falls puts the time held back to zero", () => {
  const held = supply(taken(), 100, 12).state;
  assert(held.order!.held > 30);
  const stopped = supply(held, 61, 0).state;
  assertEquals(stopped.order!.held, 0);
  assertEquals(stopped.offer, undefined);
  // the time before the fall does not count any more
  assertEquals(supply(stopped, 100, 12).state.ordersDone, undefined);
});

Deno.test("orders: the same seed gives the same three plans", () => {
  const offer = (seed: number) => supply(taken(seed), 200, 12).state.offer;
  assertEquals(offer(7), offer(7));
  assertEquals(offer(7), drawPlans(game(7), rules.orders![0]));
  assert(new Set([1, 2, 3, 4, 5, 6].map((seed) => drawPlans(game(seed), rules.orders![0]).join())).size > 1);
});

Deno.test("orders: one at a time, and it can be put aside", () => {
  const s = taken();
  assertEquals(refusedAs(act(s, { type: "takeOrder", order: "o1" }).events), "order_busy");
  const dropped = act(s, { type: "dropOrder" }).state;
  assertEquals(dropped.order, undefined);
  assertEquals(refusedAs(act(dropped, { type: "dropOrder" }).events), "order_none");
});

Deno.test("orders: saved and loaded, and an older save is still read", () => {
  const running = supply(taken(), 80, 12).state;
  assertEquals(parse(serialize(running)).state, running);
  const offered = supply(running, 120, 12).state;
  assertEquals(parse(serialize(offered)).state, offered);
  const old = parse(Deno.readTextFileSync(new URL("./fixtures/save_v1.json", import.meta.url))).state!;
  assert(!("order" in old) && !("offer" in old) && !("ordersDone" in old));
  assertEquals(act(old, { type: "takeOrder", order: "o1" }).state.order, { id: "o1", held: 0 });
});

/** Researches by the work of the village every plan not known yet. */
function researchTheRest(s: GameState) {
  s = give(s, { wood: 20 });
  for (const id of PLANS.filter((p) => !s.unlocks.includes(p))) {
    s = act(s, { type: "research", unlock: id }).state;
    for (let t = 0; t < 600 && !s.unlocks.includes(id); t++) s = act(s, { type: "tick", dt: 1 }).state;
  }
  return s;
}

Deno.test("orders: the plans can be refused, the order stays fulfilled", () => {
  const offered = supply(taken(), 200, 12).state;
  const { state } = act(offered, { type: "refusePlans" });
  assertEquals(state.offer, undefined);
  assertEquals(state.unlocks, []);
  assertEquals(state.ordersDone, ["o1"]);
  assertEquals(state.plansRefused, 3);
  assertEquals(parse(serialize(state)).state, state);
  assertEquals(refusedAs(act(state, { type: "refusePlans" }).events), "plan_unknown");
  // the next order can be taken
  const two = checkRules({ ...raw, orders: [...raw.orders, { ...raw.orders[0], id: "o2" }] }).rules;
  assertEquals(reduce(state, { type: "takeOrder", order: "o2" }, two).state.order, { id: "o2", held: 0 });
});

Deno.test("orders: plans not chosen or refused are researched later, the games meet again", () => {
  const offered = supply(taken(), 200, 12).state;
  const ends = [
    act(offered, { type: "choosePlan", plan: offered.offer![0] }).state,
    act(offered, { type: "choosePlan", plan: offered.offer![1] }).state,
    act(offered, { type: "refusePlans" }).state,
  ].map((s) => [...researchTheRest(s).unlocks].sort());
  for (const e of ends) assertEquals(e, [...PLANS].sort());
});
