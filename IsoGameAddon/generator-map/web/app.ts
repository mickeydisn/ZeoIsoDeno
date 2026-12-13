/// <reference lib="dom" />
/**
 * Map Generator: state, loading, saving, shortcuts, and the
 * edit -> generate -> draw cycle. The panels in ui/ render and call back here.
 *
 * The generator is the engine's port of IsoGame/map/factory
 * (lib/engine/generator/map); the City Config Editor grows its cities on
 * the same terrain, drawn by the same map view (lib/web/mapView.ts).
 */
import { byId, downloadText, isTyping, readLocal, setStatusLine, warnBeforeUnload, writeLocal } from "../../lib/web/dom.ts";
import { MapView, type MapViewTransform } from "../../lib/web/mapView.ts";
import { typedNum } from "../../lib/engine/core/num.ts";
import { checkColorExpr, defaultMapConf, formatMapFile, formatMapFiles, NOISE_INFO } from "../../lib/engine/generator/map/conf.ts";
import { countClasses, layerOf, STEP_LAYER, stepOfLayer } from "../../lib/engine/generator/map/layers.ts";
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
import { GenClient } from "./genClient.ts";
import {
  DEFAULT_OVERLAYS,
  type InspectorTab,
  MAP_FILES,
  type MapConf,
  type MapFileKey,
  type MapRegion,
  type MapRegionRequest,
  type NoiseKey,
  type Overlays,
} from "./types.ts";
import { refreshMarks, renderInspector } from "./ui/inspector.ts";
import { itemColor } from "./ui/paint.ts";
import { paintLayer } from "./ui/paint.ts";
import { nextLayer, renderPipeline } from "./ui/pipeline.ts";
import { PREVIEW_SIZES, PREVIEW_STEPS, renderConfigList, renderLegend, renderPreview, renderStats, renderTile } from "./ui/sidebar.ts";

const PREFS_KEY = "generator-map";

interface Prefs {
  current: string;
  region: MapRegionRequest;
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

const DEFAULT_REGION: MapRegionRequest = { x: -128, y: -128, size: 256, step: 1 };
const TABS: InspectorTab[] = ["world", "noise", "relief", "biomes", "items", "json"];

function loadPrefs(): Prefs {
  const base: Prefs = {
    current: MAP_TEMPLATE,
    region: { ...DEFAULT_REGION },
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
  const r = (p.region ?? {}) as Partial<MapRegionRequest>;
  const int = (v: unknown, fb: number) => typedNum(String(v ?? ""), { min: -1e6, max: 1e6, integer: true }, fb);
  return {
    current: typeof p.current === "string" ? p.current : base.current,
    region: {
      x: int(r.x, base.region.x),
      y: int(r.y, base.region.y),
      size: PREVIEW_SIZES.includes(r.size as number) ? r.size as number : base.region.size,
      step: PREVIEW_STEPS.includes(r.step as number) ? r.step as number : base.region.step,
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
  /** Last generated region, and the config it was made with (its biome and item indexes). */
  private region: MapRegion | null = null;
  private regionConf: MapConf | null = null;
  private genError = "";
  private genTimer = 0;
  private hover: { x: number; y: number } | null = null;
  private readonly gen = new GenClient();
  private readonly view = new MapView(byId<HTMLCanvasElement>("map"), {
    onPick: (x, y) => this.pin(x, y),
    onHover: (t) => this.onHover(t),
    overlay: (ctx, at) => this.drawOverlay(ctx, at),
  });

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
    renderPreview(this.previewRoot, this.prefs.region);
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

  private scheduleGen(delay = 120): void {
    clearTimeout(this.genTimer);
    this.genTimer = window.setTimeout(() => void this.generate(), delay);
  }

  private async generate(): Promise<void> {
    const c = this.current;
    if (!c) return;
    const conf = structuredClone(c.conf);
    try {
      const region = await this.gen.generate(conf, { ...this.prefs.region });
      if (!region) return; // replaced by a newer request
      this.region = region;
      this.regionConf = conf;
      this.genError = "";
      this.paint();
      this.updateItemCounts();
    } catch (e) {
      this.genError = `Generation failed: ${(e as Error).message.split("\n")[0]}`;
      console.error(e);
    }
    renderStats(this.statsRoot, this.region, this.regionConf, this.genError);
    this.renderTileInfo();
  }

  private paint(): void {
    const r = this.region, conf = this.regionConf;
    if (!r || !conf) return;
    const layer = layerOf(this.prefs.layer);
    this.view.setImage(r.size, r.size, (rgba) => paintLayer(r, conf, layer, this.prefs.overlays, rgba));
    renderLegend(this.legendRoot, r, conf, layer);
  }

  private itemCounts(): Map<number, number> | null {
    return this.region ? countClasses(this.region.item) : null;
  }

  /** Item tab badges: tiles of the preview per item. */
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

  // ---------- layers ----------

  private setLayer(key: string): void {
    const layer = layerOf(key);
    if (layer.key === this.prefs.layer) return;
    this.prefs.layer = layer.key;
    this.renderLayerUi();
    this.paint();
    this.savePrefs();
  }

  private renderLayerUi(): void {
    const layer = layerOf(this.prefs.layer);
    const step = stepOfLayer(layer.key);
    byId("layerTitle").textContent = `${step.label} · ${layer.label}`;
    byId("layerTitle").title = layer.hint;
    renderPipeline(this.pipelineRoot, layer.key, this.current ? dirtyFiles(this.current) : []);
    if (this.region && this.regionConf) renderLegend(this.legendRoot, this.region, this.regionConf, layer);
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

  private setRegion(patch: Partial<MapRegionRequest>, rerender = true): void {
    this.prefs.region = { ...this.prefs.region, ...patch };
    if (rerender) renderPreview(this.previewRoot, this.prefs.region);
    this.savePrefs();
    this.scheduleGen(60);
  }

  /** Sample (col, row) of a world tile in the region, or null. */
  private sampleOf(w: { x: number; y: number } | null): { x: number; y: number } | null {
    const r = this.region;
    if (!r || !w) return null;
    const dx = w.x - r.x, dy = w.y - r.y;
    if (dx % r.step || dy % r.step) return null;
    const x = dx / r.step, y = dy / r.step;
    return x >= 0 && y >= 0 && x < r.size && y < r.size ? { x, y } : null;
  }

  private pin(x: number, y: number): void {
    const r = this.region;
    if (!r) return;
    const w = { x: r.x + x * r.step, y: r.y + y * r.step };
    const same = this.prefs.pinned && this.prefs.pinned.x === w.x && this.prefs.pinned.y === w.y;
    this.prefs.pinned = same ? null : w;
    this.renderTileInfo();
    this.view.requestDraw();
    this.savePrefs();
  }

  private onHover(t: { x: number; y: number } | null): void {
    this.hover = t;
    const r = this.region, conf = this.regionConf;
    if (!t || !r || !conf) {
      this.hoverInfo.textContent = this.hoverHint;
    } else {
      const i = t.y * r.size + t.x;
      const b = conf.biomes.biomes[r.biome[i]];
      const it = r.item[i];
      this.hoverInfo.textContent = [
        `(${r.x + t.x * r.step}, ${r.y + t.y * r.step})`,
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
    const pinned = this.sampleOf(this.prefs.pinned);
    renderTile(this.tileRoot, this.region, this.regionConf, pinned ?? this.hover, !!pinned);
  }

  private drawOverlay(ctx: CanvasRenderingContext2D, { sx, sy, scale }: MapViewTransform): void {
    const r = this.region, conf = this.regionConf;
    if (!r || !conf) return;
    const cw = ctx.canvas.clientWidth, ch = ctx.canvas.clientHeight;
    const edge = (i: number) => i - 0.5;
    if (this.prefs.overlays.chunks) {
      const cs = conf.world.chunkSize;
      ctx.strokeStyle = "rgba(255,255,255,.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      const span = r.size * r.step;
      for (let w = Math.ceil(r.x / cs) * cs; w <= r.x + span; w += cs) {
        const X = sx(edge((w - r.x) / r.step));
        ctx.moveTo(X, sy(edge(0)));
        ctx.lineTo(X, sy(edge(r.size)));
      }
      for (let w = Math.ceil(r.y / cs) * cs; w <= r.y + span; w += cs) {
        const Y = sy(edge((w - r.y) / r.step));
        ctx.moveTo(sx(edge(0)), Y);
        ctx.lineTo(sx(edge(r.size)), Y);
      }
      ctx.stroke();
    }
    if (this.prefs.overlays.items && scale >= 5) {
      const rad = Math.max(1.5, scale * 0.22);
      const x0 = Math.max(0, Math.floor(-sx(0) / scale)), y0 = Math.max(0, Math.floor(-sy(0) / scale));
      const x1 = Math.min(r.size - 1, x0 + Math.ceil(cw / scale) + 1), y1 = Math.min(r.size - 1, y0 + Math.ceil(ch / scale) + 1);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const it = r.item[y * r.size + x];
          if (it < 0) continue;
          const c = itemColor(conf.items.items[it].key);
          ctx.fillStyle = `rgb(${c.map(Math.round).join(",")})`;
          ctx.beginPath();
          ctx.arc(sx(x), sy(y), rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,.55)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    const p = this.sampleOf(this.prefs.pinned);
    if (p) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), Math.max(6, scale), 0, Math.PI * 2);
      ctx.stroke();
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
      const key = el.dataset.p as keyof MapRegionRequest | undefined;
      if (!key) return;
      if (key === "size" || key === "step") return this.setRegion({ [key]: Number(el.value) });
      const value = typedNum(el.value, { min: -1e6, max: 1e6, integer: true }, this.prefs.region[key]);
      this.setRegion({ [key]: value }, false);
    });
    this.previewRoot.addEventListener("click", (ev) => {
      const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
      const r = this.prefs.region;
      const span = r.size * r.step;
      if (btn?.dataset.act === "move") {
        const half = Math.round(span / 2);
        this.setRegion({ x: r.x + Number(btn.dataset.dx) * half, y: r.y + Number(btn.dataset.dy) * half });
      } else if (btn?.dataset.act === "centre") this.setRegion({ x: -Math.round(span / 2), y: -Math.round(span / 2) });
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
      if (key === "shade") this.paint();
      else this.view.requestDraw();
      this.savePrefs();
    });
    this.view.bindZoomButtons(byId("zoomOut"), byId("zoomFit"), byId("zoomIn"));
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

  private savePrefs(): void {
    this.prefs.open = [...this.open];
    writeLocal(PREFS_KEY, this.prefs);
  }
}
