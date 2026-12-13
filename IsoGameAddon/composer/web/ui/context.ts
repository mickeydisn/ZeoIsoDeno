import { byId } from "../../../core/web/dom.ts";
import type { SheetLibrary } from "../io/library.ts";
import type { RowPainter } from "../render/rowPainter.ts";
import type { CellRef, ComposerState } from "../types.ts";

/** Every element of index.html the views use. */
export function getElements() {
  const input = (id: string) => byId<HTMLInputElement>(id);
  return {
    root: byId("composer"),
    // header
    btnOpenFolder: byId<HTMLButtonElement>("btnOpenFolder"),
    btnReadFolder: byId<HTMLButtonElement>("btnReadFolder"),
    btnSave: byId<HTMLButtonElement>("btnSave"),
    btnExport: byId<HTMLButtonElement>("btnExport"),
    folderInput: input("folderInput"),
    folderName: byId("folderName"),
    inputPath: input("inputPath"),
    outputPath: input("outputPath"),
    imageScale: input("imageScale"),
    status: byId("status"),
    // groups
    modeHint: byId("modeHint"),
    addForm: byId<HTMLFormElement>("addForm"),
    newGroup: input("newGroup"),
    groupList: byId("groupList"),
    // stage
    main: byId("main"),
    stage: byId("stage"),
    stageTitle: byId("stageTitle"),
    // inspector
    selLabel: byId("selLabel"),
    selEmpty: byId("selEmpty"),
    selPanel: byId("selPanel"),
    sheetFile: byId("sheetFile"),
    sheetScale: input("sheetScale"),
    sheetX: input("sheetX"),
    sheetY: input("sheetY"),
    cellX: input("cellX"),
    cellY: input("cellY"),
    cellScale: input("cellScale"),
    btnResetSheet: byId<HTMLButtonElement>("btnResetSheet"),
    btnResetCell: byId<HTMLButtonElement>("btnResetCell"),
    showTiles: input("showTiles"),
    showTilesUp: input("showTilesUp"),
    tilesUpDistance: input("tilesUpDistance"),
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
  selection: CellRef | null;
  /** True once a folder (or files) was given, even if it has no PNG. */
  hasSource(): boolean;
  /** Rebuilds the group list, the stage and the inspector. */
  render(options?: RenderOptions): void;
  /**
   * Runs a model edit; when it returns true, renders and saves. A thrown
   * GroupNameError goes to the status line.
   */
  edit(change: () => boolean, options?: RenderOptions): void;
  /** Sheet or cell params changed: repaint the rows of `file`, refresh the marks, save. */
  paramsChanged(file: string): void;
  /** Schedules the save of the config. */
  save(): void;
  status(message: string, kind?: "error"): void;
}
