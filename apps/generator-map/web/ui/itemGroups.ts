/**
 * Items tab: the items of items.json grouped the way the game writes them.
 *
 * The game's data/items.ts defines an item once and expands it to 4 entries, one per sprite
 * direction: key = asset + "_NE" | "_SE" | "_SW" | "_NW" + "#" + cFilter,
 * flore.mod = mod × 4, flore.eq = eq × 4 + direction. items.json keeps the 4 entries (the generator
 * reads them as they are); the tab shows them as one row and edits the 4 together.
 */

import type { ItemDef } from "@iso-engine/generator/map/types.ts";

export const DIRS = ["_NE", "_SE", "_SW", "_NW"] as const;

/** One row of the tab: 4 direction entries (size 4) or a lone entry (size 1). */
export interface ItemGroup {
  /** Index of the first entry in items.items. */
  start: number;
  size: 1 | 4;
  /** Key without direction and "#" suffix. */
  asset: string;
  /** "#…" part of the key, "" if none. */
  suffix: string;
  /** Per-direction mod and eq for a group (flore.mod / 4, flore.eq / 4), the stored ones for a lone entry. */
  mod: number;
  eq: number;
}

export type ItemField =
  | "asset"
  | "filter"
  | "mod"
  | "eq"
  | "l0"
  | "l1"
  | "fmin"
  | "fmax";

const KEY_RE = /^(.*?)(_NE|_SE|_SW|_NW)?(#.*)?$/;

function splitKey(key: string): { asset: string; dir: string; suffix: string } {
  const m = KEY_RE.exec(key)!;
  return { asset: m[1], dir: m[2] ?? "", suffix: m[3] ?? "" };
}

const same = (a: ItemDef, b: ItemDef) =>
  a.b.join() === b.b.join() && a.l[0] === b.l[0] && a.l[1] === b.l[1] &&
  a.cFilter === b.cFilter &&
  a.flore.mod === b.flore.mod && a.flore.min === b.flore.min &&
  a.flore.max === b.flore.max;

function groupAt(items: ItemDef[], i: number): ItemGroup {
  const first = items[i], k0 = splitKey(first.key);
  const lone: ItemGroup = {
    start: i,
    size: 1,
    asset: k0.asset,
    suffix: k0.suffix,
    mod: first.flore.mod,
    eq: first.flore.eq,
  };
  if (i + 4 > items.length || first.flore.mod % 4 || first.flore.eq % 4) {
    return lone;
  }
  for (let d = 0; d < 4; d++) {
    const it = items[i + d], k = splitKey(it.key);
    if (
      !same(first, it) || it.flore.eq !== first.flore.eq + d ||
      k.dir !== DIRS[d] || k.asset !== k0.asset || k.suffix !== k0.suffix
    ) return lone;
  }
  return {
    start: i,
    size: 4,
    asset: k0.asset,
    suffix: k0.suffix,
    mod: first.flore.mod / 4,
    eq: first.flore.eq / 4,
  };
}

/** The rows of a biome, in file order. */
export function groupItems(items: ItemDef[], biome: string): ItemGroup[] {
  const out: ItemGroup[] = [];
  for (let i = 0; i < items.length;) {
    if (!items[i].b.includes(biome)) {
      i++;
      continue;
    }
    const g = groupAt(items, i);
    out.push(g);
    i += g.size;
  }
  return out;
}

/** Item paths (relative to items.items[i]) a row field is stored at. */
export const FIELD_PATH: Record<ItemField, (string | number)[]> = {
  asset: ["key"],
  filter: ["cFilter"],
  mod: ["flore", "mod"],
  eq: ["flore", "eq"],
  l0: ["l", 0],
  l1: ["l", 1],
  fmin: ["flore", "min"],
  fmax: ["flore", "max"],
};

/** The row's value of a field, as the tab shows it. */
export function groupValue(
  items: ItemDef[],
  g: ItemGroup,
  f: ItemField,
): string | number {
  const it = items[g.start];
  switch (f) {
    case "asset":
      return g.asset;
    case "filter":
      return it.cFilter;
    case "mod":
      return g.mod;
    case "eq":
      return g.eq;
    case "l0":
      return it.l[0];
    case "l1":
      return it.l[1];
    case "fmin":
      return it.flore.min;
    case "fmax":
      return it.flore.max;
  }
}

/** items.items with a row's field set on each of its entries. */
export function setGroupField(
  items: ItemDef[],
  g: ItemGroup,
  f: ItemField,
  v: string | number,
): ItemDef[] {
  const out = items.slice();
  for (let d = 0; d < g.size; d++) {
    const it = items[g.start + d], k = splitKey(it.key);
    const dir = g.size === 4 ? DIRS[d] : k.dir;
    const n = Number(v);
    let next: ItemDef;
    switch (f) {
      case "asset":
        next = { ...it, key: String(v) + dir + k.suffix };
        break;
      case "filter": {
        const s = String(v);
        next = { ...it, cFilter: s, key: k.asset + dir + (s ? "#" + s : "") };
        break;
      }
      case "mod":
        next = { ...it, flore: { ...it.flore, mod: g.size === 4 ? n * 4 : n } };
        break;
      case "eq":
        next = {
          ...it,
          flore: { ...it.flore, eq: g.size === 4 ? n * 4 + d : n },
        };
        break;
      case "l0":
        next = { ...it, l: [n, it.l[1]] };
        break;
      case "l1":
        next = { ...it, l: [it.l[0], n] };
        break;
      case "fmin":
        next = { ...it, flore: { ...it.flore, min: n } };
        break;
      case "fmax":
        next = { ...it, flore: { ...it.flore, max: n } };
        break;
    }
    out[g.start + d] = next;
  }
  return out;
}

/** The 4 entries of a new item of a biome. */
export function newItemGroup(biome: string, asset = "new_item"): ItemDef[] {
  return DIRS.map((dir, d) => ({
    b: [biome],
    l: [0, 255] as [number, number],
    flore: { mod: 128, eq: d, min: 0, max: 255 },
    key: asset + dir,
    cFilter: "",
  }));
}
