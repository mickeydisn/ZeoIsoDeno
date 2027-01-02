/// <reference lib="dom" />
/** Map Generator: what the page remembers (the open config, the view, the tab). */
import { readLocal } from "../../../libs/web/dom.ts";
import { typedNum } from "@iso-engine/core/num.ts";
import { layerOf } from "@iso-engine/generator/map/viewer/layers.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/viewer/model.ts";
import {
  clampPixel,
  type InspectorTab,
  MAP_FILES,
  type MapFileKey,
  type MapFilters,
  type PreviewArea,
  readFilters,
} from "./types.ts";
import { LVL_ZONES, type LvlZone } from "@iso-engine/generator/map/plants/items.ts";
import { PREVIEW_SIZES } from "./ui/sidebar.ts";

export const PREFS_KEY = "generator-map";

export interface Prefs {
  current: string;
  area: PreviewArea;
  layer: string;
  /** The shown layer follows the open tab and section of the inspector. */
  follow: boolean;
  /** The map's filters, the same as the World's. */
  filters: MapFilters;
  tab: InspectorTab;
  open: string[];
  /** Pinned world tile. */
  pinned: { x: number; y: number } | null;
  itemFilter: string;
  /** Biome edited in the Biomes tab. */
  biome: string;
  /** Items tab: selected row (index of its first entry, -1 none) and the graph's level zone. */
  itemSel: number;
  itemZone: LvlZone;
  jsonFile: MapFileKey;
  /** Relief type shown in the graph of the Relief tab. */
  reliefType: string;
  /** The relief graph shows only the land bytes. */
  reliefLand: boolean;
}

export const DEFAULT_AREA: PreviewArea = { x: 0, y: 0, size: 512, pixel: 2 };

export const TABS: InspectorTab[] = [
  "world",
  "noise",
  "relief",
  "biomes",
  "items",
  "json",
];

export function loadPrefs(): Prefs {
  const base: Prefs = {
    current: MAP_TEMPLATE,
    area: { ...DEFAULT_AREA },
    layer: "final",
    follow: true,
    filters: readFilters(undefined),
    tab: "world",
    open: [],
    pinned: null,
    itemFilter: "",
    biome: "",
    itemSel: -1,
    itemZone: "all",
    jsonFile: "world",
    reliefType: "Coli",
    reliefLand: true,
  };
  const p = readLocal(PREFS_KEY) as Partial<Prefs> & { overlays?: unknown };
  const a = (p.area ?? {}) as Partial<PreviewArea>;
  const int = (v: unknown, fb: number) =>
    typedNum(String(v ?? ""), { min: -1e6, max: 1e6, integer: true }, fb);
  return {
    current: typeof p.current === "string" ? p.current : base.current,
    area: {
      x: int(a.x, base.area.x),
      y: int(a.y, base.area.y),
      size: PREVIEW_SIZES.includes(a.size as number)
        ? a.size as number
        : base.area.size,
      pixel: clampPixel(int(a.pixel, base.area.pixel)),
    },
    layer: typeof p.layer === "string" ? layerOf(p.layer).key : base.layer,
    follow: p.follow ?? base.follow,
    // Older prefs: `overlays` (shade, chunks, items).
    filters: readFilters({
      ...(p.overlays as object ?? {}),
      ...(p.filters ?? {}),
    }),
    tab: TABS.includes(p.tab as InspectorTab)
      ? p.tab as InspectorTab
      : base.tab,
    open: Array.isArray(p.open)
      ? p.open.filter((s) => typeof s === "string")
      : base.open,
    pinned:
      p.pinned && Number.isFinite(p.pinned.x) && Number.isFinite(p.pinned.y)
        ? p.pinned
        : null,
    itemFilter: typeof p.itemFilter === "string" ? p.itemFilter : "",
    biome: typeof p.biome === "string" ? p.biome : "",
    itemSel: Number.isInteger(p.itemSel) ? p.itemSel as number : -1,
    itemZone: LVL_ZONES.includes(p.itemZone as LvlZone)
      ? p.itemZone as LvlZone
      : base.itemZone,
    jsonFile: (MAP_FILES as readonly string[]).includes(p.jsonFile as string)
      ? p.jsonFile as MapFileKey
      : base.jsonFile,
    reliefType: typeof p.reliefType === "string"
      ? p.reliefType
      : base.reliefType,
    reliefLand: typeof p.reliefLand === "boolean"
      ? p.reliefLand
      : base.reliefLand,
  };
}
