import { assert, assertEquals } from "@std/assert";
import { loadHabits } from "../mayor/know/habits.ts";
import { Demand } from "../mayor/know/demand.ts";
import { Posts } from "../mayor/know/posts.ts";
import type { Knowledge } from "../mayor/know/knowledge.ts";
import { harvestRuleFor } from "../rules/lookup.ts";
import type { BuildDef } from "../types.ts";
import { playRules } from "../../../server/play/playRules.ts";

const rules = await playRules();
loadHabits(rules);

/** A town of one workshop and its figures; `sower`: a field or a nursery whose people wait for what they plant. */
function town(shop?: string, sower?: string) {
  const def = shop ? rules.builds.find((b) => b.id === shop)! : rules.builds.find((b) => !b.tableOf && !b.hidden && b.workshop?.in.length === 1 && b.workshop.out.length === 1)!;
  const [input] = def.workshop!.in, [output] = def.workshop!.out, q = { id: 1, build: def.id, x: 0, y: 0, built: true, conf: {}, input: [], store: [] };
  const stock: Record<string, number> = { [input.id]: 40 }, worker = { job: 1 as number, why: undefined as { code: string } | undefined };
  const s = { age: def.age, time: 0, unlocks: [], done: [], placed: [q], citizens: [worker, ...Array.from({ length: 9 }, () => ({ job: null }))] };
  const sows = rules.builds.find((b) => b.id === sower);
  if (sows) s.citizens[1] = { job: 2, why: { code: "no_seed" } };
  const p = { s, rules, def: (id: string) => id === sower ? sows : def, at: (id: number) => id === 2 ? { id, build: sower } : q, have: (id: string) => stock[id] ?? 0, stored: (id: string) => stock[id] ?? 0, heaped: () => 0, role: () => [], quarters: { of: () => [], owed: () => [] }, land: { isOutpost: () => false } };
  const k = {
    p, goals: [], outlook: null, lacking: null, bill: { need: new Map([[output.id, 30]]), monuments: [], recipes: new Map() },
    daily: { note: { turn: 1 }, larder: () => ({ share: 0, stock: 0, mouths: 0 }) },
    keep: () => 60, full: () => false, reserves: () => [], grown: (b: BuildDef) => harvestRuleFor(rules, b.planter!.sheet, b.planter!.label)?.gives?.id, crew: () => 1, trades: { takes: () => 0 },
  } as unknown as Knowledge;
  Object.assign(k, { demand: new Demand(k) });
  return { posts: new Posts(k), k, stock, input: input.id, worker };
}

Deno.test("mayor: the same state planned twice gives the same plan", () => {
  const { posts, k } = town();
  posts.look();
  const first = structuredClone(posts.table);
  assert(first.get(1)!.crew! > 0);
  k.daily.note.turn++;
  posts.look();
  assertEquals(posts.table, first);
});

Deno.test("mayor: a workshop that empties for a moment does not change the plan", () => {
  const { posts, stock, input, worker } = town();
  posts.look();
  const first = posts.table;
  stock[input] = 0, worker.why = { code: "input_empty" };
  posts.look();
  assert(posts.table === first);
});

Deno.test("mayor: what eats the last of a seed stops, not what takes the wood of the trees that seed gives", () => {
  const crew = (shop: string, sower: string) => {
    const { posts, stock, input } = town(shop, sower);
    stock[input] = 0;
    posts.look();
    return posts.table.get(1)!.crew!;
  };
  assertEquals(crew("ropewalk", "fiber_field"), 0);
  assert(crew("carpenter", "nursery_tree") > 0);
});
