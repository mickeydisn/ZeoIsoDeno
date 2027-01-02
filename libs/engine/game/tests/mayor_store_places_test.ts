/** The mayor shares out the places of the storages by age (mayor/act/places.ts): the real rules plus the setting. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { applyConf } from "../conf.ts";
import { shareOut } from "../mayor/act/places.ts";
import { loadHabits, STOCKS } from "../mayor/know/habits.ts";
import { capOf } from "../mayor/know/keep.ts";
import type { Knowledge } from "../mayor/know/knowledge.ts";
import { Memory } from "../mayor/know/memory.ts";
import { checkRules } from "../rules.ts";
import { itemAge } from "../sites/levels.ts";
import { newGame } from "../state.ts";
import type { BuildDef, Placed, Rules } from "../types.ts";

const raw = JSON.parse(await readGameText());
raw.settings.ageWork = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };
const base = checkRules(raw).rules!;
loadHabits(base);
const things = base.items.map((i) => i.id).filter((id) => itemAge(base, id) === 2).slice(0, 4);
const [much, some, little] = things;

/** A storage of age 2 with `places` stacks, and one maker for each thing. */
function town(places: number, keep: Record<string, number>, makers = [much, some, little]) {
  const depot = { id: "t_store", role: "depot", age: 2, storeAge: 2, capacity: places * 60, grows: { family: "store", kinds: [] }, cost: [] };
  const shops = makers.map((item) => ({ id: `t_${item}`, role: "workshop", age: 2, workshop: { in: [], out: [{ id: item, n: 1 }], seconds: 10, outCap: 8 }, cost: [] }));
  const rules = { ...base, builds: [...base.builds, depot, ...shops] as unknown as BuildDef[] } as Rules;
  const s = { ...newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), age: 2, time: 1000, placed: [] as Placed[], citizens: [] };
  const add = (build: string): Placed => {
    const q = { id: s.placed.length + 1, build, x: s.placed.length, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: true, store: [], input: [] } as unknown as Placed;
    s.placed.push(q);
    return q;
  };
  const store = add("t_store");
  makers.forEach((item) => add(`t_${item}`));
  let orders = 0;
  const def = (id: string) => rules.builds.find((b) => b.id === id)!, at = (id: number) => s.placed.find((q) => q.id === id);
  const p = {
    s, rules, def, at, parts: () => [], land: { isOutpost: () => false }, depots: () => s.placed.filter((q) => def(q.build).role === "depot"),
    send: (a: { id: number; set: Parameters<typeof applyConf>[2] }) => (orders++, applyConf(rules, at(a.id)!, a.set) ? [{ type: "refused" }] : []),
  };
  const k = { p, age: 2, memory: new Memory(() => s.time), given: new Map<string, number>(), bill: { need: new Map() }, outlook: { links: [], keep: new Map(Object.entries(keep)) } } as unknown as Knowledge;
  return { k, s, store, orders: () => orders };
}

const need = { [much]: 300, [some]: 100, [little]: 0 };

Deno.test("mayor: each thing has a stack, then more by need, never more than the places", () => {
  const { k, store } = town(8, need);
  shareOut(k);
  // the storage itself stays open to all: a list would keep its carriers from the rest
  assertEquals(store.conf?.stacks, undefined);
  const got = Object.fromEntries(k.given);
  assert(got[little] >= 1 && got[much] > got[some] && got[some] > got[little], JSON.stringify(got));
  assertEquals(Object.values(got).reduce((a, b) => a + b, 0), 8);
});

Deno.test("mayor: few places cut the spare pile of production, never its need", () => {
  const { k } = town(5, need);
  assertEquals(capOf(k, much), 360);
  shareOut(k);
  assert(k.given.get(much)! < 5);
  assertEquals(capOf(k, much), 300);
});

Deno.test("mayor: what the player set stays, and nothing changes too often", () => {
  const his = town(8, need);
  his.store.conf = { stacks: { [some]: 2 } };
  shareOut(his.k);
  assertEquals([his.store.conf.stacks, his.orders()], [{ [some]: 2 }, 0]);
  assertEquals(his.k.given.get(some), 2);
  const { k, s } = town(8, need);
  shareOut(k);
  const first = [...k.given];
  k.outlook!.keep.set(little, 900);
  shareOut(k);
  assertEquals([...k.given], first);
  s.time += STOCKS.rest + 1;
  shareOut(k);
  assert(k.given.get(little)! > new Map(first).get(little)!);
});

Deno.test("mayor: an age lacks places only when its needs pass them", () => {
  const fine = town(20, need);
  shareOut(fine.k);
  assertEquals(fine.k.memory.stocks.short, {});
  const tight = town(4, need);
  shareOut(tight.k);
  assert(tight.k.memory.stocks.short[2] !== undefined);
});

Deno.test("mayor: more things than places: the storage stays open to all", () => {
  const { k, store } = town(2, need);
  shareOut(k);
  assertEquals(store.conf?.stacks, undefined);
  assert(k.memory.stocks.short[2] !== undefined);
});
