/**
 * The ground kept as pictures, one per square of land and per scale: a frame only copies the squares on the screen.
 * A tile that changes repaints its own small part of the picture.
 */
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { SceneGround } from "@iso-game/protocol/scene.ts";
import { cartoonColor, paintCartoonTile } from "./cartoonGround.ts";
import { paintPiece, paintTile, paintTileFast } from "./groundPaint.ts";
import { EARTH_WAY, LAND_SIDE, type LandSquare, MADE_WAY, NO_WAY, type SceneLand, tileKey, type Way, type Ways } from "./land.ts";
import type { SceneScreen } from "./screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
/**
 * Pictures at this scale or smaller hold the land's plants and stones too, thousands of them: only those just in front of
 * a sprite are drawn again (spritePass.ts).
 */
export const FAR_SCALE = 0.75;
/** Room for a plant around its square, px at zoom 1: beside, above (what is piled up on a tile comes on top of it). */
const PLANT_SIDE = 64, PLANT_UP = 170;
/** The room above a square, for its highest tower. */
const roomOf = (square: LandSquare): number => square.things.reduce((up, t) => Math.max(up, t.up), 0) + PLANT_UP;
/** Draws a sheet picture with the front corner of its tile at (px, py); false while its sheet is not loaded. */
export type PaintLabel = (ctx: Ctx, label: string, px: number, py: number) => boolean;

/** The scales the pictures are made at; the nearest above the zoom is shown. */
const SCALES = [0.25, 0.5, 0.75, 1, 2];
/** Milliseconds per frame for new pictures, when something can already be shown. */
const BUDGET = 5, LEAST_BUDGET = 1;
/** Milliseconds a whole picture may take, for sixty a second. */
const PICTURE = 13;
/** Milliseconds without a change of zoom before the pictures of the new scale are made. */
const SETTLE = 120;
/** How far around the screen the land is painted ahead, px. */
const AHEAD = 260;
/** Levels a wall may go down under the lowest tile of its square. */
const WALL = 6;
/** Megabytes of pictures kept. */
const MAX_MB = isPhone(navigator.userAgent, navigator.maxTouchPoints) ? 110 : 220;
/** The smallest part of these two that lighter pictures keep. */
const LEAST = 0.25;
/** More changed tiles than this: the whole picture is made again. */
const MAX_PATCH = 40;

export interface Picture {
  canvas: OffscreenCanvas;
  cx: number;
  cy: number;
  scale: number;
  /** The picture's origin (front corner of the square, level 0) in it, px at zoom 1. */
  ox: number;
  oy: number;
  /** Room for what stands on it, px at zoom 1; 0: painted without it. */
  up: number;
  /** Tiles to paint again; null: everything. */
  stale: Set<number> | null;
  /** The pieces that wait for their sheet, by name. */
  lacks: Set<string>;
  used: number;
  /** What stands in it alone, `less` times smaller (spritePass.ts, `plantsHeld`): made when asked for, gone when the picture is painted. */
  standing: { canvas: OffscreenCanvas; less: number } | null;
}

export class GroundPictures implements Ways {
  /** Of each square of land: how many times its roads changed. */
  private stamps = new Map<number, number>();
  private pictures = new Map<string, Picture>();
  private pieces = new Map<number, SceneGround[]>();
  private frame = 0;
  /** The squares whose picture, as last drawn, holds their plants. */
  private held = new Map<number, Picture>();
  /** How far the highest tower of these pictures rises over a plant, px at zoom 1. */
  highest = 0;
  /** The scales of these pictures: pixel art has its own too (see `pixelArt`). */
  private scales = SCALES;
  /** Pixel art: everything on whole px. */
  private art = false;
  /** Bytes of pictures kept, and px painted ahead around the screen. */
  private mostBytes = MAX_MB * 1e6;
  private ahead = AHEAD;
  private zoom = 0;
  private zoomedAt = 0;
  /** The scale on the screen: after a zoom it stays until all squares seen have their picture at the new one. */
  private scale = 0;
  /** The next frame paints all it lacks, however long it takes. */
  rush = false;
  /** Pictures made or repaired since the last look (stats). */
  baked = 0;
  bytes = 0;
  /** Goes up when what lies on the ground may look different (stillGround.ts). */
  version = 0;
  /** What the rest of a picture takes (ms): the ground made anew has what is left of it, or the walk would jerk each time some land comes. */
  others = 0;
  /** The pieces the picture being painted lacks. */
  private lacks = new Set<string>();
  /** Said before each picture is painted: device px for one px of a sheet. */
  onScale?: (q: number) => void;

  private paintLabel: PaintLabel;

  constructor(private land: SceneLand, paintLabel: PaintLabel, private cartoon = false) {
    this.paintLabel = (ctx, label, px, py) => paintLabel(ctx, label, px, py) || (this.lacks.add(label), false);
  }

  /** Pixel art, `q` px of the canvas for one at zoom 1: pictures at that size and its halves, on whole px. */
  pixelArt(q: number): void {
    this.art = true;
    this.scales = [...new Set([q / 4, q / 2, q, ...SCALES])].sort((a, b) => a - b);
  }

  /** Lighter pictures (`scale`: of the sheets' own size): fewer megabytes kept, and the same land painted ahead. */
  keepLess(scale: number): void {
    this.mostBytes = MAX_MB * 1e6 * Math.max(LEAST, scale);
    this.ahead = Math.ceil(AHEAD * Math.max(LEAST, scale));
  }

  /** Another land: every picture goes, what the page laid on the ground stays. */
  reset(): void {
    for (const p of this.pictures.values()) this.free(p);
    this.pictures.clear();
    this.scale = 0;
    this.version++;
  }

  /** Gives the pixels back now: a canvas only dropped keeps them until the browser cleans up, and they pile up on a phone. */
  private free(p: Picture): void {
    this.stood(p, null);
    this.bytes -= p.canvas.width * p.canvas.height * 4;
    p.canvas.width = p.canvas.height = 0;
  }

  // ---------- what lies on the ground ----------

  way(x: number, y: number): Way {
    let way: Way = NO_WAY;
    for (const { look, label } of this.pieces.get(tileKey(x, y)) ?? []) {
      if (look !== "road") continue;
      if (!label?.startsWith("path_earth_")) return MADE_WAY;
      way = EARTH_WAY;
    }
    return way;
  }
  wayStamp(cx: number, cy: number): number {
    return this.stamps.get(tileKey(cx, cy)) ?? 0;
  }
  private stamp(g: SceneGround): void {
    if (g.look !== "road") return;
    const key = tileKey(sq(g.x), sq(g.y));
    this.stamps.set(key, (this.stamps.get(key) ?? 0) + 1);
  }

  put(g: SceneGround): void {
    this.stamp(g);
    const key = tileKey(g.x, g.y), list = this.pieces.get(key) ?? [];
    this.pieces.set(key, [...list.filter((p) => p.id !== g.id), g]);
    this.tileChanged(g.x, g.y, false);
  }
  drop(g: SceneGround): void {
    this.stamp(g);
    const key = tileKey(g.x, g.y), list = (this.pieces.get(key) ?? []).filter((p) => p.id !== g.id);
    if (list.length) this.pieces.set(key, list);
    else this.pieces.delete(key);
    this.tileChanged(g.x, g.y, false);
  }

  /** `shape`: the level changed, so the walls of the tiles behind change too, and the size of the pictures may. */
  tileChanged(x: number, y: number, shape: boolean): void {
    this.version++;
    const squares = new Set([`${sq(x)},${sq(y)}`]);
    if (shape) squares.add(`${sq(x + 1)},${sq(y)}`).add(`${sq(x)},${sq(y + 1)}`);
    for (const at of squares) {
      for (const scale of this.scales) {
        const p = this.pictures.get(`${at},${scale}`);
        if (p?.stale) p.stale = shape || p.stale.size >= MAX_PATCH ? null : p.stale.add(tileKey(x, y));
      }
    }
  }

  /** Pieces that waited for a sheet are tried again: only the pictures `there` has something for, or all would be painted again at each sheet that comes. */
  sheetsLoaded(there: (label: string) => boolean = () => true): void {
    for (const p of this.pictures.values()) if (p.stale && [...p.lacks].some(there)) p.stale = null, this.version++;
  }

  // ---------- the frame ----------

  private scaleFor(q: number): number {
    return this.scales.find((s) => s >= q * 0.9) ?? this.scales[this.scales.length - 1];
  }

  /** The squares seen on this screen, the far ones first. */
  private *seen(screen: SceneScreen): Generator<LandSquare> {
    const { from, to } = screen.squares(LAND_SIDE);
    for (let sum = to.sum; sum >= from.sum; sum--) {
      for (let cx = Math.max(from.cx, sum - to.cy); cx <= Math.min(to.cx, sum - from.cy); cx++) {
        const cy = sum - cx;
        if (!screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
        const square = this.land.square(cx, cy);
        if (square && this.onScreen(screen, square)) yield square; // else being made: seen in a moment
      }
    }
  }

  private picture(cx: number, cy: number, scale: number, square: LandSquare): Picture | undefined {
    const p = this.pictures.get(`${cx},${cy},${scale}`);
    // a tower rose over its picture
    if (p?.up && p.stale?.size && roomOf(square) > p.up) p.stale = null;
    return p;
  }

  /** Makes the pictures the squares seen lack at this scale, while `may` says so. True when they are all there. */
  private ready(screen: SceneScreen, scale: number, may: () => boolean): boolean {
    let all = true;
    for (const square of this.seen(screen)) {
      const { cx, cy } = square;
      let p = this.picture(cx, cy, scale, square);
      if (!p || !p.stale || p.stale.size) {
        if (!may()) {
          all = false;
          continue;
        }
        p = this.make(cx, cy, scale, p);
      }
      p.used = this.frame;
    }
    return all;
  }

  /** Milliseconds for new pictures in this frame. */
  private get budget(): number {
    return Math.max(LEAST_BUDGET, Math.min(BUDGET, PICTURE - this.others));
  }

  /** Paints ahead what a screen of another scale will show (pixel art about to halve). True when it is all there. */
  prepare(screen: SceneScreen): boolean {
    const start = performance.now();
    return this.ready(screen, this.scaleFor(screen.zoom), () => performance.now() - start < BUDGET);
  }

  /** Draws the squares on the screen. True when some pictures are still to be made. */
  draw(ctx: Ctx, screen: SceneScreen): boolean {
    this.frame++;
    const start = performance.now(), q = screen.zoom, scale = this.scaleFor(q);
    if (q !== this.zoom) this.zoom = q, this.zoomedAt = start;
    const zooming = !this.rush && start - this.zoomedAt < SETTLE;
    const { rush, budget } = this, inTime = () => rush || performance.now() - start < budget;
    // another scale comes all at once; too much memory to hold both: square by square
    if (!this.scale || rush || this.bytes > this.mostBytes || (this.scale !== scale && this.ready(screen, scale, () => !zooming && inTime()))) this.scale = scale;
    const held = this.scale;
    this.held.clear();
    this.highest = 0;
    let more = held !== scale;
    const { from, to } = screen.squares(LAND_SIDE);
    for (const square of this.seen(screen)) {
      const { cx, cy } = square;
      let p = held !== scale ? this.picture(cx, cy, held, square) : undefined;
      if (p?.stale) {
        // the picture of before, its changed tiles repaired
        if (p.stale.size && inTime()) p = this.make(cx, cy, held, p);
      } else {
        p = this.picture(cx, cy, scale, square);
        if (!p || !p.stale || p.stale.size) {
          const shown = p ?? this.other(cx, cy, scale);
          // while the zoom changes, what is there is stretched: the pictures made on the way would never be seen
          if (inTime() && !(zooming && shown)) p = this.make(cx, cy, scale, p);
          else if (shown) p = shown, more = true;
          else {
            this.plain(ctx, screen, square);
            more = true;
            continue;
          }
        }
      }
      p.used = this.frame;
      if (p.scale <= FAR_SCALE) this.held.set(tileKey(cx, cy), p), this.highest = Math.max(this.highest, p.up - PLANT_UP);
      ctx.drawImage(p.canvas, ...this.placeOf(p, screen));
    }
    // the land around, asked and painted before it comes on the screen
    for (let cx = from.cx - 1; cx <= to.cx + 1; cx++) {
      for (let cy = Math.max(from.cy - 1, from.sum - 1 - cx); cy <= Math.min(to.cy + 1, to.sum + 1 - cx); cy++) {
        const square = this.land.square(cx, cy);
        if (more || zooming || !square || !this.onScreen(screen, square, this.ahead)) continue;
        const p = this.pictures.get(`${cx},${cy},${scale}`);
        if (p && p.stale && !p.stale.size) p.used = this.frame;
        else if (this.bytes > this.mostBytes) continue;
        else this.make(cx, cy, scale, p).used = this.frame, more = true;
      }
    }
    if (this.bytes > this.mostBytes) this.forgetOld();
    if (this.pictures.size) this.rush = false;
    // the land around waits for the zoom to settle: it is still to be painted
    return more || zooming;
  }

  /** The picture of this square, as last drawn, held its plants: they are not to be drawn again. */
  holds(cx: number, cy: number): boolean {
    return this.held.has(tileKey(cx, cy));
  }
  /** The pictures last drawn that hold their plants, the far ones first. */
  get heldPictures(): Iterable<Picture> {
    return this.held.values();
  }
  /** Where a picture lies on this screen: x, y, w, h. */
  placeOf(p: Picture, screen: SceneScreen): [number, number, number, number] {
    const q = screen.zoom, [px, py] = screen.at(p.cx * LAND_SIDE, p.cy * LAND_SIDE, 0);
    const at: [number, number, number, number] = [px - p.ox * q, py - p.oy * q, p.canvas.width * q / p.scale, p.canvas.height * q / p.scale];
    return this.art ? at.map(Math.round) as typeof at : at;
  }
  stood(p: Picture, standing: Picture["standing"]): void {
    if (p.standing) this.bytes -= p.standing.canvas.width * p.standing.canvas.height * 4, p.standing.canvas.width = p.standing.canvas.height = 0;
    p.standing = standing;
    if (standing) this.bytes += standing.canvas.width * standing.canvas.height * 4;
  }
  /** Some of the last pictures held their plants. */
  get far(): boolean {
    return this.held.size > 0;
  }

  /** Does this square, with its own levels and its plants, touch the screen, or `round` px around it? */
  private onScreen(screen: SceneScreen, square: LandSquare, round = 0): boolean {
    const { cx, cy, low, high } = square, x = cx * LAND_SIDE, y = cy * LAND_SIDE, side = PLANT_SIDE * screen.zoom + round;
    return screen.x(x + LAND_SIDE, y) + side > 0 && screen.x(x, y + LAND_SIDE) - side < screen.w &&
      screen.y(x + LAND_SIDE, y + LAND_SIDE, high) - roomOf(square) * screen.zoom - round < screen.h && screen.y(x, y, low - WALL) + round > 0;
  }

  /** A square come too fast to be painted yet: its shape in one colour, for a few frames. */
  private plain(ctx: Ctx, screen: SceneScreen, { cx, cy }: LandSquare): void {
    const x = cx * LAND_SIDE, y = cy * LAND_SIDE, n = LAND_SIDE, last = LAND_SIDE - 1, mid = LAND_SIDE >> 1;
    ctx.beginPath();
    for (const [i, j] of [[0, 0], [n, 0], [n, n], [0, n]]) ctx.lineTo(...screen.at(x + i, y + j, this.land.level(x + Math.min(i, last), y + Math.min(j, last))));
    ctx.fillStyle = this.cartoon ? cartoonColor(this.land.kind(x + mid, y + mid)) : `#${this.land.color(x + mid, y + mid).toString(16).padStart(6, "0")}`;
    ctx.fill();
  }

  /** Paints one tile again over what is already drawn: a hill in front of a sprite. `ctx` is in device px. */
  paintOver(ctx: Ctx, screen: SceneScreen, x: number, y: number): void {
    const z = this.land.level(x, y), px = screen.x(x, y), py = screen.y(x, y, z);
    if (!this.cartoon && !this.pieces.has(tileKey(x, y))) {
      return paintTileFast(ctx, px, py, screen.zoom, this.land.color(x, y), z - this.land.level(x, y - 1), z - this.land.level(x - 1, y));
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(screen.zoom, screen.zoom);
    ctx.lineWidth = 0.6 / screen.zoom;
    this.onScale?.(screen.zoom / 2);
    this.tile(ctx, x, y, z, 0, 0);
    ctx.restore();
  }

  /** The picture of a square at another scale: the next finer one, else the finest. */
  private other(cx: number, cy: number, scale: number): Picture | undefined {
    let found: Picture | undefined;
    for (const s of this.scales) {
      const p = this.pictures.get(`${cx},${cy},${s}`);
      if (p) found = p;
      if (p && s > scale) break;
    }
    return found;
  }

  private make(cx: number, cy: number, scale: number, old: Picture | undefined): Picture {
    this.baked++;
    const square = this.land.square(cx, cy)!, x0 = cx * LAND_SIDE, y0 = cy * LAND_SIDE;
    if (old?.stale) {
      const stale = old.stale;
      old.stale = new Set();
      this.paint(old, x0, y0, stale);
      return old;
    }
    let low = square.low;
    for (let i = 0; i < LAND_SIDE; i++) low = Math.min(low, this.land.level(x0 + i, y0 - 1), this.land.level(x0 - 1, y0 + i));
    const up = scale <= FAR_SCALE ? roomOf(square) : 0;
    let ox = LAND_SIDE * SX + (scale <= FAR_SCALE ? PLANT_SIDE : 2), oy = LAND_SIDE * 2 * SY + square.high * LEVEL_PX + (up || 34);
    if (this.art) ox = Math.ceil(ox * scale) / scale, oy = Math.ceil(oy * scale) / scale;
    const w = Math.ceil(2 * ox * scale), h = Math.ceil((oy - low * LEVEL_PX + 2) * scale);
    if (old) this.free(old);
    const p: Picture = { canvas: new OffscreenCanvas(w, h), cx, cy, scale, ox, oy, up, stale: new Set(), lacks: new Set(), used: this.frame, standing: null };
    this.bytes += w * h * 4;
    this.paint(p, x0, y0, null);
    this.pictures.set(`${cx},${cy},${scale}`, p);
    return p;
  }

  /** `only`: just these tiles, inside their own small rectangles. */
  private paint(p: Picture, x0: number, y0: number, only: Set<number> | null): void {
    this.stood(p, null);
    const ctx = p.canvas.getContext("2d")!;
    this.onScale?.(p.scale / 2);
    ctx.setTransform(p.scale, 0, 0, p.scale, p.ox * p.scale, p.oy * p.scale);
    // wide enough to cover the edge shared with the next picture, half transparent in both
    ctx.lineWidth = 1.6 / p.scale;
    // a part of it only: what the rest lacked is still to come
    this.lacks = only ? new Set(p.lacks) : new Set();
    const clips: number[][] = [];
    if (only) {
      for (let i = 0; i < LAND_SIDE; i++) {
        for (let j = 0; j < LAND_SIDE; j++) {
          if (!only.has(tileKey(x0 + i, y0 + j))) continue;
          const x = x0 + i, y = y0 + j, z = this.land.level(x, y), py = -(i + j) * SY - z * LEVEL_PX;
          // down to the foot of its walls: the step of a path is on them
          const wall = Math.max(0, z - Math.min(this.land.level(x - 1, y), this.land.level(x, y - 1))) * LEVEL_PX;
          // with the plants: a tree is wider and higher than its tile
          const plants = p.scale <= FAR_SCALE, side = plants ? PLANT_SIDE : SX + 1, up = p.up || 2 * SY + 34;
          clips.push(whole(p, (i - j) * SX - side, py - up, 2 * side, up + 2 + wall));
        }
      }
      ctx.save();
      ctx.beginPath();
      for (const [x, y, w, h] of clips) ctx.rect(x, y, w, h);
      ctx.clip();
      for (const [x, y, w, h] of clips) ctx.clearRect(x, y, w, h);
    }
    for (let sum = 2 * LAND_SIDE - 2; sum >= 0; sum--) {
      for (let i = Math.max(0, sum - LAND_SIDE + 1); i <= Math.min(LAND_SIDE - 1, sum); i++) {
        const j = sum - i, z = this.land.level(x0 + i, y0 + j);
        const px = (i - j) * SX, py = -sum * SY - z * LEVEL_PX;
        if (only && !clips.some(([x, y, w, h]) => px + SX > x && px - SX < x + w && py - 70 < y + h && py + 400 > y)) continue;
        this.tile(ctx, x0 + i, y0 + j, z, px, py, p.scale > 0.25);
      }
    }
    if (p.scale <= FAR_SCALE) this.plants(ctx, p, x0, y0, only && clips);
    if (only) ctx.restore();
    p.lacks = this.lacks;
    this.lacks = new Set();
  }

  private plants(ctx: Ctx, p: Picture, x0: number, y0: number, clips: number[][] | null): void {
    const things = [...this.land.square(p.cx, p.cy)!.things].sort((a, b) => b.x + b.y - a.x - a.y);
    for (const t of things) {
      const x = t.x - x0, y = t.y - y0, px = (x - y) * SX, py = -(x + y) * SY - t.z * LEVEL_PX - t.up;
      if (clips && !clips.some(([x, y, w, h]) => px + PLANT_SIDE > x && px - PLANT_SIDE < x + w && py - PLANT_UP < y + h && py + 40 > y)) continue;
      this.paintLabel(ctx, t.key, px, py);
    }
  }

  /** The tile and its pieces; false when a piece's sheet is not there yet. */
  private tile(ctx: Ctx, x: number, y: number, z: number, px: number, py: number, detail = true): boolean {
    let whole = true;
    if (this.cartoon) whole = paintCartoonTile(ctx, this.land, this.paintLabel, x, y, z, px, py, detail);
    else paintTile(ctx, px, py, this.land.color(x, y), z - this.land.level(x, y - 1), z - this.land.level(x - 1, y));
    for (const g of this.pieces.get(tileKey(x, y)) ?? []) {
      if (g.label && this.paintLabel(ctx, `${g.label}_${g.dir ?? "NE"}`, px, py)) continue;
      if (g.label) whole = false;
      paintPiece(ctx, px, py, g);
    }
    return whole;
  }

  private forgetOld(): void {
    const old = [...this.pictures].filter(([, p]) => p.used < this.frame - 1).sort((a, b) => a[1].used - b[1].used);
    for (const [key, p] of old) {
      if (this.bytes < this.mostBytes * 0.7) return;
      this.free(p);
      this.pictures.delete(key);
    }
  }
}

/** A rectangle grown to whole px of the picture: its edges would be seen else. */
function whole(p: Picture, x: number, y: number, w: number, h: number): number[] {
  const at = (v: number, o: number, up: number) => Math.floor((v + o) * p.scale + up) / p.scale - o;
  const x0 = at(x, p.ox, 0), y0 = at(y, p.oy, 0);
  return [x0, y0, at(x + w, p.ox, 0.999) - x0, at(y + h, p.oy, 0.999) - y0];
}
const sq = (v: number): number => Math.floor(v / LAND_SIDE);
