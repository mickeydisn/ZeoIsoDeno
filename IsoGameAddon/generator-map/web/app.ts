/// <reference lib="dom" />
/**
 * Map Generator: state, loading, saving, shortcuts, and the
 * edit -> generate -> draw cycle. The panels in ui/ render and call back here.
 *
 * The generator is the engine's port of IsoGame/map/factory
 * (lib/engine/generator/map); the City Config Editor grows its cities on
 * the same terrain.
 *
 * The map is endless: it is cut in blocks of BLOCK × BLOCK samples, generated
 * by a pool of workers (genClient.ts), nearest the centre of the screen first,
 * and only inside the "Map size" area around it. Blocks that leave that area
 * are dropped; after an edit the old blocks stay shown until their new ones
 * arrive. The pixel size sets the zoom and the tiles per sample.
 */
import { byId, downloadText, isTyping, readLocal, setStatusLine, warnBeforeUnload, writeLocal } from "../../lib/web/dom.ts";
import { typedNum } from "../../lib/engine/core/num.ts";
import { checkColorExpr, defaultMapConf, formatMapFile, formatMapFiles, NOISE_INFO } from "../../lib/engine/generator/map/conf.ts";
import { countClasses, fieldRange, layerOf, STEP_LAYER, stepOfLayer } from "../../lib/engine/generator/map/layers.ts";
import {
  dirtyFiles,
  getIn,
  isDirty,
  isValidName,
  loadMap,
  type LoadedMap,
  MAP_TEMPLATE,
  parseNumber,
  type Path,
  resetAt,
  setIn,
  uniqueName,
} from "../../lib/engine/generator/map/model.ts";
import { deleteConfig, fetchState, saveConfig } from "./api.ts";
import { type GenJob, GenPool } from "./genClient.ts";
import {
  BLOCK,
  DEFAULT_OVERLAYS,
  type InspectorTab,
  MAP_FILES,
  type MapConf,
  type MapFileKey,
  type MapRegion,
  type NoiseKey,
  type Overlays,
  type PreviewArea,
  pixelScale,
  pixelStep,
} from "./types.ts";
import { refreshMarks, renderInspector } from "./ui/inspector.ts";
import { itemColor, joinRegions, levelRange, paintLayer } from "./ui/paint.ts";
import { nextLayer, renderPipeline } from "./ui/pipeline.ts";
import {
  type LoadInfo,
  PIXEL_STEPS,
  PREVIEW_SIZES,
  renderConfigList,
  renderLegend,
  renderPreview,
  renderStats,
  renderTile,
  syncPreview,
} from "./ui/sidebar.ts";
import { WorldView, type WorldTransform } from "./ui/worldView.ts";

const PREFS_KEY = "generator-map";

interface Prefs {
  current: string;
  area: PreviewArea;
  layer: string;
  /** The shown layer follows the open tab and section of the inspector. */
  follow: boolean;
  overlays: Overlays;
  tab: InspectorTab;
  open: string[];
  help: boolean;
  /** Pinned world tile. */
  pinned: { x: number; y: number } | null;
  itemFilter: string;
  jsonFile: MapFileKey;
}

const DEFAULT_AREA: PreviewArea = { x: 0, y: 0, size: 512, pixel: 2 };

/** A loaded block: samples of world tiles [bx, bx + 1) × [by, by + 1) times BLOCK * step. */
interface Block {
  key: string;
  bx: number;
  by: number;
  step: number;
  region: MapRegion;
  /** The config it was generated with, and its version. */
  conf: MapConf;
  confId: number;
  canvas: HTMLCanvasElement;
  /** What its pixels show (layer, shade, colour ranges): painted again when it changes. */
  painted: string;
}

const blockKey = (step: number, bx: number, by: number) => `${step}:${bx}:${by}`;

/** Fields the stats and legends read, besides the shown layer's. */
const SUMMARY_FIELDS = ["fLvl", "lvl", "genLvl", "genLvl2"] as const;
const TABS: InspectorTab[] = ["world", "noise", "relief", "biomes", "items", "json"];

function loadPrefs(): Prefs {
  const base: Prefs = {
    current: MAP_TEMPLATE,
    area: { ...DEFAULT_AREA },
    layer: "final",
    follow: true,
    overlays: { ...DEFAULT_OVERLAYS },
    tab: "world",
    open: [],
    help: false,
    pinned: null,
    itemFilter: "",
    jsonFile: "world",
  };
  const p = readLocal(PREFS_KEY) as Partial<Prefs>;
  const a = (p.area ?? {}) as Partial<PreviewArea>;
  const int = (v: unknown, fb: number) => typedNum(String(v ?? ""), { min: -1e6, max: 1e6, integer: true }, fb);
  return {
    current: typeof p.current === "string" ? p.current : base.current,
    area: {
      x: int(a.x, base.area.x),
      y: int(a.y, base.area.y),
      size: PREVIEW_SIZES.includes(a.size as number) ? a.size as number : base.area.size,
      pixel: clampPixel(int(a.pixel, base.area.pixel)),
    },
    layer: typeof p.layer === "string" ? layerOf(p.layer).key : base.layer,
    follow: p.follow ?? base.follow,
    overlays: { ...base.overlays, ...(p.overlays ?? {}) },
    tab: TABS.includes(p.tab as InspectorTab) ? p.tab as InspectorTab : base.tab,
    open: Array.isArray(p.open) ? p.open.filter((s) => typeof s === "string") : base.open,
    help: !!p.help,
    pinned: p.pinned && Number.isFinite(p.pinned.x) && Number.isFinite(p.pinned.y) ? p.pinned : null,
    itemFilter: typeof p.itemFilter === "string" ? p.itemFilter : "",
    jsonFile: (MAP_FILES as readonly string[]).includes(p.jsonFile as string) ? p.jsonFile as MapFileKey : base.jsonFile,
  };
}

/** A pixel size: whole, -256 .. 64, never 0 or -1 (both mean 1). */
function clampPixel(n: number): number {
  const v = Math.max(-256, Math.min(64, Math.round(n)));
  return v === 0 || v === -1 ? 1 : v;
}

export class MapApp {
  private readonly status = byId("status");
  private readonly listRoot = byId("configList");
  private readonly previewRoot = byId("previewBox");
  private readonly tileRoot = byId("tileBox");
  private readonly legendRoot = byId("legendBox");
  private readonly statsRoot = byId("statsBox");
  private readonly inspectorRoot = byId("inspector");
  private readonly pipelineRoot = byId("pipeline");
  private readonly hoverInfo = byId("hoverInfo");
  private readonly hoverHint = this.hoverInfo.textContent ?? "";

  private configs = new Map<string, LoadedMap>();
  private prefs = loadPrefs();
  private open = new Set(this.prefs.open);
  /** Loaded blocks, by blockKey. Blocks of another pixel size stay under the new ones until those are all loaded. */
  private blocks = new Map<string, Block>();
  /** Blocks being generated, and those that failed, with the config version asked. */
  private inflight = new Map<string, number>();
  private failed = new Map<string, number>();
  /** The config the blocks are generated with now, and its version. */
  private genConf: MapConf | null = null;
  private confId = 0;
  /** The loaded blocks of the newest config put together (stats, legend, colour ranges), and that config. */
  private summary: MapRegion | null = null;
  private summaryConf: MapConf | null = null;
  private summaryTimer = 0;
  /** Colour ranges of the shown layer over the summary: blocks are painted again when they change. */
  private rangesSig = "";
  private genError = "";
  private genTimer = 0;
  private prefsTimer = 0;
  /** World tile under the pointer. */
  private hover: { x: number; y: number } | null = null;
  private readonly pool = new GenPool({ next: () => this.nextJob(), done: (job, r, err) => this.blockDone(job, r, err) });
  private readonly view = new WorldView(byId<HTMLCanvasElement>("map"), {
    draw: (ctx, t) => this.drawMap(ctx, t),
    onPick: (x, y) => this.pin(x, y),
    onHover: (t) => this.onHover(t),
    onMove: () => this.onMove(),
    onZoom: (dir, px, py) => this.zoom(dir, px, py),
  });

  private get step(): number {
    return pixelStep(this.prefs.area.pixel);
  }

  private get current(): LoadedMap | undefined {
    return this.configs.get(this.prefs.current);
  }

  // ---------- start ----------

  start(): void {
    this.bindHeader();
    this.bindSidebar();
    this.bindStage();
    this.bindInspector();
    this.bindKeys();
    byId<HTMLInputElement>("helpToggle").checked = this.prefs.help;
    byId<HTMLInputElement>("followToggle").checked = this.prefs.follow;
    this.inspectorRoot.classList.toggle("show-help", this.prefs.help);
    this.restoreOpen(document.body);
    const a = this.prefs.area;
    this.view.setView(a.x, a.y, pixelScale(a.pixel));
    renderPreview(this.previewRoot, a);
    renderStats(this.statsRoot, null, null, "");
    this.renderLayerUi();
    warnBeforeUnload(() => [...this.configs.values()].some(isDirty));
    window.addEventListener("hashchange", () => {
      const name = decodeURIComponent(location.hash.slice(1));
      if (name && name !== this.prefs.current && this.configs.has(name)) this.openConfig(name);
    });
    void this.load();
  }

  private async load(): Promise<void> {
    setStatusLine(this.status, "Loading IsoConf/generator-map/…");
    try {
      const state = await fetchState();
      this.configs = new Map(Object.entries(state.configs).map(([name, files]) => [name, loadMap(files)]));
      const fromHash = decodeURIComponent(location.hash.slice(1));
      const name = [fromHash, this.prefs.current, MAP_TEMPLATE].find((n) => n && this.configs.has(n)) ?? [...this.configs.keys()][0];
      const fixed = [...this.configs.entries()].filter(([, c]) => c.problems.length).map(([n]) => n);
      setStatusLine(
        this.status,
        `${this.configs.size} config${this.configs.size === 1 ? "" : "s"} read` +
          (fixed.length ? ` · fixed when read (save to keep): ${fixed.join(", ")}` : ""),
      );
      if (name) this.openConfig(name);
    } catch (e) {
      setStatusLine(this.status, `Could not read the configs: ${(e as Error).message}`, "error");
    }
  }

  // ---------- configs ----------

  private openConfig(name: string): void {
    this.prefs.current = name;
    if (location.hash.slice(1) !== encodeURIComponent(name)) history.replaceState(null, "", `#${encodeURIComponent(name)}`);
    this.renderInspector();
    this.afterEdit(true);
    this.savePrefs();
  }

  private renderInspector(): void {
    const c = this.current;
    if (!c) {
      this.inspectorRoot.innerHTML = `<p class="empty">No config open.</p>`;
      return;
    }
    const focus = document.activeElement as HTMLElement | null;
    const focusPath = this.inspectorRoot.contains(focus) ? focus?.dataset.path ?? focus?.id : undefined;
    const scroll = this.inspectorRoot.parentElement!.scrollTop;
    renderInspector(this.inspectorRoot, {
      conf: c.conf,
      name: this.prefs.current,
      tab: this.prefs.tab,
      problems: c.problems,
      open: this.open,
      dirty: dirtyFiles(c),
      itemCounts: this.itemCounts(),
      itemFilter: this.prefs.itemFilter,
      jsonFile: this.prefs.jsonFile,
    });
    this.inspectorRoot.parentElement!.scrollTop = scroll;
    if (focusPath) {
      const el = this.inspectorRoot.querySelector<HTMLElement>(`[data-path="${CSS.escape(focusPath)}"]`) ?? document.getElementById(focusPath);
      el?.focus();
    }
    this.updateJson();
  }

  private updateJson(): void {
    const pre = document.getElementById("jsonView");
    if (pre && this.current) pre.textContent = formatMapFile(this.prefs.jsonFile, this.current.conf);
  }

  /** After any change of the open config: list, buttons, JSON, marks, then a new run. */
  private afterEdit(now = false): void {
    renderConfigList(this.listRoot, this.configs, this.prefs.current);
    this.updateButtons();
    this.updateJson();
    renderPipeline(this.pipelineRoot, this.prefs.layer, this.current ? dirtyFiles(this.current) : []);
    this.scheduleGen(now ? 0 : 120);
  }

  private updateButtons(): void {
    const dirty = !!this.current && isDirty(this.current);
    byId<HTMLButtonElement>("btnSave").disabled = !dirty;
    byId<HTMLButtonElement>("btnRevert").disabled = !dirty;
    byId<HTMLButtonElement>("btnSaveAll").disabled = ![...this.configs.values()].some(isDirty);
    const isTemplate = this.prefs.current === MAP_TEMPLATE;
    byId<HTMLButtonElement>("btnDelete").disabled = isTemplate || !this.current;
    byId<HTMLButtonElement>("btnRename").disabled = isTemplate || !this.current;
    document.title = `${dirty ? "• " : ""}${this.prefs.current} · Map Generator`;
  }

  private async save(name = this.prefs.current): Promise<boolean> {
    const c = this.configs.get(name);
    if (!c) return false;
    try {
      const out = await saveConfig(name, formatMapFiles(c.conf));
      c.saved = out.files;
      c.problems = [];
      setStatusLine(
        this.status,
        out.written.length ? `Saved IsoConf/generator-map/${name}/: ${out.written.map((k) => `${k}.json`).join(", ")}` : `${name}: nothing changed`,
      );
      if (name === this.prefs.current) this.renderInspector();
      this.afterEdit();
      return true;
    } catch (e) {
      setStatusLine(this.status, `${name} not saved: ${(e as Error).message}`, "error");
      return false;
    }
  }

  private async saveAll(): Promise<void> {
    const dirty = [...this.configs.entries()].filter(([, c]) => isDirty(c)).map(([n]) => n);
    let ok = 0;
    for (const name of dirty) if (await this.save(name)) ok++;
    if (ok === dirty.length) setStatusLine(this.status, `Saved ${ok} config${ok === 1 ? "" : "s"}: ${dirty.join(", ")}`);
  }

  private revert(): void {
    const c = this.current;
    if (!c) return;
    const fresh = loadMap(c.saved);
    c.conf = fresh.conf;
    c.problems = fresh.problems;
    this.renderInspector();
    this.afterEdit();
    setStatusLine(this.status, `${this.prefs.current}: back to the saved files`);
  }

  private async reload(): Promise<void> {
    if ([...this.configs.values()].some(isDirty) && !confirm("Drop the unsaved changes and read the files again?")) return;
    await this.load();
  }

  private askName(question: string, suggestion: string): string | null {
    const raw = prompt(question, uniqueName(suggestion, this.configs.keys()));
    if (raw === null) return null;
    const name = raw.trim();
    if (!isValidName(name)) {
      setStatusLine(this.status, `"${name}": letters, digits, _ and - only (64 at most)`, "error");
      return null;
    }
    if (this.configs.has(name)) {
      setStatusLine(this.status, `${name}/ already exists`, "error");
      return null;
    }
    return name;
  }

  /** Writes a new folder with `conf` and opens it. */
  private async create(name: string, conf: MapConf, what: string): Promise<boolean> {
    try {
      const out = await saveConfig(name, formatMapFiles(conf), true);
      this.configs.set(name, loadMap(out.files));
      this.configs = new Map(
        [...this.configs.entries()].sort(([a], [b]) => (a === MAP_TEMPLATE ? -1 : b === MAP_TEMPLATE ? 1 : a.localeCompare(b))),
      );
      this.openConfig(name);
      setStatusLine(this.status, `${what} IsoConf/generator-map/${name}/`);
      return true;
    } catch (e) {
      setStatusLine(this.status, `${name}/ not created: ${(e as Error).message}`, "error");
      return false;
    }
  }

  private async newConfig(): Promise<void> {
    const name = this.askName("Name of the new map config (from the game's values):", "map");
    if (!name) return;
    const conf = defaultMapConf();
    conf.world.description = "";
    await this.create(name, conf, "Created");
  }

  private async duplicate(): Promise<void> {
    const c = this.current;
    if (!c) return;
    const name = this.askName(`Copy ${this.prefs.current} (with its unsaved changes) as:`, `${this.prefs.current}-copy`);
    if (name) await this.create(name, structuredClone(c.conf), "Copied to");
  }

  private async rename(): Promise<void> {
    const old = this.prefs.current;
    const c = this.current;
    if (!c || old === MAP_TEMPLATE) return;
    const name = this.askName(`New name for ${old}/:`, old);
    if (!name) return;
    if (!(await this.create(name, c.conf, `Renamed ${old} to`))) return;
    try {
      await deleteConfig(old);
      this.configs.delete(old);
      this.afterEdit();
    } catch (e) {
      setStatusLine(this.status, `${name}/ written, but ${old}/ not deleted: ${(e as Error).message}`, "error");
    }
  }

  private async remove(): Promise<void> {
    const name = this.prefs.current;
    if (name === MAP_TEMPLATE || !confirm(`Delete IsoConf/generator-map/${name}/?`)) return;
    try {
      await deleteConfig(name);
      this.configs.delete(name);
      this.openConfig(MAP_TEMPLATE);
      setStatusLine(this.status, `Deleted ${name}/`);
    } catch (e) {
      setStatusLine(this.status, `${name}/ not deleted: ${(e as Error).message}`, "error");
    }
  }

  // ---------- generation ----------

  /** A new config version after an edit: every block is generated again (the old ones stay shown meanwhile). */
  private scheduleGen(delay = 120): void {
    clearTimeout(this.genTimer);
    this.genTimer = window.setTimeout(() => {
      const c = this.current;
      if (!c) return;
      this.genConf = structuredClone(c.conf);
      this.confId++;
      this.failed.clear();
      this.genError = "";
      this.pool.kick();
      this.updateStats();
    }, delay);
  }

  /** Blocks of the current pixel size in the "Map size" area and on screen, nearest the centre first. */
  private wanted(): { key: string; bx: number; by: number }[] {
    const t = this.view.transform;
    if (!t.w || !t.h) return [];
    const step = this.step, span = BLOCK * step;
    const { x: cx, y: cy } = this.view.centre;
    const half = (this.prefs.area.size * step) / 2;
    const x0 = Math.max(cx - half, t.wx(0)), x1 = Math.min(cx + half, t.wx(t.w));
    const y0 = Math.max(cy - half, t.wy(0)), y1 = Math.min(cy + half, t.wy(t.h));
    if (x0 >= x1 || y0 >= y1) return [];
    const out: { key: string; bx: number; by: number; d: number }[] = [];
    for (let by = Math.floor(y0 / span); by * span < y1; by++) {
      for (let bx = Math.floor(x0 / span); bx * span < x1; bx++) {
        const d = Math.hypot((bx + 0.5) * span - cx, (by + 0.5) * span - cy);
        out.push({ key: blockKey(step, bx, by), bx, by, d });
      }
    }
    return out.sort((p, q) => p.d - q.d);
  }

  /** Called by the pool when a worker is free. */
  private nextJob(): GenJob | null {
    const conf = this.genConf;
    if (!conf) return null;
    const step = this.step, span = BLOCK * step;
    for (const w of this.wanted()) {
      if (this.blocks.get(w.key)?.confId === this.confId) continue;
      if (this.inflight.get(w.key) === this.confId || this.failed.get(w.key) === this.confId) continue;
      this.inflight.set(w.key, this.confId);
      return { key: w.key, confId: this.confId, conf, req: { x: w.bx * span, y: w.by * span, size: BLOCK, step } };
    }
    return null;
  }

  private blockDone(job: GenJob, region: MapRegion | null, error?: string): void {
    if (this.inflight.get(job.key) === job.confId) this.inflight.delete(job.key);
    if (!region) {
      this.failed.set(job.key, job.confId);
      if (job.confId === this.confId) this.genError = `Generation failed: ${(error ?? "").split("\n")[0]}`;
      if (error) console.error(error);
      this.updateStats();
      return;
    }
    const old = this.blocks.get(job.key);
    if (old && old.confId > job.confId) return;
    const [step, bx, by] = job.key.split(":").map(Number);
    const canvas = old?.canvas ?? document.createElement("canvas");
    canvas.width = canvas.height = BLOCK;
    this.blocks.set(job.key, { key: job.key, bx, by, step, region, conf: job.conf, confId: job.confId, canvas, painted: "" });
    if (job.confId === this.confId) this.genError = "";
    this.prune();
    this.scheduleSummary();
    this.view.requestDraw();
    if (!this.prefs.pinned) this.renderTileInfo();
  }

  /**
   * Drops the blocks out of the loaded area (plus one block around it), and
   * the blocks of another pixel size once the current ones are all there.
   */
  private prune(): void {
    const t = this.view.transform;
    const step = this.step;
    const { x: cx, y: cy } = this.view.centre;
    const half = (this.prefs.area.size * step) / 2, margin = BLOCK * step;
    const x0 = Math.max(cx - half, t.wx(0)) - margin, x1 = Math.min(cx + half, t.wx(t.w)) + margin;
    const y0 = Math.max(cy - half, t.wy(0)) - margin, y1 = Math.min(cy + half, t.wy(t.h)) + margin;
    const complete = this.wanted().every((w) => this.blocks.has(w.key));
    let dropped = false;
    for (const b of this.blocks.values()) {
      const span = BLOCK * b.step;
      const inside = b.bx * span < x1 && (b.bx + 1) * span > x0 && b.by * span < y1 && (b.by + 1) * span > y0;
      if (inside && (b.step === step || !complete)) continue;
      this.blocks.delete(b.key);
      dropped = true;
    }
    if (dropped) this.scheduleSummary();
  }

  /** The view moved, zoomed or the area changed: drop, load, draw. */
  private afterView(): void {
    this.prune();
    this.pool.kick();
    this.view.requestDraw();
    this.updateStats();
  }

  /** Current blocks of the newest config they have. */
  private summaryBlocks(): Block[] {
    const step = this.step;
    const cur = [...this.blocks.values()].filter((b) => b.step === step);
    const newest = Math.max(-1, ...cur.map((b) => b.confId));
    return cur.filter((b) => b.confId === newest);
  }

  private scheduleSummary(): void {
    if (this.summaryTimer) return;
    this.summaryTimer = setTimeout(() => {
      this.summaryTimer = 0;
      this.refreshSummary();
    }, 200);
  }

  /** Stats, legend, item counts and colour ranges from the loaded blocks. */
  private refreshSummary(): void {
    const blocks = this.summaryBlocks();
    const layer = layerOf(this.prefs.layer);
    const fields = layer.field ? [...SUMMARY_FIELDS, layer.field] : [...SUMMARY_FIELDS];
    this.summary = joinRegions(blocks.map((b) => b.region), fields);
    this.summaryConf = blocks[0]?.conf ?? null;
    const sig = this.rangesOf(this.summary, this.summaryConf);
    if (sig !== this.rangesSig) {
      this.rangesSig = sig;
      this.view.requestDraw();
    }
    if (this.summary && this.summaryConf) renderLegend(this.legendRoot, this.summary, this.summaryConf, layer);
    this.updateStats();
    this.updateItemCounts();
  }

  /** Colour ranges of the shown layer (rounded: small changes do not paint every block again). */
  private rangesOf(r: MapRegion | null, conf: MapConf | null): string {
    const layer = layerOf(this.prefs.layer);
    if (!r || !conf || (layer.kind !== "level" && layer.kind !== "signed")) return "";
    if (layer.kind === "signed") return fieldRange(r, layer.field!).map((v) => v.toFixed(1)).join();
    const lr = levelRange(r, conf, layer.field as "genLvl" | "genLvl2" | "lvl");
    return [...lr.sea, ...lr.land].map((v) => v.toFixed(1)).join();
  }

  private loadInfo(): LoadInfo {
    const blocks = this.summaryBlocks();
    const loading = this.wanted().filter((w) => this.blocks.get(w.key)?.confId !== this.confId && this.failed.get(w.key) !== this.confId).length;
    return { blocks: blocks.length, loading, ms: blocks.reduce((t, b) => t + b.region.ms, 0) / (blocks.length || 1) };
  }

  private updateStats(): void {
    renderStats(this.statsRoot, this.summary, this.summaryConf, this.genError, this.loadInfo());
  }

  private itemCounts(): Map<number, number> | null {
    return this.summary ? countClasses(this.summary.item) : null;
  }

  /** Item tab badges: tiles of the loaded blocks per item. */
  private updateItemCounts(): void {
    if (this.prefs.tab !== "items") return;
    const counts = this.itemCounts();
    this.inspectorRoot.querySelectorAll<HTMLElement>(".item-count").forEach((b) => {
      const n = counts?.get(Number(b.dataset.item)) ?? 0;
      b.textContent = String(n);
      b.classList.toggle("used", n > 0);
      b.classList.toggle("unused", n === 0);
    });
  }

  /** Paints a block again if the layer, the shade or the colour ranges changed. */
  private ensurePainted(b: Block): void {
    const layer = layerOf(this.prefs.layer);
    const shared = b.conf === this.summaryConf && this.summary;
    const key = `${layer.key}|${this.prefs.overlays.shade}|${shared ? this.rangesSig : "own"}`;
    if (b.painted === key) return;
    b.painted = key;
    const img = new ImageData(BLOCK, BLOCK);
    paintLayer(b.region, b.conf, layer, this.prefs.overlays, img.data, shared || b.region);
    b.canvas.getContext("2d")!.putImageData(img, 0, 0);
  }

  // ---------- layers ----------

  private setLayer(key: string): void {
    const layer = layerOf(key);
    if (layer.key === this.prefs.layer) return;
    this.prefs.layer = layer.key;
    this.renderLayerUi();
    this.refreshSummary();
    this.view.requestDraw();
    this.savePrefs();
  }

  private renderLayerUi(): void {
    const layer = layerOf(this.prefs.layer);
    const step = stepOfLayer(layer.key);
    byId("layerTitle").textContent = `${step.label} · ${layer.label}`;
    byId("layerTitle").title = layer.hint;
    renderPipeline(this.pipelineRoot, layer.key, this.current ? dirtyFiles(this.current) : []);
    if (this.summary && this.summaryConf) renderLegend(this.legendRoot, this.summary, this.summaryConf, layer);
  }

  private setTab(tab: InspectorTab): void {
    this.prefs.tab = tab;
    if (this.prefs.follow && tab !== "json") {
      const step = stepOfLayer(this.prefs.layer);
      if (step.file !== tab) this.setLayer(STEP_LAYER[tab as MapFileKey]);
    }
    this.renderInspector();
    this.inspectorRoot.parentElement!.scrollTop = 0;
    this.savePrefs();
  }

  // ---------- preview area and tiles ----------

  /** The view was dragged (or resized): the centre goes to the fields. */
  private onMove(): void {
    const c = this.view.centre;
    this.prefs.area.x = c.x;
    this.prefs.area.y = c.y;
    syncPreview(this.previewRoot, this.prefs.area);
    this.afterView();
    this.savePrefsSoon();
  }

  /** Wheel or − / +: the next pixel size of PIXEL_STEPS. */
  private zoom(dir: -1 | 1, px: number, py: number): void {
    const now = Math.log(pixelScale(this.prefs.area.pixel));
    let at = 0;
    PIXEL_STEPS.forEach((p, i) => {
      if (Math.abs(Math.log(pixelScale(p)) - now) < Math.abs(Math.log(pixelScale(PIXEL_STEPS[at])) - now)) at = i;
    });
    const near = PIXEL_STEPS[at];
    // Between two steps: the first notch goes to the nearest one on that side.
    let next = PIXEL_STEPS[Math.max(0, Math.min(PIXEL_STEPS.length - 1, at + dir))];
    if (near !== this.prefs.area.pixel && Math.sign(Math.log(pixelScale(near)) - now) === dir) next = near;
    this.setPixel(next, px, py);
  }

  private setPixel(pixel: number, px?: number, py?: number): void {
    pixel = clampPixel(pixel);
    if (pixel === this.prefs.area.pixel) return;
    this.prefs.area.pixel = pixel;
    this.view.zoomTo(pixelScale(pixel), px, py);
    const c = this.view.centre;
    this.prefs.area.x = c.x;
    this.prefs.area.y = c.y;
    syncPreview(this.previewRoot, this.prefs.area);
    this.afterView();
    this.refreshSummary();
    this.savePrefs();
  }

  private setCentre(x: number, y: number): void {
    this.prefs.area.x = x;
    this.prefs.area.y = y;
    this.view.setView(x, y, pixelScale(this.prefs.area.pixel));
    syncPreview(this.previewRoot, this.prefs.area);
    this.afterView();
    this.savePrefs();
  }

  /** The loaded sample of a world tile (current pixel size), or null. */
  private sampleAt(w: { x: number; y: number } | null): { block: Block; col: number; row: number; i: number; x: number; y: number } | null {
    if (!w) return null;
    const step = this.step, span = BLOCK * step;
    const bx = Math.floor(w.x / span), by = Math.floor(w.y / span);
    const block = this.blocks.get(blockKey(step, bx, by));
    if (!block) return null;
    const col = Math.floor((w.x - bx * span) / step), row = Math.floor((w.y - by * span) / step);
    return { block, col, row, i: row * BLOCK + col, x: bx * span + col * step, y: by * span + row * step };
  }

  private pin(x: number, y: number): void {
    const step = this.step;
    const w = { x: Math.floor(x / step) * step, y: Math.floor(y / step) * step };
    const same = this.prefs.pinned && this.prefs.pinned.x === w.x && this.prefs.pinned.y === w.y;
    this.prefs.pinned = same ? null : w;
    this.renderTileInfo();
    this.view.requestDraw();
    this.savePrefs();
  }

  private onHover(t: { x: number; y: number } | null): void {
    this.hover = t;
    const s = this.sampleAt(t);
    if (!t) {
      this.hoverInfo.textContent = this.hoverHint;
    } else if (!s) {
      this.hoverInfo.textContent = `(${t.x}, ${t.y}) · not loaded`;
    } else {
      const r = s.block.region, conf = s.block.conf, i = s.i;
      const b = conf.biomes.biomes[r.biome[i]];
      const it = r.item[i];
      this.hoverInfo.textContent = [
        `(${s.x}, ${s.y})`,
        `lvl ${r.fields.lvl[i].toFixed(1)}`,
        `byte ${r.fields.fLvl[i]}`,
        b ? `${b.name}` : "",
        r.peakType[i] ? ["", "river", "talus", "hill"][r.peakType[i]] : "",
        it >= 0 ? `item ${conf.items.items[it].key}` : "",
      ].filter(Boolean).join(" · ");
    }
    if (!this.prefs.pinned) this.renderTileInfo();
  }

  private renderTileInfo(): void {
    const pinned = this.sampleAt(this.prefs.pinned);
    const s = pinned ?? (this.prefs.pinned ? null : this.sampleAt(this.hover));
    if (!s) return renderTile(this.tileRoot, null, null, null, false);
    renderTile(this.tileRoot, s.block.region, s.block.conf, { x: s.col, y: s.row }, !!pinned);
  }

  /**
   * Tiles bigger than 8 pixels: a gray line on the left and the bottom of each
   * tile, on the loaded blocks only. Edges are rounded like the blocks, so the
   * lines fall on the tile borders.
   */
  private drawTileBorders(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const step = this.step, cell = t.ppt * step;
    if (cell <= 8) return;
    const span = BLOCK * step;
    ctx.save();
    ctx.beginPath();
    let any = false;
    for (const b of this.blocks.values()) {
      if (b.step !== step) continue;
      const x0 = Math.round(t.sx(b.bx * span)), x1 = Math.round(t.sx((b.bx + 1) * span));
      const y0 = Math.round(t.sy(b.by * span)), y1 = Math.round(t.sy((b.by + 1) * span));
      if (x1 < 0 || y1 < 0 || x0 > t.w || y0 > t.h) continue;
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      any = true;
    }
    if (any) {
      ctx.clip();
      ctx.fillStyle = "rgba(110,110,110,.75)";
      // Left edge of each tile column.
      for (let w = Math.floor(t.wx(0) / step) * step; w <= t.wx(t.w); w += step) ctx.fillRect(Math.round(t.sx(w)), 0, 1, t.h);
      // Bottom edge of each tile row: the last pixel row above the next tile.
      for (let w = Math.floor(t.wy(0) / step) * step + step; w <= t.wy(t.h) + step; w += step) ctx.fillRect(0, Math.round(t.sy(w)) - 1, t.w, 1);
    }
    ctx.restore();
  }

  private drawMap(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const step = this.step;
    // Blocks of another pixel size first, under the current ones.
    const blocks = [...this.blocks.values()].sort((a, b) => (a.step === step ? 1 : 0) - (b.step === step ? 1 : 0));
    ctx.imageSmoothingEnabled = false;
    for (const b of blocks) {
      const span = BLOCK * b.step;
      const x0 = Math.round(t.sx(b.bx * span)), x1 = Math.round(t.sx((b.bx + 1) * span));
      const y0 = Math.round(t.sy(b.by * span)), y1 = Math.round(t.sy((b.by + 1) * span));
      if (x1 < 0 || y1 < 0 || x0 > t.w || y0 > t.h) continue;
      this.ensurePainted(b);
      ctx.drawImage(b.canvas, x0, y0, x1 - x0, y1 - y0);
    }
    this.drawTileBorders(ctx, t);

    // The loaded area, when it is smaller than the screen.
    const { x: cx, y: cy } = this.view.centre;
    const half = (this.prefs.area.size * step) / 2;
    const ax0 = t.sx(cx - half), ax1 = t.sx(cx + half), ay0 = t.sy(cy - half), ay1 = t.sy(cy + half);
    if (ax0 > 0 || ay0 > 0 || ax1 < t.w || ay1 < t.h) {
      ctx.strokeStyle = "rgba(255,255,255,.25)";
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(ax0) + 0.5, Math.round(ay0) + 0.5, Math.round(ax1 - ax0), Math.round(ay1 - ay0));
      ctx.setLineDash([]);
    }

    const conf = this.genConf;
    if (conf && this.prefs.overlays.chunks && conf.world.chunkSize * t.ppt >= 6) {
      const cs = conf.world.chunkSize;
      ctx.strokeStyle = "rgba(255,255,255,.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let w = Math.ceil(t.wx(0) / cs) * cs; w <= t.wx(t.w); w += cs) {
        const X = Math.round(t.sx(w)) + 0.5;
        ctx.moveTo(X, 0);
        ctx.lineTo(X, t.h);
      }
      for (let w = Math.ceil(t.wy(0) / cs) * cs; w <= t.wy(t.h); w += cs) {
        const Y = Math.round(t.sy(w)) + 0.5;
        ctx.moveTo(0, Y);
        ctx.lineTo(t.w, Y);
      }
      ctx.stroke();
    }

    const cell = t.ppt * step;
    if (this.prefs.overlays.items && cell >= 5) {
      const rad = Math.max(1.5, cell * 0.22);
      ctx.strokeStyle = "rgba(0,0,0,.55)";
      ctx.lineWidth = 1;
      for (const b of this.blocks.values()) {
        if (b.step !== step) continue;
        const span = BLOCK * step, wx0 = b.bx * span, wy0 = b.by * span;
        const c0 = Math.max(0, Math.floor((t.wx(0) - wx0) / step)), c1 = Math.min(BLOCK - 1, Math.floor((t.wx(t.w) - wx0) / step));
        const r0 = Math.max(0, Math.floor((t.wy(0) - wy0) / step)), r1 = Math.min(BLOCK - 1, Math.floor((t.wy(t.h) - wy0) / step));
        for (let row = r0; row <= r1; row++) {
          for (let col = c0; col <= c1; col++) {
            const it = b.region.item[row * BLOCK + col];
            if (it < 0) continue;
            const c = itemColor(b.conf.items.items[it].key);
            ctx.fillStyle = `rgb(${c.map(Math.round).join(",")})`;
            ctx.beginPath();
            ctx.arc(t.sx(wx0 + (col + 0.5) * step), t.sy(wy0 + (row + 0.5) * step), rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }
    }

    const p = this.prefs.pinned;
    if (p) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.sx(p.x + step / 2), t.sy(p.y + step / 2), Math.max(6, cell), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.hover) {
      const hx = Math.floor(this.hover.x / step) * step, hy = Math.floor(this.hover.y / step) * step;
      const s = Math.max(cell, 3);
      ctx.strokeStyle = "rgba(255,255,255,.8)";
      ctx.lineWidth = 1;
      ctx.strokeRect(t.sx(hx + step / 2) - s / 2, t.sy(hy + step / 2) - s / 2, s, s);
    }
  }

  // ---------- edits ----------

  /** A typed value, or an error to show next to the control. */
  private readValue(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, conf: MapConf): { value?: unknown; error?: string } {
    const kind = el.dataset.kind;
    switch (kind) {
      case "num":
      case "int":
      case "inv": {
        const d = parseNumber(el.value);
        // "inv": the input is the denominator d of 1 / d (0 stays 0).
        const v = kind === "inv" && d !== null ? (d === 0 ? 0 : 1 / d) : d;
        if (v === null) return { error: "not a number" };
        if (kind === "int" && !Number.isInteger(v)) return { error: "a whole number" };
        const min = el.dataset.min !== undefined ? Number(el.dataset.min) : -Infinity;
        const max = el.dataset.max !== undefined ? Number(el.dataset.max) : Infinity;
        if (v < min || v > max) return { error: `between ${min} and ${max}` };
        return { value: v };
      }
      case "expr": {
        const err = checkColorExpr(el.value);
        return err ? { error: err } : { value: el.value.trim() };
      }
      case "ids": {
        const ids = el.value.split(/[\s,]+/).filter(Boolean);
        const known = new Set(conf.biomes.biomes.map((b) => b.id));
        const bad = ids.filter((id) => !known.has(id));
        return bad.length ? { error: `unknown biome id: ${bad.join(", ")}` } : { value: ids };
      }
      case "big":
        return { value: (el as HTMLInputElement).checked ? { period: 400, a: 0.1, t: 0 } : null };
      case "select":
        return { value: el.value };
      default: {
        const path = JSON.parse(el.dataset.path!) as Path;
        if (path.join(".") === "world.seed" && !el.value.trim()) return { error: "the seed cannot be empty" };
        if (path[path.length - 1] === "key" && !el.value.trim()) return { error: "the item key cannot be empty" };
        return { value: el.value };
      }
    }
  }

  private bindInspector(): void {
    const root = this.inspectorRoot;
    byId<HTMLInputElement>("helpToggle").addEventListener("change", (ev) => {
      this.prefs.help = (ev.target as HTMLInputElement).checked;
      root.classList.toggle("show-help", this.prefs.help);
      this.savePrefs();
    });
    byId<HTMLInputElement>("followToggle").addEventListener("change", (ev) => {
      this.prefs.follow = (ev.target as HTMLInputElement).checked;
      this.savePrefs();
    });

    root.addEventListener("input", (ev) => {
      const el = ev.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      const c = this.current;
      if (!c) return;
      if (el.id === "itemFilter") {
        this.prefs.itemFilter = el.value;
        this.savePrefs();
        return this.renderInspector();
      }
      if (el.id === "jsonFile") {
        this.prefs.jsonFile = el.value as MapFileKey;
        this.savePrefs();
        return this.updateJson();
      }
      if (!el.classList.contains("fv")) return;
      const { value, error } = this.readValue(el, c.conf);
      el.classList.toggle("is-bad", !!error);
      if (error) {
        el.title = error;
        setStatusLine(this.status, error, "error");
        return;
      }
      const path = JSON.parse(el.dataset.path!) as Path;
      if (JSON.stringify(getIn(c.conf, path)) === JSON.stringify(value)) return;
      c.conf = setIn(c.conf, path, value);
      // Selects and the big noise change what the tab shows (colours, rows): render it again.
      if (el.dataset.kind === "select" || el.dataset.kind === "big") this.renderInspector();
      else refreshMarks(root, c.conf, dirtyFiles(c));
      this.afterEdit();
    });

    root.addEventListener("click", (ev) => {
      // Opening a noise layer's section shows that layer (on a click: rendering fires toggle too).
      const summary = (ev.target as Element).closest("summary");
      const sec = summary?.parentElement as HTMLDetailsElement | undefined;
      if (summary && sec && !sec.open && this.prefs.follow && sec.dataset.open?.startsWith("noise-")) {
        this.setLayer(NOISE_INFO[sec.dataset.open.slice(6) as NoiseKey].field);
      }
      const tabBtn = (ev.target as Element).closest<HTMLElement>("[data-tab]");
      if (tabBtn && root.contains(tabBtn)) return this.setTab(tabBtn.dataset.tab as InspectorTab);
      const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
      const c = this.current;
      if (!btn || !c) return;
      const conf = c.conf;
      const i = Number(btn.dataset.i);
      let next: MapConf | null = null;
      switch (btn.dataset.act) {
        case "reset":
          next = resetAt(conf, JSON.parse(btn.dataset.path!) as Path);
          break;
        case "reset-file": {
          const file = btn.dataset.file as MapFileKey;
          const d = defaultMapConf();
          next = { ...conf, [file]: d[file] };
          if (file === "world") next.world.description = conf.world.description;
          break;
        }
        case "oct-add": {
          const k = btn.dataset.layer as NoiseKey;
          const octs = conf.noise.layers[k].octaves;
          const last = octs[octs.length - 1];
          next = setIn(conf, ["noise", "layers", k, "octaves", octs.length], { a: last ? last.a / 2 : 1, f: last ? last.f * 2 : 0.1, t: 0 });
          break;
        }
        case "oct-del": {
          const k = btn.dataset.layer as NoiseKey;
          const octs = conf.noise.layers[k].octaves.filter((_, j) => j !== i);
          next = setIn(conf, ["noise", "layers", k, "octaves"], octs);
          break;
        }
        case "type-add": {
          const name = prompt("Name of the new relief type (a copy of Coli):", "Custom")?.trim();
          if (!name) return;
          if (!/^[A-Za-z0-9_-]{1,32}$/.test(name) || conf.relief.types[name]) {
            return setStatusLine(this.status, `"${name}": letters, digits, _ and -, not an existing type`, "error");
          }
          const from = conf.relief.types.Coli ?? Object.values(conf.relief.types)[0];
          next = setIn(conf, ["relief", "types", name], from);
          this.open.add(`type-${name}`);
          break;
        }
        case "type-del": {
          const types = { ...conf.relief.types };
          delete types[btn.dataset.type!];
          next = setIn(conf, ["relief", "types"], types);
          break;
        }
        case "biome-add": {
          const id = prompt("Id of the new biome (letters, digits, _ and -):", "new")?.trim();
          if (!id) return;
          if (!/^[A-Za-z0-9_-]{1,32}$/.test(id) || conf.biomes.biomes.some((b) => b.id === id)) {
            return setStatusLine(this.status, `"${id}": letters, digits, _ and -, not an existing id`, "error");
          }
          next = setIn(conf, ["biomes", "biomes", conf.biomes.biomes.length], {
            id,
            name: id,
            lvlType: Object.keys(conf.relief.types)[0],
            rgb: ["128", "160 - lvl / 4", "96"],
          });
          break;
        }
        case "biome-del":
          next = setIn(conf, ["biomes", "biomes"], conf.biomes.biomes.filter((_, j) => j !== i));
          break;
        case "item-add":
          next = setIn(conf, ["items", "items", conf.items.items.length], {
            b: [this.prefs.itemFilter || conf.biomes.biomes[0].id],
            l: [0, 255],
            flore: { mod: 32, eq: 0, min: 0, max: 255 },
            key: "new_item",
            cFilter: "",
          });
          break;
        case "item-del":
          next = setIn(conf, ["items", "items"], conf.items.items.filter((_, j) => j !== i));
          break;
        case "copy-json":
          void navigator.clipboard.writeText(formatMapFile(this.prefs.jsonFile, conf)).then(
            () => setStatusLine(this.status, `${this.prefs.jsonFile}.json copied`),
            () => setStatusLine(this.status, "Could not copy: no clipboard access", "error"),
          );
          return;
        case "download-json":
          downloadText(`${this.prefs.current}-${this.prefs.jsonFile}.json`, formatMapFile(this.prefs.jsonFile, conf), "application/json");
          return;
        default:
          return;
      }
      if (!next) return;
      c.conf = next;
      this.renderInspector();
      this.afterEdit();
    });
  }

  // ---------- bindings ----------

  private bindHeader(): void {
    byId("btnSave").addEventListener("click", () => void this.save());
    byId("btnSaveAll").addEventListener("click", () => void this.saveAll());
    byId("btnRevert").addEventListener("click", () => this.revert());
    byId("btnReload").addEventListener("click", () => void this.reload());
  }

  private bindSidebar(): void {
    this.listRoot.addEventListener("click", (ev) => {
      const item = (ev.target as Element).closest<HTMLElement>("[data-name]");
      if (item) this.openConfig(item.dataset.name!);
    });
    byId("btnNew").addEventListener("click", () => void this.newConfig());
    byId("btnDuplicate").addEventListener("click", () => void this.duplicate());
    byId("btnRename").addEventListener("click", () => void this.rename());
    byId("btnDelete").addEventListener("click", () => void this.remove());

    this.previewRoot.addEventListener("input", (ev) => {
      const el = ev.target as HTMLInputElement;
      const key = el.dataset.p as keyof PreviewArea | undefined;
      const a = this.prefs.area;
      if (!key) return;
      if (key === "size") {
        a.size = Number(el.value);
        syncPreview(this.previewRoot, a);
        this.afterView();
        return this.savePrefs();
      }
      const value = typedNum(el.value, { min: -1e6, max: 1e6, integer: true }, NaN);
      if (!Number.isFinite(value)) return;
      if (key === "pixel") return this.setPixel(value);
      this.setCentre(key === "x" ? value : a.x, key === "y" ? value : a.y);
    });
    // A typed pixel size of 0 or -1 shows as 1 once the field is left.
    this.previewRoot.addEventListener("change", () => syncPreview(this.previewRoot, this.prefs.area));
    this.previewRoot.addEventListener("click", (ev) => {
      const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
      const a = this.prefs.area;
      if (btn?.dataset.act === "move") {
        const half = Math.round((a.size * this.step) / 2);
        this.setCentre(Math.round(a.x) + Number(btn.dataset.dx) * half, Math.round(a.y) + Number(btn.dataset.dy) * half);
      } else if (btn?.dataset.act === "centre") this.setCentre(0, 0);
    });
    this.tileRoot.addEventListener("click", (ev) => {
      if ((ev.target as Element).closest("[data-act=unpin]")) {
        this.prefs.pinned = null;
        this.renderTileInfo();
        this.view.requestDraw();
        this.savePrefs();
      }
    });

    // <details> toggle does not bubble: listen in the capture phase.
    document.body.addEventListener("toggle", (ev) => {
      const d = ev.target as HTMLDetailsElement;
      const key = d.dataset?.open;
      if (!key) return;
      if (d.open) {
        this.open.add(key);
        this.open.delete(`!${key}`);
      } else {
        this.open.delete(key);
        this.open.add(`!${key}`);
      }
      this.savePrefs();
    }, true);
  }

  private restoreOpen(root: HTMLElement): void {
    root.querySelectorAll<HTMLDetailsElement>("details[data-open]").forEach((d) => {
      const key = d.dataset.open!;
      if (this.open.has(key)) d.open = true;
      else if (this.open.has(`!${key}`)) d.open = false;
    });
  }

  private bindStage(): void {
    const overlaysRoot = byId("overlays");
    overlaysRoot.querySelectorAll<HTMLInputElement>("[data-overlay]").forEach((el) => {
      el.checked = this.prefs.overlays[el.dataset.overlay as keyof Overlays];
    });
    overlaysRoot.addEventListener("change", (ev) => {
      const el = ev.target as HTMLInputElement;
      const key = el.dataset.overlay as keyof Overlays | undefined;
      if (!key) return;
      this.prefs.overlays[key] = el.checked;
      this.view.requestDraw();
      this.savePrefs();
    });
    this.view.bindZoomButtons(byId("zoomOut"), byId("zoomFit"), byId("zoomIn"), () => this.setPixel(1));
    this.pipelineRoot.addEventListener("click", (ev) => {
      const el = ev.target as Element;
      const layer = el.closest<HTMLElement>("[data-layer]")?.dataset.layer;
      if (layer) return this.setLayer(layer);
      const tab = el.closest<HTMLElement>("[data-tab]")?.dataset.tab as InspectorTab | undefined;
      if (tab) this.setTab(tab);
    });
  }

  private bindKeys(): void {
    document.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        if (this.current && isDirty(this.current)) void this.save();
        return;
      }
      if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const names = [...this.configs.keys()];
      const at = names.indexOf(this.prefs.current);
      switch (ev.key) {
        case "ArrowUp":
        case "ArrowDown": {
          const next = names[at + (ev.key === "ArrowUp" ? -1 : 1)];
          if (next) this.openConfig(next);
          break;
        }
        case "ArrowLeft":
        case "ArrowRight":
          this.setLayer(nextLayer(this.prefs.layer, ev.key === "ArrowLeft" ? -1 : 1));
          break;
        case "Escape":
          if (!this.prefs.pinned) return;
          this.prefs.pinned = null;
          this.renderTileInfo();
          this.view.requestDraw();
          break;
        default:
          return;
      }
      ev.preventDefault();
    });
  }

  /** While dragging: saved once the map stops. */
  private savePrefsSoon(): void {
    clearTimeout(this.prefsTimer);
    this.prefsTimer = setTimeout(() => this.savePrefs(), 400);
  }

  private savePrefs(): void {
    clearTimeout(this.prefsTimer);
    this.prefs.open = [...this.open];
    writeLocal(PREFS_KEY, this.prefs);
  }
}
