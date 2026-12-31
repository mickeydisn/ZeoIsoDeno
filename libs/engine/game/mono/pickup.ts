/** What the trains pick up in a quarter: read by the posts and the carriers. Pure, worked out once per state. */
import { offered } from "../machines/beltEnds.ts";
import type { Ctx } from "../ctx.ts";
import { distanceBetween } from "../roads/links.ts";
import { amountOf } from "../goods/piles.ts";
import { placedOf } from "../kinds.ts";
import type { GameState, Placed, Rules } from "../types.ts";
import { placeCap, placesFor } from "./slots.ts";
import type { Mono } from "./types.ts";

/** A trip of a carrier longer than this leaves the train its load. */
const LONG = 40;

/** By the list of trains (a new one at each step): the load a train may take of each "quarter:item" that a line names. */
const LOADS = new WeakMap<Mono["trains"], { lines: Mono["lines"]; stations: Mono["stations"]; cap: number; by: Map<string, number> }>();

function loadsOf({ trains, lines, stations }: Mono, cap: number): Map<string, number> {
  const known = LOADS.get(trains);
  if (known && known.lines === lines && known.stations === stations && known.cap === cap) return known.by;
  const by = new Map<string, number>();
  for (const line of lines) {
    const wagons = Math.max(0, ...trains.filter((t) => t.line === line.id && !t.home).map((t) => t.wagons));
    if (!wagons) continue;
    for (const o of line.orders) {
      const at = stations.find((x) => x.id === o.station);
      if (!at || at.kind === "depot" || at.village !== undefined || !Array.isArray(o.take)) continue;
      for (const item of o.take) by.set(`${at.of}:${item}`, Math.max(by.get(`${at.of}:${item}`) ?? 0, placesFor(o.take, wagons, item) * placeCap(cap)));
    }
  }
  LOADS.set(trains, { lines, stations, cap, by });
  return by;
}

/** What the largest train loads of it, whose line picks `item` up by name at a stop of the quarter; 0: none does. */
export function pickupLoad(s: GameState, rules: Rules, quarter: number, item: string): number {
  const set = rules.settings.mono;
  return s.mono?.trains.length && set ? loadsOf(s.mono, set.wagonCap).get(`${quarter}:${item}`) ?? 0 : 0;
}

/** How many times more of `item` may wait at the posts of the quarter (`quayStock`): 1 when no train picks it up. */
export const quayTimes = (s: GameState, rules: Rules, quarter: number, item: string): number =>
  pickupLoad(s, rules, quarter, item) ? rules.settings.mono!.quayStock ?? 1 : 1;

/** The buildings of each quarter, listed once per list of buildings. */
const QUARTERS = new WeakMap<Placed[], { n: number; by: Map<number, Placed[]> }>();

function quarterOf(s: GameState, quarter: number): Placed[] {
  let known = QUARTERS.get(s.placed);
  if (known?.n !== s.placed.length) {
    QUARTERS.set(s.placed, known = { n: s.placed.length, by: new Map() });
    for (const p of s.placed) {
      const of = p.part?.of ?? p.id, list = known.by.get(of);
      if (list) list.push(p);
      else known.by.set(of, [p]);
    }
  }
  return known.by.get(quarter) ?? [];
}

/**
 * What a carrier may take of the `have` pieces of `item` at `source` for a trip to the building `to`. On a long trip
 * out of a quarter where a train picks the item up, only what the quarter holds above one full train load.
 */
export function leftByTrain(c: Ctx, source: Placed, to: number, item: string, have: number): number {
  const quarter = source.part?.of ?? source.id, load = pickupLoad(c.s, c.rules, quarter, item);
  if (!load || !placedOf(c.s, to) || distanceBetween(c, source.id, to) <= LONG) return have;
  let total = 0;
  for (const p of quarterOf(c.s, quarter)) if (p.built) total += amountOf(offered(c.rules, p), item);
  return Math.max(0, Math.min(have, total - load));
}
