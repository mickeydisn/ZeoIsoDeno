/// <reference lib="dom" />
/**
 * Row Composer: cuts PNG sheets into 224px rows of four 192px cells, sorts
 * the rows into groups and exports one PNG per group; an animation group
 * (anim layout) exports a folder with one PNG per animation (io/exporter.ts).
 * Nothing is moved or scaled here: sheets, rows and cells are fixed in the
 * Sheet Editor (which also sets their tile iso; shown here, view only).
 *
 * ComposerApp owns the state and the views (ui/*), and implements the
 * ComposerContext they call back into.
 *
 * The configs of iso-config/asset-composer/ are listed in the left menu; the asset
 * configs read img/asset-gen/<dir> and export into img/asset-opti/<dir>.
 * Deep link: /asset-composer/#<config>/<group>.
 *
 * Layouts: each sheet is cut by its layout (model/layout.ts), the one the
 * Asset Manager gives the same sheet in img/asset-opti, else guessed from
 * its width; it is changed on a group (all its sheets) or on a file.
 *
 * The stage shows the active group. Selecting a cell selects its row: the
 * Row section links to its sheet in the Sheet Editor, where sheets are fixed.
 *
 * Saving: a content change (groups, rows, params) marks the config unsaved;
 * Save writes it, nothing else: the server's config pipeline (lib/server/config)
 * renders the PNG whose rows changed, and reports. View settings (zoom, shown group, guides) are
 * saved quietly on their own.
 */
import { FileHistories } from "../../../libs/web/history.ts";
import { mountUndo, typingKey } from "../../../libs/web/undoButtons.ts";
import {
  ASSET_DIRECTORY_PATH,
  ASSET_GEN_DIRECTORY_PATH,
  ASSET_CONFIG_URL,
} from "@iso-engine/config/paths.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import {
  isTyping,
  setStatusLine,
  warnBeforeUnload,
} from "../../../libs/web/dom.ts";
import { errorText, safeFileName } from "../../../libs/web/fsAccess.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import {
  CELL_H,
  RANGE,
  SAVE_DELAY_MS,
} from "@iso-engine/asset/composer/constants.ts";
import {
  normalizeTileIso,
  type TileIsoConf,
} from "@iso-engine/asset/tileIso/model.ts";
import {
  addGroup,
  EditError,
  showGroup,
} from "@iso-engine/asset/composer/groups.ts";
import {
  contentKey,
  createState,
  layoutTile,
  normalizeCell,
  parseConfig,
  reconcile,
  serialize,
  sheetOf,
} from "@iso-engine/asset/composer/config.ts";
import {
  inferLayout,
  isLayout,
  type Layout,
  layoutGeometry,
  layoutLabel,
  layoutOf,
  relayoutSheet,
  unitCount,
} from "@iso-engine/asset/composer/layout.ts";
import { SheetLibrary } from "./io/library.ts";
import {
  createSourceConfig,
  listServerConfigs,
  listSourceDirs,
  Workspace,
} from "./io/workspace.ts";
import {
  exportJobs,
  exportNames,
  isAnimGroup as isAnimGroupOf,
  renderGroupPng,
} from "./io/exporter.ts";
import { RowPainter } from "./render/rowPainter.ts";
import {
  configClient,
  describeReports,
  type RunReport,
} from "../../../libs/web/configClient.ts";
import { configKey } from "@iso-engine/config/relations.ts";
import { AnimTicker, loadAnimSettings } from "../../../libs/web/anim/animPreview.ts";
import {
  type ComposerContext,
  type Elements,
  getElements,
  type RenderOptions,
} from "./ui/context.ts";
import { GroupMenuView, type MenuData } from "./ui/groupList.ts";
import { StageView } from "./ui/stage.ts";
import { InspectorView } from "./ui/inspector.ts";
import { TileIsoSection } from "./ui/tileIsoSection.ts";
import { bindDragDrop } from "./ui/dragDrop.ts";
import type { CellRef, ComposerState, RowSel } from "./types.ts";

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

  private menuData: MenuData = { configs: [], sources: [] };
  private readonly groups = new GroupMenuView(this, () => this.menuData);
  private readonly stage = new StageView(this);
  private readonly inspector = new InspectorView(this);
  private readonly tileIso = new TileIsoSection(this);
  /** Quiet save of view settings, waiting for its debounce. */
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  /** Undo / redo of each open config, as its text. */
  private readonly histories = new FileHistories<string>();
  private refreshUndo = () => {};
  private dirty = false;
  /** Force all is running. */
  private forcing = false;
  /** contentKey() of the config as saved. */
  private savedKey = "";
  /** imgType of each sheet the Asset Manager configures, by src (relative to img/asset-opti). */
  private assetTypes = new Map<string, string>();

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
    this.bindHeader();
    bindDragDrop(this, this.stage);
    this.bindKeyboard();
    this.bindUndo();
    this.listenToPipeline();
    this.syncForm();
    this.render();
    warnBeforeUnload(() => this.dirty || this.saveTimer !== undefined);
    void Promise.all([this.refreshMenu(), this.loadAssetTypes()]).then(() =>
      this.restore(hash)
    );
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
    if (!this.workspace.server) return null;
    const path = [this.state.folder, this.state.inputPath].filter(Boolean).join(
      "/",
    ).replace(/\/+$/, "");
    const prefix = ASSET_GEN_DIRECTORY_PATH.replace(/\/+$/, "") + "/";
    const dir = path.startsWith(prefix) ? path.slice(prefix.length) : "";
    return dir && !dir.includes("/") ? dir : null;
  }

  isFixed(file: string): boolean {
    const dir = this.sourceDir();
    return !!dir &&
      !!this.menuData.sources.find((d) => d.dir === dir)?.fixed.includes(file);
  }

  tileFor(file: string, index: number): { conf: TileIsoConf; own: boolean } {
    const dir = this.sourceDir();
    const row = this.library.row(file, index);
    const band = row ? Math.floor((index * row.height) / CELL_H) : index;
    const stored = dir === null
      ? undefined
      : this.menuData.sources.find((d) => d.dir === dir)?.tiles?.[file]
        ?.[String(band)];
    const fallback = layoutTile(layoutOf(this.state, file));
    return stored
      ? { conf: normalizeTileIso(stored, fallback), own: true }
      : { conf: fallback, own: false };
  }

  isDirty(): boolean {
    return this.dirty;
  }

  /** The output folder, relative to the repository root when known. */
  private outputDir(): string {
    const root = this.workspace.server
      ? this.state.folder
      : this.workspace.name;
    return [root, this.state.outputPath].filter(Boolean).join("/");
  }

  exportPath(group: string): string {
    const name = exportNames(this.state).get(group) ??
      safeFileName(group, "group") + ".png";
    return [this.outputDir(), name].filter(Boolean).join("/");
  }

  isAnimGroup(group: string): boolean {
    return isAnimGroupOf(this.state, group);
  }

  /** The export of `group` relative to img/asset-opti (the Asset Manager's src); "" when outside it. */
  private assetSrc(group: string): string {
    const prefix = ASSET_DIRECTORY_PATH.replace(/\/+$/, "") + "/";
    const path = this.exportPath(group);
    return path.startsWith(prefix) ? path.slice(prefix.length) : "";
  }

  assetLayout(group: string): Layout | null {
    const type = this.assetTypes.get(this.assetSrc(group));
    return isLayout(type) ? type : null;
  }

  setGroupLayout(group: string, layout: Layout): void {
    const { state } = this;
    const rows = state.groups.find((g) => g.name === group)?.rows ?? [];
    const files = [...new Set(rows.map((r) => r.file))].filter((f) =>
      layoutOf(state, f) !== layout
    );
    if (!files.length) return;
    // Other groups holding rows of these sheets: their rows are cut again too.
    const others = state.groups
      .filter((g) =>
        g.name !== group && g.rows.some((r) => files.includes(r.file))
      )
      .map((g) => g.name);
    this.relayout(files, layout);
    this.status(
      `${group}: ${layoutLabel(layout)}. Cut again: ${files.join(", ")}` +
        (others.length ? `; their rows in ${others.join(", ")} follow.` : "."),
    );
  }

  /** Cuts `files` again with `layout` (rows keep their groups and places). */
  private relayout(files: string[], layout: Layout): void {
    const { state, library } = this;
    this.edit(() => {
      for (const file of files) {
        const sheet = library.sheets.get(file);
        if (sheet) {
          relayoutSheet(
            state,
            file,
            layout,
            unitCount(sheet.height, layout),
            () => normalizeCell(null),
          );
        }
      }
      library.cut((f) => layoutOf(state, f));
      this.clearSelection();
      return true;
    });
  }

  /** The Asset Manager configs: the layout of each sheet of img/asset-opti. */
  private async loadAssetTypes(): Promise<void> {
    try {
      const configs = await fetchJson<TypeAssetGroupConfig[]>(ASSET_CONFIG_URL);
      this.assetTypes = new Map(
        configs.map((
          c,
        ) => [c.src.replace(/^\.?\//, ""), c.imgType ?? "default"]),
      );
    } catch {
      this.assetTypes = new Map(); // no server API: layouts are guessed from the width
    }
  }

  openGroup(config: string, group: string): void {
    this.switchTo(config, group).catch((error) =>
      this.status(errorText(error), "error")
    );
  }

  createConfig(dir: string): void {
    (async () => {
      await createSourceConfig(dir);
      await this.refreshMenu();
      await this.switchTo(dir, null);
      this.status(
        `Created iso-config/asset-composer/${dir}.json: one group per sheet of ${ASSET_GEN_DIRECTORY_PATH}/${dir}.`,
      );
    })().catch((error) =>
      this.status(`Could not create ${dir}.json: ${errorText(error)}`, "error")
    );
  }

  render(options?: RenderOptions): void {
    // A row moved to another group (or gone) is no longer selected.
    const row = this.selectedRow;
    const active =
      this.state.groups.find((g) => g.name === this.state.activeGroup) ??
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
      this.workspace.writeConfig(this.configText()).catch((error) =>
        this.status(errorText(error), "error")
      );
    }, SAVE_DELAY_MS);
  }

  /** Writes a quiet save still waiting for its debounce now. */
  private async flushSave(): Promise<void> {
    if (this.saveTimer === undefined) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    await this.workspace.writeConfig(this.configText());
  }

  /**
   * Before leaving the open config: saves the view settings, and asks to
   * save unsaved changes. False: stay.
   */
  private async leave(to: string): Promise<boolean> {
    if (this.dirty) {
      if (
        !confirm(
          `${this.workspace.configName} has unsaved changes. Save them (and their PNG) before opening ${to}?`,
        )
      ) {
        return false;
      }
      return await this.saveAll();
    }
    await this.flushSave();
    return true;
  }

  private clearSelection(): void {
    this.selection = null;
    this.selectedRow = null;
  }

  status(message: string, kind?: "error"): void {
    setStatusLine(this.els.status, message, kind);
  }

  // ---------- form ----------

  private applyViewScale(): void {
    this.els.root.style.setProperty("--scale", String(this.state.imageScale));
  }

  /** State -> view and guide inputs. */
  private syncForm(): void {
    this.els.imageScale.value = String(this.state.imageScale);
    this.tileIso.sync();
    this.applyViewScale();
    this.inspector.sync();
  }

  private setDirty(dirty: boolean): void {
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
    const hash = server
      ? `#${encodeURIComponent(server)}/${
        encodeURIComponent(this.state.activeGroup)
      }`
      : "";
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
  private applyConfig(text: string | null): void {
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

  /**
   * Loads the PNGs of the input path, gives a layout to the sheets with none
   * yet, cuts them into rows and matches the rows to the groups. Returns the
   * sheets given a layout other than default.
   *
   * A sheet with no layout was cut in 224px rows of 4 cells (configs saved
   * before layouts): its rows are moved to the new layout, groups and cells kept.
   */
  private async scan(): Promise<string[]> {
    const { state, library } = this;
    const entries = await this.workspace.listSheets(state.inputPath);
    const failures = await library.load(entries);
    const relaid: string[] = [];
    for (const sheet of library.sheets.values()) {
      if (state.sheets[sheet.file]?.layout) continue;
      const layout = inferLayout(
        sheet.width,
        this.assetTypes.get(this.assetSrc(sheet.file)),
      );
      state.sheets[sheet.file] = {
        ...sheetOf(state, sheet.file),
        layout: "default",
      };
      const units = unitCount(sheet.height, layout);
      if (
        relayoutSheet(
          state,
          sheet.file,
          layout,
          units,
          () => normalizeCell(null),
        )
      ) {
        relaid.push(`${sheet.file} (${layout})`);
      }
    }
    const rows = library.cut((file) => layoutOf(state, file));
    reconcile(state, rows);
    const base = `${entries.length} PNG · ${rows.length} row${
      rows.length === 1 ? "" : "s"
    }`;
    if (failures.length) {
      this.status(`${base}. ${failures[0]}`, "error");
      return relaid;
    }
    // A wider sheet loses its right part, a partial last row is dropped.
    const odd = [...library.sheets.values()].filter((s) => {
      const unit = layoutGeometry(layoutOf(state, s.file));
      return s.width !== unit.width || s.height % unit.height !== 0;
    });
    this.status(
      odd.length
        ? `${base}. Not the size of their layout's rows, cut on export: ${
          odd.map((s) =>
            `${s.file} ${s.width}×${s.height} (${layoutOf(state, s.file)})`
          ).join(", ")
        }`
        : base,
    );
    return relaid;
  }

  /** Reads the config, then the sheets, of the current workspace. */
  private async boot(): Promise<void> {
    this.clearSelection();
    this.status(`Reading ${this.workspace.configName}…`);
    try {
      this.applyConfig(await this.workspace.readConfig());
    } catch (error) {
      this.status(
        `Could not read ${this.workspace.configName}: ${errorText(error)}`,
        "error",
      );
      this.applyConfig(null);
    }
    let relaid: string[] = [];
    try {
      relaid = await this.scan();
    } catch (error) {
      this.status(
        `Cannot read the sheets of "${this.state.inputPath || "."}": ${
          errorText(error)
        }`,
        "error",
      );
    }
    this.markSaved();
    this.setDirty(false);
    this.render({ resetScroll: true });
    // The state before the first edit.
    if (this.workspace.server) {
      this.histories.of(this.workspace.server, this.configText());
    }
    this.refreshUndo();
    if (relaid.length && this.workspace.writable) {
      // Write the layouts now: the rows on disk were 224px bands, not assets.
      await this.workspace.writeConfig(this.configText());
      this.status(
        `${this.workspace.configName}: rows of ${
          relaid.join(", ")
        } are now whole assets (their layout). Saved.`,
      );
    }
  }

  /** The current config and PNG are the saved ones (they match the folder). */
  private markSaved(): void {
    this.savedKey = this.contentKey();
  }

  private contentKey(): string {
    return contentKey(this.state, this.library.files());
  }

  /** Reads the configs and the folders of img/asset-gen again for the menu. */
  private async refreshMenu(): Promise<void> {
    const [configs, sources] = await Promise.all([
      listServerConfigs(),
      listSourceDirs(),
    ]);
    this.menuData = { configs, sources };
    this.els.btnForceAll.disabled = this.forcing || !configs.length;
    this.groups.render();
    this.inspector.sync();
    // The Sheet Editor's tile iso came with the sources.
    this.stage.repaint();
    this.tileIso.sync();
  }

  /**
   * Shows `group` (null: the config's own active group) of config `config`;
   * another config is saved, then opened.
   */
  private async switchTo(config: string, group: string | null): Promise<void> {
    if (!config || config === this.workspace.server) {
      if (group) {
        this.edit(() => showGroup(this.state, group), { resetScroll: true });
      }
      return;
    }
    if (!(await this.leave(`${config}.json`))) return;
    await this.workspace.useServer(config);
    await this.boot();
    if (group && showGroup(this.state, group)) {
      this.render({ resetScroll: true });
      this.save();
    }
    await this.refreshMenu();
    this.els.groupList.querySelector(".menu-item.is-active")?.scrollIntoView({
      block: "nearest",
    });
  }

  /**
   * Opens the deep-linked config (#<config>/<group>), else the one opened
   * last time, else the first one.
   */
  private async restore(hash: string): Promise<void> {
    const names = this.menuData.configs.map((c) => c.name);
    const slash = hash.indexOf("/");
    const linked = decodeURIComponent(slash < 0 ? hash : hash.slice(0, slash));
    if (linked && names.includes(linked)) {
      return await this.switchTo(
        linked,
        slash < 0 ? null : decodeURIComponent(hash.slice(slash + 1)) || null,
      );
    }
    const remembered = await this.workspace.remembered();
    const config = remembered && names.includes(remembered)
      ? remembered
      : names[0];
    if (config) return await this.switchTo(config, null);
    this.status(
      `No config in iso-config/asset-composer/. Create one from a folder of ${ASSET_GEN_DIRECTORY_PATH} in the menu.`,
    );
  }

  /** Reads the open config, its sheets and the menu again (asks first to drop unsaved changes). */
  private async reload(): Promise<void> {
    if (
      this.dirty &&
      !confirm(
        `${this.workspace.configName} has unsaved changes. Drop them and read it again?`,
      )
    ) return;
    // Only a quiet save of the view settings can be pending here: keep it.
    await this.flushSave();
    if (this.workspace.writable) await this.boot();
    await this.refreshMenu();
  }

  /** Loads in-memory files (debug API). */
  async loadFiles(files: Map<string, File>, name: string): Promise<void> {
    this.workspace.useFileMap(files, name);
    await this.scan();
    this.render({ resetScroll: true });
  }

  configText(): string {
    return JSON.stringify(serialize(this.state, this.library.files()), null, 2);
  }

  // ---------- save ----------

  async groupPng(name: string): Promise<Blob | null> {
    const job = exportJobs(this.state, this.library).find((j) =>
      j.name === name
    );
    return job
      ? await renderGroupPng(job.rows, this.state, this.library, this.painter)
      : null;
  }

  /** The store key of the open config ("asset-composer/<name>"). */
  private configKey(): string {
    return configKey("asset-composer", this.workspace.server ?? "");
  }

  /**
   * Saves the config, nothing else: the server's config pipeline renders the
   * PNG whose rows changed (all of them when `force`), removes the animations
   * no longer exported, then tells what reads them. Waits for it to report.
   * False when it failed.
   */
  private async saveAll(force = false): Promise<boolean> {
    if (!this.workspace.writable) return false;
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    const name = this.workspace.configName;
    try {
      this.els.btnSave.disabled = true;
      this.els.btnForce.disabled = true;
      this.status(`Saving ${name}…`);
      await this.workspace.writeConfig(this.configText());
      this.markSaved();
      this.setDirty(false);
      this.status(
        `Saved ${name}; ${
          force
            ? "rendering every PNG again"
            : "the pipeline renders what changed"
        }…`,
      );
      const reports = await configClient.build(this.configKey(), { force });
      this.status(
        `Saved ${name}: ${this.describeBuild(reports)}.`,
        this.buildFailed(reports) ? "error" : undefined,
      );
      return true;
    } catch (error) {
      this.status(`Save failed: ${errorText(error)}`, "error");
      return false;
    } finally {
      this.els.btnSave.disabled = !this.workspace.writable;
      this.els.btnForce.disabled = !this.workspace.writable;
    }
  }

  /** The files written for the open config, its issues and errors. */
  private describeBuild(reports: RunReport[]): string {
    const key = this.configKey();
    const files = reports.flatMap((r) => r.built[key] ?? []);
    const issues = reports.flatMap((r) => r.issues[key] ?? []);
    const errors = reports.flatMap((
      r,
    ) => (r.errors[key] ? [r.errors[key]] : []));
    const others = describeReports(reports);
    const parts = [
      files.length
        ? `${files.length} PNG written or removed (${
          files.map((f) => f.split("/").pop()).join(", ")
        })`
        : "no PNG changed",
    ];
    if (issues.length) parts.push(issues.join("; "));
    if (errors.length) parts.push(errors.join("; "));
    return `${parts.join(" · ")} [run: ${others}]`;
  }

  private buildFailed(reports: RunReport[]): boolean {
    const key = this.configKey();
    return reports.some((r) => r.errors[key] || r.issues[key]?.length);
  }

  /** Has the server render again every PNG of every config of iso-config/asset-composer/. */
  private async forceAll(): Promise<void> {
    const names = this.menuData.configs.map((c) => c.name);
    if (this.forcing || !names.length) return;
    if (
      !confirm(
        `Render again every PNG of ${names.length} configs (${
          names.join(", ")
        })?`,
      )
    ) return;
    if (!(await this.leave("Force all"))) return;
    this.forcing = true;
    this.els.btnForceAll.disabled = true;
    const failed: string[] = [];
    let files = 0;
    try {
      for (const [i, name] of names.entries()) {
        this.status(`Force all: ${name} (${i + 1}/${names.length})…`);
        const key = configKey("asset-composer", name);
        const reports = await configClient.build(key, { force: true });
        files += reports.reduce((n, r) => n + (r.built[key]?.length ?? 0), 0);
        if (reports.some((r) => r.errors[key])) failed.push(name);
      }
    } catch (error) {
      failed.push(errorText(error));
    } finally {
      this.forcing = false;
      await this.refreshMenu();
    }
    this.status(
      failed.length
        ? `Force all: failed for ${failed.join(", ")}.`
        : `Force all: ${names.length} configs rendered again, ${files} PNG written.`,
      failed.length ? "error" : undefined,
    );
  }

  /**
   * The pipeline's events: what the open config reads was rebuilt (its
   * sheets are read again), or another page changed it (read again); both
   * wait while this page has unsaved changes.
   */
  private listenToPipeline(): void {
    configClient.onSettled({ affecting: "asset-composer" }, (changes) => {
      const open = this.workspace.server;
      if (!open || this.forcing) return;
      const mine = changes.filter((c) =>
        c.kind === "resync" ||
        (c.domain === "asset-composer" && c.name === open &&
          (c.kind === "put" || c.kind === "delete")) ||
        (c.domain === "asset-sheet-editor" && c.kind === "build" &&
          !!c.files?.length && c.name === this.sourceDir())
      );
      if (!mine.length) return;
      if (this.dirty) {
        this.status(
          `${this.workspace.configName} or its sheets changed elsewhere: Reload to see it (drops the unsaved changes).`,
          "error",
        );
        return;
      }
      void this.flushSave().then(() => this.boot()).then(() =>
        this.status(
          `${this.workspace.configName}: read again (changed elsewhere).`,
        )
      );
    }, { others: true });
    configClient.on({ domain: "asset-composer" }, (c) => {
      if (c.name !== this.workspace.server || c.kind !== "error") return;
      this.status(`${this.workspace.configName}: ${c.error}`, "error");
    });
  }

  // ---------- bindings ----------

  private bindHeader(): void {
    const { els, state } = this;
    // Links to another app: save first, then follow the link.
    const saveFirst = (link: HTMLAnchorElement, app: string) =>
      link.addEventListener("click", (event) => {
        if (!this.dirty && this.saveTimer === undefined) return;
        event.preventDefault();
        this.leave(app).then(
          (go) => go && location.assign(link.href),
          (error) => this.status(errorText(error), "error"),
        );
      });
    saveFirst(els.groupLink, "the Asset Manager");
    saveFirst(els.rowLink, "the Sheet Editor");
    els.btnReload.addEventListener(
      "click",
      () =>
        void this.reload().catch((error) =>
          this.status(errorText(error), "error")
        ),
    );
    els.btnSave.addEventListener("click", () => void this.saveAll());
    els.btnForce.addEventListener("click", () => void this.saveAll(true));
    els.btnForceAll.addEventListener("click", () => void this.forceAll());
    els.imageScale.addEventListener("input", () => {
      const scale = Number(els.imageScale.value);
      if (!(scale > 0)) return;
      this.state.imageScale = clampNum(
        scale,
        RANGE.imageScale,
        state.imageScale,
      );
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

  /** Ctrl/Cmd+S saves. Left / right arrows select the previous / next cell. */
  private bindUndo(): void {
    const step = (way: "undo" | "redo") => {
      const name = this.workspace.server;
      const text = name ? this.histories.step(name, way) : null;
      if (text === null) return;
      this.applyConfig(text);
      this.clearSelection();
      this.render();
      this.save();
    };
    this.refreshUndo = mountUndo({
      before: this.els.btnReload,
      undo: () => step("undo"),
      redo: () => step("redo"),
      canUndo: () => this.histories.can(this.workspace.server ?? "", "undo"),
      canRedo: () => this.histories.can(this.workspace.server ?? "", "redo"),
      seal: () => this.histories.seal(this.workspace.server ?? ""),
    });
  }

  private bindKeyboard(): void {
    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void this.saveAll();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (event.key === "Enter" && target?.dataset?.rename !== undefined) {
        target.blur();
      }
      if (isTyping() || !this.selection) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      this.stage.stepSelection(event.key === "ArrowLeft" ? -1 : 1);
      event.preventDefault();
    });
  }
}
