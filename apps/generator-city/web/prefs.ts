/// <reference lib="dom" />
/** City Config Editor: what the page remembers, and the city's toggles of the Map filters panel. */
import { readLocal } from "../../../libs/web/dom.ts";
import { clampTerrain } from "@iso-engine/generator/city/model.ts";
import { DEFAULT_TERRAIN, type TerrainParams } from "@iso-engine/generator/city/sim/terrain.ts";
import { clampPixel, type MapFilters, readFilters } from "@iso-engine/generator/map/viewer/view.ts";
import { DEFAULT_LAYERS, type Layers } from "./ui/render.ts";
import { areaCentre } from "./ui/sidebar.ts";

export const PREFS_KEY = "tools-city";
export const TEMPLATE = "default";
/** The city's own toggles of the Map filters panel (the map's Shade stands for the old Relief). */
export const CITY_FILTERS: {
  key: Exclude<keyof Layers, "relief">;
  label: string;
  title: string;
  swatch?: string;
}[] = [
  {
    key: "roads",
    label: "Roads",
    title: "Tile colours painted by roads and paths",
  },
  {
    key: "buildings",
    label: "Buildings",
    title: "Tiles covered by buildings, one colour per type",
  },
  {
    key: "frise",
    label: "Frise",
    title: "Frise tiles: locked, no road can start on them",
    swatch: "rgb(226, 165, 58)",
  },
  {
    key: "graph",
    label: "Graph",
    title:
      "Nodes and links of the city graph (main, crossing, connect, building), and the 140-tile reach",
  },
  {
    key: "power",
    label: "Power",
    title: "Power of each node at the end (amber +, blue −)",
  },
];

export interface Prefs {
  current: string;
  /** The map config and the city area (a square of the world around the city's start). */
  terrain: TerrainParams;
  /** The nav map: centre (world tiles), pixel size, filters. */
  view: { x: number; y: number; pixel: number };
  filters: MapFilters;
  layers: Layers;
  speed: string;
}

export function loadPrefs(): Prefs {
  const base: Prefs = {
    current: TEMPLATE,
    terrain: { ...DEFAULT_TERRAIN },
    view: { ...areaCentre(DEFAULT_TERRAIN), pixel: 2 },
    filters: readFilters({}),
    layers: { ...DEFAULT_LAYERS },
    speed: "10",
  };
  try {
    const p = readLocal(PREFS_KEY) as Partial<Prefs>;
    const terrain = clampTerrain(p.terrain ?? {}, base.terrain);
    const v = (p.view ?? {}) as Partial<Prefs["view"]>;
    const num = (n: unknown, fb: number) =>
      typeof n === "number" && Number.isFinite(n) ? n : fb;
    const centre = areaCentre(terrain);
    return {
      current: typeof p.current === "string" ? p.current : base.current,
      terrain,
      view: {
        x: num(v.x, centre.x),
        y: num(v.y, centre.y),
        pixel: clampPixel(num(v.pixel, base.view.pixel)),
      },
      filters: readFilters(p.filters ?? {}),
      layers: { ...base.layers, ...(p.layers ?? {}) },
      speed: typeof p.speed === "string" ? p.speed : base.speed,
    };
  } catch {
    return base;
  }
}
