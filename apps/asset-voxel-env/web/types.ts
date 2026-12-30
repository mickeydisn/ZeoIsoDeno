/** Types of the Voxel Environment app: the engine's, plus the app's own (API state, selection). */
export * from "@iso-engine/asset/voxelEnv/types.ts";
import type { ModelConf, SheetConf } from "@iso-engine/asset/voxelEnv/types.ts";

/** An old asset of the same label: its sheet (relative to img/asset-opti) and row. */
export interface OldAsset {
  src: string;
  row: number;
}

export interface ServerState {
  models: Record<string, string>;
  sheets: Record<string, string>;
  old: Record<string, OldAsset>;
}

/** A config as loaded: the text on disk and the value being edited. */
export interface Edited<T> {
  saved: string;
  conf: T;
  /** Problems of the file as read (shown in the status line). */
  problems: string[];
}

export type ModelEntry = Edited<ModelConf>;
export type SheetEntry = Edited<SheetConf>;

/** What the stage and the inspector show: a model alone, or a row of a sheet (its model and seed). */
export type Selection =
  | { kind: "model"; model: string }
  | { kind: "row"; sheet: string; row: number }
  /** A sheet Iso game 2 draws by code: shown, never edited here. */
  | { kind: "code"; group: string };

/** The kinds of the side menu, and the archetypes of each. An archetype in none of them goes to "Other". */
export const ENV_KINDS: readonly [string, readonly string[]][] = [
  ["Trees", ["broadleaf", "pine", "palm"]],
  ["Flowers and plants", ["flower", "tuft", "crop", "mushroom", "cactus"]],
  ["Rocks", ["rock", "ore"]],
  ["Other", []],
];
export const kindOf = (archetype: string): string => ENV_KINDS.find(([, a]) => a.includes(archetype))?.[0] ?? "Other";

/** Browser preferences (localStorage "asset-voxel-env"). */
export interface Prefs {
  sel?: Selection;
  zoom: number;
  grid: boolean;
  old: boolean;
  /** The 3D preview (missing: on). Off: nothing of the 3D is loaded. */
  view3d?: boolean;
  /** Seed shown for a model alone (a row has its own). */
  seeds: Record<string, number>;
}

/** localStorage key of the view preferences. */
export const PREFS_KEY = "asset-voxel-env";
