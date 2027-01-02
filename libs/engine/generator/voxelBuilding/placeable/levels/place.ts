/**
 * Where the pieces of levels 2 and 3 go: on free ground inside a building's cells, the lean-tos over its
 * lowest corners. Works on the triangles of the drawing in the page's frame (x, height, z), so the 3D game and
 * the iso sheets place them the same. Pure.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { BuildDef } from "../../../../game/types.ts";
import { canopy, type Family, type Piece, PIECE_SCALE } from "./pieces.ts";

/** A drawing: its corners (x, height, z) and its triangles. */
export interface Solid {
  positions: ArrayLike<number>;
  index: ArrayLike<number>;
}

/** Tiles then slate: the worn colours of the kits of the town. */
export const ROOF = [["tiles", "#82483a"], ["slate", "#56606b"]] as const;
export const STEP = 0.06, EDGE = 0.03;

export const familyOf = (def: BuildDef): Family => def.role === "post" ? "post" : def.role === "depot" ? "depot" : def.role === "workshop" ? "workshop" : "house";

/** The ground of the footprint (cells centred on 0 .. w-1, 0 .. h-1), and what already stands on it. */
function occupancy({ positions: pos, index }: Solid, w: number, h: number) {
  const nx = Math.ceil(w / STEP), nz = Math.ceil(h / STEP), used = new Uint8Array(nx * nz);
  const cell = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v + 0.5) / STEP)));
  for (let t = 0; t < index.length; t += 3) {
    const v = [0, 1, 2].map((k) => index[t + k]);
    // what lies flat on the ground may be covered
    if (Math.max(...v.map((i) => pos[3 * i + 1])) < 0.07) continue;
    const xs = v.map((i) => pos[3 * i]), zs = v.map((i) => pos[3 * i + 2]);
    for (let j = cell(Math.min(...zs), nz); j <= cell(Math.max(...zs), nz); j++) {
      for (let i = cell(Math.min(...xs), nx); i <= cell(Math.max(...xs), nx); i++) used[j * nx + i] = 1;
    }
  }
  return { nx, nz, used, cell };
}

/** Where each piece stands: on free ground inside the cells; a piece with no room is left out. */
export function placeOn(source: Solid, pieces: Piece[], w: number, h: number): { piece: Piece; x: number; z: number }[] {
  const { nx, nz, used, cell } = occupancy(source, w, h), out: { piece: Piece; x: number; z: number }[] = [];
  const cx = (w - 1) / 2;
  for (const piece of pieces) {
    const k = piece.size ?? PIECE_SCALE, hx = Math.min(piece.hx * k, w / 2 - EDGE), hy = Math.min(piece.hy * k, h / 2 - EDGE);
    let best: { x: number; z: number; score: number } | null = null;
    for (let z = -0.5 + EDGE + hy; z <= h - 0.5 - EDGE - hy; z += STEP) {
      for (let x = -0.5 + EDGE + hx; x <= w - 0.5 - EDGE - hx; x += STEP) {
        const side = Math.abs(x - cx);
        const score = piece.wants === "front" ? z * 2 - side : piece.wants === "back" ? -z * 2 + side : side * 2 + z;
        if (best && score <= best.score) continue;
        let free = true;
        for (let j = cell(z - hy, nz); free && j <= cell(z + hy, nz); j++) {
          for (let i = cell(x - hx, nx); free && i <= cell(x + hx, nx); i++) free = !used[j * nx + i];
        }
        if (free) best = { x, z, score };
      }
    }
    // the strong piece of a level 3 is never left out: a front corner of the cells
    if (!best && piece.must) best = { x: w - 0.5 - EDGE - hx, z: h - 0.5 - EDGE - hy, score: 0 };
    if (!best) continue;
    for (let j = cell(best.z - hy, nz); j <= cell(best.z + hy, nz); j++) {
      for (let i = cell(best.x - hx, nx); i <= cell(best.x + hx, nx); i++) used[j * nx + i] = 1;
    }
    out.push({ piece, x: best.x, z: best.z });
  }
  return out;
}

/** A shape of a piece standing at (x, y), `k` times larger. */
export function larger(p: Primitive, x: number, y: number, k: number): Primitive {
  const [px, py, pz] = p.pos ?? [0, 0, 0], [sx, sy, sz] = p.scale ?? [1, 1, 1];
  return { ...p, pos: [x + (px - x) * k, y + (py - y) * k, pz * k], scale: [sx * k, sy * k, sz * k] };
}

/** The lean-tos: over the corners of the cells where the drawing is lowest, so nothing tall goes through. */
export function canopiesOn({ positions: pos }: Solid, count: number, w: number, h: number, taken: ReturnType<typeof placeOn>): Primitive[] {
  const wide = Math.min(1.1, w * 0.42), deep = Math.min(0.85, h * 0.34);
  const corners = [-1, 1].flatMap((i) => [-1, 1].map((j) => {
    const x = (w - 1) / 2 + i * (w / 2 - wide / 2 - EDGE), y = (h - 1) / 2 + j * (h / 2 - deep / 2 - EDGE);
    let top = 0;
    for (let k = 0; k < pos.length / 3; k++) if (Math.abs(pos[3 * k] - x) < wide / 2 && Math.abs(pos[3 * k + 2] - y) < deep / 2) top = Math.max(top, pos[3 * k + 1]);
    return { x, y, top };
  }));
  // never over the strong piece of a level 3
  const strong = taken.filter((s) => s.piece.must);
  const clear = corners.filter((c) => strong.every((s) => {
    const k = s.piece.size ?? PIECE_SCALE;
    return Math.abs(s.x - c.x) >= wide / 2 + s.piece.hx * k || Math.abs(s.z - c.y) >= deep / 2 + s.piece.hy * k;
  }));
  return clear.sort((a, b) => a.top - b.top).slice(0, count).flatMap((c) => canopy(c.x, c.y, wide, deep, Math.max(0.62, Math.min(1.3, c.top + 0.2))));
}
