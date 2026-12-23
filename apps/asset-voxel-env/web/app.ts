/// <reference lib="dom" />
/**
 * Voxel Environment app: state, loading, saving, keyboard shortcuts.
 *
 * It edits two kinds of configs (iso-config/asset-voxel-env/): models (the
 * recipes) and sheets (rows: label, model, seed, overrides, off). The menu shows
 * one tree: kind, archetype, model, the model's sheets (its rows). The selection
 * is a model, or one of its sheets: the same fields then edit that sheet only. Saving
 * writes the configs through the config store, nothing else: the sheet PNG
 * is the pipeline's job (STORY step 6).
 */
import { mountUndo, typingKey } from "../../../libs/web/undoButtons.ts";
import { ConfHistory } from "./undo.ts";
import {
  byId,
  isTyping,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { errorText } from "@iso-engine/core/path.ts";
import {
  checkModel,
  checkSheet,
  formatModel,
  formatSheet,
} from "@iso-engine/asset/voxelEnv/conf.ts";
import { ARCHETYPES } from "@iso-engine/asset/voxelEnv/archetypes.ts";
import { deleteConfig, exportSheets, fetchState, saveConfig } from "./api.ts";
import { Sidebar } from "./ui/sidebar.ts";
import { SheetExports } from "./exports.ts";
import { Stage } from "./ui/stage.ts";
import { Inspector } from "./ui/inspector.ts";
import { type CodeSheet, codeKinds, gamesOf } from "./games.ts";
import { CodeSheetView } from "./ui/codeSheet.ts";
import { GameFilter } from "../../../libs/web/gameFilter.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import type { GameId } from "@iso-engine/registry/games.ts";
import type {
  ModelConf,
  ModelEntry,
  OldAsset,
  ParamTree,
  Prefs,
  Selection,
  SheetEntry,
  SheetRow,
} from "./types.ts";
import { ENV_KINDS, kindOf } from "./types.ts";

const PREFS_KEY = "asset-voxel-env";
const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;

export class VoxelEnvApp {
  models = new Map<string, ModelEntry>();
  sheets = new Map<string, SheetEntry>();
  old: Record<string, OldAsset> = {};
  /** Which game draws what, and the game chosen (it filters the list). */
  private use: Pick<GameUse, "plants" | "nature"> = { plants: {}, nature: [] };
  readonly filter = new GameFilter(() => this.gameChanged());
  private readonly history = new ConfHistory();
  private refreshUndo = () => {};
  sel: Selection | null = null;
  prefs: Prefs = { zoom: 1, grid: true, old: true, seeds: {} };

  private status = byId("status");
  private sidebar!: Sidebar;
  readonly exports = new SheetExports(this);
  private stage!: Stage;
  private code = new CodeSheetView();
  private inspector!: Inspector;

  start(): void {
    byId("games").append(this.filter.el);
    const saved = readLocal(PREFS_KEY) as Partial<Prefs>;
    this.prefs = { ...this.prefs, ...saved, seeds: { ...(saved.seeds ?? {}) } };
    this.sidebar = new Sidebar(byId("modelList"), {
      select: (s) => this.select(s),
      app: this,
    });
    this.stage = new Stage(this, (seed) => this.setSeed(seed));
    this.inspector = new Inspector(byId("inspector"), this);

    const zoom = byId<HTMLInputElement>("viewZoom"),
      grid = byId<HTMLInputElement>("showGrid"),
      old = byId<HTMLInputElement>("showOld");
    zoom.value = String(this.prefs.zoom),
      grid.checked = this.prefs.grid,
      old.checked = this.prefs.old;
    zoom.addEventListener(
      "change",
      () =>
        this.setPref({
          zoom: Math.max(1, Math.min(4, Math.round(+zoom.value) || 1)),
        }),
    );
    grid.addEventListener("change", () => this.setPref({ grid: grid.checked }));
    old.addEventListener("change", () => this.setPref({ old: old.checked }));
    const solid = byId<HTMLInputElement>("show3d");
    solid.checked = this.prefs.view3d !== false;
    solid.addEventListener("change", () => this.setPref({ view3d: solid.checked }));
    byId("btnReload").addEventListener("click", () => this.reload());
    byId("btnRevert").addEventListener("click", () => this.revert());
    const step = (way: "undo" | "redo") => {
      if (this.history.step(this.models, this.sheets, way)) this.select(this.validSel(this.sel) ?? this.firstSel(), true);
    };
    this.refreshUndo = mountUndo({
      before: byId("btnRevert"),
      undo: () => step("undo"),
      redo: () => step("redo"),
      canUndo: () => this.history.canUndo,
      canRedo: () => this.history.canRedo,
      seal: () => this.history.seal(),
    });
    byId("btnSave").addEventListener("click", () => this.save());
    byId("btnSaveAll").addEventListener("click", () => this.saveAll());
    byId("btnAddSheet").addEventListener("click", () => this.addSheet());
    byId("btnDuplicate").addEventListener("click", () => this.duplicateModel());
    byId("btnDelete").addEventListener("click", () => this.deleteModel());
    byId("seedPrev").addEventListener(
      "click",
      () => this.setSeed(this.seed() - 16),
    );
    byId("seedNext").addEventListener(
      "click",
      () => this.setSeed(this.seed() + 16),
    );

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        this.save();
      } else if (
        !isTyping() && (e.key === "ArrowDown" || e.key === "ArrowUp")
      ) {
        e.preventDefault();
        this.step(e.key === "ArrowDown" ? 1 : -1);
      }
    });
    globalThis.addEventListener("hashchange", () => {
      const s = this.fromHash();
      if (s) this.select(s);
    });
    warnBeforeUnload(() => this.anyDirty());

    // A model or sheet changed elsewhere (another page, a hand edit): read it again, unless it has unsaved changes here.
    configClient.onSettled({ affecting: "asset-voxel-env" }, (changes) => {
      if (changes.some((c) => c.kind === "resync")) return this.reload(true);
      const touched = changes.filter((c) =>
        (c.kind === "put" || c.kind === "delete") &&
        (c.domain === "asset-voxel-model" || c.domain === "asset-voxel-env")
      );
      if (touched.length) this.reload(true);
    }, { others: true });

    this.reload();
  }

  // ---------- loading ----------

  /** Reads every config; `keepEdits`: configs with unsaved changes are kept as they are. */
  async reload(keepEdits = false): Promise<void> {
    try {
      const [state, use] = await Promise.all([
        fetchState(),
        // the editor works without it
        fetchJson<GameUse>("./api/games", { cache: "no-store" }).catch(() => this.use),
      ]);
      this.use = use;
      const kept: string[] = [];
      const models = new Map<string, ModelEntry>(),
        sheets = new Map<string, SheetEntry>();
      for (const [name, text] of Object.entries(state.models)) {
        const cur = this.models.get(name);
        if (keepEdits && cur && this.modelDirty(name)) {
          (models.set(name, cur), kept.push(name));
        } else models.set(name, parseModel(text));
      }
      for (const [name, text] of Object.entries(state.sheets)) {
        const cur = this.sheets.get(name);
        if (keepEdits && cur && this.sheetDirty(name)) {
          (sheets.set(name, cur), kept.push(name));
        } else sheets.set(name, parseSheet(text));
      }
      this.models = models, this.sheets = sheets, this.old = state.old;
      const bad = [...models].filter(([, e]) => e.problems.length).map((
        [n, e],
      ) => `${n}: ${e.problems[0]}`)
        .concat(
          [...sheets].filter(([, e]) => e.problems.length).map(([n, e]) =>
            `${n}: ${e.problems[0]}`
          ),
        );
      const sel = this.validSel(this.sel) ?? this.validSel(this.fromHash()) ??
        this.validSel(this.prefs.sel ?? null) ?? this.firstSel();
      this.select(sel, true);
      if (!this.shownItems().some((s) => same(s, sel))) this.gameChanged();
      void this.exports.refreshMarks().then(() => this.sidebar.render()).catch(() => {});
      if (bad.length) {
        setStatusLine(
          this.status,
          `Invalid configs: ${bad.join(" | ")}`,
          "error",
        );
      } else if (kept.length) {
        setStatusLine(
          this.status,
          `Changed elsewhere, kept your unsaved edits: ${kept.join(", ")}`,
          "error",
        );
      } else {setStatusLine(
          this.status,
          `${models.size} models, ${sheets.size} sheets.`,
        );}
    } catch (e) {
      setStatusLine(this.status, `Load failed: ${errorText(e)}`, "error");
    }
  }

  // ---------- selection ----------

  private validSel(s: Selection | null): Selection | null {
    if (!s) return null;
    if (s.kind === "model") return this.models.has(s.model) ? s : null;
    if (s.kind === "code") return this.use.nature.includes(s.group) ? s : null;
    const sh = this.sheets.get(s.sheet);
    return sh && s.row >= 0 && s.row < sh.conf.rows.length ? s : null;
  }

  private firstSel(): Selection | null {
    const [sheet, e] = [...this.sheets][0] ?? [];
    if (sheet && e.conf.rows.length) return { kind: "row", sheet, row: 0 };
    const model = [...this.models.keys()][0];
    return model ? { kind: "model", model } : null;
  }

  private fromHash(): Selection | null {
    const [kind, a, b] = decodeURIComponent(location.hash.slice(1)).split("/");
    if (kind === "model" && a) return { kind: "model", model: a };
    if (kind === "code" && a) return this.validSel({ kind: "code", group: a });
    if (kind === "sheet" && a) {
      const sh = this.sheets.get(a);
      const i = sh
        ? Math.max(0, sh.conf.rows.findIndex((r) => r.label === b))
        : 0;
      return { kind: "row", sheet: a, row: i };
    }
    return null;
  }

  select(sel: Selection | null, force = false): void {
    const unchanged = same(sel, this.sel);
    this.sel = sel;
    this.prefs.sel = sel ?? undefined;
    writeLocal(PREFS_KEY, this.prefs);
    const hash = !sel
      ? ""
      : sel.kind === "model"
      ? `#model/${sel.model}`
      : sel.kind === "code"
      ? `#code/${sel.group}`
      : `#sheet/${sel.sheet}/${this.row()?.label ?? ""}`;
    if (location.hash !== hash) {
      history.replaceState(null, "", hash || location.pathname + location.search);
    }
    this.sidebar.render();
    if (!unchanged || force) this.inspector.render();
    this.refreshView();
  }

  games(row: SheetRow): GameId[] {
    return gamesOf(this.use, row);
  }

  /** What Iso game 2 draws by code, when the game chosen shows it. */
  codeKinds(): { kind: string; sheets: CodeSheet[] }[] {
    return this.filter.shows(["game-iso2"]) ? codeKinds(this.use) : [];
  }

  /** The sheets of a model that the game chosen draws. */
  shownRows(model: string): ReturnType<VoxelEnvApp["rowsOf"]> {
    return this.rowsOf(model).filter(({ row }) => this.filter.shows(this.games(row)));
  }

  /** The numbers of the selector: every sheet once. */
  countGames(): void {
    this.filter.count([
      ...[...this.sheets.values()].flatMap((e) => e.conf.rows).map((r) => this.games(r)),
      ...this.use.nature.map((): GameId[] => ["game-iso2"]),
    ]);
  }

  private gameChanged(): void {
    const items = this.shownItems();
    if (this.filter.choice !== "all" && !items.some((s) => same(s, this.sel))) {
      const first = items.find((s) => s.kind !== "model");
      if (first) return this.select(first);
    }
    this.sidebar.render();
  }

  /** The sheets of a model: the rows that draw it, in every sheet file. */
  rowsOf(model: string): { sheet: string; index: number; row: SheetRow }[] {
    return [...this.sheets].flatMap(([sheet, e]) =>
      e.conf.rows.map((row, index) => ({ sheet, index, row }))
        .filter((r) => r.row.model === model)
    );
  }

  /** The side menu: kinds, their archetypes, their models. Empty ones left out. */
  tree(): { kind: string; archetypes: { name: string; models: string[] }[] }[] {
    return ENV_KINDS.map(([kind]) => ({
      kind,
      archetypes: this.archetypes().filter((a) => kindOf(a) === kind).map((
        name,
      ) => ({
        name,
        models: [...this.models].filter(([n, e]) =>
          e.conf.archetype === name && (this.filter.choice === "all" || this.shownRows(n).length)
        ).map(([n]) => n),
      })).filter((a) => a.models.length),
    })).filter((k) => k.archetypes.length);
  }

  /** The items of the side menu, in order (a model, then its sheets; then what is code). */
  private shownItems(): Selection[] {
    return [
      ...this.tree().flatMap((k) => k.archetypes).flatMap((a) => a.models)
        .flatMap((model): Selection[] => [
          { kind: "model", model },
          ...this.shownRows(model).map(({ sheet, index }): Selection => ({
            kind: "row",
            sheet,
            row: index,
          })),
        ]),
      ...this.codeKinds().flatMap((k) => k.sheets).map(({ group }): Selection => ({ kind: "code", group })),
    ];
  }

  /** Arrow keys: the next or previous item of the side menu. */
  private step(d: number): void {
    const items = this.shownItems(), i = items.findIndex((s) => same(s, this.sel));
    const next = items[Math.max(0, Math.min(items.length - 1, i + d))];
    if (next) this.select(next);
  }

  /** The row selected (null for a model alone). */
  row(): SheetRow | null {
    const s = this.sel;
    return s?.kind === "row"
      ? this.sheets.get(s.sheet)?.conf.rows[s.row] ?? null
      : null;
  }

  /** The model shown: the selected one, or the selected row's. */
  modelName(): string | null {
    const s = this.sel;
    return !s ? null : s.kind === "model" ? s.model : this.row()?.model ?? null;
  }

  model(): ModelConf | null {
    const n = this.modelName();
    return n ? this.models.get(n)?.conf ?? null : null;
  }

  /** The seed shown: the row's, or the one remembered for the model. */
  seed(): number {
    const r = this.row();
    if (r) return r.seed;
    const n = this.modelName();
    return n ? this.prefs.seeds[n] ?? 1 : 1;
  }

  // ---------- edits ----------

  editModel(fn: (c: ModelConf) => ModelConf): void {
    const n = this.modelName(), e = n ? this.models.get(n) : null;
    if (!n || !e) return;
    const before = e.conf.archetype;
    e.conf = fn(structuredClone(e.conf));
    if (e.conf.archetype !== before) {
      // Keep only the parameters the new archetype knows.
      e.conf.params =
        checkModel({ ...e.conf, params: e.conf.params }).conf.params;
      this.inspector.render();
    }
    this.afterEdit();
  }

  editRow(fn: (r: SheetRow) => SheetRow): void {
    const s = this.sel;
    if (s?.kind !== "row") return;
    const e = this.sheets.get(s.sheet)!;
    const before = e.conf.rows[s.row].model;
    e.conf = {
      ...e.conf,
      rows: e.conf.rows.map((
        r,
        i,
      ) => (i === s.row ? fn(structuredClone(r)) : r)),
    };
    if (e.conf.rows[s.row].model !== before) this.inspector.render();
    this.afterEdit();
  }

  /** The values being edited: the sheet's own changes, or the model's. */
  params(): ParamTree {
    const row = this.row();
    return row ? row.overrides ?? {} : this.model()?.params ?? {};
  }

  editParams(fn: (p: ParamTree) => ParamTree): void {
    if (!this.row()) {
      return this.editModel((c) => ({ ...c, params: fn(c.params) }));
    }
    this.editRow(({ overrides, ...r }) => {
      const p = fn(overrides ?? {});
      return Object.keys(p).length ? { ...r, overrides: p } : r;
    });
  }

  /** Switches a sheet on or off in the game (saved with the sheet). */
  setOn(sheet: string, index: number, on: boolean): void {
    const e = this.sheets.get(sheet)!;
    e.conf = {
      ...e.conf,
      rows: e.conf.rows.map((r, i) => {
        if (i !== index) return r;
        const { off: _, ...rest } = r;
        return on ? rest : { ...rest, off: true };
      }),
    };
    this.inspector.render();
    this.afterEdit();
  }

  /** A new sheet of the model shown, in the file of its other sheets (else the file of its kind). */
  private addSheet(): void {
    const name = this.modelName();
    if (!name) return;
    const kind = kindOf(this.models.get(name)!.conf.archetype);
    const file = this.rowsOf(name)[0]?.sheet ??
      [...this.sheets].map(([sheet, e]) => ({
        sheet,
        n: e.conf.rows.filter((r) =>
          kindOf(this.models.get(r.model)?.conf.archetype ?? "") === kind
        ).length,
      })).sort((a, b) => b.n - a.n)[0]?.sheet;
    if (!file) return;
    const used = new Set(
      [...this.sheets.values()].flatMap((e) => e.conf.rows.map((r) => r.label)),
    );
    let i = 1;
    while (used.has(`vox_${name}_${i}`)) i++;
    const e = this.sheets.get(file)!;
    e.conf = {
      ...e.conf,
      rows: [...e.conf.rows, {
        label: `vox_${name}_${i}`,
        model: name,
        seed: this.seed(),
      }],
    };
    this.select({ kind: "row", sheet: file, row: e.conf.rows.length - 1 });
  }

  /** A variant was clicked (or paged): a row takes its seed, a model alone remembers it. */
  setSeed(seed: number): void {
    if (this.sel?.kind === "row") return this.editRow((r) => ({ ...r, seed }));
    const n = this.modelName();
    if (!n) return;
    this.prefs.seeds[n] = seed;
    writeLocal(PREFS_KEY, this.prefs);
    this.inspector.render();
    this.refreshView();
  }

  private setPref(p: Partial<Prefs>): void {
    Object.assign(this.prefs, p);
    writeLocal(PREFS_KEY, this.prefs);
    this.refreshView();
  }

  private afterEdit(): void {
    this.sidebar.render();
    this.inspector.refreshMarks();
    this.refreshView();
  }

  /** Draws the list and the view again (after an export). */
  redraw(): void {
    this.sidebar.render();
    this.refreshView();
  }

  private refreshView(): void {
    const sel = this.sel;
    this.code.show(sel?.kind === "code" ? codeKinds(this.use).flatMap((k) => k.sheets).find((s) => s.group === sel.group) ?? null : null);
    void this.exports.show();
    this.history.track(this.models, this.sheets, typingKey());
    this.refreshUndo();
    this.stage.show();
    const cur = this.currentDirty();
    byId<HTMLButtonElement>("btnSave").disabled = !cur;
    byId<HTMLButtonElement>("btnRevert").disabled = !cur;
    byId<HTMLButtonElement>("btnSaveAll").disabled = !this.anyDirty();
    // Config section: the model shown, with a dot when it has unsaved changes.
    const name = this.modelName(), dirtyModel = !!name && this.modelDirty(name);
    const label = byId("configName");
    label.textContent = this.row()?.label ?? name ?? "—";
    if (dirtyModel) {
      const dot = document.createElement("span");
      dot.className = "dirty-dot";
      dot.title = "unsaved changes";
      label.append(dot);
    }
    // Duplicate and Delete need a model.
    byId<HTMLButtonElement>("btnAddSheet").disabled = !this.modelName();
    byId<HTMLButtonElement>("btnDuplicate").disabled = !this.modelName();
    byId<HTMLButtonElement>("btnDelete").disabled = !this.modelName();
  }

  // ---------- dirty, save, revert ----------

  modelDirty(name: string): boolean {
    const e = this.models.get(name);
    return !!e && formatModel(e.conf) !== e.saved;
  }

  sheetDirty(name: string): boolean {
    const e = this.sheets.get(name);
    return !!e && formatSheet(e.conf) !== e.saved;
  }

  private anyDirty(): boolean {
    return [...this.models.keys()].some((n) => this.modelDirty(n)) ||
      [...this.sheets.keys()].some((n) => this.sheetDirty(n));
  }

  /** The dirty configs of the selection: its model, and its sheet for a row. */
  private currentKeys(): { models: string[]; sheets: string[] } {
    const m = this.modelName(),
      s = this.sel?.kind === "row" ? this.sel.sheet : null;
    return {
      models: m && this.modelDirty(m) ? [m] : [],
      sheets: s && this.sheetDirty(s) ? [s] : [],
    };
  }

  private currentDirty(): boolean {
    const k = this.currentKeys();
    return k.models.length + k.sheets.length > 0;
  }

  async save(): Promise<void> {
    await this.write(this.currentKeys());
  }

  async saveAll(): Promise<void> {
    await this.write({
      models: [...this.models.keys()].filter((n) => this.modelDirty(n)),
      sheets: [...this.sheets.keys()].filter((n) => this.sheetDirty(n)),
    });
  }

  /** Writes models first (a sheet reads them), then sheets; each answer is the text on disk. */
  private async write(
    keys: { models: string[]; sheets: string[] },
  ): Promise<void> {
    if (!keys.models.length && !keys.sheets.length) {
      return setStatusLine(this.status, "Nothing to save.");
    }
    const done: string[] = [];
    try {
      for (const n of keys.models) {
        const e = this.models.get(n)!;
        e.saved = await saveConfig("models", n, e.conf);
        e.conf = checkModel(JSON.parse(e.saved)).conf;
        done.push(`models/${n}`);
      }
      for (const n of keys.sheets) {
        const e = this.sheets.get(n)!;
        e.saved = await saveConfig("sheets", n, e.conf);
        e.conf = checkSheet(JSON.parse(e.saved)).conf;
        done.push(`sheets/${n}`);
      }
      if (keys.sheets.length) await exportSheets();
      void this.exports.refreshMarks().then(() => this.sidebar.render()).catch(() => {});
      setStatusLine(this.status, `Saved ${done.join(", ")}.`);
    } catch (e) {
      setStatusLine(
        this.status,
        `Save failed${done.length ? ` after ${done.join(", ")}` : ""}: ${
          errorText(e)
        }`,
        "error",
      );
    }
    this.sidebar.render();
    this.inspector.render();
    this.refreshView();
  }

  revert(): void {
    const k = this.currentKeys();
    if (!confirm("Throw away the unsaved changes of the selection?")) return;
    for (const n of k.models) {
      this.models.set(n, parseModel(this.models.get(n)!.saved));
    }
    for (const n of k.sheets) {
      this.sheets.set(n, parseSheet(this.sheets.get(n)!.saved));
    }
    this.select(this.validSel(this.sel) ?? this.firstSel(), true);
    setStatusLine(this.status, "Back to the saved files.");
  }

  private async duplicateModel(): Promise<void> {
    const from = this.modelName();
    if (!from) return;
    const name = prompt(`New model, a copy of "${from}":`, `${from}_2`)?.trim();
    if (!name) return;
    if (!NAME_RE.test(name)) {
      return setStatusLine(
        this.status,
        "A model name: letters, digits, _ and -.",
        "error",
      );
    }
    try {
      const conf = structuredClone(this.models.get(from)!.conf);
      const text = await saveConfig("models", name, conf, true);
      this.models.set(name, parseModel(text));
      this.models = new Map(
        [...this.models].sort(([a], [b]) => a.localeCompare(b)),
      );
      this.select({ kind: "model", model: name });
      setStatusLine(this.status, `Created models/${name}.`);
    } catch (e) {
      setStatusLine(this.status, `Duplicate failed: ${errorText(e)}`, "error");
    }
  }

  private async deleteModel(): Promise<void> {
    const name = this.modelName();
    if (!name) return;
    const users = [...this.sheets].filter(([, e]) =>
      e.conf.rows.some((r) => r.model === name)
    ).map(([n]) => n);
    if (users.length) {
      return setStatusLine(
        this.status,
        `"${name}" is used by ${users.join(", ")}: not deleted.`,
        "error",
      );
    }
    if (!confirm(`Delete the model "${name}"?`)) return;
    try {
      await deleteConfig("models", name);
      this.models.delete(name);
      this.select(this.firstSel(), true);
      setStatusLine(this.status, `Deleted models/${name}.`);
    } catch (e) {
      setStatusLine(this.status, `Delete failed: ${errorText(e)}`, "error");
    }
  }

  /** Archetype ids, for the inspector. */
  archetypes(): string[] {
    return [...ARCHETYPES.keys()];
  }
}

const same = (a: Selection | null, b: Selection | null) => JSON.stringify(a) === JSON.stringify(b);

function parseModel(text: string): ModelEntry {
  try {
    const { conf, problems } = checkModel(JSON.parse(text));
    return { saved: text, conf, problems };
  } catch (e) {
    return { saved: text, conf: checkModel({}).conf, problems: [errorText(e)] };
  }
}

function parseSheet(text: string): SheetEntry {
  try {
    const { conf, problems } = checkSheet(JSON.parse(text));
    return { saved: text, conf, problems };
  } catch (e) {
    return { saved: text, conf: checkSheet({}).conf, problems: [errorText(e)] };
  }
}
