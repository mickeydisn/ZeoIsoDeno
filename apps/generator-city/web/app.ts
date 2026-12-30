/// <reference lib="dom" />
/**
 * City Config Editor: state, loading, saving, shortcuts, and the
 * edit -> simulate -> draw cycle. The panels in ui/ render and call back here.
 * The map is the nav map (lib/web/map/navMap.ts), the same as the Map
 * Generator's and the World's, with the city drawn over it (ui/stage.ts).
 */
import {
  type CityConf,
  defaultCityConf,
  formatCityConf,
} from "@iso-engine/generator/city/conf.ts";
import {
  byId,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import {
  type BuildingType,
  deleteConfig,
  fetchState,
  saveConfig,
} from "./api.ts";
import {
  clampTerrain,
  isDirty,
  isValidName,
  loadConfText,
  type LoadedConf,
  uniqueName,
} from "@iso-engine/generator/city/model.ts";
import type { SimResult } from "@iso-engine/generator/city/sim/run.ts";
import {
  type TerrainParams,
} from "@iso-engine/generator/city/sim/terrain.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";
import { layerOf } from "@iso-engine/generator/map/layers.ts";
import { loadMap } from "@iso-engine/generator/map/model.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { NavMap, navMapParts } from "../../../libs/web/map/navMap.ts";
import { SimClient } from "./simClient.ts";
import { renderInspector } from "./ui/inspector.ts";
import { type Layers } from "./ui/render.ts";
import { Replay } from "./ui/replay.ts";
import {
  areaCentre,
  renderConfigList,
  renderMapConf,
  renderStats,
} from "./ui/sidebar.ts";
import { CityLayer } from "./ui/stage.ts";
import { bindConfigSection, bindInspector, bindKeys, bindSidebar, bindStage, bindUndo } from "./bindings.ts";
import { CITY_FILTERS, loadPrefs, PREFS_KEY, TEMPLATE } from "./prefs.ts";
import { configFileActions, followHash, pickName, readMessage, showInHash } from "../../../libs/web/configEditor.ts";
import { renderVariations } from "./ui/variations.ts";
import { FileHistories } from "../../../libs/web/history.ts";
import { typingKey } from "../../../libs/web/undoButtons.ts";

const LAYER = layerOf("final");

export class CityApp {
  readonly status = byId("status");
  readonly listRoot = byId<HTMLSelectElement>("configSelect");
  readonly mapConfRoot = byId("mapConfBox");
  private readonly statsRoot = byId("statsBox");
  readonly inspectorRoot = byId("inspector");
  private readonly hoverInfo = byId("hoverInfo");
  private readonly hoverHint = this.hoverInfo.textContent ?? "";

  configs = new Map<string, LoadedConf>();
  readonly histories = new FileHistories<CityConf>();
  refreshUndo = () => {};
  knownTypes: BuildingType[] = [];
  /** Map configs of iso-config/generator-map/, for the preview map. */
  private maps = new Map<string, MapConf>();
  prefs = loadPrefs();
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
  readonly map = new NavMap<null>(navMapParts(), this.prefs.filters, {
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
  readonly replay = new Replay((step) => this.city.setStep(step));

  get current(): LoadedConf | undefined {
    return this.configs.get(this.prefs.current);
  }

  // ---------- start ----------

  start(): void {
    bindConfigSection(this);
    bindSidebar(this);
    bindStage(this);
    bindInspector(this);
    bindKeys(this);
    bindUndo(this);
    this.replay.speedSel.value = this.prefs.speed;
    const v = this.prefs.view;
    this.map.setView(v.x, v.y, v.pixel);
    this.map.setConf(this.mapConf(), true);
    this.renderMapConf();
    renderStats(this.statsRoot, null, "");
    warnBeforeUnload(() => [...this.configs.values()].some(isDirty));
    followHash(this);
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

  async load(): Promise<void> {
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
      const name = pickName(this.configs, this.prefs.current, TEMPLATE);
      setStatusLine(this.status, readMessage(this.configs));
      if (name) this.open(name);
    } catch (e) {
      setStatusLine(
        this.status,
        `Could not read the configs: ${(e as Error).message}`,
        "error",
      );
    }
  }

  // ---------- configs ----------

  open(name: string): void {
    this.prefs.current = name;
    const opened = this.configs.get(name);
    if (opened) this.histories.of(name, opened.conf);
    showInHash(name);
    this.renderInspector();
    this.afterEdit(false);
    this.savePrefs();
  }

  renderInspector(): void {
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
  afterEdit(simulateNow = false): void {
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

  setConf(conf: CityConf): void {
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

  // ---------- what the file actions need (libs/web/configEditor.ts) ----------

  readonly dir = "iso-config/generator-city/";
  readonly template = TEMPLATE;
  readonly savedAs = "file";
  readonly isDirty = isDirty;
  readonly isValidName = isValidName;
  readonly uniqueName = uniqueName;
  readonly fresh = {
    question: "Name of the new config (from the game's defaults):",
    suggestion: "city",
    conf: defaultCityConf,
  };
  readonly file = (name: string) => `${name}.json`;
  readonly saveLabel = this.file;
  readonly saved = (doc: LoadedConf) => loadConfText(doc.savedText);
  readonly erase = deleteConfig;
  get currentName(): string {
    return this.prefs.current;
  }

  async write(name: string, c: LoadedConf): Promise<string> {
    c.savedText = await saveConfig(name, formatCityConf(c.conf));
    return `Saved ${this.dir}${this.file(name)}`;
  }

  async add(name: string, conf: CityConf): Promise<LoadedConf> {
    return loadConfText(await saveConfig(name, formatCityConf(conf), true));
  }

  readonly files = configFileActions<CityConf, LoadedConf>(this);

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
  moveCity(p: { x: number; y: number }): void {
    const half = Math.floor(this.prefs.terrain.size / 2);
    this.setTerrain({ x: Math.floor(p.x) - half, y: Math.floor(p.y) - half });
  }

  gotoCity(): void {
    const c = areaCentre(this.prefs.terrain);
    this.map.setView(c.x + 0.5, c.y + 0.5);
  }

  setTerrain(patch: Partial<TerrainParams>, rerender = true): void {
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

  async variations(): Promise<void> {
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

  private savePrefsSoon(): void {
    clearTimeout(this.prefsTimer);
    this.prefsTimer = window.setTimeout(() => this.savePrefs(), 400);
  }

  savePrefs(): void {
    clearTimeout(this.prefsTimer);
    writeLocal(PREFS_KEY, this.prefs);
  }
}
