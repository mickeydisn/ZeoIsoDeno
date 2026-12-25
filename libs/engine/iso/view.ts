/**
 * Where the camera looks, and the two ways between the land and the screen. Pure: the page (mouse, cards) and the
 * worker (drawing) compute with the same functions, so a click falls on what is drawn.
 * Same projection as the 2D game (projector.ts): tile 64 x 32 px at zoom 1, a level ISO_LVL_SCALE / 3 px.
 */
import { ISO_LVL_SCALE, ISO_TILE_STEP_X, ISO_TILE_STEP_Y } from "./placement.ts";
import { turnPoint } from "./turn.ts";

/** Px of one level of the land at zoom 1. */
export const LEVEL_PX = ISO_LVL_SCALE / 3;

/** The level a tile is drawn at in the cartoon look: whole steps. The page and the worker both use it. */
export const terrace = (level: number): number => Math.round(level);

export interface IsoView {
  /** The point of the land (tiles) in the middle of the window, and its level. */
  x: number;
  y: number;
  z: number;
  /** 1: a tile is 64 x 32 px. */
  zoom: number;
  /** Quarter turns of the view (turn.ts); absent: 0. (x, y) stay a point of the world. */
  turn?: number;
}
export interface Window2D {
  w: number;
  h: number;
}
export interface ScreenPoint {
  sx: number;
  sy: number;
}

/** Point (x, y) of the land at level z -> px of the window. */
export function toScreen(v: IsoView, win: Window2D, x: number, y: number, z: number): ScreenPoint {
  const [dx, dy] = turnPoint(v.turn ?? 0, x - v.x, y - v.y);
  return {
    sx: win.w / 2 + (dx - dy) * ISO_TILE_STEP_X * v.zoom,
    sy: win.h / 2 - ((dx + dy) * ISO_TILE_STEP_Y + (z - v.z) * LEVEL_PX) * v.zoom,
  };
}

/** The level under a point between tiles: softly from one tile to the next. The worker draws there, the camera looks there. */
export function softLevel(level: (x: number, y: number) => number, x: number, y: number): number {
  const i = Math.floor(x + 1e-6), j = Math.floor(y + 1e-6), u = x - i, v = y - j;
  const a = level(i, j);
  if (u < 0.001 && v < 0.001) return a;
  const b = u < 0.001 ? a : level(i + 1, j), c = v < 0.001 ? a : level(i, j + 1);
  const d = u < 0.001 ? c : v < 0.001 ? b : level(i + 1, j + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/** Px of the window -> point of the land, on the flat plane of level z. */
export function toLand(v: IsoView, win: Window2D, sx: number, sy: number, z = v.z): { x: number; y: number } {
  const across = (sx - win.w / 2) / (ISO_TILE_STEP_X * v.zoom);
  const up = ((win.h / 2 - sy) / v.zoom - (z - v.z) * LEVEL_PX) / ISO_TILE_STEP_Y;
  const [dx, dy] = turnPoint(-(v.turn ?? 0), (up + across) / 2, (up - across) / 2);
  return { x: v.x + dx, y: v.y + dy };
}
