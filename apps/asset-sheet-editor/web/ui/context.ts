/** What the views (ui/*) read and call back into: implemented by SheetEditorApp (app.ts). */
import type { SheetCache } from "../api.ts";
import type { PixelStats } from "@iso-engine/asset/tileIso/fit.ts";
import type {
  CellPos,
  DirConfig,
  Mods,
  Scope,
  SheetFile,
  SheetMods,
} from "../types.ts";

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
  /** The game's tile (blue). */
  tiles: boolean;
  /** Each row's form (red, Tile iso section) and its mask. */
  form: boolean;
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
  moveCell(
    op: "drop" | "merge" | "empty" | "restore",
    src: CellPos,
    dst?: CellPos,
  ): void;
  clearSheet(): void;
  /** Renames the current sheet (its PNG files and the configs that name it); `name` with or without .png. */
  renameSheet(name: string): Promise<void>;
  /** Where the pixels of a cell of the current sheet are before its shift and scale (auto fit). */
  cellStats(row: number, col: number): PixelStats | null;
  /** Shows or hides a guide of the tile iso (Tile iso set). */
  setGuide(key: "tiles" | "form", value: boolean): void;
  /** After an edit of the current sheet's config outside a scope (tile iso, fit): redraws `cells` (default: all) and the panels. */
  afterTileEdit(cells?: [number, number][]): void;
  isSheetDirty(entry: DirEntry, file: string): boolean;
  isDirDirty(entry: DirEntry): boolean;
  setStatus(message: string, kind?: "error"): void;
}
