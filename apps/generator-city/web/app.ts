/// <reference lib="dom" />
/**
 * City Config Editor: state, loading, saving, shortcuts, and the
 * edit -> simulate -> draw cycle. The panels in ui/ render and call back here.
 * The map is the nav map (lib/web/map/navMap.ts), the same as the Map
 * Generator's and the World's, with the city drawn over it (ui/stage.ts).
 */
import {
  type CityConf,
  type CitySectionKey,
  defaultCityConf,
  formatCityConf,
} from "@iso-engine/generator/city/conf.ts";
import {
  byId,
  downloadText,
  isTyping,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { typedNum } from "@iso-engine/core/num.ts";
import {
  type BuildingType,
  deleteConfig,
  fetchState,
  saveConfig,
} from "./api.ts";
import {
  clampTerrain,
  defaultValue,
  fieldNumber,
  fieldOf,
  getField,
  hexToRgb,
  isDirty,
  isValidName,
  loadConfText,
  type LoadedConf,
  resetSection,
  setField,
  uniqueName,
} from "@iso-engine/generator/city/model.ts";
import type { SimResult } from "@iso-engine/generator/city/sim/run.ts";
import {
  DEFAULT_TERRAIN,
  TERRAIN_RANGES,
  type TerrainParams,
} from "@iso-engine/generator/city/sim/terrain.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";
import { layerOf } from "@iso-engine/generator/map/layers.ts";
import { loadMap } from "@iso-engine/generator/map/model.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import {
  clampPixel,
  type MapFilters,
  readFilters,
} from "@iso-engine/generator/map/view.ts";
import { NavMap, navMapParts } from "../../../libs/web/map/navMap.ts";
import { SimClient } from "./simClient.ts";
import { editDistricts } from "./ui/districts.ts";
import { pathOf, refreshRow, renderInspector } from "./ui/inspector.ts";
import { DEFAULT_LAYERS, type Layers } from "./ui/render.ts";
import { Replay } from "./ui/replay.ts";
import {
  areaCentre,
  renderConfigList,
  renderMapConf,
  renderStats,
} from "./ui/sidebar.ts";
import { CityLayer } from "./ui/stage.ts";
import { renderVariations } from "./ui/variations.ts";
import { FileHistories } from "../../../libs/web/history.ts";
import { mountUndo, typingKey } from "../../../libs/web/undoButtons.ts";

const PREFS_KEY = "tools-city";
const TEMPLATE = "default";
const LAYER = layerOf("final");

/** The city's own toggles of the Map filters panel (the map's Shade stands for the old Relief). */
const CITY_FILTERS: {
  key: Exclude<keyof Layers, "relief">;
  label: string;
  title: string;
  swatch?: string;
}[] = [
  {
    key: "roads",
    label: "Roads",
    title: "Tile colours painted by roads and paths",
  },
  {
    key: "buildings",
    label: "Buildings",
    title: "Tiles covered by buildings, one colour per type",
  },
  {
    key: "frise",
    label: "Frise",
    title: "Frise tiles: locked, no road can start on them",
    swatch: "rgb(226, 165, 58)",
  },
  {
    key: "graph",
    label: "Graph",
    title:
      "Nodes and links of the city graph (main, crossing, connect, building), and the 140-tile reach",
  },
  {
    key: "power",
    label: "Power",
    title: "Power of each node at the end (amber +, blue −)",
  },
];

interface Prefs {
  current: string;
  /** The map config and the city area (a square of the world around the city's start). */
  terrain: TerrainParams;
  /** The nav map: centre (world tiles), pixel size, filters. */
  view: { x: number; y: number; pixel: number };
  filters: MapFilters;
  layers: Layers;
  speed: string;
}

function loadPrefs(): Prefs {
  const base: Prefs = {
    current: TEMPLATE,
    terrain: { ...DEFAULT_TERRAIN },
    view: { ...areaCentre(DEFAULT_TERRAIN), pixel: 2 },
    filters: readFilters({}),
    layers: { ...DEFAULT_LAYERS },
    speed: "10",
  };
  try {
    const p = readLocal(PREFS_KEY) as Partial<Prefs>;
    const terrain = clampTerrain(p.terrain ?? {}, base.terrain);
    const v = (p.view ?? {}) as Partial<Prefs["view"]>;
    const num = (n: unknown, fb: number) =>
      typeof n === "number" && Number.isFinite(n) ? n : fb;
    const centre = areaCentre(terrain);
    return {
      current: typeof p.current === "string" ? p.current : base.current,
      terrain,
      view: {
        x: num(v.x, centre.x),
        y: num(v.y, centre.y),
        pixel: clampPixel(num(v.pixel, base.view.pixel)),
      },
      filters: readFilters(p.filters ?? {}),
      layers: { ...base.layers, ...(p.layers ?? {}) },
      speed: typeof p.speed === "string" ? p.speed : base.speed,
    };
  } catch {
    return base;
  }
}

export class CityApp {
  private readonly status = byId("status");
  private readonly listRoot = byId<HTMLSelectElement>("configSelect");
  private readonly mapConfRoot = byId("mapConfBox");
  private readonly statsRoot = byId("statsBox");
  private readonly inspectorRoot = byId("inspector");
  private readonly hoverInfo = byId("hoverInfo");
  private readonly hoverHint = this.hoverInfo.textContent ?? "";

  private configs = new Map<string, LoadedConf>();
  private readonly histories = new FileHistories<CityConf>();
  private refreshUndo = () => {};
  private knownTypes: BuildingType[] = [];
  /** Map configs of iso-config/generator-map/, for the preview map. */
  private maps = new Map<string, MapConf>();
  private prefs = loadPrefs();
  private result: SimResult | null = null;
  private simError = "";
  private simTimer = 0;
  private readonly sim = new SimClient();
  private prefsTimer = 0;
  /** The city over the map. */
  private readonly city = new CityLayer(
    this.prefs.layers,
    () => this.prefs.terrain,
    () => this.map.requestDraw(),
  );
  /** The nav map (lib/web/map/navMap.ts): the map, the Position and Map filters panels, the + − keys. */
  private readonly map = new NavMap<null>(navMapParts(), this.prefs.filters, {
    layer: () => LAYER,
    newData: () => null,
    onView: () => {
      const c = this.map.centre;
      this.prefs.view = { x: c.x, y: c.y, pixel: this.map.pixel };
      this.savePrefsSoon();
    },
    onHover: (t) => {
      this.hoverInfo.textContent = t
        ? this.city.describe(t.x, t.y) || `world (${t.x}, ${t.y})`
        : this.hoverHint;
    },
    // A click grows the city there: no pinned tile, the start ring shows it.
    onPin: (p) => {
      this.map.setPinned(null);
      if (p) this.moveCity(p);
    },
    draw: (ctx, t) => this.city.draw(ctx, t, this.prefs.filters.shade),
  }, {
    position: {
      buttons:
        `<button type="button" data-act="goto-city" title="Centre the map on the city">Go to the city</button>`,
      onAction: (act) => {
        if (act === "goto-city") this.gotoCity();
      },
    },
    extras: CITY_FILTERS.map((f) => ({
      ...f,
      checked: this.prefs.layers[f.key],
    })),
    onFilter: (key, checked) => {
      if (checked !== undefined && key in this.prefs.layers) {
        this.prefs.layers[key as keyof Layers] = checked;
        this.city.setLayers(this.prefs.layers);
      }
      this.savePrefsSoon();
    },
  });
  private readonly replay = new Replay((step) => this.city.setStep(step));

  private get current(): LoadedConf | undefined {
    return this.configs.get(this.prefs.current);
  }

  // ---------- start ----------

  start(): void {
    this.bindConfigSection();
    this.bindSidebar();
    this.bindStage();
    this.bindInspector();
    this.bindKeys();
    this.bindUndo();
    this.replay.speedSel.value = this.prefs.speed;
    const v = this.prefs.view;
    this.map.setView(v.x, v.y, v.pixel);
    this.map.setConf(this.mapConf(), true);
    this.renderMapConf();
    renderStats(this.statsRoot, null, "");
    warnBeforeUnload(() => [...this.configs.values()].some(isDirty));
    window.addEventListener("hashchange", () => {
      const name = decodeURIComponent(location.hash.slice(1));
      if (name && name !== this.prefs.current && this.configs.has(name)) {
        this.openConfig(name);
      }
    });
    // A city config, a map or a building changed elsewhere: read again, unless edits would be lost.
    configClient.onSettled({ affecting: "generator-city" }, (changes) => {
      if (!changes.some((c) => c.kind !== "run")) return;
      if ([...this.configs.values()].some(isDirty)) {
        setStatusLine(
          this.status,
          "Configs changed elsewhere: Reload to see them (drops the unsaved changes).",
          "error",
        );
      } else void this.load();
    }, { others: true });
    void this.load();
  }

  private async load(): Promise<void> {
    setStatusLine(this.status, "Loading iso-config/generator-city/…");
    try {
      const state = await fetchState();
      this.knownTypes = state.buildingTypes;
      this.maps = new Map(
        Object.entries(state.maps ?? {}).map((
          [name, files],
        ) => [name, loadMap(files).conf]),
      );
      this.map.setConf(this.mapConf(), true);
      this.renderMapConf();
      this.histories.clear();
      this.configs = new Map(
        Object.entries(state.configs).map((
          [name, text],
        ) => [name, loadConfText(text)]),
      );
      const fromHash = decodeURIComponent(location.hash.slice(1));
      const name = [fromHash, this.prefs.current, TEMPLATE].find((n) =>
        n && this.configs.has(n)
      ) ??
        [...this.configs.keys()][0];
      const fixed = [...this.configs.entries()].filter(([, c]) =>
        c.problems.length
      ).map(([n]) =>
        n
      );
      setStatusLine(
        this.status,
        `${this.configs.size} config${
          this.configs.size === 1 ? "" : "s"
        } read` +
          (fixed.length
            ? ` · fixed when read (save to keep): ${fixed.join(", ")}`
            : ""),
      );
      if (name) this.openConfig(name);
    } catch (e) {
      setStatusLine(
        this.status,
        `Could not read the configs: ${(e as Error).message}`,
        "error",
      );
    }
  }

  // ---------- configs ----------

  private openConfig(name: string): void {
    this.prefs.current = name;
    const opened = this.configs.get(name);
    if (opened) this.histories.of(name, opened.conf);
    if (location.hash.slice(1) !== encodeURIComponent(name)) {
      history.replaceState(null, "", `#${encodeURIComponent(name)}`);
    }
    this.renderInspector();
    this.afterEdit(false);
    this.savePrefs();
  }

  private renderInspector(): void {
    const c = this.current;
    if (!c) {
      this.inspectorRoot.innerHTML = `<p class="empty">No config open.</p>`;
      return;
    }
    const focus = document.activeElement?.id;
    renderInspector(this.inspectorRoot, {
      conf: c.conf,
      name: this.prefs.current,
      problems: c.problems,
      knownTypes: this.knownTypes,
    });
    if (focus) document.getElementById(focus)?.focus();
    this.updateJson();
  }

  private updateJson(): void {
    const pre = document.getElementById("jsonView");
    if (pre && this.current) {
      pre.textContent = formatCityConf(this.current.conf);
    }
  }

  /** After any change of the open config: list, buttons, JSON, then a new run. */
  private afterEdit(simulateNow = false): void {
    if (this.current) {
      this.histories.commit(
        this.prefs.current,
        this.current.conf,
        typingKey(),
      );
    }
    this.refreshUndo();
    renderConfigList(this.listRoot, this.configs, this.prefs.current);
    this.updateButtons();
    this.updateJson();
    this.scheduleSim(simulateNow ? 0 : 150);
  }

  private setConf(conf: CityConf): void {
    const c = this.current;
    if (!c) return;
    c.conf = conf;
    this.afterEdit();
  }

  private updateButtons(): void {
    const dirty = !!this.current && isDirty(this.current);
    byId<HTMLButtonElement>("btnSave").disabled = !dirty;
    byId<HTMLButtonElement>("btnRevert").disabled = !dirty;
    byId<HTMLButtonElement>("btnSaveAll").disabled = ![...this.configs.values()]
      .some(isDirty);
    const isTemplate = this.prefs.current === TEMPLATE;
    byId<HTMLButtonElement>("btnDelete").disabled = isTemplate || !this.current;
    byId<HTMLButtonElement>("btnRename").disabled = isTemplate || !this.current;
    document.title = `${
      dirty ? "• " : ""
    }${this.prefs.current} · City Config Editor`;
  }

  private async save(name = this.prefs.current): Promise<boolean> {
    const c = this.configs.get(name);
    if (!c) return false;
    try {
      c.savedText = await saveConfig(name, formatCityConf(c.conf));
      c.problems = [];
      setStatusLine(
        this.status,
        `Saved iso-config/generator-city/${name}.json`,
      );
      if (name === this.prefs.current) this.renderInspector();
      this.afterEdit();
      return true;
    } catch (e) {
      setStatusLine(
        this.status,
        `${name}.json not saved: ${(e as Error).message}`,
        "error",
      );
      return false;
    }
  }

  private async saveAll(): Promise<void> {
    const dirty = [...this.configs.entries()].filter(([, c]) => isDirty(c)).map(
      ([n]) => n,
    );
    let ok = 0;
    for (const name of dirty) if (await this.save(name)) ok++;
    if (ok === dirty.length) {
      setStatusLine(
        this.status,
        `Saved ${ok} config${ok === 1 ? "" : "s"}: ${dirty.join(", ")}`,
      );
    }
  }

  private revert(): void {
    const c = this.current;
    if (!c) return;
    const fresh = loadConfText(c.savedText);
    c.conf = fresh.conf;
    c.problems = fresh.problems;
    this.renderInspector();
    this.afterEdit();
    setStatusLine(this.status, `${this.prefs.current}: back to the saved file`);
  }

  private async reload(): Promise<void> {
    if (
      [...this.configs.values()].some(isDirty) &&
      !confirm("Drop the unsaved changes and read the files again?")
    ) return;
    await this.load();
  }

  private askName(question: string, suggestion: string): string | null {
    const raw = prompt(question, uniqueName(suggestion, this.configs.keys()));
    if (raw === null) return null;
    const name = raw.trim();
    if (!isValidName(name)) {
      setStatusLine(
        this.status,
        `"${name}": letters, digits, _ and - only (64 at most)`,
        "error",
      );
      return null;
    }
    if (this.configs.has(name)) {
      setStatusLine(this.status, `${name}.json already exists`, "error");
      return null;
    }
    return name;
  }

  /** Writes a new file with `conf` and opens it. */
  private async create(
    name: string,
    conf: CityConf,
    what: string,
  ): Promise<boolean> {
    try {
      const text = await saveConfig(name, formatCityConf(conf), true);
      this.configs.set(name, loadConfText(text));
      this.sortConfigs();
      this.openConfig(name);
      setStatusLine(
        this.status,
        `${what} iso-config/generator-city/${name}.json`,
      );
      return true;
    } catch (e) {
      setStatusLine(
        this.status,
        `${name}.json not created: ${(e as Error).message}`,
        "error",
      );
      return false;
    }
  }

  private sortConfigs(): void {
    this.configs = new Map(
      [...this.configs.entries()].sort((
        [a],
        [b],
      ) => (a === TEMPLATE ? -1 : b === TEMPLATE ? 1 : a.localeCompare(b))),
    );
  }

  private async newConfig(): Promise<void> {
    const name = this.askName(
      "Name of the new config (from the game's defaults):",
      "city",
    );
    if (name) await this.create(name, defaultCityConf(), "Created");
  }

  private async duplicate(): Promise<void> {
    const c = this.current;
    if (!c) return;
    const name = this.askName(
      `Copy ${this.prefs.current} (with its unsaved changes) as:`,
      `${this.prefs.current}-copy`,
    );
    if (name) await this.create(name, structuredClone(c.conf), "Copied to");
  }

  private async rename(): Promise<void> {
    const old = this.prefs.current;
    const c = this.current;
    if (!c || old === TEMPLATE) return;
    const name = this.askName(`New name for ${old}.json:`, old);
    if (!name) return;
    if (!(await this.create(name, c.conf, `Renamed ${old} to`))) return;
    try {
      await deleteConfig(old);
      this.configs.delete(old);
      this.afterEdit();
    } catch (e) {
      setStatusLine(
        this.status,
        `${name}.json written, but ${old}.json not deleted: ${
          (e as Error).message
        }`,
        "error",
      );
    }
  }

  private async remove(): Promise<void> {
    const name = this.prefs.current;
    if (
      name === TEMPLATE ||
      !confirm(`Delete iso-config/generator-city/${name}.json?`)
    ) return;
    try {
      await deleteConfig(name);
      this.configs.delete(name);
      this.openConfig(TEMPLATE);
      setStatusLine(this.status, `Deleted ${name}.json`);
    } catch (e) {
      setStatusLine(
        this.status,
        `${name}.json not deleted: ${(e as Error).message}`,
        "error",
      );
    }
  }

  // ---------- simulation ----------

  private scheduleSim(delay = 150): void {
    clearTimeout(this.simTimer);
    this.simTimer = window.setTimeout(() => void this.simulate(), delay);
  }

  private async simulate(): Promise<void> {
    const c = this.current;
    if (!c) return;
    try {
      const out = await this.sim.run([{
        conf: structuredClone(c.conf),
        map: this.mapConf(),
        terrain: { ...this.prefs.terrain },
        start: null,
      }]);
      if (!out) return; // replaced by a newer run
      this.result = out[0];
      this.simError = "";
      this.city.setResult(
        this.result,
        this.result.input.conf.mainBuilding.buildList,
      );
      this.replay.setResult(this.result);
    } catch (e) {
      this.simError = `Simulation failed: ${
        (e as Error).message.split("\n")[0]
      }`;
      console.error(e);
    }
    renderStats(this.statsRoot, this.result, this.simError);
  }

  /** The map config of the map and the city (the game's values when the name is unknown). */
  private mapConf(): MapConf {
    return this.maps.get(this.prefs.terrain.map) ?? defaultMapConf();
  }

  private renderMapConf(): void {
    renderMapConf(this.mapConfRoot, this.prefs.terrain, [...this.maps.keys()]);
  }

  /** The city area becomes the square around world tile p, and the city starts there. */
  private moveCity(p: { x: number; y: number }): void {
    const half = Math.floor(this.prefs.terrain.size / 2);
    this.setTerrain({ x: Math.floor(p.x) - half, y: Math.floor(p.y) - half });
  }

  private gotoCity(): void {
    const c = areaCentre(this.prefs.terrain);
    this.map.setView(c.x + 0.5, c.y + 0.5);
  }

  private setTerrain(patch: Partial<TerrainParams>, rerender = true): void {
    const old = this.prefs.terrain;
    // A new size keeps the city where it is.
    if (patch.size !== undefined && patch.x === undefined) {
      const c = areaCentre(old);
      const half = Math.floor(
        clampTerrain({ ...old, size: patch.size }, old).size / 2,
      );
      patch = { ...patch, x: c.x - half, y: c.y - half };
    }
    this.prefs.terrain = clampTerrain({ ...old, ...patch }, old);
    if (patch.map !== undefined && patch.map !== old.map) {
      this.map.setConf(this.mapConf(), true);
    }
    if (rerender) this.renderMapConf();
    this.map.requestDraw();
    this.savePrefs();
    this.scheduleSim();
  }

  private async variations(): Promise<void> {
    const c = this.current;
    if (!c) return;
    const root = byId("variations");
    root.innerHTML = `<p class="hint">Running…</p>`;
    // The six squares around the preview map.
    const t = this.prefs.terrain;
    const map = this.mapConf();
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
    const inputs = around.map(([dx, dy]) => ({
      conf: structuredClone(c.conf),
      map,
      terrain: { ...t, x: t.x + dx * t.size, y: t.y + dy * t.size },
      start: null,
    }));
    try {
      const out = await this.sim.run(inputs, "variations");
      if (out) renderVariations(root, out);
    } catch (e) {
      root.innerHTML = `<p class="warn-line">${
        (e as Error).message.split("\n")[0]
      }</p>`;
    }
  }

  // ---------- bindings ----------

  private bindConfigSection(): void {
    byId("btnSave").addEventListener("click", () => void this.save());
    byId("btnSaveAll").addEventListener("click", () => void this.saveAll());
    byId("btnRevert").addEventListener("click", () => this.revert());
    byId("btnReload").addEventListener("click", () => void this.reload());
  }

  private bindSidebar(): void {
    this.listRoot.addEventListener("change", () => {
      if (this.listRoot.value) this.openConfig(this.listRoot.value);
    });
    byId("btnNew").addEventListener("click", () => void this.newConfig());
    byId("btnDuplicate").addEventListener("click", () => void this.duplicate());
    byId("btnRename").addEventListener("click", () => void this.rename());
    byId("btnDelete").addEventListener("click", () => void this.remove());

    this.mapConfRoot.addEventListener("input", (ev) => {
      const el = ev.target as HTMLInputElement;
      const key = el.dataset.t as keyof TerrainParams | undefined;
      if (!key) return;
      if (key === "map") return this.setTerrain({ map: el.value }, true);
      const value = typedNum(el.value, {
        min: TERRAIN_RANGES[key].min,
        max: TERRAIN_RANGES[key].max,
      }, this.prefs.terrain[key]);
      const out = document.getElementById(`t-${key}-v`);
      if (out) out.textContent = String(value);
      this.setTerrain({ [key]: value }, false);
    });
    this.mapConfRoot.addEventListener("click", (ev) => {
      const act = (ev.target as Element).closest<HTMLElement>("[data-act]")
        ?.dataset.act;
      if (act === "goto-city") this.gotoCity();
      else if (act === "city-here") this.moveCity(this.map.centre);
      else if (act === "reset-area") {
        this.setTerrain({
          size: DEFAULT_TERRAIN.size,
          buildSize: DEFAULT_TERRAIN.buildSize,
        });
      }
    });

    byId("btnVariations").addEventListener(
      "click",
      () => void this.variations(),
    );
    byId("variations").addEventListener("click", (ev) => {
      const v = (ev.target as Element).closest<HTMLElement>("[data-x]");
      if (!v) return;
      this.setTerrain({ x: +v.dataset.x!, y: +v.dataset.y! });
      this.gotoCity();
    });
  }

  private bindStage(): void {
    this.replay.speedSel.addEventListener("change", () => {
      this.prefs.speed = this.replay.speedSel.value;
      this.savePrefs();
    });
  }

  private bindInspector(): void {
    const root = this.inspectorRoot;
    root.addEventListener("input", (ev) => {
      const c = this.current;
      const el = ev.target as HTMLInputElement;
      if (!c) return;
      if (el.id === "f-description") {
        c.conf = { ...c.conf, description: el.value };
        return this.afterEdit();
      }
      if (el.classList.contains("ds-name") || el.classList.contains("ds-list")) {
        const next = editDistricts(c.conf, el.classList.contains("ds-name") ? "ds-name" : "ds-list", +el.dataset.i!, el.value);
        return next ? this.setConf(next) : undefined;
      }
      if (el.classList.contains("bl-name")) {
        const name = el.value.trim();
        if (!name) return;
        const list = [...c.conf.mainBuilding.buildList];
        list[+el.dataset.i!] = name;
        c.conf = setField(
          c.conf,
          { section: "mainBuilding", key: "buildList" },
          list,
        );
        refreshRow(root, c.conf, { section: "mainBuilding", key: "buildList" });
        return this.afterEdit();
      }
      if (!el.classList.contains("fv")) return;
      const path = pathOf(el);
      const field = fieldOf(path);
      if (!field) return;
      let value: unknown;
      if (field.kind === "bool") value = el.checked;
      else if (field.kind === "color") {
        value = hexToRgb(el.value) ?? getField(c.conf, path);
      } else {
        const cur = getField(c.conf, path) as number;
        value = typedNum(el.value, {
          min: field.min ?? -Infinity,
          max: field.max ?? Infinity,
          integer: field.kind === "int",
        }, cur);
      }
      c.conf = setField(c.conf, path, value);
      refreshRow(root, c.conf, path);
      this.afterEdit();
    });

    // On commit: show the clamped number, and the warnings of the type list.
    root.addEventListener("change", (ev) => {
      const c = this.current;
      const el = ev.target as HTMLInputElement;
      if (!c) return;
      if (el.classList.contains("bl-name") || el.classList.contains("ds-list")) return this.renderInspector();
      if (el.classList.contains("fv") && el.type === "number") {
        const path = pathOf(el);
        const field = fieldOf(path)!;
        const value = fieldNumber(
          field,
          el.value,
          getField(c.conf, path) as number,
        );
        el.value = String(value);
        if (value !== getField(c.conf, path)) {
          c.conf = setField(c.conf, path, value);
          refreshRow(root, c.conf, path);
          this.afterEdit();
        }
      }
    });

    root.addEventListener("click", (ev) => {
      const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
      const c = this.current;
      if (!btn || !c) return;
      const act = btn.dataset.act;
      const listPath = {
        section: "mainBuilding" as CitySectionKey,
        key: "buildList",
      };
      const list = [...c.conf.mainBuilding.buildList];
      const i = Number(btn.dataset.i);
      const districts = editDistricts(c.conf, act!, i);
      if (districts) c.conf = districts;
      switch (districts ? "districts" : act) {
        case "districts":
          break;
        case "reset-field": {
          const path = pathOf(btn);
          c.conf = setField(c.conf, path, defaultValue(path));
          break;
        }
        case "reset-section":
          c.conf = resetSection(c.conf, btn.dataset.section as CitySectionKey);
          break;
        case "bl-add":
          list.push(
            this.knownTypes.find((k) => !list.includes(k.id))?.id ??
              list[list.length - 1],
          );
          c.conf = setField(c.conf, listPath, list);
          break;
        case "bl-del":
          if (list.length < 2) return;
          list.splice(i, 1);
          c.conf = setField(c.conf, listPath, list);
          break;
        case "bl-up":
          if (i < 1) return;
          [list[i - 1], list[i]] = [list[i], list[i - 1]];
          c.conf = setField(c.conf, listPath, list);
          break;
        case "copy-json":
          void navigator.clipboard.writeText(formatCityConf(c.conf)).then(
            () => setStatusLine(this.status, "JSON copied"),
            () =>
              setStatusLine(
                this.status,
                "Could not copy: no clipboard access",
                "error",
              ),
          );
          return;
        case "download-json":
          downloadText(
            `${this.prefs.current}.json`,
            formatCityConf(c.conf),
            "application/json",
          );
          return;
        default:
          return;
      }
      this.renderInspector();
      this.afterEdit();
    });
  }

  private bindUndo(): void {
    const step = (way: "undo" | "redo") => {
      const c = this.current;
      if (!c || !this.histories.stepInto(this.prefs.current, c, way)) return;
      this.renderInspector();
      this.afterEdit();
    };
    this.refreshUndo = mountUndo({
      before: byId("btnRevert"),
      undo: () => step("undo"),
      redo: () => step("redo"),
      canUndo: () => this.histories.can(this.prefs.current, "undo"),
      canRedo: () => this.histories.can(this.prefs.current, "redo"),
      seal: () => this.histories.seal(this.prefs.current),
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
          this.replay.go(this.replay.step - 1);
          break;
        case "ArrowRight":
          this.replay.go(this.replay.step + 1);
          break;
        case "Home":
          this.replay.go(0);
          break;
        case "End":
          this.replay.go(Infinity);
          break;
        case " ":
          this.replay.toggle();
          break;
        default:
          return;
      }
      ev.preventDefault();
    });
  }

  private savePrefsSoon(): void {
    clearTimeout(this.prefsTimer);
    this.prefsTimer = window.setTimeout(() => this.savePrefs(), 400);
  }

  private savePrefs(): void {
    clearTimeout(this.prefsTimer);
    writeLocal(PREFS_KEY, this.prefs);
  }
}
