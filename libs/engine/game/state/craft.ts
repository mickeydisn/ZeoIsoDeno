/** Crafting by hand and the queue of crafts (moved from state.ts). */

import type { Ctx } from "../ctx.ts";
import { add, canAdd, count, pay, remove } from "../goods/inventory.ts";
import { centerOf } from "../roads/graph.ts";
import { buildOf, itemOf, nameOf, recipeOf, unlockOf } from "../rules/lookup.ts";
import { workingCount } from "../work/workshops.ts";
import { made, unused, used } from "../goods/stats.ts";
import { dist, Refusal } from "../common.ts";
import type { GameState, Job, Stack } from "../types.ts";

// ---------- craft ----------

/** A hand craft being planned: the bag and queue as they would be, and what is owed. */
interface Plan {
  inv: GameState["inventory"];
  queue: Job[];
  spent: Stack[];
}

export function craft(c: Ctx, recipeId: string, n: number) {
  const { s, rules } = c;
  const rec = recipeOf(rules, recipeId);
  if (!rec) throw new Refusal("unknown");
  if (rec.needs && !s.unlocks.includes(rec.needs)) throw new Refusal("needs_first", { name: rec.name, need: unlockOf(rules, rec.needs)?.name ?? rec.needs });
  if (rec.at !== "hand") {
    // a table part of a growing building counts too, but not while a worker makes a batch on it
    const all = s.placed.filter((p) => p.built && (p.build === rec.at || buildOf(rules, p.build)?.tableOf === rec.at));
    const tables = all.filter((p) => p.build === rec.at || p.cycle === undefined || !workingCount(s, p));
    const name = buildOf(rules, rec.at)?.name ?? rec.at;
    if (!all.length) throw new Refusal("no_table", { build: name });
    if (!tables.length) throw new Refusal("table_busy", { build: name });
    if (s.player && !tables.some((t) => dist(s.player!, centerOf(t)) <= rules.settings.tableReach)) {
      throw new Refusal("far_table", { build: name });
    }
  }
  const isTool = itemOf(rules, rec.out.id)?.tool === true;
  if (isTool && (s.tools.includes(rec.out.id) || s.queue.some((j) => j.recipe === rec.id))) {
    throw new Refusal("have_tool", { item: nameOf(rules, rec.out.id) });
  }
  const times = isTool ? 1 : Math.max(1, Math.min(50, Math.floor(n)));
  const plan: Plan = { inv: s.inventory, queue: [...s.queue], spent: [] };
  for (let i = 0; i < times; i++) planCraft(c, plan, rec.id, rec.at, 0);
  // all went well: keep it
  s.inventory = plan.inv;
  s.queue = plan.queue;
  for (const st of plan.spent) used(c, st.id, st.n);
  c.events.push({ type: "queued", recipe: rec.id, n: times });
}

/**
 * Queues one craft. What is in the bag is paid now. What is missing is made by queueing the
 * recipe that makes it (first, at the same place or by hand): it is owed, and paid when this
 * craft starts. Not enough of something that nothing makes: refused, and nothing changes.
 */
function planCraft(c: Ctx, plan: Plan, recipeId: string, at: string, depth: number) {
  const rules = c.rules;
  const rec = recipeOf(rules, recipeId)!;
  const paid: Stack[] = [];
  const owed: Stack[] = [];
  for (const ing of rec.in) {
    const have = count(plan.inv, ing.id);
    const now = Math.min(have, ing.n);
    if (now > 0) {
      plan.inv = remove(plan.inv, ing.id, now)!;
      paid.push({ id: ing.id, n: now });
      plan.spent.push({ id: ing.id, n: now });
    }
    const short = ing.n - now;
    if (short <= 0) continue;
    const sub = rules.recipes.find((r) => r.out.id === ing.id && (r.at === "hand" || r.at === at) && !r.optional && (!r.needs || c.s.unlocks.includes(r.needs)));
    if (!sub || depth >= 3) throw new Refusal("not_enough", { item: nameOf(rules, ing.id), need: ing.n, have });
    for (let k = 0; k < Math.ceil(short / sub.out.n); k++) planCraft(c, plan, sub.id, at, depth + 1);
    owed.push({ id: ing.id, n: short });
  }
  plan.queue.push({ recipe: rec.id, t: 0, paid, owed });
}

export function cancel(c: Ctx, index: number) {
  const { s, rules } = c;
  const job = s.queue[index];
  if (!job) throw new Refusal("no_job");
  const refund = job.paid;
  if (!canAdd(s.inventory, rules.items, refund)) throw new Refusal("bag_full");
  for (const st of refund) {
    s.inventory = add(s.inventory, rules.items, st.id, st.n).inv;
    unused(c, st.id, st.n);
  }
  s.queue.splice(index, 1);
  c.events.push({ type: "cancelled", recipe: job.recipe });
}

/** The queue works for `dt` seconds; one craft after the other. */
export function stepQueue(c: Ctx, dt: number) {
  const { s, rules } = c;
  while (s.queue.length) {
    const job = s.queue[0];
    const rec = recipeOf(rules, job.recipe);
    if (!rec) {
      s.queue.shift(); // a recipe that left the rules: drop it
      continue;
    }
    // what the earlier crafts made and this one is owed
    if (job.owed.length) {
      const inv = pay(s.inventory, job.owed);
      if (!inv) return; // waits for it
      s.inventory = inv;
      for (const st of job.owed) used(c, st.id, st.n);
      job.paid.push(...job.owed);
      job.owed = [];
    }
    const left = rec.seconds - job.t;
    const use = Math.min(dt, left);
    job.t += use;
    dt -= use;
    if (job.t < rec.seconds - 1e-9) return;
    // done: the result goes to the bag (a tool is simply owned)
    const item = itemOf(rules, rec.out.id);
    if (item?.tool) {
      if (!s.tools.includes(item.id)) s.tools.push(item.id);
    } else {
      const r = add(s.inventory, rules.items, rec.out.id, rec.out.n);
      if (r.left > 0) return; // the bag is full: wait, nothing is lost
      s.inventory = r.inv;
    }
    s.queue.shift();
    s.stats.crafted[rec.id] = (s.stats.crafted[rec.id] ?? 0) + 1;
    made(c, rec.out.id, rec.out.n);
    c.events.push({ type: "crafted", recipe: rec.id, item: rec.out.id, n: rec.out.n });
    c.events.push({ type: "gain", item: rec.out.id, n: rec.out.n });
  }
}
