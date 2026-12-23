/**
 * How a building of level 2 or 3 looks, one way for every kit: the same building a little bigger, a real roof
 * (thatch or tiles) redone in tiles then slate, and pieces of its family on the free ground of its cells
 * (levelPieces.ts). Rocks, wood, bones, hides and cloth keep their colours. Only the drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import { materialId } from "@iso-engine/generator/voxelBuilding/materials.ts";
import type { ColoredFace, Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";
import { meshOfFaces } from "@iso-game/3d/placeable.ts";
import { type Family, MATERIALS, PALETTE, canopy, CANOPIES, goodsBay, type Piece, PIECE_SCALE, piecesOf, shelter } from "./levelPieces.ts";
import type { Primitive } from "@iso-engine/asset/voxelEnv/types.ts";

export type { Family } from "./levelPieces.ts";

/** How much taller, level 2 then 3, and wider when the cells have the room. */
export const TALLER = [1.08, 1.16];
const WIDER = [1.05, 1.1];
/** Tiles then slate: the worn colours of the kits of the town. */
const ROOF = [["tiles", "#82483a"], ["slate", "#56606b"]] as const;
const THATCH = materialId("thatch"), TILES = materialId("tiles");
const STEP = 0.06, EDGE = 0.03;

const made = new Map<string, THREE.BufferGeometry>();

/** The ground of the footprint (cells centred on 0 .. w-1, 0 .. h-1), and what already stands on it. */
function occupancy(g: THREE.BufferGeometry, w: number, h: number) {
  const nx = Math.ceil(w / STEP), nz = Math.ceil(h / STEP), used = new Uint8Array(nx * nz);
  const pos = g.getAttribute("position"), index = g.index!;
  const cell = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v + 0.5) / STEP)));
  for (let t = 0; t < index.count; t += 3) {
    const v = [0, 1, 2].map((k) => index.getX(t + k));
    // what lies flat on the ground may be covered
    if (Math.max(...v.map((i) => pos.getY(i))) < 0.07) continue;
    const xs = v.map((i) => pos.getX(i)), zs = v.map((i) => pos.getZ(i));
    for (let j = cell(Math.min(...zs), nz); j <= cell(Math.max(...zs), nz); j++) {
      for (let i = cell(Math.min(...xs), nx); i <= cell(Math.max(...xs), nx); i++) used[j * nx + i] = 1;
    }
  }
  return { nx, nz, used, cell };
}

/** Where each piece stands: on free ground inside the cells; a piece with no room is left out. */
export function placePieces(source: THREE.BufferGeometry, pieces: Piece[], w: number, h: number): { piece: Piece; x: number; z: number }[] {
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
function larger(p: Primitive, x: number, y: number, k: number): Primitive {
  const [px, py, pz] = p.pos ?? [0, 0, 0], [sx, sy, sz] = p.scale ?? [1, 1, 1];
  return { ...p, pos: [x + (px - x) * k, y + (py - y) * k, pz * k], scale: [sx * k, sy * k, sz * k] };
}

/** The pieces as one mesh of the page, with the materials of the kits. */
function piecesMesh(shapes: Primitive[], goods: string) {
  const hex = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
  const faces: ColoredFace[] = modelFaces(shapes).map((f) => {
    const face: ColoredFace = { pts: f.pts, color: hex(f.role === "goods" ? goods : PALETTE[f.role] ?? PALETTE.plank), solid: f.solid };
    if (MATERIALS[f.role]) face.material = MATERIALS[f.role] as never;
    return face;
  });
  return meshOfFaces(faces, 11);
}

/** `g` and the mesh `add` in one geometry: the town merges it like any other building. */
function joined(g: THREE.BufferGeometry, add: ReturnType<typeof piecesMesh>): THREE.BufferGeometry {
  const extra: Record<string, Float32Array> = { position: add.positions, normal: add.normals, color: add.colors, aFx: add.fx };
  const verts = g.getAttribute("position").count, more = add.positions.length / 3, out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const old = g.getAttribute(name) as THREE.BufferAttribute, size = old.itemSize, data = new Float32Array((verts + more) * size);
    data.set(old.array as Float32Array);
    if (extra[name]) data.set(extra[name], verts * size);
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const index = new Uint32Array(g.index!.count + add.index.length);
  index.set(g.index!.array as unknown as Uint32Array);
  add.index.forEach((i, k) => index[g.index!.count + k] = i + verts);
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}

/** The roof only: sloped faces of thatch or tiles, well above the ground. Their light and shade stay. */
function reroof(g: THREE.BufferGeometry, level: number): void {
  const nor = g.getAttribute("normal"), col = g.getAttribute("color"), pos = g.getAttribute("position"), fx = g.getAttribute("aFx");
  const roof: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const m = Math.round(fx.getX(i)), up = nor.getY(i);
    if ((m === THATCH || m === TILES) && up > 0.25 && up < 0.97 && pos.getY(i) > 0.5) roof.push(i);
  }
  const lum = (i: number) => col.getX(i) + col.getY(i) + col.getZ(i);
  const mean = roof.reduce((n, i) => n + lum(i), 0) / Math.max(1, roof.length);
  const [material, color] = ROOF[level - 2], paint = new THREE.Color(color), id = materialId(material);
  for (const i of roof) {
    const k = Math.max(0.75, Math.min(1.2, lum(i) / mean));
    col.setXYZ(i, paint.r * k, paint.g * k, paint.b * k);
    fx.setX(i, id);
  }
}

/** The model a little bigger, never past the edge of its cells. */
function grow(g: THREE.BufferGeometry, level: number, w: number, h: number): void {
  const pos = g.getAttribute("position"), cx = (w - 1) / 2, cz = (h - 1) / 2;
  let rx = 0, rz = 0;
  for (let i = 0; i < pos.count; i++) rx = Math.max(rx, Math.abs(pos.getX(i) - cx)), rz = Math.max(rz, Math.abs(pos.getZ(i) - cz));
  const wide = Math.max(1, Math.min(WIDER[level - 2], (w / 2 - 0.01) / rx, (h / 2 - 0.01) / rz));
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, cx + (pos.getX(i) - cx) * wide, pos.getY(i) * TALLER[level - 2], cz + (pos.getZ(i) - cz) * wide);
  }
}

/** The lean-tos: over the corners of the cells where the drawing is lowest, so nothing tall goes through. */
function canopies(g: THREE.BufferGeometry, count: number, w: number, h: number, taken: ReturnType<typeof placePieces>): Primitive[] {
  const pos = g.getAttribute("position"), wide = Math.min(1.1, w * 0.42), deep = Math.min(0.85, h * 0.34);
  const corners = [-1, 1].flatMap((i) => [-1, 1].map((j) => {
    const x = (w - 1) / 2 + i * (w / 2 - wide / 2 - EDGE), y = (h - 1) / 2 + j * (h / 2 - deep / 2 - EDGE);
    let top = 0;
    for (let k = 0; k < pos.count; k++) if (Math.abs(pos.getX(k) - x) < wide / 2 && Math.abs(pos.getZ(k) - y) < deep / 2) top = Math.max(top, pos.getY(k));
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

/** The drawing kept in the back three fifths of its cells. */
function squeeze(g: THREE.BufferGeometry, h: number): void {
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setZ(i, -0.5 + 0.02 + (pos.getZ(i) + 0.5) * (h - 0.42) / h);
}

/** The model at this level, shared by every building of the same drawing, level and goods. */
export function levelGeometry(source: THREE.BufferGeometry, level: number, w: number, h: number, family: Family, goods = "#8a6842"): THREE.BufferGeometry {
  const key = `${source.uuid}|${level}|${w}x${h}|${family}|${goods}`;
  let g = made.get(key);
  if (g) return g;
  const base = source.clone();
  reroof(base, level);
  grow(base, level, w, h);
  // a reserve at level 3: what it was is drawn back, and a second bay of goods stands in front
  const bay = family === "depot" && level > 2;
  if (bay) squeeze(base, h);
  const spots = placePieces(base, piecesOf(family, level), w, h);
  const shapes = spots.flatMap(({ piece, x, z }) => piece.shapes(x, z).map((q) => larger(q, x, z, piece.size ?? PIECE_SCALE)));
  shapes.push(...canopies(base, CANOPIES[family][level - 2], w, h, spots));
  if (family === "depot") {
    const pos = base.getAttribute("position");
    let top = 0;
    for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
    shapes.push(...shelter(level, w, h, top));
    if (bay) shapes.push(...goodsBay(w, h - 0.5 - 0.2));
  }
  g = shapes.length ? joined(base, piecesMesh(shapes, goods)) : base;
  made.set(key, g);
  return g;
}
