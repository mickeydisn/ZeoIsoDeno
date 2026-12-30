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
 * AppContext they call back into.
 */
import {
  byId,
  isTyping,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import { fetchState, putConfig, renameSheet, SheetCache } from "./api.ts";
import {
  configClient,
  describeReports,
} from "../../../libs/web/configClient.ts";
import { configKey } from "@iso-engine/config/relations.ts";
import {
  sheetFileName,
  sheetNameError,
} from "@iso-engine/asset/sheet/rename.ts";
import {
  CELL_H,
  copyCell,
  defaultMods,
  derivedRows,
  emptyCell,
  emptySheetMods,
  sheetGrid,
  swapCells,
} from "@iso-engine/asset/sheet/cells.ts";
import { defaultMods, emptySheetMods, normalizeMods, RANGE } from "@iso-engine/asset/sheet/mods.ts";
import {
  derivedRows,
  rebalanceSheetMods,
  mergeCell,
  normalizeMods,
  normalizeSheetMods,
  parseConfig,
import { normalizeSheetMods, parseConfig, sheetSignature } from "@iso-engine/asset/sheet/format.ts";
  RANGE,
  rebalanceSheetMods,
  restoreCell,
  scopeCells,
  scopeMods,
  setScopeMods,
  sheetGrid,
  sheetModsEmpty,
  sheetSignature,
  swapCells,
} from "@iso-engine/asset/sheet/model.ts";
import type {
  CellPos,
  DirConfig,
  Mirror,
  Mods,
  Scope,
  SheetFile,
} from "./types.ts";
import type {
  AppContext,
  AppState,
  Current,
  DirEntry,
  SheetFilter,
} from "./ui/context.ts";
import { FileListView } from "./ui/fileList.ts";
import { InspectorView } from "./ui/inspector.ts";
import { StageView } from "./ui/stage.ts";
import { TileIsoSection } from "./ui/tileIsoSection.ts";
import type { PixelStats } from "@iso-engine/asset/tileIso/fit.ts";

const STORE_KEY = "sheet-editor";
const SCALE = { min: 0.1, max: 4 };

const clone = <T>(v: T): T => structuredClone(v);

/**
 * A sheet read from its _fixed file (onlyFixed) has the generated rows of
 * its config under its source rows: they are not part of the source.
 */
function withoutDerived(files: SheetFile[], config: DirConfig): SheetFile[] {
  for (const f of files) {
    const n = f.onlyFixed
      ? derivedRows(config.sheets[f.name], Infinity).length
      : 0;
    if (n && f.height - n * CELL_H >= CELL_H) f.height -= n * CELL_H;
  }
  return files;
}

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

  private readonly list = new FileListView(this);
  private readonly stage = new StageView(this);
  private readonly inspector = new InspectorView(this);
  private readonly tileIso = new TileIsoSection(this);
  private saving = false;
  /** Row of a deep link (#dir/file/row): selected once the sheet is loaded. */
  private linkedRow: number | null = null;

  start(): void {
    this.restoreUi();
    // Deep link: /asset-sheet-editor/#items-single/gemini-box.png, or with a row
    // (Row Composer): #items-single/gemini-box.png/3
    const [dir, file, row] = location.hash.slice(1).split("/").map(
      decodeURIComponent,
    );
    if (dir && file) this.state.selected = { dir, file };
    if (dir && file && /^\d+$/.test(row ?? "")) this.linkedRow = Number(row);
    this.bindHeader();
    this.bindKeys();
    warnBeforeUnload(() => this.state.dirs.some((d) => this.isDirDirty(d)));
    this.listenToPipeline();
    void this.load();
  }

  /** Reads the folders and configs from the server (drops unsaved changes). */
  async load(): Promise<void> {
    this.setStatus("Loading…");
    try {
      const server = await fetchState();
      this.images.clear();
      this.state.root = server.root;
      this.state.confDir = server.confDir;
      this.state.dirs = server.dirs.map((d) => {
        const config = parseConfig(d.config, d.dir);
        return {
          dir: d.dir,
          files: withoutDerived(d.files, config),
          config,
          saved: clone(config.sheets),
        };
      });
      const sel = this.state.selected;
      if (sel && !this.findFile(sel.dir, sel.file)) this.state.selected = null;
      this.openLinkedRow();
      const added = server.dirs.flatMap((d) =>
        d.added.map((f) => `${d.dir}/${f}`)
      );
      const missing = server.dirs.flatMap((d) =>
        d.missing.map((f) => `${d.dir}/${f}`)
      );
      const errors = server.dirs.flatMap((d) => (d.error ? [d.error] : []));
      byId("brandHint").textContent =
        `Modifiers on the sheets of ${server.root}/, by sheet, row or cell. Saves ${server.confDir}/<dir>.json; the server renders <name>_fixed.png.`;
      byId("configDir").textContent = `${server.confDir}/`;
      this.render();
      void this.stage.show().then(() => this.stage.reveal());
      const sheets = this.state.dirs.reduce((n, d) => n + d.files.length, 0);
      const list = (names: string[]) =>
        names.slice(0, 4).join(", ") +
        (names.length > 4 ? ` and ${names.length - 4} more` : "");
      const parts = [`${this.state.dirs.length} folders, ${sheets} sheets.`];
      if (added.length) {
        parts.push(
          `New in ${server.root}: ${list(added)} (added to ${server.confDir}).`,
        );
      }
      if (missing.length) {
        parts.push(`PNG gone, kept in the config: ${list(missing)}.`);
      }
      if (errors.length) parts.push(`Not read: ${errors.join("; ")}.`);
      this.setStatus(parts.join(" "), errors.length ? "error" : undefined);
    } catch (error) {
      this.setStatus(`Could not load: ${(error as Error).message}`, "error");
    }
  }

  /** Selects the deep-linked row (first cell, Row scope), then drops the row from the hash. */
  private openLinkedRow(): void {
    const row = this.linkedRow;
    this.linkedRow = null;
    const cur = this.current();
    if (row === null || !cur) return;
    if (row < sheetGrid(cur.file.width, cur.file.height).rows) {
      this.state.cell = { row, col: 0 };
      this.state.scope = "row";
    }
    history.replaceState(
      null,
      "",
      `#${encodeURIComponent(cur.entry.dir)}/${
        encodeURIComponent(cur.file.name)
      }`,
    );
  }

  // ---------- AppContext ----------

  private findFile(dir: string, file: string) {
    const entry = this.state.dirs.find((d) => d.dir === dir);
    const f = entry?.files.find((x) => x.name === file);
    return entry && f ? { entry, file: f } : null;
  }

  current(): Current | null {
    const sel = this.state.selected;
    const found = sel && this.findFile(sel.dir, sel.file);
    return found
      ? { ...found, mods: found.entry.config.sheets[found.file.name] }
      : null;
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
    this.saveUi();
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
    const cur = this.current();
    if (!cur || this.state.original) return;
    const { scope, cell } = this.state;
    if (scope !== "sheet" && !cell) return;
    const row = cell?.row ?? 0, col = cell?.col ?? 0;
    const before = scopeMods(cur.mods, scope, row, col);
    const after = normalizeMods(change(clone(before)));
    if (JSON.stringify(after) === JSON.stringify(before)) return;
    const sheets = cur.entry.config.sheets;
    const mods = sheets[cur.file.name] ?? emptySheetMods();
    setScopeMods(mods, scope, row, col, after);
    sheets[cur.file.name] = mods;
    this.afterEdit(
      scopeCells(scope, row, col, sheetGrid(cur.file.width, cur.file.height)),
    );
  }

  resetScope(): void {
    this.editMods(() => defaultMods());
  }

  moveCell(
    op: "drop" | "merge" | "empty" | "restore",
    src: CellPos,
    dst?: CellPos,
  ): void {
    const cur = this.current();
    if (!cur || this.state.original) return;
    const name = (p: CellPos) => `${p.row}:${p.col}`;
    const sheets = cur.entry.config.sheets;
    const mods = sheets[cur.file.name] ?? emptySheetMods();
    const before = sheetSignature(mods);
    let message = "";
    if (op === "empty") {
      emptyCell(mods, src);
      message = `Cell ${name(src)} emptied.`;
    } else if (op === "restore") {
      restoreCell(mods, src);
      message = `Cell ${name(src)} shows its own source cell again.`;
    } else if (dst && op === "merge") {
      mergeCell(mods, src, dst);
      message = `Cell ${name(src)} drawn over ${name(dst)}.`;
    } else if (dst) {
      const srcBlank = this.stage.isBlank(src.row, src.col),
        dstBlank = this.stage.isBlank(dst.row, dst.col);
      if (srcBlank && dstBlank) return;
      if (!srcBlank && dstBlank) {
        copyCell(mods, src, dst);
        message = `Cell ${name(src)} copied to ${name(dst)}.`;
      } else {
        swapCells(mods, src, dst);
        message = `Cells ${name(src)} and ${name(dst)} swapped.`;
      }
    }
    sheets[cur.file.name] = mods;
    if (sheetSignature(mods) === before) return;
    const cells: [number, number][] = [[src.row, src.col]];
    if (dst) {
      cells.push([dst.row, dst.col]);
      this.state.cell = dst;
      if (this.state.scope === "sheet") this.state.scope = "cell";
    }
    this.afterEdit(cells);
    this.stage.drawGuides();
    this.setStatus(message + " Save to apply.");
  }

  clearSheet(): void {
    const cur = this.current();
    if (!cur || sheetModsEmpty(cur.mods)) return;
    if (!confirm(`Remove every modifier of ${cur.file.name}?`)) return;
    // The tile iso of the rows (form, mask) is kept: the Tile iso section resets it.
    cur.entry.config.sheets[cur.file.name] = {
      ...emptySheetMods(),
      tiles: cur.mods?.tiles ?? {},
    };
    this.afterEdit();
    this.setStatus(`${cur.file.name}: modifiers cleared. Save to apply.`);
  }

  async renameSheet(name: string): Promise<void> {
    const cur = this.current();
    if (!cur || this.saving) return;
    const { entry, file } = cur;
    const to = sheetFileName(name);
    if (to === file.name) return;
    const invalid = sheetNameError(to);
    if (invalid) return this.setStatus(invalid, "error");
    // The server renames the sheet in the saved config: unsaved changes of the folder go first.
    if (this.isDirDirty(entry)) {
      if (
        !confirm(
          `${entry.dir} has changes not saved. Save them, then rename ${file.name} to ${to}?`,
        )
      ) return;
      await this.save([entry]);
      if (this.isDirDirty(entry)) return;
    }
    try {
      const done = await renameSheet(entry.dir, file.name, to);
      await this.reloadDir(entry.dir, done.to);
      const configs = done.configs.length
        ? ` Updated ${done.configs.join(", ")}.`
        : "";
      this.setStatus(
        `Renamed ${file.name} to ${done.to} (${done.files.length} PNG).${configs}`,
      );
    } catch (error) {
      this.setStatus(
        `Could not rename ${file.name}: ${(error as Error).message}`,
        "error",
      );
    }
  }

  /** Reads one folder from the server again (the others keep their unsaved changes), and shows sheet `file`. */
  private async reloadDir(dir: string, file: string): Promise<void> {
    const server = await fetchState();
    const d = server.dirs.find((x) => x.dir === dir);
    const i = this.state.dirs.findIndex((x) => x.dir === dir);
    if (!d || i < 0) return void this.load();
    const config = parseConfig(d.config, d.dir);
    this.state.dirs[i] = {
      dir: d.dir,
      files: withoutDerived(d.files, config),
      config,
      saved: clone(config.sheets),
    };
    this.state.selected = null;
    (document.activeElement as HTMLElement | null)?.blur();
    this.select(dir, file);
  }

  setGuide(key: "tiles" | "form", value: boolean): void {
    this.state.guides[key] = value;
    this.saveUi();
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
  private afterEdit(cells?: [number, number][]): void {
    this.stage.drawCells(cells);
    this.render();
  }

  private render(): void {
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

  /**
   * Rebalances the sheets of `entry` that changed (all of them when `force`)
   * and saves its config. The server's config pipeline renders the _fixed
   * files and what reads them (onPipeline() shows how it went); `force`
   * asks it to render every _fixed file of the folder again.
   */
  private async saveDir(entry: DirEntry, force = false): Promise<boolean> {
    const changed = entry.files.filter((f) =>
      force || this.isSheetDirty(entry, f.name)
    );
    // Each changed sheet: what its cells share moves up to their row, then to the sheet (same result).
    for (const file of changed) {
      const mods = entry.config.sheets[file.name];
      if (mods) {
        entry.config.sheets[file.name] = rebalanceSheetMods(
          mods,
          sheetGrid(file.width, file.height),
        );
      }
    }
    try {
      const done = await putConfig(entry.config);
      entry.saved = clone(entry.config.sheets);
      if (force) {
        this.setStatus(`Saved ${done.saved}; rendering ${entry.dir} again…`);
        const reports = await configClient.build(
          configKey("asset-sheet-editor", entry.dir),
          { force: true },
        );
        this.setStatus(`${entry.dir}: ${describeReports(reports)}.`);
      } else {
        this.setStatus(
          done.changed
            ? `Saved ${done.saved}; the pipeline renders what changed.`
            : `${done.saved}: no change.`,
        );
      }
      return true;
    } catch (error) {
      this.setStatus(`${entry.dir}: ${(error as Error).message}`, "error");
      return false;
    }
  }

  /**
   * What the server did after a change: a folder's _fixed files built (its
   * sheets are read again), a problem, or another page's edit of a config
   * (read again when this page has no unsaved change in that folder).
   */
  private listenToPipeline(): void {
    configClient.on({ domain: "asset-sheet-editor" }, (c) => {
      if (c.kind === "build") {
        const parts = [];
        if (c.files?.length) {
          parts.push(`${c.files.length} file(s) written or removed`);
        }
        if (c.issues?.length) parts.push(c.issues.join("; "));
        if (parts.length) {
          this.setStatus(
            `${c.name}: ${parts.join(" · ")}`,
            c.issues?.length ? "error" : undefined,
          );
        }
        void this.refreshFiles(c.name);
      } else if (c.kind === "error") {
        this.setStatus(`${c.name}: ${c.error}`, "error");
      }
    });
    configClient.onSettled({ domain: "asset-sheet-editor" }, (changes) => {
      if (changes.some((c) => c.kind === "resync")) {
        if (!this.state.dirs.some((d) => this.isDirDirty(d))) void this.load();
        return;
      }
      const dirs = new Set(
        changes.filter((c) => c.kind === "put" || c.kind === "delete").map((
          c,
        ) => c.name),
      );
      for (const dir of dirs) {
        const entry = this.state.dirs.find((d) => d.dir === dir);
        if (entry && this.isDirDirty(entry)) {
          this.setStatus(
            `${dir}.json was changed elsewhere: saving here overwrites it.`,
            "error",
          );
        } else {void this.reloadDir(
            dir,
            this.state.selected?.dir === dir ? this.state.selected.file : "",
          );}
      }
    }, { others: true });
  }

  /** Reads the files of folder `dir` again (sizes, _fixed flags), keeping its config. */
  private async refreshFiles(dir: string): Promise<void> {
    const server = await fetchState().catch(() => null);
    const d = server?.dirs.find((x) => x.dir === dir);
    const entry = this.state.dirs.find((x) => x.dir === dir);
    if (!d || !entry) return;
    this.images.clear();
    entry.files = withoutDerived(d.files, entry.config);
    this.render();
    if (this.state.selected?.dir === dir) void this.stage.show();
  }

  private async save(entries: DirEntry[], force = false): Promise<void> {
    if (this.saving || !entries.length) return;
    this.saving = true;
    this.render();
    let ok = 0;
    for (const entry of entries) if (await this.saveDir(entry, force)) ok++;
    this.saving = false;
    this.render();
    if (entries.length > 1 && ok === entries.length) {
      this.setStatus(`Saved ${ok} folders.`);
    }
  }

  private saveCurrent(): void {
    const cur = this.current();
    if (cur && this.isDirDirty(cur.entry)) void this.save([cur.entry]);
  }

  private revert(): void {
    const cur = this.current();
    if (!cur) return;
    const saved = cur.entry.saved[cur.file.name];
    if (saved) {
      cur.entry.config.sheets[cur.file.name] = normalizeSheetMods(clone(saved));
    } else cur.entry.config.sheets[cur.file.name] = emptySheetMods();
    this.afterEdit();
    this.setStatus(`${cur.file.name}: back to its last save.`);
  }

  // ---------- header & keys ----------

  private bindHeader(): void {
    const scale = byId<HTMLInputElement>("viewScale");
    const search = byId<HTMLInputElement>("search");
    const filter = byId<HTMLSelectElement>("filter");
    const { guides } = this.state;
    const checks: [string, (v: boolean) => void, boolean][] = [
      ["showGrid", (v) => guides.grid = v, guides.grid],
    ];
    for (const [id, set, value] of checks) {
      const el = byId<HTMLInputElement>(id);
      el.checked = value;
      el.addEventListener("change", () => {
        set(el.checked);
        this.saveUi();
        this.stage.drawGuides();
      });
    }
    byId<HTMLInputElement>("showOriginal").addEventListener(
      "change",
      (e) => this.setOriginal((e.target as HTMLInputElement).checked),
    );

    scale.value = String(this.state.scale);
    this.applyScale();
    scale.addEventListener("change", () => {
      this.state.scale = clampNum(scale.value, SCALE, this.state.scale);
      scale.value = String(this.state.scale);
      this.applyScale();
      this.saveUi();
    });
    search.value = this.state.search;
    filter.value = this.state.filter;
    search.addEventListener("input", () => {
      this.state.search = search.value;
      this.list.render();
    });
    filter.addEventListener("change", () => {
      this.state.filter = filter.value as SheetFilter;
      this.saveUi();
      this.list.render();
    });
    byId("btnReload").addEventListener("click", () => {
      if (
        this.state.dirs.some((d) => this.isDirDirty(d)) &&
        !confirm("Drop the changes not saved?")
      ) return;
      void this.load();
    });
    byId("btnRevert").addEventListener("click", () => this.revert());
    byId("btnSave").addEventListener("click", () => this.saveCurrent());
    byId("btnForce").addEventListener("click", () => {
      const cur = this.current();
      if (cur) void this.save([cur.entry], true);
    });
    byId("btnSaveAll").addEventListener(
      "click",
      () => void this.save(this.state.dirs.filter((d) => this.isDirDirty(d))),
    );
  }

  private setOriginal(on: boolean): void {
    this.state.original = on;
    byId<HTMLInputElement>("showOriginal").checked = on;
    this.stage.drawCells();
    this.inspector.render();
    this.tileIso.render();
  }

  private bindKeys(): void {
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
        this.saveCurrent();
        return;
      }
      if (isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
      const step = e.shiftKey ? 10 : 1;
      const nudge: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const key = e.key;
      if (nudge[key]) {
        const [dx, dy] = nudge[key];
        this.editMods((m) => ({
          ...m,
          offsetX: m.offsetX + dx,
          offsetY: m.offsetY + dy,
        }));
      } else if (e.code === "BracketLeft" || e.code === "BracketRight") {
        const ds = (e.shiftKey ? 0.1 : 0.01) *
          (e.code === "BracketLeft" ? -1 : 1);
        this.editMods((m) => ({
          ...m,
          scale: clampNum(m.scale + ds, RANGE.scale, m.scale),
        }));
      } else if (key === "1" || key === "2" || key === "3") {
        this.setScope((["sheet", "row", "cell"] as const)[Number(key) - 1]);
      } else if (key.toLowerCase() === "f") {
        this.editMods((m) => ({ ...m, flipH: !m.flipH }));
      } else if (key.toLowerCase() === "m") {
        this.editMods((m) => ({
          ...m,
          mirror: ((m.mirror + 1) % 3) as Mirror,
        }));
      } else if (key.toLowerCase() === "o") {
        this.setOriginal(!this.state.original);
      } else if ((key === "Delete" || key === "Backspace") && this.state.cell) {
        this.moveCell("empty", this.state.cell);
      } else if (key === "Escape") {
        this.selectCell(null);
      } else if (key === "PageDown" || key === "PageUp") {
        this.step(key === "PageDown" ? 1 : -1);
      } else return;
      e.preventDefault();
    });
  }

  /** Selects the next / previous sheet of the list. */
  private step(delta: number): void {
    const items = [
      ...document.querySelectorAll<HTMLElement>(
        "#fileList .menu-item[data-file]",
      ),
    ];
    if (!items.length) return;
    const sel = this.state.selected;
    const i = items.findIndex((el) =>
      el.dataset.dir === sel?.dir && el.dataset.file === sel?.file
    );
    const next =
      items[Math.max(0, Math.min(items.length - 1, i < 0 ? 0 : i + delta))];
    this.select(next.dataset.dir!, next.dataset.file!);
    document.querySelector(`#fileList .menu-item.is-active`)?.scrollIntoView({
      block: "nearest",
    });
  }

  private applyScale(): void {
    byId("sheetEditor").style.setProperty("--scale", String(this.state.scale));
  }

  // ---------- UI state (localStorage) ----------

  private saveUi(): void {
    const { selected, scale, filter, guides } = this.state;
    writeLocal(STORE_KEY, { selected, scale, filter, guides });
  }

  private restoreUi(): void {
    const saved = readLocal(STORE_KEY);
    const sel = saved.selected as
      | { dir?: unknown; file?: unknown }
      | null
      | undefined;
    if (sel && typeof sel.dir === "string" && typeof sel.file === "string") {
      this.state.selected = { dir: sel.dir, file: sel.file };
    }
    if (typeof saved.scale === "number") {
      this.state.scale = clampNum(saved.scale, SCALE, 1);
    }
    if (typeof saved.filter === "string") {
      this.state.filter = saved.filter as typeof this.state.filter;
    }
    const g = saved.guides as Record<string, unknown> | undefined;
    if (g && typeof g === "object") {
      for (const key of ["grid", "tiles", "form"] as const) {
        if (typeof g[key] === "boolean") this.state.guides[key] = g[key];
      }
    }
  }
}
