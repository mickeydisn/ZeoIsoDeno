/** Types of a building config. Edge labels are `<layer>_<edgeType>` (`F_out`), or `<layer>` alone (`X`). */

export type EdgeLabel = string | null;

export type Face = EdgeLabel[];

export interface TileFunction {
  func: string;
  size: number;
}

/**
 * One asset drawn on a tile: an Asset Manager label (`wallBlock`, no direction, no `#` part),
 * `keyR`: its picture on the tile at r0 (0 NE, 1 NW, 2 SW, 3 SE; each turn of the tile takes
 * the next one, `rotated()` in place.ts), at height `h`, coloured by `sufix`
 * (`#H<hue>_S<sat>_C<contrast>_B<bright>`), moved by `off` (tile units, at r0: turned with the tile).
 */
export interface TileAsset {
  key: string;
  keyR?: number;
  h?: number;
  sufix?: string;
  off?: { x: number; y: number };
}

/** A look of a tile type: a stack of assets drawn together. `weight` 0 = switched off (kept). */
export interface TileVariant {
  weight: number;
  name?: string;
  assets: TileAsset[];
}

/** Who rolls a tile type's variant: each cell, or once per building (every cell of that type alike). */
export type TilePick = "cell" | "building";

/** A tile definition, as stored in `listFaceKey` / `startTileOptions`. */
export interface TileDef {
  face: Face;
  weight: number;
  allowMove: boolean;
  isFrise: boolean;
  color: string;
  empty?: boolean;
  functions: TileFunction[];
  layer?: string;
  name?: string;
  /** One variant per cell (or per building, `pick`) by weight; none: nothing drawn. */
  variants: TileVariant[];
  pick?: TilePick;
  rgb?: [number, number, number];
  rgbT?: [number, number, number];
}

/** radial: weight halves per step from the target; reach: 4x drop per step to it; contain: beyond it; focus: both. */
export type GrowBias = "radial" | "reach" | "contain" | "focus";

export interface GrowPhase {
  kind: "grow";
  /** Steps to run (a failed step counts too). */
  count: number;
  /** Target layer; "" = no layer weighting. */
  target: string;
  bias: GrowBias;
  /** Each step first tries to place a tile of the target layer. */
  targetFirst: boolean;
}

/** nearestToNull, or edgeDistance (oldest cell, each edge worth nullBoost / 2^steps to a null edge). */
export type CloseSelect = "nearestToNull" | "edgeDistance";

export interface ClosePhase {
  kind: "close";
  maxSteps: number;
  select: CloseSelect;
  /** edgeDistance: score of a null edge (default 512). */
  nullBoost?: number;
  /** Rings of new cells allowed (default 2), 0: none. */
  margin?: number;
  /** Repairs allowed (default 50) when a cell cannot be closed; 0: none. */
  repairs?: number;
  /** Largest radius a repair tries (default 3). */
  repairRadius?: number;
}

export type Phase = GrowPhase | ClosePhase;

/** Pre-phase loop format, still read on import. */
export interface LegacyGrowLoop {
  count: number;
  layer: string;
  grow?: boolean;
  close?: boolean;
}

/** A size the building grows at: `grow` steps in all, shared by its grow phases in their ratio (`withSteps` in place.ts). */
export interface BuildingSize {
  name: string;
  grow: number;
}

export interface BuildingConfig {
  id: string;
  name: string;
  description?: string;
  /** A building the game can place (listed by the game's catalogue). */
  game?: boolean;
  /** The sizes to choose from (the Building Asset Editor's preview, the game's city); none: the phases' own counts. */
  sizes?: BuildingSize[];
  /** Per layer: a colour change (sufix text, `#H<hue>_S<sat>_C<c>_B<b>`) over every asset of the layer's tiles, on top of each asset's own (`combineSufix`). */
  layerTint?: Record<string, string>;
  /** Extra seeds to try when a building leaves unresolved cells (default 0): the placement keeps the result with the fewest (`generateWithRetries` in place.ts). */
  retryUnresolved?: number;
  /** Growing buildings (grow/): a block part holds at most this many units; the next one starts a new block. */
  blockUnits?: number;
  /** Growing buildings: a yard built up freely (grow/yard.ts), with this many free cells wanted between two blocks (one at least). */
  blockGap?: number;
  /** Growing buildings: a new building starts with a small court and its gate, the home behind it (grow/). */
  yardStart?: boolean;
  /** Config format version (2 = phases). */
  version?: number;
  phases: Phase[];
  growLoopCount: number;
  endLoopMax: number;
  /** Legacy, converted to phases on load. */
  growLoops?: LegacyGrowLoop[];
  /** Legacy, converted to phases on load. */
  closeMode?: "dist" | "weight";
  /** Every edge label, with its manual factor (default 1). */
  edgeFactor: Record<string, number>;
  /** Derived, for the game engine: edge weights of the first grow phase with a target (see config/edgeWeights.ts). */
  faceLinkWeight: Record<string, number>;
  /** Active links (read by the generator and the game engine). */
  faceLinks: [string, string][];
  /** Links switched off in the editor: kept, but ignored by generation. */
  disabledFaceLinks?: [string, string][];
  startTileOptions: TileDef[];
  listTileOptions: unknown[];
  listFaceKey: TileDef[];
  layerColor: Record<string, string>;
  edgeColor: Record<string, string>;
}

export interface Point {
  x: number;
  y: number;
}
