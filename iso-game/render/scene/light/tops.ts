/** The heights of what stands, seen from above, for the shadows: the map of a square of the land under the screen. */
import { VOLUME_PARTS, type Volumes } from "@iso-engine/asset/plantVolume.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { LAND_SIDE, type SceneLand } from "../ground/land.ts";
import type { SceneScreen } from "../camera/screen.ts";

/** What a thing is for the shadows: x, y (tiles), then the levels it starts and ends at, from the point of the land it is drawn at. `wide`: of one of them, tiles. */
export interface Pillars {
  wide: number;
  at: Float32Array;
  /** A round thing instead: its foot, how wide, how high, how much lower at its edge. Laid by the part of each square it covers, so its shadow slides as it walks. */
  disk?: { x: number; y: number; r: number; tall: number; falls: number };
}

/** The heights of what stands, seen from above: a square of the land. */
export interface Tops {
  /** Its corner and its side, tiles; the level its heights are counted from. */
  x: number;
  y: number;
  side: number;
  base: number;
  /** The highest of all, a level. */
  highest: number;
  /** `n` x `n` parts of a tile, two numbers each: how much of it is covered (0 to 1), after the height of what stands there times that. `feet` too is times that. */
  n: number;
  heights: Float32Array<ArrayBuffer>;
  /** For each part, the height it is empty under: the light passes below a crown. */
  feet: Float32Array<ArrayBuffer>;
  /** The level of the ground, one number a tile. Another array when it changed. */
  levels: Float32Array<ArrayBuffer>;
  /** Goes up at each picture; the pieces (TOPS_PIECE parts a side, row by row) that differ from the picture before: 1. */
  turn: number;
  fresh: Uint8Array;
}

/** A piece of the map as it is sent to the card: only a few change from one picture to the next. */
export const TOPS_PIECE = 32;
/** Pieces on a side of a map of `n` parts. */
export const piecesOf = (n: number): number => Math.ceil(n / TOPS_PIECE);

/** Parts of a tile across at most. */
export const PARTS = 4;
/** Under the foot of a building: nothing passes there. */
export const DEEP_FOOT = 4;
/** Parts of the whole square at most; it moves by so many tiles. */
const MOST_PARTS = 768, SNAP = 8;
/** Levels the view goes up or down before the heights are counted from another one: they are kept as half floats. */
const SAME_BASE = 8;
/** Tiles from the edge of the map where a thing may be cut by it. */
const EDGE = 4;

/** An `n` x `n` map of `each` numbers read (dx, dy) further, zero where nothing was. */
function shifted(from: Float32Array<ArrayBuffer>, n: number, each: number, dx: number, dy: number): Float32Array<ArrayBuffer> {
  const to = new Float32Array(from.length), a = Math.max(0, -dx), b = Math.min(n, n - dx);
  for (let j = Math.max(0, -dy); j < Math.min(n, n - dy); j++) to.set(from.subarray(((j + dy) * n + a + dx) * each, ((j + dy) * n + b + dx) * each), (j * n + a) * each);
  return to;
}

/** Puts a thing on the map. `x`, `y`: where it stands. */
function rise(t: Tops, pillars: Pillars, x: number, y: number, z: number): void {
  if (pillars.disk) return roundOne(t, pillars.disk, x, y, z);
  const parts = t.n / t.side, { wide, at: all } = pillars, more = Math.max(1, Math.round(wide * parts)), edge = more > 1 ? wide / 2 : 0;
  const X = (x - edge - t.x) * parts, Y = (y - edge - t.y) * parts, up = z - t.base;
  for (let k = 0; k < all.length; k += 4) {
    const i0 = Math.floor(X + all[k] * parts + 1e-3), j0 = Math.floor(Y + all[k + 1] * parts + 1e-3), low = up + all[k + 2], top = up + all[k + 3];
    if (top + t.base > t.highest) t.highest = top + t.base;
    for (let j = Math.max(0, j0); j < Math.min(t.n, j0 + more); j++) {
      for (let i = Math.max(0, i0); i < Math.min(t.n, i0 + more); i++) {
        const at = j * t.n + i, high = at * 2;
        if (t.heights[high + 1] < 1) t.heights[high] = top, t.heights[high + 1] = 1, t.feet[at] = low;
        else t.heights[high] = Math.max(t.heights[high], top), t.feet[at] = Math.min(t.feet[at], low);
      }
    }
  }
}

function roundOne(t: Tops, { x: dx, y: dy, r, tall, falls }: NonNullable<Pillars["disk"]>, x: number, y: number, z: number): void {
  const parts = t.n / t.side, X = (x + dx - t.x) * parts, Y = (y + dy - t.y) * parts, R = r * parts, up = z - t.base;
  if (!tall) return;
  t.highest = Math.max(t.highest, z + tall);
  for (let j = Math.max(0, Math.floor(Y - R - 1)); j <= Math.min(t.n - 1, Y + R + 1); j++) {
    for (let i = Math.max(0, Math.floor(X - R - 1)); i <= Math.min(t.n - 1, X + R + 1); i++) {
      const far = Math.hypot(i + .5 - X, j + .5 - Y), part = Math.min(1, R + .5 - far), at = j * t.n + i;
      if (part <= t.heights[at * 2 + 1]) continue;
      t.heights[at * 2] = (up + tall * (1 - falls * Math.min(1, far / R) ** 2)) * part, t.heights[at * 2 + 1] = part, t.feet[at] = (up - DEEP_FOOT) * part;
    }
  }
}

/** Marks the pieces `rise` writes in. */
function touch(t: Tops, { wide, at, disk }: Pillars, x: number, y: number, into: Uint8Array): void {
  const parts = t.n / t.side, all = piecesOf(t.n);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  if (disk) x0 = disk.x - disk.r, x1 = disk.x + disk.r, y0 = disk.y - disk.r, y1 = disk.y + disk.r;
  for (let k = 0; k < at.length; k += 4) x0 = Math.min(x0, at[k]), x1 = Math.max(x1, at[k]), y0 = Math.min(y0, at[k + 1]), y1 = Math.max(y1, at[k + 1]);
  const piece = (v: number) => Math.floor(v / TOPS_PIECE), room = wide * parts + 2;
  const i0 = Math.max(0, piece((x + x0 - t.x) * parts - room)), i1 = Math.min(all - 1, piece((x + x1 - t.x) * parts + room));
  const j0 = Math.max(0, piece((y + y0 - t.y) * parts - room)), j1 = Math.min(all - 1, piece((y + y1 - t.y) * parts + room));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) into[j * all + i] = 1;
}

export class TopsMap {
  /** The pieces what moves was laid on: they change again in the next picture. */
  private passing = new Uint8Array(0);
  private turn = 0;
  /** What the things of the land put on the map: they stand still, so each is laid once for all, not at every picture. */
  private still = { of: null as Tops | null, volumes: null as Volumes | null, sun: false, laid: new Map<object, [x: number, y: number]>(), heights: new Float32Array(0), feet: new Float32Array(0), highest: -Infinity };

  /** `picture`: holds the map, for those who read it. */
  constructor(private picture: { tops: Tops | null }, private land: SceneLand) {}

  /** The land changed: its levels are read again. */
  landChanged(): void {
    if (this.picture.tops) this.picture.tops.side = 0;
  }

  /** Some land came with this tile, where nothing was known: what is laid stays, only its levels are read. */
  arrived(x: number, y: number): void {
    const t = this.picture.tops, x0 = Math.floor(x / LAND_SIDE) * LAND_SIDE, y0 = Math.floor(y / LAND_SIDE) * LAND_SIDE;
    if (!t || x0 >= t.x + t.side || y0 >= t.y + t.side || x0 + LAND_SIDE <= t.x || y0 + LAND_SIDE <= t.y) return;
    const levels = t.levels.slice();
    for (let j = Math.max(y0, t.y); j < Math.min(y0 + LAND_SIDE, t.y + t.side); j++) {
      for (let i = Math.max(x0, t.x); i < Math.min(x0 + LAND_SIDE, t.x + t.side); i++) levels[(j - t.y) * t.side + i - t.x] = this.land.level(i, j) - t.base;
    }
    t.levels = levels;
  }

  /** The things of the land changed: all are laid again. */
  thingsChanged(): void {
    this.still.of = null;
  }

  /** This thing of the land is on the map already. */
  laid(thing: object): boolean {
    return this.still.laid.has(thing);
  }

  /** The square of the land under the screen, with what stands still on it. */
  square(screen: SceneScreen, volumes: Volumes | null, sun: boolean): void {
    const eye = Math.round(screen.view.z), deep = ((screen.oy - screen.h / 2) / screen.zoom - eye * LEVEL_PX) / SY, across = (screen.w / 2 - screen.ox) / (SX * screen.zoom);
    // the screen is a diamond on the land; what stands a little outside throws its shadow in
    const half = (screen.w / SX + screen.h / SY) / screen.zoom / 4 + SNAP, side = Math.min(MOST_PARTS, Math.ceil(2 * half / SNAP) * SNAP + SNAP);
    const x = Math.floor(((deep + across) / 2 - side / 2) / SNAP) * SNAP + SNAP / 2, y = Math.floor(((deep - across) / 2 - side / 2) / SNAP) * SNAP + SNAP / 2;
    let parts = volumes ? VOLUME_PARTS : PARTS;
    while (parts > 1 && side * parts > MOST_PARTS) parts /= 2;
    const n = side * parts, old = this.picture.tops;
    // the same for a whole hill: with another one all is laid again, at each step of a climb
    const base = old && Math.abs(old.base - eye) <= SAME_BASE ? old.base : eye;
    if (old && old.side === side && old.n === n && old.x === x && old.y === y && old.base === base) return this.again(old, volumes, sun);
    if (old && old.side === side && old.n === n && old.base === base && Math.abs(x - old.x) < side && Math.abs(y - old.y) < side) return this.slide(old, x, y, volumes, sun);
    const levels = new Float32Array(side * side);
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) levels[j * side + i] = this.land.level(x + i, y + j) - base;
    this.picture.tops = { x, y, side, base, highest: -Infinity, n, heights: old?.n === n ? old.heights.fill(0) : new Float32Array(n * n * 2), feet: old?.n === n ? old.feet.fill(0) : new Float32Array(n * n), levels, turn: 0, fresh: new Uint8Array(piecesOf(n) ** 2) };
    this.again(this.picture.tops, volumes, sun);
  }

  /** Puts a thing on the map. `x`, `y`: where it stands. `thing`: it is this one of the land, kept there. */
  put(pillars: Pillars, x: number, y: number, z: number, thing: object | null): void {
    const { still } = this, t = this.picture.tops!;
    if (thing && still.laid.has(thing)) return;
    rise(t, pillars, x, y, z);
    touch(t, pillars, x, y, t.fresh);
    if (!thing) return touch(t, pillars, x, y, this.passing);
    still.laid.set(thing, [x, y]);
    const kept = { ...t, heights: still.heights, feet: still.feet, highest: still.highest };
    rise(kept, pillars, x, y, z);
    still.highest = kept.highest;
  }

  /** The view moved: what is laid moves with the map, but for what stands at its edges, laid again. */
  private slide(old: Tops, x: number, y: number, volumes: Volumes | null, sun: boolean): void {
    const { side, n, base } = old, parts = n / side, dx = x - old.x, dy = y - old.y, s = this.still, levels = new Float32Array(side * side);
    for (let j = 0; j < side; j++) {
      const J = j + dy, known = J >= 0 && J < side, a = Math.max(0, -dx), b = known ? Math.min(side, side - dx) : a;
      if (known) levels.set(old.levels.subarray(J * side + a + dx, J * side + b + dx), j * side + a);
      for (let i = 0; i < side; i++) if (i < a || i >= b) levels[j * side + i] = this.land.level(x + i, y + j) - base;
    }
    const t = this.picture.tops = { ...old, x, y, levels };
    if (s.of === old) {
      s.of = t;
      s.heights = shifted(s.heights, n, 2, dx * parts, dy * parts), s.feet = shifted(s.feet, n, 1, dx * parts, dy * parts);
      const whole = (at: [number, number], X: number, Y: number) => at[0] >= X + EDGE && at[1] >= Y + EDGE && at[0] <= X + side - EDGE && at[1] <= Y + side - EDGE;
      for (const [thing, at] of s.laid) if (!whole(at, x, y) || !whole(at, old.x, old.y)) s.laid.delete(thing);
    }
    this.again(t, volumes, sun);
    t.fresh.fill(1);
  }

  /** The map as the things of the land left it; empty when they are to be laid again. */
  private again(t: Tops, volumes: Volumes | null, sun: boolean): void {
    const s = this.still, anew = this.passing.length !== t.fresh.length;
    t.turn = ++this.turn;
    if (anew) this.passing = new Uint8Array(t.fresh.length), t.fresh.fill(1);
    else t.fresh.set(this.passing), this.passing.fill(0);
    if (s.of !== t || s.volumes !== volumes || s.sun !== sun) {
      s.of = t, s.volumes = volumes, s.sun = sun, s.highest = -Infinity;
      s.laid.clear();
      t.fresh.fill(1);
      if (s.feet.length !== t.feet.length) s.heights = new Float32Array(t.heights.length), s.feet = new Float32Array(t.feet.length);
      else s.heights.fill(0), s.feet.fill(0);
    }
    t.heights.set(s.heights), t.feet.set(s.feet), t.highest = s.highest;
  }
}
