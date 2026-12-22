import { byId } from "../../../../libs/web/dom.ts";
import type { SheetLibrary } from "../io/library.ts";
import type { RowPainter } from "../render/rowPainter.ts";
import type { CellRef, ComposerState, RowSel } from "../types.ts";
import type { Layout } from "@iso-engine/asset/composer/layout.ts";
import type {
  AnimSettings,
  AnimTicker,
} from "../../../../libs/web/anim/animPreview.ts";
import type { TileIsoConf } from "@iso-engine/asset/tileIso/model.ts";

/** Every element of index.html the views use. */
export function getElements() {
  const input = (id: string) => byId<HTMLInputElement>(id);
  return {
    root: byId("composer"),
    // right menu: config section
    configName: byId("configName"),
    btnReload: byId<HTMLButtonElement>("btnReload"),
    btnSave: byId<HTMLButtonElement>("btnSave"),
    btnForce: byId<HTMLButtonElement>("btnForce"),
    btnForceAll: byId<HTMLButtonElement>("btnForceAll"),
    imageScale: input("imageScale"),
    status: byId("status"),
    // groups
    groupSearch: input("groupSearch"),
    addForm: byId<HTMLFormElement>("addForm"),
    newGroup: input("newGroup"),
    groupList: byId("groupList"),
    sourceList: byId("sourceList"),
    // stage
    main: byId("main"),
    stage: byId("stage"),
    stageTitle: byId("stageTitle"),
    // inspector: group
    groupSec: byId<HTMLDetailsElement>("groupSec"),
    groupLayoutSel: byId<HTMLSelectElement>("groupLayoutSel"),
    btnAssetLayout: byId<HTMLButtonElement>("btnAssetLayout"),
    groupRows: byId("groupRows"),
    groupName: input("groupName"),
    groupTarget: byId("groupTarget"),
    groupLayout: byId("groupLayout"),
    groupLink: byId<HTMLAnchorElement>("groupLink"),
    btnDeleteGroup: byId<HTMLButtonElement>("btnDeleteGroup"),
    // inspector: animation (anim layout)
    animSec: byId<HTMLDetailsElement>("animSec"),
    animLabel: byId("animLabel"),
    animBody: byId("animBody"),
    // inspector: row (link to the Sheet Editor)
    rowSec: byId<HTMLDetailsElement>("rowSec"),
    rowLabel: byId("rowLabel"),
    rowEmpty: byId("rowEmpty"),
    rowPanel: byId("rowPanel"),
    rowInfo: byId("rowInfo"),
    rowGroup: byId<HTMLSelectElement>("rowGroup"),
    rowLink: byId<HTMLAnchorElement>("rowLink"),
    rowCells: byId("rowCells"),
    rowCellsText: byId("rowCellsText"),
    btnClearCells: byId<HTMLButtonElement>("btnClearCells"),
    // right menu: tile iso (view only), after Group
    tileIsoMount: byId("tileIsoMount"),
  };
}

export type Elements = ReturnType<typeof getElements>;

export interface RenderOptions {
  /** Scroll the stage back to the top (another group is shown). */
  resetScroll?: boolean;
}

/** What the views share: the state, and the app's refresh hooks. */
export interface ComposerContext {
  readonly els: Elements;
  readonly state: ComposerState;
  readonly library: SheetLibrary;
  readonly painter: RowPainter;
  /** Animation preview of the "anim" layout (view only, shared with the Asset Manager). */
  readonly anim: AnimSettings;
  /** Draws the animated rows (anim layout, Play on). */
  readonly ticker: AnimTicker;
  /** The selected cell (null: none, or only a row is selected). */
  selection: CellRef | null;
  /** The selected row: the row of the selected cell, or a row picked by its grip. */
  selectedRow: RowSel | null;
  /** True once a config (or debug files) is open, even if it has no PNG. */
  hasSource(): boolean;
  /** The open config of iso-config/asset-composer/, or null (browser folder or nothing). */
  currentConfig(): string | null;
  /** Name of the open config or debug files, for the menu. */
  workspaceName(): string;
  /** img/asset-gen: the folders of the asset configs. */
  sourceRoot(): string;
  /** Content changes (groups, rows, params) not saved yet. */
  isDirty(): boolean;
  /**
   * The export of a group, relative to the repository root when known: its
   * PNG, or for an animation group the folder of its anim-<n>.png.
   */
  exportPath(group: string): string;
  /** True when `group` is of the anim layout: it exports a folder, one PNG per animation. */
  isAnimGroup(group: string): boolean;
  /**
   * The layout the Asset Manager reads the export of `group` with (imgType of
   * its config), or null when no Asset Manager config reads it.
   */
  assetLayout(group: string): Layout | null;
  /**
   * Gives group `group` the layout `layout`: its sheets are cut again; their
   * rows keep their groups, here and in other groups.
   */
  setGroupLayout(group: string, layout: Layout): void;
  /**
   * The folder of the open config's sheets in img/asset-gen (the Sheet
   * Editor's folder), or null when they are read from elsewhere.
   */
  sourceDir(): string | null;
  /** True when sheet `file` is read from its <name>_fixed.png (Sheet Editor). */
  isFixed(file: string): boolean;
  /**
   * The tile iso of a row, as the Sheet Editor sets it on its sheet's row
   * (own: true), else the default of its layout.
   */
  tileFor(file: string, index: number): { conf: TileIsoConf; own: boolean };
  /** Shows `group` of config `config` ("" or the open one: no switch). */
  openGroup(config: string, group: string): void;
  /** Creates the config of img/asset-gen/<dir>, then opens it. */
  createConfig(dir: string): void;
  /** Rebuilds the group list, the stage and the inspector. */
  render(options?: RenderOptions): void;
  /**
   * Runs a model edit; when it returns true, renders and saves. A thrown
   * EditError goes to the status line.
   */
  edit(change: () => boolean, options?: RenderOptions): void;
  /** Sheet or cell params changed: repaint the rows of `file`, save. */
  paramsChanged(file: string): void;
  /**
   * After a change: marks the config unsaved, or (view settings only)
   * schedules a quiet save of the config.
   */
  save(): void;
  status(message: string, kind?: "error"): void;
}
