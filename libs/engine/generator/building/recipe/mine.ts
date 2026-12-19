/**
 * What the hand-made buildings already draw, by tile role: every config's tiles are sorted by
 * the shape of their face at r0 (house corner, fence wall, tunnel T...), and each look (asset
 * stack: key, keyR, h) is counted. The recipe tile shapes are the same at r0, so a mined `keyR`
 * fits them as is. Evidence for the theme roles (PLAN.md 4.1). Pure.
 */
import type { BuildingConfig, Face, TileAsset } from "../types.ts";
import { baseEdgeType, edgeTypeOf, layerOf } from "../config/labels.ts";

/** Family of a layer, from its usual id. */
export type Family = "house" | "fence" | "yard" | "tunnel" | "prop" | "ground";

export function familyOf(layer: string): Family | null {
  if (layer === "X") return "ground";
  if (/^H/.test(layer)) return "house";
  if (layer === "FP") return "yard";
  if (/^F\d*$/.test(layer)) return "fence";
  if (layer === "CL") return "tunnel";
  if (layer === "0") return "prop";
  return null;
}

/** Part of a tile from its face types at r0 (the recipe module shapes), or null. */
const SHAPES: Record<string, string> = {
  // house
  "out out out out": "single",
  "out out r l": "corner",
  "eq eq l r": "innerCorner",
  "eq l out r": "wall",
  "eq l outD r": "door",
  "eq eq eq eq": "in",
  // rings (fence, yard)
  "in l out r": "wall",
  "in in l r": "innerCorner",
  "in l outD r": "gate",
  // tunnel
  "in out outD out": "end",
  "in out in out": "path",
  "in in out out": "corner",
  "in in in out": "t",
  "in in in in": "x",
  // props
  "all all all all": "prop",
};

/** `family.part` of a tile, from its layer and face (null: a shape the recipes do not use). */
export function roleOf(layer: string, face: Face): string | null {
  const family = familyOf(layer);
  if (!family || family === "ground") return null;
  const key = face.map((l) => (l ? baseEdgeType(edgeTypeOf(l)) : "·")).join(" ");
  const part = SHAPES[key];
  if (!part) return null;
  // Ring shapes share a name with house ones ("out out r l" = corner for both).
  return `${family}.${part}`;
}

export interface MinedLook {
  /** The asset stack, `sufix` and `off` dropped. */
  assets: TileAsset[];
  /** Variants that draw it, all configs together. */
  count: number;
  /** Configs it comes from. */
  from: string[];
}

/** Per role: the looks drawn by the configs, most used first. */
export function mineLooks(configs: { name: string; config: BuildingConfig }[]): Record<string, MinedLook[]> {
  const out = new Map<string, Map<string, MinedLook>>();
  for (const { name, config } of configs) {
    for (const t of [...(config.listFaceKey ?? []), ...(config.startTileOptions ?? [])]) {
      const layer = t.layer ?? layerOf(t.face.find(Boolean) ?? "X");
      const role = roleOf(layer, t.face);
      if (!role) continue;
      for (const v of t.variants ?? []) {
        if (!v.weight || !v.assets?.length) continue;
        const assets = v.assets.map(({ key, keyR, h }) => ({ key, ...(keyR ? { keyR } : {}), ...(h ? { h } : {}) }));
        const id = JSON.stringify(assets);
        const looks = out.get(role) ?? new Map<string, MinedLook>();
        const look: MinedLook = looks.get(id) ?? { assets, count: 0, from: [] };
        look.count++;
        if (!look.from.includes(name)) look.from.push(name);
        looks.set(id, look);
        out.set(role, looks);
      }
    }
  }
  return Object.fromEntries(
    [...out].sort(([a], [b]) => a.localeCompare(b)).map(([role, looks]) => [role, [...looks.values()].sort((a, b) => b.count - a.count)]),
  );
}

/** Per sheet (`Wall-A`): its rows used by the mined looks, and in which roles with which keyR. */
export function sheetUsage(mined: Record<string, MinedLook[]>): Record<string, Record<string, string[]>> {
  const out: Record<string, Record<string, Set<string>>> = {};
  for (const [role, looks] of Object.entries(mined)) {
    for (const look of looks) {
      for (const a of look.assets) {
        const m = /^(.*)_(\d{3})$/.exec(a.key);
        if (!m) continue;
        const rows = (out[m[1]] ??= {});
        (rows[m[2]] ??= new Set()).add(`${role} r${a.keyR ?? 0}${a.h ? ` h${a.h}` : ""}`);
      }
    }
  }
  return Object.fromEntries(
    Object.entries(out).sort(([a], [b]) => a.localeCompare(b)).map(([sheet, rows]) => [
      sheet,
      Object.fromEntries(Object.entries(rows).sort(([a], [b]) => a.localeCompare(b)).map(([r, s]) => [r, [...s].sort()])),
    ]),
  );
}
