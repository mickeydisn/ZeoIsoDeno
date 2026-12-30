/**
 * The ground kept as pictures, one per square of land and per scale: a frame only copies the squares on the screen.
 * A tile that changes repaints its own small part of the picture.
 */
import type { SceneGround } from "@iso-game/protocol/scene.ts";
import { cartoonColor } from "./cartoonGround.ts";
import { GroundPieces } from "./groundPieces.ts";
import { FAR_SCALE, GroundStore, type Picture, PLANT_SIDE, PLANT_UP, roomOf } from "./groundStore.ts";
import { cssColor, LAND_SIDE, type LandSquare, type SceneLand, tileKey, type Way, type Ways } from "./land.ts";
import { onPx, type SceneScreen } from "../camera/screen.ts";
import { type PaintLabel, SquarePainter } from "./squarePainter.ts";

export { FAR_SCALE, type PaintLabel, type Picture };

type Ctx = OffscreenCanvasRenderingContext2D;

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
/** The smallest part of the megabytes and of the land painted ahead that lighter pictures keep. */
const LEAST = 0.25;
/** More changed tiles than this: the whole picture is made again. */
const MAX_PATCH = 40;

export class GroundPictures implements Ways {
  private store = new GroundStore();
  private pieces = new GroundPieces((x, y) => this.tileChanged(x, y, false));
  private painter: SquarePainter;
  private frame = 0;
  /** The squares whose picture, as last drawn, holds their plants. */
  private held = new Map<number, Picture>();
  /** How far the highest tower of these pictures rises over a plant, px at zoom 1. */
  highest = 0;
  private ahead = AHEAD;
  private zoom = 0;
  private zoomedAt = 0;
  /** The scale on the screen: after a zoom it stays until all squares seen have their picture at the new one. */
  private scale = 0;
  /** A square on the screen was shown with an older picture, or without one. */
  private late = false;
  /** The next frame paints all it lacks, however long it takes. */
  rush = false;
  /** Pictures made or repaired since the last look (stats). */
  baked = 0;
  /** Goes up when what lies on the ground may look different (stillGround.ts). */
  version = 0;
  /** What the rest of a picture takes (ms): the ground made anew has what is left of it, or the walk would jerk each time some land comes. */
  others = 0;

  constructor(private land: SceneLand, paintLabel: PaintLabel, private cartoon = false) {
    this.painter = new SquarePainter(land, this.pieces, paintLabel, cartoon);
  }

  /** Said before each picture is painted: device px for one px of a sheet. */
  set onScale(told: (q: number) => void) {
    this.painter.onScale = told;
  }

  get bytes(): number {
    return this.store.bytes;
  }

  /** The picture is made of large px: every picture on whole px (`onPx`). */
  whole = false;
  /** Pixel art, `q` px of the canvas for one at zoom 1: pictures at that size and its halves, on whole px. */
  pixelArt(q: number): void {
    this.store.pixelArt(q);
  }

  /** Lighter pictures (`scale`: of the sheets' own size): fewer megabytes kept, and the same land painted ahead. */
  keepLess(scale: number): void {
    this.store.keepLess(Math.max(LEAST, scale));
    this.ahead = Math.ceil(AHEAD * Math.max(LEAST, scale));
  }

  /** Another land: every picture goes, what the page laid on the ground stays. */
  reset(): void {
    this.store.clear();
    this.scale = 0;
    this.version++;
  }

  // ---------- what lies on the ground ----------

  way(x: number, y: number): Way {
    return this.pieces.way(x, y);
  }
  wayStamp(cx: number, cy: number): number {
    return this.pieces.wayStamp(cx, cy);
  }
  put(g: SceneGround): void {
    this.pieces.put(g);
  }
  drop(g: SceneGround): void {
    this.pieces.drop(g);
  }

  /** `shape`: the level changed, so the walls of the tiles behind change too, and the size of the pictures may. */
  tileChanged(x: number, y: number, shape: boolean): void {
    this.version++;
    const squares = new Set([`${sq(x)},${sq(y)}`]);
    if (shape) squares.add(`${sq(x + 1)},${sq(y)}`).add(`${sq(x)},${sq(y + 1)}`);
    for (const at of squares) {
      for (const scale of this.store.scales) {
        const p = this.store.pictures.get(`${at},${scale}`);
        if (p?.stale) p.stale = shape || p.stale.size >= MAX_PATCH ? null : p.stale.add(tileKey(x, y));
      }
    }
  }

  /** Pieces that waited for a sheet are tried again: only the pictures `there` has something for, or all would be painted again at each sheet that comes. */
  sheetsLoaded(there: (label: string) => boolean = () => true): void {
    for (const p of this.store.pictures.values()) if (p.stale && [...p.lacks].some(there)) p.stale = null, this.version++;
  }

  // ---------- the frame ----------

  /** Paints ahead what a screen of another scale will show (pixel art about to halve). True when it is all there. */
  prepare(screen: SceneScreen): boolean {
    const start = performance.now();
    return this.ready(screen, this.store.scaleFor(screen.zoom), () => performance.now() - start < BUDGET);
  }

  /** Draws the squares on the screen. True when some pictures are still to be made. */
  draw(ctx: Ctx, screen: SceneScreen): boolean {
    this.frame++;
    const start = performance.now(), q = screen.zoom, scale = this.store.scaleFor(q);
    if (q !== this.zoom) this.zoom = q, this.zoomedAt = start;
    const zooming = !this.rush && start - this.zoomedAt < SETTLE;
    const { rush, budget } = this, inTime = () => rush || performance.now() - start < budget;
    // another scale comes all at once; too much memory to hold both: square by square
    if (!this.scale || rush || this.store.full || (this.scale !== scale && this.ready(screen, scale, () => !zooming && inTime()))) this.scale = scale;
    const held = this.scale;
    this.held.clear();
    this.highest = 0;
    this.late = held !== scale;
    for (const square of this.seen(screen)) {
      const p = this.pictureOf(square, held, scale, zooming, inTime);
      if (!p) {
        this.plain(ctx, screen, square);
        continue;
      }
      p.used = this.frame;
      if (p.scale <= FAR_SCALE) this.held.set(tileKey(square.cx, square.cy), p), this.highest = Math.max(this.highest, p.up - PLANT_UP);
      ctx.drawImage(p.canvas, ...this.placeOf(p, screen));
    }
    const more = this.paintAhead(screen, scale, this.late, zooming);
    if (this.store.full) this.store.forgetOld(this.frame);
    if (this.store.pictures.size) this.rush = false;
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
  /** Some of the last pictures held their plants. */
  get far(): boolean {
    return this.held.size > 0;
  }
  /** Where a picture lies on this screen: x, y, w, h. */
  placeOf(p: Picture, screen: SceneScreen): [number, number, number, number] {
    const q = screen.zoom, [px, py] = screen.at(p.cx * LAND_SIDE, p.cy * LAND_SIDE, 0);
    const at: [number, number, number, number] = [px - p.ox * q, py - p.oy * q, p.canvas.width * q / p.scale, p.canvas.height * q / p.scale];
    return this.whole ? at.map(onPx) as typeof at : at;
  }
  stood(p: Picture, standing: Picture["standing"]): void {
    this.store.stood(p, standing);
  }
  /** Paints one tile again over what is already drawn: a hill in front of a sprite. `ctx` is in device px. */
  paintOver(ctx: Ctx, screen: SceneScreen, x: number, y: number): void {
    this.painter.paintOver(ctx, screen, x, y);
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

  /** Does this square, with its own levels and its plants, touch the screen, or `round` px around it? */
  private onScreen(screen: SceneScreen, square: LandSquare, round = 0): boolean {
    const { cx, cy, low, high } = square, x = cx * LAND_SIDE, y = cy * LAND_SIDE, side = PLANT_SIDE * screen.zoom + round;
    return screen.x(x + LAND_SIDE, y) + side > 0 && screen.x(x, y + LAND_SIDE) - side < screen.w &&
      screen.y(x + LAND_SIDE, y + LAND_SIDE, high) - roomOf(square) * screen.zoom - round < screen.h && screen.y(x, y, low - WALL) + round > 0;
  }

  private picture(square: LandSquare, scale: number): Picture | undefined {
    const p = this.store.get(square.cx, square.cy, scale);
    // a tower rose over its picture
    if (p?.up && p.stale?.size && roomOf(square) > p.up) p.stale = null;
    return p;
  }

  /** The picture to show for this square, made or repaired while there is time; undefined: none yet. */
  private pictureOf(square: LandSquare, held: number, scale: number, zooming: boolean, inTime: () => boolean): Picture | undefined {
    const { cx, cy } = square, before = held !== scale ? this.picture(square, held) : undefined;
    // the picture of before, its changed tiles repaired
    if (before?.stale) return before.stale.size && inTime() ? this.make(cx, cy, held, before) : before;
    const p = this.picture(square, scale);
    if (p?.stale && !p.stale.size) return p;
    const shown = p ?? this.store.other(cx, cy, scale);
    // while the zoom changes, what is there is stretched: the pictures made on the way would never be seen
    if (inTime() && !(zooming && shown)) return this.make(cx, cy, scale, p);
    this.late = true;
    return shown;
  }

  /** Makes the pictures the squares seen lack at this scale, while `may` says so. True when they are all there. */
  private ready(screen: SceneScreen, scale: number, may: () => boolean): boolean {
    let all = true;
    for (const square of this.seen(screen)) {
      let p = this.picture(square, scale);
      if (!p || !p.stale || p.stale.size) {
        if (!may()) {
          all = false;
          continue;
        }
        p = this.make(square.cx, square.cy, scale, p);
      }
      p.used = this.frame;
    }
    return all;
  }

  /** The land around, asked and painted (one picture a frame) before it comes on the screen. True when `more` is to be made. */
  private paintAhead(screen: SceneScreen, scale: number, more: boolean, zooming: boolean): boolean {
    for (const [cx, cy] of screen.eachSquare(LAND_SIDE, 1)) {
      const square = this.land.square(cx, cy);
      if (more || zooming || !square || !this.onScreen(screen, square, this.ahead)) continue;
      const p = this.store.get(cx, cy, scale);
      if (p && p.stale && !p.stale.size) p.used = this.frame;
      else if (this.store.full) continue;
      else this.make(cx, cy, scale, p).used = this.frame, more = true;
    }
    return more;
  }

  /** Milliseconds for new pictures in this frame. */
  private get budget(): number {
    return Math.max(LEAST_BUDGET, Math.min(BUDGET, PICTURE - this.others));
  }

  /** A square come too fast to be painted yet: its shape in one colour, for a few frames. */
  private plain(ctx: Ctx, screen: SceneScreen, { cx, cy }: LandSquare): void {
    const x = cx * LAND_SIDE, y = cy * LAND_SIDE, n = LAND_SIDE, last = LAND_SIDE - 1, mid = LAND_SIDE >> 1;
    ctx.beginPath();
    for (const [i, j] of [[0, 0], [n, 0], [n, n], [0, n]]) ctx.lineTo(...screen.at(x + i, y + j, this.land.level(x + Math.min(i, last), y + Math.min(j, last))));
    ctx.fillStyle = this.cartoon ? cartoonColor(this.land.kind(x + mid, y + mid)) : cssColor(this.land.color(x + mid, y + mid));
    ctx.fill();
  }

  /** Repairs the changed tiles of `old`, or paints the whole picture anew. */
  private make(cx: number, cy: number, scale: number, old: Picture | undefined): Picture {
    this.baked++;
    const square = this.land.square(cx, cy)!;
    if (old?.stale) {
      const stale = old.stale;
      old.stale = new Set();
      this.store.stood(old, null);
      this.painter.paint(old, stale);
      return old;
    }
    const p = this.store.blank(this.land, square, scale, old);
    p.used = this.frame;
    this.painter.paint(p, null);
    this.store.keep(p);
    return p;
  }
}

const sq = (v: number): number => Math.floor(v / LAND_SIDE);
