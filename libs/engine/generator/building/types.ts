/**
 * Shared types for the building config editor.
 *
 * Edge labels follow the convention `<layer>_<edgeType>` (e.g. `F_out`),
 * or just `<layer>` for an untyped edge (e.g. `X`).
 */

/** An edge label, or `null` for an undefined edge. */
export type EdgeLabel = string | null;

/** The four edges of a tile, clockwise from the top: [N, E, S, W]. */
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
  /** The tile type: unique in the config, stable (the Building Asset Editor links to it). */
  name?: string;
  /**
   * How the game draws the tile (the layout editor ignores these): one variant is picked per
   * cell (or per building, `pick`) by weight; no variant = nothing drawn. Edited by the
   * Building Asset Editor (`@iso-engine/generator/building/assets/`).
   */
  variants: TileVariant[];
  pick?: TilePick;
  /** Ground colours. */
  rgb?: [number, number, number];
  rgbT?: [number, number, number];
}

/**
 * How a grow phase weights layers around its target, in the layer graph
 * (layers linked by cross-layer faceLinks, rooted at X):
 * - radial:  weight halves per link step away from the target, in every direction;
 * - reach:   layers on the path from X to the target drop 4x per step (go through them);
 * - contain: layers beyond the target drop 4x per step (don't pass it);
 * - focus:   reach + contain.
 */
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

/**
 * How a close phase picks cells and faces:
 * - nearestToNull: cell nearest to a null edge, then the faces nearest to null
 *   that open the fewest new edges;
 * - edgeDistance: oldest cell, face with the best edge score, each edge worth
 *   nullBoost / 2^(link steps to a null edge).
 */
export type CloseSelect = "nearestToNull" | "edgeDistance";

export interface ClosePhase {
  kind: "close";
  /** Max steps; the phase ends earlier when no cell is left. */
  maxSteps: number;
  select: CloseSelect;
  /** edgeDistance: score of a null edge (default 512). */
  nullBoost?: number;
  /**
   * Rings of new cells the phase may add around the grid it starts with
   * (default 2). 0 = no growth at all. Bounds the phase, so it always ends.
   */
  margin?: number;
  /**
   * Repairs allowed (default 50): when a cell cannot be closed, the tiles in a
   * square around it (radius 1, then 2, 3 on repeated failures) are removed
   * and refilled. 0 = no repair, stuck cells stay unresolved.
   */
  repairs?: number;
  /**
   * Largest square radius a repair tries (default 3: radius 1, 1, 2, 2, 3, 3). Strict
   * layouts (recipe rules) leave bigger knots: 5 lets a repair undo them.
   */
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

/**
 * A size the building grows at: `grow` steps in all, shared by its grow phases in their
 * ratio (`withSteps` in place.ts).
 */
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
  /**
   * The sizes to choose from (the Building Asset Editor's preview, the game's city);
   * none: the phases' own counts. Edited by the Building Asset Editor.
   */
  sizes?: BuildingSize[];
  /**
   * Per layer: a colour change (sufix text, `#H<hue>_S<sat>_C<c>_B<b>`) over every asset
   * of the layer's tiles, on top of each asset's own (`combineSufix`). Edited by the
   * Building Asset Editor.
   */
  layerTint?: Record<string, string>;
  /**
   * Extra seeds to try when a building leaves unresolved cells (default 0): the placement keeps
   * the result with the fewest (`generateWithRetries` in place.ts). Recipe layouts set it.
   */
  retryUnresolved?: number;
  /**
   * Growing buildings (grow/): a block part holds at most this many units; the next one starts a new block.
   * Absent: blocks grow on.
   */
  blockUnits?: number;
  /**
   * Growing buildings: a yard laid out in slots (grow/yard.ts), this many free cells between two blocks, round an
   * alley that is never built on. Needs a path tile.
   */
  blockGap?: number;
  /** Growing buildings: a new building starts with a small court and its gate, the home behind it (grow/). */
  yardStart?: boolean;
  /** Config format version (2 = phases). */
  version?: number;
  /** Run in order after the start tile. */
  phases: Phase[];
  /** Derived: total grow steps (kept for the game engine). */
  growLoopCount: number;
  /** Derived: total close steps (kept for the game engine). */
  endLoopMax: number;
  /** Legacy, converted to phases on load. */
  growLoops?: LegacyGrowLoop[];
  /** Legacy, converted to phases on load. */
  closeMode?: "dist" | "weight";
  /**
   * Every edge label, with its manual factor (default 1). The weight a grow
   * phase gives an edge is factor x 128 / 2^(steps to the phase's target).
   */
  edgeFactor: Record<string, number>;
  /**
   * Derived, for the game engine: edge weights of the first grow phase
   * with a target (see config/edgeWeights.ts).
   */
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
