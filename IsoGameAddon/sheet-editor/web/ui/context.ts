/** What the views (ui/*) read and call back into: implemented by SheetEditorApp (app.ts). */
import type { SheetCache } from "../api.ts";
import type { CellPos, DirConfig, Mods, Scope, SheetFile, SheetMods } from "../types.ts";

/** A folder of img/asset-gen with its config, and what was last saved of it. */
export interface DirEntry {
  dir: string;
  files: SheetFile[];
  config: DirConfig;
  /** Modifiers of each sheet as last saved (or loaded). */
  saved: Record<string, SheetMods>;
}

export type SheetFilter = "all" | "modified" | "unsaved" | "fixed" | "plain";

export interface GuideState {
  grid: boolean;
  tiles: boolean;
  tilesUp: boolean;
  tilesUpDistance: number;
}

export interface AppState {
  root: string;
  confDir: string;
  dirs: DirEntry[];
  /** The sheet shown. */
  selected: { dir: string; file: string } | null;
  /** The selected cell (and its row). */
  cell: CellPos | null;
  scope: Scope;
  scale: number;
  search: string;
  filter: SheetFilter;
  guides: GuideState;
  /** Show the source sheet, without modifiers. */
  original: boolean;
}

export interface Current {
  entry: DirEntry;
  file: SheetFile;
  /** Its modifiers (undefined: none). */
  mods: SheetMods | undefined;
}

export interface AppContext {
  readonly state: AppState;
  readonly images: SheetCache;
  current(): Current | null;
  select(dir: string, file: string): void;
  selectCell(pos: CellPos | null): void;
  setScope(scope: Scope): void;
  /** Changes the modifiers of the current scope. */
  editMods(change: (m: Mods) => Mods): void;
  resetScope(): void;
  /**
   * Shift+drag: "drop" copies src onto an empty dst, or swaps them; "merge"
   * draws src over dst; "empty" empties src. "restore" gives src its own
   * source cell back.
   */
  moveCell(op: "drop" | "merge" | "empty" | "restore", src: CellPos, dst?: CellPos): void;
  clearSheet(): void;
  isSheetDirty(entry: DirEntry, file: string): boolean;
  isDirDirty(entry: DirEntry): boolean;
  setStatus(message: string, kind?: "error"): void;
}
