/// <reference lib="dom" />
/** WorldApp, first layer: what the page holds (the open world, the engine, the tools). */
import { byId } from "../../../libs/web/dom.ts";
import { AssetImages } from "../../../libs/web/asset/assetStack.ts";
import { AssetPicker } from "../../../libs/web/asset/assetPicker.ts";
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import type { MapSample, Tile, WorldTransform } from "../../../libs/web/map/blockMap.ts";
import { NavMap, navMapParts } from "../../../libs/web/map/navMap.ts";
import { type EngineState, EngineClient } from "./engine.ts";
import { TopDownRenderer } from "./render/topDown.ts";
import type { ToScreen } from "@iso-game/protocol/toScreen.ts";
import { mountCellPanel } from "./ui/cellPanel.ts";
import { Toolbar } from "./ui/toolbar.ts";
import { mountSyncBar } from "./ui/syncBar.ts";
import { defaultToolState, type ToolId, toolSetup } from "./tools.ts";
import { imageUrl } from "./api.ts";
import type { ChunkSummary, MapConf, MapFiles, SavedFilters, WorldInfo, WorldState, WorldView as SavedView } from "./types.ts";
import { DEFAULT_VIEW, type Saved, type Block, loadPrefs, LAYER, FRISE_RGBA, BLOCK_RGBA, css } from "./worldPrefs.ts";

export abstract class WorldBase {
  protected readonly status = byId("status");
  protected readonly listRoot = byId<HTMLSelectElement>("configSelect");
  protected readonly tileRoot = byId("tileBox");
  protected readonly hoverInfo = byId("hoverInfo");

  protected prefs = loadPrefs();
  protected worlds: WorldInfo[] = [];
  protected configs: Record<string, Partial<MapFiles>> = {};
  /** The open world and its map config. */
  protected world: WorldState | null = null;
  protected conf: MapConf | null = null;
  protected problems: string[] = [];
  /** Each opening of a world: saved tiles read for an older one are dropped. */
  protected openId = 0;
  /** Saved chunks of the open world, by chunkKey. */
  protected chunks = new Map<string, ChunkSummary>();
  protected readError = "";
  protected loadedTimer = 0;
  protected prefsTimer = 0;
  /** Hides the new world fields (set in bindSidebar). */
  protected closeNew = () => {};

  /** The game engine of the open world (a worker), and what it draws on the map. */
  protected readonly engineStatus = byId("engineStatus");
  protected cell: ToScreen["cellDetail"] | null = null;
  protected regionTimer = 0;
  protected retryTimer = 0;
  protected toolTimer = 0;
  protected syncTimer = 0;

  /** The toolbar's state (Select by default), and what the engine says is not synced yet. */
  protected readonly tools = defaultToolState();
  protected pending = 0;
  protected syncing = false;
  protected readonly toolbar = new Toolbar(byId("toolbar"), this.tools, {
    onTool: (id) => this.setTool(id),
    onChange: () => this.toolChanged(),
  });
  protected readonly cellPanel = mountCellPanel(byId("cellPanel"), {
    onEdit: (x, y, edit) => this.engine.editTile(x, y, edit),
    onReset: (x, y) => this.engine.resetTiles(x, y, 1),
    onAddItem: (anchor, x, y) => void this.pickItem(anchor, x, y),
    onGoto: (x, y) => this.map.setView(x + 0.5, y + 0.5, Math.max(1, this.v.pixel)),
  });
  protected readonly syncBar = mountSyncBar(() => this.syncToServer());

  /** The asset picker of the Cell panel (labels read on first use). */
  protected assetLabels: AssetLabelInfo[] | null = null;
  protected readonly images = new AssetImages([], imageUrl, () => this.picker.refresh());
  protected readonly picker = new AssetPicker(this.images, [], byId("pickerHost"));

  protected readonly topDown = new TopDownRenderer(() => this.map.requestDraw());
  protected readonly engine = new EngineClient({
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
  protected readonly map = new NavMap<Saved>(navMapParts(), this.prefs.filters, {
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
  protected get v(): SavedView {
    const name = this.prefs.current;
    return (this.prefs.views[name] ??= { ...DEFAULT_VIEW });
  }

  // ---------- start ----------

  // Defined by the layers above (worldSaved, worldEngine, worldTools, app).
  protected abstract readDeltas(b: Block): Promise<void>;
  protected abstract paintSaved(b: Block, px: Uint8ClampedArray): void;
  protected abstract drawSaved(ctx: CanvasRenderingContext2D, t: WorldTransform): void;
  protected abstract scheduleLoaded(): void;
  protected abstract onView(): void;
  protected abstract onEngineState(state: EngineState, detail?: string): void;
  protected abstract setPending(n: number): void;
  protected abstract syncToServer(): void;
  protected abstract onSync(e: ToScreen["syncStatus"]): void;
  protected abstract setTool(id: ToolId): void;
  protected abstract toolChanged(): void;
  protected abstract onPin(p: Tile | null): void;
  protected abstract onToolExecuted(e: ToScreen["toolExecuted"]): void;
  protected abstract drawBrush(ctx: CanvasRenderingContext2D, t: WorldTransform): void;
  protected abstract pickItem(anchor: Element, x: number, y: number): Promise<void>;
  protected abstract showEngineStatus(detail?: string): void;
  protected abstract requestRegion(force: boolean): void;
  protected abstract showSaved(): void;
  protected abstract onHover(t: Tile | null, s: MapSample<Saved> | null): void;
  protected abstract renderTileInfo(): void;
  protected abstract savePrefsSoon(): void;
  protected abstract savePrefs(): void;
}
