/**
 * A building of level 2 or 3 as flat faces for the iso sheets: the same roof redone in tiles then slate and the
 * pieces of its family round it, placed as the 3D game places them (levelPlace.ts). It does not grow: the sheet
 * keeps only what differs from the level 1 picture. Pure.
 */
import { modelFaces } from "../../../../asset/voxelEnv/stylize.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { CartoonFace } from "../../../../asset/cartoon/render.ts";
import { facesMesh } from "../../generate.ts";
import type { ColoredFace, Vec3 } from "../../types.ts";
import { CANOPIES, type Family, MATERIALS, PALETTE, PIECE_SCALE, piecesOf, shelter } from "./pieces.ts";
import { canopiesOn, larger, placeOn, ROOF, type Solid } from "./place.ts";

export interface Dress {
  family: Family;
  /** The colour of what the building makes (the heaps of its pieces). */
  goods?: string;
}

const hex = (c: string): Vec3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Vec3;
const lum = (c: Vec3): number => c[0] + c[1] + c[2];

/** Sloped faces of thatch or tiles well above the ground take the colour of the level, their light kept. */
function reroofed(faces: ColoredFace[], level: number): ColoredFace[] {
  const roof = faces.map((f) => {
    if (f.material !== "thatch" && f.material !== "tiles") return false;
    const [a, b, c] = f.pts, u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], up = Math.abs(n[2]) / (Math.hypot(...n) || 1);
    return up > 0.25 && up < 0.97 && f.pts.every((p) => p[2] > 0.5);
  });
  const painted = faces.filter((_, i) => roof[i]), mean = painted.reduce((n, f) => n + lum(f.color), 0) / Math.max(1, painted.length);
  const paint = hex(ROOF[level - 2][1]);
  return faces.map((f, i) => {
    if (!roof[i]) return f;
    const k = Math.max(0.75, Math.min(1.2, lum(f.color) / mean));
    return { ...f, color: paint.map((v) => Math.min(1, v * k)) as Vec3 };
  });
}

export function levelFaces(faces: ColoredFace[], level: 2 | 3, w: number, h: number, { family, goods = "#8a6842" }: Dress): CartoonFace[] {
  const mesh = facesMesh(faces), positions = Array.from(mesh.positions);
  // map frame (z up) -> page frame (y up), as the 3D game places
  for (let i = 0; i < positions.length; i += 3) [positions[i + 1], positions[i + 2]] = [positions[i + 2], positions[i + 1]];
  const solid: Solid = { positions, index: mesh.index };
  const spots = placeOn(solid, piecesOf(family, level), w, h);
  const shapes: Primitive[] = spots.flatMap(({ piece, x, z }) => piece.shapes(x, z).map((q) => larger(q, x, z, piece.size ?? PIECE_SCALE)));
  shapes.push(...canopiesOn(solid, CANOPIES[family][level - 2], w, h, spots));
  if (family === "depot") shapes.push(...shelter(level, w, h, positions.reduce((top, v, i) => (i % 3 === 1 ? Math.max(top, v) : top), 0)));
  const pieces = modelFaces(shapes).map((f): CartoonFace => ({
    pts: f.pts,
    color: hex(f.role === "goods" ? goods : PALETTE[f.role] ?? PALETTE.plank),
    solid: 1e6 + (f.solid ?? 0),
    glow: MATERIALS[f.role] === "lit" ? false : undefined,
    material: MATERIALS[f.role],
  }) as CartoonFace);
  return [...reroofed(faces, level), ...pieces];
}
