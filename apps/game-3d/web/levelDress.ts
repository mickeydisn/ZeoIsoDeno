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
import { type Family, MATERIALS, PALETTE, CANOPIES, goodsBay, type Piece, PIECE_SCALE, piecesOf, shelter } from "@iso-engine/generator/voxelBuilding/placeable/levelPieces.ts";
import { canopiesOn, larger, placeOn, ROOF, type Solid } from "@iso-engine/generator/voxelBuilding/placeable/levelPlace.ts";
import type { Primitive } from "@iso-engine/asset/voxelEnv/types.ts";

export type { Family } from "@iso-engine/generator/voxelBuilding/placeable/levelPieces.ts";

const solidOf = (g: THREE.BufferGeometry): Solid => ({ positions: g.getAttribute("position").array, index: g.index!.array });

export const placePieces = (source: THREE.BufferGeometry, pieces: Piece[], w: number, h: number) => placeOn(solidOf(source), pieces, w, h);

/** How much taller, level 2 then 3, and wider when the cells have the room. */
export const TALLER = [1.08, 1.16];
const WIDER = [1.05, 1.1];
const THATCH = materialId("thatch"), TILES = materialId("tiles");

const made = new Map<string, THREE.BufferGeometry>();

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
  shapes.push(...canopiesOn(solidOf(base), CANOPIES[family][level - 2], w, h, spots));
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
