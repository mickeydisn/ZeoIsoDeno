/** Storages and carriers by age (`settings.ageWork`, carriers/homeStore.ts): the real rules plus the setting, the carriers alone. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { carriersByAge, missingCarriers } from "../carriers/homeStore.ts";
import { stepPorter } from "../carriers/porters.ts";
import type { Ctx } from "../ctx.ts";
import { amountOf } from "../goods/piles.ts";
import { checkRules } from "../rules.ts";
import { newGame } from "../state.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

const AGE_WORK = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };
const raw = JSON.parse(await readGameText());
const read = (ageWork?: unknown): Rules => {
  const text = structuredClone(raw);
  if (ageWork) text.settings.ageWork = ageWork;
  else delete text.settings.ageWork;
  return checkRules(text).rules!;
};
const rules = read(AGE_WORK), plain = read();

type Stock = Record<string, number>;
const stacks = (x: Stock) => Object.entries(x).map(([id, n]) => ({ id, n }));

/** A town along one path: buildings at y = 0, the path under them. */
function town() {
  const s: GameState = { ...newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), age: 4, placed: [], citizens: [] };
  for (let x = 0; x <= 80; x++) s.paths[`${x},1`] = true;
  let id = 1;
  const add = (build: string, x: number, more: Partial<Placed> = {}): Placed => {
    const p: Placed = { id: id++, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
    s.placed.push(p);
    return p;
  };
  /** A storage quarter with its relay and carriers (`crew`: how many). */
  const store = (build: string, x: number, stock: Stock = {}, crew = 1) => {
    const depot = add(build, x, { store: stacks(stock) });
    const relay = add("relay", x + 2, { part: { of: depot.id, kind: "relay", n: 1 } as Placed["part"] });
    for (let n = 0; n < crew; n++) {
      s.citizens.push({ id: 1000 + id++, name: "a", home: relay.id, job: relay.id, depot: null, phase: "wait", x: relay.x, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null, at: relay.id });
    }
    return { depot, relay };
  };
  return { s, add, store };
}

/** Steps the carriers for `seconds`; `seen` is told each step. */
function run(s: GameState, seconds: number, r: Rules = rules, seen: (z: Citizen) => void = () => {}, work: () => void = () => {}) {
  s.nextId = 5000;
  const c: Ctx = { s, rules: r, events: [] };
  for (let t = 0; t < seconds; t += 0.25) {
    s.time += 0.25;
    for (const z of s.citizens) stepPorter(c, z, 0.25), seen(z);
    work();
  }
  return c;
}

const fed = (c: Ctx) => c.events.flatMap((e) => e.type === "fed" ? [e.item] : []);

Deno.test("a carrier carries his band alone: the planks of age 2 are left to the others", () => {
  const t = town(), a = t.store("grow_store1", 2, { plank: 40, wood: 40 });
  const shop = t.add("carpenter", 20), user = t.add("engraver", 30);
  const c = run(t.s, 200);
  assert(fed(c).includes("wood"));
  assert(!fed(c).includes("plank"), "age 1 carriers must not carry planks");
  assertEquals([user.input.length, amountOf(a.depot.store, "plank")], [0, 40]);
  assert(amountOf(shop.input, "wood") > 0);
});

Deno.test("every trip has his storage at one end, and workshops of a chain produce through the storages", () => {
  const t = town(), low = t.store("grow_store1", 2, { wood: 60, flax: 20 }), high = t.store("grow_store2", 10);
  const shop = t.add("carpenter", 40), user = t.add("engraver", 44);
  const make = (p: Placed, from: Stock, to: Stock) => {
    if (Object.entries(from).some(([id, n]) => amountOf(p.input, id) < n) || p.store.some((x) => x.n >= 6)) return;
    for (const [id, n] of Object.entries(from)) p.input.find((x) => x.id === id)!.n -= n;
    for (const [id, n] of Object.entries(to)) {
      const st = p.store.find((x) => x.id === id);
      if (st) st.n += n;
      else p.store.push({ id, n });
    }
  };
  const depots = new Set([low.depot.id, high.depot.id]), works = new Set([shop.id, user.id]);
  let made = 0;
  run(t.s, 900, rules, (z) => {
    const trip = z.trip;
    if (trip && trip.source !== null && trip.source !== trip.work) assert(depots.has(trip.source) || depots.has(trip.work), "a trip with no storage");
    if (z.phase === "toStore") assert(!works.has(z.depot!), "carried straight to a workshop");
  }, () => {
    make(shop, { wood: 2 }, { plank: 1 });
    const before = amountOf(user.store, "bark");
    make(user, { plank: 1, flax: 1 }, { bark: 2 });
    made += amountOf(user.store, "bark") - before;
  });
  assert(made > 0, "the second workshop made nothing");
  assert(amountOf(high.depot.store, "bark") > 0, "what was made came back to its storage");
});

Deno.test("a reserve without carriers is served, as if theirs, by the carriers of its items", () => {
  const t = town();
  t.store("grow_store1", 2);
  t.store("grow_store2", 10);
  const pile = t.add("woodpile", 24, { store: stacks({ wood: 30 }) }), shop = t.add("carpenter", 40);
  const c = run(t.s, 150);
  assert(fed(c).includes("wood"));
  assert(amountOf(pile.store, "wood") < 30 && amountOf(shop.input, "wood") > 0);
});

Deno.test("no storage has room: the output stays, nobody collects to put it back", () => {
  const t = town(), a = t.store("grow_store1", 2, { rope: 400 });
  const shop = t.add("ropewalk", 20, { store: stacks({ rope: 8 }) });
  let carried = 0;
  run(t.s, 200, rules, (z) => carried += z.carry ? 1 : 0);
  assertEquals([carried, amountOf(shop.store, "rope"), amountOf(a.depot.store, "rope")], [0, 8, 400]);
});

Deno.test("a load that has no storage of his any more goes to any reserve that takes it", () => {
  const t = town();
  t.store("grow_store1", 2);
  const high = t.store("grow_store2", 10, {}, 0);
  const z = t.s.citizens[0];
  z.carry = { id: "plank", n: 2 };
  run(t.s, 60);
  assertEquals([z.carry, amountOf(high.depot.store, "plank")], [null, 2]);
});

Deno.test("missingCarriers names what no manned storage carries", () => {
  const t = town();
  t.store("grow_store1", 2);
  t.add("carpenter", 20);
  const got = missingCarriers(t.s, rules);
  assert(got.items.includes("plank") && !got.items.includes("wood"), got.items.join());
  assert(got.ages.includes(2));
  t.store("grow_store2", 40);
  t.s.time += 2;
  assert(!missingCarriers(t.s, rules).items.includes("plank"));
  assertEquals(missingCarriers(t.s, plain), { ages: [], items: [] });
});

Deno.test("carriersByAge gives places, people and what waits by storage band", () => {
  const t = town();
  t.store("grow_store1", 2);
  t.store("grow_store2", 10, {}, 2);
  t.add("carpenter", 20, { store: stacks({ plank: 5 }) });
  t.add("ropewalk", 30, { store: stacks({ rope: 3 }) });
  const got = carriersByAge(t.s, rules).map((b) => [b.from, b.to, b.people, b.waiting]);
  assertEquals(got, [[1, 1, 1, 3], [2, 2, 2, 5]]);
  assertEquals(carriersByAge(t.s, plain), []);
});

Deno.test("without the setting, as before: planks are carried, and workshop to workshop", () => {
  const t = town();
  t.store("grow_store1", 2, { flax: 20 });
  const shop = t.add("carpenter", 40, { store: stacks({ plank: 8 }), conf: { off: true } }), user = t.add("engraver", 44);
  let direct = false;
  run(t.s, 150, plain, (z) => direct ||= z.trip?.source === shop.id && z.trip.work === user.id);
  assert(direct && amountOf(user.input, "plank") > 0, "the direct chain");
});

Deno.test("a heap goes to his storage first, even with a building that uses it next door", () => {
  const t = town(), a = t.store("grow_store2", 2);
  const shop = t.add("carpenter", 30, { by: stacks({ sawdust: 12 }), conf: { off: true } });
  run(t.s, 120);
  assertEquals([amountOf(shop.by!, "sawdust"), amountOf(a.depot.store, "sawdust")], [0, 12]);
});

Deno.test("exchanges between reserves: only with his storage at one end and an item he carries", () => {
  const t = town();
  t.store("grow_store1", 2);
  const out = t.add("woodpile", 20, { store: stacks({ plank: 20 }), conf: { flow: "out" } });
  const other = t.add("grow_store2", 30);
  run(t.s, 120);
  assertEquals([amountOf(out.store, "plank"), amountOf(other.store, "plank")], [20, 0]);
});
