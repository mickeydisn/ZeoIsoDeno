/**
 * The section in hand: the change of phase, what comes next, what is left aside, and the roads ordered.
 */
import type { Ctx } from "../../ctx.ts";
import { orderRoad } from "../../roads/works.ts";
import type { Point } from "../../types.ts";
import { cityStamp } from "../plan/ground.ts";
import { middle } from "../plan/decide.ts";
import { doorOf, hallOf, quartersOf } from "../hall.ts";
import { TUNE } from "../tune.ts";
import type { MayorState, Phase, Section } from "../types.ts";
import { PAID } from "./free.ts";
import { paveOne } from "./pave.ts";
import { wayTo } from "./walk.ts";

export function turn(m: MayorState, phase: Phase, route: Point[] = []): void {
  m.phase = phase, m.timer = 0, m.route = route;
}

/** What next: another section when there is an order or a city to make, else back to the totem. */
export function next(c: Ctx, m: MayorState): void {
  delete m.job;
  // between two works, on his own: a stretch of road bettered, if there is some to spare
  if (m.mode === "auto") paveOne(c);
  const hall = hallOf(c.s, c.rules)!;
  if (m.mode === "auto" && quartersOf(c.s, c.rules).length >= TUNE.playerOrders.city) m.rest = "size";
  if (m.rest || (m.mode === "orders" && !m.orders.length)) {
    m.seen = cityStamp(c.s);
    return turn(m, "home", wayTo(c, m.at!, doorOf(hall)));
  }
  turn(m, "think");
}

/** An order is done, or cannot be. */
export function orderDone(m: MayorState): void {
  if (m.mode === "orders") m.orders = m.orders.slice(1), delete m.ahead;
}

/** The section is left aside. */
export function skip(c: Ctx, m: MayorState, section: Section, why: string): void {
  m.skipped = [...m.skipped, { ...middle(section), what: section.what, ...(section.quarter ? { build: section.quarter.build } : {}), why }].slice(-TUNE.playerDay.kept);
}

export const orderRoads = (c: Ctx, { roads, width, path }: Section, i: number): number =>
  orderRoad(c, { tiles: roads[i], width, flat: true, by: "mayor", paid: PAID, kind: path });

