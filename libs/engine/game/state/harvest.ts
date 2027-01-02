/** The harvest of plants and the gestures on them (moved from state.ts). */

import { skillOf } from "../research/skills.ts";
import { regrowFactor } from "../day/clock.ts";
import type { Ctx } from "../ctx.ts";
import { add } from "../goods/inventory.ts";
import { tileKey } from "../roads/graph.ts";
import { bonusOf, regrowOf } from "../day/nourriture.ts";
import { gesture } from "../work/tools.ts";
import { harvestRuleFor } from "../rules/lookup.ts";
import { made } from "../goods/stats.ts";
import { dist, finite, Refusal } from "../common.ts";
import type { Action, GameState, HarvestRule } from "../types.ts";
import { hitsNeeded, oreLocked } from "./common.ts";

// ---------- harvest ----------

export function harvest(c: Ctx, a: Extract<Action, { type: "harvest" }>) {
  const { s, rules } = c;
  if (!finite(a.x, a.y)) throw new Refusal("unknown");
  const key = tileKey(a.x, a.y);
  if (key in s.harvested) throw new Refusal("already_cut");
  const rule = harvestRuleFor(rules, a.sheet, a.label);
  if (!rule || !rule.gives) throw new Refusal("nothing_here");
  if (oreLocked(s, rules, rule.gives.id)) {
    // the player touches an ore that is still unknown: refused, but now seen
    if (!s.seen.includes(rule.gives.id)) s.seen.push(rule.gives.id);
    throw new Refusal("ore_unknown", {}, true);
  }
  const tool = gesture(rule, s, rules);
  const reach = rules.settings.harvestReach + tool.reach;
  if (s.player && dist(s.player, a) > reach + 0.5) throw new Refusal("far", { n: reach });
  if (s.time - s.lastGesture < rules.settings.gestureSeconds * 0.9) throw new Refusal("gesture_busy");

  const own = c.view?.amount?.(a.x, a.y);
  const total = own !== undefined && own > 0 ? Math.floor(own) : rule.gives.n;
  const taken = s.hits[key] ?? 0;
  const step = Math.ceil(rule.gives.n / hitsNeeded(rule, s, rules)) + tool.more + (skillOf(s, rules)?.harvest ?? 0); // pieces per gesture: more with the tool
  const n = Math.min(step, total - taken);
  const r = add(s.inventory, rules.items, rule.gives.id, n);
  if (r.left > 0) throw new Refusal("bag_full");
  s.lastGesture = s.time;
  takePlant(c, a, rule, total, n, r.inv);
  // a held click: the same gesture takes the neighbours that give the same thing, as long as the bag has room
  for (const near of (a.near ?? []).slice(0, NEAR_MOST)) {
    if (!finite(near.x, near.y) || Math.hypot(near.x - a.x, near.y - a.y) > 1.5 || tileKey(near.x, near.y) in s.harvested) continue;
    const other = harvestRuleFor(rules, near.sheet, near.label);
    if (other?.gives?.id !== rule.gives.id) continue;
    const all = c.view?.amount?.(near.x, near.y) ?? other.gives.n;
    const m = Math.min(Math.ceil(other.gives.n / hitsNeeded(other, s, rules)), all - (s.hits[tileKey(near.x, near.y)] ?? 0));
    const got = add(s.inventory, rules.items, rule.gives.id, m);
    if (got.left === 0 && m > 0) takePlant(c, near, other, all, m, got.inv);
  }
}

/** Neighbours taken by one gesture of a held click, at most. */
const NEAR_MOST = 2;

/** `n` pieces of one plant go into the bag (`bag`: the bag with them); the plant falls when it has given all. */
function takePlant(c: Ctx, a: { x: number; y: number }, rule: HarvestRule, total: number, n: number, bag: GameState["inventory"]) {
  const { s, rules } = c;
  const item = rule.gives!.id, key = tileKey(a.x, a.y), taken = s.hits[key] ?? 0;
  s.inventory = bag;
  made(c, item, n);
  const done = taken + n >= total;
  if (done) {
    const back = regrowOf(s, rule, key, c.rules); // a wild tree cut does not come back; a planted one does
    s.harvested[key] = back === null ? null : s.time + back * regrowFactor(s.time, rules.settings, s.clockStart);
    delete s.hits[key];
    const more = bonusOf(s, rule); // the seeds of a cut tree (once the research is done)
    if (more) {
      const g = add(s.inventory, rules.items, more.id, more.n);
      s.inventory = g.inv;
      if (g.left < more.n) c.events.push({ type: "gain", item: more.id, n: more.n - g.left });
    }
    const also = rule.also; // the second thing of the plant comes down with it (the resin of a pine)
    if (also) {
      const g = add(s.inventory, rules.items, also.id, also.n);
      s.inventory = g.inv;
      if (g.left < also.n) {
        made(c, also.id, also.n - g.left);
        c.events.push({ type: "gain", item: also.id, n: also.n - g.left });
      }
    }
    // now and then a plant hides something more (the same plant of the same world always does)
    const find = rule.find;
    if (find && (((s.seed ?? 1) ^ Math.imul(a.x, 73856093) ^ Math.imul(a.y, 19349663)) >>> 0) % find.every === 0) {
      const g = add(s.inventory, rules.items, find.id, find.n);
      s.inventory = g.inv;
      if (g.left < find.n) c.events.push({ type: "gain", item: find.id, n: find.n - g.left }, { type: "found", item: find.id });
    }
  } else s.hits[key] = taken + n;
  c.events.push({ type: "gesture", x: a.x, y: a.y, item, n, done, regrow: regrowOf(s, rule, key, c.rules) });
  c.events.push({ type: "gain", item, n });
}
