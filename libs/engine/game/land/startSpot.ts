/**
 * Where a new game begins: near the middle of the world, with room to build the camp, a grove near enough for the
 * first wood post, and water in sight. Pure: what stands where is asked to the caller.
 */
import type { Point, WorldView } from "../types.ts";

/** How far from the asked spot, in tiles, and the step between two tries. */
const FAR = 60, STEP = 6;
/** Water is looked for on a ring: seen on the screen, not under the feet. */
const RING = [7, 9, 11];
/** The camp: no water within this side, and few plants within this radius. */
const CAMP = { side: 6, radius: 5, plants: 8 };
/** The grove: the post asks for 6 trees within 5 tiles, and the player cuts some before building it. */
const GROVE = { radius: 5, trees: 14, at: [10, 17, 24] };

export function startSpot(at: Point, view: Pick<WorldView, "water" | "near" | "cold">): Point {
  const { water, near } = view;
  if (!water || !near) return at;
  /** Every other tile is enough to see a river or a shore. */
  const wet = (p: Point, side: number) => {
    const tiles: Point[] = [];
    for (let dx = -side; dx <= side; dx += 2) for (let dy = -side; dy <= side; dy += 2) tiles.push({ x: Math.floor(p.x) + dx, y: Math.floor(p.y) + dy });
    return water(tiles).length > 0;
  };
  const trees = (x: number, y: number) => near(x, y, GROVE.radius).filter((q) => q.sheet === "VoxTree" && !q.label.includes("cactus")).length;
  const grove = (p: Point) =>
    GROVE.at.some((d) => Array.from({ length: 8 }, (_, i) => i * Math.PI / 4).some((a) => {
      const x = Math.round(p.x + Math.cos(a) * d), y = Math.round(p.y + Math.sin(a) * d);
      return !water([{ x, y }]).length && trees(x, y) >= GROVE.trees;
    }));
  let best = at, bestScore = -1;
  for (let r = 0; r <= FAR && bestScore < 7; r += STEP) {
    const tries = Math.max(1, Math.round(r * Math.PI * 2 / STEP));
    for (let i = 0; i < tries && bestScore < 7; i++) {
      const a = i / tries * Math.PI * 2;
      const p = { x: at.x + Math.round(Math.cos(a) * r), y: at.y + Math.round(Math.sin(a) * r) };
      // dry under the feet and around
      if (wet(p, 2) || view.cold?.(p)) continue;
      const room = !wet(p, CAMP.side) && near(p.x, p.y, CAMP.radius).length <= CAMP.plants;
      // left, right and above first: the screen is wider than high, and the bottom is hidden by the bar
      const sight = RING.flatMap((d) => [{ x: -d, y: 0 }, { x: d, y: 0 }, { x: 0, y: -Math.min(d, 7) }]).map((o) => ({ x: Math.floor(p.x) + o.x, y: Math.floor(p.y) + o.y }));
      const seen = water(sight).length ? 1 : 0;
      // the grove is the dearest to look for: only asked when it can win
      const rest = (room ? 4 : 0) + seen;
      if (rest + 2 <= bestScore) continue;
      const score = rest + (grove(p) ? 2 : 0);
      if (score > bestScore) best = p, bestScore = score;
    }
  }
  return best;
}
