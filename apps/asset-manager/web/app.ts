/// <reference lib="dom" />
/**
 * Asset Manager: lists the PNG sheets of the asset folder, shows which ones
 * the configs (iso-config/asset-manager/<group>.json) use, and edits those configs:
 * which rows are assets, their labels (or default names), the layout and
 * directions. Each config is saved on its own file.
 *
 * AssetManagerApp owns the state and the views (ui/*), and implements the
 * AppContext they call back into.
 */
import { mountUndo, typingKey } from "../../../libs/web/undoButtons.ts";
import { EntryHistories } from "./undo.ts";
import {
  byId,
  isTyping,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import { AnimTicker, loadAnimSettings } from "../../../libs/web/anim/animPreview.ts";
import { VIEW_SCALE as SCALE } from "../../../libs/web/asset/sheetRows.ts";
import {
  deleteConfig,
  fetchComposerConfigs,
  fetchState,
  fetchUsage,
  putConfig,
  renameLabelInBuildings,
  SheetCache,
} from "./api.ts";
import { describeUses } from "@iso-engine/generator/building/assets/usage.ts";
import {
  type ConfigChange,
  configClient,
} from "../../../libs/web/configClient.ts";
import {
  entryFromFile,
  isDirty,
  markSaved,
  newConfig,
  revert,
  sheetItems,
} from "@iso-engine/asset/manager/model.ts";
import type { AppContext, AppState, RenderOptions } from "./ui/context.ts";
import { SheetListView } from "./ui/sheetList.ts";
import { SheetView } from "./ui/sheetView.ts";
import { InspectorView } from "./ui/inspector.ts";
import { SaveFilterView } from "./ui/saveFilter.ts";
import type { ConfEntry, SheetFilter, SheetItem } from "./types.ts";

const STORE_KEY = "asset-manager";

export class AssetManagerApp implements AppContext {
  readonly sheets = new SheetCache();
  readonly state: AppState = {
    imageDir: "",
    confDir: "",
    images: [],
    entries: [],
    selected: null,
    entryIndex: 0,
    filter: "all",
    search: "",
    scale: 0.5,
    composer: [],
    anim: loadAnimSettings(),
    usage: {},
    save: null,
  };
  /** Labels renamed in an entry, to rename in the buildings too once it is saved (from -> to, chains folded). */
  private readonly renames = new Map<ConfEntry, Map<string, string>>();
  private readonly histories = new EntryHistories(this.renames);
  private refreshUndo = () => {};
  /** The label a deep link asked for, shown once its sheet is loaded. */
  private asked = "";
  readonly ticker = new AnimTicker(this.state.anim);

  private readonly list = new SheetListView(this);
  private readonly view = new SheetView(this);
  private readonly inspector = new InspectorView(this);
  private cachedItems: SheetItem[] | null = null;
  private readonly saveFilter = new SaveFilterView(this);

  start(): void {
    this.restoreUi();
    // Deep link: /asset-manager/#environement/NatureTree.png selects that sheet; "@<label>" after it, that row.
    const [hash, label] = decodeURIComponent(location.hash.slice(1)).split("@");
    if (hash) this.state.selected = hash;
    this.asked = label ?? "";
    this.bindHeader();
    this.bindUndo();
    warnBeforeUnload(() => this.state.entries.some(isDirty));
    // Config store: the Row Composer's configs and the asset configs changed elsewhere (another app or tab, a hand edit).
    configClient.onSettled(
      { affecting: "asset-manager" },
      (changes) => this.onConfigChanges(changes),
      { others: true },
    );
    // The buildings that draw the labels ("Used by"): read again when a building changes, here or elsewhere.
    configClient.onSettled({ domain: ["asset-building-kit", "building-config"] }, () => void this.loadUsage());
    void this.load();
  }

  /** Reads everything again, unless a config has unsaved changes: then only says so. */
  private onConfigChanges(changes: ConfigChange[]): void {
    const what = [
      ...new Set(
        changes.map((
          c,
        ) => (c.kind === "resync" ? "server" : `${c.domain}/${c.name}`)),
      ),
    ].join(", ");
    if (this.state.entries.some(isDirty)) {
      this.setStatus(
        `Changed elsewhere (${what}): reload to see it (unsaved changes here)`,
        "error",
      );
    } else {void this.load().then(() =>
        this.setStatus(`Read again: ${what} changed`)
      );}
  }

  /** Reads the sheets and configs from the server (drops unsaved changes). */
  async load(): Promise<void> {
    this.setStatus("Loading…");
    try {
      const [server, composer, usage] = await Promise.all([
        fetchState(),
        fetchComposerConfigs(),
        fetchUsage(),
      ]);
      this.state.composer = composer;
      this.state.usage = usage;
      this.renames.clear();
      this.histories.clear();
      this.sheets.clear();
      Object.assign(this.state, {
        imageDir: server.imageDir,
        confDir: server.confDir,
        images: server.images,
        entries: server.configs.map((c) => entryFromFile(c.name, c.config)),
      });
      byId("brandHint").textContent =
        `Sheets of ${server.imageDir}/, one config per sheet in ${server.confDir}/.`;
      byId("confDirHint").textContent = `${server.confDir}/`;
      this.render({ rows: true });
      void this.saveFilter.load();
      const row = this.currentEntry()?.config.images.find((x) => x.label === this.asked)?.row;
      if (this.asked && row !== undefined) this.view.reveal(row);
      this.asked = "";
      this.setStatus(
        `${server.images.length} sheets, ${server.configs.length} configs.`,
      );
    } catch (error) {
      this.setStatus(`Could not load: ${(error as Error).message}`, "error");
    }
  }

  /** Reads the building uses of the labels again. */
  private async loadUsage(): Promise<void> {
    this.state.usage = await fetchUsage();
    this.render();
  }

  // ---------- AppContext ----------

  confirmRename(entry: ConfEntry, from: string, to: string): boolean {
    const uses = this.state.usage[from] ?? [];
    const pending = this.renames.get(entry);
    // A label renamed again before the save: the buildings still hold its first name.
    const first = [...(pending ?? [])].find(([, t]) => t === from)?.[0] ?? from;
    const users = this.state.usage[first] ?? uses;
    if (!users.length || !to) return true;
    const follow = confirm(
      `"${first}" is drawn ${users.length} time${users.length > 1 ? "s" : ""}: ${describeUses(users)}.\n\n` +
        `OK: rename it in the building kits too (when you save this config).\nCancel: rename it here only (the kits will get an issue).`,
    );
    const map = pending ?? new Map<string, string>();
    if (follow) {
      if (first === to) map.delete(first);
      else map.set(first, to);
    } else map.delete(first);
    if (map.size) this.renames.set(entry, map);
    else this.renames.delete(entry);
    return true;
  }

  confirmDrop(labels: string[], what: string): boolean {
    const uses = labels.flatMap((l) => this.state.usage[l] ?? []);
    if (!uses.length) return true;
    return confirm(
      `${what}: building kits draw ${labels.length > 1 ? "these assets" : `"${labels[0]}"`}: ${describeUses(uses)}.\n` +
        `They will get an issue until the label comes back. Go on?`,
    );
  }

  items(): SheetItem[] {
    return this.cachedItems ??= sheetItems(
      this.state.images,
      this.state.entries,
    );
  }

  selectedItem(): SheetItem | undefined {
    return this.items().find((i) => i.path === this.state.selected);
  }

  currentEntry(): ConfEntry | undefined {
    const entries = this.selectedItem()?.entries ?? [];
    return entries[Math.min(this.state.entryIndex, entries.length - 1)];
  }

  select(path: string): void {
    if (path === this.state.selected) return;
    this.state.selected = path;
    this.state.entryIndex = 0;
    history.replaceState(
      null,
      "",
      `#${encodeURIComponent(path).replace(/%2F/g, "/")}`,
    );
    this.saveUi();
    this.render();
    byId("rows").scrollTop = 0;
  }

  edit(
    change: (entry: ConfEntry) => boolean | number,
    options?: RenderOptions,
  ): void {
    const entry = this.currentEntry();
    if (!entry) return;
    this.histories.of(entry);
    if (!change(entry)) return;
    this.histories.commit(entry, typingKey());
    this.render(options);
  }

  render(options?: RenderOptions): void {
    this.cachedItems = null;
    this.list.render();
    this.view.render(options?.rows);
    this.inspector.render();
    const dirty = this.state.entries.filter(isDirty).length;
    const saveAll = byId<HTMLButtonElement>("btnSaveAll");
    saveAll.disabled = !dirty;
    saveAll.textContent = dirty ? `Save all (${dirty})` : "Save all";
    const entry = this.currentEntry();
    // Config section: the sheet on show, with a dot when its config is unsaved.
    const item = this.selectedItem();
    byId("configName").textContent = item
      ? `${item.path}${entry && isDirty(entry) ? " ●" : ""}`
      : "No sheet";
    byId("configName").title = item?.path ?? "";
    byId<HTMLButtonElement>("btnSave").disabled = !entry || !isDirty(entry);
    byId<HTMLButtonElement>("btnRevert").disabled = !entry || !isDirty(entry) ||
      entry.file === null;
    this.refreshUndo();
  }

  createConfig(): void {
    const item = this.selectedItem();
    if (!item) return;
    const entry: ConfEntry = {
      file: null,
      config: newConfig(item.path, this.state.entries),
      saved: "",
    };
    this.state.entries.push(entry);
    this.state.entryIndex = item.entries.length;
    this.render({ rows: true });
    this.setStatus(
      `New config "${entry.config.group}": tick the rows to use, then save.`,
    );
  }

  async saveEntry(entry: ConfEntry): Promise<void> {
    const name = entry.config.group;
    try {
      // A new or renamed group must not overwrite another file.
      await putConfig(entry.config, entry.file !== name);
      if (entry.file && entry.file !== name) await deleteConfig(entry.file);
      markSaved(entry);
      const renames = [...(this.renames.get(entry) ?? [])];
      this.renames.delete(entry);
      const changed: string[] = [];
      for (const [from, to] of renames) {
        const r = await renameLabelInBuildings(from, to);
        changed.push(...r.changed.map((b) => `${b.name} (${b.count})`));
      }
      this.setStatus(
        `Saved ${this.state.confDir}/${name}.json` +
          (changed.length ? `; renamed in: ${changed.join(", ")}` : ""),
      );
    } catch (error) {
      this.setStatus(`${name}: ${(error as Error).message}`, "error");
    }
    this.render();
  }

  async saveAll(): Promise<void> {
    const dirty = this.state.entries.filter(isDirty);
    for (const entry of dirty) await this.saveEntry(entry);
    const left = this.state.entries.filter(isDirty).length;
    if (!left) {
      this.setStatus(
        `Saved ${dirty.length} config${dirty.length === 1 ? "" : "s"}.`,
      );
    }
  }

  async deleteEntry(entry: ConfEntry): Promise<void> {
    try {
      if (entry.file) await deleteConfig(entry.file);
      this.state.entries.splice(this.state.entries.indexOf(entry), 1);
      this.state.entryIndex = 0;
      this.setStatus(
        entry.file
          ? `Deleted ${this.state.confDir}/${entry.file}.json`
          : "Config discarded.",
      );
    } catch (error) {
      this.setStatus(
        `${entry.config.group}: ${(error as Error).message}`,
        "error",
      );
    }
    this.render({ rows: true });
  }

  setStatus(message: string, kind?: "error"): void {
    setStatusLine(byId("status"), message, kind);
  }

  // ---------- header & keys ----------

  private bindUndo(): void {
    const step = (way: "undo" | "redo") => {
      const entry = this.currentEntry();
      if (entry && this.histories.step(entry, way)) this.render({ rows: true });
    };
    const can = (way: "canUndo" | "canRedo") => {
      const entry = this.currentEntry();
      return !!entry && this.histories.of(entry)[way];
    };
    this.refreshUndo = mountUndo({
      before: byId("btnRevert"),
      undo: () => step("undo"),
      redo: () => step("redo"),
      canUndo: () => can("canUndo"),
      canRedo: () => can("canRedo"),
      seal: () => {
        const entry = this.currentEntry();
        if (entry) this.histories.of(entry).seal();
      },
    });
  }

  private bindHeader(): void {
    const scale = byId<HTMLInputElement>("viewScale");
    const search = byId<HTMLInputElement>("search");
    const filter = byId<HTMLSelectElement>("filter");
    scale.value = String(this.state.scale);
    search.value = this.state.search;
    filter.value = this.state.filter;
    this.applyScale();

    scale.addEventListener("change", () => {
      this.state.scale = clampNum(
        Number(scale.value),
        { ...SCALE },
        this.state.scale,
      );
      scale.value = String(this.state.scale);
      this.applyScale();
      this.saveUi();
      this.render({ rows: true });
    });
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
        this.state.entries.some(isDirty) &&
        !confirm("Drop the changes not saved?")
      ) return;
      void this.load();
    });
    byId("btnSaveAll").addEventListener("click", () => void this.saveAll());
    byId("btnSave").addEventListener("click", () => {
      const entry = this.currentEntry();
      if (entry && isDirty(entry)) void this.saveEntry(entry);
    });
    byId("btnRevert").addEventListener(
      "click",
      () =>
        this.edit((e) => {
          this.renames.delete(e);
          return revert(e);
        }, { rows: true }),
    );

    window.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        // Commit the field being typed in first (its change event).
        (document.activeElement as HTMLElement | null)?.blur();
        const entry = this.currentEntry();
        if (entry && isDirty(entry)) void this.saveEntry(entry);
      } else if (
        !isTyping() && (event.key === "ArrowDown" || event.key === "ArrowUp")
      ) {
        this.step(event.key === "ArrowDown" ? 1 : -1);
        event.preventDefault();
      }
    });
  }

  /** Selects the next / previous sheet of the list. */
  private step(delta: number): void {
    const paths = [
      ...document.querySelectorAll<HTMLElement>("#sheetList [data-path]"),
    ].map((el) => el.dataset.path!);
    if (!paths.length) return;
    const i = paths.indexOf(this.state.selected ?? "");
    const next =
      paths[Math.max(0, Math.min(paths.length - 1, i < 0 ? 0 : i + delta))];
    this.select(next);
    document.querySelector(`#sheetList [data-path="${CSS.escape(next)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  private applyScale(): void {
    byId("assetManager").style.setProperty("--scale", String(this.state.scale));
  }

  // ---------- UI state (localStorage) ----------

  private saveUi(): void {
    const { selected, filter, scale } = this.state;
    writeLocal(STORE_KEY, { selected, filter, scale });
  }

  private restoreUi(): void {
    const saved = readLocal(STORE_KEY);
    if (typeof saved.selected === "string") {
      this.state.selected = saved.selected;
    }
    if (typeof saved.filter === "string") {
      this.state.filter = saved.filter as SheetFilter;
    }
    if (typeof saved.scale === "number") {
      this.state.scale = clampNum(saved.scale, { ...SCALE }, 0.5);
    }
  }
}
