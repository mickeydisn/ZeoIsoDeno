/**
 * What the mouse points at: the tile (top or side of the land) and the building or person (its picture, roof
 * included). Computed directly from the point: no search over the map. Pure.
 */
import { cellAnchor, type CellShape, SHEET_SCALE } from "./cell.ts";
import { type Footprint, stripAt, stripDepth } from "./depth.ts";
import { ISO_TILE_STEP_X, ISO_TILE_STEP_Y } from "./placement.ts";
import { type IsoView, LEVEL_PX, toScreen, type Window2D } from "./view.ts";

export type LevelAt = (x: number, y: number) => number;

/** How far above and below the view's level the land is looked for, in levels. */
const LEVELS_AROUND = 60;

/** The tile drawn at (sx, sy), hills and cliffs counted, or null. */
export function pickTile(v: IsoView, win: Window2D, sx: number, sy: number, levelAt: LevelAt): { x: number; y: number } | null {
  // `across` = x - y of every land point under this px; `up` = its height on the screen, px at zoom 1
  const across = v.x - v.y + (sx - win.w / 2) / (ISO_TILE_STEP_X * v.zoom);
  const up = (v.x + v.y) * ISO_TILE_STEP_Y + v.z * LEVEL_PX + (win.h / 2 - sy) / v.zoom;
  const nearest = (up - (v.z + LEVELS_AROUND) * LEVEL_PX) / ISO_TILE_STEP_Y;
  const farthest = (up - (v.z - LEVELS_AROUND) * LEVEL_PX) / ISO_TILE_STEP_Y;
  // the tiles crossed by the line x - y = across, from the nearest
  let x = Math.floor((nearest + across) / 2), y = Math.floor((nearest - across) / 2);
  while (x + y <= farthest) {
    const z = levelAt(x, y);
    const right = across >= x - y; // the line enters by the side y (right) or by the side x
    const front = right ? across + 2 * y : 2 * x - across;
    const back = across >= x - y ? 2 * (x + 1) - across : across + 2 * (y + 1);
    const beside = right ? levelAt(x, y - 1) : levelAt(x - 1, y);
    const low = front * ISO_TILE_STEP_Y + Math.min(z, beside) * LEVEL_PX;
    const high = back * ISO_TILE_STEP_Y + z * LEVEL_PX;
    if (up >= low && up < high) return { x, y };
    if (across >= x - y) x++;
    else y++;
  }
  return null;
}

/** The outline of one picture: 1 bit per square of `step` sheet px, row by row. */
export interface CellOutline extends CellShape {
  step: number;
  cols: number;
  bits: Uint8Array;
}

/** Is there something at (px, py) of the cell? */
export function outlineHit(o: CellOutline, px: number, py: number): boolean {
  if (px < 0 || py < 0 || px >= o.cw || py >= o.ch) return false;
  const i = Math.floor(py / o.step) * o.cols + Math.floor(px / o.step);
  return (o.bits[i >> 3] >> (i & 7) & 1) === 1;
}

/** Outline of a cell from its alpha values (one per square of `step` px: `cols` per row). */
export function outlineOf(cell: CellShape, step: number, cols: number, alphas: ArrayLike<number>): CellOutline {
  const bits = new Uint8Array(Math.ceil(alphas.length / 8));
  for (let i = 0; i < alphas.length; i++) if (alphas[i] > 90) bits[i >> 3] |= 1 << (i & 7);
  return { ...cell, step, cols, bits };
}

const centres = new WeakMap<CellOutline, [number, number]>();

/** The middle of what is drawn in the cell (the mean of its full squares, so a thin mast does not pull it up), cell px. */
export function outlineCentre(o: CellOutline): [number, number] {
  let c = centres.get(o);
  if (c) return c;
  let x = 0, y = 0, n = 0;
  for (let i = 0; i < o.bits.length * 8; i++) {
    if (!(o.bits[i >> 3] >> (i & 7) & 1)) continue;
    x += i % o.cols + 0.5, y += Math.floor(i / o.cols) + 0.5, n++;
  }
  c = n ? [x * o.step / n, y * o.step / n] : [o.cw / 2, o.ch / 2];
  centres.set(o, c);
  return c;
}

export interface Pickable extends Footprint {
  id: string;
  /** Level of its ground. */
  z: number;
  outline: CellOutline;
}

/** The nearest picture drawn at (sx, sy), with its depth there, or null. */
export function pickSprite(
  v: IsoView,
  win: Window2D,
  sx: number,
  sy: number,
  things: Iterable<Pickable>,
): { id: string; depth: number } | null {
  let best: { id: string; depth: number } | null = null;
  for (const t of things) {
    const at = toScreen(v, win, t.x, t.y, t.z);
    const [ax, ay] = cellAnchor(t.outline, t.w, t.h);
    const dx = (sx - at.sx) / v.zoom, dy = (sy - at.sy) / v.zoom;
    if (!outlineHit(t.outline, ax + dx * SHEET_SCALE, ay + dy * SHEET_SCALE)) continue;
    const depth = stripDepth(t.x, t.y, stripAt(t.w, t.h, dx / ISO_TILE_STEP_X));
    if (!best || depth < best.depth) best = { id: t.id, depth };
  }
  return best;
}
