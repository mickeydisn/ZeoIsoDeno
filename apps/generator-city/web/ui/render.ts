/**
 * The map at a replay step, and its pixels (one pixel per tile). No DOM:
 * the stage puts the pixels in an ImageData drawn over the nav map.
 */
import type { SimResult } from "@iso-engine/generator/city/sim/run.ts";
import type { Journal } from "@iso-engine/generator/city/sim/world.ts";

export interface Layers {
  /** Light and shadow from the levels (the Variations' thumbnails; the map has its Shade filter). */
  relief: boolean;
  roads: boolean;
  buildings: boolean;
  frise: boolean;
  graph: boolean;
  power: boolean;
}

export const DEFAULT_LAYERS: Layers = {
  relief: true,
  roads: true,
  buildings: true,
  frise: false,
  graph: true,
  power: false,
};

/** Tile layers after the first `step` steps. */
export interface Frame {
  step: number;
  lvl: Float32Array;
  color: Int32Array;
  frise: Uint8Array;
  build: Int16Array;
}

function apply(frame: Frame, j: Journal): void {
  for (let i = 0; i < j.lvl.length; i += 2) frame.lvl[j.lvl[i]] = j.lvl[i + 1];
  for (let i = 0; i < j.color.length; i += 2) {
    frame.color[j.color[i]] = j.color[i + 1];
  }
  for (let i = 0; i < j.frise.length; i += 2) {
    frame.frise[j.frise[i]] = j.frise[i + 1];
  }
  for (let i = 0; i < j.build.length; i += 2) {
    frame.build[j.build[i]] = j.build[i + 1];
  }
}

/** Keeps the last frame: moving forward applies only the new steps. */
export class FrameCache {
  private frame: Frame | null = null;
  constructor(readonly result: SimResult) {}

  at(step: number): Frame {
    const { result } = this;
    const k = Math.max(0, Math.min(result.steps.length, step));
    if (!this.frame || this.frame.step > k) {
      const n = result.terrain.size * result.terrain.size;
      this.frame = {
        step: 0,
        lvl: Float32Array.from(result.terrain.lvl),
        color: new Int32Array(n).fill(-1),
        frise: new Uint8Array(n),
        build: new Int16Array(n),
      };
    }
    const f = this.frame;
    for (; f.step < k; f.step++) apply(f, result.steps[f.step].journal);
    return f;
  }
}

// ---------- colours ----------

type RGB = [number, number, number];

const FRISE: RGB = [226, 165, 58];

/** Distinct colours for building types, by their place in the type list. */
export function typeColor(index: number): RGB {
  const hue = (index * 137.508 + 330) % 360;
  const s = 0.62, l = 0.62;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

export const cssRgb = (c: readonly number[]) =>
  `rgb(${c.map((v) => Math.round(v)).join(",")})`;

/** Building id + 1 -> index of its type in `types`. */
export function buildingTypeIndex(
  result: SimResult,
  types: readonly string[],
): Map<number, number> {
  const out = new Map<number, number>();
  for (const s of result.steps) {
    if (s.building) {
      out.set(s.building.id + 1, Math.max(0, types.indexOf(s.building.type)));
    }
  }
  return out;
}

/**
 * RGBA pixels of the frame, one per tile. `ground` false: only the city's
 * tiles (roads, frise, buildings), the others transparent, to draw over the
 * nav map's terrain.
 */
export function paintFrame(
  result: SimResult,
  frame: Frame,
  layers: Layers,
  typeIndex: Map<number, number>,
  out: Uint8ClampedArray,
  ground = true,
): void {
  const { size, water, rgb } = result.terrain;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (!ground) {
        const city = (layers.roads && frame.color[i] !== -1) ||
          (layers.frise && frame.frise[i]) ||
          (layers.buildings && frame.build[i]);
        if (!city) {
          out[i * 4 + 3] = 0;
          continue;
        }
      }
      // Ground: the tile colour of the map generator.
      let c: RGB = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
      const lvl = frame.lvl[i];

      if (layers.roads && frame.color[i] !== -1) {
        const p = frame.color[i];
        c = [(p >> 16) & 255, (p >> 8) & 255, p & 255];
      }
      if (layers.frise && frame.frise[i]) {
        c = [
          c[0] * 0.6 + FRISE[0] * 0.4,
          c[1] * 0.6 + FRISE[1] * 0.4,
          c[2] * 0.6 + FRISE[2] * 0.4,
        ];
      }
      const b = frame.build[i];
      if (layers.buildings && b) {
        const tc = typeColor(typeIndex.get(b) ?? 0);
        // Darker on the edge of a building.
        const edge = (x > 0 && frame.build[i - 1] !== b) ||
          (y > 0 && frame.build[i - size] !== b) ||
          (x < size - 1 && frame.build[i + 1] !== b) ||
          (y < size - 1 && frame.build[i + size] !== b);
        c = edge ? [tc[0] * 0.55, tc[1] * 0.55, tc[2] * 0.55] : tc;
      }

      let shade = 1;
      if (layers.relief && x > 0 && y > 0 && !water[i]) {
        shade = Math.max(
          0.65,
          Math.min(1.35, 1 + (lvl - frame.lvl[i - size - 1]) * 0.06),
        );
      }
      const o = i * 4;
      out[o] = c[0] * shade;
      out[o + 1] = c[1] * shade;
      out[o + 2] = c[2] * shade;
      out[o + 3] = 255;
    }
  }
}
