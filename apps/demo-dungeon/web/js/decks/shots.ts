/** The picture of a dealt piece on its card: one whole of it, from the very drawings of the arena, seen as in the game. Pure. */
import { projectModel, renderMesh } from "@iso-engine/asset/voxelEnv/render.ts";
import { facesToMesh } from "@iso-engine/asset/voxelEnv/stylize.ts";
import { quarterGraph } from "@iso-engine/generator/building/grow/quarters/siteGraph.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { ColoredFace } from "@iso-engine/generator/voxelBuilding/types.ts";
import { kindCells } from "../../../../../libs/web/gameUi/pictures/growPictures.ts";
import type { Drawings } from "../fire/stage.ts";
import { isPlace, placeCells } from "./places.ts";

export interface Shot { w: number; h: number; data: Uint8ClampedArray<ArrayBuffer> }
type V = [number, number, number];
function graphCells(quarter: string, target: string) {
  const { names, cells } = kindCells({ ...quarterGraph(quarter), id: quarter } as unknown as BuildingConfig, target);
  return cells.map(([x, y, n, turn]) => ({ x, y, name: names[n], turn }));
}
/** `size`: px of its longest side. Null: no tile of it stands alone. */
export function shotOf(quarter: string, target: string, draw: Drawings, size: number): Shot | null {
  const cells = isPlace(quarter) ? placeCells(quarter, target) : graphCells(quarter, target);
  const faces: ColoredFace[] = cells.flatMap(({ x, y, name, turn }) => draw.faces(name, turn).seen.map((f) => ({ color: f.color, pts: f.pts.map(([a, b, c]): V => [a + x, b + y, c]) })));
  if (!faces.length) return null;
  const box = (all: ColoredFace[]) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const f of all) for (const p of f.pts) { const [x, y] = projectModel(p, 0); x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y); }
    return { x0, y0, w: x1 - x0, h: y1 - y0 };
  };
  const whole = box(faces), k = (size - 8) / Math.max(whole.w, whole.h), scaled = faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): V => [x * k, y * k, z * k]) })), { x0, y0, w, h } = box(scaled);
  const r = renderMesh(facesToMesh(scaled.map((f) => ({ pts: f.pts, role: "" })), (_f, i) => scaled[i].color), { supersample: 2 }, { w: Math.ceil(w) + 8, h: Math.ceil(h) + 8, dx: 4 - x0, dy: 4 - y0 });
  return { w: r.width, h: r.height, data: new Uint8ClampedArray(r.data) };
}
