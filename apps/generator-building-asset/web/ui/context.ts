/** What the views (tileList, stage, inspector, issues) call back into: BuildingAssetApp. */
import type { AssetImages } from "../../../../libs/web/assetStack.ts";
import type { AssetPicker } from "../../../../libs/web/assetPicker.ts";
import type {
  AssetLabelInfo,
  BuildingConfig,
  Clip,
  Selection,
  TileDrawing,
  TileIssue,
  TileRef,
  ViewPrefs,
} from "../types.ts";

export interface AppContext {
  readonly current: string | null;
  readonly config: BuildingConfig | null;
  readonly sel: Selection;
  readonly prefs: ViewPrefs;
  readonly images: AssetImages;
  readonly picker: AssetPicker;
  readonly labels: readonly AssetLabelInfo[];
  /** The issues of the edited config (live). */
  readonly issues: readonly TileIssue[];
  readonly clip: Clip | null;
  /** Every tile type of the edited config. */
  tiles(): TileRef[];
  /** The selected tile type. */
  tile(): TileRef | undefined;
  select(tile: string | null, opts?: { variant?: number; asset?: number | null; focus?: Selection["focus"]; add?: "toggle" | "range" }): void;
  /** Changes the drawing of the selected tile (one undo step; `coalesce`: a run of edits with this key is one step). */
  editTile(edit: (d: TileDrawing) => TileDrawing, label: string, coalesce?: string): void;
  /** Changes the drawing of tiles `names` together. */
  editTiles(names: readonly string[], edit: (d: TileDrawing, name: string) => TileDrawing, label: string, coalesce?: string): void;
  /** Changes the config (drawing fields only: the server keeps the rest). */
  editConfig(edit: (cfg: BuildingConfig) => BuildingConfig, label: string, coalesce?: string): void;
  /** Ends a run of coalesced edits (a slider released): the next edit is a new undo step. */
  sealHistory(): void;
  setPrefs(patch: Partial<ViewPrefs>): void;
  /** Shows the right menu's tab: the selected tile type, or the whole building. */
  setInspectorTab(insp: ViewPrefs["insp"]): void;
  /** Opens the asset picker next to `anchor`; `onPick` gets the label. */
  pickAsset(anchor: Element, current: string | undefined, onPick: (label: string) => void): void;
  copy(kind?: Clip["kind"]): void;
  paste(): void;
  render(): void;
  setStatus(message: string, kind?: "error"): void;
}
