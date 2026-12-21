/**
 * Deposits: patches of ore scattered over the map. The land is cut in cells of `cell` tiles; a cell holds
 * one patch or none, its place, size, outline and ore drawn from the world's seed and the cell. A patch is
 * rich in its middle and poor on its uneven rim, like a stain. Around the start some patches are always
 * there (`start`). Pure: a tile asks for itself, so any region gives the same tiles.
 */
import type { DepositsConf, ItemsConf } from "./types.ts";

/** Item indexes of a kind, by richness: middle, between, rim. */
interface CompiledKind {
  items: [number, number, number];
  biomes: Set<string>;
  weight: number;
  chance: number;
  size: [number, number];
  from: number;
}

/** The biome index at a world tile, -1 in or beside the water. */
export type BiomeAt = (x: number, y: number) => number;

interface Patch {
  x: number;
  y: number;
  r: number;
  kind: number;
  /** What its outline is drawn from. */
  a: number;
  b: number;
  /** Of two patches that touch, the higher stays. */
  rank: number;
  biome?: number;
}

/** Bare tiles between two patches, at least. */
const GAP = 4;
/** Cells kept in memory. */
const MEMORY = 20000;

export interface CompiledDeposits {
  conf: DepositsConf;
  kinds: CompiledKind[];
  /** Per biome index: the kinds it may hold. */
  byBiome: number[][];
  start: Patch[];
  patches: Map<string, Patch | null>;
  /** The largest radius of all. */
  widest: number;
  seed: number;
}

export const DEPOSIT_RICHNESS = ["", "_mid", "_low"] as const;

/** Rejects nothing: a kind whose items are missing is left out. */
export function compileDeposits(items: ItemsConf, biomeIds: readonly string[], seed: string): CompiledDeposits | null {
  const conf = items.deposits;
  if (!conf) return null;
  const label = (key: string) => key.replace(/_(NE|NW|SW|SE)(#.*)?$/, "");
  const at = new Map(items.items.map((it, i) => [label(it.key), i]));
  const kinds = conf.kinds.map((k) => {
    const rich = at.get(k.ore) ?? -1;
    return { items: DEPOSIT_RICHNESS.map((r) => at.get(k.ore + r) ?? rich) as [number, number, number], biomes: new Set(k.b), weight: k.weight, chance: k.chance ?? 1, size: k.size ?? conf.size, from: k.from ?? 0 };
  });
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return {
    conf,
    kinds,
    byBiome: biomeIds.map((id) => kinds.flatMap((k, i) => (k.items[0] >= 0 && k.weight > 0 && k.biomes.has(id) ? [i] : []))),
    start: conf.start.flatMap((s, i) => {
      const kind = conf.kinds.findIndex((k) => k.ore === s.ore);
      return kind < 0 || kinds[kind].items[0] < 0 ? [] : [{ x: s.x, y: s.y, r: s.r, kind, a: i, b: -7777, rank: 2 }];
    }),
    patches: new Map(),
    widest: Math.max(conf.size[1], ...kinds.map((k) => k.size[1])),
    seed: h | 0,
  };
}

/** 0 to 1, from the seed, two whole numbers and a rank. */
function roll(seed: number, a: number, b: number, n: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(n, 1274126177) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 0x100000000;
}

/** How far in a patch: 0 its middle, 1 its rim, more: outside. The outline has lobes, drawn from `a`, `b`. */
function depth(seed: number, a: number, b: number, dx: number, dy: number, r: number): number {
  const d = Math.hypot(dx, dy);
  if (d > r * 1.5) return 2;
  const t = Math.atan2(dy, dx), p = (n: number) => roll(seed, a, b, n) * Math.PI * 2;
  return d / (r * (1 + 0.2 * Math.sin(2 * t + p(11)) + 0.13 * Math.sin(3 * t + p(12)) + 0.08 * Math.sin(5 * t + p(13))));
}

/** The patch drawn in cell (i, j), before its neighbours are looked at, or null. */
function drawn(c: CompiledDeposits, i: number, j: number): Patch | null {
  const { cell, chance, size, clear } = c.conf;
  if (roll(c.seed, i, j, 1) >= chance) return null;
  const x = (i + 0.15 + 0.7 * roll(c.seed, i, j, 2)) * cell, y = (j + 0.15 + 0.7 * roll(c.seed, i, j, 3)) * cell;
  if (Math.hypot(x, y) < clear) return null;
  // many small patches, a few large ones
  const k = roll(c.seed, i, j, 4);
  return { x, y, r: size[0] + (size[1] - size[0]) * k * k, kind: -1, a: i, b: j, rank: roll(c.seed, i, j, 6) };
}

/** Could they touch? Each sort has its own size, so the widest radius counts. */
const touch = (c: CompiledDeposits, p: Patch, q: Patch) => Math.hypot(p.x - q.x, p.y - q.y) < (Math.max(p.r, c.widest) + Math.max(q.r, c.widest)) * 1.35 + GAP;

/** The patch cell (i, j) keeps: it touches no other one, and its ore is of the biome at its middle. Kept in memory. */
function patchOf(c: CompiledDeposits, i: number, j: number, biomeAt: BiomeAt): Patch | null {
  const key = `${i},${j}`, known = c.patches.get(key);
  if (known !== undefined) return known;
  let p = drawn(c, i, j);
  if (p && c.start.some((s) => touch(c, p!, s))) p = null;
  for (let b = j - 1; p && b <= j + 1; b++) {
    for (let a = i - 1; p && a <= i + 1; a++) {
      const q = a === i && b === j ? null : drawn(c, a, b);
      if (q && q.rank > p.rank && touch(c, p, q)) p = null;
    }
  }
  if (p) {
    const biome = biomeAt(Math.round(p.x), Math.round(p.y)), able = biome < 0 ? [] : c.byBiome[biome] ?? [];
    let w = roll(c.seed, i, j, 5) * able.reduce((s, k) => s + c.kinds[k].weight, 0);
    p.kind = able.find((k) => (w -= c.kinds[k].weight) < 0) ?? able[able.length - 1] ?? -1;
    p.biome = biome;
    const kind = c.kinds[p.kind];
    if (!kind || roll(c.seed, i, j, 7) >= kind.chance || Math.hypot(p.x, p.y) < kind.from) p = null;
    else {
      const k = roll(c.seed, i, j, 4);
      p.r = kind.size[0] + (kind.size[1] - kind.size[0]) * k * k;
    }
  }
  if (c.patches.size > MEMORY) c.patches.clear();
  c.patches.set(key, p);
  return p;
}

/** The item of the deposit on tile (x, y) of a biome, or -1. `biomeAt`: the biome of any tile, -1 where the water is. */
export function depositAt(c: CompiledDeposits, x: number, y: number, biome: number, biomeAt: BiomeAt): number {
  const item = (p: Patch): number => {
    const d = depth(c.seed, p.a, p.b, x - p.x, y - p.y, p.r);
    // the rim is broken: more and more bare tiles
    if (d >= 1 || (d > 0.72 && roll(c.seed, x, y, 21) < (d - 0.72) * 2.4)) return -1;
    return c.kinds[p.kind].items[d < 0.45 ? 0 : d < 0.75 ? 1 : 2];
  };
  for (const p of c.start) {
    const it = Math.abs(x - p.x) < p.r * 1.5 && Math.abs(y - p.y) < p.r * 1.5 ? item(p) : -1;
    if (it >= 0) return it;
  }
  const { cell } = c.conf, cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  // only the cells a patch may reach this tile from
  const reach = c.widest * 1.5, i0 = Math.max(cx - 1, Math.floor((x - reach) / cell)), i1 = Math.min(cx + 1, Math.floor((x + reach) / cell));
  const j0 = Math.max(cy - 1, Math.floor((y - reach) / cell)), j1 = Math.min(cy + 1, Math.floor((y + reach) / cell));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const p = patchOf(c, i, j, biomeAt);
      // a patch stops at the edge of its biome
      if (!p || p.biome !== biome || Math.abs(x - p.x) > p.r * 1.5 || Math.abs(y - p.y) > p.r * 1.5) continue;
      const it = item(p);
      if (it >= 0) return it;
    }
  }
  return -1;
}
