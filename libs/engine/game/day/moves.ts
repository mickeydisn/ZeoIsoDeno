/**
 * What the breaks of the day share (dailyLife.ts, day/food.ts, day/seats.ts): what a person remembers of its day, the ways
 * it takes, how it leaves its task and how it goes back to it.
 */
import type { Ctx } from "../ctx.ts";
import { centerOf } from "../roads/graph.ts";
import { release } from "../people/leaving.ts";
import type { CitizenDay } from "../types/life.ts";
import { routeBetween } from "../roads/links.ts";
import { placedOf } from "../kinds.ts";
import type { Citizen, Placed, Point } from "../types.ts";
import { goTo, RETRY } from "../people/walking.ts";

/** A number from 0 to 1 that stays the same for one person. */
export const own = (id: number, salt = 0): number => (Math.imul(id + salt * 97, 2654435761) >>> 0) / 4294967296;

export const change = (z: Citizen, more: Partial<CitizenDay>, ...drop: (keyof CitizenDay)[]) => {
  z.day = { ...z.day, ...more };
  for (const k of drop) delete z.day[k];
};

/** The building one stands at: the ways start there. */
export function hereOf(c: Ctx, z: Citizen): number {
  const last = z.day?.at;
  const at = z.phase === "drop" ? z.depot : z.phase === "wait" ? z.at ?? z.job : z.phase === "gather" || z.phase === "work" ? z.job : z.phase === "build" ? null : last ?? null;
  return at != null && placedOf(c.s, at) ? at : z.home;
}

/** The points of a way, from where one stands: what is already behind is left out. */
export function onWay(z: Citizen, way: Point[]): Point[] {
  let best = 0, far = Infinity;
  way.forEach((q, i) => {
    const d = Math.hypot(q.x - z.x, q.y - z.y);
    if (d < far) best = i, far = d;
  });
  return [{ x: z.x, y: z.y }, ...way.slice(best)];
}

/** Straight on over the ground, when it is near and dry. */
export function straight(c: Ctx, z: Point, to: Point, reach: number): Point[] | null {
  const d = Math.hypot(to.x - z.x, to.y - z.y), n = Math.ceil(d);
  if (d > reach) return null;
  if (c.view?.water?.(Array.from({ length: n }, (_, i) => ({ x: Math.round(z.x + (to.x - z.x) * (i + 1) / n), y: Math.round(z.y + (to.y - z.y) * (i + 1) / n) }))).length) return null;
  return [{ x: z.x, y: z.y }, { x: to.x, y: to.y }];
}

/** Leaves what it was doing, not its place. */
export function leave(z: Citizen) {
  delete z.at;
  delete z.far;
  z.why = null;
}

/** Back to its work by the paths; without work it stays there and looks for some. */
export function back(c: Ctx, z: Citizen) {
  change(z, {}, "food");
  if (z.job === null) {
    z.phase = "idle";
    z.timer = RETRY;
    return;
  }
  const from = z.day?.at ?? z.home, way = from === z.job ? [centerOf(placedOf(c.s, z.job) ?? { cells: [z], x: z.x, y: z.y } as unknown as Placed)] : routeBetween(c, from, z.job) ?? routeBetween(c, z.home, z.job);
  if (!way || !placedOf(c.s, z.job)) return release(c, z);
  goTo(c, z, "toPost", onWay(z, way));
}
