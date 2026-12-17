import type { MapStore } from "@engine/map/store.ts";
import type { Tile } from "@engine/map/tile.ts";
import type { GameTile } from "../../gameTile.ts";

// ---------------------
// Action context passed to every action's execute()
// ---------------------

export type ActionContext = {
  fm: MapStore;
  listTilesUpdated: Set<Tile>;
  listTilesWithTempItems: GameTile[];
};

// ---------------------
// Base config — every action config extends this
// ---------------------

export type BaseTileActionConfig = {
  func: string;
  x: number;
  y: number;
};

/**
 * Any action, by its `func` name, with the fields of that action (what the
 * generators build). `cmd.*` gives typed configs; both are accepted.
 */
export type TileActionConf = BaseTileActionConfig & Record<string, unknown>;

// ---------------------
// Action meta — optional descriptor for the UI (craft dialog, help, etc.)
// ---------------------

// Defined in the protocol (the web app builds forms from them).
import type { ActionField } from "@engine/map/types.ts";
export type { ActionField, ActionFieldType } from "@engine/map/types.ts";

export interface ActionMeta {
  label: string;
  description?: string;
  fields: ActionField[];
}

// ---------------------
// A self-contained action descriptor
// K is the literal key type (e.g. "lvlFlatSquare"), not widened to string.
// This lets cmd.ts recover C from the registry without losing type info.
// ---------------------

export type TileAction<K extends string, C extends BaseTileActionConfig> = {
  readonly key: K;
  execute(conf: C, ctx: ActionContext): void;
  meta?: ActionMeta;
};

// ---------------------
// Helper: create a typed action with zero boilerplate.
// K is inferred as the literal key type of the key argument.
// ---------------------

export function defineAction<K extends string, C extends BaseTileActionConfig>(
  key: K,
  execute: (conf: C, ctx: ActionContext) => void,
  meta?: ActionMeta,
): TileAction<K, C> {
  return { key, execute, meta };
}

// ---------------------
// Re-export shape/line config types so call-sites import from one place
// ---------------------

export type { ShapeConfig, LineConfig } from "./withShape.ts";
export type { Shape }                   from "./geometry.ts";