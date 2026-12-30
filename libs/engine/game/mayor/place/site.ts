/**
 * Where the city is founded: before the first stone the mayor looks at the land about the start and takes the place that has the
 * most of what a town lives on at hand, on ground that can be built. The start itself when it is about as good.
 */
import type { Point } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

/** How far from the start it looks, then how far when no place there is worth `POOR`; the tiles between two places, and those that count as at hand. */
const NEAR = 184, FAR = 400, POOR = 11.5, STEP = 8, HAND = 44;
/** What a young town wants at hand: plants, and what each is worth when all are there. */
const WANTS: [string, number, number][] = [["wood", 90, 3], ["stone", 30, 2], ["fiber", 50, 2], ["root", 25, 1], ["resin", 20, 0.5], ["flax", 15, 0.5]];
/** The deposits of the ages to come: worth all of `ORE` within `MINE` tiles, nothing at `GONE`. */
const MINE = 60, GONE = 200, ORE = 0.7;
/** The ground looked at about the place, how much of it must be good, and what good ground is worth. */
const GROUND = 28, LEAST = 0.55, FLAT = 4;
/** What the walk from the start costs at `NEAR`, and how much better than the start another place must be. */
const WALK = 2.5, BETTER = 1;

/** The place for the city; `start` when nothing about is clearly better. */
export function siteOf(p: Hands, start: Point): Point {
  const { world, s, rules } = p, land = world.view.growLand?.(s);
  if (!land) return start;
  // the plants counted by squares of STEP, the squares then summed about each place
  const squares = WANTS.map(([item]) => {
    const n = new Map<string, number>();
    for (const t of world.of(item)) {
      const k = `${Math.floor(t.x / STEP)},${Math.floor(t.y / STEP)}`;
      n.set(k, (n.get(k) ?? 0) + 1);
    }
    return n;
  });
  const reach = Math.floor(HAND / STEP), disc: [number, number][] = [];
  for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) if (a * a + b * b <= reach * reach) disc.push([a, b]);
  const ores = [...new Set(rules.builds.filter((b) => b.age <= 4 && b.extractor?.restPerMin).map((b) => b.extractor!.item))].map((item) => world.of(item).filter((t) => world.view.amount?.(t.x, t.y) !== undefined)).filter((l) => l.length);
  const good = (at: Point): number => {
    const level = land.level(at.x, at.y);
    let ok = 0, all = 0;
    for (let x = -GROUND; x <= GROUND; x += 4) for (let y = -GROUND; y <= GROUND; y += 4) {
      all++;
      if (!land.water(at.x + x, at.y + y) && Math.abs(land.level(at.x + x, at.y + y) - level) <= 4) ok++;
    }
    return ok / all;
  };
  const worth = (at: Point): number => {
    if (land.water(at.x, at.y)) return -Infinity;
    const ground = good(at);
    if (ground < LEAST) return -Infinity;
    const a = Math.floor(at.x / STEP), b = Math.floor(at.y / STEP);
    let sum = FLAT * ground - WALK * Math.hypot(at.x - start.x, at.y - start.y) / NEAR;
    WANTS.forEach(([, want, each], i) => sum += each * Math.min(1, disc.reduce((n, [x, y]) => n + (squares[i].get(`${a + x},${b + y}`) ?? 0), 0) / want));
    for (const list of ores) sum += ORE * Math.min(1, Math.max(0, (GONE - Math.min(...list.map((t) => Math.hypot(t.x - at.x, t.y - at.y)))) / (GONE - MINE)));
    return sum;
  };
  let best = start, most = worth(start) + BETTER;
  const look = (from: number, to: number) => {
    for (let x = -to; x <= to; x += STEP) for (let y = -to; y <= to; y += STEP) {
      const d = Math.hypot(x, y), at = { x: start.x + x, y: start.y + y }, n = d <= to && d > from ? worth(at) : -Infinity;
      if (n > most) [best, most] = [at, n];
    }
  };
  look(0, NEAR);
  if (!(most >= POOR)) look(NEAR, FAR);
  return best;
}
