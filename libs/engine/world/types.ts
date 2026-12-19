/**
 * Saved worlds (World app, apps/game-world): a terrain made by a map
 * config of iso-config/generator-map, plus the tiles the game changed, saved by
 * iso-game/map/persistence in one SQLite file per world.
 */
import type { MapFiles } from "../generator/map/types.ts";

/**
 * What the game saves for a changed tile (Tile.toDeltaJson, without x and y):
 * only the keys that differ from the generated tile.
 */
export interface DeltaData {
  lvl?: number;
  /** RGBA (or RGB). */
  color?: number[];
  isBlock?: boolean;
  isFrise?: boolean;
  items?: unknown[];
  /** An object adds or replaces a box; null removes it. */
  itemsBox?: unknown | null;
}

/** A saved tile, world coordinates. `data` is null for a row saved without data. */
export interface TileDelta {
  x: number;
  y: number;
  data: DeltaData | null;
}

/** A chunk with saved tiles. */
export interface ChunkSummary {
  cx: number;
  cy: number;
  /** Rows saved in the chunk. */
  tiles: number;
  /** Rows that hold data. */
  withData: number;
}

/** The settings of a world, kept in its db (table world_meta). */
export interface WorldMeta {
  /** The iso-config/generator-map folder it was made from. */
  mapConfig: string;
  /** Copy of that folder's files when the world was made; null = read the folder (the default world). */
  mapFiles: Partial<MapFiles> | null;
  description: string;
  /** ISO date, "" when unknown. */
  createdAt: string;
}

/** A world in the list. */
export interface WorldInfo extends WorldMeta {
  name: string;
  /** Db file, relative to the repository root. */
  file: string;
  /** The game's own db (data/map_data.db): cannot be deleted. */
  isDefault: boolean;
  chunks: number;
  tiles: number;
  withData: number;
}

/** One world, opened: its info, the map config files it is drawn with, its saved chunks. */
export interface WorldState {
  info: WorldInfo;
  files: Partial<MapFiles>;
  chunks: ChunkSummary[];
}
