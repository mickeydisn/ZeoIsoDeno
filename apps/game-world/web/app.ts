/// <reference lib="dom" />
/**
 * World: the saved worlds, and an endless map of the open one.
 *
 * A world is a map config (drawn by the Map Generator's engine,
 * @iso-engine/generator/map) plus the tiles the game saved in its db
 * (iso-game/map/persistence, read by worldFiles.ts). The map is the Map
 * Generator's, with the same filters: lib/web/map/blockMap.ts (blocks, workers,
 * filters) and lib/web/map/mapFilters.ts (the Map filters panel). At one sample per
 * tile, each block also reads the saved tiles it covers: their colour and
 * level replace the generated ones, and the Tile section shows what was saved.
 * The World's own filters (saved chunks, frise, block, custom items) are
 * drawn here through the map's hooks.
 */
import {
  byId,
  isTyping,
  readLocal,
  setStatusLine,
  warnBeforeUnload,
  writeLocal,
} from "../../../libs/web/dom.ts";
import { AssetImages } from "../../../libs/web/asset/assetStack.ts";
import { AssetPicker } from "../../../libs/web/asset/assetPicker.ts";
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import { typedNum } from "@iso-engine/core/num.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { layerOf } from "@iso-engine/generator/map/layers.ts";
import { itemColor } from "@iso-engine/generator/map/paint.ts";
import {
  chunkOf,
  chunkSpan,
  customItemKeys,
  deltaSummary,
  isValidWorldName,
  savedBounds,
  WORLD_DEFAULT,
} from "@iso-engine/world/model.ts";
import {
  type MapBlock,
  type MapSample,
  rgbMix,
  type Tile,
  type WorldTransform,
} from "../../../libs/web/map/blockMap.ts";
import { NavMap, navMapParts } from "../../../libs/web/map/navMap.ts";
import { type EngineState, EngineClient } from "./engine.ts";
import { TopDownRenderer } from "./render/topDown.ts";
import { regionCovers, visibleTiles, withMargin } from "@iso-engine/world/topdown.ts";
import type { ToScreen } from "@iso-game/protocol/toScreen.ts";
import { mountCellPanel, withItem } from "./ui/cellPanel.ts";
import { Toolbar } from "./ui/toolbar.ts";
import { mountSyncBar, pushedText } from "./ui/syncBar.ts";
import {
  brushArea,
  defaultToolState,
  shortcutList,
  stepBrush,
  toolClick,
  toolDef,
  toolForKey,
  toolHint,
  toolProblem,
  type ToolId,
  toolSetup,
} from "./tools.ts";
import {
  createWorld,
  deleteWorld,
  fetchAssets,
  fetchDeltas,
  fetchState,
  fetchWorld,
  imageUrl,
} from "./api.ts";
import {
  BLOCK,
  type ChunkSummary,
  clampPixel,
  DEFAULT_SAVED_FILTERS,
  type DeltaData,
  type MapConf,
  type MapFiles,
  type MapFilters,
  type MapRegion,
  PIXEL_STEPS,
  pixelScale,
  readFilters,
  type SavedFilters,
  type WorldInfo,
  type WorldState,
  type WorldView as SavedView,
} from "./types.ts";
import {
  type LoadInfo,
  renderLoaded,
  renderWorldInfo,
} from "./ui/inspector.ts";
import {
  renderConfigOptions,
  renderTile,
  renderWorldList,
  type SavedState,
} from "./ui/sidebar.ts";

const PREFS_KEY = "game-world";

interface Prefs {
  current: string;
  /** Where each world was left. */
  views: Record<string, SavedView>;
  /** The map's filters, the same as the Map Generator's. */
  filters: MapFilters;
  /** The World's own filters. */
  saved: SavedFilters;
}

const DEFAULT_VIEW: SavedView = { x: 0, y: 0, pixel: 2, pinned: null };

/** The World's data of a block: its saved tiles. */
interface Saved {
  /** Saved tiles of the block by sample index (one sample per tile only); null until read. */
  deltas: Map<number, DeltaData | null> | null;
  /** Saved tiles holding items the generator did not put there: sample index, item keys. */
  custom: { i: number; keys: string[] }[];
}

type Block = MapBlock<Saved>;

const chunkKey = (cx: number, cy: number) => `${cx},${cy}`;

function loadPrefs(): Prefs {
  const p = readLocal(PREFS_KEY) as Partial<Prefs> & {
    overlays?: Record<string, unknown>;
    contourStep?: number;
    steepDiff?: number;
  };
  const int = (v: unknown, fb: number) =>
    typedNum(String(v ?? ""), { min: -1e7, max: 1e7, integer: true }, fb);
  const views: Record<string, SavedView> = {};
  for (const [name, raw] of Object.entries(p.views ?? {})) {
    const v = (raw ?? {}) as Partial<SavedView>;
    const pin =
      v.pinned && Number.isFinite(v.pinned.x) && Number.isFinite(v.pinned.y)
        ? { x: int(v.pinned.x, 0), y: int(v.pinned.y, 0) }
        : null;
    views[name] = {
      x: int(v.x, 0),
      y: int(v.y, 0),
      pixel: clampPixel(int(v.pixel, DEFAULT_VIEW.pixel)),
      pinned: pin,
    };
  }
  // Older prefs kept every filter in `overlays`, and the two numbers apart.
  const old = {
    ...(p.overlays ?? {}),
    contourStep: p.contourStep,
    steepDiff: p.steepDiff,
  };
  const savedRaw = { ...old, ...(p.saved ?? {}) } as Record<string, unknown>;
  const saved = { ...DEFAULT_SAVED_FILTERS };
  for (const k of Object.keys(saved) as (keyof SavedFilters)[]) {
    if (typeof savedRaw[k] === "boolean") saved[k] = savedRaw[k] as boolean;
  }
  return {
    current: typeof p.current === "string" ? p.current : WORLD_DEFAULT,
    views,
    filters: readFilters({ ...old, ...(p.filters ?? {}) }),
    saved,
  };
}

/** The world map shows one layer: the game's tiles. */
const LAYER = layerOf("final");

/** Tint of the Frise and Block filters, and its alpha. */
const FRISE_RGBA = [40, 110, 255, 0.4] as const;
const BLOCK_RGBA = [230, 40, 40, 0.4] as const;
const css = ([r, g, b]: readonly number[]) => `rgb(${r}, ${g}, ${b})`;

/** The key of the item the generator put on sample i, or null. */
const genItemKey = (r: MapRegion, conf: MapConf, i: number): string | null =>
  r.item[i] >= 0 ? conf.items.items[r.item[i]]?.key ?? null : null;

/** Keys of the custom items on sample i of a block. */
const customOf = (b: Block, i: number): string[] =>
  b.data.custom.find((c) => c.i === i)?.keys ?? [];

export class WorldApp {
  private readonly status = byId("status");
  private readonly listRoot = byId<HTMLSelectElement>("configSelect");
  private readonly tileRoot = byId("tileBox");
  private readonly hoverInfo = byId("hoverInfo");

  private prefs = loadPrefs();
  private worlds: WorldInfo[] = [];
  private configs: Record<string, Partial<MapFiles>> = {};
  /** The open world and its map config. */
  private world: WorldState | null = null;
  private conf: MapConf | null = null;
  private problems: string[] = [];
  /** Each opening of a world: saved tiles read for an older one are dropped. */
  private openId = 0;
  /** Saved chunks of the open world, by chunkKey. */
  private chunks = new Map<string, ChunkSummary>();
  private readError = "";
  private loadedTimer = 0;
  private prefsTimer = 0;
  /** Hides the new world fields (set in bindSidebar). */
  private closeNew = () => {};

  /** The game engine of the open world (a worker), and what it draws on the map. */
  private readonly engineStatus = byId("engineStatus");
  private cell: ToScreen["cellDetail"] | null = null;
  private regionTimer = 0;
  private retryTimer = 0;
  private toolTimer = 0;
  private syncTimer = 0;

  /** The toolbar's state (Select by default), and what the engine says is not synced yet. */
  private readonly tools = defaultToolState();
  private pending = 0;
  private syncing = false;
  private readonly toolbar = new Toolbar(byId("toolbar"), this.tools, {
    onTool: (id) => this.setTool(id),
    onChange: () => this.toolChanged(),
  });
  private readonly cellPanel = mountCellPanel(byId("cellPanel"), {
    onEdit: (x, y, edit) => this.engine.editTile(x, y, edit),
    onReset: (x, y) => this.engine.resetTiles(x, y, 1),
    onAddItem: (anchor, x, y) => void this.pickItem(anchor, x, y),
    onGoto: (x, y) => this.map.setView(x + 0.5, y + 0.5, Math.max(1, this.v.pixel)),
  });
  private readonly syncBar = mountSyncBar(() => this.syncToServer());

  /** The asset picker of the Cell panel (labels read on first use). */
  private assetLabels: AssetLabelInfo[] | null = null;
  private readonly images = new AssetImages([], imageUrl, () => this.picker.refresh());
  private readonly picker = new AssetPicker(this.images, [], byId("pickerHost"));

  private readonly topDown = new TopDownRenderer(() => this.map.requestDraw());
  private readonly engine = new EngineClient({
    onState: (st, detail) => this.onEngineState(st, detail),
    onReady: (e) => {
      // Ask what is on screen, and the selected cell again.
      this.cellPanel.render(this.cell, "ready");
      this.setPending(e.pending);
      this.requestRegion(true);
      const p = this.v.pinned;
      if (p) this.engine.select(p.x, p.y);
      // A new worker knows no tool: tell it the active one, and read its building list.
      this.engine.sendAll(toolSetup(this.tools));
      void this.engine.buildingList().then((list) => this.toolbar.setBuildings(list));
    },
    onSync: (e) => this.onSync(e),
    onTool: (e) => this.onToolExecuted(e),
    onRegion: (e) => {
      this.topDown.setRegion(e.region, e.loaded, e.buildings, e.cities);
      this.map.requestDraw();
      // Some chunks still read their saved tiles: ask again shortly.
      if (!e.loaded) {
        clearTimeout(this.retryTimer);
        this.retryTimer = window.setTimeout(() => this.requestRegion(true), 400);
      }
    },
    onCell: (c) => {
      this.cell = c;
      this.cellPanel.render(c, this.engine.state);
    },
    onEntities: (e) => {
      this.topDown.setEntities(e.entities);
      this.showEngineStatus();
    },
  });

  /** The nav map (lib/web/map/navMap.ts): the map, the Position and Map filters panels, the + − keys. */
  private readonly map = new NavMap<Saved>(navMapParts(), this.prefs.filters, {
    layer: () => LAYER,
    newData: () => ({ deltas: null, custom: [] }),
    onBlock: (b) => {
      if (b.step === 1) void this.readDeltas(b);
      this.renderTileInfo();
    },
    onLoad: () => this.scheduleLoaded(),
    onView: () => this.onView(),
    onHover: (t, s) => this.onHover(t, s),
    onPin: (p) => this.onPin(p),
    dataKey: (b) => b.data.deltas ? b.data.deltas.size : -1,
    levels: (b, lvl) => {
      if (b.data.deltas) {
        for (const [i, d] of b.data.deltas) {
          if (d?.lvl !== undefined) lvl[i] = d.lvl;
        }
      }
    },
    paintKey: () => `${this.prefs.saved.frise}|${this.prefs.saved.block}`,
    paint: (b, px) => this.paintSaved(b, px),
    draw: (ctx, t) => {
      this.topDown.drawTiles(ctx, t);
      this.drawSaved(ctx, t);
      // Entities move between two events: keep drawing while one glides.
      if (this.topDown.drawOverlays(ctx, t)) {
        requestAnimationFrame(() => this.map.requestDraw());
      }
      this.drawBrush(ctx, t);
    },
  }, {
    position: {
      buttons:
        `<button type="button" data-act="saved" title="Show every saved chunk">Saved area</button>`,
      hint: (map) => (map.step > 1 ? "Saved tiles shown by chunk." : ""),
      onAction: (act) => {
        if (act === "saved") this.showSaved();
      },
    },
    extras: [
      {
        key: "saved",
        label: "Saved",
        title: "Border of the chunks saved in the world's db",
        checked: this.prefs.saved.saved,
      },
      {
        key: "frise",
        label: "Frise",
        title:
          "Saved tiles with isFrise (blue). Shown at one sample per tile (pixel size 1 and more).",
        swatch: css(FRISE_RGBA),
        checked: this.prefs.saved.frise,
      },
      {
        key: "block",
        label: "Block",
        title:
          "Saved tiles with isBlock (red). Shown at one sample per tile (pixel size 1 and more).",
        swatch: css(BLOCK_RGBA),
        checked: this.prefs.saved.block,
      },
      {
        key: "customItems",
        label: "Custom items",
        title:
          "A dot on the saved tiles that hold an item the generator did not put there. Shown at one sample per tile.",
        checked: this.prefs.saved.customItems,
      },
      {
        key: "buildings",
        label: "Buildings",
        title: "Engine: the tiles and outline of the buildings, with their name. Needs the map zoomed in.",
        checked: this.prefs.saved.buildings,
      },
      {
        key: "cities",
        label: "Cities",
        title: "Engine: the city centre, its name and its road nodes. Needs the map zoomed in.",
        checked: this.prefs.saved.cities,
      },
      {
        key: "entities",
        label: "Entities",
        title: "Engine: the citizens, moving. Needs the map zoomed in.",
        checked: this.prefs.saved.entities,
      },
      {
        key: "changed",
        label: "Changed tiles",
        title: "Engine: the tiles that differ from the generated original (pink). Needs the map zoomed in.",
        checked: this.prefs.saved.changed,
      },
    ],
    onFilter: (key, checked) => {
      const s = this.prefs.saved;
      if (checked !== undefined && key in s) {
        s[key as keyof SavedFilters] = checked;
        this.topDown.setLayers({ ...s });
      }
      this.savePrefsSoon();
    },
  });

  /** The view of the open world (kept in the prefs). */
  private get v(): SavedView {
    const name = this.prefs.current;
    return (this.prefs.views[name] ??= { ...DEFAULT_VIEW });
  }

  // ---------- start ----------

  start(): void {
    this.bindHeader();
    this.bindSidebar();
    this.bindKeys();
    this.topDown.setLayers({ ...this.prefs.saved });
    this.cellPanel.render(null, this.engine.state);
    this.syncBar.set(0, false);
    byId("keysHelp").textContent = shortcutList();
    this.hoverInfo.textContent = this.baseHint();
    // Changes wait in this browser until pushed: warn before the page is left.
    warnBeforeUnload(() => this.pending > 0);
    window.addEventListener("pagehide", () => this.engine.stop());
    // Where the last world was left, before the canvas' first resize reports a view.
    this.map.setPinned(this.v.pinned);
    this.map.setView(this.v.x, this.v.y, this.v.pixel);
    this.renderPanels();
    window.addEventListener("hashchange", () => {
      const name = decodeURIComponent(location.hash.slice(1));
      if (
        name && name !== this.prefs.current &&
        this.worlds.some((w) => w.name === name)
      ) void this.openWorld(name);
    });
    void this.load();
  }

  private async load(): Promise<void> {
    setStatusLine(this.status, "Reading the worlds…");
    try {
      const state = await fetchState();
      this.worlds = state.worlds;
      this.configs = state.configs;
      renderConfigOptions(
        byId<HTMLSelectElement>("newConfig"),
        Object.keys(this.configs),
      );
      const fromHash = decodeURIComponent(location.hash.slice(1));
      const name = [fromHash, this.prefs.current, WORLD_DEFAULT].find((n) =>
        n && this.worlds.some((w) =>
          w.name === n
        )
      ) ?? this.worlds[0]?.name;
      this.renderWorlds();
      if (name) await this.openWorld(name, true);
    } catch (e) {
      setStatusLine(
        this.status,
        `Could not read the worlds: ${(e as Error).message}`,
        "error",
      );
    }
  }

  // ---------- worlds ----------

  private renderWorlds(): void {
    renderWorldList(this.listRoot, this.worlds, this.prefs.current);
    byId<HTMLButtonElement>("btnDelete").disabled = !this.world ||
      this.world.info.isDefault;
  }

  /** Reads a world (its info, map config, saved chunks) and shows it where it was left. */
  private async openWorld(name: string, reload = false): Promise<void> {
    if (name === this.prefs.current && this.world && !reload) return;
    this.savePrefs();
    this.prefs.current = name;
    if (location.hash.slice(1) !== encodeURIComponent(name)) {
      history.replaceState(null, "", `#${encodeURIComponent(name)}`);
    }
    this.renderWorlds();
    setStatusLine(this.status, `Opening ${name}…`);
    try {
      const world = await fetchWorld(name);
      if (this.prefs.current !== name) return; // another world was opened meanwhile
      const { conf, problems } = parseMapFiles(world.files);
      this.world = world;
      this.conf = conf;
      this.problems = problems;
      this.chunks = new Map(world.chunks.map((c) => [chunkKey(c.cx, c.cy), c]));
      const i = this.worlds.findIndex((w) => w.name === name);
      if (i >= 0) this.worlds[i] = world.info;
      // Every block is generated again for this world.
      this.openId++;
      this.readError = "";
      const v = this.v;
      this.map.setPinned(v.pinned);
      this.map.setView(v.x, v.y, v.pixel);
      this.map.setConf(conf, true);
      this.renderWorlds();
      this.renderPanels();
      setStatusLine(this.status, "");
      document.title = `${name} · World`;
      this.startEngine(name);
    } catch (e) {
      setStatusLine(
        this.status,
        `Could not open ${name}: ${(e as Error).message}`,
        "error",
      );
    }
  }

  private async create(ev: Event): Promise<void> {
    ev.preventDefault();
    const nameEl = byId<HTMLInputElement>("newName");
    const name = nameEl.value.trim();
    const config = byId<HTMLSelectElement>("newConfig").value;
    if (!isValidWorldName(name)) {
      return setStatusLine(
        this.status,
        `"${name}": letters, digits, _ and - only (64 at most)`,
        "error",
      );
    }
    if (this.worlds.some((w) => w.name === name)) {
      return setStatusLine(
        this.status,
        `The world ${name} already exists`,
        "error",
      );
    }
    if (!config) {
      return setStatusLine(this.status, "Pick a map config", "error");
    }
    try {
      const world = await createWorld(
        name,
        config,
        byId<HTMLInputElement>("newDesc").value,
      );
      this.worlds.push(world.info);
      this.worlds.sort((
        a,
        b,
      ) => (a.isDefault ? -1 : b.isDefault ? 1 : a.name.localeCompare(b.name)));
      this.closeNew();
      nameEl.value = "";
      byId<HTMLInputElement>("newDesc").value = "";
      await this.openWorld(name);
      setStatusLine(
        this.status,
        `Created ${world.info.file} from the map config ${config}`,
      );
    } catch (e) {
      setStatusLine(
        this.status,
        `${name} not created: ${(e as Error).message}`,
        "error",
      );
    }
  }

  private async remove(): Promise<void> {
    const w = this.world?.info;
    if (
      !w || w.isDefault ||
      !confirm(
        `Delete the world ${w.name} (${w.file}, ${w.tiles} saved tiles)?`,
      )
    ) return;
    try {
      await deleteWorld(w.name);
      this.worlds = this.worlds.filter((x) => x.name !== w.name);
      delete this.prefs.views[w.name];
      this.world = null;
      await this.openWorld(WORLD_DEFAULT);
      setStatusLine(this.status, `Deleted ${w.file}`);
    } catch (e) {
      setStatusLine(
        this.status,
        `${w.name} not deleted: ${(e as Error).message}`,
        "error",
      );
    }
  }

  // ---------- saved tiles ----------

  /** The block's saved tiles: read only when one of its chunks has some. */
  private async readDeltas(b: Block): Promise<void> {
    const world = this.world, conf = this.conf, openId = this.openId;
    if (!world || !conf) return;
    const cs = conf.world.chunkSize, span = BLOCK;
    const x0 = b.bx * span, y0 = b.by * span;
    const [cx0, cx1] = chunkSpan(x0, x0 + span, cs),
      [cy0, cy1] = chunkSpan(y0, y0 + span, cs);
    let any = false;
    for (let cy = cy0; cy <= cy1 && !any; cy++) {
      for (let cx = cx0; cx <= cx1 && !any; cx++) {
        any = this.chunks.has(chunkKey(cx, cy));
      }
    }
    const map = new Map<number, DeltaData | null>();
    if (any) {
      try {
        for (
          const d of await fetchDeltas(
            world.info.name,
            x0,
            y0,
            x0 + span,
            y0 + span,
            cs,
          )
        ) map.set((d.y - y0) * BLOCK + (d.x - x0), d.data);
      } catch (e) {
        if (openId === this.openId) {
          this.readError = `Saved tiles not read: ${(e as Error).message}`;
        }
        return this.scheduleLoaded();
      }
    }
    if (openId !== this.openId || !this.map.isLive(b)) return;
    b.data.deltas = map;
    b.data.custom = [];
    for (const [i, d] of map) {
      const keys = customItemKeys(d, genItemKey(b.region, conf, i));
      if (keys.length) b.data.custom.push({ i, keys });
    }
    this.map.requestDraw();
    this.renderTileInfo();
    this.scheduleLoaded();
  }

  /** The saved colour of a tile replaces the generated one; Frise and Block tint the tiles. */
  private paintSaved(b: Block, px: Uint8ClampedArray): void {
    if (!b.data.deltas) return;
    const o = this.prefs.saved;
    for (const [i, d] of b.data.deltas) {
      if (!d) continue;
      if (d.color) { for (let c = 0; c < 3; c++) px[i * 4 + c] = d.color[c]; }
      if (o.block && d.isBlock) rgbMix(px, i, BLOCK_RGBA);
      if (o.frise && d.isFrise) rgbMix(px, i, FRISE_RGBA);
    }
  }

  /** Saved chunks (their border, a filled square when too small) and custom items. */
  private drawSaved(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const conf = this.conf;
    if (!conf) return;
    const cs = conf.world.chunkSize, o = this.prefs.saved;
    const vx0 = t.wx(0), vx1 = t.wx(t.w), vy0 = t.wy(0), vy1 = t.wy(t.h);

    if (o.saved && this.chunks.size) {
      const accent =
        getComputedStyle(document.documentElement).getPropertyValue("--accent")
          .trim() || "#e0a030";
      ctx.save();
      ctx.fillStyle = accent;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      for (const c of this.chunks.values()) {
        const x0 = c.cx * cs, y0 = c.cy * cs;
        if (x0 + cs < vx0 || x0 > vx1 || y0 + cs < vy0 || y0 > vy1) continue;
        const [x, y, w, h] = this.map.rect(t, x0, y0, x0 + cs, y0 + cs);
        if (w >= 6) {
          ctx.globalAlpha = 0.8;
          ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        } else {
          ctx.globalAlpha = 0.5;
          ctx.fillRect(x, y, Math.max(1, w), Math.max(1, h));
        }
      }
      ctx.restore();
    }

    if (o.customItems && this.map.step === 1) {
      // A dot on each saved tile holding an item the generator did not put there, coloured by its first item.
      const r = Math.max(1.5, t.ppt * 0.22);
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(0,0,0,.7)";
      for (const b of this.map.currentBlocks()) {
        if (b.step !== 1 || !b.data.custom.length) continue;
        const [bx, by, bw, bh] = this.map.rect(
          t,
          b.bx * BLOCK,
          b.by * BLOCK,
          (b.bx + 1) * BLOCK,
          (b.by + 1) * BLOCK,
        );
        if (bx + bw < 0 || by + bh < 0 || bx > t.w || by > t.h) continue;
        for (const { i, keys } of b.data.custom) {
          const x = b.bx * BLOCK + (i % BLOCK) + 0.5,
            y = b.by * BLOCK + Math.floor(i / BLOCK) + 0.5;
          const [cr, cg, cb] = itemColor(keys[0]);
          ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
          ctx.beginPath();
          ctx.arc(t.sx(x), t.sy(y), r, 0, Math.PI * 2);
          ctx.fill();
          if (r >= 2.5) ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private scheduleLoaded(): void {
    if (this.loadedTimer) return;
    this.loadedTimer = window.setTimeout(() => {
      this.loadedTimer = 0;
      renderLoaded(byId("loadedBox"), this.loadInfo());
    }, 200);
  }

  private loadInfo(): LoadInfo {
    const cur = this.map.currentBlocks();
    return {
      ...this.map.loadInfo(),
      deltas: cur.reduce((t, b) => t + (b.data.deltas?.size ?? 0), 0),
      error: this.map.error || this.readError,
    };
  }

  // ---------- view ----------

  /** The map moved or zoomed: the view of the world follows (saved once it stops). */
  private onView(): void {
    const c = this.map.centre;
    this.v.x = c.x;
    this.v.y = c.y;
    this.v.pixel = this.map.pixel;
    this.syncPosition();
    this.savePrefsSoon();
    this.requestRegionSoon();
  }

  // ---------- engine ----------

  /** Starts the engine for a world (the one of the old world is ended). */
  private startEngine(name: string): void {
    clearTimeout(this.regionTimer);
    clearTimeout(this.retryTimer);
    this.topDown.clear();
    this.cell = null;
    this.cellPanel.render(null, "starting");
    this.setPending(0);
    this.setSyncing(false);
    this.engine.start(name);
  }

  private onEngineState(state: EngineState, detail?: string): void {
    this.engineStatus.classList.toggle("error", state === "error");
    this.showEngineStatus(detail);
    // No engine, nothing waiting in it (the saves stay in the browser).
    if (state !== "ready") {
      this.setPending(0);
      this.setSyncing(false);
    }
  }

  // ---------- sync ----------

  private setPending(n: number): void {
    this.pending = Math.max(0, n | 0);
    this.syncBar.set(this.pending, this.syncing);
  }

  private setSyncing(on: boolean): void {
    this.syncing = on;
    clearTimeout(this.syncTimer);
    if (on) {
      // The engine never answered: do not keep the button locked.
      this.syncTimer = window.setTimeout(() => {
        this.setSyncing(false);
        setStatusLine(this.status, "The engine did not answer the sync", "error");
      }, 60_000);
    }
    this.syncBar.set(this.pending, this.syncing);
  }

  /** The "Sync to server" button: push the waiting chunks (the answer is `onSync`). */
  private syncToServer(): void {
    if (!this.engine.ready || this.pending <= 0 || this.syncing) return;
    this.setSyncing(true);
    setStatusLine(this.status, "Pushing to the server…");
    this.engine.syncNow();
  }

  private onSync(e: ToScreen["syncStatus"]): void {
    if (e.pushed !== undefined || e.failed !== undefined) {
      const failed = e.failed ?? 0;
      this.syncing = false;
      clearTimeout(this.syncTimer);
      setStatusLine(this.status, pushedText(e.pushed ?? 0, failed), failed > 0 ? "error" : undefined);
    }
    this.setPending(e.pending);
  }

  // ---------- tools ----------

  /** The hover line when no tile is under the pointer. */
  private baseHint(): string {
    const sel = this.tools.tool === "select";
    return `${toolHint(this.tools)}. Drag to pan, wheel to zoom${sel ? "" : ", Esc for Select"}. ↑ ↓ change the world.`;
  }

  private setTool(id: ToolId): void {
    this.tools.tool = id;
    this.toolChanged();
    this.toolbar.render();
  }

  /** The tool or one of its settings changed: tell the engine, redraw the brush. */
  private toolChanged(): void {
    this.engine.sendAll(toolSetup(this.tools));
    if (!this.map.hover) this.hoverInfo.textContent = this.baseHint();
    else this.onHover(this.map.hover, this.map.sampleAt(this.map.hover));
    this.map.requestDraw();
  }

  /** A click of the map (the NavMap's pin: a click that was not a drag). */
  private onPin(p: Tile | null): void {
    const tool = this.tools.tool;
    if (tool !== "select") {
      // Clicking the selected tile again unpins it, but with a tool it is still a click.
      const at = p ?? this.v.pinned;
      if (!at) return;
      if (!p) this.map.setPinned(at);
      this.v.pinned = at;
      this.engine.select(at.x, at.y);
      this.renderTileInfo();
      this.savePrefs();
      this.applyTool(at.x, at.y);
      return;
    }
    this.v.pinned = p;
    if (p) this.engine.select(p.x, p.y);
    else {
      this.cell = null;
      this.cellPanel.render(null, this.engine.state);
    }
    this.renderTileInfo();
    this.savePrefs();
  }

  /** Runs the active tool at a tile: only when the engine's tiles are shown (one sample per tile). */
  private applyTool(x: number, y: number): void {
    const problem = toolProblem(this.tools);
    if (problem) return setStatusLine(this.status, problem, "error");
    if (!this.engine.ready || !this.topDown.active || this.map.step !== 1) {
      return setStatusLine(this.status, "Zoom in to use the tools (256 tiles wide at most)", "error");
    }
    this.engine.sendAll(toolClick(this.tools, x, y));
    // The game's tools (raise, paint, building…) do not report back: `onToolExecuted` redraws.
    setStatusLine(this.status, "");
  }

  /** A game tool ran: read the region and the cell again, and once more for a slow building. */
  private onToolExecuted(e: ToScreen["toolExecuted"]): void {
    if (!e.success) {
      const name = this.tools.tool === "select" ? "Tool" : toolDef(this.tools.tool).label;
      setStatusLine(this.status, `${name}: ${e.reason ?? "nothing done"}`, "error");
    }
    const again = () => {
      this.requestRegion(true);
      const p = this.v.pinned;
      if (p) this.engine.select(p.x, p.y);
    };
    again();
    clearTimeout(this.toolTimer);
    this.toolTimer = window.setTimeout(again, 600);
  }

  /** The area the next click touches, outlined on the map (a brush of 3 or 5, the reset area). */
  private drawBrush(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const h = this.map.hover;
    if (!h || this.tools.tool === "select" || !this.topDown.active || this.map.step !== 1) return;
    const a = brushArea(this.tools, h.x, h.y);
    const x = t.sx(a.x0), y = t.sy(a.y0);
    const w = (a.x1 - a.x0 + 1) * t.ppt, hh = (a.y1 - a.y0 + 1) * t.ppt;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#e0a030";
    ctx.strokeRect(x + 1, y + 1, w - 2, hh - 2);
    ctx.restore();
  }

  // ---------- items ----------

  /** "Add item": the asset picker next to the button; the item goes on top of the cell's items. */
  private async pickItem(anchor: Element, x: number, y: number): Promise<void> {
    try {
      if (!this.assetLabels) {
        this.assetLabels = await fetchAssets();
        this.images.setLabels(this.assetLabels);
        this.picker.setLabels(this.assetLabels);
      }
    } catch (e) {
      return setStatusLine(this.status, `Assets not read: ${(e as Error).message}`, "error");
    }
    this.picker.open(anchor, {
      onPick: (label) => {
        const c = this.cell;
        if (c && c.x === x && c.y === y) this.engine.editTile(x, y, { items: withItem(c.tile.items, label) });
      },
    });
  }

  private showEngineStatus(detail?: string): void {
    const st = this.engine.state;
    const text = st === "ready"
      ? (this.topDown.active
        ? `Engine: ready · ${this.topDown.entityCount} entities`
        : "Engine: ready · zoom in to see it")
      : st === "error"
      ? `Engine failed: ${detail ?? "unknown error"}`
      : `Engine: ${st}`;
    this.engineStatus.textContent = text;
    if (st !== "ready") this.cellPanel.render(this.cell, st);
  }

  /** The view moved: ask the engine for the visible tiles once it stops (debounced). */
  private requestRegionSoon(): void {
    clearTimeout(this.regionTimer);
    this.regionTimer = window.setTimeout(() => this.requestRegion(false), 150);
  }

  /**
   * Asks the tiles on screen (plus a margin) when at most 256 × 256 are
   * visible; zoomed out further, the engine's tiles are hidden and only the
   * generated blocks and saved overlays show. `force` asks even if the last
   * region already covers the view.
   */
  private requestRegion(force: boolean): void {
    const t = this.map.transform;
    const vis = visibleTiles(t.wx(0), t.wy(0), t.wx(t.w), t.wy(t.h));
    const was = this.topDown.active;
    this.topDown.active = !!vis && this.engine.ready;
    if (this.topDown.active !== was) {
      this.map.requestDraw();
      this.showEngineStatus();
    }
    if (!vis || !this.engine.ready) return;
    const have = this.topDown.region;
    if (!force && have && this.topDown.loaded && regionCovers(have, vis)) return;
    const r = withMargin(vis, 24);
    this.engine.viewRegion(r.x0, r.y0, r.x1, r.y1);
  }

  /** The Position panel, and its Saved area button (disabled when the world has no saved chunk). */
  private syncPosition(): void {
    const root = byId("mapPosition");
    this.map.position.sync();
    const btn = root.querySelector<HTMLButtonElement>("[data-act=saved]");
    if (btn) btn.disabled = this.chunks.size === 0;
  }

  /** Centres on every saved chunk, with the biggest pixel size that shows them all. */
  private showSaved(): void {
    const conf = this.conf;
    const box = conf &&
      savedBounds([...this.chunks.values()], conf.world.chunkSize);
    if (!box) return;
    const t = this.map.transform;
    const fit = Math.min(t.w / (box.x1 - box.x0), t.h / (box.y1 - box.y0)) *
      0.9;
    const pixel =
      [...PIXEL_STEPS].reverse().find((p) => pixelScale(p) <= fit) ??
        PIXEL_STEPS[0];
    this.map.setView((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, pixel);
  }

  private savedState(s: MapSample<Saved>): SavedState {
    const cs = this.conf!.world.chunkSize;
    const chunk = this.chunks.get(chunkKey(chunkOf(s.x, cs), chunkOf(s.y, cs)));
    if (s.block.step > 1) {
      return { kind: "overview", chunkTiles: chunk?.tiles ?? 0 };
    }
    if (!chunk) return { kind: "none" };
    if (!s.block.data.deltas) return { kind: "loading" };
    return s.block.data.deltas.has(s.i)
      ? { kind: "saved", data: s.block.data.deltas.get(s.i)! }
      : { kind: "none" };
  }

  private unpin(): void {
    if (!this.v.pinned) return;
    this.v.pinned = null;
    this.map.setPinned(null);
    this.cell = null;
    this.cellPanel.render(null, this.engine.state);
    this.renderTileInfo();
    this.savePrefs();
  }

  private onHover(t: Tile | null, s: MapSample<Saved> | null): void {
    const tool = `[${toolDef(this.tools.tool).label}${
      toolDef(this.tools.tool).brush && this.tools.brush > 1 ? ` ${this.tools.brush}×${this.tools.brush}` : ""
    }] `;
    if (!t) this.hoverInfo.textContent = this.baseHint();
    else if (!s || !this.conf) {
      this.hoverInfo.textContent = `${tool}(${t.x}, ${t.y}) · not loaded`;
    } else {
      const r = s.block.region, conf = this.conf, i = s.i;
      const b = conf.biomes.biomes[r.biome[i]];
      const it = r.item[i];
      const saved = this.savedState(s);
      this.hoverInfo.textContent = tool + [
        `(${s.x}, ${s.y})`,
        `lvl ${r.fields.lvl[i].toFixed(1)}`,
        b ? b.name : "",
        it >= 0 ? `item ${conf.items.items[it].key}` : "",
        customOf(s.block, s.i).length
          ? `custom: ${customOf(s.block, s.i).join(", ")}`
          : "",
        saved.kind === "saved"
          ? (saved.data
            ? `saved: ${deltaSummary(saved.data)}`
            : "saved, no data")
          : saved.kind === "overview" && saved.chunkTiles
          ? `chunk: ${saved.chunkTiles} saved`
          : "",
      ].filter(Boolean).join(" · ");
    }
    if (!this.v.pinned) this.renderTileInfo();
  }

  private renderTileInfo(): void {
    const pinned = this.v.pinned;
    const s = this.map.sampleAt(pinned ?? this.map.hover);
    const hint = byId("tileHint");
    if (!s || !this.conf) {
      if (pinned) {
        hint.textContent = "selected";
        this.tileRoot.innerHTML =
          `<p class="hint">(${pinned.x}, ${pinned.y}) is not loaded. <button type="button" class="ico-btn" data-act="goto-pin">Go to it</button>
          <button type="button" class="ico-btn" data-act="unpin">×</button></p>`;
        return;
      }
      return renderTile(this.tileRoot, hint, null);
    }
    renderTile(this.tileRoot, hint, {
      region: s.block.region,
      conf: this.conf,
      i: s.i,
      x: s.x,
      y: s.y,
      pinned: !!pinned,
      saved: this.savedState(s),
    });
  }

  // ---------- panels ----------

  private renderPanels(): void {
    renderWorldInfo(
      byId("worldBox"),
      byId("worldHint"),
      this.world?.info ?? null,
      this.conf,
      this.problems,
    );
    renderLoaded(byId("loadedBox"), this.loadInfo());
    this.syncPosition();
    this.renderTileInfo();
  }

  // ---------- bindings ----------

  private bindHeader(): void {
    byId("btnReload").addEventListener("click", () => void this.load());
  }

  private bindSidebar(): void {
    this.listRoot.addEventListener("change", () => {
      if (this.listRoot.value) void this.openWorld(this.listRoot.value);
    });
    const form = byId("newForm"), btnNew = byId("btnNew");
    const showNew = (on: boolean) => {
      form.hidden = !on;
      btnNew.setAttribute("aria-expanded", String(on));
      if (on) byId<HTMLInputElement>("newName").focus();
    };
    btnNew.addEventListener("click", () => showNew(form.hidden === true));
    byId("btnCancelNew").addEventListener("click", () => showNew(false));
    this.closeNew = () => showNew(false);
    byId("btnDelete").addEventListener("click", () => void this.remove());
    byId("newForm").addEventListener("submit", (ev) => void this.create(ev));

    this.tileRoot.addEventListener("click", (ev) => {
      const act = (ev.target as Element).closest<HTMLElement>("[data-act]")
        ?.dataset.act;
      const p = this.v.pinned;
      if (act === "unpin") this.unpin();
      else if (act === "goto-pin" && p) {
        this.map.setView(p.x + 0.5, p.y + 0.5, Math.max(1, this.v.pixel));
      }
    });
  }

  private bindKeys(): void {
    document.addEventListener("keydown", (ev) => {
      if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const names = this.worlds.map((w) => w.name);
      const at = names.indexOf(this.prefs.current);
      // Tool shortcuts (the list is in the Keys section): a letter picks a tool, [ ] the brush.
      const tool = toolForKey(ev.key);
      if (tool) {
        this.setTool(tool);
        ev.preventDefault();
        return;
      }
      if (ev.key === "[" || ev.key === "]") {
        this.tools.brush = stepBrush(this.tools.brush, ev.key === "]" ? 1 : -1);
        this.toolChanged();
        this.toolbar.render();
        ev.preventDefault();
        return;
      }
      switch (ev.key) {
        case "ArrowUp":
        case "ArrowDown": {
          const next = names[at + (ev.key === "ArrowUp" ? -1 : 1)];
          if (next) void this.openWorld(next);
          break;
        }
        case "Escape":
          // First Esc: back to Select; then it lets go of the selected tile.
          if (this.tools.tool !== "select") this.setTool("select");
          else if (this.v.pinned) this.unpin();
          else return;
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
