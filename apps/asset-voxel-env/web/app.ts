/// <reference lib="dom" />
/**
 * Voxel Environment app: state, loading, saving, keyboard shortcuts.
 *
 * It edits two kinds of configs (iso-config/asset-voxel-env/): models (the
 * recipes) and sheets (rows: label, model, seed, overrides, off). The menu shows
 * one tree: kind, archetype, model, the model's sheets (its rows). The selection
 * is a model, or one of its sheets: the same fields then edit that sheet only. Saving
 * writes the configs through the config store, nothing else: the sheet PNG
 * is the pipeline's job.
 *
 * VoxelEnvApp owns the state and the views (ui/*). Beside it: files.ts (read,
 * save, delete), edits.ts, selection.ts, ui/bindings.ts (header, keys).
 */
import { typingKey } from "../../../libs/web/undoButtons.ts";
import { ConfHistory } from "./undo.ts";
import { byId, readLocal, writeLocal } from "../../../libs/web/dom.ts";
import { formatModel, formatSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { ARCHETYPES } from "@iso-engine/asset/voxelEnv/archetypes.ts";
import { Sidebar } from "./ui/sidebar.ts";
import { SheetExports } from "./exports.ts";
import { Stage } from "./ui/stage.ts";
import { Inspector } from "./ui/inspector.ts";
import { codeKinds, type CodeSheet, gamesOf } from "./games.ts";
import { CodeSheetView } from "./ui/codeSheet.ts";
import { GameFilter } from "../../../libs/web/gameFilter.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import type { GameId } from "@iso-engine/registry/games.ts";
import {
  ENV_KINDS,
  kindOf,
  PREFS_KEY,
  type ModelConf,
  type ModelEntry,
  type OldAsset,
  type ParamTree,
  type Prefs,
  type Selection,
  type SheetEntry,
  type SheetRow,
} from "./types.ts";
import { listenToPipeline, reload, revert, save, saveAll } from "./files.ts";
import { editModel, editParams, editRow, setOn, setSeed } from "./edits.ts";
import { gameChanged, same } from "./selection.ts";
import { bindControls } from "./ui/bindings.ts";

export class VoxelEnvApp {
  models = new Map<string, ModelEntry>();
  sheets = new Map<string, SheetEntry>();
  old: Record<string, OldAsset> = {};
  /** Which game draws what, and the game chosen (it filters the list). */
  use: Pick<GameUse, "plants" | "nature"> = { plants: {}, nature: [] };
  readonly filter = new GameFilter(() => gameChanged(this));
  readonly history = new ConfHistory();
  refreshUndo = () => {};
  sel: Selection | null = null;
  prefs: Prefs = { zoom: 1, grid: true, old: true, seeds: {} };

  status = byId("status");
  sidebar!: Sidebar;
  readonly exports = new SheetExports(this);
  private stage!: Stage;
  private code = new CodeSheetView();
  inspector!: Inspector;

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

    bindControls(this);
    listenToPipeline(this);

    this.reload();
  }

  // ---------- loading ----------

  reload(keepEdits = false): Promise<void> {
    return reload(this, keepEdits);
  }

  // ---------- selection ----------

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

  /** The row selected (null for a model alone). */
  row(): SheetRow | null {
    const s = this.sel;
    return s?.kind === "row" ? this.sheets.get(s.sheet)?.conf.rows[s.row] ?? null : null;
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
    return editModel(this, fn);
  }

  editRow(fn: (r: SheetRow) => SheetRow): void {
    return editRow(this, fn);
  }

  /** The values being edited: the sheet's own changes, or the model's. */
  params(): ParamTree {
    const row = this.row();
    return row ? row.overrides ?? {} : this.model()?.params ?? {};
  }

  editParams(fn: (p: ParamTree) => ParamTree): void {
    return editParams(this, fn);
  }

  setOn(sheet: string, index: number, on: boolean): void {
    return setOn(this, sheet, index, on);
  }

  setSeed(seed: number): void {
    return setSeed(this, seed);
  }

  setPref(p: Partial<Prefs>): void {
    Object.assign(this.prefs, p);
    writeLocal(PREFS_KEY, this.prefs);
    this.refreshView();
  }

  afterEdit(): void {
    this.sidebar.render();
    this.inspector.refreshMarks();
    this.refreshView();
  }

  /** Draws the list and the view again (after an export). */
  redraw(): void {
    this.sidebar.render();
    this.refreshView();
  }

  refreshView(): void {
    const sel = this.sel;
    this.code.show(
      sel?.kind === "code"
        ? codeKinds(this.use).flatMap((k) => k.sheets).find((s) => s.group === sel.group) ?? null
        : null,
    );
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

  anyDirty(): boolean {
    return [...this.models.keys()].some((n) => this.modelDirty(n)) ||
      [...this.sheets.keys()].some((n) => this.sheetDirty(n));
  }

  /** The dirty configs of the selection: its model, and its sheet for a row. */
  currentKeys(): { models: string[]; sheets: string[] } {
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

  save(): Promise<void> {
    return save(this);
  }

  saveAll(): Promise<void> {
    return saveAll(this);
  }

  revert(): void {
    return revert(this);
  }

  /** Archetype ids, for the inspector. */
  archetypes(): string[] {
    return [...ARCHETYPES.keys()];
  }
}
