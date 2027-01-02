/**
 * The ground of the storages the player grows, that no fence holds: where a side is open the ground ends in an uneven
 * edge and the grass comes in; a corner is round. Worn ground, trodden plots and setts, used by the storage kits.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { TileShape } from "../../types.ts";
import { rock } from "../camp/camp.ts";
import { box, type Rng } from "../drawing/hameauOutils.ts";
import { outerSides } from "../village/house3.ts";

/** Bits of ground across a tile. */
const FINE = 10;
/** How deep the grass comes in along an open side, and across an open corner. */
const BITE = 0.2, ROUND = 0.42;

/** Which places of a tile are ground: all but the uneven edge along its open sides. Both ends of an edge meet the next tile's. */
export function worn(shape: TileShape, rng: Rng, bite = BITE, round = ROUND): (x: number, y: number) => boolean {
  const outer = outerSides(shape), edge = outer.map(() => [0.07, ...Array.from({ length: 4 }, () => bite * rng()), 0.07]);
  const depth = [(_x: number, y: number) => y + 0.5, (x: number) => 0.5 - x, (_x: number, y: number) => 0.5 - y, (x: number) => x + 0.5];
  return (x, y) =>
    outer.every((s, i) => {
      const along = Math.min(4.999, 5 * ((s % 2 ? y : x) + 0.5)), a = Math.floor(along), t = along - a;
      const cut = edge[i][a] * (1 - t) + edge[i][a + 1] * t, next = (s + 1) % 4;
      return depth[s](x, y) > cut && (!outer.includes(next) || depth[s](x, y) + depth[next](x, y) > round);
    });
}

/** The ground itself, `high` tall, in as few pieces as it can. */
export function soil(shape: TileShape, role: string, rng: Rng, high = 0.016, bite = BITE, round = ROUND): Primitive[] {
  if (!outerSides(shape).length) return [box(role, 1, 1, high, 0, 0, 0)];
  const has = worn(shape, rng, bite, round), out: Primitive[] = [], w = 1 / FINE;
  for (let j = 0; j < FINE; j++) {
    const y = (j + 0.5) * w - 0.5;
    for (let i = 0; i < FINE;) {
      let n = 0;
      while (i + n < FINE && has((i + n + 0.5) * w - 0.5, y)) n++;
      if (n) out.push(box(role, n * w, w + 0.002, high, (i + n / 2) * w - 0.5, y, 0));
      i += n + 1;
    }
  }
  return out;
}

/** Trodden ground with bits of `speck` on it, for what stands on a tile of its own. */
export function plot(shape: TileShape, role: string, speck: string, rng: Rng, n = 12, bite = 0.16, round = 0.36): Primitive[] {
  const outer = outerSides(shape).length > 0, k = outer ? 0.62 : 0.88;
  return [...soil(shape, role, rng, 0.016, bite, round), ...Array.from({ length: n }, () => rock(speck, (rng() - 0.5) * k, (rng() - 0.5) * k, 0.016, 0.025, 0.018, 0.009, rng, 0.2, 0))];
}

/** Paving stones, `n` across: those of the edge are gone here and there, or have moved. */
export function setts(shape: TileShape, n: number, shift: number, rng: Rng): Primitive[] {
  const w = 1 / n, has = worn(shape, rng, 0.3, 0.44), out = soil(shape, "mortar", rng, 0.012, 0.12, 0.36);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w - 0.5, y = (j + 0.5) * w - 0.5;
      if (!has(x, y)) continue;
      const rim = !has(x + w, y) || !has(x - w, y) || !has(x, y + w) || !has(x, y - w);
      out.push(box(["pave", "paveB", "paveC"][(i * 2 + j * 3 + shift + ((i * j) % 2)) % 3], w - 0.018, w - 0.018, 0.009, x, y, 0.012, rim && outerSides(shape).length ? (rng() - 0.5) * 0.3 : 0));
    }
  }
  return out;
}
