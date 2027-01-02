/** How the mayor walks: by the paths as long as he can, round buildings and water off them (way.ts). */
import type { Ctx } from "../../ctx.ts";
import { speedOf } from "../../research/effects.ts";
import { paceAt } from "../../roads/roads.ts";
import type { Point } from "../../types.ts";
import type { MayorState } from "../types.ts";
import { WALK } from "../tune.ts";
import { freshWay, walkWay } from "./way.ts";

const tileAt = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });
export const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export const wayTo = (c: Ctx, from: Point, to: Point): Point[] => walkWay(c, from, to);

/** Goes on along his route; true once there. */
export function walk(c: Ctx, m: MayorState, dt: number): boolean {
  let left = (c.speed ?? speedOf(c.s, c.rules)) * WALK.pace * dt;
  // a building put up on his way: it is worked out again
  if (m.route.length) m.route = freshWay(c, m.at!, m.route) ?? m.route;
  while (m.route.length) {
    const at = m.at!, to = m.route[0], d = apart(at, to), here = tileAt(at), pace = paceAt(c.s, c.rules, here.x, here.y);
    if (d > left * pace) {
      m.at = { x: at.x + (to.x - at.x) / d * left * pace, y: at.y + (to.y - at.y) / d * left * pace };
      return false;
    }
    left -= d / pace;
    m.at = { x: to.x, y: to.y };
    m.route = m.route.slice(1);
  }
  return true;
}
