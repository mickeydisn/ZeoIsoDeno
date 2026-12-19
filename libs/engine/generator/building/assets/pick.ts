/**
 * The variant a placed cell draws: one roll by weight, from a hash of
 * (seed, x, y, tile name), or (seed, tile name) for `pick: "building"`.
 * No `Math.random`: the same seed gives the same building everywhere
 * (game, City editor, Building editors, golden tests).
 */
import type { TileDef, TileVariant } from "../types.ts";

/** 32-bit FNV-1a of a string, folded with the numbers. */
function hash32(text: string, ...nums: number[]): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  for (const n of nums) {
    h ^= n | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 15;
  }
  // Final mix (murmur3 fmix32): spreads close inputs (x, x+1) over the whole range.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A roll in [0, 1) for this cell of this tile type. */
export function variantRoll(def: Pick<TileDef, "name" | "pick">, at: { seed: number; x: number; y: number }): number {
  const name = def.name ?? "";
  const h = def.pick === "building" ? hash32(name, at.seed) : hash32(name, at.seed, at.x, at.y);
  return h / 0x100000000;
}

/** The weight a variant counts for: a finite number ≥ 0 (missing = 1). */
export const variantWeight = (v: TileVariant): number => {
  const w = v.weight ?? 1;
  return Number.isFinite(w) && w > 0 ? w : 0;
};

/** The index of the variant for a roll in [0, 1), or -1 when no variant has a weight. */
export function variantAt(variants: readonly TileVariant[], roll: number): number {
  const total = variants.reduce((a, v) => a + variantWeight(v), 0);
  if (!(total > 0)) return -1;
  let rest = roll * total;
  let last = -1;
  for (let i = 0; i < variants.length; i++) {
    const w = variantWeight(variants[i]);
    if (!w) continue;
    last = i;
    if (rest < w) return i;
    rest -= w;
  }
  return last; // rounding at the very end
}

/** The index of the variant cell (x, y) of tile type `def` draws, or -1 (nothing drawn). */
export function pickVariantIndex(def: TileDef, at: { seed: number; x: number; y: number }): number {
  const variants = def.variants ?? [];
  if (!variants.length) return -1;
  return variantAt(variants, variantRoll(def, at));
}

/** The variant cell (x, y) of tile type `def` draws, or null. */
export function pickVariant(def: TileDef, at: { seed: number; x: number; y: number }): TileVariant | null {
  const i = pickVariantIndex(def, at);
  return i < 0 ? null : def.variants[i];
}
