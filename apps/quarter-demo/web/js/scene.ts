/**
 * The scene of the demonstrator: the drawing of the game (`SceneClient` and its worker) with the pieces the game's own
 * page uses for its growing buildings (iso-game/page). What is asked here is only what the demonstrator shows: the
 * ground, the quarters and their animation, the place in hand, the flags.
 */
import { SceneClient } from "@iso-game/protocol/sceneClient.ts";
import type { LandChange, SceneMark } from "@iso-game/protocol/scene.ts";
import type { SceneToPage } from "@iso-game/protocol/sceneMessages.ts";
import { DrawList } from "@iso-game/page/drawList.ts";
import { GrowFlag } from "@iso-game/page/growFlag.ts";
import { Growings, type GrowOff, growOffPage } from "@iso-game/page/growings.ts";
import { startGhost } from "@iso-game/page/startGhost.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import { levelsOf } from "@iso-engine/game/growing.ts";
import { COATS } from "@iso-engine/game/terraform.ts";
import type { GameState, Placed, Point } from "@iso-engine/game/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { ZOOM_MAX } from "@iso-engine/iso/camera.ts";
import { type IsoView, terrace, toLand, toScreen } from "@iso-engine/iso/view.ts";
import type { Demo } from "./demo.ts";

/** Px at zoom 1 of one level of an item. */
const ITEM_PX = 39;
const EARTH = COATS.find((c) => c.name === "Terre")!.id, GOLD = "#ffc94a", GREEN = "#7ee08a", RED = "#ff5a48";
/** Pictures a second while something moves, and when nothing does; ms a movement is still felt. */
const SWIFT = 60, CALM = 12, FELT = 1200;
/** Px drawn for one of the page, at most: three, as many phones have, cost twice as much and are not seen. */
const SHARP = 2;
/** The farthest zoom: four quarters whole on a phone. */
const FAR = 0.12;
/** Ms of a glide of the view. */
const GLIDE = 450;
const xy = (key: string) => key.split(",").map(Number) as [number, number];

/** The part of the window the menus leave free, px. */
export interface Free {
  top: number;
  bottom: number;
}

export class DemoScene {
  readonly client: SceneClient;
  readonly grow: GrowOff;
  readonly flag = new GrowFlag();
  land: GameLand;
  private growings: Growings;
  private list = new DrawList();
  private demo: Demo | null = null;
  /** The levels the page gave to the tiles of the quarters, and the tiles without their plants and with bare earth. */
  private levels = new Map<string, number>();
  private bare = new Set<string>();
  private yards = new Set<string>();
  private coat: [number, number, number][] = [];
  private ghost: { ask: unknown; tiles: LayoutTile[] } | null = null;
  private was = 0;
  private movedAt = 0;
  private lastView: unknown = null;
  /** The view goes softly from one place to another; ms since it left. */
  private glide: { from: IsoView; to: IsoView; at: number } | null = null;
  /** The quarters framed, until somebody moves the map: they are framed again when they grow out of sight. */
  private framed: { ids: number[]; free: () => Free; closest: number } | null = null;

  constructor(private canvas: HTMLCanvasElement, private conf: MapConf, private files: PlantFiles, on: { landed(): void; sheets(left: number): void; failed(e: string): void; stats(m: SceneToPage["stats"]): void }) {
    this.land = this.makeLand(conf);
    this.client = new SceneClient({
      worker: new Worker(new URL("./sceneWorker.ts", import.meta.url), { type: "module" }),
      canvas,
      levelAt: this.levelAt,
      start: { cartoon: true, game: { conf, files, town: null } },
      on: { landed: on.landed, sheets: (m) => on.sheets(m.left), failed: (m) => on.failed(m.message), stats: on.stats },
    });
    this.client.camera.zoomMin = FAR;
    this.grow = growOffPage(() => new Worker(new URL("./growWorker.ts", import.meta.url), { type: "module" }));
    this.growings = new Growings((build) => this.demo?.def(build).grows?.config);
    this.growings.calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.size();
    addEventListener("resize", () => this.size());
  }

  private makeLand = (conf: MapConf) => new GameLand(conf, this.files, { mountains: 5, earthworks: true });
  private levelAt = (x: number, y: number): number => terrace(this.levels.get(tileKey(x, y)) ?? this.land.lvlAt(x, y));
  private size(): void {
    this.client.resize(innerWidth, innerHeight, Math.min(SHARP, devicePixelRatio));
    this.touched();
  }

  /** Another ground, before its game is read. */
  newGround(conf: MapConf): void {
    this.conf = conf;
    this.land = this.makeLand(conf);
    this.demo = null;
    this.growings.clear();
    this.list.clear();
    this.levels.clear(), this.bare.clear(), this.yards.clear();
    this.coat = [], this.ghost = null;
    this.client.send("newLand", { game: { conf, files: this.files, town: null } });
  }

  /** The game shown from now on. */
  show(demo: Demo): void {
    this.demo = demo;
    this.flag.send = (a) => a.type === "growFlag" && demo.flag(a.id, a.at);
    this.sync();
  }

  /** Somebody touches the screen: the pictures come as fast as they can for a moment. */
  touched(): void {
    this.movedAt = performance.now();
  }

  /** The map is moved by hand: it is left where it is put. */
  held(): void {
    this.glide = this.framed = null;
    this.touched();
  }

  // ---------- each picture ----------

  frame = (now: number): void => {
    const dt = Math.min(0.1, (now - this.was) / 1000), { demo, growings, list } = this;
    this.was = now;
    if (demo) {
      growings.update(demo.state, dt);
      const things = growings.things();
      if (things) this.client.changeLand({ things });
      list.set("growth", growings.sprites());
      this.drawYards();
      list.set("flags", this.flag.marks(demo.state));
      list.set("place", this.placeMarks(demo));
      list.set("open", this.openMarks(demo));
    }
    const change = list.flush();
    if (change) this.client.change(change);
    if (this.coat.length) this.client.changeLand({ coat: this.coat }), this.coat = [];
    this.step(now);
    this.client.update(dt);
    const { view } = this.client.camera;
    if (view !== this.lastView || growings.sprites().some((s) => s.kind === "mark")) this.touched();
    this.lastView = view;
    this.client.pace(now - this.movedAt < FELT ? SWIFT : CALM, false);
    requestAnimationFrame(this.frame);
  };

  private step(now: number): void {
    const { glide, client } = this;
    if (!glide) return;
    const t = Math.min(1, (now - glide.at) / GLIDE), k = t * t * (3 - 2 * t), { from, to } = glide, mid = (a: number, b: number) => a + (b - a) * k;
    client.camera.pinch(from.zoom * (to.zoom / from.zoom) ** k / client.camera.view.zoom, { sx: 0, sy: 0 }, client.window);
    client.camera.lookAt(mid(from.x, to.x), mid(from.y, to.y), mid(from.z, to.z));
    if (t === 1) this.glide = null;
  }

  private drawYards(): void {
    const now = this.growings.yards();
    if (now === this.yards) return;
    for (const k of now) if (!this.yards.has(k)) this.coat.push([...xy(k), EARTH]);
    for (const k of this.yards) if (!now.has(k)) this.coat.push([...xy(k), 0]);
    this.yards = now;
  }

  /** The place looked at: its tiles, and the first house as it will stand. */
  private placeMarks(demo: Demo) {
    const { place } = demo;
    if (!place) return this.ghost = null, [];
    const { ask, answer, cells, ok } = place;
    if (!ask || !answer?.ok) {
      const color = place.why ? RED : GOLD;
      return [{ kind: "mark", id: "ghost-tiles", shape: "tiles", tiles: cells.map((c): [number, number] => [c.x, c.y]), color, edge: true } as SceneMark];
    }
    if (this.ghost?.ask !== ask) {
      const ghost = this.ghost = { ask, tiles: [] as LayoutTile[] };
      void this.growings.layout(ask.config, answer).then((tiles) => (ghost.tiles = tiles));
    }
    return startGhost(this.ghost.tiles, cells, ok);
  }

  private openMarks(demo: Demo): SceneMark[] {
    const p = demo.quarter(demo.open);
    return p ? [{ kind: "mark", id: "open", shape: "tiles", tiles: p.cells.map((c) => [c.x, c.y]), color: demo.open === this.flag.waiting ? GREEN : GOLD, alpha: 0.06, edge: true }] : [];
  }

  // ---------- the ground ----------

  /** The ground under the quarters, after an action: its levels, and no plant on it nor beside it. */
  sync(): void {
    const { demo } = this;
    if (!demo) return;
    const s: GameState = demo.state, change: Required<Pick<LandChange, "level" | "hide" | "show">> = { level: [], hide: [], show: [] };
    this.land.sync(s);
    const now = new Map([...this.land.works()].map(([k, w]) => [k, w.to])), bare = new Set<string>();
    for (const p of demo.quarters()) {
      for (const [k, level] of p.grow!.grown.length ? levelsOf(p) : []) now.set(k, level);
      for (const c of p.cells) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) bare.add(tileKey(c.x + dx, c.y + dy));
    }
    for (const [k, level] of now) if (this.levels.get(k) !== level) change.level.push({ x: xy(k)[0], y: xy(k)[1], level });
    for (const k of this.levels.keys()) if (!now.has(k)) change.level.push({ x: xy(k)[0], y: xy(k)[1], level: null });
    for (const k of bare) if (!this.bare.has(k)) change.hide.push(xy(k));
    for (const k of this.bare) if (!bare.has(k)) change.show.push(xy(k));
    this.levels = now, this.bare = bare;
    if (change.level.length || change.hide.length || change.show.length) this.client.changeLand(change);
    this.touched();
  }

  // ---------- what is under a finger ----------

  tileAt(x: number, y: number): Point | null {
    return this.client.pick(x, y).tile;
  }

  /** The quarter whose picture is under a px: the tile in front that is high enough to be seen there. */
  quarterAt(x: number, y: number): number | null {
    const { zoom } = this.client.camera.view, tall = new Map<string, { id: number; up: number }>();
    let most = 0;
    for (const p of this.demo?.quarters() ?? []) {
      for (const t of this.growings.tiles(p.id)) {
        const up = t.walk ? 8 : topOf(t);
        tall.set(tileKey(t.x, t.y), { id: p.id, up }), most = Math.max(most, up);
      }
    }
    for (let up = most; up >= 0; up -= 8) {
      const tile = this.client.pick(x, y + up * zoom).tile, here = tile && tall.get(tileKey(tile.x, tile.y));
      if (here && here.up >= up) return here.id;
    }
    return null;
  }

  // ---------- the camera ----------

  /** Shows these quarters whole in the part of the window left free, and keeps them so while they grow; none: the middle of the ground. */
  frameOn(list: Placed[], free: () => Free, closest = 1.6): void {
    const { camera } = this.client, from = camera.view, box = this.boxOf(list);
    this.framed = list.length ? { ids: list.map((p) => p.id), free, closest } : null;
    this.go(from, box ? this.viewOf(box, free(), closest) : this.viewOf({ x: 0.5, y: 0.5, z: this.levelAt(0, 0), x0: -200, x1: 200, y0: -200, y1: 200 }, free(), 1));
  }

  /** A quarter framed grew out of sight: framed again. */
  follow(): void {
    const { framed, client } = this, box = framed && this.boxOf(this.demo!.quarters().filter((p) => framed.ids.includes(p.id)));
    if (!box) return;
    const now = this.glide?.to ?? client.camera.view, free = framed.free(), to = this.viewOf(box, free, framed.closest);
    const at = toScreen(now, client.window, box.x, box.y, box.z), seen = at.sx + box.x0 * now.zoom >= 0 && at.sx + box.x1 * now.zoom <= client.window.w && at.sy + box.y0 * now.zoom >= free.top && at.sy + box.y1 * now.zoom <= client.window.h - free.bottom;
    if (!seen) this.go(client.camera.view, to);
  }

  private go(from: IsoView, to: IsoView): void {
    this.glide = { from, to, at: performance.now() };
    this.touched();
  }

  /** What these quarters take of the picture, px at zoom 1 from a point of the land. */
  private boxOf(list: Placed[]): Box | null {
    const [first] = list;
    if (!first) return null;
    const z = this.levelAt(first.x, first.y), box: Box = { x: first.x, y: first.y, z, x0: 0, x1: 0, y0: 0, y1: 0 };
    for (const p of list) {
      const high = new Map(this.growings.tiles(p.id).map((t) => [tileKey(t.x, t.y), topOf(t)]));
      for (const c of p.cells) {
        const at = toScreen({ x: first.x, y: first.y, z, zoom: 1 }, { w: 0, h: 0 }, c.x + 0.5, c.y + 0.5, this.levelAt(c.x, c.y));
        box.x0 = Math.min(box.x0, at.sx - 40), box.x1 = Math.max(box.x1, at.sx + 40);
        box.y0 = Math.min(box.y0, at.sy - (high.get(tileKey(c.x, c.y)) ?? 24)), box.y1 = Math.max(box.y1, at.sy + 24);
      }
    }
    return box;
  }

  /** The view that shows a box whole in the middle of what is free. */
  private viewOf(b: Box, free: Free, closest: number): IsoView {
    const win = this.client.window, height = Math.max(120, win.h - free.top - free.bottom);
    const zoom = Math.max(FAR, Math.min(ZOOM_MAX, closest, (win.w - 16) / (b.x1 - b.x0), (height - 16) / (b.y1 - b.y0)));
    // the px of the window's middle, from the point of the box
    const at = toLand({ x: b.x, y: b.y, z: b.z, zoom }, { w: 0, h: 0 }, (b.x0 + b.x1) / 2 * zoom, (b.y0 + b.y1) / 2 * zoom - (free.top - free.bottom) / 2, b.z);
    return { x: at.x, y: at.y, z: b.z, zoom };
  }
}

interface Box {
  x: number;
  y: number;
  z: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** How high what stands on a tile goes, px at zoom 1. */
const topOf = (t: LayoutTile): number => Math.max(0, ...t.items.map((i) => i.up)) * ITEM_PX + ITEM_PX;
