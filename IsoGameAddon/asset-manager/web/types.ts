/** Asset Manager types. The config types are the game's (assetOptiConfig.ts). */
import type {
  TypeAssetGroupConfig,
  TypeAssetImageConfig,
  TypeAssetImgType,
} from "../../../IsoGame/mapIso/asset/assetOptiConfig.ts";

export type { TypeAssetGroupConfig, TypeAssetImageConfig, TypeAssetImgType };

/** A PNG sheet of the asset folder; `path` is relative to it. */
export interface SheetInfo {
  path: string;
  width: number;
  height: number;
}

/** GET /asset-manager/api/state */
export interface ServerState {
  imageDir: string;
  confDir: string;
  version: number;
  images: SheetInfo[];
  configs: { name: string; config: TypeAssetGroupConfig }[];
}

/** A config being edited. */
export interface ConfEntry {
  /** Its file name on disk (no .json); null until first saved. */
  file: string | null;
  config: TypeAssetGroupConfig;
  /** The config as last saved (JSON), to know if it changed. */
  saved: string;
}

/**
 * How a sheet is used by the configs:
 *  - used: every row slot has an asset;  partial: some do;
 *  - empty: a config with no asset;      unused: no config;
 *  - missing: a config whose PNG is not in the folder.
 */
export type SheetStatus = "used" | "partial" | "empty" | "unused" | "missing";

/** One line of the sheet list: a PNG, a config src, or both. */
export interface SheetItem {
  path: string;
  sheet?: SheetInfo;
  entries: ConfEntry[];
}

export type SheetFilter = "all" | SheetStatus | "modified";
