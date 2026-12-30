/** The pictures of the ground that are kept: their size, their memory, which one goes. One per square of land and per scale. */
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { LAND_SIDE, type LandSquare, type SceneLand } from "./land.ts";

/**
 * Pictures at this scale or smaller hold the land's plants and stones too, thousands of them: only those just in front of
 * a sprite are drawn again (spritePass.ts).
 */
export const FAR_SCALE = 0.75;
/** Room for a plant around its square, px at zoom 1: beside, above (what is piled up on a tile comes on top of it). */
export const PLANT_SIDE = 64, PLANT_UP = 170;
/** The room above a square, for its highest tower. */
export const roomOf = (square: LandSquare): number => square.things.reduce((up, t) => Math.max(up, t.up), 0) + PLANT_UP;

/** The scales the pictures are made at; the nearest above the zoom is shown. */
const SCALES = [0.25, 0.5, 0.75, 1, 2];
/** Megabytes of pictures kept. */
const MAX_MB = isPhone(navigator.userAgent, navigator.maxTouchPoints) ? 110 : 220;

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

export class GroundStore {
  readonly pictures = new Map<string, Picture>();
  bytes = 0;
  /** Pixel art has its own scales too (see `pixelArt`). */
  scales = SCALES;
  /** Pixel art: everything on whole px. */
  art = false;
  private mostBytes = MAX_MB * 1e6;

  /** Pixel art, `q` px of the canvas for one at zoom 1: pictures at that size and its halves, on whole px. */
  pixelArt(q: number): void {
    this.art = true;
    this.scales = [...new Set([q / 4, q / 2, q, ...SCALES])].sort((a, b) => a - b);
  }

  /** `part` of the megabytes kept. */
  keepLess(part: number): void {
    this.mostBytes = MAX_MB * 1e6 * part;
  }

  get full(): boolean {
    return this.bytes > this.mostBytes;
  }

  scaleFor(q: number): number {
    return this.scales.find((s) => s >= q * 0.9) ?? this.scales[this.scales.length - 1];
  }

  get(cx: number, cy: number, scale: number): Picture | undefined {
    return this.pictures.get(`${cx},${cy},${scale}`);
  }

  /** The picture of a square at another scale: the next finer one, else the finest. */
  other(cx: number, cy: number, scale: number): Picture | undefined {
    let found: Picture | undefined;
    for (const s of this.scales) {
      const p = this.get(cx, cy, s);
      if (p) found = p;
      if (p && s > scale) break;
    }
    return found;
  }

  /** An empty picture of the right size, in place of `old`; `keep` it once painted. */
  blank(land: SceneLand, square: LandSquare, scale: number, old: Picture | undefined): Picture {
    const { cx, cy } = square, x0 = cx * LAND_SIDE, y0 = cy * LAND_SIDE;
    let low = square.low;
    for (let i = 0; i < LAND_SIDE; i++) low = Math.min(low, land.level(x0 + i, y0 - 1), land.level(x0 - 1, y0 + i));
    const far = scale <= FAR_SCALE, up = far ? roomOf(square) : 0;
    let ox = LAND_SIDE * SX + (far ? PLANT_SIDE : 2), oy = LAND_SIDE * 2 * SY + square.high * LEVEL_PX + (up || 34);
    if (this.art) ox = Math.ceil(ox * scale) / scale, oy = Math.ceil(oy * scale) / scale;
    const w = Math.ceil(2 * ox * scale), h = Math.ceil((oy - low * LEVEL_PX + 2) * scale);
    if (old) this.free(old);
    const p: Picture = { canvas: new OffscreenCanvas(w, h), cx, cy, scale, ox, oy, up, stale: new Set(), lacks: new Set(), used: 0, standing: null };
    this.bytes += w * h * 4;
    return p;
  }

  keep(p: Picture): void {
    this.pictures.set(`${p.cx},${p.cy},${p.scale}`, p);
  }

  /** Puts in place of what stands in a picture, and gives the pixels of before back. */
  stood(p: Picture, standing: Picture["standing"]): void {
    if (p.standing) this.bytes -= p.standing.canvas.width * p.standing.canvas.height * 4, p.standing.canvas.width = p.standing.canvas.height = 0;
    p.standing = standing;
    if (standing) this.bytes += standing.canvas.width * standing.canvas.height * 4;
  }

  /** Gives the pixels back now: a canvas only dropped keeps them until the browser cleans up, and they pile up on a phone. */
  private free(p: Picture): void {
    this.stood(p, null);
    this.bytes -= p.canvas.width * p.canvas.height * 4;
    p.canvas.width = p.canvas.height = 0;
  }

  clear(): void {
    for (const p of this.pictures.values()) this.free(p);
    this.pictures.clear();
  }

  /** Over the megabytes: the pictures not seen at `frame` or the one before go, the oldest first. */
  forgetOld(frame: number): void {
    const old = [...this.pictures].filter(([, p]) => p.used < frame - 1).sort((a, b) => a[1].used - b[1].used);
    for (const [key, p] of old) {
      if (this.bytes < this.mostBytes * 0.7) return;
      this.free(p);
      this.pictures.delete(key);
    }
  }
}
