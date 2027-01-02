/**
 * What each px of a building's picture faces, and how high it is: read by the lamps of pixel art at night
 * (iso-game/render/scene/light/lightFaces.ts). One byte for a square of 2 x 2 px of pixel art; the pictures whose shapes are
 * nearly the same share one mask, found by the name of the picture. Written by apps/game-iso2/tools/lightMasks.ts. Pure.
 */
import { fnv1a } from "../core/hash.ts";
import { projectModel, TO_CAMERA, turn } from "./voxelEnv/render.ts";
import type { Vec3 } from "./voxelEnv/types.ts";

/** Sheet px of a mask px: twice one of pixel art. */
export const MASK_PX = 8;
/** Heights of a mask px, for one unit of a model. */
export const HEIGHTS = 6;
/** What a px faces, on the screen: its number is its place here (0: nothing). The last one: a thing without a model. */
export const WAYS = { up: 1, left: 2, right: 3, roofLeft: 4, roofRight: 5, round: 6 } as const;
/**
 * In a file mask (never an outline): a window of a wall facing left or right. The wall's own number is 4 less.
 * `round` has the same number as the first, but is made at run time only, of outlines.
 */
export const WINDOWS = { left: 6, right: 7 } as const;
const S = Math.SQRT1_2, NORMALS: Vec3[] = [[0, 0, 1], [-1, 0, 0], [0, -1, 0], [-S, 0, S], [0, -S, S]];

/** `px`: the way (WAYS, WINDOWS) in bits 0-2, the height in bits 3-7. */
export interface Mask {
  w: number;
  h: number;
  px: Uint8Array;
}
/** `x`, `y`: its first px, counted in mask px from the anchor of the picture. */
export interface PlacedMask extends Mask {
  x: number;
  y: number;
}
interface Face {
  pts: Vec3[];
}

function wayOf(n: Vec3): number {
  const facing = NORMALS.map((w) => n[0] * w[0] + n[1] * w[1] + n[2] * w[2]);
  return facing.indexOf(Math.max(...facing)) + 1;
}

/** Of a flat polygon (Newell). */
function normalOf(pts: Vec3[]): Vec3 {
  const n: Vec3 = [0, 0, 0];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]), n[1] += (a[2] - b[2]) * (a[0] + b[0]), n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

/** Samples across a mask px. */
const FINE = 3;

/** Samples of a window for a mask px to be one: a third, windows are small. */
const GLASS = FINE * FINE / 3;

/** The mask of faces drawn in a cell: `dx`, `dy` move the model's px, `ax`, `ay` is the anchor. `glass`: this face is a window, if its wall is upright. Null: nothing seen. */
export function maskOf<F extends Face>(faces: F[], turns: number, cell: { w: number; h: number; dx: number; dy: number; ax: number; ay: number }, keep?: (f: F) => boolean, glass?: (f: F) => boolean): PlacedMask | null {
  const before = (v: number) => ((-v % MASK_PX) + MASK_PX) % MASK_PX, padX = before(cell.ax), padY = before(cell.ay), k = FINE / MASK_PX;
  const w = Math.ceil((cell.w + padX) / MASK_PX), h = Math.ceil((cell.h + padY) / MASK_PX), W = w * FINE, H = h * FINE;
  const depth = new Float32Array(W * H).fill(-Infinity), way = new Uint8Array(W * H), high = new Float32Array(W * H), pane = new Uint8Array(W * H);
  for (const f of faces) {
    const n = turn(normalOf(f.pts), turns) as Vec3;
    if (n[0] * TO_CAMERA[0] + n[1] * TO_CAMERA[1] + n[2] * TO_CAMERA[2] <= 1e-9) continue;
    // a face not kept still hides what is behind it
    const code = !keep || keep(f) ? wayOf(n) : 0;
    const win = (code === WAYS.left || code === WAYS.right) && Math.abs(n[2]) < .1 && glass?.(f) ? 1 : 0;
    const v = f.pts.map((p) => {
      const q = projectModel(p, turns);
      return [(q[0] + cell.dx + padX) * k, (q[1] + cell.dy + padY) * k, q[2], p[2]];
    });
    for (let t = 1; t + 1 < v.length; t++) {
      const a = v[0], b = v[t], c = v[t + 1], area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + .5, py = y + .5;
          const i = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area, j = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area, l = 1 - i - j;
          if (i < -1e-9 || j < -1e-9 || l < -1e-9) continue;
          const z = i * a[2] + j * b[2] + l * c[2], at = y * W + x;
          if (z > depth[at]) depth[at] = z, way[at] = code, pane[at] = win, high[at] = i * a[3] + j * b[3] + l * c[3];
        }
      }
    }
  }
  const all = new Uint8Array(w * h);
  let left = w, top = h, right = 0, bottom = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = [0, 0, 0, 0, 0, 0], z = [0, 0, 0, 0, 0, 0], g = [0, 0, 0, 0, 0, 0];
      for (let j = 0; j < FINE; j++) {
        for (let i = 0; i < FINE; i++) {
          const at = (y * FINE + j) * W + x * FINE + i;
          n[way[at]]++, z[way[at]] += high[at], g[way[at]] += pane[at];
        }
      }
      if (n[0] > FINE * FINE / 2) continue;
      let most = 1;
      for (let i = 2; i < 6; i++) if (n[i] > n[most]) most = i;
      // only on the wall the px already faces: without the windows the mask is the same
      const code = g[most] >= GLASS ? most + WINDOWS.left - WAYS.left : most;
      all[y * w + x] = code | Math.max(0, Math.min(31, Math.round(z[most] / n[most] * HEIGHTS))) << 3;
      left = Math.min(left, x), top = Math.min(top, y), right = Math.max(right, x + 1), bottom = Math.max(bottom, y + 1);
    }
  }
  if (right <= left) return null;
  const mw = right - left, px = new Uint8Array(mw * (bottom - top));
  for (let y = top; y < bottom; y++) px.set(all.subarray(y * w + left, y * w + right), (y - top) * mw);
  return { w: mw, h: bottom - top, px, x: left - Math.round((cell.ax + padX) / MASK_PX), y: top - Math.round((cell.ay + padY) / MASK_PX) };
}

// ---------- the shapes kept once ----------

/** Px that may differ between two pictures of one mask, part of all. */
const NEAR = 0.1;

/** Keeps each shape once: a mask nearly the same as one already there takes its place. */
export class MaskShapes {
  readonly shapes: Mask[] = [];
  private exact = new Map<string, number>();
  private sizes = new Map<string, number[]>();

  /** The number of its shape. */
  add({ w, h, px }: Mask): number {
    const size = `${w},${h}`, key = `${size},${String.fromCharCode(...px)}`, known = this.exact.get(key);
    if (known !== undefined) return known;
    let same = this.sizes.get(size);
    if (!same) this.sizes.set(size, same = []);
    let id = same.find((i) => near(px, this.shapes[i].px));
    if (id === undefined) id = this.shapes.push({ w, h, px }) - 1, same.push(id);
    this.exact.set(key, id);
    return id;
  }
}

function near(a: Uint8Array, b: Uint8Array): boolean {
  const most = Math.floor(a.length * NEAR);
  let bad = 0;
  for (let i = 0; i < a.length && bad <= most; i++) {
    // a window is never lost, nor moved
    const p = a[i] & 7, q = b[i] & 7;
    if (p !== q && (p >= WINDOWS.left || q >= WINDOWS.left)) return false;
    if (a[i] !== b[i] && ((a[i] & 7) !== (b[i] & 7) || Math.abs((a[i] >> 3) - (b[i] >> 3)) > 1)) bad++;
  }
  return bad <= most;
}

// ---------- the file ----------

/** FNV-1a. */
function hash(name: string, seed: number): number {
  return fnv1a(name, 0x811c9dc5 ^ seed);
}

export interface MaskPlace {
  shape: number;
  x: number;
  y: number;
}

/** The bytes of the file: names (as numbers, sorted), then shapes. A seed is looked for that gives each name its own number. */
export function packMasks(names: ReadonlyMap<string, MaskPlace>, shapes: readonly Mask[]): Uint8Array<ArrayBuffer> {
  let seed = 0, hashes: [number, MaskPlace][];
  do hashes = [...names].map(([name, at]) => [hash(name, seed), at]);
  while (new Set(hashes.map(([h]) => h)).size < names.size && ++seed);
  hashes.sort((a, b) => a[0] - b[0]);
  const n = hashes.length, m = shapes.length, size = shapes.reduce((sum, s) => sum + s.px.length, 0);
  const out = new Uint8Array(12 + n * 12 + m * 2 + size), head = new Uint32Array(out.buffer, 0, 3 + n * 2), places = new Int16Array(out.buffer, 12 + n * 8, n * 2);
  head.set([seed, n, m]);
  hashes.forEach(([h, { shape, x, y }], i) => {
    head[3 + i] = h, head[3 + n + i] = shape;
    places[i * 2] = x, places[i * 2 + 1] = y;
  });
  let at = 12 + n * 12;
  for (const { w, h } of shapes) out[at++] = w, out[at++] = h;
  for (const { px } of shapes) out.set(px, at), at += px.length;
  return out;
}

/** The masks as in their file: nothing is unpacked, a name is searched among the numbers. */
export class LightMasks {
  private seed: number;
  private names: Uint32Array;
  private ids: Uint32Array;
  private places: Int16Array;
  private sizes: Uint8Array;
  private starts: Uint32Array;
  private px: Uint8Array;

  constructor(bytes: Uint8Array<ArrayBuffer>) {
    const [seed, n, m] = new Uint32Array(bytes.buffer, 0, 3), end = 12 + n * 12;
    this.seed = seed;
    this.names = new Uint32Array(bytes.buffer, 12, n);
    this.ids = new Uint32Array(bytes.buffer, 12 + n * 4, n);
    this.places = new Int16Array(bytes.buffer, 12 + n * 8, n * 2);
    this.sizes = bytes.subarray(end, end + m * 2);
    this.px = bytes.subarray(end + m * 2);
    this.starts = new Uint32Array(m + 1);
    for (let i = 0; i < m; i++) this.starts[i + 1] = this.starts[i] + this.sizes[i * 2] * this.sizes[i * 2 + 1];
    if (this.starts[m] !== this.px.length) throw new Error("light masks: not the size told");
  }

  /** Of a picture's whole name, `<label>_<DIR>[_<frame>][#<filter>]`. */
  named(name: string): PlacedMask | null {
    const plain = name.replace(/#.*/, "");
    // the stock is laid over its building, or drawn with it; a frame stands as its still picture does
    return this.find(plain) ?? this.find(plain.replace(/^fill_(.*)_\d_([A-Z]+)$/, "bld_$1_$2")) ?? this.find(plain.replace(/_\d+$/, ""));
  }

  private find(name: string): PlacedMask | null {
    const { names } = this, wanted = hash(name, this.seed);
    let low = 0, high = names.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (names[mid] < wanted) low = mid + 1;
      else high = mid;
    }
    if (names[low] !== wanted) return null;
    const id = this.ids[low];
    return { w: this.sizes[id * 2], h: this.sizes[id * 2 + 1], px: this.px.subarray(this.starts[id], this.starts[id + 1]), x: this.places[low * 2], y: this.places[low * 2 + 1] };
  }
}

/** Under the site's root: gzip of `packMasks`. */
export const LIGHT_MASKS_PATH = "img/light-masks.bin";

export const zip = async (bytes: Uint8Array<ArrayBuffer>, how: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer());
