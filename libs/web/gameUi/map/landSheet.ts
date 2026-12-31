/// <reference lib="dom" />
/**
 * The land under a map turned like the screen, as one picture made ahead and wider than the map (`sheet`): most frames
 * only move it. Close, it is made of the plates (followPlates.ts); far, of blocks of the map with a px for a tile
 * (farBlocks.ts). Plates and blocks are kept once for all the maps of a page.
 */
import { ageRadius, areaSize, fogOn, homeOf, sight } from "@iso-engine/game/land/fog.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import type { SceneLand } from "../play/world/scene.ts";
import { FarBlocks } from "./farBlocks.ts";
import { type Area, PLATE, toMap } from "./followMath.ts";
import { drawBuilt, Plates } from "./followPlates.ts";

/** Tiles drawn round what is seen: the view goes that far before the sheet is made again. */
const MARGIN = 14;
/** Seconds between two looks at what changed, and between two sheets while the plates come. */
const LOOK = 0.5, SOON = 0.15;
/** Farther than this from the middle to the corners (tiles), the land is drawn from the blocks: too many plates. */
const FAR = 175;
/** Px of a side of a sheet at most. */
const MOST = 2048;
export const DARK = "#1c1f22";

/** A picture of the land: its corner (tiles), its side (tiles) and the px of a tile. */
interface Sheet extends Area {
  canvas: HTMLCanvasElement;
  scale: number;
}
export interface MapView extends Point {
  /** Px of a tile (css px), and the map around the middle. */
  k: number;
  w: number;
  h: number;
  /** Device px of a css px. */
  ratio: number;
}

const pictures = new WeakMap<object, { world: string; plates: Plates; blocks: FarBlocks }>();
/** The plates and blocks of a land: one set, whoever draws them. */
function picturesOf(land: SceneLand, world: string) {
  let of = pictures.get(land);
  if (of?.world !== world) pictures.set(land, of = { world, plates: new Plates(land), blocks: new FarBlocks() });
  return of;
}

export class LandSheet {
  /** The areas the player knows. */
  seen: Area[] = [];
  private from: ReturnType<typeof picturesOf> | null = null;
  private version = -1;
  private seenStamp = "";
  private sheet: Sheet = { canvas: document.createElement("canvas"), x: 0, y: 0, side: 0, scale: 1 };
  private stale = true;
  private far = false;
  /** Where every picture in reach was found ready: not looked for again until the view has moved a little. */
  private ready: Point | null = null;
  private lookIn = 0;
  private sheetIn = 0;

  /** Something else is shown (a zoom, a size): made again at once. */
  changed(): void {
    this.stale = true;
    this.ready = null;
    this.sheetIn = 0;
  }

  /** Each frame, before `draw`: reads what changed, twice a second. */
  look(dt: number, land: SceneLand, s: GameState, rules: Rules): void {
    this.sheetIn -= dt;
    if ((this.lookIn -= dt) > 0) return;
    this.lookIn = LOOK;
    const world = `${s.world.id}:${s.seed}:${s.planet ?? ""}`, from = picturesOf(land, world);
    if (from !== this.from) this.from = from, this.seenStamp = "", this.version = -1;
    const side = areaSize(rules), me = s.player ?? { x: 0, y: 0 };
    const stamp = `${s.age}:${Object.keys(s.seen_areas ?? {}).length}:${Math.floor(me.x / side)},${Math.floor(me.y / side)}:${s.placed.length}`;
    if (stamp !== this.seenStamp) {
      this.seenStamp = stamp;
      this.seen = seenAreas(s, rules, side);
      this.stale = true;
      this.ready = null;
    }
    from.plates.look(s, rules);
    if (from.plates.version === this.version) return;
    this.version = from.plates.version;
    this.stale = true;
    this.ready = null;
  }

  /** Draws the land under a view, the middle of the map in the middle of `g`'s canvas. */
  draw(g: CanvasRenderingContext2D, v: MapView, s: GameState, rules: Rules): void {
    this.prepare(v, s, rules);
    const { sheet } = this, k = v.k / sheet.scale * v.ratio, ax = toMap(1, 0, k), ay = toMap(0, 1, k), o = toMap(sheet.x - v.x, sheet.y - v.y, v.k);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = DARK;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(ax.x, ax.y, ay.x, ay.y, (o.x + v.w / 2) * v.ratio, (o.y + v.h / 2) * v.ratio);
    if (sheet.side) g.drawImage(sheet.canvas, 0, 0);
    g.setTransform(v.ratio, 0, 0, v.ratio, v.w / 2 * v.ratio, v.h / 2 * v.ratio);
  }

  /** Makes the sheet again when the view leaves it or when something changed; at most one new picture of land each time. */
  private prepare(v: MapView, s: GameState, rules: Rules): void {
    if (!this.from) return;
    const reach = Math.hypot(v.w, v.h) / 2 / v.k, { sheet } = this, far = reach > FAR;
    if (far !== this.far) this.far = far, this.ready = null, this.stale = true;
    // the view may hold more than what is known: the sheet stops there
    const want = this.frame(v, reach + MARGIN), scale = Math.min(MOST / want.side, far ? Math.max(0.25, v.k * v.ratio) : Math.ceil(v.k * v.ratio * 1.2));
    const seen = this.frame(v, reach), out = seen.x < sheet.x || seen.y < sheet.y || seen.x + seen.side > sheet.x + sheet.side || seen.y + seen.side > sheet.y + sheet.side;
    if (scale > sheet.scale * 1.4 || scale < sheet.scale / 2.5) this.stale = true;
    if (far) {
      const all = this.bounds;
      // the rough land first, a part a frame: nothing else is made meanwhile
      if (this.from.blocks.roughen(all.x0, all.y0, Math.max(all.x1 - all.x0, all.y1 - all.y0))) {
        this.stale = true;
        this.ready = null;
        if (out || this.sheetIn <= 0) this.make(want, scale, s, rules);
        return;
      }
    }
    const near = !!this.ready && Math.hypot(v.x - this.ready.x, v.y - this.ready.y) < 4, next = near ? null : this.missing(v, reach);
    if (!near) this.ready = next ? null : { x: v.x, y: v.y };
    if (next) {
      const { plates, blocks } = this.from;
      if (far ? blocks.draw(next.x, next.y) : plates.draw(next.x, next.y, s, rules)) this.stale = true;
      if (!out && this.sheetIn > 0) return;
    }
    if (out || this.stale && this.sheetIn <= 0) this.make(want, scale, s, rules);
  }

  /** A square round the view, cut to the land known (whole tiles). */
  private frame(at: Point, reach: number): Area {
    let { x0, y0, x1, y1 } = this.bounds;
    x0 = Math.max(x0, Math.floor(at.x - reach)), y0 = Math.max(y0, Math.floor(at.y - reach));
    x1 = Math.min(x1, Math.ceil(at.x + reach)), y1 = Math.min(y1, Math.ceil(at.y + reach));
    return { x: x0, y: y0, side: Math.max(1, x1 - x0, y1 - y0) };
  }
  private get bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const a of this.seen) x0 = Math.min(x0, a.x), y0 = Math.min(y0, a.y), x1 = Math.max(x1, a.x + a.side), y1 = Math.max(y1, a.y + a.side);
    return this.seen.length ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 1, y1: 1 };
  }

  /** The nearest picture that is known land and is missing, or old. */
  private missing(at: Point, reach: number): Point | null {
    const { plates, blocks } = this.from!, side = this.far ? FarBlocks.SIDE : PLATE, { x0, y0, x1, y1 } = this.bounds;
    const from = (v: number, low: number) => Math.floor(Math.max(v - reach, low) / side), to = (v: number, high: number) => Math.floor(Math.min(v + reach, high - 1) / side);
    let best: Point | null = null, nearest = Infinity;
    for (let x = from(at.x, x0); x <= to(at.x, x1); x++) {
      for (let y = from(at.y, y0); y <= to(at.y, y1); y++) {
        const d = Math.hypot((x + 0.5) * side - at.x, (y + 0.5) * side - at.y);
        if (d < nearest && d < reach + side && !(this.far ? blocks.get(x, y) : plates.get(x, y)?.fresh) && this.known(x * side, y * side, side)) best = { x, y }, nearest = d;
      }
    }
    return best;
  }

  /** Is a part of this square known? */
  private known = (x: number, y: number, side: number): boolean => this.seen.some((a) => x < a.x + a.side && x + side > a.x && y < a.y + a.side && y + side > a.y);

  private make({ x, y, side }: Area, scale: number, s: GameState, rules: Rules): void {
    const { canvas } = this.sheet, px = Math.ceil(side * scale), { plates, blocks } = this.from!;
    if (canvas.width !== px) canvas.width = canvas.height = px;
    this.sheet = { canvas, x, y, side, scale };
    this.stale = false;
    this.sheetIn = SOON;
    const g = canvas.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = !this.far || scale < 1;
    g.fillStyle = DARK;
    g.fillRect(0, 0, px, px);
    if (this.far) {
      const all = this.bounds, rough = blocks.rough();
      if (rough) g.drawImage(rough.canvas, (all.x0 - x) * scale, (all.y0 - y) * scale, rough.side * scale, rough.side * scale);
    }
    const size = this.far ? FarBlocks.SIDE : PLATE;
    // whole px: a picture that ends inside a px would leave a line between it and the next one
    const line = (n: number, from: number) => Math.round((n * size - from) * scale);
    for (let bx = Math.floor(x / size); bx * size < x + side; bx++) {
      for (let by = Math.floor(y / size); by * size < y + side; by++) {
        const picture = this.far ? blocks.get(bx, by) : plates.get(bx, by)?.canvas;
        if (picture) g.drawImage(picture, line(bx, x), line(by, y), line(bx + 1, x) - line(bx, x), line(by + 1, y) - line(by, y));
      }
    }
    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (this.far) drawBuilt(g, plates.withTowns(s), rules, x, y, side);
    g.imageSmoothingEnabled = true;
    if (fogOn(rules)) this.fog(g);
  }

  /** Dark where nobody went, with a soft edge: a tiny mask, made wide. */
  private fog(g: CanvasRenderingContext2D): void {
    const { x, y, side } = this.sheet, step = 4, x0 = Math.floor(x / step) * step, y0 = Math.floor(y / step) * step, n = Math.ceil(side / step) + 2;
    const mask = document.createElement("canvas"), m = (mask.width = mask.height = n, mask.getContext("2d")!);
    m.fillStyle = DARK;
    m.fillRect(0, 0, n, n);
    for (const a of this.seen) m.clearRect((a.x - x0) / step, (a.y - y0) / step, a.side / step, a.side / step);
    g.drawImage(mask, x0 - x, y0 - y, n * step, n * step);
  }
}

/** The areas of the fog that are open, as far as there are any. */
function seenAreas(s: GameState, rules: Rules, side: number): Area[] {
  const home = homeOf(s), cell = (v: number) => Math.floor(v / side), me = s.player ?? home, open = Object.keys(s.seen_areas ?? {}).map((k) => k.split(",").map(Number));
  const xs = [cell(home.x), cell(me.x), ...open.map(([x]) => x)], ys = [cell(home.y), cell(me.y), ...open.map(([, y]) => y)], more = Math.max(6, ageRadius(s, rules) + 1), out: Area[] = [], known = sight(s, rules);
  for (let x = Math.min(...xs) - more; x <= Math.max(...xs) + more; x++) {
    for (let y = Math.min(...ys) - more; y <= Math.max(...ys) + more; y++) if (known((x + 0.5) * side, (y + 0.5) * side)) out.push({ x: x * side, y: y * side, side });
  }
  return out;
}
