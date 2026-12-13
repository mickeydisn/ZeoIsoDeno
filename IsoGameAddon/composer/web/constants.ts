import type { NumRange } from "../../core/web/num.ts";

/** Sheet geometry: rows of 224px, each cut into four 192px cells. */
export const ROW_H = 224;
export const CELL_W = 192;
export const CELL_H = 224;
export const COLS = 4;
export const ROW_W = CELL_W * COLS;

/** Iso tile guide: a 128x64 diamond at the bottom of each cell. */
export const TILE = { w: 128, h: 64, padBottom: 2, padX: -2 } as const;

/** Pinned group of rows not exported; new rows land here. */
export const NOT_USED = "_NOT_USED_";
/** Config file kept at the root of the working folder. */
export const CONF_FILE = "conf-composer.json";
export const EXPORT_ZIP = "row-composer-export.zip";
export const IDB_NAME = "row-composer";
export const DEFAULT_OUTPUT = "export";
export const DEFAULT_TILES_UP = 78;
/** Debounce of the automatic save of the config into the folder. */
export const SAVE_DELAY_MS = 300;

export const RANGE = {
  sheetScale: { min: 0.1, max: 5 },
  sheetOffset: { min: -500, max: 500, integer: true },
  cellScale: { min: 0.1, max: 3 },
  cellOffset: { min: -400, max: 400, integer: true },
  imageScale: { min: 0.05, max: 8 },
  tilesUp: { min: 0, max: 300, integer: true },
} satisfies Record<string, NumRange>;

/** Characters a group name cannot have (it becomes a file name). */
export const BAD_NAME_CHARS = /[\\/:*?"<>|]/;

export const GUIDE = {
  cellLine: "rgba(243,239,228,.22)",
  tileFill: "rgba(120,156,214,.16)",
  tileLine: "rgba(120,156,214,.75)",
  upFill: "rgba(224,122,104,.18)",
  upLine: "rgba(224,122,104,.9)",
  selected: "#e2a53a",
} as const;
