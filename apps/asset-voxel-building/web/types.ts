/** Types of the Voxel Building app: the engine's, plus the app's own (API state, selection). */
export * from "@iso-engine/asset/voxelBuilding/types.ts";
import type { KitConf, LookConf } from "@iso-engine/asset/voxelBuilding/types.ts";

export type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
export type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";

/** A 2D asset of the Asset Manager: its sheet (relative to img/asset-opti) and row. */
export interface OldAsset {
  src: string;
  row: number;
}

export interface ServerState {
  kits: Record<string, string>;
  looks: Record<string, string>;
  /** generator-building configs (read only here), as text. */
  buildings: Record<string, string>;
  /** Voxel Environment models, as text (yards cite env:<model>). */
  envModels: Record<string, string>;
  old: Record<string, OldAsset>;
}

/** A config as loaded: the text on disk and the value being edited. */
export interface Edited<T> {
  saved: string;
  conf: T;
  /** Problems of the file as read (shown in the status line). */
  problems: string[];
}

export type KitEntry = Edited<KitConf>;
export type LookEntry = Edited<LookConf>;

/** What the inspector shows: a look, one of its tile types, or a kit. */
export type Selection =
  | { kind: "look"; look: string }
  | { kind: "tile"; look: string; tile: string }
  | { kind: "kit"; kit: string };

/** Browser preferences (localStorage "asset-voxel-building"). */
export interface Prefs {
  sel?: Selection;
  /** The look shown in the centre (kept when a kit is selected). */
  look?: string;
  zoom: number;
  grid: boolean;
  twoD: boolean;
  /** Building size: a name of building.sizes, or "" for the config's own. */
  size: string;
  /** Seed of the building's layout. */
  seed: number;
}
