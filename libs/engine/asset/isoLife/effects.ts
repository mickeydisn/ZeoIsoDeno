/**
 * The short effects, frame by frame: flat puffs, flames and drops drawn
 * straight into the cell. The point they come from is (48, 88) of a 96 x 128
 * cell, on the ground at the tile's centre. Pure.
 */
import { Raster } from "../../raster/raster.ts";
import { subRng } from "../voxelEnv/params.ts";
import { rgb, type Rgb } from "./land/ground.ts";

export const FX_CELL = { w: 96, h: 128 };
const X = 48, Y = 88;

/** Paints the pixels `inside` over what is there, with `alpha`. */
function paint(out: Raster, colour: Rgb, alpha: number, inside: (x: number, y: number) => boolean): void {
  if (alpha <= 0.02) return;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      const d = (y * out.width + x) * 4, under = out.data[d + 3] / 255, a = Math.min(1, alpha), all = a + under * (1 - a);
      for (let c = 0; c < 3; c++) out.data[d + c] = Math.round((colour[c] * a + out.data[d + c] * under * (1 - a)) / all);
      out.data[d + 3] = Math.round(all * 255);
    }
  }
}

const disc = (out: Raster, x: number, y: number, rx: number, ry: number, colour: number, alpha = 1) =>
  paint(out, rgb(colour), alpha, (px, py) => ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 <= 1);
const ring = (out: Raster, x: number, y: number, r: number, thick: number, colour: number, alpha: number) =>
  paint(out, rgb(colour), alpha, (px, py) => Math.abs(Math.hypot((px - x) / 2, py - y) - r) <= thick);
/** A puff of 3 balls, the lit side up and left. */
const puff = (out: Raster, x: number, y: number, r: number, shade: number, light: number, alpha: number) => {
  for (const [dx, dy, k] of [[0, 0, 1], [-0.75, 0.25, 0.68], [0.7, 0.3, 0.6]]) disc(out, x + dx * r, y + dy * r, r * k, r * k, shade, alpha);
  disc(out, x - r * 0.22, y - r * 0.24, r * 0.68, r * 0.68, light, alpha);
};

type Draw = (out: Raster, t: number, rnd: () => number) => void;

/** `t` goes 0 to 1 over the frames. A looping effect spreads its pieces over the cycle. */
const cycle = (t: number, i: number, n: number) => (t + i / n) % 1;

export const EFFECTS: Record<string, Draw> = {
  smoke: (out, t) => {
    for (let i = 2; i >= 0; i--) {
      const k = cycle(t, i, 3);
      puff(out, X + Math.sin(k * 5) * 5 + k * 10 + [0, -7, 6][i], Y - 12 - k * 62, (7 + k * 13) * [1, 0.8, 1.2][i], 0x7d848f, 0xb4b9c3, 1 - k * 0.7);
    }
  },
  steam: (out, t) => puff(out, X, Y - 14 - t * 34, 7 + t * 20, 0xd5e2ee, 0xffffff, 1 - t * 0.85),
  dust: (out, t) => {
    for (const s of [-1, 1]) puff(out, X + s * (6 + t * 26), Y - 6 - t * 7, 6 + t * 7, 0xb8986a, 0xdcc190, 0.95 - t * 0.85);
  },
  fire: (out, t) => {
    // three tongues that sway, red outside, yellow at the heart
    for (const [colour, k] of [[0xe8481f, 1], [0xf8931d, 0.7], [0xffd83d, 0.42]] as const) {
      for (const [dx, high, phase] of [[-9, 30, 0.33], [9, 27, 0.66], [0, 44, 0]] as const) {
        const a = (t + phase) * Math.PI * 2, h = high * (1 + 0.14 * Math.sin(a)) * k, w = 10 * k + 1, sway = Math.sin(a * 2) * 4;
        paint(out, rgb(colour), 1, (px, py) => {
          const up = (Y - py) / h;
          if (up < -0.18 || up > 1) return false;
          const half = up < 0.18 ? w * Math.sqrt(Math.max(0, 1 - ((0.18 - up) / 0.36) ** 2)) : w * (1 - up) / 0.82;
          return Math.abs(px - X - dx * k - sway * up * up) <= half;
        });
      }
    }
  },
  sparks: (out, t, rnd) => {
    for (let i = 0; i < 9; i++) {
      const a = -0.2 - rnd() * 2.7, v = 26 + rnd() * 24, k = 0.15 + t * 0.85;
      const x = X + Math.cos(a) * v * k, y = Y - 16 + Math.sin(a) * v * k + 30 * k * k;
      disc(out, x - Math.cos(a) * 3, y - Math.sin(a) * 3, 1.8, 1.8, 0xf8931d, 1 - t);
      disc(out, x, y, 2.6, 2.6, 0xffe35a, 1.05 - t * 0.8);
    }
  },
  splash: (out, t, rnd) => {
    ring(out, X, Y, 5 + t * 15, 2.2, 0xe8f8ff, 1 - t);
    for (let i = 0; i < 8; i++) {
      const side = (rnd() - 0.5) * 2, v = 22 + rnd() * 22;
      disc(out, X + side * t * 30, Y - Math.sin(t * Math.PI) * v, 2.6, 3.4, i & 1 ? 0xbfe6fa : 0x6fbbe4, 1.05 - t * 0.7);
    }
  },
  leaves: (out, t, rnd) => {
    for (let i = 0; i < 7; i++) {
      const x = X + (rnd() - 0.5) * 60, k = cycle(t, i, 7), flip = Math.abs(Math.cos(k * 9 + i));
      disc(out, x + Math.sin(k * 7 + i) * 8, Y - 62 + k * 60, 1.6 + flip * 3.4, 2.6, [0x5cab3c, 0x8dc043, 0xd9822b][i % 3], k > 0.85 ? 0.5 : 1);
    }
  },
  star: (out, t) => {
    const r = 6 + Math.sin(t * Math.PI) * 17, y = Y - 34 - t * 12;
    for (const [colour, k] of [[0xf2a81d, 1], [0xfff3a0, 0.62]] as const) {
      paint(out, rgb(colour), 1, (px, py) => Math.sqrt(Math.abs(px - X) / (r * k)) + Math.sqrt(Math.abs(py - y) / (r * k)) <= 1);
      disc(out, X, y, r * k * 0.24, r * k * 0.24, colour);
    }
  },
  rain: (out, t) => {
    for (let i = 0; i < 3; i++) {
      const k = cycle(t, i, 3);
      ring(out, X + [-14, 12, 0][i], Y + [-4, -8, 6][i], 1.5 + k * 9, 1.2, 0xe4f5ff, 0.95 - k * 0.85);
    }
  },
};

export const FX_FRAMES = 6;

export function effectCells(name: string): Raster[] {
  return Array.from({ length: FX_FRAMES }, (_, f) => {
    const out = new Raster(FX_CELL.w, FX_CELL.h);
    EFFECTS[name](out, f / FX_FRAMES, subRng(f * 0 + name.length * 31, name));
    return out;
  });
}
