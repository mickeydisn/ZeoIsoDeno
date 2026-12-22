/** Plain data types of the shared map (read by the game, the editors and the protocol). */

export type ItemsBoxType = "text";

export type ItemsBoxContent = {
  text?: string;
  [key: string]: unknown;
  /** Things a player can take from the box into the bag. */
  items?: { id: string; n: number }[];
};

export type ItemsBox = {
  id: string;
  title: string;
  type: ItemsBoxType;
  content: ItemsBoxContent;
  createdAt: number;
  updatedAt?: number;
};

export type ActionFieldType =
  | "number"
  | "range"
  | "color"
  | "boolean"
  | "select"
  | "text";

export interface ActionField {
  key: string;
  type: ActionFieldType;
  label: string;
  default: number | string | boolean | number[];
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: string }[];
}

export type TileEntityInfo = {
  name: string;
  assetkey: string;
  direction: string;
  lvl: number;
};

export type TileBuildingInfo = {
  possibleFace: unknown[];
  isFaceConfigured: boolean;
  isFaceConfiguredType: string;
  computePosibleFace: unknown[];
  score: number;
  building: unknown;
};

export type TileInfo = {
  x: number;
  y: number;
  currentLvl: number;
  currentColor: [number, number, number];
  isBlock: boolean;
  isFrise: boolean;
  buildingTile: TileBuildingInfo | null;
  items: Array<{ t?: string; key?: string; [key: string]: unknown }>;
  genItems: Array<{ t?: string; key?: string; [key: string]: unknown }>;
  entities: TileEntityInfo[];
  biome: string;
  fHydro: number;
  fTemp: number;
  peakType: string;
  peakValue: number;
  itemsBox: ItemsBox | null;
};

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

/** What a client sends: a delta is the flat form (x, y + changes) or a saved row {x, y, data}. */
export type SentDelta = (DeltaData & { x: number; y: number }) | TileDelta;

export interface MapChunkTime {
  cx: number;
  cy: number;
  /** When the chunk was last changed (ms). */
  updated: number;
}
