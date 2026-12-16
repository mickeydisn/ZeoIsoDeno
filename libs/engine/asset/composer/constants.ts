import type { NumRange } from "../../core/num.ts";

/** Cell geometry. A row (asset) is 1 or 2 bands of 224px by 4 or 8 cells of 192px (model/layout.ts). */
export const ROW_H = 224;
export const CELL_W = 192;
export const CELL_H = 224;
export const COLS = 4;
export const ROW_W = CELL_W * COLS;

/** Pinned group of rows not exported; new rows land here. */
export const NOT_USED = "_NOT_USED_";
/** Config file name of in-memory sheets (debug API). */
export const CONF_FILE = "conf-composer.json";
/** Server API of the configs of iso-config/asset-composer/ (configFiles.ts). */
export const CONF_API = "/asset-composer/api/configs";
/** Server API of the source folders of img/asset-gen (configFiles.ts). */
export const SOURCES_API = "/asset-composer/api/sources";
export const IDB_NAME = "row-composer";
export const DEFAULT_OUTPUT = "export";
/** Debounce of the quiet save of the view settings (zoom, shown group, guides). */
export const SAVE_DELAY_MS = 300;

export const RANGE = {
  sheetScale: { min: 0.1, max: 5 },
  sheetOffset: { min: -500, max: 500, integer: true },
  cellScale: { min: 0.1, max: 3 },
  cellOffset: { min: -400, max: 400, integer: true },
  imageScale: { min: 0.05, max: 8 },
} satisfies Record<string, NumRange>;

/** Characters a group name cannot have (it becomes a file name). */
export const BAD_NAME_CHARS = /[\\/:*?"<>|]/;

export const GUIDE = {
  cellLine: "rgba(243,239,228,.22)",
  dirText: "rgba(243,239,228,.6)",
  selected: "#e2a53a",
} as const;
