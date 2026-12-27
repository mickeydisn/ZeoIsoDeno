/**
 * The scene of the demonstrator: the drawing of the game (`SceneClient` and its worker) with the pieces the game's own
 * page uses for its growing buildings (iso-game/page). What is asked here is only what the demonstrator shows: the
 * ground, the quarter and its animation, the unit in hand, the flag.
 */
import { SceneClient } from "@iso-game/protocol/sceneClient.ts";
import type { LandChange, SceneMark } from "@iso-game/protocol/scene.ts";
import type { SceneToPage } from "@iso-game/protocol/sceneMessages.ts";
import { DrawList } from "@iso-game/page/drawList.ts";
import { GrowFlag } from "@iso-game/page/growFlag.ts";
import { Growings, type GrowOff, growOffPage } from "@iso-game/page/growings.ts";
import { growConfigs } from "../../../../libs/web/growConfigs.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import { levelsOf } from "@iso-engine/game/growing.ts";
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import { COATS } from "@iso-engine/game/terraform.ts";
import type { GameState, Placed, Point } from "@iso-engine/game/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { ZOOM_MAX } from "@iso-engine/iso/camera.ts";
import { type IsoView, terrace, toLand, toScreen } from "@iso-engine/iso/view.ts";
import { canvasRatio, type Definition, isArt, isSquare, zoomSteps } from "@iso-game/page/definition.ts";
import type { Demo } from "./demo.ts";

/** Px at zoom 1 of one level of an item. */
const ITEM_PX = 39;
const EARTH = COATS.find((c) => c.name === "Terre")!.id, GREEN = "#7ee08a", LIGHT = "#ff6a4a";
/** Pictures a second while something moves (half on a phone), and when nothing does; ms a movement is still felt. */
const PHONE = isPhone(navigator.userAgent, navigator.maxTouchPoints), SWIFT = PHONE ? 30 : 60, CALM = 12, FELT = 1200;
/** The farthest zoom: four quarters whole on a phone. */
const FAR = 0.12;
/** Ms of a glide of the view. */
const GLIDE = 450;
/** A new quarter is shown with this much room round it to grow, and never from farther than this zoom. */
const ROOM = 2.2, NEAR = 0.3;
/** The narrowest free width a view is framed in, px. */
const NARROW = 120;
const xy = (key: string) => key.split(",").map(Number) as [number, number];

/** The part of the window the menus leave free, px, from each side. */
export interface Free {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export class DemoScene {
  readonly client: SceneClient;
  readonly grow: GrowOff;
  readonly flag = new GrowFlag();
  /** The only zooms of a phone, the farthest first; null: any zoom. */
  readonly steps: readonly number[] | null;
  /** Called at the end of each picture (the card of a unit follows its piece). */
  onFrame: () => void = () => {};
  land: GameLand;
  private growings: Growings;
  private list = new DrawList();
  private demo: Demo | null = null;
  /** The levels the page gave to the tiles of the quarters, and the tiles without their plants and with bare earth. */
  private levels = new Map<string, number>();
  private bare = new Set<string>();
  private yards = new Set<string>();
  private coat: [number, number, number][] = [];
  private was = 0;
  private movedAt = 0;
  private lastView: unknown = null;
  /** The view goes softly from one place to another; ms since it left. */
  private glide: { from: IsoView; to: IsoView; at: number } | null = null;
  /** The quarter framed, until somebody moves the map: it is centred again when it grows out of sight. */
  private framed: { ids: number[]; free: () => Free } | null = null;

  constructor(private canvas: HTMLCanvasElement, private conf: MapConf, private files: PlantFiles, on: { landed(): void; sheets(left: number): void; preloaded(m: SceneToPage["preloaded"]): void; failed(e: string): void; stats(m: SceneToPage["stats"]): void }, private definition: Definition) {
    this.steps = PHONE ? zoomSteps(definition) : null;
    this.land = this.makeLand(conf);
    this.client = new SceneClient({
      worker: new Worker(new URL("./sceneWorker.ts", import.meta.url), { type: "module" }),
      canvas,
      levelAt: this.levelAt,
      // no last pass of colours on a phone, it waited a second for its card there: its sheets have them already (reduce.ts)
      start: { cartoon: true, game: { conf, files, town: null }, pictures: { scale: definition.scale, palette: definition.palette && !PHONE } },
      on: { landed: on.landed, sheets: (m) => on.sheets(m.left), preloaded: on.preloaded, grown: (m) => this.growings.played(m.id), failed: (m) => on.failed(m.message), stats: on.stats },
    });
    this.client.camera.zoomMin = FAR;
    // the canvas is stretched to the window: its pixels stay square (pixel art enlarges them itself)
    if (this.exact ? Number.isInteger(devicePixelRatio) : isSquare(definition, devicePixelRatio)) canvas.style.imageRendering = "pixelated";
    this.grow = growOffPage(() => new Worker(new URL("./growWorker.ts", import.meta.url), { type: "module" }));
    this.growings = new Growings((build) => this.demo?.def(build).grows?.config, growConfigs);
    this.growings.whole = true;
    this.growings.calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.size();
    addEventListener("resize", () => this.size());
  }

  private makeLand = (conf: MapConf) => new GameLand(conf, this.files, { mountains: 5, earthworks: true });
  private levelAt = (x: number, y: number): number => terrace(this.levels.get(tileKey(x, y)) ?? this.land.lvlAt(x, y));
  /** Pixel art at the zooms of a phone: one px of the canvas for one of the page. */
  private get exact(): boolean {
    return !!this.steps && isArt(this.definition);
  }
  private size(): void {
    this.client.resize(innerWidth, innerHeight, this.exact ? 1 : canvasRatio(this.definition, devicePixelRatio));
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
    this.coat = [];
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
    this.onFrame();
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

  /** The quarter's outline is green while its flag is in hand: none otherwise. */
  private openMarks(demo: Demo): SceneMark[] {
    const p = demo.quarter(demo.open);
    return p && demo.open === this.flag.waiting ? [{ kind: "mark", id: "open", shape: "tiles", tiles: p.cells.map((c) => [c.x, c.y]), color: GREEN, alpha: 0.06, edge: true }] : [];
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

  /**
   * The piece whose picture is under a px. A picture stands over its tile and up to its height (`topOf`), so the ground
   * is read at each step up from the px: the first one met is the front one, and a tall tower is hit over its whole height.
   * A tile that only closes a unit (a wall) belongs to its neighbour's unit (`unitOfTile`).
   */
  pieceAt(x: number, y: number): { id: number; unit: number | "heart" } | null {
    const { demo } = this;
    if (!demo) return null;
    const { zoom } = this.client.camera.view, tall = new Map<string, { p: Placed; up: number }>();
    let most = 0;
    for (const p of demo.quarters()) {
      for (const t of this.growings.tiles(p.id)) {
        const up = t.walk ? 8 : topOf(t);
        tall.set(tileKey(t.x, t.y), { p, up }), most = Math.max(most, up);
      }
    }
    for (let up = most; up >= 0; up -= 8) {
      const tile = this.client.pick(x, y + up * zoom).tile;
      const here = tile && tall.get(tileKey(tile.x, tile.y));
      if (!tile || !here || here.up < up) continue;
      const cfg = this.growings.config(here.p.build), unit = cfg && demo.unitOfTile(here.p, tile.x, tile.y, cfg);
      if (typeof unit === "number" || unit === "heart") return { id: here.p.id, unit };
    }
    return null;
  }

  /** The tiles of these units of a quarter are tinted; null: none. */
  light(id: number, units: number[] | null): void {
    const { demo } = this, p = demo?.quarter(id), cfg = p && this.growings.config(p.build);
    const colors = new Map<string, string>();
    if (demo && p && cfg && units?.length) {
      for (const t of this.growings.tiles(id)) {
        const unit = demo.unitOfTile(p, t.x, t.y, cfg);
        if (typeof unit === "number" && units.includes(unit)) colors.set(tileKey(t.x, t.y), LIGHT);
      }
    }
    this.growings.lit(id, colors.size ? colors : null);
  }

  /** The box of a unit of a quarter on the window, px: its middle, its top, bottom and sides, for the card that sits beside it. Asked each frame, it follows the camera. */
  spotOf(id: number, unit: number | "heart"): { x: number; y: number; top: number; bottom: number; left: number; right: number } | null {
    const { demo, client } = this, p = demo?.quarter(id), cfg = p && this.growings.config(p.build);
    if (!demo || !p || !cfg) return null;
    let x0 = Infinity, x1 = -Infinity, top = Infinity, bottom = -Infinity;
    for (const t of this.growings.tiles(id)) {
      if (demo.unitOfTile(p, t.x, t.y, cfg) !== unit) continue;
      const at = toScreen(client.camera.view, client.window, t.x + 0.5, t.y + 0.5, this.levelAt(t.x, t.y));
      x0 = Math.min(x0, at.sx), x1 = Math.max(x1, at.sx), top = Math.min(top, at.sy - topOf(t) * client.camera.view.zoom), bottom = Math.max(bottom, at.sy);
    }
    if (top === Infinity) return null;
    // a tile is wider than its middle: the box takes half a tile more each side
    const half = 24 * client.camera.view.zoom;
    return { x: (x0 + x1) / 2, y: (top + bottom) / 2, top, bottom: bottom + half / 2, left: x0 - half, right: x1 + half };
  }

  // ---------- the camera ----------

  /**
   * Shows these quarters whole in the part of the window left free, at once, and keeps them in its middle while they
   * grow; none: the middle of the ground. `how`: "new", with room to grow; "keep", at the zoom of now, by a glide. Only
   * the hand changes the zoom after that: pictures drawn at a zoom are not those of another one.
   */
  frameOn(list: Placed[], free: () => Free, how: "whole" | "new" | "keep" = "whole"): void {
    const { camera } = this.client, from = camera.view, box = this.boxOf(list), closest = how === "new" ? 1.2 : 1.6;
    if (how === "keep") {
      this.framed = list.length ? { ids: list.map((p) => p.id), free } : null;
      return this.refit();
    }
    this.framed = list.length ? { ids: list.map((p) => p.id), free } : null;
    const whole = box && this.zoomOf(box, free(), closest);
    const zoom = whole && this.stepOf(how === "new" ? Math.max(NEAR, Math.min(whole, this.zoomOf(box, free(), Infinity) / ROOM)) : whole);
    this.go(from, box ? this.viewOf(box, free(), zoom!) : this.viewOf({ x: 0.5, y: 0.5, z: this.levelAt(0, 0), x0: -200, x1: 200, y0: -200, y1: 200 }, free(), this.stepOf(1)), true);
  }

  /** The nearest of the zooms of a phone that is no closer than this one. */
  private stepOf(zoom: number): number {
    return this.steps ? this.steps.findLast((s) => s <= zoom * 1.001) ?? this.steps[0] : zoom;
  }
  /** Which of `steps` the view is at. */
  get zoomStep(): number {
    const { zoom } = this.glide?.to ?? this.client.camera.view;
    return (this.steps ?? []).findIndex((s) => Math.abs(s - zoom) < 0.001);
  }
  /** Goes to this one of `steps` at once: round the quarter framed, else round the middle of the window. */
  zoomTo(step: number): void {
    const { client, framed, demo } = this, zoom = this.steps?.[step], from = client.camera.view;
    if (!zoom) return;
    const box = framed && demo && this.boxOf(demo.quarters().filter((p) => framed.ids.includes(p.id)));
    this.go(from, box ? this.viewOf(box, framed.free(), zoom) : { ...from, zoom }, true);
  }

  /** A quarter framed grew out of sight: its middle comes back to the middle. */
  follow(): void {
    const { framed, client } = this, box = framed && this.boxOf(this.demo!.quarters().filter((p) => framed.ids.includes(p.id)));
    if (!box) return;
    const now = this.glide?.to ?? client.camera.view, free = framed.free();
    const at = toScreen(now, client.window, box.x, box.y, box.z), seen = at.sx + box.x0 * now.zoom >= free.left && at.sx + box.x1 * now.zoom <= client.window.w - free.right && at.sy + box.y0 * now.zoom >= free.top && at.sy + box.y1 * now.zoom <= client.window.h - free.bottom;
    if (!seen) this.refit();
  }

  /** `at once`: no glide. */
  private go(from: IsoView, to: IsoView, atOnce = false): void {
    this.glide = { from, to, at: atOnce ? -Infinity : performance.now() };
    this.touched();
  }

  /** Re-centres the framed quarters in what is free now, the zoom kept: a glide only when they are off by more than about 2 px. */
  refit(): void {
    const { framed, client, demo } = this, box = framed && demo && this.boxOf(demo.quarters().filter((p) => framed.ids.includes(p.id)));
    if (!framed || !box) return;
    const now = this.glide?.to ?? client.camera.view, to = this.viewOf(box, framed.free(), now.zoom);
    const a = toScreen(now, client.window, box.x, box.y, box.z), b = toScreen(to, client.window, box.x, box.y, box.z);
    if (Math.abs(a.sx - b.sx) < 2 && Math.abs(a.sy - b.sy) < 2) return;
    this.go(client.camera.view, to);
  }

  /** What the drawn pieces of these quarters take of the picture, px at zoom 1 from a point of the land: each tile that draws something, at its real height; a quarter with none yet, its cells. */
  private boxOf(list: Placed[]): Box | null {
    const [first] = list;
    if (!first) return null;
    const z = this.levelAt(first.x, first.y), box: Box = { x: first.x, y: first.y, z, x0: 0, x1: 0, y0: 0, y1: 0 }, origin = { x: first.x, y: first.y, z, zoom: 1 };
    const add = (x: number, y: number, up: number) => {
      const at = toScreen(origin, { w: 0, h: 0 }, x + 0.5, y + 0.5, this.levelAt(x, y));
      box.x0 = Math.min(box.x0, at.sx - 40), box.x1 = Math.max(box.x1, at.sx + 40);
      box.y0 = Math.min(box.y0, at.sy - up), box.y1 = Math.max(box.y1, at.sy + 24);
    };
    for (const p of list) {
      const drawn = this.growings.tiles(p.id).filter((t) => t.items.length);
      if (drawn.length) for (const t of drawn) add(t.x, t.y, topOf(t));
      else for (const c of p.cells) add(c.x, c.y, 24);
    }
    return box;
  }

  /** The zoom that shows a box whole in what is free. */
  private zoomOf(b: Box, free: Free, closest: number): number {
    const win = this.client.window, width = Math.max(NARROW, win.w - free.left - free.right), height = Math.max(NARROW, win.h - free.top - free.bottom);
    return Math.max(FAR, Math.min(ZOOM_MAX, closest, (width - 16) / (b.x1 - b.x0), (height - 16) / (b.y1 - b.y0)));
  }

  /** The view that has a box in the middle of what is free. */
  private viewOf(b: Box, free: Free, zoom: number): IsoView {
    // the px of the middle of what is free, from the point of the box
    const at = toLand({ x: b.x, y: b.y, z: b.z, zoom }, { w: 0, h: 0 }, (b.x0 + b.x1) / 2 * zoom - (free.left - free.right) / 2, (b.y0 + b.y1) / 2 * zoom - (free.top - free.bottom) / 2, b.z);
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
/** How high what stands on a tile goes, px at zoom 1: one level above its tallest item (a level is ITEM_PX; the pictures are not measured). */
const topOf = (t: LayoutTile): number => Math.max(0, ...t.items.map((i) => i.up)) * ITEM_PX + ITEM_PX;
