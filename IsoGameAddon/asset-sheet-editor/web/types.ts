/** Sheet Editor types. On disk (snake_case): model.ts parseConfig / formatConfig. */

/** 0: none; 1: the left half is mirrored onto the right; 2: the right half onto the left. */
export type Mirror = 0 | 1 | 2;

/** What a modifier does to a cell (192x224) of a sheet. */
export interface Mods {
  offsetX: number;
  offsetY: number;
  /** Uniform scale; scaleX / scaleY multiply it on one axis. */
  scale: number;
  scaleX: number;
  scaleY: number;
  flipH: boolean;
  mirror: Mirror;
  /** Colours: hue -180..180 degrees; saturation, contrast, light -100..100. */
  hue: number;
  sat: number;
  con: number;
  bri: number;
}

/** Where a modifier applies. */
export type Scope = "sheet" | "row" | "cell";

/**
 * One picture of a cell's content: source cell `from` ("row:col" of the
 * source sheet) drawn with `mods` (on top of the cell's own modifiers).
 */
export interface Layer {
  from: string;
  mods: Mods;
}

/**
 * The modifiers of one sheet: on all of it, on rows (by index), on cells
 * ("row:col"); and the cells whose content is not their own source cell
 * (Shift+drag: copied, swapped, merged or emptied), by "row:col": the layers
 * drawn bottom to top ([]: an empty cell).
 */
export interface SheetMods {
  sheet: Mods;
  rows: Record<string, Mods>;
  cells: Record<string, Mods>;
  layers: Record<string, Layer[]>;
}

/** IsoConf/sheet-editor/<dir>.json: the modified sheets of img/asset-gen/<dir>. */
export interface DirConfig {
  version: number;
  dir: string;
  /** By PNG name (the original, never the _fixed one). */
  sheets: Record<string, SheetMods>;
}

/** A source PNG of a folder (server state). */
export interface SheetFile {
  name: string;
  width: number;
  height: number;
  /** <name>_fixed.png exists. */
  fixed: boolean;
  /** Only <name>_fixed.png exists: it is read as the source, and copied to <name>.png on save. */
  onlyFixed?: boolean;
}

export interface SourceDir {
  dir: string;
  files: SheetFile[];
  /** The config, with an entry for every file (created or completed on load). */
  config: DirConfig;
  /** Files found on this load that the config did not have. */
  added: string[];
  /** Sheets of the config whose PNG is gone (kept in the config). */
  missing: string[];
  /** The config file could not be read (left as is, not rewritten). */
  error?: string;
}

/** GET /asset-sheet-editor/api/state. */
export interface ServerState {
  root: string;
  confDir: string;
  dirs: SourceDir[];
}

/** A cell of the sheet shown. */
export interface CellPos {
  row: number;
  col: number;
}
