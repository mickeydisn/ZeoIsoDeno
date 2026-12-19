/** Building Asset Editor app types: the API state and the selection. The model types are the engine's. */
import type { BuildingConfig, TileAsset, TileVariant } from "@iso-engine/generator/building/types.ts";
import type { TileIssue } from "@iso-engine/generator/building/assets/check.ts";
import type { coverage, TileDrawing } from "@iso-engine/generator/building/assets/model.ts";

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

export type StageTab = "tile" | "building";
/** The right menu's scope: the selected tile type, or the whole building (its look). */
export type InspectorTab = "tile" | "building";
export type TileFilter = "all" | "none" | "issues";
export type Background = "dark" | "light" | "checker" | "grass";

/** What the last click was on: Ctrl+C copies it. */
export type Focus = "tile" | "variant" | "asset";

export interface Selection {
  /** The tile type shown in the inspector (its name). */
  tile: string | null;
  variant: number;
  /** The asset of the variant's stack (index), null: none. */
  asset: number | null;
  focus: Focus;
  /** The tile types selected together (shift / ctrl click), the current one included. */
  multi: string[];
}

/** The browser preferences (localStorage "generator-building-asset"). */
export interface ViewPrefs {
  scale: number;
  bg: Background;
  grid: boolean;
  faces: boolean;
  highlight: boolean;
  tab: StageTab;
  /** The right menu's tab. */
  insp: InspectorTab;
  filter: TileFilter;
  seed: number;
  /** The size of the Building tab (a name of the config's sizes; unknown: its first). */
  size: string;
  /** Names given to the colours of each building (building -> sufix -> name): view state, not config. */
  colourNames: Record<string, Record<string, string>>;
}

/** What Ctrl+C holds. */
export type Clip =
  | { kind: "asset"; asset: TileAsset }
  | { kind: "variant"; variant: TileVariant }
  | { kind: "tile"; drawing: TileDrawing };
