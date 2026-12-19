/// <reference lib="dom" />
/**
 * Building Asset Editor: links each tile type of a building config to what the
 * game draws on it (random weighted variants of asset stacks). Saves only the
 * drawing fields of the tiles (variants, pick, empty, rgb, rgbT): the layout
 * belongs to the Building Config Editor.
 *
 * BuildingAssetApp owns the state, loads and saves, keeps the undo history,
 * and implements the AppContext the views (ui/*) call back into.
 */
import { byId, isTyping, readLocal, setStatusLine, warnBeforeUnload, writeLocal } from "../../../libs/web/dom.ts";
import { appHref } from "../../../libs/web/appNav.ts";
import { type ConfigChange, configClient } from "../../../libs/web/configClient.ts";
import { AssetImages } from "../../../libs/web/assetStack.ts";
import { AssetPicker } from "../../../libs/web/assetPicker.ts";
import { JsonHistory } from "../../../libs/web/history.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import {
  addAsset,
  copyDrawing,
  coverage,
  drawingOf,
  editTileDrawing,
  layoutOf,
  nextLookName,
  tilesOf,
} from "@iso-engine/generator/building/assets/model.ts";
import { checkTileAssets } from "@iso-engine/generator/building/assets/check.ts";
import { buildingLabels } from "@iso-engine/generator/building/assets/usage.ts";
import { duplicateBuilding, fetchAssets, fetchBuilding, fetchState, imageUrl, saveBuilding } from "./api.ts";
import { BuildingListView } from "./ui/buildingList.ts";
import { TileListView, visibleTiles } from "./ui/tileList.ts";
import { StageView } from "./ui/stage.ts";
import { InspectorView } from "./ui/inspector.ts";
import { IssuesView } from "./ui/issues.ts";
import type { AppContext } from "./ui/context.ts";
import type {
  AssetLabelInfo,
  Background,
  BuildingConfig,
  BuildingSummary,
  Clip,
  LoadedBuilding,
  Selection,
  TileDrawing,
  TileIssue,
  TileRef,
  ViewPrefs,
} from "./types.ts";

const STORE_KEY = "generator-building-asset";
const CLIP_KEY = "generator-building-asset-clip";
const SCALE = { min: 0.25, max: 4 };
const BACKGROUNDS: Background[] = ["dark", "light", "checker", "grass"];

export class BuildingAssetApp implements AppContext {
  buildings: BuildingSummary[] = [];
  current: string | null = null;
  /** The building as read or last saved. */
  loaded: LoadedBuilding | null = null;
  /** The building being edited. */
  config: BuildingConfig | null = null;
  labels: AssetLabelInfo[] = [];
  issues: TileIssue[] = [];
  clip: Clip | null = null;
  readonly sel: Selection = { tile: null, variant: 0, asset: null, focus: "tile", multi: [] };
  readonly prefs: ViewPrefs = {
    scale: 1,
    bg: "dark",
    grid: true,
    faces: true,
    highlight: true,
    tab: "tile",
    insp: "tile",
    filter: "all",
    seed: 1,
    size: "",
    colourNames: {},
  };
  readonly images = new AssetImages([], imageUrl, () => this.imagesArrived());
  readonly picker = new AssetPicker(this.images, [], byId("pickerHost"));
  private readonly history = new JsonHistory<BuildingConfig>();
  private labelSet = new Set<string>();
  private tilesCache: TileRef[] | null = null;
  private imageFrame = 0;

  private readonly buildingList = new BuildingListView(this);
  private readonly tileList = new TileListView(this);
  private readonly stage = new StageView(this);
  private readonly inspector = new InspectorView(this);
  private readonly issuesView = new IssuesView(this);

  get dirty(): boolean {
    return !!this.loaded && !!this.config && JSON.stringify(this.config) !== JSON.stringify(this.loaded.value);
  }

  // ---------- start / load ----------

  start(): void {
    this.restorePrefs();
    const [building, tile, variant] = decodeURIComponent(location.hash.slice(1)).split("/");
    this.current = building || (readLocal(STORE_KEY).building as string | undefined) || null;
    if (tile) {
      this.sel.tile = tile;
      this.sel.multi = [tile];
      this.sel.variant = Number(variant) || 0;
    }
    const clip = readLocal(CLIP_KEY).clip as Clip | undefined;
    if (clip?.kind) this.clip = clip;
    warnBeforeUnload(() => this.dirty);
    this.bindHeader();
    this.bindKeys();
    // A building config saved elsewhere (the Building Config Editor, a hand edit), or an asset config changed.
    configClient.onSettled({ domain: "generator-building" }, (c) => this.onBuildingChanges(c), { others: true });
    configClient.onSettled({ domain: "asset-manager" }, () => void this.loadAssets().then(() => this.refreshState()), { others: true });
    void this.load(tile ? { tile, variant: Number(variant) || 0 } : undefined);
  }

  /** Reads the building list, the asset labels, then the open building (drops unsaved changes). */
  async load(keep?: { tile: string; variant: number }): Promise<void> {
    this.setStatus("Loading…");
    try {
      await Promise.all([this.refreshState(), this.loadAssets()]);
      const name = this.current && this.buildings.some((b) => b.name === this.current) ? this.current : this.buildings.find((b) => b.coverage.drawn)?.name ?? this.buildings[0]?.name ?? null;
      if (name) await this.openNow(name, keep);
      this.setStatus(`${this.buildings.length} buildings, ${this.labels.length} asset labels.`);
    } catch (error) {
      this.setStatus(`Could not load: ${(error as Error).message}`, "error");
    }
  }

  private async refreshState(): Promise<void> {
    this.buildings = (await fetchState()).buildings;
    this.buildingList.render();
  }

  private async loadAssets(): Promise<void> {
    this.labels = await fetchAssets();
    this.labelSet = new Set(this.labels.map((l) => l.label));
    this.images.setLabels(this.labels);
    this.picker.setLabels(this.labels);
    this.recheck();
    this.render();
  }

  private onBuildingChanges(changes: ConfigChange[]): void {
    const touched = changes.some((c) => c.kind === "resync" || c.name === this.current);
    void this.refreshState();
    if (!touched || !this.current) return;
    if (this.dirty) {
      this.setStatus(`${this.current}.json changed elsewhere: Reload to see it (your unsaved changes are kept until then).`, "error");
      return;
    }
    void this.openNow(this.current, { tile: this.sel.tile ?? "", variant: this.sel.variant }).then(() =>
      this.setStatus(`${this.current}.json changed elsewhere: read again.`)
    );
  }

  open(name: string): void {
    if (name === this.current && this.loaded) return;
    if (this.dirty && !confirm(`Drop the unsaved changes of ${this.current}?`)) return;
    void this.openNow(name).catch((e) => this.setStatus((e as Error).message, "error"));
  }

  private async openNow(name: string, keep?: { tile: string; variant: number }): Promise<void> {
    const loaded = await fetchBuilding(name);
    this.current = name;
    this.loaded = loaded;
    this.config = structuredClone(loaded.value);
    this.history.clear();
    this.tilesCache = null;
    this.stage.variantSeed = null;
    writeLocal(STORE_KEY, { ...this.prefsJson(), building: name });
    const tiles = this.tiles();
    const tile = keep?.tile && tiles.some((t) => t.name === keep.tile)
      ? keep.tile
      : tiles.find((t) => t.tile.variants.length)?.name ?? tiles[0]?.name ?? null;
    Object.assign(this.sel, { tile, variant: keep?.variant ?? 0, asset: null, focus: "tile", multi: tile ? [tile] : [] });
    this.clampSelection();
    this.recheck();
    this.updateHash();
    this.render();
    this.tileList.reveal();
  }

  // ---------- AppContext ----------

  tiles(): TileRef[] {
    return this.tilesCache ??= this.config ? tilesOf(this.config) : [];
  }

  tile(): TileRef | undefined {
    return this.sel.tile ? this.tiles().find((t) => t.name === this.sel.tile) : undefined;
  }

  select(tile: string | null, opts: Parameters<AppContext["select"]>[1] = {}): void {
    const s = this.sel;
    if (tile && opts.add === "toggle") {
      s.multi = s.multi.includes(tile) ? s.multi.filter((n) => n !== tile) : [...s.multi, tile];
      if (!s.multi.length) s.multi = [tile];
      if (!s.multi.includes(s.tile ?? "")) tile = s.multi.at(-1)!;
    } else if (tile && opts.add === "range" && s.tile) {
      const names = visibleTiles(this).map((t) => t.name);
      const [a, b] = [names.indexOf(s.tile), names.indexOf(tile)].sort((x, y) => x - y);
      s.multi = a >= 0 && b >= 0 ? names.slice(a, b + 1) : [tile];
      tile = s.tile;
    } else s.multi = tile ? [tile] : [];
    const changedTile = tile !== s.tile;
    s.tile = tile;
    s.variant = opts.variant ?? (changedTile ? 0 : s.variant);
    s.asset = opts.asset !== undefined ? opts.asset : changedTile ? null : s.asset;
    if (opts.focus) s.focus = opts.focus;
    // Picking a tile (list, stage, issue, keys) shows its drawing in the right menu.
    if (tile && this.prefs.insp !== "tile") this.setInspectorTab("tile");
    this.clampSelection();
    this.history.seal();
    this.updateHash();
    this.render();
    if (changedTile) this.tileList.reveal();
  }

  editTile(edit: (d: TileDrawing) => TileDrawing, label: string, coalesce?: string): void {
    if (this.sel.tile) this.editTiles([this.sel.tile], edit, label, coalesce);
  }

  editTiles(names: readonly string[], edit: (d: TileDrawing, name: string) => TileDrawing, label: string, coalesce?: string): void {
    this.editConfig((cfg) => names.reduce((c, n) => editTileDrawing(c, n, (d) => edit(d, n)), cfg), label, coalesce);
  }

  editConfig(edit: (cfg: BuildingConfig) => BuildingConfig, label: string, coalesce?: string): void {
    if (!this.config) return;
    const next = edit(this.config);
    if (next === this.config || JSON.stringify(next) === JSON.stringify(this.config)) return;
    this.history.push(this.config, label, coalesce);
    this.config = next;
    this.changed();
  }

  /** Shows the right menu's tab: the selected tile type, or the whole building. */
  setInspectorTab(insp: ViewPrefs["insp"]): void {
    if (this.prefs.insp === insp) return;
    this.prefs.insp = insp;
    writeLocal(STORE_KEY, { ...this.prefsJson(), building: this.current });
    this.inspector.render();
  }

  sealHistory(): void {
    this.history.seal();
  }

  setPrefs(patch: Partial<ViewPrefs>): void {
    Object.assign(this.prefs, patch);
    if ("scale" in patch) this.prefs.scale = clampNum(this.prefs.scale, SCALE, 1);
    writeLocal(STORE_KEY, { ...this.prefsJson(), building: this.current });
    this.syncParams();
    if ("filter" in patch) this.tileList.render();
    if ("colourNames" in patch) return; // names typed in place: no re-render (keeps the focus)
    this.stage.render();
  }

  pickAsset(anchor: Element, current: string | undefined, onPick: (label: string) => void): void {
    this.picker.open(anchor, { current, used: [...buildingLabels(this.config)], onPick });
  }

  copy(kind: Clip["kind"] = this.sel.focus): void {
    const ref = this.tile();
    if (!ref) return;
    const v = ref.tile.variants[this.sel.variant];
    const a = v?.assets[this.sel.asset ?? -1];
    let clip: Clip | null = null;
    if (kind === "asset" && a) clip = { kind, asset: structuredClone(a) };
    else if ((kind === "variant" || kind === "asset") && v) clip = { kind: "variant", variant: structuredClone(v) };
    else clip = { kind: "tile", drawing: drawingOf(ref.tile) };
    this.clip = clip;
    writeLocal(CLIP_KEY, { clip });
    const what = clip.kind === "tile" ? `tile ${ref.name} (${ref.tile.variants.length} variants)` : clip.kind === "variant"
      ? `variant ${clip.variant.name || this.sel.variant + 1} of ${ref.name}`
      : `asset ${clip.asset.key}`;
    this.setStatus(`Copied the ${what}. Ctrl+V pastes it on the selected tile(s), here or in another building.`);
    this.inspector.render();
  }

  paste(): void {
    const clip = this.clip;
    const targets = this.sel.multi.length ? this.sel.multi : this.sel.tile ? [this.sel.tile] : [];
    if (!clip || !targets.length) return;
    if (clip.kind === "tile") {
      this.editTiles(targets, (d) => copyDrawing(clip.drawing, d), "paste tile");
    } else if (clip.kind === "variant") {
      this.editTiles(targets, (d) => ({ ...d, variants: [...d.variants, structuredClone(clip.variant)] }), "paste variant");
      this.sel.variant = (this.tile()?.tile.variants.length ?? 1) - 1;
      this.sel.asset = null;
    } else {
      const vi = this.sel.variant;
      this.editTiles(targets, (d) => {
        const base = d.variants.length ? d : { ...d, variants: [{ weight: 1, assets: [] }] };
        const at = base.variants[vi] ? vi : 0;
        return addAsset(base, at, structuredClone(clip.asset));
      }, "paste asset");
      const v = this.tile()?.tile.variants[vi];
      this.sel.asset = v ? v.assets.length - 1 : null;
    }
    this.setStatus(`Pasted the ${clip.kind} on ${targets.length === 1 ? targets[0] : `${targets.length} tiles`}.`);
    this.render();
  }

  // ---------- after an edit ----------

  private changed(): void {
    this.tilesCache = null;
    this.clampSelection();
    this.recheck();
    this.render();
  }

  private recheck(): void {
    this.issues = this.config ? checkTileAssets(this.config, this.labels.length ? this.labelSet : null) : [];
  }

  private clampSelection(): void {
    const s = this.sel;
    const ref = this.tile();
    if (s.tile && !ref) Object.assign(s, { tile: null, variant: 0, asset: null, multi: [] });
    const names = new Set(this.tiles().map((t) => t.name));
    s.multi = s.multi.filter((n) => names.has(n));
    if (!ref) return;
    const n = ref.tile.variants.length;
    s.variant = n ? Math.max(0, Math.min(n - 1, s.variant)) : 0;
    const assets = ref.tile.variants[s.variant]?.assets.length ?? 0;
    if (s.asset !== null && (s.asset < 0 || s.asset >= assets)) s.asset = null;
  }

  private updateHash(): void {
    if (!this.current) return;
    const parts = [this.current, ...(this.sel.tile ? [this.sel.tile, String(this.sel.variant)] : [])];
    history.replaceState(null, "", `#${parts.map(encodeURIComponent).join("/")}`);
  }

  private imagesArrived(): void {
    cancelAnimationFrame(this.imageFrame);
    this.imageFrame = requestAnimationFrame(() => {
      this.stage.redraw();
      this.tileList.redraw();
      this.inspector.redraw();
      this.picker.refresh();
    });
  }

  render(): void {
    this.syncLiveSummary();
    this.buildingList.render();
    this.tileList.render();
    this.stage.render();
    this.inspector.render();
    this.issuesView.render();
    const summary = this.buildings.find((b) => b.name === this.current);
    byId("stageTitle").textContent = summary ? `${summary.title} (${summary.name})` : "No building";
    byId<HTMLButtonElement>("btnDuplicate").disabled = !this.current;
    byId<HTMLButtonElement>("btnNewLook").disabled = !this.current;
    byId<HTMLAnchorElement>("layoutLink").href = appHref(`/generator-building/${this.current ? `#${encodeURIComponent(this.current)}` : ""}`);
    const dirty = this.dirty;
    byId<HTMLButtonElement>("btnSave").disabled = !dirty;
    byId<HTMLButtonElement>("btnRevert").disabled = !dirty;
    byId("configName").textContent = this.current ?? "No building";
    byId("configDirty").hidden = !dirty;
    this.syncUndo();
  }

  private syncUndo(): void {
    byId<HTMLButtonElement>("btnUndo").disabled = !this.history.canUndo;
    byId<HTMLButtonElement>("btnRedo").disabled = !this.history.canRedo;
  }

  /** The open building's line of the list follows the edits (coverage, issues). */
  private syncLiveSummary(): void {
    const b = this.buildings.find((x) => x.name === this.current);
    if (!b || !this.config) return;
    b.coverage = coverage(this.config);
    b.errors = this.issues.filter((i) => i.level === "error").length;
    b.warnings = this.issues.filter((i) => i.level === "warning").length;
  }

  setStatus(message: string, kind?: "error"): void {
    setStatusLine(byId("status"), message, kind);
  }

  // ---------- save, revert, duplicate, undo ----------

  async save(): Promise<void> {
    if (!this.current || !this.loaded || !this.config || !this.dirty) return;
    const name = this.current;
    try {
      const saved = await saveBuilding(name, this.config, this.loaded.rev);
      this.loaded = { name, rev: saved.rev, value: saved.value, issues: saved.issues };
      this.config = structuredClone(saved.value);
      this.history.clear();
      this.changed();
      await this.refreshState();
      const n = saved.issues.length;
      this.setStatus(`Saved ${name}.json${n ? ` · ${n} issue${n === 1 ? "" : "s"}` : ""}. The game reads it at its next start.`);
    } catch (error) {
      const message = (error as Error).message;
      this.setStatus(`${name}: ${message}`, "error");
      if (/changed|409/i.test(message) && confirm(`${name}.json was changed elsewhere since you opened it.\nReload it (your unsaved changes are lost)?`)) {
        await this.openNow(name, { tile: this.sel.tile ?? "", variant: this.sel.variant });
      }
    }
  }

  private revert(): void {
    if (!this.loaded) return;
    this.history.push(this.config!, "revert");
    this.config = structuredClone(this.loaded.value);
    this.changed();
    this.setStatus("Reverted to the saved config (Ctrl+Z brings the changes back).");
  }

  private undo(redo = false): void {
    if (!this.config) return;
    const step = redo ? this.history.redo(this.config) : this.history.undo(this.config);
    if (!step) return this.setStatus(redo ? "Nothing to redo." : "Nothing to undo.");
    this.config = step.state;
    this.changed();
    this.setStatus(`${redo ? "Redo" : "Undo"}: ${step.label}`);
  }

  /**
   * A copy of the open building. `look`: as the next free look of its layout
   * (townhouse_a -> townhouse_b), no question; else asks the name (another name = a new layout).
   */
  private async duplicate(look = false): Promise<void> {
    if (!this.current) return;
    if (this.dirty && !confirm("The copy is made from the saved config: save first?")) return;
    if (this.dirty) await this.save();
    const next = nextLookName(this.current, this.buildings.map((b) => b.name));
    const to = look ? next : prompt(
      `Copy ${this.current} as (letters, digits, _ -).\n` +
        `· ${layoutOf(this.current)}_<letter>: another look of the same layout (assets, colours).\n` +
        `· <new name>_a: a new layout to change in the layout editor.`,
      next,
    )?.trim();
    if (!to) return;
    try {
      await duplicateBuilding(this.current, to);
      await this.refreshState();
      await this.openNow(to);
      this.setStatus(
        layoutOf(to) === layoutOf(this.current)
          ? `Created ${to}.json: the same layout. Change its assets, layer colours and storeys here.`
          : `Created ${to}.json: a new layout. Change its phases in the layout editor, its look here.`,
      );
    } catch (error) {
      this.setStatus(`Duplicate: ${(error as Error).message}`, "error");
    }
  }

  // ---------- header, keys, prefs ----------

  private bindHeader(): void {
    byId("btnReload").addEventListener("click", () => {
      if (this.dirty && !confirm("Drop the changes not saved?")) return;
      void this.load(this.sel.tile ? { tile: this.sel.tile, variant: this.sel.variant } : undefined);
    });
    byId("btnSave").addEventListener("click", () => void this.save());
    byId("btnRevert").addEventListener("click", () => this.revert());
    byId("btnDuplicate").addEventListener("click", () => void this.duplicate());
    byId("btnNewLook").addEventListener("click", () => void this.duplicate(true));
    byId("btnUndo").addEventListener("click", () => this.undo());
    byId("btnRedo").addEventListener("click", () => this.undo(true));
    const scale = byId<HTMLInputElement>("viewScale");
    scale.addEventListener("change", () => this.setPrefs({ scale: Number(scale.value) }));
    const bg = byId<HTMLSelectElement>("viewBg");
    bg.addEventListener("change", () => this.setPrefs({ bg: bg.value as Background }));
    for (const [id, key] of [["showGrid", "grid"], ["showFaces", "faces"], ["showHighlight", "highlight"]] as const) {
      const box = byId<HTMLInputElement>(id);
      box.addEventListener("change", () => this.setPrefs({ [key]: box.checked }));
    }
    this.syncParams();
  }

  private syncParams(): void {
    const p = this.prefs;
    const scale = byId<HTMLInputElement>("viewScale");
    if (document.activeElement !== scale) scale.value = String(p.scale);
    byId<HTMLSelectElement>("viewBg").value = p.bg;
    byId<HTMLInputElement>("showGrid").checked = p.grid;
    byId<HTMLInputElement>("showFaces").checked = p.faces;
    byId<HTMLInputElement>("showHighlight").checked = p.highlight;
  }

  private bindKeys(): void {
    window.addEventListener("keydown", (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "s") {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
        void this.save();
        return;
      }
      if (this.picker.isOpen) return;
      if (isTyping()) return;
      if (mod && key === "z") {
        e.preventDefault();
        return this.undo(e.shiftKey);
      }
      if (mod && key === "y") {
        e.preventDefault();
        return this.undo(true);
      }
      if (mod && key === "c") {
        if (getSelection()?.toString()) return;
        e.preventDefault();
        return this.copy();
      }
      if (mod && key === "v") {
        e.preventDefault();
        return this.paste();
      }
      if (mod || e.altKey) return;
      if (key === "t") this.setPrefs({ tab: "tile" });
      else if (key === "b") this.setPrefs({ tab: "building" });
      else if (key === "r" && this.prefs.tab === "building") this.stage.reroll();
      else if (key === "v" && this.prefs.tab === "building") this.stage.rerollVariants();
      else if (key === "escape" && this.sel.multi.length > 1) this.select(this.sel.tile);
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const names = visibleTiles(this).map((t) => t.name);
        if (!names.length) return;
        const i = names.indexOf(this.sel.tile ?? "");
        const next = names[Math.max(0, Math.min(names.length - 1, i < 0 ? 0 : i + (e.key === "ArrowDown" ? 1 : -1)))];
        this.select(next, { focus: "tile" });
      } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && this.tile()) {
        e.preventDefault();
        const n = this.tile()!.tile.variants.length;
        if (n) this.select(this.sel.tile, { variant: (this.sel.variant + (e.key === "ArrowRight" ? 1 : n - 1)) % n, asset: null, focus: "variant" });
      }
    });
  }

  private prefsJson(): Record<string, unknown> {
    return { ...this.prefs };
  }

  private restorePrefs(): void {
    const saved = readLocal(STORE_KEY);
    const p = this.prefs;
    if (typeof saved.scale === "number") p.scale = clampNum(saved.scale, SCALE, 1);
    if (BACKGROUNDS.includes(saved.bg as Background)) p.bg = saved.bg as Background;
    for (const k of ["grid", "faces", "highlight"] as const) if (typeof saved[k] === "boolean") p[k] = saved[k] as boolean;
    if (saved.tab === "tile" || saved.tab === "building") p.tab = saved.tab;
    if (saved.insp === "tile" || saved.insp === "building") p.insp = saved.insp;
    if (saved.filter === "all" || saved.filter === "none" || saved.filter === "issues") p.filter = saved.filter;
    if (typeof saved.seed === "number" && Number.isFinite(saved.seed)) p.seed = saved.seed;
    if (typeof saved.size === "string") p.size = saved.size;
    if (saved.colourNames && typeof saved.colourNames === "object") p.colourNames = saved.colourNames as ViewPrefs["colourNames"];
  }
}
