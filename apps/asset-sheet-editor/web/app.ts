/// <reference lib="dom" />
/**
 * Sheet Editor: modifiers (shift, scale, flip, mirror, colours) on the source
 * sheets of img/asset-gen, on a whole sheet, one row or one cell; a cell is
 * drawn once with their sum (model.ts effectiveMods). The tile iso of each
 * row (form, mask, auto fit) is set here too (ui/tileIsoSection.ts). The
 * sheets are already cut in 192x224 cells. Saving a folder rebalances the
 * changed sheets (model.ts rebalanceSheetMods: shared values go up) and writes
 * iso-config/asset-sheet-editor/<dir>.json, nothing else: the server's config
 * pipeline (lib/server/config) renders <name>_fixed.png next to each source
 * (or removes it when the sheet has no modifier left), then exports the Row
 * Composer configs that read the folder. This page listens to its events.
 *
 * SheetEditorApp owns the state and the views (ui/*), and implements the
 * AppContext they call back into. Beside it: load.ts (read the server),
 * save.ts (write, and the pipeline's events), edits.ts (modifiers, rename),
 * ui/bindings.ts (header, keys), uiState.ts (view settings).
 */
import { byId, setStatusLine, warnBeforeUnload } from "../../../libs/web/dom.ts";
import { SheetCache } from "./api.ts";
import { sheetSignature } from "@iso-engine/asset/sheet/format.ts";
import type { CellPos, Mods, Scope } from "./types.ts";
import type { AppContext, AppState, Current, DirEntry } from "./ui/context.ts";
import { FileListView } from "./ui/fileList.ts";
import { InspectorView } from "./ui/inspector.ts";
import { StageView } from "./ui/stage.ts";
import { TileIsoSection } from "./ui/tileIsoSection.ts";
import type { PixelStats } from "@iso-engine/asset/tileIso/fit.ts";
import { clearSheet, editMods, moveCell, renameSheet, resetScope } from "./edits.ts";
import { load } from "./load.ts";
import { listenToPipeline } from "./save.ts";
import { bindHeader, bindKeys } from "./ui/bindings.ts";
import { restoreUi, saveUi } from "./uiState.ts";

export class SheetEditorApp implements AppContext {
  readonly images = new SheetCache();
  readonly state: AppState = {
    root: "",
    confDir: "",
    dirs: [],
    selected: null,
    cell: null,
    scope: "sheet",
    scale: 1,
    search: "",
    filter: "all",
    guides: { grid: true, tiles: true, form: true },
    original: false,
  };

  readonly list = new FileListView(this);
  readonly stage = new StageView(this);
  readonly inspector = new InspectorView(this);
  readonly tileIso = new TileIsoSection(this);
  saving = false;
  /** Row of a deep link (#dir/file/row): selected once the sheet is loaded. */
  linkedRow: number | null = null;

  start(): void {
    restoreUi(this);
    // Deep link: /asset-sheet-editor/#items-single/gemini-box.png, or with a row
    // (Row Composer): #items-single/gemini-box.png/3
    const [dir, file, row] = location.hash.slice(1).split("/").map(
      decodeURIComponent,
    );
    if (dir && file) this.state.selected = { dir, file };
    if (dir && file && /^\d+$/.test(row ?? "")) this.linkedRow = Number(row);
    bindHeader(this);
    bindKeys(this);
    warnBeforeUnload(() => this.state.dirs.some((d) => this.isDirDirty(d)));
    listenToPipeline(this);
    void load(this);
  }

  // ---------- AppContext ----------

  findFile(dir: string, file: string) {
    const entry = this.state.dirs.find((d) => d.dir === dir);
    const f = entry?.files.find((x) => x.name === file);
    return entry && f ? { entry, file: f } : null;
  }

  current(): Current | null {
    const sel = this.state.selected;
    const found = sel && this.findFile(sel.dir, sel.file);
    return found ? { ...found, mods: found.entry.config.sheets[found.file.name] } : null;
  }

  select(dir: string, file: string): void {
    const sel = this.state.selected;
    if (sel?.dir === dir && sel.file === file) return;
    this.state.selected = { dir, file };
    this.state.cell = null;
    if (this.state.scope !== "sheet") this.state.scope = "sheet";
    history.replaceState(
      null,
      "",
      `#${encodeURIComponent(dir)}/${encodeURIComponent(file)}`,
    );
    saveUi(this);
    this.render();
    byId("stage").scrollTop = 0;
    void this.stage.show();
  }

  selectCell(pos: CellPos | null): void {
    const c = this.state.cell;
    if (c?.row === pos?.row && c?.col === pos?.col) return;
    this.state.cell = pos;
    if (!pos) this.state.scope = "sheet";
    this.stage.drawGuides();
    this.inspector.render();
    this.tileIso.render();
  }

  setScope(scope: Scope): void {
    if (scope !== "sheet" && !this.state.cell) {
      this.setStatus(
        "Click a cell first: its row and the cell become the Row and Cell scopes.",
      );
      return;
    }
    this.state.scope = scope;
    this.inspector.render();
  }

  editMods(change: (m: Mods) => Mods): void {
    return editMods(this, change);
  }

  resetScope(): void {
    return resetScope(this);
  }

  moveCell(
    op: "drop" | "merge" | "empty" | "restore",
    src: CellPos,
    dst?: CellPos,
  ): void {
    return moveCell(this, op, src, dst);
  }

  clearSheet(): void {
    return clearSheet(this);
  }

  renameSheet(name: string): Promise<void> {
    return renameSheet(this, name);
  }

  setGuide(key: "tiles" | "form", value: boolean): void {
    this.state.guides[key] = value;
    saveUi(this);
    this.stage.drawGuides();
  }

  cellStats(row: number, col: number): PixelStats | null {
    return this.stage.cellStats(row, col);
  }

  afterTileEdit(cells?: [number, number][]): void {
    this.afterEdit(cells);
    this.stage.drawGuides();
  }

  isSheetDirty(entry: DirEntry, file: string): boolean {
    return sheetSignature(entry.config.sheets[file]) !==
      sheetSignature(entry.saved[file]);
  }

  isDirDirty(entry: DirEntry): boolean {
    const names = new Set([
      ...Object.keys(entry.config.sheets),
      ...Object.keys(entry.saved),
    ]);
    return [...names].some((n) => this.isSheetDirty(entry, n));
  }

  setStatus(message: string, kind?: "error"): void {
    setStatusLine(byId("status"), message, kind);
  }

  // ---------- rendering ----------

  /** After a change of modifiers: redraws `cells` (default: all) and the panels. */
  afterEdit(cells?: [number, number][]): void {
    this.stage.drawCells(cells);
    this.render();
  }

  render(): void {
    this.list.render();
    this.inspector.render();
    this.tileIso.render();
    const cur = this.current();
    const dirtyDirs = this.state.dirs.filter((d) => this.isDirDirty(d)).length;
    const save = byId<HTMLButtonElement>("btnSave");
    const saveAll = byId<HTMLButtonElement>("btnSaveAll");
    save.disabled = this.saving || !cur || !this.isDirDirty(cur.entry);
    saveAll.disabled = this.saving || !dirtyDirs;
    saveAll.textContent = dirtyDirs ? `Save all (${dirtyDirs})` : "Save all";
    // Section "Sheet": the current sheet's name, with a dot when it has unsaved changes.
    const name = byId("configName");
    name.textContent = cur ? `${cur.entry.dir}/${cur.file.name}` : "No sheet";
    if (cur && this.isSheetDirty(cur.entry, cur.file.name)) {
      const dot = document.createElement("span");
      dot.className = "dirty-dot";
      dot.title = "Unsaved changes";
      name.append(dot);
    }
    byId<HTMLButtonElement>("btnForce").disabled = this.saving || !cur;
    byId<HTMLButtonElement>("btnRevert").disabled = !cur ||
      !this.isSheetDirty(cur.entry, cur.file.name);
  }

  // ---------- saving ----------

  // ---------- header & keys ----------

  // ---------- UI state (localStorage) ----------
}
