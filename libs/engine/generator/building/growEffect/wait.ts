/**
 * While the pieces come and the seconds run: the ground of the coming tiles marked out with chalk, stakes and rope, the
 * piles of what was brought beside it, and the scaffolding that goes up with the work.
 */
import { chance, CHALK, clamp, COLORS, keyOf, ROPE, SIDES } from "./look.ts";
import type { GrowPiece, GrowWait } from "./types.ts";

/** The front sides of a tile that no other tile of `all` hides: 1 to the right of the screen, 2 to the left. */
export const sidesOf = (t: { x: number; y: number }, all: ReadonlySet<string>): number =>
  (all.has(`${t.x},${t.y - 1}`) ? 0 : 1) + (all.has(`${t.x - 1},${t.y}`) ? 0 : 2);

/** For each side of a tile: the tile beside, then where the edge starts and how it goes. */
const EDGES = [[1, 0, 1, 0, 0, 1], [0, 1, 0, 1, 1, 0], [-1, 0, 0, 0, 0, 1], [0, -1, 0, 0, 1, 0]] as const;
const LOOKS = Object.keys(COLORS);

export function waitFrame({ coming, standing = [], seed, material = "wood", piles = [], progress, calm }: GrowWait): GrowPiece[] {
  const out: GrowPiece[] = [], all = new Set(coming.map(keyOf)), taken = new Set([...all, ...standing.map(keyOf)]);
  const corners = new Set<string>();
  for (const t of coming) {
    out.push({ kind: "shape", id: `w${keyOf(t)}`, look: "chalk", x: t.x, y: t.y, up: 0, alpha: 1, size: 1, color: CHALK });
    // the rope runs along the outside, from stake to stake
    EDGES.forEach(([sx, sy, x, y, dx, dy], i) => {
      if (all.has(`${t.x + sx},${t.y + sy}`)) return;
      out.push({ kind: "shape", id: `r${keyOf(t)}:${i}`, look: "rope", x: t.x + x, y: t.y + y, up: 9, alpha: 1, size: 1, color: ROPE, dx, dy });
      corners.add(`${t.x + x},${t.y + y}`).add(`${t.x + x + dx},${t.y + y + dy}`);
    });
  }
  // a stake where the rope turns, and every second tile of a long side
  for (const k of corners) {
    const [x, y] = k.split(",").map(Number), n = [[0, 0], [-1, 0], [0, -1], [-1, -1]].filter(([a, b]) => all.has(`${x + a},${y + b}`)).length;
    if (n === 2 && (x + y) % 2) continue;
    out.push({ kind: "shape", id: `t${k}`, look: "stake", x, y, up: 0, alpha: 1, size: 1, color: COLORS.timber[1] });
  }
  // the piles lie on free ground beside, in front when there is some; else on the ground of the coming tiles
  const beside = [...new Set(coming.flatMap((t) => SIDES.map(([dx, dy]) => `${t.x + dx},${t.y + dy}`)))].filter((k) => !taken.has(k))
    .map((k) => k.split(",").map(Number)).sort((a, b) => a[0] + a[1] - b[0] - b[1] || chance(seed, ...a) - chance(seed, ...b));
  const places = [...beside, ...coming.map((t) => [t.x, t.y])];
  piles.slice(0, places.length).forEach((p, i) => {
    if (p.share <= 0) return;
    const [x, y] = places[i];
    out.push({ kind: "shape", id: `p${i}`, look: "pile", x: x + 0.5, y: y + 0.5, up: 0, alpha: 1, size: clamp(p.share), color: COLORS[p.material][1], dx: LOOKS.indexOf(p.material) });
  });
  if (progress <= 0 || calm) return out;
  const walls = new Set(coming.filter((t) => t.solid === undefined || t.solid === "house").map(keyOf));
  for (const t of coming) {
    const sides = walls.has(keyOf(t)) ? sidesOf(t, walls) : 0;
    // the tiles do not go up all together
    const size = clamp(progress * 1.35 - 0.35 * chance(seed, t.x, t.y, 21));
    if (sides && size > 0) out.push({ kind: "shape", id: `s${keyOf(t)}`, look: "scaffold", x: t.x, y: t.y, up: 0, alpha: 1, size, color: COLORS[material === "wood" ? "wood" : "timber"][1], dx: sides });
  }
  return out;
}
