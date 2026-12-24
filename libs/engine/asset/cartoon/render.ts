/**
 * Software render of flat coloured faces in the iso sheets' look (see palette.ts): flat tones, a thin darker
 * edge round the drawing and where volumes meet, nothing under 2 screen px, no noise. Same camera as
 * voxelEnv's renderMesh. Pure and deterministic.
 */
import { Raster } from "../../raster/raster.ts";
import { projectModel, TO_CAMERA, turn } from "../voxelEnv/render.ts";
import { cleanPalette, newPalette, type Palette, type Rgb, shade, toneOf } from "./palette.ts";

export interface CartoonFace {
  pts: [number, number, number][];
  color: Rgb;
  /** Faces of one same little volume. */
  solid?: number;
  /** A light: painted in its own colour, without tone nor edge. */
  glow?: boolean;
}

/** Samples per side of a sheet pixel. */
const S = 3;
/** A volume smaller than this on the sheet (2 screen px) is not drawn. */
const TINY = 4;
/** A neighbour nearer by this much (in tiles) is another volume, in front. */
const STEP = 0.22;

/** Newell's normal of a polygon (not normalised: its length is twice the area). */
function normalOf(pts: [number, number, number][]): Rgb {
  const n: Rgb = [0, 0, 0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]), n[1] += (p[2] - q[2]) * (p[0] + q[0]), n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  return n;
}

/** The faces of the volumes too small to be seen, left out. */
function withoutTiny(faces: CartoonFace[]): CartoonFace[] {
  const boxes = new Map<number, number[]>();
  for (const f of faces) {
    if (f.solid === undefined) continue;
    const b = boxes.get(f.solid) ?? [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of f.pts) {
      const [x, y] = projectModel(p, 0);
      b[0] = Math.min(b[0], x), b[1] = Math.min(b[1], y), b[2] = Math.max(b[2], x), b[3] = Math.max(b[3], y);
    }
    boxes.set(f.solid, b);
  }
  return faces.filter((f) => {
    const b = f.solid === undefined ? undefined : boxes.get(f.solid);
    return !b || b[2] - b[0] >= TINY || b[3] - b[1] >= TINY;
  });
}

/** `faces` seen with `turns` quarter turns, in a cell `w` x `h` whose origin is moved by (`dx`, `dy`). */
export function renderCartoon(all: CartoonFace[], turns: number, cell: { w: number; h: number; dx: number; dy: number }, keep?: (f: CartoonFace) => boolean, shared: Palette = newPalette()): Raster {
  const faces = withoutTiny(all), normals = faces.map((f) => normalOf(f.pts));
  // the lights keep their own colour and stay out of the palette
  const lit = faces.map((f, i) => ({ color: f.color, area: Math.hypot(...normals[i]), i })).filter((c) => !faces[c.i].glow);
  const palette: Rgb[] = [];
  cleanPalette(lit, shared).forEach((c, n) => palette[lit[n].i] = c);
  const W = cell.w * S, H = cell.h * S;
  const depth = new Float32Array(W * H).fill(-Infinity), owner = new Int32Array(W * H).fill(-1);
  const paint: Rgb[] = [], facing: Rgb[] = [];
  // the samples any face reaches: the edges are only looked for there
  const box = [W, H, -1, -1];
  faces.forEach((f, i) => {
    const raw = turn(normals[i], turns), len = Math.hypot(...raw) || 1, n: Rgb = [raw[0] / len, raw[1] / len, raw[2] / len];
    facing[i] = n, paint[i] = f.glow ? f.color : shade(palette[i], toneOf(n));
    if (n[0] * TO_CAMERA[0] + n[1] * TO_CAMERA[1] + n[2] * TO_CAMERA[2] <= 1e-9) return; // back face
    const v = f.pts.map((p) => {
      const q = projectModel(p, turns);
      return [(q[0] + cell.dx) * S, (q[1] + cell.dy) * S, q[2]];
    });
    for (let t = 1; t + 1 < v.length; t++) {
      const a = v[0], b = v[t], c = v[t + 1];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      box[0] = Math.min(box[0], x0), box[1] = Math.min(box[1], y0), box[2] = Math.max(box[2], x1), box[3] = Math.max(box[3], y1);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
          const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
          const z = w0 * a[2] + w1 * b[2] + w2 * c[2], k = y * W + x;
          if (z <= depth[k]) continue;
          depth[k] = z, owner[k] = i;
        }
      }
    }
  });
    // `keep`: only these faces are drawn (an overlay), the others still hide them
  const shown = faces.map((f) => (keep ? keep(f) : true)), glow = faces.map((f) => !!f.glow);
  return outlined(W, H, cell, box, depth, owner, paint, facing, shown, glow);
}

/** The samples turned into pixels, with the edges: round the drawing, before a drop in depth, along a crease. */
function outlined(W: number, H: number, cell: { w: number; h: number }, box: number[], depth: Float32Array, owner: Int32Array, paint: Rgb[], facing: Rgb[], shown: boolean[], glow: boolean[]): Raster {
  const sum = new Float64Array(cell.w * cell.h * 4);
  const around = (r: number) => ({ x: [r, -r, 0, 0], y: [0, 0, r, -r] });
  const near = around(S), wide = around(S + 1);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : owner[y * W + x] < 0 ? -1 : y * W + x);
  for (let y = Math.max(0, box[1] - S - 1); y <= Math.min(H - 1, box[3] + S + 1); y++) {
    for (let x = Math.max(0, box[0] - S - 1); x <= Math.min(W - 1, box[2] + S + 1); x++) {
      const k = y * W + x, i = owner[k];
      let c: Rgb | undefined, f = 1;
      if (i < 0) {
        // outside: one sheet px of edge, in the colour of what it goes round
        for (let e = 0; e < 4; e++) {
          const q = at(x + near.x[e], y + near.y[e]);
          if (q >= 0 && shown[owner[q]] && !glow[owner[q]]) c = paint[owner[q]], f = 0.5;
        }
        if (!c) continue;
      } else {
        if (!shown[i]) continue;
        c = paint[i];
        for (let e = 0; e < (glow[i] ? 0 : 4); e++) {
          const q = at(x + wide.x[e], y + wide.y[e]);
          if (q < 0) f = Math.min(f, 0.72);
          else if (depth[q] - depth[k] > STEP) f = Math.min(f, 0.64);
        }
        for (let e = 0; e < (glow[i] ? 0 : 4); e++) {
          const q = at(x + near.x[e], y + near.y[e]);
          if (q < 0 || owner[q] === i) continue;
          const a = facing[i], b = facing[owner[q]];
          if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < 0.7 && toneOf(a) < toneOf(b)) f = Math.min(f, 0.8);
        }
      }
      const d = ((y / S | 0) * cell.w + (x / S | 0)) * 4;
      sum[d] += c[0] * f, sum[d + 1] += c[1] * f, sum[d + 2] += c[2] * f, sum[d + 3]++;
    }
  }
  const out = new Raster(cell.w, cell.h), px = out.data;
  for (let d = 0; d < sum.length; d += 4) {
    const n = sum[d + 3];
    if (!n) continue;
    for (let i = 0; i < 3; i++) px[d + i] = Math.round((sum[d + i] / n) * 255);
    px[d + 3] = Math.round((n / (S * S)) * 255);
  }
  return out;
}
