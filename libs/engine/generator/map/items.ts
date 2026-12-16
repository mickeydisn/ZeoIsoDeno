/**
 * Items of items.json seen as placement rules: which assets exist, which
 * (level byte, flore hash) cells an item takes, which items of a biome
 * take the same cells.
 *
 * The generator gives a tile the first item of its biome, last added first,
 * whose rule holds:  H % mod == eq,  flore in [min, max),  lvl in [l0, l1)
 * with H = flore × 1024 | 0 (generate.ts, genItems). A 4-direction item is
 * 4 entries: mod × 4, eq × 4 + direction. The graph's Y is the hash without
 * its direction: Y = (H >> 2) % 256, so a row item takes the Y with
 * Y % mod == eq (mod a power of 2, at most 256).
 */
import { assetCellSize, assetImageCells, type TypeAssetGroupConfig } from "../../../../iso-engine/mapIso/asset/assetOptiConfig.ts";
import type { ItemDef, WorldConf } from "./types.ts";

// ---------- assets ----------

/** Where the NE picture of an asset is: its sheet (src, relative to img/asset-opti) and its cell. */
export interface AssetCell {
  label: string;
  group: string;
  mgroup: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Every asset label (without direction) that has an NE cell, from the Asset Manager configs. */
export function assetIndex(configs: readonly TypeAssetGroupConfig[]): Map<string, AssetCell> {
  const out = new Map<string, AssetCell>();
  for (const g of configs) {
    const { w, h } = assetCellSize(g);
    (g.images ?? []).forEach((img, idx) => {
      const ne = assetImageCells(g.imgType, img, idx).find((c) => c.dir === "NE");
      if (!ne || out.has(img.label)) return;
      out.set(img.label, { label: img.label, group: g.group, mgroup: g.mgroup ?? "", src: g.src, x: ne.col * w, y: ne.row * h, w, h });
    });
  }
  return out;
}

// ---------- mod ----------

/** The mods a row may use: powers of 2, 1 to 256. */
export const ITEM_MODS: readonly number[] = Array.from({ length: 9 }, (_, i) => 2 ** i);
export const isItemMod = (n: number): boolean => ITEM_MODS.includes(n);

// ---------- level zones ----------

export type LvlZone = "all" | "ocean" | "plain" | "mount";
export const LVL_ZONES: readonly LvlZone[] = ["all", "ocean", "plain", "mount"];

/** Level byte range [from, to) of a zone: sea under waterLvl, mountain from mountLvl. */
export function lvlZone(world: Pick<WorldConf, "waterLvl" | "mountLvl">, zone: LvlZone): [number, number] {
  const w = clampByte(world.waterLvl), m = Math.max(w, clampByte(world.mountLvl));
  switch (zone) {
    case "ocean": return [0, w];
    case "plain": return [w, m];
    case "mount": return [m, 256];
    default: return [0, 256];
  }
}

const clampByte = (v: number) => Math.max(0, Math.min(256, Math.round(v)));

// ---------- rules ----------

/** The rule of a row of entries (1 or 4): the hash classes it takes and its ranges. */
export interface ItemRule {
  /** Stored mod (× 4 for a 4-direction row). */
  mod: number;
  /** Stored eq of each entry. */
  eqs: number[];
  lvl: [number, number];
  flore: [number, number];
}

export function itemRule(items: readonly ItemDef[], start: number, size: number): ItemRule {
  const it = items[start];
  return {
    mod: it.flore.mod,
    eqs: items.slice(start, start + size).map((e) => e.flore.eq),
    lvl: [it.l[0], it.l[1]],
    flore: [it.flore.min, it.flore.max],
  };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const meets = (a: [number, number], b: [number, number]) => Math.max(a[0], b[0]) < Math.min(a[1], b[1]);

/** True when some tile can match both rules (then only the later item shows). */
export function rulesOverlap(a: ItemRule, b: ItemRule): boolean {
  if (!meets(a.lvl, b.lvl) || !meets(a.flore, b.flore) || a.mod < 1 || b.mod < 1) return false;
  const g = gcd(a.mod, b.mod);
  // H % ma == ea and H % mb == eb have a common H iff ea ≡ eb (mod gcd).
  return a.eqs.some((ea) => b.eqs.some((eb) => (ea - eb) % g === 0));
}

/** The graph rows (Y = (H >> 2) % 256) a rule takes: 1 per row taken. */
export function ruleRows(r: ItemRule): Uint8Array {
  const rows = new Uint8Array(256);
  if (r.mod < 1) return rows;
  // H runs over one period of both (H >> 2) % 256 and H % mod; past 64 periods, mark what is reached.
  const period = (1024 / gcd(1024, r.mod)) * r.mod;
  const eqs = new Set(r.eqs.map((e) => ((e % r.mod) + r.mod) % r.mod));
  for (let h = 0, n = Math.min(period, 1024 * 64); h < n; h++) if (eqs.has(h % r.mod)) rows[(h >> 2) & 255] = 1;
  return rows;
}

/** For each row of a biome (by its index in `rules`), the indexes of the rows it overlaps. */
export function overlaps(rules: readonly ItemRule[]): number[][] {
  const out = rules.map(() => [] as number[]);
  for (let i = 0; i < rules.length; i++) {
    for (let j = i + 1; j < rules.length; j++) {
      if (rulesOverlap(rules[i], rules[j])) out[i].push(j), out[j].push(i);
    }
  }
  return out;
}
