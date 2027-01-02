/** What the paths link, asked during a step: the routes, their length and what is within reach are kept for the rest of it. */
import { linkedAround, linkedTo, nearest, newGraphIndex, route, routeSpan } from "./graph.ts";
import type { Ctx } from "../ctx.ts";
import type { Placed, Point } from "../types.ts";

/**
 * The route from building `a` to building `b`, kept for the rest of this tick (the paths and the
 * buildings do not change while time passes). null: not linked.
 */
export function routeBetween(c: Ctx, a: number, b: number): Point[] | null {
  const cache = c.routes ?? (c.routes = new Map());
  const key = `${a}>${b}`;
  if (cache.has(key)) return cache.get(key)!;
  const r = route(c.s, a, b, c.rules, c.view, c.graph ??= newGraphIndex());
  cache.set(key, r);
  return r;
}

/** Length in tiles of the route from `a` to `b`, or null when not linked. No list of points is built. */
export function spanBetween(c: Ctx, a: number, b: number): number | null {
  return routeSpan(c.s, a, b, c.rules, c.view, c.graph ??= newGraphIndex());
}

/** Of the buildings `list`, the one with the shortest route from `a` (the first on a tie), or null. */
export function nearestOf(c: Ctx, a: number, list: Placed[]): Placed | null {
  const id = nearest(c.s, a, list.map((p) => p.id), c.rules, c.view, c.graph ??= newGraphIndex());
  return id === null ? null : list.find((p) => p.id === id)!;
}

/** Length in tiles of the route from `a` to `b`, or Infinity when not linked. */
export function distanceBetween(c: Ctx, a: number, b: number): number {
  return a === b ? 0 : spanBetween(c, a, b) ?? Infinity;
}

/** The buildings that can be reached from `a`, itself included. */
export const reachable = (c: Ctx, a: number): ReadonlySet<number> => linkedTo(c.s, a, c.rules, c.view, c.graph ??= newGraphIndex());

/** Those, and what can be reached from them. */
export const reachableAround = (c: Ctx, a: number): ReadonlySet<number> => linkedAround(c.s, a, c.rules, c.view, c.graph ??= newGraphIndex());
