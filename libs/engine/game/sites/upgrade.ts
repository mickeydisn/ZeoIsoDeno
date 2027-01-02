/**
 * The actions on a building that stands: `upgrade` (extend, improve) and `reconvert` (a mine whose
 * vein is empty), and `actionsOf`: what the player may do with a building now.
 */
import { counted } from "../growing/free.ts";
import { lodgedAt } from "../people/homes.ts";
import { type BuildLevel, levelOf, nextLevel, sizeOf, standingLevel } from "./levels.ts";
import { dist, placedOf, Refusal } from "../common.ts";
import { orderRise } from "./rise.ts";
import type { Ctx } from "../ctx.ts";
import { centerOf } from "../roads/graph.ts";
import { missing, pay } from "../goods/inventory.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { used } from "../goods/stats.ts";
import { addTo } from "../goods/piles.ts";
import type { BuildDef, GameState, Placed, Point, Rules, Stack, Why } from "../types.ts";
import { targets, changeCheck, changeApply, isMonument } from "./upgradeChange.ts";

/** What changing `from` into `to` costs: the new cost minus a share of the old; `back` is what returns. */
export function upgradeBill(rules: Rules, from: BuildDef, to: BuildDef): { pay: Stack[]; back: Stack[] } {
  const net: Stack[] = [];
  for (const st of to.cost) addTo(net, st.id, st.n);
  for (const st of from.cost) {
    const n = Math.floor(st.n * rules.settings.upgradeBack);
    if (n > 0) addTo(net, st.id, -n);
  }
  return { pay: net.filter((x) => x.n > 0), back: net.filter((x) => x.n < 0).map((x) => ({ id: x.id, n: -x.n })) };
}

export const tooFar = (c: Ctx, p: Placed) => !!c.s.player && dist(c.s.player, centerOf(p)) > c.rules.settings.placeReach;

/** Puts `into` in the place of `p` at once, paid from the bag (a town that grows, growth.ts). */
export function change(c: Ctx, p: Placed, into: BuildDef, cells: Point[] | undefined) {
  const { s, rules } = c;
  if (tooFar(c, p)) throw new Refusal("far", { n: rules.settings.placeReach });
  const plot = changeCheck(c, p, into, cells);
  const bill = upgradeBill(rules, buildOf(rules, p.build)!, into);
  const miss = missing(s.inventory, bill.pay);
  if (miss) throw new Refusal("not_enough", { item: nameOf(rules, miss.id), need: miss.need, have: miss.have });
  s.inventory = pay(s.inventory, bill.pay)!;
  for (const st of bill.pay) used(c, st.id, st.n);
  changeApply(c, p, into, cells, plot, bill);
}

export function upgrade(c: Ctx, id: number, build: string, cells: Point[] | undefined, available: (id: string) => boolean) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) throw new Refusal("unknown");
  if (isMonument(def)) throw new Refusal("upgrade_monument", { build: def.name });
  const into = buildOf(rules, build);
  if (!into || !targets(rules, p, "upgrade").includes(build)) throw new Refusal("upgrade_no", { build: def.name });
  if (!available(build)) throw new Refusal("age_low", { build: into.name });
  orderChange(c, p, "upgrade", into, cells);
}

/** The change is ordered: checked now as before, made when its price is brought (rise.ts). */
function orderChange(c: Ctx, p: Placed, kind: "upgrade" | "reconvert", into: BuildDef, cells: Point[] | undefined) {
  if (p.rise) throw new Refusal("rise_busy");
  if (tooFar(c, p)) throw new Refusal("far", { n: c.rules.settings.placeReach });
  changeCheck(c, p, into, cells);
  const bill = upgradeBill(c.rules, buildOf(c.rules, p.build)!, into);
  orderRise(c, p, { kind, into: into.id, ...(cells?.length ? { cells: cells.map((k) => ({ x: k.x, y: k.y })) } : {}), back: bill.back }, bill.pay);
  // made at once from the bag, or not at all for another reason than its materials
  const now = placedOf(c.s, p.id)?.rise, why = now && !now.due.length ? now.why : undefined;
  if (why) throw new Refusal(why.code, why.vars);
}

export function reconvert(c: Ctx, id: number, build: string, cells: Point[] | undefined, available: (id: string) => boolean) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) throw new Refusal("unknown");
  const into = buildOf(rules, build);
  if (!into || !targets(rules, p, "reconvert").includes(build)) throw new Refusal("reconvert_no", { build: def.name });
  if (!available(build)) throw new Refusal("age_low", { build: into.name });
  orderChange(c, p, "reconvert", into, cells);
}

export interface BuildingAction {
  action: "upgrade" | "reconvert" | "dismantle" | "inspect";
  build?: string;
  cost?: Stack[];
}

/** What the next level of a building asks, or why it cannot be ordered now; null when it has none left. */
export function levelOffer(s: GameState, rules: Rules, p: Placed): { next: BuildLevel; why: Why | null } | null {
  const def = buildOf(rules, p.build);
  const rise = nextLevel(def, p);
  if (!rise || !p.built || p.part) return null; // a part of a growing building has no level of its own
  // a growing building pays for its size: once more for every 6 units grown
  const size = def?.grows ? Math.max(1, Math.ceil(counted(def.grows, p.grow?.done ?? []) / 6)) : 1;
  const next = size > 1 ? { ...rise, cost: rise.cost.map((st) => ({ id: st.id, n: st.n * size })) } : rise;
  // lacking materials is no reason: they are brought (rise.ts)
  if (p.rise) return { next, why: { code: "rise_busy" } };
  return { next, why: s.age < next.age ? { code: "level_age", vars: { n: next.age } } : null };
}

/** The size of a growing building: what it may have now, what its next level opens and asks. */
export interface GrowSize {
  level: number;
  /** Units in all it may have now. */
  max: number;
  /** The next size (null: no bigger one, or its levels add no size) and why it cannot be had yet. */
  next: { level: number; max: number; age: number; cost: Stack[]; why: Why | null } | null;
}

/** Null for a building that does not grow. */
export function growSize(s: GameState, rules: Rules, p: Placed): GrowSize | null {
  const def = buildOf(rules, p.build);
  if (!def?.grows) return null;
  const offer = levelOffer(s, rules, p);
  return {
    level: standingLevel(def, p),
    max: sizeOf(def, p),
    next: offer?.next.gain === "size" ? { level: offer.next.level, max: offer.next.bonus, age: offer.next.age, cost: offer.next.cost, why: offer.why } : null,
  };
}

/** Orders the next level of one building: the bag pays what it can, the rest is brought; people, stock and settings stay. */
function raise(c: Ctx, p: Placed): Why | null {
  const offer = levelOffer(c.s, c.rules, p);
  if (!offer) return { code: "level_no" };
  if (offer.why) return offer.why;
  orderRise(c, p, { kind: "level", level: offer.next.level }, offer.next.cost);
  return null;
}

export function levelUp(c: Ctx, id: number) {
  const p = placedOf(c.s, id);
  if (!p) throw new Refusal("unknown");
  const no = raise(c, p);
  if (no) throw new Refusal(no.code, no.vars);
}

/** Every building of this kind that can rise is ordered to, the lowest level first. */
export function levelUpAll(c: Ctx, build: string) {
  const all = c.s.placed.filter((p) => p.build === build).sort((a, b) => levelOf(a) - levelOf(b));
  let done = 0, why: Why | null = { code: "level_no" };
  for (const p of all) {
    const no = raise(c, p);
    if (no) why = no;
    else done++;
  }
  if (!done) throw new Refusal(why.code, why.vars);
}

/** What the player may do with the building `id`: extend or improve, reconvert, take apart, inspect. */
export function actionsOf(s: GameState, rules: Rules, id: number): BuildingAction[] {
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) return [];
  const out: BuildingAction[] = [{ action: "inspect" }];
  for (const kind of ["upgrade", "reconvert"] as const) {
    for (const t of targets(rules, p, kind)) {
      const into = buildOf(rules, t);
      if (into) out.push({ action: kind, build: t, cost: upgradeBill(rules, def, into).pay });
    }
  }
  if (!def.salvage && !(p.built && def.ageUp !== undefined && !def.removable) && !lodgedAt(s, id)) out.push({ action: "dismantle" });
  return out;
}
