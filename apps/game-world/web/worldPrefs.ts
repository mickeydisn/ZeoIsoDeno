/// <reference lib="dom" />
/** World page: its saved preferences, its tints and what a saved block holds. */
import { readLocal } from "../../../libs/web/dom.ts";
import { typedNum } from "@iso-engine/core/num.ts";
import { layerOf } from "@iso-engine/generator/map/layers.ts";
import { WORLD_DEFAULT } from "@iso-engine/world/model.ts";
import type { MapBlock } from "../../../libs/web/map/blockMap.ts";
import { clampPixel, DEFAULT_SAVED_FILTERS, type DeltaData, type MapConf, type MapFilters, type MapRegion, readFilters, type SavedFilters, type WorldView as SavedView } from "./types.ts";

export const PREFS_KEY = "game-world";

export interface Prefs {
  current: string;
  /** Where each world was left. */
  views: Record<string, SavedView>;
  /** The map's filters, the same as the Map Generator's. */
  filters: MapFilters;
  /** The World's own filters. */
  saved: SavedFilters;
}

export const DEFAULT_VIEW: SavedView = { x: 0, y: 0, pixel: 2, pinned: null };

/** The World's data of a block: its saved tiles. */
export interface Saved {
  /** Saved tiles of the block by sample index (one sample per tile only); null until read. */
  deltas: Map<number, DeltaData | null> | null;
  /** Saved tiles holding items the generator did not put there: sample index, item keys. */
  custom: { i: number; keys: string[] }[];
}

export type Block = MapBlock<Saved>;

export const chunkKey = (cx: number, cy: number) => `${cx},${cy}`;

export function loadPrefs(): Prefs {
  const p = readLocal(PREFS_KEY) as Partial<Prefs> & {
    overlays?: Record<string, unknown>;
    contourStep?: number;
    steepDiff?: number;
  };
  const int = (v: unknown, fb: number) =>
    typedNum(String(v ?? ""), { min: -1e7, max: 1e7, integer: true }, fb);
  const views: Record<string, SavedView> = {};
  for (const [name, raw] of Object.entries(p.views ?? {})) {
    const v = (raw ?? {}) as Partial<SavedView>;
    const pin =
      v.pinned && Number.isFinite(v.pinned.x) && Number.isFinite(v.pinned.y)
        ? { x: int(v.pinned.x, 0), y: int(v.pinned.y, 0) }
        : null;
    views[name] = {
      x: int(v.x, 0),
      y: int(v.y, 0),
      pixel: clampPixel(int(v.pixel, DEFAULT_VIEW.pixel)),
      pinned: pin,
    };
  }
  // Older prefs kept every filter in `overlays`, and the two numbers apart.
  const old = {
    ...(p.overlays ?? {}),
    contourStep: p.contourStep,
    steepDiff: p.steepDiff,
  };
  const savedRaw = { ...old, ...(p.saved ?? {}) } as Record<string, unknown>;
  const saved = { ...DEFAULT_SAVED_FILTERS };
  for (const k of Object.keys(saved) as (keyof SavedFilters)[]) {
    if (typeof savedRaw[k] === "boolean") saved[k] = savedRaw[k] as boolean;
  }
  return {
    current: typeof p.current === "string" ? p.current : WORLD_DEFAULT,
    views,
    filters: readFilters({ ...old, ...(p.filters ?? {}) }),
    saved,
  };
}

/** The world map shows one layer: the game's tiles. */
export const LAYER = layerOf("final");

/** Tint of the Frise and Block filters, and its alpha. */
export const FRISE_RGBA = [40, 110, 255, 0.4] as const;
export const BLOCK_RGBA = [230, 40, 40, 0.4] as const;
export const css = ([r, g, b]: readonly number[]) => `rgb(${r}, ${g}, ${b})`;

/** The key of the item the generator put on sample i, or null. */
export const genItemKey = (r: MapRegion, conf: MapConf, i: number): string | null =>
  r.item[i] >= 0 ? conf.items.items[r.item[i]]?.key ?? null : null;

/** Keys of the custom items on sample i of a block. */
export const customOf = (b: Block, i: number): string[] =>
  b.data.custom.find((c) => c.i === i)?.keys ?? [];
