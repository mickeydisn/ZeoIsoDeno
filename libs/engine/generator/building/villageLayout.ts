/**
 * A building of a village as tiles round its centre: what `placeBuilding` draws for a config, a seed and a size, on
 * empty flat ground. The same words give the same building, wherever it stands. Pure.
 */
import type { MapStore } from "../../map/store.ts";
import type { VillageBuilding } from "../../game/worldTypes.ts";
import { sizeOf } from "./assets/model.ts";
import { placeBuilding } from "./place.ts";
import type { BuildingConfig } from "./types.ts";

export interface VillageItem {
  /** A sheet label with its direction and filter, as `SceneSheets.named` reads it. */
  key: string;
  /** Levels of items above the ground (a roof on its walls). */
  up: number;
  ox: number;
  oy: number;
  /** As `LandThing.full` and `floor` (render/scene/land.ts): a built tile, a ground one walks on. */
  full?: boolean;
  floor?: boolean;
}

export interface LayoutTile {
  x: number;
  y: number;
  items: VillageItem[];
  /** What stops who walks: a house, or a fence (not its gates). */
  solid: "house" | "fence" | null;
  /** Sides nobody crosses (outpost fences), one bit each: +x, +y, -x, -y. A "fence" tile with them is walked on up to them. */
  walls?: number;
  /** A person can walk on it (growing buildings: court and paths, grow/layout.ts). */
  walk?: boolean;
}

/** The pictures that stop who walks: houses (house_, house2_mid...), the warehouse of age 3, huts; not their yards or fences. */
const HOUSE = /house_|house\d_(low|mid|high)|store3_(low|mid|high)|hut_|_Hut_|corridor_panel/;

export const solidOf = (items: VillageItem[]): LayoutTile["solid"] => {
  if (items.some((i) => HOUSE.test(i.key))) return "house";
  return items.some((i) => i.key.includes("fence_") && !/_(door|gate)_/.test(i.key)) ? "fence" : null;
};

/** `cfg`: normalized. Empty when the config cannot grow. */
export function villageLayout(cfg: BuildingConfig, spec: Pick<VillageBuilding, "seed" | "size">): LayoutTile[] {
  const map = { getTile: () => ({ isFrise: false, lvl: 0, rBuildTile: 0 }) } as unknown as MapStore;
  const grown = placeBuilding(cfg, map, 0, 0, { grow: sizeOf(cfg, spec.size).grow, close: cfg.endLoopMax }, { seed: spec.seed });
  if (!grown.ok) return [];
  const tiles = new Map<string, { x: number; y: number; items: VillageItem[] }>();
  for (const a of grown.actions as unknown as { func: string; x: number; y: number; assetKey?: string; h?: number; off?: { x: number; y: number } }[]) {
    if (a.func !== "itemAddKey" && a.func !== "clearItem") continue;
    const k = `${a.x},${a.y}`;
    let tile = tiles.get(k);
    if (!tile) tiles.set(k, tile = { x: a.x, y: a.y, items: [] });
    if (a.func === "clearItem") tile.items = [];
    else if (a.assetKey) tile.items.push({ key: a.assetKey, up: a.h ?? 0, ox: a.off?.x ?? 0, oy: a.off?.y ?? 0 });
  }
  const full = [...tiles.values()].filter((t) => t.items.length);
  if (!full.length) return [];
  const middle = (v: number[]) => Math.round((Math.min(...v) + Math.max(...v)) / 2);
  const cx = middle(full.map((t) => t.x)), cy = middle(full.map((t) => t.y));
  return full.map((t) => ({ x: t.x - cx, y: t.y - cy, items: t.items.sort((a, b) => a.up - b.up), solid: solidOf(t.items) }));
}
