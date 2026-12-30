/// <reference lib="dom" />
/**
 * Row Composer: cuts PNG sheets into 224px rows of four 192px cells, sorts
 * the rows into groups and exports one PNG per group (one per animation for an
 * anim group). Nothing is moved or scaled here: sheets and cells are fixed in
 * the Sheet Editor.
 *
 * ComposerApp owns the state and the views (ui/*) and implements the
 * ComposerContext they call back into. Beside it: configs.ts (open, switch,
 * reload), sheets.ts (load and cut the sheets), paths.ts (sources and outputs),
 * io/build.ts (save and the server's pipeline), ui/bindings.ts (header, keys).
 *
 * Deep link: /asset-composer/#<config>/<group>.
 *
 * Saving: a content change marks the config unsaved; Save writes it and the
 * server's config pipeline (lib/server/config) renders the PNG whose rows
 * changed. View settings (zoom, shown group, guides) are saved quietly.
 */
import { FileHistories } from "../../../libs/web/history.ts";
import { typingKey } from "../../../libs/web/undoButtons.ts";
import { ASSET_GEN_DIRECTORY_PATH } from "@iso-engine/config/paths.ts";
import { setStatusLine, warnBeforeUnload } from "../../../libs/web/dom.ts";
import { errorText } from "../../../libs/web/fsAccess.ts";
import { SAVE_DELAY_MS } from "@iso-engine/asset/composer/constants.ts";
import type { TileIsoConf } from "@iso-engine/asset/tileIso/model.ts";
import { EditError } from "@iso-engine/asset/composer/groups.ts";
import { contentKey, createState, parseConfig, serialize } from "@iso-engine/asset/composer/config.ts";
import type { Layout } from "@iso-engine/asset/composer/layout.ts";
import { SheetLibrary } from "./io/library.ts";
import { createSourceConfig, Workspace } from "./io/workspace.ts";
import { exportJobs, renderGroupPng } from "./io/exporter.ts";
import { RowPainter } from "./render/rowPainter.ts";
import { AnimTicker, loadAnimSettings } from "../../../libs/web/anim/animPreview.ts";
import { type ComposerContext, type Elements, getElements, type RenderOptions } from "./ui/context.ts";
import { GroupMenuView, type MenuData } from "./ui/groupList.ts";
import { StageView } from "./ui/stage.ts";
import { InspectorView } from "./ui/inspector.ts";
import { TileIsoSection } from "./ui/tileIsoSection.ts";
import { bindDragDrop } from "./ui/dragDrop.ts";
import type { CellRef, ComposerState, RowSel } from "./types.ts";
import { assetLayout, exportPath, isAnimGroup, isFixed, sourceDir, tileFor } from "./paths.ts";
import { loadAssetTypes, scan, setGroupLayout } from "./sheets.ts";
import { refreshMenu, restore, switchTo } from "./configs.ts";
import { listenToPipeline } from "./io/build.ts";
import { bindHeader, bindKeyboard, bindUndo } from "./ui/bindings.ts";

export class ComposerApp implements ComposerContext {
  readonly els: Elements = getElements();
  readonly library = new SheetLibrary();
  readonly painter = new RowPainter();
  readonly anim = loadAnimSettings();
  readonly ticker = new AnimTicker(this.anim);
  readonly workspace = new Workspace();
  /** Replaced in place (Object.assign): the views keep a reference to it. */
  readonly state: ComposerState = createState();
  selection: CellRef | null = null;
  selectedRow: RowSel | null = null;

  menuData: MenuData = { configs: [], sources: [] };
  readonly groups = new GroupMenuView(this, () => this.menuData);
  readonly stage = new StageView(this);
  readonly inspector = new InspectorView(this);
  readonly tileIso = new TileIsoSection(this);
  /** Quiet save of view settings, waiting for its debounce. */
  saveTimer: ReturnType<typeof setTimeout> | undefined;
  /** Undo / redo of each open config, as its text. */
  readonly histories = new FileHistories<string>();
  refreshUndo = () => {};
  dirty = false;
  /** Force all is running. */
  forcing = false;
  /** contentKey() of the config as saved. */
  private savedKey = "";
  /** imgType of each sheet the Asset Manager configures, by src (relative to img/asset-opti). */
  assetTypes = new Map<string, string>();

  start(): void {
    // Read before the first render rewrites it.
    const hash = location.hash.slice(1);
    this.stage.onSelect = () => {
      this.inspector.sync();
      this.inspector.syncGroup();
      this.tileIso.sync();
    };
    this.tileIso.onGuidesChange = () => {
      this.stage.repaint();
      this.save();
    };
    this.inspector.onAnimChange = () => this.stage.render();
    bindHeader(this);
    bindDragDrop(this, this.stage);
    bindKeyboard(this);
    bindUndo(this);
    listenToPipeline(this);
    this.syncForm();
    this.render();
    warnBeforeUnload(() => this.dirty || this.saveTimer !== undefined);
    void Promise.all([refreshMenu(this), loadAssetTypes(this)]).then(() => restore(this, hash));
  }

  // ---------- ComposerContext ----------

  hasSource(): boolean {
    return this.workspace.mode !== "none";
  }

  currentConfig(): string | null {
    return this.workspace.server;
  }

  workspaceName(): string {
    return this.workspace.name;
  }

  sourceRoot(): string {
    return ASSET_GEN_DIRECTORY_PATH;
  }

  sourceDir(): string | null {
    return sourceDir(this);
  }

  isFixed(file: string): boolean {
    return isFixed(this, file);
  }

  tileFor(file: string, index: number): { conf: TileIsoConf; own: boolean } {
    return tileFor(this, file, index);
  }

  isDirty(): boolean {
    return this.dirty;
  }

  exportPath(group: string): string {
    return exportPath(this, group);
  }

  isAnimGroup(group: string): boolean {
    return isAnimGroup(this, group);
  }

  assetLayout(group: string): Layout | null {
    return assetLayout(this, group);
  }

  setGroupLayout(group: string, layout: Layout): void {
    return setGroupLayout(this, group, layout);
  }

  openGroup(config: string, group: string): void {
    switchTo(this, config, group).catch((error) => this.status(errorText(error), "error"));
  }

  createConfig(dir: string): void {
    (async () => {
      await createSourceConfig(dir);
      await refreshMenu(this);
      await switchTo(this, dir, null);
      this.status(
        `Created iso-config/asset-composer/${dir}.json: one group per sheet of ${ASSET_GEN_DIRECTORY_PATH}/${dir}.`,
      );
    })().catch((error) => this.status(`Could not create ${dir}.json: ${errorText(error)}`, "error"));
  }

  render(options?: RenderOptions): void {
    // A row moved to another group (or gone) is no longer selected.
    const row = this.selectedRow;
    const active = this.state.groups.find((g) => g.name === this.state.activeGroup) ??
      this.state.groups[0];
    if (
      row &&
      !active.rows.some((r) => r.file === row.file && r.index === row.index)
    ) this.clearSelection();
    this.groups.render();
    this.stage.render(options?.resetScroll);
    this.inspector.sync();
    this.inspector.syncGroup();
    this.tileIso.sync();
    this.syncHash();
  }

  edit(change: () => boolean, options?: RenderOptions): void {
    try {
      if (!change()) return;
    } catch (error) {
      if (error instanceof EditError) {
        return this.status(error.message, "error");
      }
      throw error;
    }
    this.render(options);
    this.save();
  }

  paramsChanged(file: string): void {
    this.stage.repaint(file);
    this.save();
  }

  save(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    const name = this.workspace.server;
    if (name) {
      this.histories.commit(name, this.configText(), typingKey());
      this.refreshUndo();
    }
    if (!this.workspace.writable) return;
    if (this.contentKey() !== this.savedKey) return this.setDirty(true);
    // Only view settings changed: nothing to render, save them quietly.
    this.setDirty(false);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = undefined;
      this.workspace.writeConfig(this.configText()).catch((error) => this.status(errorText(error), "error"));
    }, SAVE_DELAY_MS);
  }

  /** Writes a quiet save still waiting for its debounce now. */
  async flushSave(): Promise<void> {
    if (this.saveTimer === undefined) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    await this.workspace.writeConfig(this.configText());
  }

  clearSelection(): void {
    this.selection = null;
    this.selectedRow = null;
  }

  status(message: string, kind?: "error"): void {
    setStatusLine(this.els.status, message, kind);
  }

  // ---------- form ----------

  applyViewScale(): void {
    this.els.root.style.setProperty("--scale", String(this.state.imageScale));
  }

  /** State -> view and guide inputs. */
  syncForm(): void {
    this.els.imageScale.value = String(this.state.imageScale);
    this.tileIso.sync();
    this.applyViewScale();
    this.inspector.sync();
  }

  setDirty(dirty: boolean): void {
    const { btnSave } = this.els;
    btnSave.textContent = dirty ? "Save *" : "Save";
    btnSave.disabled = !this.workspace.writable;
    this.els.btnForce.disabled = !this.workspace.writable;
    this.els.btnForceAll.disabled = this.forcing ||
      !this.menuData.configs.length;
    btnSave.classList.toggle("is-dirty", dirty);
    if (dirty === this.dirty) return;
    this.dirty = dirty;
    this.groups.render();
  }

  /** #<config>/<group> while a config of iso-config/asset-composer/ is open. */
  private syncHash(): void {
    const server = this.workspace.server;
    if (this.workspace.mode === "none") return;
    const hash = server ? `#${encodeURIComponent(server)}/${encodeURIComponent(this.state.activeGroup)}` : "";
    if (location.hash !== hash) {
      history.replaceState(
        null,
        "",
        hash || location.pathname + location.search,
      );
    }
  }

  // ---------- folder & config ----------

  /** Uses a parsed config (a fresh state when there is none). */
  applyConfig(text: string | null): void {
    let next: ComposerState | null = null;
    try {
      next = text === null ? null : parseConfig(JSON.parse(text));
    } catch (error) {
      this.status(
        `Could not parse ${this.workspace.configName}: ${errorText(error)}`,
        "error",
      );
    }
    Object.assign(this.state, next ?? createState());
    this.syncForm();
  }

  /** The current config and PNG are the saved ones (they match the folder). */
  markSaved(): void {
    this.savedKey = this.contentKey();
  }

  private contentKey(): string {
    return contentKey(this.state, this.library.files());
  }

  /** Loads in-memory files (debug API). */
  async loadFiles(files: Map<string, File>, name: string): Promise<void> {
    this.workspace.useFileMap(files, name);
    await scan(this);
    this.render({ resetScroll: true });
  }

  configText(): string {
    return JSON.stringify(serialize(this.state, this.library.files()), null, 2);
  }

  // ---------- export ----------

  async groupPng(name: string): Promise<Blob | null> {
    const job = exportJobs(this.state, this.library).find((j) => j.name === name);
    return job ? await renderGroupPng(job.rows, this.state, this.library, this.painter) : null;
  }
}
