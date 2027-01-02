/**
 * A step of a place (outpost or dungeon) drawn as the game draws it: its faces, one picture of the whole step, and the
 * tile under a point of the picture. Pure: no DOM, the same picture for the same step.
 */
import { projectModel, renderMesh } from "@iso-engine/asset/voxelEnv/render.ts";
import { facesToMesh } from "@iso-engine/asset/voxelEnv/stylize.ts";
import { sceneOf } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { outpostOrigin, outpostTiles } from "@iso-engine/generator/voxelBuilding/places/outpostScene.ts";
import type { ColoredFace, Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";
import { TILE_ISO } from "@iso-engine/iso/tileForm.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import type { PlanStep } from "./actions.ts";

/** The widest picture, in pixels. */
export const MAX_WIDTH = 2000;
/** Empty pixels round the picture. */
const PAD = 12;
/** The colour of the flat ground, when the drawing has none. */
const GROUND = "#6f8456";

/** Where the picture sits: `k` scales the tiles down to fit the width, (x0, y0) is its top left corner on screen. */
export interface Frame {
  k: number;
  x0: number;
  y0: number;
  w: number;
  h: number;
}

/**
 * The faces of a step, in tiles from its middle: a tile's faces are about its centre, which is (x + 0.5, y + 0.5). A
 * drawing with no flat ground gets a flat quad under each ground tile of the layout.
 */
export function faceOf(step: PlanStep): ColoredFace[] {
  const d = step.drawn;
  const tiles = d.kind === "outpost" ? outpostTiles(d.o, d.seed, outpostOrigin(d.o)) : sceneOf(d.layout, d.seed).tiles;
  const faces: ColoredFace[] = tiles.flatMap((t) => t.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): Vec3 => [x + t.x + 0.5, y + t.y + 0.5, z]) })));
  if (faces.some((f) => f.pts.every((p) => Math.abs(p[2]) < 0.05))) return faces;
  const [mx, my] = step.origin, ground = d.kind === "outpost" ? d.o.ground : d.layout.ground;
  const color = [1, 3, 5].map((i) => parseInt(GROUND.slice(i, i + 2), 16) / 255) as Vec3;
  const quads = ground.map(([x, y]): ColoredFace => {
    const u = x - mx, v = y - my;
    return { pts: [[u, v, -0.03], [u + 1, v, -0.03], [u + 1, v + 1, -0.03], [u, v + 1, -0.03]], color };
  });
  return [...quads, ...faces];
}

/** The frame of the faces: the picture is `k` times the tiles, its bounds on screen. */
export function frameOf(faces: readonly ColoredFace[]): Frame {
  const bounds = (k: number) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const f of faces) {
      for (const p of f.pts) {
        const [x, y] = projectModel([p[0] * k, p[1] * k, p[2] * k], 0);
        x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
      }
    }
    return { x0, x1, y0, y1 };
  };
  const wide = bounds(1);
  const k = Math.min(1, (MAX_WIDTH - 2 * PAD) / Math.max(1, wide.x1 - wide.x0));
  const b = k === 1 ? wide : bounds(k);
  return { k, x0: b.x0, y0: b.y0, w: Math.ceil(b.x1 - b.x0) + 2 * PAD, h: Math.ceil(b.y1 - b.y0) + 2 * PAD };
}

/** The picture point of a point on the ground, in tiles from the middle. */
export function screenOf(f: Frame, [x, y]: readonly [number, number]): [number, number] {
  const [sx, sy] = projectModel([x * f.k, y * f.k, 0], 0);
  return [sx - f.x0 + PAD, sy - f.y0 + PAD];
}

/** The tile (from the middle) on the ground under a picture point: the inverse of projectModel at height 0. */
export function tileAt(f: Frame, px: number, py: number): [number, number] {
  const sx = px - PAD + f.x0, sy = py - PAD + f.y0;
  const u = (sx - TILE_ISO.anchorX) / TILE_ISO.stepX, v = (TILE_ISO.anchorY - sy) / TILE_ISO.stepY;
  const mx = (u + v) / 2, my = (v - u) / 2;
  return [Math.floor((mx - 0.5) / f.k), Math.floor((my - 0.5) / f.k)];
}

/** The picture of the faces in their frame. */
export function renderFaces(faces: readonly ColoredFace[], f: Frame): Raster {
  const scaled = faces.map((face) => ({ pts: face.pts.map(([x, y, z]): Vec3 => [x * f.k, y * f.k, z * f.k]), color: face.color }));
  const mesh = facesToMesh(scaled.map((s) => ({ pts: s.pts, role: "" })), (_s, i) => scaled[i].color);
  return renderMesh(mesh, { supersample: 2 }, { w: f.w, h: f.h, dx: PAD - f.x0, dy: PAD - f.y0 });
}
