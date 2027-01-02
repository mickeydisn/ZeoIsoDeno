import { assert } from "@std/assert";
import { playRules } from "../../../server/play/playRules.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { Quarters } from "../mayor/place/quarters.ts";
import { newGame } from "../state.ts";

const rules = await playRules();
loadHabits(rules);

/** One quarter of workshops holding `held`, a city that has all it needs, and the mayor wanting `wanted`. */
function order(build: string, level: number, held: string[], wanted: string[], kind: string) {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), grow = rules.builds.find((b) => b.id === build)!;
  s.age = grow.age;
  s.unlocks = rules.unlocks.map((u) => u.id);
  const q = { id: 1, build, level, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: true, input: [], store: [], grow: { done: held.map((k) => ({ kind: k, n: 1 })), grown: [{}] } };
  s.placed.push(q as never);
  let sent: string[] = [];
  const p = {
    at: () => q, send: (a: { units: { kind: string }[] }) => (sent = a.units.map((u) => u.kind), [{ type: "growOrdered" }]),
    s, rules, world: { view: {} }, have: () => 999, lacks: () => null, parts: () => [], def: (id: string) => rules.builds.find((b) => b.id === id)!,
    all: (id: string) => s.placed.filter((x) => x.build === id), land: { isOutpost: () => false, beyond: () => false },
  };
  const quarters = new Quarters(p as never), of = (k: string) => grow.grows!.kinds.find((x) => x.id === k)!;
  Object.assign(p, { quarters });
  quarters.wanted = new Set(wanted.map((k) => of(k).gives!.work!.build));
  const act = quarters.more([{ grow, kind: of(kind) }]);
  assert(act?.do === "pay" && act.sort === "piece", `${kind}: ${JSON.stringify(act)} ${[...quarters.refusals]}`);
  act.run().next();
  return sent;
}

Deno.test("mayor: the glass the steel waits for is not refused for the sake of the steel", () => {
  assert(order("grow_craft4", 1, ["forge3"], ["cone4", "steel4"], "cone4").includes("cone4"));
});

Deno.test("mayor: an engine is not refused because its slots are kept for those that need it", () => {
  assert(order("grow_craft5", 1, [], ["engine5", "arm5", "foundry5", "saw5"], "engine5").includes("engine5"));
});

Deno.test("mayor: a quarter known to have no ground is passed over, then one more is founded", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), grow = rules.builds.find((b) => b.id === "grow_craft4")!;
  s.age = grow.age;
  s.unlocks = rules.unlocks.map((u) => u.id);
  for (const id of [1, 2]) s.placed.push({ id, build: grow.id, level: 4, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: true, input: [], store: [], grow: { done: [], grown: [{}] } } as never);
  const p = {
    s, rules, world: { view: {} }, have: () => 999, lacks: () => null, parts: () => [], cost: () => [], def: (id: string) => rules.builds.find((b) => b.id === id)!,
    at: (id: number) => s.placed.find((q) => q.id === id), all: (id: string) => s.placed.filter((x) => x.build === id), land: { isOutpost: () => false, beyond: () => false, hidden: () => null },
  };
  const quarters = new Quarters(p as never), kind = grow.grows!.kinds.find((k) => k.id === "cone4")!, out = new Set<number>();
  Object.assign(p, { quarters });
  quarters.wanted = new Set([kind.gives!.work!.build]);
  quarters.missed = (act) => out.has(act.at!);
  const next = () => quarters.more([{ grow, kind }]) as { sort: string; at?: number };
  const first = next().at!;
  out.add(first);
  assert(next().sort === "piece" && next().at !== first);
  out.add(1).add(2);
  assert(next().sort === "quarter", JSON.stringify(next()));
});

Deno.test("mayor: no quarter is founded whose first block waits for a thing nobody makes, but for homes: some live there at once", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), home = (n: number) => rules.builds.find((b) => b.id === `grow_home${n}`)!;
  s.age = 6;
  s.unlocks = rules.unlocks.map((u) => u.id);
  const first = home(6).grows!.kinds.find((k) => k.id === home(6).grows!.first)!, rare = first.cost!.find((c) => c.id === "steel")!;
  let held = 0;
  const p = {
    s, rules, world: { view: {} }, have: (id: string) => id === rare.id ? held : 999, lacks: () => null, parts: () => [], cost: () => [],
    def: (id: string) => rules.builds.find((b) => b.id === id)!, at: () => undefined, all: () => [], land: { isOutpost: () => false, beyond: () => false, hidden: () => null },
  };
  const quarters = new Quarters(p as never);
  Object.assign(p, { quarters });
  const ways = [6, 5].map((n) => ({ grow: home(n), kind: home(n).grows!.kinds.find((k) => k.id === home(n).grows!.first)! }));
  const houses = home(6).houses;
  const found = (list = ways) => quarters.more(list) as { build: string; cost: { id: string }[] };
  assert(found().build === "grow_home6", JSON.stringify(found()));
  home(6).houses = undefined;
  assert(found().build === "grow_home5", JSON.stringify(found()));
  // no other sort: the price says what lacks
  assert(found(ways.slice(0, 1)).cost.some((c) => c.id === rare.id));
  held = 99;
  assert(found().build === "grow_home6");
  home(6).houses = houses;
});
