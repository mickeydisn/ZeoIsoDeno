/// <reference lib="dom" />
/**
 * Row Composer: cuts PNG sheets into 224px rows of four 192px cells, sorts
 * the rows into groups, fits each cell (sheet scale/shift, then cell shift/
 * scale) and exports one PNG per group.
 *
 * ComposerApp owns the state and the views (ui/*), and implements the
 * ComposerContext they call back into.
 */
import { downloadBlob, isTyping, setStatusLine } from "../../core/web/dom.ts";
import { canPickDirectory, cleanRel, errorText } from "../../core/web/fsAccess.ts";
import { clampNum } from "../../core/web/num.ts";
import { zipStore } from "../../core/web/zip.ts";
import { CONF_FILE, EXPORT_ZIP, NOT_USED, RANGE, SAVE_DELAY_MS } from "./constants.ts";
import { addGroup, GroupNameError } from "./model/groups.ts";
import { createState, parseConfig, reconcile, serialize } from "./model/config.ts";
import { SheetLibrary } from "./io/library.ts";
import { Workspace } from "./io/workspace.ts";
import { exportJobs, renderGroupPng } from "./io/exporter.ts";
import { RowPainter } from "./render/rowPainter.ts";
import { type ComposerContext, type Elements, getElements, type RenderOptions } from "./ui/context.ts";
import { GroupListView } from "./ui/groupList.ts";
import { StageView } from "./ui/stage.ts";
import { InspectorView } from "./ui/inspector.ts";
import { bindDragDrop } from "./ui/dragDrop.ts";
import type { CellRef, ComposerState } from "./types.ts";

export class ComposerApp implements ComposerContext {
  readonly els: Elements = getElements();
  readonly library = new SheetLibrary();
  readonly painter = new RowPainter();
  readonly workspace = new Workspace();
  /** Replaced in place (Object.assign): the views keep a reference to it. */
  readonly state: ComposerState = createState();
  selection: CellRef | null = null;

  private readonly groups = new GroupListView(this);
  private readonly stage = new StageView(this);
  private readonly inspector = new InspectorView(this);
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  start(): void {
    this.stage.onSelect = () => this.inspector.sync();
    this.stage.onCellDragEnd = () => {
      this.groups.refreshTuned();
      this.save();
    };
    this.inspector.onGuidesChange = () => {
      this.stage.repaint();
      this.save();
    };
    this.bindHeader();
    bindDragDrop(this, this.stage);
    this.bindKeyboard();
    this.syncForm();
    this.render();
    void this.restore();
  }

  // ---------- ComposerContext ----------

  hasSource(): boolean {
    return this.workspace.mode !== "none";
  }

  render(options?: RenderOptions): void {
    this.groups.render();
    this.stage.render(options?.resetScroll);
    const sel = this.selection;
    if (sel && !this.library.has(sel.file, sel.index)) this.selection = null;
    this.inspector.sync();
    this.els.modeHint.textContent = { dir: "writes the folder", files: "read-only", none: "" }[this.workspace.mode];
  }

  edit(change: () => boolean, options?: RenderOptions): void {
    try {
      if (!change()) return;
    } catch (error) {
      if (error instanceof GroupNameError) return this.status(error.message, "error");
      throw error;
    }
    this.render(options);
    this.save();
  }

  paramsChanged(file: string): void {
    this.stage.repaint(file);
    this.groups.refreshTuned();
    this.save();
  }

  save(): void {
    if (!this.workspace.writable) return this.setDirty(true);
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.writeConfig(false).catch((error) => this.status(errorText(error), "error"));
    }, SAVE_DELAY_MS);
  }

  status(message: string, kind?: "error"): void {
    setStatusLine(this.els.status, message, kind);
  }

  // ---------- form ----------

  private applyViewScale(): void {
    this.els.root.style.setProperty("--scale", String(this.state.imageScale));
  }

  /** State -> header and guide inputs. */
  private syncForm(): void {
    const { els, state } = this;
    els.inputPath.value = state.inputPath;
    els.outputPath.value = state.outputPath;
    els.imageScale.value = String(state.imageScale);
    this.inspector.syncGuides();
    this.applyViewScale();
    this.inspector.sync();
  }

  /** Header inputs -> state. */
  private readForm(): void {
    const { els, state } = this;
    state.inputPath = cleanRel(els.inputPath.value);
    state.outputPath = cleanRel(els.outputPath.value);
    const scale = Number(els.imageScale.value);
    if (scale > 0) state.imageScale = clampNum(scale, RANGE.imageScale, state.imageScale);
    this.applyViewScale();
  }

  private setDirty(dirty: boolean): void {
    this.els.btnSave.textContent = `Save ${CONF_FILE}${dirty ? " *" : ""}`;
  }

  // ---------- folder & config ----------

  /** Uses a parsed config (or keeps the form values when there is none). */
  private applyConfig(text: string | null): void {
    if (text === null) return this.readForm();
    try {
      const next = parseConfig(JSON.parse(text));
      if (next) {
        Object.assign(this.state, next);
        this.syncForm();
      } else this.readForm();
    } catch (error) {
      this.status(`Could not parse ${CONF_FILE}: ${errorText(error)}`, "error");
      this.readForm();
    }
  }

  /** Loads the PNGs of the input path and matches them to the groups. */
  private async scan(): Promise<void> {
    const entries = await this.workspace.listSheets(this.state.inputPath);
    const { rows, failures } = await this.library.load(entries);
    reconcile(this.state, rows);
    const base = `${entries.length} PNG · ${rows.length} row${rows.length === 1 ? "" : "s"}`;
    this.status(failures.length ? `${base}. ${failures[0]}` : base, failures.length ? "error" : undefined);
  }

  /** Reads the config, then the sheets, of the current workspace. */
  private async boot(): Promise<void> {
    this.els.folderName.textContent = this.workspace.name;
    this.status(`Reading ${CONF_FILE}…`);
    try {
      this.applyConfig(await this.workspace.readConfig());
    } catch (error) {
      this.status(`Could not read ${CONF_FILE}: ${errorText(error)}`, "error");
      this.readForm();
    }
    try {
      await this.scan();
    } catch (error) {
      this.status(`Cannot read input path "${this.state.inputPath || "."}": ${errorText(error)}`, "error");
    }
    this.render({ resetScroll: true });
  }

  private async restore(): Promise<void> {
    const result = await this.workspace.restore();
    if (result === "granted") await this.boot();
    else if (result === "prompt") {
      this.els.folderName.textContent = this.workspace.name;
      this.status(`Click Open folder to reconnect ${this.workspace.name}.`);
    }
  }

  private async openFolder(): Promise<void> {
    if (!canPickDirectory()) {
      return this.status(
        "This browser cannot write into a folder. Use Read folder, then download the config and the export.",
        "error",
      );
    }
    try {
      await this.workspace.open();
      await this.boot();
    } catch (error) {
      if ((error as DOMException)?.name === "AbortError") return;
      this.status(`Could not open the folder (${errorText(error)}). Use Read folder instead.`, "error");
    }
  }

  private async readFolder(list: FileList | null): Promise<void> {
    if (!list?.length) return;
    this.workspace.useFiles(list);
    await this.boot();
  }

  /** Loads in-memory files (debug API). */
  async loadFiles(files: Map<string, File>, name: string): Promise<void> {
    this.workspace.useFileMap(files, name);
    this.els.folderName.textContent = name;
    await this.scan();
    this.render({ resetScroll: true });
  }

  private async changeInputPath(): Promise<void> {
    this.readForm();
    try {
      await this.scan();
    } catch (error) {
      this.status(`Cannot read input path: ${errorText(error)}`, "error");
    }
    this.render({ resetScroll: true });
    this.save();
  }

  configText(): string {
    return JSON.stringify(serialize(this.state, this.library.files()), null, 2);
  }

  /** Saves the config into the folder, or (manual, read-only) downloads it. */
  private async writeConfig(manual: boolean): Promise<void> {
    this.readForm();
    const text = this.configText();
    if (this.workspace.writable) {
      await this.workspace.writeConfig(text);
      this.setDirty(false);
      if (manual) this.status(`Saved ${CONF_FILE}.`);
    } else if (manual) {
      downloadBlob(new Blob([text], { type: "application/json" }), CONF_FILE);
      this.setDirty(false);
      this.status(`Downloaded ${CONF_FILE}. Put it in the working folder, then read the folder again.`);
    } else this.setDirty(true);
  }

  // ---------- export ----------

  async groupPng(name: string): Promise<Blob | null> {
    const job = exportJobs(this.state, this.library).find((j) => j.name === name);
    return job ? await renderGroupPng(job.rows, this.state, this.library, this.painter) : null;
  }

  private async exportGroups(): Promise<void> {
    this.readForm();
    const jobs = exportJobs(this.state, this.library);
    if (!jobs.length) return this.status(`Nothing to export. Move rows out of ${NOT_USED} into a group.`, "error");
    try {
      const files = [];
      for (const job of jobs) {
        files.push({ name: job.filename, data: await renderGroupPng(job.rows, this.state, this.library, this.painter) });
      }
      if (this.workspace.writable) {
        await this.workspace.writeOutput(this.state.outputPath, files);
        this.status(`Exported ${jobs.length} PNG, 768×224 per row, into ${this.state.outputPath || "the folder"}.`);
        return;
      }
      const zipped = await Promise.all(
        files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.data.arrayBuffer()) })),
      );
      downloadBlob(zipStore(zipped), EXPORT_ZIP);
      this.status(`Downloaded ${jobs.length} group PNG${jobs.length === 1 ? "" : "s"}.`);
    } catch (error) {
      this.status(`Export failed: ${errorText(error)}`, "error");
    }
  }

  // ---------- bindings ----------

  private bindHeader(): void {
    const { els, state } = this;
    els.btnOpenFolder.addEventListener("click", () => this.openFolder());
    els.btnReadFolder.addEventListener("click", () => els.folderInput.click());
    els.folderInput.addEventListener("change", () => this.readFolder(els.folderInput.files));
    els.btnSave.addEventListener("click", () => {
      this.writeConfig(true).catch((error) => this.status(errorText(error), "error"));
    });
    els.btnExport.addEventListener("click", () => this.exportGroups());
    els.inputPath.addEventListener("change", () => this.changeInputPath());
    els.outputPath.addEventListener("change", () => {
      this.readForm();
      this.save();
    });
    els.imageScale.addEventListener("input", () => {
      const scale = Number(els.imageScale.value);
      if (!(scale > 0)) return;
      this.state.imageScale = clampNum(scale, RANGE.imageScale, state.imageScale);
      this.applyViewScale();
      this.save();
    });
    els.addForm.addEventListener("submit", (event) => {
      event.preventDefault();
      this.edit(() => {
        const added = addGroup(this.state, els.newGroup.value);
        if (added) els.newGroup.value = "";
        return added;
      });
    });
  }

  /**
   * Arrows move the selected cell, Shift+Up/Down scales it,
   * Shift+Left/Right selects the previous/next cell.
   */
  private bindKeyboard(): void {
    document.addEventListener("keydown", (event) => {
      const target = event.target as HTMLElement | null;
      if (event.key === "Enter" && target?.dataset?.rename !== undefined) target.blur();
      if (isTyping() || !this.selection) return;
      const shift = event.shiftKey;
      const actions: Record<string, () => void> = shift
        ? {
          ArrowLeft: () => this.stage.stepSelection(-1),
          ArrowRight: () => this.stage.stepSelection(1),
          ArrowUp: () => this.inspector.nudge(0, 0, 0.01),
          ArrowDown: () => this.inspector.nudge(0, 0, -0.01),
        }
        : {
          ArrowLeft: () => this.inspector.nudge(-1, 0, 0),
          ArrowRight: () => this.inspector.nudge(1, 0, 0),
          ArrowUp: () => this.inspector.nudge(0, -1, 0),
          ArrowDown: () => this.inspector.nudge(0, 1, 0),
        };
      const action = actions[event.key];
      if (!action) return;
      action();
      event.preventDefault();
    });
  }
}
