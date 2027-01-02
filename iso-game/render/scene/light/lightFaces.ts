/**
 * The scene at night as the lamps see it (effects/lampLight.ts): what each px of the picture faces and how high it is, in a
 * small picture filled in the order things are drawn; and, for the shadows, how high things stand on each part of a
 * tile. Both from the light masks of the buildings (@iso-engine/asset/lightMask.ts); people, plants and what has no mask
 * are taken by their outline, but the shadows know the true volume of the plants and rocks (@iso-engine/asset/plantVolume.ts).
 */
import { HEIGHTS, type LightMasks, type Mask, MASK_PX, WAYS, WINDOWS } from "@iso-engine/asset/lightMask.ts";
import type { Volumes } from "@iso-engine/asset/plantVolume.ts";
import { cellAnchor } from "@iso-engine/iso/cell.ts";
import { turnRect } from "@iso-engine/iso/turn.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import type { SceneLand } from "../ground/land.ts";
import { PillarsCache, type Round, UNIT_LEVELS } from "./pillars.ts";
import type { SceneScreen } from "../camera/screen.ts";
import type { Cell } from "../sheets/sheets.ts";
import { type Pillars, type Tops, TopsMap } from "./tops.ts";

export { readLightMasks, readVolumes } from "./lightFiles.ts";
export type { Tops };

/** Px of the scene for one of this picture, in pixel art. */
export const FACE_PX = 2;
/** Steps of a level in the picture. */
export const LEVEL_STEPS = 16;
/** Added to what a px faces: a window, lit. */
export const LIT_WINDOW = 8;

/** A number of 0..1 for a tile of the land, always the same. */
export function tileChance(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ h >>> 15, 0x85ebca6b);
  h = Math.imul(h ^ h >>> 13, 0xc2b2ae35);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

/** A thing with its mask: where its first px is on the screen, the size of a mask px, the level it stands on. */
export interface Stand {
  mask: Mask;
  x: number;
  y: number;
  px: number;
  z: number;
  /** An outline: where its foot is on the screen, its heights are counted from there. */
  foot: number | null;
  /** 0..1, of the patch of land it stands on: its windows are lit under `windowShare`. */
  chance: number;
  /** It stands on the ground of its tile: what is flat at its foot is a floor, lit as the ground. */
  floor?: boolean;
}

/** RGBA: what the px faces (0: the ground; with LIT_WINDOW added, a lit window of that wall), then its level in LEVEL_STEPS (high byte, low byte). */
export interface Faces {
  /** Px of the scene for one of it. */
  px: number;
  /** Px of the scene before its first one: its parts keep their place on the land, or what they light would flicker as the view moves. */
  lead: [number, number];
  tops: Tops | null;
  w: number;
  h: number;
  /** A lit window is in it. */
  windowed?: boolean;
  data: Uint8Array<ArrayBuffer>;
  /** The same, four numbers in one. */
  all: Uint32Array<ArrayBuffer>;
}
/** Of `lay`: what is written for each number of a mask. */
const WORDS = new Uint32Array(256);

/** Px before the first one of the screen in a picture of `px` for one, whose parts are counted from the land's origin. */
export const leadOf = (origin: number, px: number): number => ((-Math.round(origin)) % px + px) % px;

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
  round: Round | null;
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
  private pillars = new PillarsCache();
  private map: TopsMap;
  /** No lamp shines: what each px faces is not asked. */
  day = false;
  /** The windows are written as such: else they are plain wall. */
  windows = false;
  /** Part of the tiles whose windows are lit, 0..1. */
  windowShare = 1;
  /** Of the plants and rocks, once their file is there. */
  volumes: Volumes | null = null;
  /** Of what has no volume, the sun throws the shadow of a crown, the lamps that of a trunk. */
  sun = false;
  private bench = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;

  constructor(private masks: LightMasks, private land: SceneLand) {
    this.map = new TopsMap(this.picture, land);
  }

  /** The land changed: its levels are read again. */
  landChanged(): void {
    this.map.landChanged();
  }

  /** Some land came with this tile, where nothing was known. */
  arrived(x: number, y: number): void {
    this.map.arrived(x, y);
  }

  /** The things of the land changed: all are laid again. */
  thingsChanged(): void {
    this.map.thingsChanged();
  }

  /** This thing of the land is on the map already. */
  laid(thing: object): boolean {
    return this.map.laid(thing);
  }

  /** A new picture of the scene: all ground. `px`: of the scene for one of it. */
  begin(screen: SceneScreen, px: number): void {
    const p = this.picture, w = Math.ceil((screen.w + px - 1) / px), h = Math.ceil((screen.h + px - 1) / px);
    p.windowed = false;
    p.px = px, p.lead = [leadOf(screen.ox, px), leadOf(screen.oy, px)];
    this.map.square(screen, this.volumes, this.sun);
    if (p.w !== w || p.h !== h) p.w = w, p.h = h, p.data = new Uint8Array(w * h * 4), p.all = new Uint32Array(p.data.buffer);
    else if (!this.day) p.all.fill(0);
  }

  /** A cell drawn with its anchor at (x, y), standing on level `z`. `X`, `Y`: the same before it was moved to a whole px. `thing`: it is this one of the land. Null: it is laid over another one (its lights, its sign), or by day it is on the map already. */
  stand(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, z: number, X = x, Y = y, thing: object | null = null): Stand | null {
    if (thing && this.day && this.laid(thing)) return null;
    let k = this.ready.get(cell);
    if (!k || k.w !== w || k.h !== h) this.ready.set(cell, k = this.know(cell, w, h));
    if (k.none) return null;
    const q = screen.zoom * MASK_PX / 2;
    if (k.at) {
      const [u, v] = this.stood(screen, k.tops!, X, Y, z, thing);
      return { mask: k.at, x: x + k.left * screen.zoom, y: y + k.top * screen.zoom, px: q, z, foot: null, chance: this.windows ? this.chanceAt(u, v, w, h) : 0, floor: Math.abs(z - this.land.level(Math.floor(u + .501), Math.floor(v + .501))) < .25 };
    }
    const round = k.round!;
    if (!k.flame) {
      const { n, side } = this.picture.tops!;
      if (!k.grown || k.grown.of !== this.volumes || k.grown.n !== n || k.grown.side !== side) k.grown = { of: this.volumes, n, side, pillars: this.pillars.ofVolume(cell.name!, this.volumes, n, side) };
      this.stood(screen, k.grown.pillars ?? (this.sun ? round.crown : round.tops), X, Y, z, thing);
    }
    return { mask: k.mask!, x: x + k.left * screen.zoom, y: y + k.top * screen.zoom, px: q, z, foot: y - round.up * screen.zoom, chance: 0 };
  }

  /** Of the 2 x 2 tiles of the world a footprint seen at (x, y) is on (by tile, a house was cut at random): the same however the view is turned or moved. */
  private chanceAt(x: number, y: number, w: number, h: number): number {
    // a little off the half, or the error of the sum would pick one tile or the next as the view moves
    const at = turnRect(-(this.land["turn"] ?? 0), Math.floor(x + .501), Math.floor(y + .501), w, h);
    return tileChance(at.x >> 1, at.y >> 1);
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
      k.tops = this.pillars.ofMask(key, at, k.left, k.top);
      return k;
    }
    const mask = k.mask = this.outline(cell);
    // one for all the steps of a walk: its feet move at each, not its shadow
    const who = name.replace(/(_[NS][EW])_\d+/, "$1");
    k.round = this.pillars.ofOutline(who, mask, cell, w, h), k.left = (box.x0 - ax) / 2, k.top = (box.y0 - ay) / 2;
    // a flame or a smoke stops no light
    k.flame = name.startsWith("fx_");
    return k;
  }

  /** Drawn at (x, y) of the screen, not rounded to a px, or its shadow would tremble with the view: where that is on the land. */
  private stood(screen: SceneScreen, tops: Pillars, x: number, y: number, z: number, thing: object | null): [number, number] {
    const across = (x - screen.ox) / (SX * screen.zoom), deep = ((screen.oy - y) / screen.zoom - z * LEVEL_PX) / SY;
    const at: [number, number] = [(deep + across) / 2, (deep - across) / 2];
    this.map.put(tops, at[0], at[1], z, thing);
    return at;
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
  lay({ mask, x, y, px, z, foot, chance, floor }: Stand, zoom: number, left: number, top: number, w: number, h: number): void {
    const p = this.picture, F = p.px, [X, Y] = p.lead;
    x += X, left += X, y += Y, top += Y;
    if (foot !== null) foot += Y;
    const x0 = Math.max(0, Math.floor(Math.max(left, x) / F)), x1 = Math.min(p.w, Math.ceil(Math.min(left + w, x + mask.w * px) / F));
    const y0 = Math.max(0, Math.floor(Math.max(top, y) / F)), y1 = Math.min(p.h, Math.ceil(Math.min(top + h, y + mask.h * px) / F));
    if (x1 <= x0 || y1 <= y0) return;
    // one number for the four of a px, and one a height of the mask: this is done for every px of every thing of the night
    const all = p.all, per = F / px, lit = this.windows && chance < this.windowShare ? LIT_WINDOW : 0, word = (v: number, up: number) => {
      const level = Math.max(0, Math.round((z + up) * LEVEL_STEPS));
      let way = v & 7;
      // of a file mask only: in an outline, 6 is round
      if (foot === null && way >= WINDOWS.left) {
        way += WAYS.left - WINDOWS.left + lit;
        if (lit) p.windowed = true;
      }
      // paving and floors keep the ground's light: all zero, as the ground
      if (floor && way === WAYS.up && v >> 3 <= 1) return 0;
      return way | (level >> 8 & 255) << 8 | (level & 255) << 16;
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
