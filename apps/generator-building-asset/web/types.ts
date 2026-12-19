/** Building Asset Editor app types: the API state and the selection. The model types are the engine's. */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { TileIssue } from "@iso-engine/generator/building/assets/check.ts";
import type { coverage } from "@iso-engine/generator/building/assets/model.ts";

export * from "@iso-engine/generator/building/types.ts";
export type { TileIssue } from "@iso-engine/generator/building/assets/check.ts";
export type { TileDrawing, TileRef } from "@iso-engine/generator/building/assets/model.ts";
export type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";

/** One line of the building list (GET api/state). */
export interface BuildingSummary {
  name: string;
  /** The config's `name` (its title). */
  title: string;
  /** Placed by the game. */
  game: boolean;
  coverage: ReturnType<typeof coverage>;
  errors: number;
  warnings: number;
}

/** GET api/state */
export interface ServerState {
  confDir: string;
  buildings: BuildingSummary[];
}

/** GET api/configs/:name, and the answer of a save. */
export interface LoadedBuilding {
  name: string;
  rev: string;
  value: BuildingConfig;
  issues: TileIssue[];
}
