/**
 * People already on their way when a growing building changes: a wall may now stand on the court they were about to
 * cross. They leave their route where it is still free and take another one to where they were going. With none they
 * go on straight, as into any building: nobody is ever stuck.
 */
import { openOf, pathLevels } from "./courts.ts";
import type { Ctx } from "../ctx.ts";
import { detour, newGraphIndex, tileKey } from "../roads/graph.ts";
import type { Placed, Point } from "../types.ts";

const near = (p: Point) => ({ x: Math.round(p.x), y: Math.round(p.y) });

/** The tiles of `p` have changed: the routes kept are forgotten, and those that ran into its new walls go round. */
export function courtsChanged(c: Ctx, p: Placed): void {
  c.routes = undefined;
  c.graph = undefined;
  const open = openOf(p, c.s, () => pathLevels(c.s, c.view)), solid = new Set(p.cells.map((k) => tileKey(k.x, k.y)).filter((k) => !open?.has(k)));
  const wall = (q: Point) => solid.has(tileKey(q.x, q.y));
  for (const z of [...c.s.citizens, ...c.s.robots ?? []]) {
    // nobody on the way: no route at all, or one walked to its end
    if (!z.route?.length || z.leg >= z.route.length) continue;
    const left = z.route.slice(z.leg), last = left.findLastIndex(wall);
    if (last < 0) continue;
    const way = detour(c.s, near(z), left.slice(last + 1), c.rules, c.view, c.graph ??= newGraphIndex());
    if (way) z.route = [{ x: z.x, y: z.y }, ...way], z.leg = 1;
  }
}
