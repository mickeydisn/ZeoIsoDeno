/**
 * Where a new game begins: near the middle of the world, with water and trees in sight, so that the very
 * first picture shows a place to live. Pure: what stands where is asked to the caller.
 */
import type { Point, WorldView } from "@iso-engine/game/types.ts";

/** How far from the asked spot, in tiles, and the step between two tries. */
const FAR = 60, STEP = 6;
/** Water is looked for on a ring: seen on the screen, not under the feet. */
const RING = [5, 7, 9];

export function startSpot(at: Point, view: Pick<WorldView, "water" | "near">): Point {
  if (!view.water || !view.near) return at;
  let best = at, bestScore = 0;
  for (let r = 0; r <= FAR && bestScore < 2; r += STEP) {
    const tries = Math.max(1, Math.round(r * Math.PI * 2 / STEP));
    for (let i = 0; i < tries && bestScore < 2; i++) {
      const a = i / tries * Math.PI * 2;
      const p = { x: at.x + Math.round(Math.cos(a) * r), y: at.y + Math.round(Math.sin(a) * r) };
      // dry under the feet and around
      const around = [-2, 0, 2].flatMap((dx) => [-2, 0, 2].map((dy) => ({ x: Math.floor(p.x) + dx, y: Math.floor(p.y) + dy })));
      if (view.water(around).length) continue;
      // left, right and above first: the screen is wider than high, and the bottom is hidden by the bar
      const sight = RING.flatMap((d) => [{ x: -d, y: 0 }, { x: d, y: 0 }, { x: 0, y: -Math.min(d, 5) }]).map((o) => ({ x: Math.floor(p.x) + o.x, y: Math.floor(p.y) + o.y }));
      const water = view.water(sight).length ? 1 : 0;
      const trees = view.near(p.x, p.y, 7).length >= 4 ? 1 : 0;
      const score = water * 1.2 + trees * 0.9;
      if (score > bestScore) best = p, bestScore = score;
    }
  }
  return best;
}
