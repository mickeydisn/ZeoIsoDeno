/**
 * Pure maths of the top-down world view (apps/game-world): which tiles are
 * visible, the pixels of a packed region (colour shaded by height, water,
 * building and changed tints) and the smooth move of the entities between two
 * `entities` events. No DOM, no Deno.
 *
 *   deno test -A libs/engine/world/tests/topdown_test.ts
 */
import { packedIndex, type PackedRegion, REGION_MAX, TILE_FLAG } from "./view.ts";

/** Tiles seen by the canvas: both corners included. */
export interface TileRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * The tiles a canvas shows, from the world coordinates of its two corners.
 * Null when it is more than `max` tiles on a side (too far to ask the engine).
 */
export function visibleTiles(
  left: number,
  top: number,
  right: number,
  bottom: number,
  max = REGION_MAX,
): TileRect | null {
  const r = {
    x0: Math.floor(left),
    y0: Math.floor(top),
    x1: Math.ceil(right) - 1,
    y1: Math.ceil(bottom) - 1,
  };
  if (r.x1 < r.x0) r.x1 = r.x0;
  if (r.y1 < r.y0) r.y1 = r.y0;
  if (r.x1 - r.x0 + 1 > max || r.y1 - r.y0 + 1 > max) return null;
  return r;
}

/** The visible tiles with a margin each side, still at most `max` per side. */
export function withMargin(r: TileRect, margin: number, max = REGION_MAX): TileRect {
  const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1;
  const mx = Math.max(0, Math.min(margin, Math.floor((max - w) / 2)));
  const my = Math.max(0, Math.min(margin, Math.floor((max - h) / 2)));
  return { x0: r.x0 - mx, y0: r.y0 - my, x1: r.x1 + mx, y1: r.y1 + my };
}

/** Does the packed region hold every tile of `r`? */
export function regionCovers(p: PackedRegion, r: TileRect): boolean {
  return packedIndex(p, r.x0, r.y0) >= 0 && packedIndex(p, r.x1, r.y1) >= 0;
}

// ── Pixels of a region ──────────────────────────────────────────────────

/** What `paintRegion` tints on top of the tile colour. */
export interface PaintOptions {
  /** Tint the tiles of a building. */
  buildings: boolean;
  /** Tint the tiles changed from the generated original. */
  changed: boolean;
}

const WATER = [40, 90, 200] as const;
const BUILDING = [255, 170, 40] as const;
const CHANGED = [255, 60, 220] as const;

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Light of a tile from the heights around it: higher on the left / top than on
 * the right / bottom is darker, the other way lighter. 1 on flat ground.
 */
export function hillshade(
  left: number,
  right: number,
  up: number,
  down: number,
): number {
  const slope = (right - left) + (down - up);
  return Math.max(0.55, Math.min(1.45, 1 + slope * 0.06));
}

/** Pixels (RGBA, row order) of a packed region: colour, shading, water, tints. */
export function paintRegion(
  p: PackedRegion,
  opts: PaintOptions,
  out: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(p.w * p.h * 4),
): Uint8ClampedArray<ArrayBuffer> {
  const { w, h } = p;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      // Heights around the tile (the edge uses the tile itself).
      const here = p.height[k];
      const hl = i > 0 ? p.height[k - 1] : here;
      const hr = i < w - 1 ? p.height[k + 1] : here;
      const hu = j > 0 ? p.height[k - w] : here;
      const hd = j < h - 1 ? p.height[k + w] : here;
      const light = hillshade(hl, hr, hu, hd);
      let r = p.rgb[k * 3], g = p.rgb[k * 3 + 1], b = p.rgb[k * 3 + 2];
      const f = p.flags[k];
      if (f & TILE_FLAG.water) {
        r = mix(r, WATER[0], 0.55);
        g = mix(g, WATER[1], 0.55);
        b = mix(b, WATER[2], 0.55);
      }
      r *= light;
      g *= light;
      b *= light;
      if (opts.buildings && p.building[k] !== 0) {
        r = mix(r, BUILDING[0], 0.45);
        g = mix(g, BUILDING[1], 0.45);
        b = mix(b, BUILDING[2], 0.45);
      }
      if (opts.changed && (f & TILE_FLAG.changed)) {
        r = mix(r, CHANGED[0], 0.4);
        g = mix(g, CHANGED[1], 0.4);
        b = mix(b, CHANGED[2], 0.4);
      }
      const o = k * 4;
      out[o] = clamp255(r);
      out[o + 1] = clamp255(g);
      out[o + 2] = clamp255(b);
      out[o + 3] = 255;
    }
  }
  return out;
}

// ── Entities moving smoothly ────────────────────────────────────────────

/** The move of one entity from where it was shown to where the engine says it is. */
export interface EntityTrack {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Time (ms) the move started, and how long it takes. */
  t0: number;
  dur: number;
}

/** Position of a track at `now` (ms): a straight line, stopped at its end. */
export function trackAt(tr: EntityTrack, now: number): { x: number; y: number } {
  const t = tr.dur <= 0 ? 1 : Math.max(0, Math.min(1, (now - tr.t0) / tr.dur));
  return { x: tr.x0 + (tr.x1 - tr.x0) * t, y: tr.y0 + (tr.y1 - tr.y0) * t };
}

/**
 * The tracks after a new `entities` event: each entity starts from where it
 * is shown now (no jump) and goes to its new position in `dur` ms. Entities
 * that are gone are dropped; a new one appears where it is.
 */
export function updateTracks(
  old: Map<number, EntityTrack>,
  entities: { id: number; x: number; y: number }[],
  now: number,
  dur: number,
): Map<number, EntityTrack> {
  const next = new Map<number, EntityTrack>();
  for (const e of entities) {
    const prev = old.get(e.id);
    const from = prev ? trackAt(prev, now) : { x: e.x, y: e.y };
    next.set(e.id, {
      id: e.id,
      x0: from.x,
      y0: from.y,
      x1: e.x,
      y1: e.y,
      t0: now,
      dur,
    });
  }
  return next;
}

/** Is any track still moving at `now`? (the page keeps drawing while true) */
export function anyMoving(tracks: Iterable<EntityTrack>, now: number): boolean {
  for (const t of tracks) {
    if (now < t.t0 + t.dur && (t.x0 !== t.x1 || t.y0 !== t.y1)) return true;
  }
  return false;
}
