/**
 * The beasts of the pens and of the stable. A pen holds a number of beasts (`Placed.heads`), caught in the wild or bought,
 * two at a time. Fed and worked (its workshop runs), they multiply up to the pen's places; unfed it only stops, none dies.
 * A stocked stable makes the carriers of the relays near it carry more and go faster.
 */
import { zoneAt } from "./zones.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { canPay, pay } from "../goods/inventory.ts";
import { herdsNear } from "../day/nourriture.ts";
import { buildOf } from "../rules/lookup.ts";
import { type Ctx } from "../ctx.ts";
import { Refusal } from "../common.ts";
import { ofKind, placedOf } from "../kinds.ts";
import { mine } from "../land/cutPlants.ts";
import type { BuildDef, GameState, HerdDef, Placed, Point, Rules } from "../types.ts";

/** Beasts a pen needs to live: two, and they can multiply. */
export const PAIR = 2;
/** A caught beast leaves its wild place for this long. */
const CAUGHT_FOR = 150;

/** The beasts of a pen. A pen of an old save (built before the beasts) has its four. */
export function headsOf(p: Placed, herd: HerdDef): number {
  return p.heads ?? Math.min(4, herd.max);
}

/** How fast a pen works with its beasts: nothing under a pair, the normal pace with four. */
export function herdFactor(def: BuildDef | undefined, p: Placed): number {
  if (!def?.herd) return 1;
  const n = headsOf(p, def.herd);
  return n < PAIR ? 0 : 0.5 + n / 8;
}

/** A batch of the pen is done: after `every` of them a beast is born, while there is a place. */
export function bred(c: Ctx, p: Placed, def: BuildDef): void {
  const herd = def.herd;
  if (!herd?.every || headsOf(p, herd) >= herd.max) return;
  p.fed = (p.fed ?? 0) + 1;
  if (p.fed < herd.every) return;
  delete p.fed;
  p.heads = headsOf(p, herd) + 1;
  c.events.push({ type: "beastBorn", id: p.id, heads: p.heads });
}

/** The wild beasts of the pen's kind alive around it, nearest first. */
export function catchable(s: GameState, herd: HerdDef, mid: Point) {
  return herdsNear(s.seed, mid.x, mid.y, herd.radius).filter((h) => h.kind === herd.kind).flatMap((h) => h.beasts)
    .filter((b) => Math.hypot(b.x - mid.x, b.y - mid.y) <= herd.radius && !(tileKey(b.x, b.y) in s.harvested))
    .sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y) || a.x - b.x || a.y - b.y);
}

/** The player puts a pair in a pen: caught around it, or bought from the bag. */
export function stockPen(c: Ctx, id: number, how: "catch" | "buy"): void {
  const { s, rules } = c;
  const p = s.placed.find((q) => q.id === id), herd = p?.built ? buildOf(rules, p.build)?.herd : undefined;
  if (!p || !herd) throw new Refusal("unknown");
  const heads = headsOf(p, herd);
  if (heads + PAIR > herd.max) throw new Refusal("pen_full");
  if (how === "buy") {
    if (!canPay(s.inventory, herd.buy)) throw new Refusal("cant_buy_beasts");
    s.inventory = pay(s.inventory, herd.buy)!;
  } else {
    const found = catchable(s, herd, centerOf(p)).slice(0, PAIR);
    if (found.length < PAIR) throw new Refusal("no_wild_beast", { item: herd.name });
    for (const b of found) mine(s, "harvested")[tileKey(b.x, b.y)] = s.time + CAUGHT_FOR;
  }
  p.heads = heads + PAIR;
  c.events.push({ type: "beastsIn", id: p.id, heads: p.heads });
}

/** What the stables give the carriers of the relay `id`: 1 and 1 with none near. The best stable counts, they do not add up. */
export function haulOf(s: GameState, rules: Rules, id: number): { load: number; speed: number } {
  const relay = placedOf(s, id);
  let load = 1, speed = 1;
  if (!relay) return { load, speed };
  const at = centerOf(relay);
  for (const p of ofKind(s, rules, "haul")) {
    const def = p.built ? buildOf(rules, p.build) : undefined;
    if (!def?.haul || !def.herd || headsOf(p, def.herd) < PAIR) continue;
    const mid = centerOf(p);
    if (Math.hypot(mid.x - at.x, mid.y - at.y) > zoneAt(s, rules, p)!.radius) continue;
    load = Math.max(load, 1 + def.haul.load);
    speed = Math.max(speed, 1 + def.haul.speed);
  }
  return { load, speed };
}

/** The same during a step, asked for every carrier: looked for once for each relay. */
export function haulIn(c: Ctx, id: number): { load: number; speed: number } {
  const known = c.hauls?.get(id);
  if (known) return known;
  const found = haulOf(c.s, c.rules, id);
  c.hauls?.set(id, found);
  return found;
}
