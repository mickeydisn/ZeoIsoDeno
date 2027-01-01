import { assert, assertEquals } from "@std/assert";
import { playRules } from "../../../server/play/playRules.ts";
import { Chores, ORDER_WAIT } from "../mayor/act/chores.ts";
import { Hands } from "../mayor/act/hands.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { Memory } from "../mayor/know/memory.ts";
import { newGame } from "../state.ts";

const rules = await playRules();
loadHabits(rules);

const run = <T>(steps: Generator<unknown, T>): T => {
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
};

/** A quarter that waits for 30 planks, `at` tiles from the reserve; the city has `city` of them, one carrier waits at its post. */
function town(at: number, city: number) {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const depot = rules.builds.find((b) => b.role === "depot")!, relay = rules.builds.find((b) => b.role === "relay")!;
  const put = (id: number, build: string, x: number) => ({ id, build, level: 1, x, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: true, input: [], store: [] as { id: string; n: number }[] });
  const store = put(1, depot.id, 0), post = put(2, relay.id, 2), q = { ...put(3, "grow", at), grow: { done: [], grown: [], closed: [], order: { units: [], got: [] } } };
  store.store.push({ id: "plank", n: city });
  const paths = Object.fromEntries(Array.from({ length: at + 2 }, (_, x) => [`${x},1`, true]));
  Object.assign(s, { placed: [store, post, q], paths, citizens: [{ id: 1, job: 2, phase: "wait" }] });
  // what the order lacks, said by its rules: one unit of a kind that costs planks
  const grows = { ...rules.builds.find((b) => b.grows)!.grows!, kinds: [{ id: "k", cost: [{ id: "plank", n: 30 }] }] };
  const own = { ...rules, builds: [...rules.builds.filter((b) => b.id !== "grow"), { ...rules.builds.find((b) => b.grows)!, id: "grow", grows }] };
  q.grow.order = { units: [{ kind: "k", n: 1 }], got: [] } as never;
  const sent: { missing: { n: number }[]; part?: boolean }[] = [];
  const p = Object.assign(Object.create(Hands.prototype), {
    s: Object.assign(s, { inventory: { size: 12, slots: [] } }), rules: own, land: { beyond: () => false, isOutpost: () => false }, quarters: { digs: () => false },
    depots: () => [store], role: () => [post], at: (id: number) => s.placed.find((x) => x.id === id),
    lacks: (cost: { id: string; n: number }[]) => cost.find((c) => c.n > store.store[0].n)?.id ?? null,
    *supplyRound(list: typeof sent) {
      sent.push(...list);
    },
  });
  const chores = new Chores({ p, memory: new Memory(() => s.time) } as never, {} as never);
  return { s, q, sent, grow: () => run(chores.grow()) };
}

Deno.test("mayor: a quarter near a reserve is left to an idle carrier, brought if none is idle", () => {
  const t = town(6, 99);
  t.grow();
  assertEquals(t.sent, []);
  t.s.citizens[0].phase = "toWork";
  t.s.time += 10;
  t.grow();
  assertEquals(t.sent.map((x) => x.missing.map((m) => m.n)), [[30]]);
});

Deno.test("mayor: a far quarter is served with all it lacks or not at all", () => {
  const short = town(60, 29), all = town(60, 30);
  short.grow(), all.grow();
  assertEquals(short.sent, []);
  assertEquals(all.sent.map((x) => x.missing.map((m) => m.n)), [[30]]);
});

Deno.test("mayor: an order left too long gets what there is", () => {
  const t = town(60, 12);
  t.grow();
  assertEquals(t.sent, []);
  t.s.time += ORDER_WAIT;
  t.grow();
  assert(t.sent.length === 1 && t.sent[0].part);
});

Deno.test("mayor: what the next block lacks is enough to leave", () => {
  const t = town(60, 30);
  t.q.grow.order = { units: [{ kind: "k", n: 3 }], got: [] } as never;
  t.grow();
  assertEquals(t.sent.map((x) => x.missing.map((m) => m.n)), [[30]]);
});

Deno.test("mayor: a level is served in the round though blocks wait", () => {
  const t = town(60, 99);
  t.s.placed.push({ id: 4, build: t.s.placed[0].build, level: 1, x: 62, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: true, input: [], store: [], rise: { due: [{ id: "plank", n: 14 }] } } as never);
  t.grow();
  assertEquals(t.sent.map((x) => x.missing.map((m) => m.n)), [[30], [14]]);
});

Deno.test("mayor: a price gone while loading places nothing, and the ground is not blamed", () => {
  const sent: string[] = [];
  const p = Object.assign(Object.create(Hands.prototype), {
    s: { inventory: { size: 12, slots: [] } }, rules,
    land: { camp: { x: 0, y: 0 }, spot: () => ({ x: 1, y: 1 }), hidden: () => null },
    def: (id: string) => ({ id }), cost: () => [{ id: "wood", n: 20 }, { id: "plank", n: 10 }], depots: () => [{}], have: () => 50,
    held: (id: string) => id === "wood" ? 20 : 0, send: (a: { type: string }) => (sent.push(a.type), []),
    *empty() {},
    *fetch() {
      return false;
    },
  }) as Hands;
  assertEquals(run(p.raise("house")), false);
  assertEquals([p.gone, sent], ["plank", []]);
});
