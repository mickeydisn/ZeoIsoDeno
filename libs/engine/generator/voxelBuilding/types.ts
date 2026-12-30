/**
 * Voxel Building: the types of the 3D building generator. Pure: no DOM, no Deno.
 *
 * A building's layout comes from its config of iso-config/building-config
 * (read, never written). Its 3D drawing is a look (put together from the building's layers)
 * that gives each layer of the building a kit (iso-config/asset-voxel-building-kit/):
 * a parametric recipe (house, fence, corridor, yard) whose shape follows the
 * tile's edges.
 *
 * Frame: the map's own, as the Voxel Environment: x towards E, y towards S
 * (in tiles), z up (in levels); the origin is the centre of the tile, on the ground.
 */
import type { ParamTree, Vec3 } from "../../asset/voxelEnv/types.ts";
import type { Material } from "./model/materials.ts";

export type { ParamTree, ParamValue, Vec3 } from "../../asset/voxelEnv/types.ts";

/** The sides of a tile, as the building generator's faces: 0 N, 1 E, 2 S, 3 W. */
export type Side = 0 | 1 | 2 | 3;

/**
 * What a side of a tile is, from its edge label `<layer>_<type>`:
 * - out:   an outside edge (`out`): a wall, a fence, the foot of the roof;
 * - door:  an outside edge with a door (`outD`);
 * - along: the next tile of the same wall (`l`, `r`);
 * - open:  inside the building or the yard (`in`, `eq`, `all`, anything else);
 * - none:  no edge (`null`, `X`, ""): nothing beyond.
 */
export type SideKind = "out" | "door" | "along" | "open" | "none";

/** A tile's shape, read from its 4 edges. */
export interface TileShape {
  /** The tile's layer (`H`, `F`, ...; "start" for a start tile). */
  layer: string;
  sides: [SideKind, SideKind, SideKind, SideKind];
  /**
   * Inner corners (a notch of the outline): 0 NE, 1 SE, 2 SW, 3 NW, the corner
   * between side c and side c + 1. Only on a tile with no outside side.
   */
  notches: number[];
}

/** A kit: a reusable recipe for the tiles of one layer (kits/<name>.json). Same form as a Voxel Environment model. */
export interface KitConf {
  version: number;
  archetype: string;
  style: "lowpoly" | "rounded" | "voxel";
  description: string;
  palette: Record<string, string>;
  /** What the roles are made of (materials.ts), for the 3D world's patterns. */
  materials?: Record<string, Material>;
  /**
   * Named sets of colours, over the palette: the same shape in other colours. A colour may be a list:
   * each building picks one of them.
   */
  colors?: Record<string, LookPalette>;
  params: ParamTree;
}

/** Storeys of a layer's tiles: a number, or "auto" (read from the tile's 2D drawing). */
export type Storeys = number | "auto";

/**
 * A colour of a look's palette: one "#rrggbb", or several: a building picks one
 * of them by its colour scheme (the same index for every role, modulo the list's
 * length), so each building of the game can wear other colours.
 */
export type LookColor = string | string[];

/** Colours by role (wall, roof, band, ...) over the kit's palette. */
export type LookPalette = Record<string, LookColor>;

/** What a layer of the building draws. */
export interface LayerLook {
  kit: string;
  /** House and corridor kits: the height in levels ("auto": from the 2D drawing). */
  storeys?: Storeys;
  /** Looks of each tile type (rows of the sheet): seed + 0, seed + 1, ... Default 1. */
  variants?: number;
  /** Parameters over the kit's, for this layer (wall style: windows, panels, ...; a range [min, max] varies by variant). */
  overrides?: ParamTree;
  /** Colours over the kit's, for this layer. */
  palette?: LookPalette;
}

/** One tile type's own settings, over its layer's. */
export interface TileLook {
  kit?: string;
  storeys?: Storeys;
  variants?: number;
  overrides?: ParamTree;
  /** Colours over its layer's. */
  palette?: LookPalette;
  /** Draw nothing for this tile type. */
  skip?: boolean;
}

/** A look: the 3D drawing of one building (looks/<name>.json). */
export interface LookConf {
  version: number;
  /** The building it draws: a config name of iso-config/building-config. */
  building: string;
  description: string;
  /** Base seed of every tile (variant v of a tile: seed + hash(tile) + v). */
  seed: number;
  /** By layer name. A layer with no entry draws nothing. */
  layers: Record<string, LayerLook>;
  /** By tile name (T1, HouseCorner, ...). */
  tiles: Record<string, TileLook>;
}

/** A flat face with its colour (r, g, b in 0..1), in the tile's frame. */
export interface ColoredFace {
  pts: Vec3[];
  color: Vec3;
  /** What it is made of, when its kit says it. */
  material?: Material;
  /** The moving part it belongs to (1, 2, ...), none if fixed. */
  part?: number;
  /** Which primitive of its tile it comes from. */
  solid?: number;
}

/** A row of a look's sheet: one level slice of one variant of one tile type. */
export interface LookRow {
  label: string;
  tile: string;
  variant: number;
  /** The level the slice starts at: the game draws it at `h = slice`. */
  slice: number;
}
