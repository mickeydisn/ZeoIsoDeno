/// <reference lib="dom" />
/**
 * World: the saved worlds, and an endless map of the open one.
 *
 * A world is a map config (drawn by the Map Generator's engine,
 * lib/engine/generator/map) plus the tiles the game saved in its db
 * (iso-game/map/persistence, read by worldFiles.ts). The map is the Map
 * Generator's, with the same filters: lib/web/blockMap.ts (blocks, workers,
 * filters) and lib/web/mapFilters.ts (the Map filters panel). At one sample per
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
  writeLocal,
} from "../../../libs/web/dom.ts";
import { typedNum } from "../../../libs/engine/core/num.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import { layerOf } from "../../../libs/engine/generator/map/layers.ts";
import { itemColor } from "../../../libs/engine/generator/map/paint.ts";
import {
  chunkOf,
  chunkSpan,
  customItemKeys,
  deltaSummary,
  isValidWorldName,
  savedBounds,
  WORLD_DEFAULT,
} from "../../../libs/engine/world/model.ts";
import {
  type MapBlock,
  type MapSample,
  rgbMix,
  type Tile,
  type WorldTransform,
} from "../../../libs/web/blockMap.ts";
import { NavMap, navMapParts } from "../../../libs/web/navMap.ts";
import {
  createWorld,
  deleteWorld,
  fetchDeltas,
  fetchState,
  fetchWorld,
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
  open: string[];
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
    open: Array.isArray(p.open)
      ? p.open.filter((s) => typeof s === "string")
      : [],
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
  private readonly listRoot = byId("worldList");
  private readonly tileRoot = byId("tileBox");
  private readonly hoverInfo = byId("hoverInfo");
  private readonly hoverHint = this.hoverInfo.textContent ?? "";

  private prefs = loadPrefs();
  private open = new Set(this.prefs.open);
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

  /** The nav map (lib/web/navMap.ts): the map, the Position and Map filters panels, the + − keys. */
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
    onPin: (p) => {
      this.v.pinned = p;
      this.renderTileInfo();
      this.savePrefs();
    },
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
    draw: (ctx, t) => this.drawSaved(ctx, t),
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
    ],
    onFilter: (key, checked) => {
      const s = this.prefs.saved;
      if (checked !== undefined && key in s) {
        s[key as keyof SavedFilters] = checked;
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
    this.restoreOpen();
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
    byId("worldCount").textContent = String(this.worlds.length);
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
    this.renderTileInfo();
    this.savePrefs();
  }

  private onHover(t: Tile | null, s: MapSample<Saved> | null): void {
    if (!t) this.hoverInfo.textContent = this.hoverHint;
    else if (!s || !this.conf) {
      this.hoverInfo.textContent = `(${t.x}, ${t.y}) · not loaded`;
    } else {
      const r = s.block.region, conf = this.conf, i = s.i;
      const b = conf.biomes.biomes[r.biome[i]];
      const it = r.item[i];
      const saved = this.savedState(s);
      this.hoverInfo.textContent = [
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
    this.listRoot.addEventListener("click", (ev) => {
      const item = (ev.target as Element).closest<HTMLElement>("[data-name]");
      if (item) void this.openWorld(item.dataset.name!);
    });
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
      switch (ev.key) {
        case "ArrowUp":
        case "ArrowDown": {
          const next = names[at + (ev.key === "ArrowUp" ? -1 : 1)];
          if (next) void this.openWorld(next);
          break;
        }
        case "Escape":
          if (!this.v.pinned) return;
          this.unpin();
          break;
        default:
          return;
      }
      ev.preventDefault();
    });
  }

  private restoreOpen(): void {
    document.querySelectorAll<HTMLDetailsElement>("details[data-open]").forEach(
      (d) => {
        const key = d.dataset.open!;
        if (this.open.has(key)) d.open = true;
        else if (this.open.has(`!${key}`)) d.open = false;
      },
    );
    // <details> toggle does not bubble: listen in the capture phase.
    document.body.addEventListener("toggle", (ev) => {
      const d = ev.target as HTMLDetailsElement;
      const key = d.dataset?.open;
      if (!key) return;
      this.open.delete(d.open ? `!${key}` : key);
      this.open.add(d.open ? key : `!${key}`);
      this.savePrefs();
    }, true);
  }

  private savePrefsSoon(): void {
    clearTimeout(this.prefsTimer);
    this.prefsTimer = window.setTimeout(() => this.savePrefs(), 400);
  }

  private savePrefs(): void {
    clearTimeout(this.prefsTimer);
    this.prefs.open = [...this.open];
    writeLocal(PREFS_KEY, this.prefs);
  }
}
