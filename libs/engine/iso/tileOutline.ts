/**
 * Tile iso geometry, in cell pixels: the game's tile, the form of a row seen
 * in one cell (its direction turns it), its outline, and the masks.
 * Pure (no DOM): the browser draws these polygons (lib/web/tileIso/).
 */
import { DIR_TURNS, isSloped, type TileIsoConf, type TileIsoForm, TILE_ISO } from "../asset/tileIso/tileIsoConfig.ts";

/** A point of the cell, in px. */
export interface Pt {
  x: number;
  y: number;
}

/** A point of the map: x, y in tiles from the tile's origin corner, z in levels. */
export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** Where map point `p` is drawn in the cell (the game's projection, placement.ts). */
export function project(p: P3): Pt {
  return {
    x: TILE_ISO.anchorX + TILE_ISO.stepX * (p.x - p.y),
    y: TILE_ISO.anchorY - TILE_ISO.stepY * (p.x + p.y) - TILE_ISO.levelH * p.z,
  };
}

/** Quarter turns of direction `dir` from NE (0 for an unknown one). */
export const dirTurns = (dir: string | undefined): number => (dir && DIR_TURNS[dir]) || 0;

/** The game's tile at level 0: bottom, right, top, left vertices. */
export function tileDiamond(): Pt[] {
  return [
    project({ x: 0, y: 0, z: 0 }),
    project({ x: 1, y: 0, z: 0 }),
    project({ x: 1, y: 1, z: 0 }),
    project({ x: 0, y: 1, z: 0 }),
  ];
}

/** A form as drawn in one cell. */
export interface FormDraw {
  /** The footprint at the base (closed polygon). */
  base: Pt[];
  /** The top face (closed polygon), when the form has one. */
  top: Pt[] | null;
  /** The other edges (open polylines). */
  lines: Pt[][];
  /** The outline: convex hull of every point. */
  hull: Pt[];
  /** The centre of the base. */
  centre: Pt;
}

/** Points of the form in its own frame (u along w, v along d, z), turned and placed on the tile. */
function placer(form: TileIsoForm, dir: string | undefined) {
  const turns = form.rot + (form.turn ? dirTurns(dir) : 0);
  const a = (turns * Math.PI) / 2;
  const cos = Math.cos(a), sin = Math.sin(a);
  const turn = (u: number, v: number) => ({ x: u * cos - v * sin, y: u * sin + v * cos });
  const o = turn(form.x, form.y);
  return (u: number, v: number, z: number): Pt => {
    const p = turn(u, v);
    return project({ x: 0.5 + o.x + p.x, y: 0.5 + o.y + p.y, z: form.z + z });
  };
}

/** `form` as drawn in the cell of direction `dir` (it turns with it when `form.turn`). */
export function formDraw(form: TileIsoForm, dir?: string): FormDraw {
  const at = placer(form, dir);
  const hw = form.w / 2, hd = form.d / 2, h = form.h;
  const corners = (z: number): Pt[] => [at(-hw, -hd, z), at(hw, -hd, z), at(hw, hd, z), at(-hw, hd, z)];
  const vertical = (u: number, v: number, z0 = 0, z1 = h): Pt[] => [at(u, v, z0), at(u, v, z1)];
  // Sloped forms: the slope starts at b, on straight walls (their edges: `walls`, none when b is 0).
  const b = isSloped(form.kind) ? form.b : 0;
  const walls = (pts: [number, number][]): Pt[][] => (b ? pts.map(([u, v]) => vertical(u, v, 0, b)) : []);
  let base = corners(0);
  let top: Pt[] | null = null;
  const lines: Pt[][] = [];

  switch (form.kind) {
    case "tile":
      break;
    case "box":
      top = corners(h);
      for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) lines.push(vertical(u, v));
      break;
    case "corner": {
      // An L: a wall of thickness t on the back edge +u, another on +v.
      const t = Math.min(form.t, form.w, form.d);
      const l: [number, number][] = [[hw, -hd], [hw, hd], [-hw, hd], [-hw, hd - t], [hw - t, hd - t], [hw - t, -hd]];
      base = l.map(([u, v]) => at(u, v, 0));
      top = l.map(([u, v]) => at(u, v, h));
      for (const [u, v] of l) lines.push(vertical(u, v));
      break;
    }
    case "roofCorner": {
      // Eaves on the two front edges (-u, -v) at the start b, up to the back corner: two faces on a hip.
      const peak = at(hw, hd, b + h);
      top = null;
      lines.push(
        [at(-hw, hd, b), at(-hw, -hd, b), at(hw, -hd, b)],
        [at(-hw, hd, b), peak, at(hw, -hd, b)],
        [at(-hw, -hd, b), peak],
        vertical(hw, hd, 0, b + h),
        ...walls([[-hw, hd], [-hw, -hd], [hw, -hd]]),
      );
      break;
    }
    case "roofValley": {
      // High on the three back sides, down to the front corner (at the start b): two faces meeting in a valley.
      top = [at(-hw, -hd, b), at(hw, -hd, b + h), at(hw, hd, b + h), at(-hw, hd, b + h)];
      lines.push(
        [at(-hw, -hd, b), at(hw, hd, b + h)],
        vertical(hw, -hd, 0, b + h),
        vertical(hw, hd, 0, b + h),
        vertical(-hw, hd, 0, b + h),
        ...walls([[-hw, -hd]]),
      );
      break;
    }
    case "slope":
      // High on +u, down to the start b on -u: the sloped face is the top.
      top = [at(-hw, -hd, b), at(hw, -hd, b + h), at(hw, hd, b + h), at(-hw, hd, b)];
      lines.push(vertical(hw, -hd, 0, b + h), vertical(hw, hd, 0, b + h), ...walls([[-hw, -hd], [-hw, hd]]));
      break;
    case "pyramid": {
      const sq: [number, number][] = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
      for (const [u, v] of sq) lines.push([at(u, v, b), at(0, 0, b + h)]);
      if (b) lines.push([...sq, sq[0]].map(([u, v]) => at(u, v, b)), ...walls(sq));
      break;
    }
  }
  const all = [...base, ...(top ?? []), ...lines.flat()];
  return { base, top, lines, hull: convexHull(all), centre: at(0, 0, 0) };
}

// ---------- polygons ----------

/** Convex hull (Andrew's monotone chain), counter-clockwise in screen axes. */
export function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [], upper: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** The bottom edge of a polygon (screen y down): its hull from leftmost to rightmost, along the lower side. */
export function bottomChain(points: Pt[]): Pt[] {
  const hull = convexHull(points);
  if (hull.length < 3) return [...hull].sort((a, b) => a.x - b.x);
  const left = hull.reduce((m, p, i) => (p.x < hull[m].x || (p.x === hull[m].x && p.y > hull[m].y) ? i : m), 0);
  const right = hull.reduce((m, p, i) => (p.x > hull[m].x || (p.x === hull[m].x && p.y > hull[m].y) ? i : m), 0);
  const walk = (step: number) => {
    const out: Pt[] = [];
    for (let i = left; ; i = (i + step + hull.length) % hull.length) {
      out.push(hull[i]);
      if (i === right) break;
    }
    return out;
  };
  const a = walk(1), b = walk(-1);
  const meanY = (c: Pt[]) => c.reduce((s, p) => s + p.y, 0) / c.length;
  return meanY(a) >= meanY(b) ? a : b;
}

/** Bounds of points. */
export function bounds(points: Pt[]): { x0: number; y0: number; x1: number; y1: number } {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Moves each point of a convex polygon `by` px away from its centre. */
export function grow(poly: Pt[], by: number): Pt[] {
  if (!by || !poly.length) return poly;
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  return poly.map((p) => {
    const dx = p.x - cx, dy = p.y - cy, len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * by, y: p.y + (dy / len) * by };
  });
}

// ---------- masks ----------

/**
 * The part of a cell the mask erases, in cell px:
 *  - { below }: the polygon under a bottom edge (tile / base modes);
 *  - { outside }: everything but this polygon (shape mode).
 * null when the mask is off.
 */
export type MaskArea = { below: Pt[] } | { outside: Pt[] } | null;

export function maskArea(conf: TileIsoConf, dir?: string): MaskArea {
  if (conf.mask === "off") return null;
  const draw = formDraw(conf.form, dir);
  if (conf.mask === "shape") return { outside: grow(draw.hull, conf.margin) };
  const edge = bottomChain(conf.mask === "tile" ? tileDiamond() : draw.base).map((p) => ({ x: p.x, y: p.y + conf.margin }));
  if (!edge.length) return null;
  const { cellW: w, cellH: h } = TILE_ISO;
  const first = edge[0], last = edge[edge.length - 1];
  // Flat on each side of the edge, down to below the cell.
  return { below: [{ x: -w, y: first.y }, ...edge, { x: 2 * w, y: last.y }, { x: 2 * w, y: 2 * h }, { x: -w, y: 2 * h }] };
}

/** Whether cell pixel (x, y) (its centre) is erased by `area`. */
export function masked(area: MaskArea, x: number, y: number): boolean {
  if (!area) return false;
  const inside = pointIn("below" in area ? area.below : area.outside, x + 0.5, y + 0.5);
  return "below" in area ? inside : !inside;
}

/** Even-odd point in polygon. */
export function pointIn(poly: Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
