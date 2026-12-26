/**
 * The "storeway" kit: the ground of the storages the player grows, that no fence holds any more. Where a side is open
 * the ground ends in an uneven edge and the grass comes in; a corner is round. Drawn with the pieces of a corridor, so
 * that a way one tile wide has its edges, its bends and its ends. The parameter `age` gives the paving: trodden and
 * worn (1), laid earth (2), setts (3), flagstones (4). The parameter `kind`: `way`, or `pile`, goods on the grass.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { basket } from "./age1More.ts";
import { rock } from "./camp.ts";
import { lookOf } from "./craft.ts";
import { barrel, box, cyl, type Rng, sack } from "./hameauOutils.ts";
import { harvest } from "./harvest.ts";
import { outerSides } from "./house3.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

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

/** Blades of grass at the foot of the edge. */
const tufts = (n: number, rng: Rng): Primitive[] => Array.from({ length: n }, () => box("tuft", 0.025, 0.07, 0.04, rng() * 0.9 - 0.45, rng() * 0.9 - 0.45, 0.01, rng() * 3));

function way(age: number, shape: TileShape, v: number, rng: Rng): Primitive[] {
  if (age > 2) return [...setts(shape, age === 3 ? 5 : 4, v, rng), ...tufts(outerSides(shape).length ? 3 : 1, rng)];
  const has = worn(shape, () => 0.5, 0.3, 0.5), out = soil(shape, "way", rng, 0.018);
  const at = Array.from({ length: age === 1 ? 7 : 9 }, () => [rng() * 0.86 - 0.43, rng() * 0.86 - 0.43]).filter(([x, y]) => has(x, y));
  at.forEach(([x, y], i) => {
    if (i < 3) out.push(cyl("wayPale", 0.1 + 0.08 * rng(), 0.004, x, y, 0.018, 7));
    else if (age === 1) out.push(rock(i % 2 ? "stone" : "stoneDark", x, y, 0.01, 0.075, 0.06, 0.018, rng, 0.2, 0));
    else out.push(box("stoneMid", 0.07, 0.05, 0.012, x, y, 0.018, x * 5));
  });
  return [...out, ...tufts(outerSides(shape).length ? 5 : 2, rng)];
}

/** What waits outside, on a bit of worn ground: baskets and jars, then sacks, casks and boxes. */
const crate = (x: number, y: number, z: number, s: number): Primitive[] => [box("plank", s, s, s * 0.8, x, y, z), box("woodDark", s * 1.05, s * 1.05, 0.025, x, y, z + s * 0.8)];
const jar = (x: number, y: number): Primitive[] => [cyl("clay", 0.055, 0.15, x, y, 0.016, 9, 0.085), cyl("clayDark", 0.05, 0.03, x, y, 0.166, 9)];
const PILES: Record<number, ((rng: Rng) => Primitive[])[]> = {
  1: [
    (r) => [...basket(-0.16, 0.06, 0.14, 0.18, "straw"), ...basket(0.14, -0.1, 0.11, 0.15, "straw"), ...jar(0.12, 0.18), rock("stone", -0.12, -0.24, 0.03, 0.07, 0.06, 0.05, r)],
    (r) => [...[[-0.1, 0], [0.04, 0], [-0.03, 0.1]].map(([y, z]) => box("bark", 0.56, 0.11, 0.1, 0, y, 0.016 + z, 0.05 + r() * 0.05)), ...jar(0.24, 0.24), ...jar(0.06, 0.27)],
    (r) => [...jar(-0.18, -0.04), ...jar(-0.02, 0.12), ...jar(0.02, -0.14), ...basket(0.22, 0.04, 0.12, 0.16, "straw"), rock("stone", -0.24, 0.22, 0.03, 0.08, 0.06, 0.05, r)],
  ],
  2: [
    (r) => [sack("linen", -0.14, 0.02, 0, 0.24, r), sack("linen", 0.1, 0.1, 0, 0.21, r), ...barrel(0.14, -0.18, 0.28, 0.11)],
    () => [...crate(-0.12, 0.04, 0, 0.27), ...crate(0.18, 0.12, 0, 0.21), ...crate(-0.1, 0.04, 0.24, 0.19)],
    (r) => [...barrel(-0.16, 0.08, 0.3, 0.12), ...barrel(0.1, 0.16, 0.27, 0.11), sack("linen", 0.06, -0.16, 0, 0.22, r)],
  ],
};

export const storeWay: BuildingArchetype = {
  id: "storeway",
  label: "Growing storages: the ways and the goods outside, on the grass (kind, age)",
  defaults: { ...harvest.defaults, kind: "way", age: 1 },
  palette: {
    ...harvest.palette, way: "#b49c74", wayPale: "#c4ae86", stone: "#8a857a", stoneDark: "#6d685e", stoneMid: "#8f8a80", tuft: "#7f8f4e", clay: "#a5663f", clayDark: "#7c4a2d", mortar: "#6b655a", pave: "#968f80", paveB: "#898273", paveC: "#a29b8b",
    plank: "#957a52", woodDark: "#46362a", linen: "#d9cba4",
  },
  materials: { ...harvest.materials, way: "soil", wayPale: "soil", mortar: "rock", pave: "rock", paveB: "rock", paveC: "rock", plank: "wood", woodDark: "wood", stoneMid: "rock" },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    let s = ctx.seed | 0;
    const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
    const age = Number(params.age ?? 1), v = lookOf(ctx.seed);
    if (params.kind === "pile") return [...soil(shape, "way", rng, 0.012, 0.3, 0.62), ...PILES[age === 1 ? 1 : 2][v](rng), ...tufts(3, rng)];
    return way(age, shape, v, rng);
  },
};
