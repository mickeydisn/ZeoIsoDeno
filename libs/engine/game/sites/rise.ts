/**
 * An improvement that waits for its materials (`Placed.rise`): a level, a change into another building, the tool of a
 * post. It is ordered without them: the bag gives what it has at once, the builders of the ghost sites bring the rest
 * from the reserves (builders.ts), and it is made when all is there. Meanwhile the building goes on as before; what was
 * brought is held apart (`got`) and comes back if the order is taken back. One at a time for each building. Pure.
 */
import { payFromBag } from "./builders.ts";
import { centerOf } from "../roads/graph.ts";
import { dist, placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { postOffer } from "../work/tools.ts";
import { openBuilds, buildOf, itemOf } from "../rules/lookup.ts";
import { stowList } from "./takeDown.ts";
import { unused } from "../goods/stats.ts";
import { levelOf } from "./levels.ts";
import { changeApply, changeCheck, targets } from "./upgradeChange.ts";
import type { Placed, Rise, Stack, Why } from "../types.ts";

/** Orders `to`, whose price is `bill`. */
export function orderRise(c: Ctx, p: Placed, to: Omit<Rise, "due" | "got">, bill: Stack[]): void {
  if (p.rise) throw new Refusal("rise_busy");
  p.rise = { ...to, due: bill.filter((s) => s.n > 0).map((s) => ({ ...s })), got: [] };
  payFromBag(c, p);
  completeRise(c, p);
}

/** Why it cannot be made now; else it is made. */
function make(c: Ctx, p: Placed, rise: Rise): Why | null {
  const { s, rules } = c;
  const def = buildOf(rules, p.build)!;
  if (rise.kind === "level") {
    const next = def.levels?.[rise.level! - 2];
    if (!next) return { code: "level_no" };
    if (s.age < next.age) return { code: "level_age", vars: { n: next.age } };
    delete p.rise;
    if (rise.level! > levelOf(p)) p.level = rise.level;
    c.events.push({ type: "leveled", id: p.id, level: p.level! });
    return null;
  }
  if (rise.kind === "equip") {
    delete p.rise;
    // no tool: the equipment of the carriers of a storage (carrierGear.ts)
    if (!rise.tool) {
      if (rise.level! > (p.equip ?? 0)) p.equip = rise.level;
      return null;
    }
    const tier = (id?: string) => id ? itemOf(rules, id)?.use?.tier ?? 0 : 0;
    if (tier(rise.tool) > tier(p.gear)) p.gear = rise.tool;
    return null;
  }
  const into = buildOf(rules, rise.into!);
  if (!into || !targets(rules, p, rise.kind).includes(into.id)) return { code: `${rise.kind}_no`, vars: { build: def.name } };
  if (!openBuilds(s, rules).some((b) => b.id === into.id)) return { code: "age_low", vars: { build: into.name } };
  try {
    const plot = changeCheck(c, p, into, rise.cells);
    // on a copy first: what the old one gives back must fit somewhere, else nothing happens
    const draft: Ctx = { s: structuredClone(s), rules, events: [], view: c.view };
    const q = placedOf(draft.s, p.id)!;
    delete q.rise;
    changeApply(draft, q, into, rise.cells, plot, { pay: rise.got, back: rise.back ?? [] });
    // one that grows says "upgraded" once it stands (growing/from.ts)
    if (rise.kind === "reconvert") draft.events.push({ type: "reconverted", id: p.id, build: into.id });
    else if (!into.grows) draft.events.push({ type: "upgraded", id: p.id, build: into.id });
    Object.assign(s, draft.s);
    c.events.push(...draft.events);
    delete c.routes;
    delete c.graph;
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    return { code: e.code, vars: e.vars };
  }
  return null;
}

/** All is there: the improvement is made, or `why` says what it waits for. */
export function completeRise(c: Ctx, p: Placed): void {
  const rise = p.rise;
  if (!rise || rise.due.length) return;
  const why = make(c, p, rise);
  if (why) rise.why = why;
}

/** The orders that have all they need; one that waits for something else is looked at again once a second. */
export function stepRises(c: Ctx, dt: number): void {
  const newSecond = Math.floor(c.s.time) !== Math.floor(c.s.time - dt);
  for (const p of c.s.placed.filter((p) => p.rise && !p.rise.due.length && (!p.rise.why || newSecond))) {
    // (a change made just before replaced the buildings)
    completeRise(c, placedOf(c.s, p.id)!);
  }
}

/** The action `riseBring`: the bag gives what it can. */
export function bringRise(c: Ctx, id: number): void {
  const p = placedOf(c.s, id);
  if (!p?.rise) throw new Refusal("unknown");
  payFromBag(c, p);
  completeRise(c, p);
}

/** The action `riseCancel`: all that was brought goes back to the bag, then to the nearest reserves. */
export function cancelRise(c: Ctx, id: number): void {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p?.rise) throw new Refusal("unknown");
  const at = centerOf(p);
  const put = stowList(s, rules, p.rise.got, new Set(), (a, b) => dist(at, centerOf(a)) - dist(at, centerOf(b)));
  if (put.left) throw new Refusal("bag_full");
  s.inventory = put.inventory;
  for (const d of put.stores) placedOf(s, d.id)!.store = d.store;
  for (const st of p.rise.got) {
    unused(c, st.id, st.n);
    c.events.push({ type: "gain", item: st.id, n: st.n });
  }
  delete p.rise;
}
