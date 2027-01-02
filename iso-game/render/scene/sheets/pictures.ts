/** How a cell of a sheet becomes jobs: whole, in strips, as a ground in two parts, as a slice of a growth. */
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { firstStrip, lastStrip, stripDepth } from "@iso-engine/iso/depth.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import type { GrowPicture } from "../../../../libs/engine/generator/building/growEffect/mod.ts";
import { Atlas } from "./atlas.ts";
import type { Jobs } from "../jobs.ts";
import type { LandThing, SceneLand } from "../ground/land.ts";
import type { LightFaces, Stand } from "../light/lightFaces.ts";
import { onPx, type SceneScreen } from "../camera/screen.ts";
import type { Cell, SceneSheets } from "./sheets.ts";

/** Sheet px of a flat ground over the front corner of its tile (a tile is 64), and of its low edges. */
const FLOOR_PX = 66, FLOOR_LIP = 14;
/** Ms a picture takes, at most, to make cells smaller when the view goes far. */
const HALVE_MS = 4;

/** A single tile follows the slope; a large footprint stands on the level of its middle. */
export function groundLevel(land: SceneLand, x: number, y: number, w: number, h: number): number {
  return w <= 1 && h <= 1 ? land.levelAt(x, y) : land.level(Math.floor(x + w / 2), Math.floor(y + h / 2));
}

export class Pictures {
  readonly atlas = new Atlas(undefined, true);
  /** Pixel art: the kept cells are halved from far. */
  art = false;
  /** The picture is made of large px: every picture on whole px (`onPx`). */
  whole = false;
  /** Px the sprite being drawn is moved by. In a small picture who walks goes by whole px, or his px would melt into one another a little more, a little less, at each step. */
  snapX = 0;
  snapY = 0;
  /** `faces` of the sprite pass, when this picture has a night or a sun. */
  lit: LightFaces | null = null;
  /** The level of the thing being queued, and what it is for the lamps; null: nothing. */
  level: number | null = null;
  /** The thing being queued is itself faint, a mere sign: no shadow. */
  faint = false;
  /** The thing of the land being drawn. */
  thing: LandThing | null = null;
  /** Pixel art seen from far: the kept cells are made this many times smaller again. */
  private half = 1;
  /** Until when cells are made smaller for this picture (ms): all of them at once would stop the drawing. */
  private halfUntil = 0;

  constructor(private jobs: Jobs, private sheets: SceneSheets) {}

  /** Before each picture. */
  begin(screen: SceneScreen, now: number): void {
    this.atlas.begin(screen.zoom / SHEET_SCALE, now);
    this.half = this.art ? Math.max(1, Math.round(this.sheets.scale * SHEET_SCALE / screen.zoom)) : 1;
    this.halfUntil = performance.now() + HALVE_MS;
  }

  /** A picture kept from one frame to the next: all its cells are made smaller at once. */
  halveAll(): void {
    this.halfUntil = Infinity;
  }

  /** The zoom as the eye sees it, for what is left out when small: in pixel art the buffer's does not tell. */
  sight(screen: SceneScreen): number {
    return this.art ? screen.view.zoom : screen.zoom;
  }

  /** The cell made smaller, or as it is until there is time to: the next picture makes some more. */
  private halfOf(cell: Cell): Cell {
    const small = this.sheets.halved(cell, this.half, performance.now() < this.halfUntil);
    if (!small) this.atlas.due = 0;
    return small ?? cell;
  }

  /** Queues a picture, in strips when `cut` and its footprint is larger than a tile. False when off the screen. */
  picture(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, depth: number, alpha: number, cut: boolean): boolean {
    if (this.half > 1) cell = this.halfOf(cell);
    const q = screen.zoom / SHEET_SCALE, { box } = cell;
    const [ax, ay] = cellAnchor(cell.shape, w, h), X = x, Y = y;
    x += this.snapX, y += this.snapY;
    if (this.whole) {
      // the whole picture moves to a whole px: its px stay those of the canvas, its strips are cut between them
      const l = x + (box.x0 - ax) * q, t = y + (box.y0 - ay) * q;
      x += onPx(l) - l, y += onPx(t) - t;
    }
    const left = x + (box.x0 - ax) * q, top = y + (box.y0 - ay) * q, right = x + (box.x1 - ax) * q, bottom = y + (box.y1 - ay) * q;
    // before what is out of the picture is left: its shadow may come in
    const stand = this.standOf(screen, cell, x, y, w, h, alpha, X, Y);
    if (right <= 0 || left >= screen.w || bottom <= 0 || top >= screen.h) return false;
    this.jobs.stand = stand;
    if (!cut || (w <= 1 && h <= 1)) {
      this.job(cell, box.x0, box.x1, left, right, top, bottom, depth, alpha);
      this.jobs.stand = null;
      return true;
    }
    const first = firstStrip(h), last = lastStrip(w), half = SX * screen.zoom;
    let from = left;
    for (let i = first; i <= last; i++) {
      // whole px between two strips, or a light line would show
      const to = i === last ? right : Math.min(right, onPx(x + (i + 1) * half));
      if (to <= from) continue;
      const a = ax + (from - x) / q, b = ax + (to - x) / q;
      if (to > 0 && from < screen.w) this.job(cell, a, b, from, to, top, bottom, depth + stripDepth(0, 0, i), alpha);
      from = to;
    }
    this.jobs.stand = null;
    return true;
  }

  /**
   * A ground one walks on. Its flat part comes before whoever is on it or steps on it from the tile behind (a whole tile
   * of depth more); what stands on it (a tree, crates) stays at its place.
   */
  floor(screen: SceneScreen, cell: Cell, x: number, y: number, depth: number, alpha: number, again: boolean): void {
    if (this.half > 1) cell = this.halfOf(cell);
    const q = screen.zoom / SHEET_SCALE, { box } = cell, [ax, ay] = cellAnchor(cell.shape, 1, 1);
    const left = x + (box.x0 - ax) * q, right = x + (box.x1 - ax) * q, top = y + (box.y0 - ay) * q, bottom = y + (box.y1 - ay) * q;
    if (right <= 0 || left >= screen.w || bottom <= 0 || top >= screen.h) return;
    // whole px between the two parts, or a light line would show
    const cut = ay - FLOOR_PX, stands = box.y0 < cut - FLOOR_LIP, line = stands ? Math.min(bottom, onPx(y + (cut - ay) * q)) : top;
    const part = (from: number, to: number, deep: number, rank: number, seen: number) => {
      if (to <= from) return;
      this.job(cell, box.x0, box.x1, left, right, from, to, deep, seen, rank);
      const j = this.jobs.last(), k = j.sh / (bottom - top);
      j.sy += (from - top) * k, j.sh = (to - from) * k;
    };
    this.jobs.stand = this.standOf(screen, cell, x, y, 1, 1, alpha);
    if (!again) part(line, bottom, depth + 1, 0, 1);
    if (stands) part(top, line, depth, 1, alpha);
    this.jobs.stand = null;
  }

  /** A picture of a growth: a slice of it, squashed about the middle of its foot (as `drawFrame` of the effect). */
  slice(screen: SceneScreen, cell: Cell, x: number, y: number, p: GrowPicture): void {
    if (this.half > 1) cell = this.halfOf(cell);
    const q = screen.zoom / SHEET_SCALE, { box } = cell, [ax, ay] = cellAnchor(cell.shape, 1, 1);
    const tall = p.tall ?? 1, wide = tall === 1 ? 1 : 1 / Math.sqrt(Math.max(0.55, tall)), foot = y - SY * screen.zoom, high = box.y1 - box.y0;
    const a = box.y1 - high * (p.to ?? 1), b = box.y1 - high * (p.from ?? 0), row = (r: number) => foot + (y + (r - ay) * q - foot) * tall;
    const left = x + (box.x0 - ax) * q * wide, right = x + (box.x1 - ax) * q * wide, top = row(a), bottom = row(b);
    if (right <= 0 || left >= screen.w || bottom <= 0 || top >= screen.h || b <= a) return;
    this.job(cell, box.x0, box.x1, left, right, top, bottom, p.x + p.y, p.alpha);
    if (a === box.y0 && b === box.y1) return;
    const j = this.jobs.last(), k = j.sh / high;
    j.sy += (a - box.y0) * k, j.sh = (b - a) * k;
  }

  /** What the lamps see of a picture: nothing by day. */
  private standOf(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, alpha: number, X = x, Y = y): Stand | null {
    const stand = this.lit && this.level !== null && !this.faint ? this.lit.stand(screen, cell, x, y, w, h, this.level, X, Y, this.thing) : null;
    // what is seen through (before the player, behind a hill) keeps its shadow, or it would go and come as one walks
    return alpha > 0.5 ? stand : null;
  }

  private job(cell: Cell, a: number, b: number, left: number, right: number, top: number, bottom: number, depth: number, alpha: number, rank = 1): void {
    const j = this.jobs.next(depth, rank), slot = cell.shared ? null : this.atlas.slot(cell), s = cell.scale ?? 1, k = slot ? slot.level : s;
    j.image = slot ? slot.canvas : cell.image;
    j.sx = slot ? slot.x + (a - cell.box.x0) * k : (cell.sx + a) * s;
    j.sy = slot ? slot.y : (cell.sy + cell.box.y0) * s;
    j.sw = (b - a) * k;
    j.sh = (cell.box.y1 - cell.box.y0) * k;
    j.dx = left;
    j.dy = top;
    j.dw = right - left;
    j.dh = bottom - top;
    if (this.whole) {
      j.dx = onPx(left), j.dy = onPx(top);
      j.dw = onPx(right) - j.dx, j.dh = onPx(bottom) - j.dy;
    }
    j.alpha = alpha;
  }
}
