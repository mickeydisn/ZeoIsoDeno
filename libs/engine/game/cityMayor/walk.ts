/** How the mayor walks: by the paths when they lead there, else straight, round the walls. */
import type { Ctx } from "../ctx.ts";
import { speedOf } from "../research/effects.ts";
import { detour, newGraphIndex, tileKey } from "../roads/graph.ts";
import { paceAt } from "../roads/roads.ts";
import type { Point } from "../types.ts";
import { ledWay } from "../roads/walls.ts";
import type { MayorState } from "./types.ts";

/** By the paths when they are no longer than this many times the straight way, which is long enough. */
const ROUND = 2.5, NEAR = 6;

const tileAt = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });
export const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export function wayTo(c: Ctx, from: Point, to: Point): Point[] {
  const { s } = c, straight = apart(from, to), end = tileAt(to);
  if (straight > NEAR) {
    let door: Point | undefined;
    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
      const t = { x: end.x + dx, y: end.y + dy };
      if (s.paths[tileKey(t.x, t.y)] && (!door || apart(t, to) < apart(door, to))) door = t;
    }
    const way = door && detour(s, tileAt(from), [door], c.rules, c.view, c.graph ??= newGraphIndex());
    if (way && way.length < straight * ROUND) return [...way, to];
  }
  return ledWay(c, from, [to]);
}

/** Goes on along his route; true once there. */
export function walk(c: Ctx, m: MayorState, dt: number): boolean {
  let left = (c.speed ?? speedOf(c.s, c.rules)) * dt;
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
