/** The one score of the trips (`settings.haul.choice`, carriers/scoreChoice.ts): the real rules, one carrier. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { plan } from "../carriers/tripChoice.ts";
import type { Ctx } from "../ctx.ts";
import { checkRules } from "../rules.ts";
import { formatRules } from "../rules/format.ts";
import { newGame } from "../state.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

const CHOICE = { distance: 1, fill: 40, wait: 0.1 };
const raw = JSON.parse(await readGameText());
const read = (choice?: unknown): Rules => {
  const text = structuredClone(raw);
  delete text.settings.ageWork;
  delete text.settings.workshopStock;
  text.settings.haul = { most: 60, bonusMost: 0.4, half: true, outStock: true, ...(choice ? { choice } : {}) };
  return checkRules(text).rules!;
};
const rules = read(CHOICE), before = read();
const carpenter = rules.builds.find((b) => b.id === "carpenter")!.workshop!;

/** A storage full of wood and its carrier, and carpenters at these places along a path. `full`: input and output. */
function town(r: Rules, shops: [x: number, input: number, output?: number, more?: Partial<Placed>][], planks = 0) {
  const s: GameState = { ...newGame(r, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), age: 4, placed: [], citizens: [] };
  for (let x = 0; x <= 60; x++) s.paths[`${x},1`] = true;
  let id = 1;
  const add = (build: string, x: number, more: Partial<Placed> = {}): Placed => {
    const p: Placed = { id: id++, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
    s.placed.push(p);
    return p;
  };
  const depot = add("grow_store2", 2, { store: [{ id: "wood", n: 200 }, ...(planks ? [{ id: "plank", n: planks }] : [])] });
  const relay = add("relay", 4, { part: { of: depot.id, kind: "relay", n: 1 } as Placed["part"] });
  const list = shops.map(([x, input, output, more], i) => {
    const p = add("carpenter", x, { input: input ? [{ id: "wood", n: input }] : [], store: output ? [{ id: "plank", n: output }] : [], ...more });
    s.citizens.push({ id: 2000 + i, job: p.id } as Citizen); // (manned: what it makes is waited for)
    return p;
  });
  const cit: Citizen = { id: 1000, name: "a", home: relay.id, job: relay.id, depot: null, phase: "wait", x: relay.x, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null, at: relay.id };
  s.citizens.push(cit);
  s.time = 2000;
  return { s, cit, list };
}

/** The workshop the carrier sets out for (its index in the town), or null. */
function chosen(r: Rules, t: ReturnType<typeof town>): number | null {
  const c: Ctx = { s: t.s, rules: r, events: [] };
  plan(c, t.cit);
  return t.cit.trip ? t.list.findIndex((p) => p.id === t.cit.trip!.work) : null;
}
const full = carpenter.outCap, inCap = carpenter.inCap;

Deno.test("the weights are read, written back, and refused when wrong", () => {
  assertEquals(rules.settings.haul!.choice, CHOICE);
  assertEquals(JSON.parse(formatRules(rules)).settings.haul.choice, CHOICE);
  assertEquals(before.settings.haul!.choice, undefined);
  const bad = structuredClone(raw);
  bad.settings.haul = { most: 60, bonusMost: 0.4, half: true, outStock: true, choice: { distance: 0, fill: -1, wait: 0 } };
  assert(checkRules(bad).problems.length > checkRules(raw).problems.length);
});

Deno.test("of two as empty, the near one is fed", () => {
  assertEquals(chosen(rules, town(rules, [[50, 0], [10, 0]])), 1);
});

Deno.test("fill breaks a near tie, and a nearly empty input beats a half full output a little closer", () => {
  assertEquals(chosen(rules, town(rules, [[20, Math.floor(inCap / 2)], [22, 0]])), 1);
  assertEquals(chosen(rules, town(rules, [[20, inCap, Math.ceil(full / 2)], [26, 0]], 30)), 1);
});

Deno.test("a blocked workshop counts as full, no longer as first", () => {
  assertEquals(chosen(rules, town(rules, [[50, inCap, full], [10, 0]])), 1);
  assertEquals(chosen(before, town(before, [[50, inCap, full], [10, 0]])), 0);
});

Deno.test("goods at their limit are left where they are", () => {
  const more = { conf: { stopAt: 60 } };
  assertEquals(chosen(rules, town(rules, [[10, inCap, full, more]], 60)), null);
  assertEquals(chosen(rules, town(rules, [[10, inCap, full, more]], 10)), 0);
});

Deno.test("the player's priority comes first", () => {
  assertEquals(chosen(rules, town(rules, [[10, 0], [50, 0, 0, { conf: { priority: 2 } }]])), 1);
});

Deno.test("one that has waited long is served, however far", () => {
  const t = town(rules, [[10, 0], [50, 0, 0, { waiting: 1400 }]]);
  assertEquals(chosen(rules, t), 1);
  assertEquals([t.list[0].waiting, t.list[1].waiting], [2000, undefined]);
});

Deno.test("without the weights nothing waits on the buildings", () => {
  const t = town(before, [[10, 0], [50, 0]]);
  assertEquals(chosen(before, t), 0);
  assert(t.list.every((p) => p.waiting === undefined));
});

Deno.test("a quarter that waits for its order stands with the urgent workshops: the nearer is served", () => {
  const urgent = { conf: { priority: 2 as const } };
  const quarter = (x: number) => {
    const kind = rules.builds.find((b) => b.id === "grow_craft1")!.grows!.kinds.find((k) => k.cost?.some((c) => c.id === "wood"))!;
    const t = town(rules, [[x === 10 ? 50 : 10, 0, 0, urgent], [x, 0]]);
    Object.assign(t.list[1], { build: "grow_craft1", grow: { done: [], grown: [], closed: [], order: { units: [{ kind: kind.id, n: 1 }], got: [] } } });
    return t;
  };
  assertEquals([chosen(rules, quarter(10)), chosen(rules, quarter(50))], [1, 0]);
});
