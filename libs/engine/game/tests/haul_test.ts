/** Loads and stocks (`settings.haul`, carriers/haul.ts): the real rules plus the setting, the carriers alone. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { wantsFeed } from "../carriers/haul.ts";
import { stepPorter } from "../carriers/porters.ts";
import { promisedBy } from "../carriers/promised.ts";
import { carterLoad } from "../carriers/transport.ts";
import type { Ctx } from "../ctx.ts";
import { amountOf } from "../goods/piles.ts";
import { backRoom, outCapOf } from "../goods/workshopStock.ts";
import { takeJob } from "../people/jobs.ts";
import { carryOf, takesOf } from "../research/effects.ts";
import { checkRules } from "../rules.ts";
import { formatRules } from "../rules/format.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame } from "../state.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

const HAUL = { most: 60, bonusMost: 0.4, half: true, outStock: true };
const AGE_WORK = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };
const raw = JSON.parse(await readGameText());
const read = (haul: unknown, ageWork?: unknown): Rules => {
  const text = structuredClone(raw);
  delete text.settings.haul;
  delete text.settings.ageWork;
  if (haul) text.settings.haul = haul;
  if (ageWork) text.settings.ageWork = ageWork;
  text.settings.workshopStock = { perWorkshop: 1, most: 60 };
  return checkRules(text).rules!;
};
const rules = read(HAUL), plain = read(null);

/** A storage with its carrier and one carpenter along a path; `yard`: the carpenter is a part of a craft quarter. */
function town(r: Rules, stock: number, out = 0, yard = false) {
  const s: GameState = { ...newGame(r, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), age: 4, placed: [], citizens: [] };
  for (let x = 0; x <= 40; x++) s.paths[`${x},1`] = true;
  let id = 1;
  const add = (build: string, x: number, more: Partial<Placed> = {}): Placed => {
    const p: Placed = { id: id++, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
    s.placed.push(p);
    return p;
  };
  // (planks are of age 2)
  const depot = add(out ? "grow_store2" : "grow_store1", 2, { store: [{ id: "wood", n: stock }] });
  const relay = add("relay", 4, { part: { of: depot.id, kind: "relay", n: 1 } as Placed["part"] });
  const quarter = yard ? add("grow_craft1", 18) : null;
  const shop = add("carpenter", 20, { ...(quarter ? { part: { of: quarter.id, kind: "x" } as unknown as Placed["part"] } : {}) });
  if (out) shop.store = [{ id: "plank", n: out }];
  const cit: Citizen = { id: 1000, name: "a", home: relay.id, job: relay.id, depot: null, phase: "wait", x: relay.x, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null, at: relay.id };
  s.citizens.push(cit);
  s.nextId = 5000;
  return { s, depot, relay, shop, cit };
}

function run(s: GameState, r: Rules, seconds: number) {
  const c: Ctx = { s, rules: r, events: [] };
  for (let t = 0; t < seconds; t += 0.25) {
    s.time += 0.25;
    for (const z of s.citizens) stepPorter(c, z, 0.25);
  }
  return c;
}
const trips = (c: Ctx, type: "fed" | "stored") => c.events.flatMap((e) => e.type === type ? [e.n] : []);
const batch = rules.builds.find((b) => b.id === "carpenter")!.workshop!.in[0].n;

Deno.test("the setting is read, written back, and refused when wrong", () => {
  assertEquals([rules.settings.haul, plain.settings.haul], [HAUL, undefined]);
  assertEquals(JSON.parse(formatRules(rules)).settings.haul, HAUL);
  const bad = structuredClone(raw);
  bad.settings.haul = { most: 60, bonusMost: 0.4 };
  assert(checkRules(bad).problems.length > checkRules(raw).problems.length);
});

Deno.test("no load is over the cap, whatever adds to it", () => {
  const strong = { ...rules, settings: { ...rules.settings, carry: 50 } }, free = { ...strong, settings: { ...strong.settings, haul: undefined } };
  const t = town(strong, 0);
  t.depot.equip = 3;
  assert(carryOf(t.s, free, t.relay) > 60 && takesOf(t.s, free, t.cit, t.relay) > 60);
  assertEquals([carryOf(t.s, strong, t.relay), takesOf(t.s, strong, t.cit, t.relay), takesOf(t.s, strong, t.cit, t.relay, 2)], [60, 60, 60]);
  const carter = strong.builds.find((b) => b.carry)!;
  const at: Placed = { ...t.relay, id: 99, build: carter.id, part: undefined };
  assertEquals(carterLoad(t.s, strong, at, t.depot), 60);
});

Deno.test("an input is left until half empty, then filled until full with small loads", () => {
  const t = town(rules, 200), inCap = rules.builds.find((b) => b.id === "carpenter")!.workshop!.inCap;
  t.shop.input = [{ id: "wood", n: Math.floor(inCap / 2) + 1 }];
  assertEquals(trips(run(t.s, rules, 60), "fed"), []);
  t.shop.input = [{ id: "wood", n: Math.floor(inCap / 2) }];
  const c = run(t.s, rules, 400);
  assert(trips(c, "fed").length >= 2, `${trips(c, "fed")}`);
  assert(inCap - amountOf(t.shop.input, "wood") < batch, `${amountOf(t.shop.input, "wood")}/${inCap}`);
  assertEquals(t.shop.filling, undefined);
});

Deno.test("the filling is kept by a save; under a batch, sites, schools and small inputs ask at once", () => {
  const t = town(rules, 0);
  const c: Ctx = { s: t.s, rules, events: [] };
  t.shop.input = [{ id: "wood", n: 5 }];
  assert(wantsFeed(c, t.shop, "wood", 2, 24, 5));
  assertEquals(t.shop.filling, ["wood"]);
  assertEquals(parse(serialize(t.s)).state!.placed.find((p) => p.id === t.shop.id)!.filling, ["wood"]);
  assert(wantsFeed(c, t.shop, "wood", 2, 24, 18), "what is on its way does not end the filling");
  delete t.shop.filling;
  assert(!wantsFeed(c, t.shop, "wood", 2, 24, 18));
  assert(wantsFeed(c, t.shop, "wood", 20, 24, 18), "under a batch");
  assert(wantsFeed(c, t.shop, "wood", 12, 24, 18), "half is not over a batch");
  const school = rules.builds.find((b) => b.school)!, site = rules.builds.find((b) => b.grows)!;
  for (const def of [school, site]) assert(wantsFeed(c, { ...t.shop, build: def.id }, "wood", 1, 24, 20));
});

Deno.test("an output waits for half a load; stalled or off, it is emptied of anything", () => {
  const strong = { ...rules, settings: { ...rules.settings, carry: 12 } };
  const working = (out: number) => {
    const t = town(strong, 0, out);
    t.shop.cycle = 1;
    return trips(run(t.s, strong, 100), "stored");
  };
  assertEquals([working(5), working(6)], [[], [6]]);
  const stalled = town(strong, 0, 1);
  assertEquals(trips(run(stalled.s, strong, 100), "stored"), [1], "no wood and nobody: what it made is fetched");
  const off = town(strong, 0, 1);
  off.shop.cycle = 1;
  off.shop.conf = { off: true };
  assertEquals(trips(run(off.s, strong, 100), "stored"), [1]);
});

Deno.test("a full output is emptied first even under half a load", () => {
  const strong = { ...rules, settings: { ...rules.settings, carry: 60 } };
  const t = town(strong, 0, 1);
  t.shop.store = [{ id: "plank", n: outCapOf(t.s, strong, t.shop) }];
  t.shop.cycle = 1;
  assert(trips(run(t.s, strong, 100), "stored").length > 0);
});

Deno.test("an output holds as much as an input, never less than its outCap; without the setting, its outCap", () => {
  const t = town(rules, 0, 0, true), own = rules.builds.find((b) => b.id === "carpenter")!.workshop!.outCap;
  assertEquals(outCapOf(t.s, rules, t.shop), Math.max(own, 24));
  assertEquals(outCapOf(t.s, plain, t.shop), own);
  assertEquals(outCapOf(t.s, rules, { ...t.shop, part: undefined }), own);
  t.shop.store = [{ id: "plank", n: own }];
  assertEquals(backRoom(t.s, rules, t.shop, "plank"), Math.max(own, 24) - own);
});

Deno.test("with ageWork the same rules hold: fed from half empty, through his storage", () => {
  const aged = read(HAUL, AGE_WORK), t = town(aged, 100);
  const inCap = aged.builds.find((b) => b.id === "carpenter")!.workshop!.inCap;
  t.shop.input = [{ id: "wood", n: Math.floor(inCap / 2) + 1 }];
  assertEquals(trips(run(t.s, aged, 60), "fed"), []);
  t.shop.input = [];
  run(t.s, aged, 400);
  assert(inCap - amountOf(t.shop.input, "wood") < batch);
});

Deno.test("absent, nothing changes: any room for a batch is filled and one piece of output is fetched", () => {
  const t = town(plain, 100);
  t.shop.input = [{ id: "wood", n: 12 - batch }];
  assert(trips(run(t.s, plain, 100), "fed").length > 0);
  assertEquals(t.shop.filling, undefined);
});

Deno.test("haul: a helper who takes a job no longer promises what it went to fetch", () => {
  const t = town(rules, 100), c: Ctx = { s: t.s, rules, events: [] };
  const helper: Citizen = { ...t.cit, id: 1001, job: null, phase: "fetch", trip: { work: t.shop.id, source: t.depot.id, item: "wood" } };
  t.s.citizens.push(helper);
  const coming = () => promisedBy({ s: t.s, rules, events: [] }, t.cit).works.get(t.shop.id)?.get("wood") ?? 0;
  assert(coming() > 0);
  takeJob(c, helper, t.relay, null);
  assertEquals([helper.trip, coming()], [undefined, 0]);
  // (a save of before may still hold such a trip)
  helper.trip = { work: t.shop.id, source: t.depot.id, item: "wood" };
  assertEquals(coming(), 0);
});
