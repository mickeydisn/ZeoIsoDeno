/** The kits of the 3D as figures of the iso sheets: sheet px, a touch more colour. Pure. */
import { hexColor, modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { WORKS_PALETTE } from "../kits/worksPalette.ts";
import { PX_LEVEL, PX_TILE, type Poly } from "../../../asset/isoLife/solid.ts";

/** A little more saturated than the 3D, as the iso sheets are. */
export function vivid(c: Vec3): number {
  const grey = (c[0] + c[1] + c[2]) / 3;
  const [r, g, b] = c.map((v) => Math.round(Math.max(0, Math.min(1, grey + (v - grey) * 1.2)) * 255));
  return (r << 16) | (g << 8) | b;
}

/** A drawing of a kit (x across, y ahead) moved by `at`, facing +x. */
export function kit(prims: Primitive[], at: Vec3 = [0, 0, 0], turned = false): Poly[] {
  return modelFaces(prims).map((f) => ({
    pts: f.pts.map((p): Vec3 => {
      const s = turned ? -1 : 1, x = p[0] * s + at[0], y = p[1] * s + at[1];
      return [y * PX_TILE, -x * PX_TILE, (p[2] + at[2]) * PX_LEVEL];
    }),
    color: vivid(hexColor(WORKS_PALETTE[f.role] ?? "#ff00ff")),
  }));
}
