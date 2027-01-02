/** One piece drawn alone, on the grid of its tiles with its footprint outlined: the pictures of the catalogues. Pure. */
import { projectModel, renderMesh } from "../../../asset/voxelEnv/render.ts";
import { facesToMesh } from "../../../asset/voxelEnv/stylize.ts";
import type { Raster } from "../../../raster/raster.ts";
import { tone } from "./dungeonScene.ts";
import type { ColoredFace } from "../types.ts";

type V = [number, number, number];

/**
 * `faces` in tiles from the corner of the footprint, `tiles` the ones it stands on, `soil` the colour of the ground
 * (#rrggbb); at most `width` by `height`, seen with `turns` quarter turns.
 */
export function framedPicture(faces: ColoredFace[], tiles: readonly (readonly [number, number])[], soil: string, width: number, height: number, turns = 0): Raster {
  const own = new Set(tiles.map((c) => c.join())), all: ColoredFace[] = [];
  const quad = (x0: number, y0: number, x1: number, y1: number, z: number, color: V): ColoredFace => ({ pts: [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], color });
  const around = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [dx, dy]));
  // one tile of margin, so that what overflows falls on something
  for (const id of new Set(tiles.flatMap(([x, y]) => around.map(([dx, dy]) => `${x + dx},${y + dy}`)))) {
    const [x, y] = id.split(",").map(Number), inside = own.has(id);
    all.push(quad(x, y, x + 1, y + 1, -0.06, tone(soil, inside ? 0.62 : 0.86)), quad(x + 0.03, y + 0.03, x + 0.97, y + 0.97, -0.05, tone(soil, inside ? 1 : 0.92)));
    if (!inside) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (own.has(`${x + dx},${y + dy}`)) continue;
      all.push(quad(x + (dx > 0 ? 0.93 : 0), y + (dy > 0 ? 0.93 : 0), x + (dx < 0 ? 0.07 : 1), y + (dy < 0 ? 0.07 : 1), -0.03, [0.13, 0.11, 0.1]));
    }
  }
  for (const f of faces) all.push(f);
  const box = (list: ColoredFace[]) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const f of list) for (const q of f.pts) {
      const [x, y] = projectModel(q, turns);
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    }
    return { x0, x1, y0, y1 };
  };
  const b = box(all), k = Math.min(3, (width - 12) / (b.x1 - b.x0), (height - 12) / (b.y1 - b.y0));
  const scaled = all.map((f) => ({ pts: f.pts.map(([a, b, c]): V => [a * k, b * k, c * k]), color: f.color })), s = box(scaled);
  const mesh = facesToMesh(scaled.map((f) => ({ pts: f.pts, role: "" })), (_f, i) => scaled[i].color);
  return renderMesh(mesh, { turns, supersample: 2 }, { w: Math.ceil(s.x1 - s.x0) + 12, h: Math.ceil(s.y1 - s.y0) + 12, dx: 6 - s.x0, dy: 6 - s.y0 });
}
