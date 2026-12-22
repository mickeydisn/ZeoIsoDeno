/**
 * Parameters of a model: values or ranges, drawn by a seed. Each sub-system
 * (trunk, branches, crown, colour...) draws from its own generator,
 * `subRng(seed, "trunk")`: changing the leaves does not change the trunk.
 */
import { createRng } from "../../core/rng.ts";
import type { ParamTree, ParamValue } from "./types.ts";

/** FNV-1a hash of a name (32 bits). */
export function hashName(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The generator of sub-system `name` for `seed`: the same pair always gives the same floats. */
export function subRng(seed: number, name: string): () => number {
  const base = createRng((Math.imul(seed | 0, 0x9e3779b1) ^ hashName(name)) | 0);
  base(); // the first value of mulberry32 follows its seed closely: skip it
  return base;
}

export const isRange = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && typeof v[0] === "number" && typeof v[1] === "number";

/** A number: the value, or a draw in the range [min, max]. */
export function pick(v: ParamValue | ParamTree | undefined, rng: () => number, fallback = 0): number {
  if (typeof v === "number") return v;
  if (isRange(v)) return v[0] + (v[1] - v[0]) * rng();
  return fallback;
}

/** An integer: the value rounded, or a draw in [min, max] with both ends as likely. */
export function pickInt(v: ParamValue | ParamTree | undefined, rng: () => number, fallback = 0): number {
  if (typeof v === "number") return Math.round(v);
  if (isRange(v)) {
    const lo = Math.round(Math.min(v[0], v[1])), hi = Math.round(Math.max(v[0], v[1]));
    return Math.min(hi, lo + Math.floor(rng() * (hi - lo + 1)));
  }
  return fallback;
}

const isTree = (v: unknown): v is ParamTree => !!v && typeof v === "object" && !Array.isArray(v);

/** `base` with `over` on top, deep: a key of `over` replaces the same key of `base` (a range replaces a whole value). */
export function mergeParams(base: ParamTree, ...overs: (ParamTree | undefined)[]): ParamTree {
  let out: ParamTree = structuredClone(base);
  for (const over of overs) {
    if (!over) continue;
    const next: ParamTree = { ...out };
    for (const [k, v] of Object.entries(over)) {
      const cur = next[k];
      next[k] = isTree(v) && isTree(cur) ? mergeParams(cur, v) : structuredClone(v);
    }
    out = next;
  }
  return out;
}

/** The sub-tree `key` of `tree` ({} when missing or not a tree). */
export const sub = (tree: ParamTree, key: string): ParamTree => (isTree(tree[key]) ? tree[key] as ParamTree : {});

/** A text parameter, or `fallback`. */
export const str = (v: unknown, fallback: string): string => (typeof v === "string" ? v : fallback);
