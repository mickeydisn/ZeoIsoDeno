/** What the views (sheetList, sheetView, inspector) call back into: AssetManagerApp. */
import type { ComposerConfig, SheetCache } from "../api.ts";
import type { AnimSettings, AnimTicker } from "../../../../libs/web/animPreview.ts";
import type { ConfEntry, SheetFilter, SheetInfo, SheetItem } from "../types.ts";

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
}
