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
import {
  byId,
  isTyping,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import { AnimTicker, loadAnimSettings } from "../../../libs/web/animPreview.ts";
import {
  deleteConfig,
  fetchComposerConfigs,
  fetchState,
  putConfig,
  SheetCache,
} from "./api.ts";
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
import type { ConfEntry, SheetFilter, SheetItem } from "./types.ts";

const SCALE = { min: 0.1, max: 2 };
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
  };
  readonly ticker = new AnimTicker(this.state.anim);

  private readonly list = new SheetListView(this);
  private readonly view = new SheetView(this);
  private readonly inspector = new InspectorView(this);
  private cachedItems: SheetItem[] | null = null;

  start(): void {
    this.restoreUi();
    // Deep link: /asset-manager/#environement/NatureTree.png selects that sheet.
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash) this.state.selected = hash;
    this.bindHeader();
    warnBeforeUnload(() => this.state.entries.some(isDirty));
    // Config store: the Row Composer's configs and the asset configs changed elsewhere (another app or tab, a hand edit).
    configClient.onSettled(
      { affecting: "asset-manager" },
      (changes) => this.onConfigChanges(changes),
      { others: true },
    );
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
      const [server, composer] = await Promise.all([
        fetchState(),
        fetchComposerConfigs(),
      ]);
      this.state.composer = composer;
      this.sheets.clear();
      Object.assign(this.state, {
        imageDir: server.imageDir,
        confDir: server.confDir,
        images: server.images,
        entries: server.configs.map((c) => entryFromFile(c.name, c.config)),
      });
      byId("brandHint").textContent =
        `Sheets of ${server.imageDir}/, one config per sheet in ${server.confDir}/.`;
      this.render({ rows: true });
      this.setStatus(
        `${server.images.length} sheets, ${server.configs.length} configs.`,
      );
    } catch (error) {
      this.setStatus(`Could not load: ${(error as Error).message}`, "error");
    }
  }

  // ---------- AppContext ----------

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
    if (entry && change(entry)) this.render(options);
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
    byId<HTMLButtonElement>("btnSave").disabled = !entry || !isDirty(entry);
    byId<HTMLButtonElement>("btnRevert").disabled = !entry || !isDirty(entry) ||
      entry.file === null;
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
      this.setStatus(`Saved ${this.state.confDir}/${name}.json`);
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
      () => this.edit((e) => revert(e), { rows: true }),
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
