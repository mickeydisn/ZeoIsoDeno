/**
 * Last dressing of the iso sheets, after what rises has risen: the little offices of the works become real
 * houses (a door of a person and a third), the blank buildings get a door, the smallest things grow. Pure.
 */
import { box } from "../../kits/drawing/hameauOutils.ts";
import type { ColoredFace, Vec3 } from "../../types.ts";
import { house, shedDress } from "./sheds.ts";
import { door, facing, gable, painted, pane, shift, TALL_DOOR } from "./shapes.ts";

/** Their office is a small box: drawn anew as a house, on the same place. */
export const COTTAGES: Record<string, string> = {
  port: "#8d8270", boussolier: "#8a5a32", cartographe: "#b9ad95", poulieur: "#8a5a32", fromagerie: "#cabfa6", caisserie: "#a9745c",
};

/** A door put on a blank wall: [x, y] on the wall that looks -y, its foot and its height. */
export const DOORS: Record<string, [number, number, number, number]> = {
  immeuble: [0.5, -0.16, 0, TALL_DOOR], entrepot_tri: [0.6, -0.36, 0, 0.98], phare: [1, 0.3, 0.47, 0.95],
};

/** A porter's lodge for the works that have no wall to take a door: its middle. */
export const LODGES: Record<string, [number, number]> = { centre_calcul: [0.05, 2.05], atelier_dynamos: [0.05, 2.05] };

/** Drawn too small to read beside a person: wider by the first, taller by the second. */
const GROWN: Record<string, [number, number]> = { caleche: [1.45, 1.45], fabrique_encre: [1.1, 1.3] };

/** A house in front view from -x and -y, its middle at (0, 0), its wall `wall`. */
const home = (w: number, d: number, wall: string): ColoredFace[] =>
  facing(
    painted([
      box("stoneDark", w + 0.06, d + 0.06, 0.1, 0, 0, 0),
      box("wall", w, d, 1.42, 0, 0, 0),
      ...gable(0, 0, 1.42, w, d + 0.14, 0.5, "slate", "wall"),
      box("brickDark", 0.16, 0.16, 0.5, w * 0.28, 0, 1.6),
      ...door("y", -w * 0.2, d / 2, 0.04),
      ...pane("y", w * 0.25, d / 2, 0.56),
      ...pane("x", 0, w / 2, 0.56),
    ], { wall }),
    0,
  );

function cottage(id: string, faces: ColoredFace[]): ColoredFace[] {
  const b = house(faces);
  if (!b) return faces;
  const [x0, y0] = b.min, [x1, y1] = b.max;
  const inside = new Map<number, boolean>();
  // what stands in the old box, its roof with it, goes away
  for (const f of faces) {
    if (f.solid === undefined) continue;
    const own = f.pts.every((p) => p[0] >= x0 - 0.15 && p[0] <= x1 + 0.15 && p[1] >= y0 - 0.15 && p[1] <= y1 + 0.2);
    inside.set(f.solid, (inside.get(f.solid) ?? true) && own);
  }
  const mid = [(x0 + x1) / 2, (y0 + y1) / 2], made = home(Math.max(1.2, x1 - x0), Math.max(0.8, y1 - y0), COTTAGES[id]);
  return [...faces.filter((f) => f.solid === undefined || !inside.get(f.solid)), ...shift(made, (p) => [p[0] + mid[0], p[1] + mid[1], p[2]])];
}

/** `faces` of model `id`, finished. */
export function finished(id: string, faces: ColoredFace[]): ColoredFace[] {
  if (COTTAGES[id]) return cottage(id, faces);
  const grown = GROWN[id];
  if (grown) {
    const [k, tall] = grown;
    // both are 2 x 2: their middle is tile (0.5, 0.5)
    return shift(faces, (p) => [0.5 + (p[0] - 0.5) * k, 0.5 + (p[1] - 0.5) * k, p[2] * tall]);
  }
  const at = DOORS[id], lodge = LODGES[id];
  if (at) {
    const [x, y, z, high] = at;
    return [...faces, ...facing(painted(door("y", -x, -y, z, high)), 0)];
  }
  if (lodge) {
    // mirrored across the diagonal, so that its door looks -x, out of the machines
    const made = home(0.9, 0.7, "#9aa0a6").map((f) => ({ ...f, pts: f.pts.map((p) => [p[1] + lodge[0], p[0] + lodge[1], p[2]] as Vec3).reverse() }));
    return [...faces, ...made];
  }
  return [...faces, ...shedDress(id, faces)];
}
