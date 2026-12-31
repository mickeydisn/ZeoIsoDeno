/** A growing building as tiles to draw, x and y from its start tile (as `villageLayout`, not centred). Pure. */
import { isGardenTile } from "../../../game/people/courts.ts";
import type { GrowCell } from "../../../game/growing/types.ts";
import { tileLayer } from "../config/model.ts";
import { layerTintOf, rotated, tintedAssets } from "../place.ts";
import type { BuildingConfig } from "../types.ts";
import { type LayoutTile, solidOf, type VillageItem } from "../villageLayout.ts";
import { passes } from "./quarters/pass.ts";
import { familyOf } from "./quarters/quarters.ts";
import { NESW } from "../../../core/sides.ts";

/** Open ground of the building: the court. It is kept even bare (the page lays earth under it). */
const COURT = "YardIn";
/** Layers a person can walk on: the court, the paths, what only decorates (and the galleries, "gallery2"). */
const OPEN_GROUND = ["FP", "path", "0"];

/**
 * The tiles of a `layoutOf` a person can walk on: court, paths and gardens (courts.ts). Every other tile of the layout is solid (the
 * building, a worker's lodge, a fence but not its gates); a place the layout does not name is plain ground.
 */
export const walkableOf = (layout: readonly LayoutTile[]): Set<string> => new Set(layout.filter((t) => t.walk).map((t) => `${t.x},${t.y}`));
/** The tile that only decorates, in the court or round the building. */
const PROP = "Prop";
const SIDES: readonly [number, number][] = NESW;
/** The pictures a court is furnished from: pieces of the two yard kits (every label is in the Asset Manager). */
const GARDEN = (pieces: string[]) => pieces.map((p) => `3d-yard_colombage_garden-colombage-essai_${p}`);
const CRATE = (pieces: string[]) => pieces.map((p) => `3d-yard_crates_${p}`);
const TREES = GARDEN(["wall_1_0", "corner_1_0", "corner_2_0"]);
const PLANTS = GARDEN(["wall_1_1", "corner_1_1", "wall_2_0", "inside_0_0"]);
const CRATES = CRATE(["wall_1_0", "wall_2_0", "corner_1_0", "corner_2_0", "inner-corner_2_0"]);
const hash = (x: number, y: number, salt: number) => (Math.imul(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ salt, 2654435761) >>> 8) % 100;

/**
 * What stands on a court tile (null: bare). Two tiles in three carry something: trees on the edges, lighter things
 * in the middle; a garden for timber-framed houses, barrels and crates with some trees for the others.
 */
function furniture(x: number, y: number, edge: boolean, garden: boolean): string | null {
  if (hash(x, y, 1) >= 72) return null;
  const tree = hash(x, y, 2) < (edge ? (garden ? 65 : 40) : 10);
  const from = tree ? TREES : garden || (!edge && hash(x, y, 3) < 30) ? PLANTS : CRATES;
  return from[hash(x, y, 4) % from.length];
}

const houseOf = (court: readonly string[]) => court.some((k) => /yard_(crates|colombage)/.test(k));

/** Every picture `layoutOf` may put on a tile of this config: each tile in each of its variants and turns, and what the court of a house is furnished with. */
export function layoutKeys(cfg: BuildingConfig): Set<string> {
  const out = new Set<string>(), court: string[] = [];
  const turned = (a: Parameters<typeof rotated>[0]) => {
    for (let turn = 0; turn < 4; turn++) out.add(rotated(a, turn).key ?? "");
  };
  for (const def of [...cfg.startTileOptions, ...cfg.listFaceKey]) {
    for (const v of def.variants ?? []) {
      if (def.name === COURT) court.push(...v.assets.map((a) => a.key ?? ""));
      for (const a of tintedAssets(v.assets, layerTintOf(cfg, def))) turned(a);
    }
  }
  if (houseOf(court)) for (const key of [...TREES, ...PLANTS, ...CRATES]) turned({ key });
  out.delete("");
  return out;
}

/** `closed` is drawn over `grown` (it only adds tiles). `cfg`: the one `grow` was given. */
export function layoutOf(cfg: BuildingConfig, names: readonly string[], grown: readonly GrowCell[], closed: readonly GrowCell[] = []): LayoutTile[] {
  const defs = new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name, t]));
  const cells = new Map([...grown, ...closed].map((c) => [`${c[0]},${c[1]}`, c]));
  const out: LayoutTile[] = [];
  const defAt = (x: number, y: number) => {
    const c = cells.get(`${x},${y}`);
    return c && { def: defs.get(names[c[2]]), turn: c[3] };
  };
  /** The way from a door: the tile before it and the next one stay free. */
  const passage = new Set<string>();
  for (const [x, y, name, turn] of cells.values()) {
    defs.get(names[name])?.face.forEach((label, side) => {
      const [dx, dy] = SIDES[(side + turn) % 4];
      if (label?.includes("outD")) for (const n of [1, 2]) passage.add(`${x + n * dx},${y + n * dy}`);
    });
  }
  const own = defs.get(COURT)?.variants?.flatMap((v) => v.assets.map((a) => a.key ?? "")) ?? [];
  const house = houseOf(own), garden = own.some((k) => k.includes("colombage"));
  /** The court of a house is furnished here; another kit shows all its own things. */
  const court = (x: number, y: number, items: VillageItem[]): VillageItem[] => {
    if (passage.has(`${x},${y}`)) return [];
    const edge = SIDES.some(([dx, dy]) => defAt(x + dx, y + dy)?.def?.name !== COURT);
    const key = furniture(x, y, edge, garden);
    if (!house) return items;
    return key ? [{ key: rotated({ key }, hash(x, y, 5) % 4).key, up: 0, ox: 0, oy: 0 }] : [];
  };
  /** What grows outside a house: a tree, else a bush or plants. */
  const green = (x: number, y: number): VillageItem[] => {
    const from = hash(x, y, 2) < 60 ? TREES : PLANTS;
    return [{ key: rotated({ key: from[hash(x, y, 4) % from.length] }, hash(x, y, 5) % 4).key, up: 0, ox: 0, oy: 0 }];
  };
  const family = familyOf(cfg)?.family;
  const court0 = new Set(grown.filter((c) => names[c[2]] === COURT).map((c) => `${c[0]},${c[1]}`));
  for (const [x, y, name, turn, variant] of cells.values()) {
    const def = defs.get(names[name]);
    if (!def) continue;
    const items: VillageItem[] = tintedAssets(def.variants?.[variant]?.assets ?? [], layerTintOf(cfg, def))
      .map((a) => rotated(a, turn))
      .filter((a) => a.key)
      .map((a) => ({ key: a.key, up: a.h ?? 0, ox: a.off?.x ?? 0, oy: a.off?.y ?? 0 }))
      .sort((a, b) => a.up - b.up);
    if (def.name === COURT) out.push({ x, y, items: court(x, y, items), solid: null, walk: true });
    else if (def.name === PROP) {
      const own = passage.has(`${x},${y}`) ? [] : house ? green(x, y) : items;
      if (own.length) out.push({ x, y, items: own, solid: null, walk: true });
    }
    else if (items.length) {
      const layer = tileLayer(def), solid = solidOf(items);
      // a gate (a fence layer that draws nothing solid) lets through
      const walk = OPEN_GROUND.includes(layer) || layer.startsWith("gallery") || (layer === "F" && !solid) || isGardenTile(def.name!);
      // a fence drawn over the court (the front of a start court): the ground stays walked
      if (layer === "F" && court0.has(`${x},${y}`)) out.push({ x, y, items, solid: null, walk: true });
      else out.push({ x, y, items, solid: walk ? null : solid, ...(walk ? { walk } : passes(family, def.name!) ? { pass: true } : {}) });
    }
  }
  return out;
}
