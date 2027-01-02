/** Walking in a dungeon: tiles that stop, steps of one level, sliding along what stops. Pure. */

export interface Grid {
  /** The tile of its first cell, then its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The level of each tile; -1: nothing there. */
  level: Int16Array;
  /** 1: it stops a walker (also where there is nothing). */
  solid: Uint8Array;
  /** The sides of each tile a fence runs along, just inside: +x 1, +y 2, -x 4, -y 8; none: no fence but whole tiles. */
  walls?: Uint8Array;
  /** Levels one goes up or down at once; none: one. */
  climb?: number;
}
/** Half the width of the player, tiles; under 0.5, so that the middle of an open tile always holds one. */
export const HALF = 0.26;
/** The same for its own steps: slimmer, it catches on fewer corners. */
export const SLIM = 0.2;
/** What the player may cut off a free corner of a block, tiles along each of its two sides. */
export const CUT = 0.45;
/** Tiles the player goes aside by itself to pass what stops it, and that must be free beyond; the share of its speed it keeps along a wall. */
const ROUND = 1.1, BEYOND = 0.55, GLIDE = 0.9;
/** The ways aside, from the way it wants to go. */
const ASIDE = [45, -45, 90, -90, 135, -135].map((d) => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)]);
/** How thick a fence is: more than a move, so that it is never passed, and the middle of its tile still holds one. */
const FENCE = 0.22;
/** Points of the map of what stops for one tile, and how many of them a side one cannot cross takes. */
export const DOTS = 8, SIDE = 2;
/** Longest move made at once, tiles: never through a wall. */
const HOP = 0.2;

const cellOf = (g: Grid, x: number, y: number): number => {
  const cx = Math.floor(x) - g.x, cy = Math.floor(y) - g.y;
  return cx < 0 || cy < 0 || cx >= g.w || cy >= g.h ? -1 : cy * g.w + cx;
};
export const levelAt = (g: Grid, x: number, y: number): number => g.level[cellOf(g, x, y)] ?? -1;
export const open = (g: Grid, x: number, y: number): boolean => {
  const i = cellOf(g, x, y);
  if (i < 0 || g.solid[i]) return false;
  const walls = g.walls?.[i];
  if (!walls) return true;
  const u = x - Math.floor(x), v = y - Math.floor(y);
  return !(walls & 1 && u > 1 - FENCE || walls & 2 && v > 1 - FENCE || walls & 4 && u < FENCE || walls & 8 && v < FENCE);
};

type Stops = (x: number, y: number) => boolean;
/** Of the tile of (x, y), a block: how far (px, py) is inside past its corner the nearest to (x, y), along both sides together; Infinity: that corner is not free, one of the three other tiles that meet there stops one too. */
function past(g: Grid, x: number, y: number, px: number, py: number, stops: Stops): number {
  const cx = Math.floor(x), cy = Math.floor(y), dx = x - cx < 0.5 ? -1 : 1, dy = y - cy < 0.5 ? -1 : 1;
  if (levelAt(g, x, y) < 0 || stops(x + dx, y) || stops(x, y + dy) || stops(x + dx, y + dy)) return Infinity;
  return (dx < 0 ? px - cx : cx + 1 - px) + (dy < 0 ? py - cy : cy + 1 - py);
}

/** Whether somebody at `from` may stand at (x, y): nothing solid under them, no more levels between the two than one climbs. The player (`SLIM`) may lean over the free corners of what stops it, its middle never. */
export function stands(g: Grid, from: { x: number; y: number }, x: number, y: number, half = HALF): boolean {
  const level = levelAt(g, x, y), climb = g.climb ?? 1;
  if (Math.abs(level - levelAt(g, from.x, from.y)) > climb) return false;
  // (a fence is thinner than the player: between its corners too)
  const at = g.walls ? [-half, -half / 2, 0, half / 2, half] : [-half, half];
  const stops: Stops = (px, py) => { const i = cellOf(g, px, py); return i < 0 || !!g.solid[i] || g.level[i] > level + climb; };
  if (half === SLIM && stops(x, y)) return false;
  for (const a of at) for (const b of at) {
    const px = x + a, py = y + b;
    if (open(g, px, py) && levelAt(g, px, py) <= level + climb) continue;
    // (the body is a square: its own corner goes twice `half` farther in than its middle)
    if (half !== SLIM || !stops(px, py)) return false;
    const u = x < Math.floor(px) + 0.5 ? 0.01 : 0.99, v = y < Math.floor(py) + 0.5 ? 0.01 : 0.99;
    if (past(g, Math.floor(px) + u, Math.floor(py) + v, x, y, stops) + 2 * half > CUT) return false;
  }
  return true;
}

/** What stops, as a map over the ground, 255 where it does, row by row: whole tiles, without their free corners, fences, both sides of a step too high. */
export function blockedMap(g: Grid): Uint8Array<ArrayBuffer> {
  const w = g.w * DOTS, out = new Uint8Array(w * g.h * DOTS);
  for (let i = 0; i < g.level.length; i++) {
    if (g.level[i] < 0) continue;
    const cx = i % g.w, cy = Math.floor(i / g.w);
    let sides = g.walls?.[i] ?? 0;
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy], n) => {
      const x = cx + dx, y = cy + dy, to = y * g.w + x;
      if (x >= 0 && y >= 0 && x < g.w && y < g.h && g.level[to] >= 0 && Math.abs(g.level[to] - g.level[i]) > (g.climb ?? 1)) sides |= 1 << n;
    });
    if (!g.solid[i] && !sides) continue;
    const stops: Stops = (x, y) => { const n = cellOf(g, x, y); return n < 0 || !!g.solid[n]; };
    for (let v = 0; v < DOTS; v++) for (let u = 0; u < DOTS; u++) {
      const x = g.x + cx + (u + 0.5) / DOTS, y = g.y + cy + (v + 0.5) / DOTS, on = g.solid[i] && past(g, x, y, x, y, stops) >= CUT || sides & 1 && u >= DOTS - SIDE || sides & 2 && v >= DOTS - SIDE || sides & 4 && u < SIDE || sides & 8 && v < SIDE;
      if (on) out[(cy * DOTS + v) * w + cx * DOTS + u] = 255;
    }
  }
  return out;
}

/** Where a move leads: along x and along y apart, so that one slides along a wall. */
export function walk(g: Grid, at: { x: number; y: number }, dx: number, dy: number, half = HALF): { x: number; y: number } {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / HOP)), to = { x: at.x, y: at.y };
  for (let i = 0; i < n; i++) {
    if (stands(g, to, to.x + dx / n, to.y, half)) to.x += dx / n;
    if (stands(g, to, to.x, to.y + dy / n, half)) to.y += dy / n;
  }
  return to;
}

/** Whether one gets straight from `a` to `b`. */
function clear(g: Grid, a: { x: number; y: number }, b: { x: number; y: number }, half: number): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / HOP);
  let at = a;
  for (let k = 1; k <= n; k++) {
    const to = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n };
    if (!stands(g, at, to.x, to.y, half)) return false;
    at = to;
  }
  return true;
}
/** A step of the player: as `walk`, but it hardly slows down along a wall, and goes by itself round a corner, a post or a tree that holds it. */
export function stroll(g: Grid, at: { x: number; y: number }, dx: number, dy: number, half = SLIM): { x: number; y: number } {
  const long = Math.hypot(dx, dy), to = walk(g, at, dx, dy, half);
  if (long < 1e-6) return to;
  const mx = to.x - at.x, my = to.y - at.y, along = (mx * dx + my * dy) / long ** 2, d = Math.hypot(mx, my);
  if (along > 0.85) return to;
  if (along > 0.2) return d < long * GLIDE ? walk(g, at, mx / d * long * GLIDE, my / d * long * GLIDE, half) : to;
  for (let r = 0.15; r <= ROUND; r += 0.15) for (const [c, s] of ASIDE) {
    // (hardly any way back)
    if (c < -0.1 && r > 0.4) continue;
    const ux = (dx * c - dy * s) / long, uy = (dx * s + dy * c) / long, side = { x: at.x + ux * r, y: at.y + uy * r };
    if (clear(g, at, side, half) && clear(g, side, { x: side.x + dx / long * BEYOND, y: side.y + dy / long * BEYOND }, half)) return walk(g, at, ux * Math.min(r, long), uy * Math.min(r, long), half);
  }
  return to;
}

/** A direction on the screen (x right, y up) as one on the ground, of the same strength. */
export const onGround = (sx: number, sy: number): [number, number] => [(sx + sy) * Math.SQRT1_2, (sy - sx) * Math.SQRT1_2];
