/** What the views (sheetList, sheetView, inspector) call back into: AssetManagerApp. */
import type { ComposerConfig, SheetCache } from "../api.ts";
import type { AnimSettings, AnimTicker } from "../../../../libs/web/anim/animPreview.ts";
import type { AssetUse, ConfEntry, SheetFilter, SheetInfo, SheetItem } from "../types.ts";

/** The save the lists are narrowed to: what it uses of the assets. */
export interface SaveUse {
  key: string;
  name: string;
  /** Label -> times used, the labels of the sheets and the others. */
  counts: Map<string, number>;
  /** Labels it asks for that no sheet has. */
  missing: [string, number][];
  /** What the biomes of the save's map can place: label -> their names; null: not asked for. */
  nature: Map<string, Set<string>> | null;
  /** What the game rules can show: label -> who asks; null: not asked for. */
  rules: Map<string, Set<string>> | null;
  /** What is and is not counted. */
  note: string;
}

export interface AppState {
  imageDir: string;
  confDir: string;
  images: SheetInfo[];
  entries: ConfEntry[];
  /** Path of the selected sheet. */
  selected: string | null;
  /** Which config of the selected sheet (when several share it). */
  entryIndex: number;
  filter: SheetFilter;
  search: string;
  /** View zoom of the cells. */
  scale: number;
  /** Row Composer configs: which one exports each sheet. */
  composer: ComposerConfig[];
  /** Animation preview of the "anim" layout (view only, shared with the Row Composer). */
  anim: AnimSettings;
  /** Label -> the building tiles that draw it (GET /api/config/usage). */
  usage: Record<string, AssetUse[]>;
  /** The save chosen; null: everything is shown. */
  save: SaveUse | null;
}

export interface RenderOptions {
  /** Rebuild the rows of the sheet (else they are updated in place). */
  rows?: boolean;
}

export interface AppContext {
  readonly state: AppState;
  readonly sheets: SheetCache;
  /** Draws the animated slots (anim layout, Play on). */
  readonly ticker: AnimTicker;
  items(): SheetItem[];
  selectedItem(): SheetItem | undefined;
  currentEntry(): ConfEntry | undefined;
  select(path: string): void;
  /** Runs `change` on the current entry; re-renders when it returns truthy. */
  edit(change: (entry: ConfEntry) => boolean | number, options?: RenderOptions): void;
  render(options?: RenderOptions): void;
  createConfig(): void;
  saveEntry(entry: ConfEntry): Promise<void>;
  deleteEntry(entry: ConfEntry): Promise<void>;
  setStatus(message: string, kind?: "error"): void;
  /** A label of `entry` renamed: asks whether the buildings that draw it follow (applied when the entry is saved). False: cancelled. */
  confirmRename(entry: ConfEntry, from: string, to: string): boolean;
  /** Asks before `labels` stop being assets (untick, delete), when buildings draw them. False: cancelled. */
  confirmDrop(labels: string[], what: string): boolean;
}
