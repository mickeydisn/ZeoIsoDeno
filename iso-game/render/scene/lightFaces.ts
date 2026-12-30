/**
 * The scene at night as the lamps see it (effects/lampLight.ts): what each px of the picture faces and how high it is, in a
 * small picture filled in the order things are drawn; and, for the shadows, how high things stand on each part of a
 * tile. Both from the light masks of the buildings (@iso-engine/asset/lightMask.ts); people, plants and what has no mask
 * are taken by their outline, but the shadows know the true volume of the plants and rocks (@iso-engine/asset/plantVolume.ts).
 */
import { HEIGHTS, LIGHT_MASKS_PATH, LightMasks, type Mask, MASK_PX, WAYS, zip } from "@iso-engine/asset/lightMask.ts";
import { columnsOf, VOLUME_PARTS, type Volumes, VOLUMES_PATH } from "@iso-engine/asset/plantVolume.ts";
import { DIR_TURNS } from "@iso-engine/iso/tileForm.ts";
import { cellAnchor } from "@iso-engine/iso/cell.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LAND_SIDE, type SceneLand } from "./land.ts";
import type { SceneScreen } from "./screen.ts";
import type { Cell } from "./sheets.ts";

/** Px of the scene for one of this picture, in pixel art. */
export const FACE_PX = 2;
/** Levels of the land in one unit of a model. */
const UNIT_LEVELS = 3;
/** Steps of a level in the picture. */
export const LEVEL_STEPS = 16;

/** A thing with its mask: where its first px is on the screen, the size of a mask px, the level it stands on. */
export interface Stand {
  mask: Mask;
  x: number;
  y: number;
  px: number;
  z: number;
  /** An outline: where its foot is on the screen, its heights are counted from there. */
  foot: number | null;
}

/** RGBA: what the px faces (0: the ground), then its level in LEVEL_STEPS (high byte, low byte). */
export interface Faces {
  /** Px of the scene for one of it. */
  px: number;
  /** Px of the scene before its first one: its parts keep their place on the land, or what they light would flicker as the view moves. */
  lead: [number, number];
  tops: Tops | null;
  w: number;
  h: number;
  data: Uint8Array<ArrayBuffer>;
  /** The same, four numbers in one. */
  all: Uint32Array<ArrayBuffer>;
}
/** Of `lay`: what is written for each number of a mask. */
const WORDS = new Uint32Array((HEIGHTS + 1) * 8);

/** What a thing is for the shadows: x, y (tiles), then the levels it starts and ends at, from the point of the land it is drawn at. `wide`: of one of them, tiles. */
interface Pillars {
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
}

/** Px before the first one of the screen in a picture of `px` for one, whose parts are counted from the land's origin. */
export const leadOf = (origin: number, px: number): number => ((-Math.round(origin)) % px + px) % px;

/** Parts of a tile across at most, and of the whole square; it moves by so many tiles. */
const PARTS = 4, MOST_PARTS = 768, SNAP = 8;
/** Levels the view goes up or down before the heights are counted from another one: they are kept as half floats. */
const SAME_BASE = 8;
/** Tiles from the edge of the map where a thing may be cut by it. */
const EDGE = 4;
/** Under the foot of a building: nothing passes there. */
const DEEP_FOOT = 4;
/** Levels a thing must rise to throw a shadow. */
const LOW_THING = 1;

/** The file of the masks. */
export async function readLightMasks(origin: string): Promise<LightMasks> {
  const reply = await fetch(`${origin}/${LIGHT_MASKS_PATH}`);
  if (!reply.ok) throw new Error(`${LIGHT_MASKS_PATH}: status ${reply.status}`);
  return new LightMasks(await zip(new Uint8Array(await reply.arrayBuffer()), new DecompressionStream("gzip")));
}

/** The file of the volumes. */
export async function readVolumes(origin: string): Promise<Volumes> {
  const reply = await fetch(`${origin}/${VOLUMES_PATH}`);
  if (!reply.ok) throw new Error(`${VOLUMES_PATH}: status ${reply.status}`);
  return JSON.parse(new TextDecoder().decode(await zip(new Uint8Array(await reply.arrayBuffer()), new DecompressionStream("gzip"))));
}

/** An `n` x `n` map of `each` numbers read (dx, dy) further, zero where nothing was. */
function shifted(from: Float32Array<ArrayBuffer>, n: number, each: number, dx: number, dy: number): Float32Array<ArrayBuffer> {
  const to = new Float32Array(from.length), a = Math.max(0, -dx), b = Math.min(n, n - dx);
  for (let j = Math.max(0, -dy); j < Math.min(n, n - dy); j++) to.set(from.subarray(((j + dy) * n + a + dx) * each, ((j + dy) * n + b + dx) * each), (j * n + a) * each);
  return to;
}

/** What `stand` found of a cell, for its footprint: names are read once, not at each picture. */
interface Known {
  w: number;
  h: number;
  /** Its lights, its sign: nothing. */
  none: boolean;
  at: ReturnType<LightMasks["named"]>;
  left: number;
  top: number;
  tops: Pillars | null;
  mask: Mask | null;
  round: { tops: Pillars; crown: Pillars; up: number } | null;
  flame: boolean;
  /** Its volume, for this file and this size of the map. */
  grown: { of: Volumes | null; n: number; side: number; pillars: Pillars | null } | null;
}

export class LightFaces {
  readonly picture: Faces = { px: FACE_PX, lead: [0, 0], tops: null, w: 0, h: 0, data: new Uint8Array(0), all: new Uint32Array(0) };
  /** By name; null: no mask. */
  private known = new Map<string, ReturnType<LightMasks["named"]>>();
  private outlines = new WeakMap<Cell, Mask>();
  private ready = new WeakMap<Cell, Known>();
  /** By name and footprint; of the outlines, by cell. */
  private pillars = new Map<string, Pillars>();
  private round = new Map<string, { tops: Pillars; crown: Pillars; up: number }>();
  /** By name and size of a part; null: no volume. */
  private grown = new Map<string, Pillars | null>();
  /** What the things of the land put on the map: they stand still, so each is laid once for all, not at every picture. */
  private still = { of: null as Tops | null, volumes: null as Volumes | null, sun: false, laid: new Map<object, [x: number, y: number]>(), heights: new Float32Array(0), feet: new Float32Array(0), highest: -Infinity };
  /** No lamp shines: what each px faces is not asked. */
  day = false;
  /** Of the plants and rocks, once their file is there. */
  volumes: Volumes | null = null;
  /** Of what has no volume, the sun throws the shadow of a crown, the lamps that of a trunk. */
  sun = false;
  private bench = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;

  constructor(private masks: LightMasks, private land: SceneLand) {}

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

  /** A new picture of the scene: all ground. `px`: of the scene for one of it. */
  begin(screen: SceneScreen, px: number): void {
    const p = this.picture, w = Math.ceil((screen.w + px - 1) / px), h = Math.ceil((screen.h + px - 1) / px);
    p.px = px, p.lead = [leadOf(screen.ox, px), leadOf(screen.oy, px)];
    this.square(screen);
    if (p.w !== w || p.h !== h) p.w = w, p.h = h, p.data = new Uint8Array(w * h * 4), p.all = new Uint32Array(p.data.buffer);
    else if (!this.day) p.all.fill(0);
  }

  /** The square of the land under the screen, empty. */
  private square(screen: SceneScreen): void {
    const eye = Math.round(screen.view.z), deep = ((screen.oy - screen.h / 2) / screen.zoom - eye * LEVEL_PX) / SY, across = (screen.w / 2 - screen.ox) / (SX * screen.zoom);
    // the screen is a diamond on the land; what stands a little outside throws its shadow in
    const half = (screen.w / SX + screen.h / SY) / screen.zoom / 4 + SNAP, side = Math.min(MOST_PARTS, Math.ceil(2 * half / SNAP) * SNAP + SNAP);
    const x = Math.floor(((deep + across) / 2 - side / 2) / SNAP) * SNAP + SNAP / 2, y = Math.floor(((deep - across) / 2 - side / 2) / SNAP) * SNAP + SNAP / 2;
    let parts = this.volumes ? VOLUME_PARTS : PARTS;
    while (parts > 1 && side * parts > MOST_PARTS) parts /= 2;
    const n = side * parts, old = this.picture.tops;
    // the same for a whole hill: with another one all is laid again, at each step of a climb
    const base = old && Math.abs(old.base - eye) <= SAME_BASE ? old.base : eye;
    if (old && old.side === side && old.n === n && old.x === x && old.y === y && old.base === base) return this.again(old);
    if (old && old.side === side && old.n === n && old.base === base && Math.abs(x - old.x) < side && Math.abs(y - old.y) < side) return this.slide(old, x, y);
    const levels = new Float32Array(side * side);
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) levels[j * side + i] = this.land.level(x + i, y + j) - base;
    this.picture.tops = { x, y, side, base, highest: -Infinity, n, heights: old?.n === n ? old.heights.fill(0) : new Float32Array(n * n * 2), feet: old?.n === n ? old.feet.fill(0) : new Float32Array(n * n), levels };
    this.again(this.picture.tops);
  }

  /** The view moved: what is laid moves with the map, but for what stands at its edges, laid again. */
  private slide(old: Tops, x: number, y: number): void {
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
    this.again(t);
  }

  /** The map as the things of the land left it; empty when they are to be laid again. */
  private again(t: Tops): void {
    const s = this.still;
    if (s.of !== t || s.volumes !== this.volumes || s.sun !== this.sun) {
      s.of = t, s.volumes = this.volumes, s.sun = this.sun, s.highest = -Infinity;
      s.laid.clear();
      if (s.feet.length !== t.feet.length) s.heights = new Float32Array(t.heights.length), s.feet = new Float32Array(t.feet.length);
      else s.heights.fill(0), s.feet.fill(0);
    }
    t.heights.set(s.heights), t.feet.set(s.feet), t.highest = s.highest;
  }

  /** Puts a thing on the map of the tops. `x`, `y`: where it stands. */
  private rise(t: Tops, pillars: Pillars, x: number, y: number, z: number): void {
    if (pillars.disk) return this.roundOne(t, pillars.disk, x, y, z);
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

  private roundOne(t: Tops, { x: dx, y: dy, r, tall, falls }: NonNullable<Pillars["disk"]>, x: number, y: number, z: number): void {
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

  /** The tops of a mask whose first px is at (`left`, `top`) from the point it is drawn at (zoom 1). */
  private pillarsOf(mask: Mask, left: number, top: number): Pillars {
    const best = new Map<string, [number, number, number, number]>(), px = MASK_PX / 2;
    for (let j = 0; j < mask.h; j++) {
      for (let i = 0; i < mask.w; i++) {
        const v = mask.px[j * mask.w + i], up = (v >> 3) / HEIGHTS * UNIT_LEVELS;
        if (!v || up < LOW_THING) continue;
        const across = (left + (i + .5) * px) / SX, deep = (-(top + (j + .5) * px) - up * LEVEL_PX) / SY, x = (deep + across) / 2, y = (deep - across) / 2;
        const key = `${Math.floor(x * PARTS)},${Math.floor(y * PARTS)}`, known = best.get(key);
        if (!known || known[3] < up) best.set(key, [(Math.floor(x * PARTS) + .5) / PARTS, (Math.floor(y * PARTS) + .5) / PARTS, -DEEP_FOOT, up]);
      }
    }
    return { wide: 1 / PARTS, at: Float32Array.from([...best.values()].flat()) };
  }

  /**
   * Someone, a tree: a round pillar where its foot is drawn, which is not always the middle of its tile: a shadow that
   * starts beside its thing seems to go to the lamp. Not as wide as a crown, or the ground would be dark on the side of
   * the lamp too. `up`: px at zoom 1 its foot is above the point it is drawn at.
   */
  private pillarOf(mask: Mask, { box, shape }: Cell, w: number, h: number): { tops: Pillars; crown: Pillars; up: number } {
    const px = MASK_PX / 2, tall = mask.h * px / LEVEL_PX, r = Math.min(.22, mask.w * px / (4 * SX));
    let x = w / 2, y = h / 2, up = (w + h) * SY / 2;
    const [ax, ay] = cellAnchor(shape, w, h), low: number[] = [];
    // the last rows of a picture may be empty
    const last = Math.floor(mask.px.findLastIndex((v) => v > 0) / mask.w);
    for (let k = Math.max(0, last - 1) * mask.w; k < (last + 1) * mask.w; k++) if (mask.px[k]) low.push(k % mask.w + .5);
    if (w * h === 1 && low.length) {
      const wide = Math.min(SX / 2, (Math.max(...low) - Math.min(...low) + 1) * px / 2), across = ((box.x0 - ax) / 2 + low.reduce((a, b) => a + b) / low.length * px) / SX;
      // seen from above at a slant, a round foot is half as high as wide
      up = (ay - box.y0) / 2 - (last + 1) * px + wide / 2;
      x = (up / SY + across) / 2, y = (up / SY - across) / 2;
    }
    const R = Math.min(.42, mask.w * px / (3 * SX)), high = tall > LOW_THING + .2 ? tall : 0, at = new Float32Array(0);
    return { tops: { wide: 0, at, disk: { x, y, r: r + .06, tall: high * .85, falls: 0 } }, crown: { wide: 0, at, disk: { x, y, r: R + .04, tall: high * .92, falls: .4 } }, up };
  }

  /** The true volume of a plant or a rock, in parts as small as the map's. */
  private volumeOf(name: string): Pillars | null {
    // not kept: the file may come later
    if (!this.volumes) return null;
    const { n, side } = this.picture.tops!, by = Math.max(1, VOLUME_PARTS * side / n), key = `${name} ${by}`;
    let known = this.grown.get(key);
    if (known !== undefined) return known;
    const [, label, dir] = name.replace(/#.*/, "").match(/^(.+?)(?:_([NS][EW]))?$/) ?? [], volume = this.volumes[label];
    known = null;
    if (volume) {
      const at = columnsOf(volume, DIR_TURNS[dir] ?? 0, by);
      // from the middle of the tile, in units
      for (let k = 0; k < at.length; k += 4) at[k] += .5, at[k + 1] += .5, at[k + 2] *= UNIT_LEVELS, at[k + 3] *= UNIT_LEVELS;
      known = { wide: by / VOLUME_PARTS, at };
    }
    this.grown.set(key, known);
    return known;
  }

  /** A cell drawn with its anchor at (x, y), standing on level `z`. `X`, `Y`: the same before it was moved to a whole px. `thing`: it is this one of the land. Null: it is laid over another one (its lights, its sign), or by day it is on the map already. */
  stand(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, z: number, X = x, Y = y, thing: object | null = null): Stand | null {
    if (thing && this.day && this.laid(thing)) return null;
    let k = this.ready.get(cell);
    if (!k || k.w !== w || k.h !== h) this.ready.set(cell, k = this.know(cell, w, h));
    if (k.none) return null;
    const q = screen.zoom * MASK_PX / 2;
    if (k.at) {
      this.stood(screen, k.tops!, X, Y, z, thing);
      return { mask: k.at, x: x + k.left * screen.zoom, y: y + k.top * screen.zoom, px: q, z, foot: null };
    }
    const round = k.round!;
    if (!k.flame) {
      const { n, side } = this.picture.tops!;
      if (!k.grown || k.grown.of !== this.volumes || k.grown.n !== n || k.grown.side !== side) k.grown = { of: this.volumes, n, side, pillars: this.volumeOf(cell.name!) };
      this.stood(screen, k.grown.pillars ?? (this.sun ? round.crown : round.tops), X, Y, z, thing);
    }
    return { mask: k.mask!, x: x + k.left * screen.zoom, y: y + k.top * screen.zoom, px: q, z, foot: y - round.up * screen.zoom };
  }

  private know(cell: Cell, w: number, h: number): Known {
    const { name, box, shape } = cell, [ax, ay] = cellAnchor(shape, w, h);
    const k: Known = { w, h, none: !name || /^(lit|lvl|sign)_/.test(name), at: null, left: 0, top: 0, tops: null, mask: null, round: null, flame: false, grown: null };
    if (!name || k.none) return k;
    let at = this.known.get(name);
    if (at === undefined) this.known.set(name, at = this.masks.named(name));
    if (at) {
      const [cx, cy] = shape.centre ?? [ax, ay], key = `${name} ${w} ${h}`;
      k.at = at, k.left = (cx - ax) / 2 + at.x * MASK_PX / 2, k.top = (cy - ay) / 2 + at.y * MASK_PX / 2;
      let tops = this.pillars.get(key);
      if (!tops) this.pillars.set(key, tops = this.pillarsOf(at, k.left, k.top));
      k.tops = tops;
      return k;
    }
    const mask = k.mask = this.outline(cell);
    // one for all the steps of a walk: its feet move at each, not its shadow
    const who = name.replace(/(_[NS][EW])_\d+/, "$1");
    let round = this.round.get(who);
    if (!round) this.round.set(who, round = this.pillarOf(mask, cell, w, h));
    k.round = round, k.left = (box.x0 - ax) / 2, k.top = (box.y0 - ay) / 2;
    // a flame or a smoke stops no light
    k.flame = name.startsWith("fx_");
    return k;
  }

  /** Drawn at (x, y) of the screen, not rounded to a px, or its shadow would tremble with the view: where that is on the land. */
  private stood(screen: SceneScreen, tops: Pillars, x: number, y: number, z: number, thing: object | null): void {
    const { still } = this, t = this.picture.tops!;
    if (thing && still.laid.has(thing)) return;
    const across = (x - screen.ox) / (SX * screen.zoom), deep = ((screen.oy - y) / screen.zoom - z * LEVEL_PX) / SY;
    this.rise(t, tops, (deep + across) / 2, (deep - across) / 2, z);
    if (!thing) return;
    still.laid.set(thing, [(deep + across) / 2, (deep - across) / 2]);
    const kept = { ...t, heights: still.heights, feet: still.feet, highest: still.highest };
    this.rise(kept, tops, (deep + across) / 2, (deep - across) / 2, z);
    still.highest = kept.highest;
  }

  private outline(cell: Cell): Mask {
    let mask = this.outlines.get(cell);
    if (mask) return mask;
    const { box, image, sx, sy, scale: s = 1 } = cell, bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    const w = Math.max(1, Math.round(bw / MASK_PX)), h = Math.max(1, Math.round(bh / MASK_PX)), { bench } = this;
    if (bench.canvas.width < w) bench.canvas.width = w;
    if (bench.canvas.height < h) bench.canvas.height = h;
    bench.clearRect(0, 0, w, h);
    bench.drawImage(image, (sx + box.x0) * s, (sy + box.y0) * s, bw * s, bh * s, 0, 0, w, h);
    const { data } = bench.getImageData(0, 0, w, h);
    mask = { w, h, px: Uint8Array.from({ length: w * h }, (_, i) => data[i * 4 + 3] > 110 ? WAYS.round : 0) };
    this.outlines.set(cell, mask);
    return mask;
  }

  /** Lays what is drawn of a thing in this rectangle of the screen, over what is there. */
  lay({ mask, x, y, px, z, foot }: Stand, zoom: number, left: number, top: number, w: number, h: number): void {
    const p = this.picture, F = p.px, [X, Y] = p.lead;
    x += X, left += X, y += Y, top += Y;
    if (foot !== null) foot += Y;
    const x0 = Math.max(0, Math.floor(Math.max(left, x) / F)), x1 = Math.min(p.w, Math.ceil(Math.min(left + w, x + mask.w * px) / F));
    const y0 = Math.max(0, Math.floor(Math.max(top, y) / F)), y1 = Math.min(p.h, Math.ceil(Math.min(top + h, y + mask.h * px) / F));
    if (x1 <= x0 || y1 <= y0) return;
    // one number for the four of a px, and one a height of the mask: this is done for every px of every thing of the night
    const all = p.all, per = F / px, word = (v: number, up: number) => {
      const level = Math.max(0, Math.round((z + up) * LEVEL_STEPS));
      return (v & 7) | (level >> 8 & 255) << 8 | (level & 255) << 16;
    };
    if (foot === null) for (let v = 1; v < WORDS.length; v++) WORDS[v] = word(v, (v >> 3) / HEIGHTS * UNIT_LEVELS);
    for (let j = y0; j < y1; j++) {
      const row = Math.floor((j * F + F / 2 - y) / px) * mask.w;
      if (row < 0 || row >= mask.px.length) continue;
      if (foot !== null) for (let v = 1, up = Math.max(0, foot - j * F) / (LEVEL_PX * zoom), at = word(0, up); v < 8; v++) WORDS[v] = at | v;
      let u = (x0 * F + F / 2 - x) / px;
      for (let i = x0, at = j * p.w + x0; i < x1; i++, at++, u += per) {
        if (u < 0 || u >= mask.w) continue;
        const v = mask.px[row + (u | 0)];
        if (v) all[at] = WORDS[foot === null ? v : v & 7];
      }
    }
  }
}
