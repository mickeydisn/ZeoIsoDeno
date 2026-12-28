/**
 * The monuments that have a picture for each of their stages in the iso game (`stage_<model>_1`, `_2`...): the works as
 * they stand while that stage is built. Pure.
 */
import { hexColor, modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { KITS4_PALETTE, observatoryStage } from "../kits/kits4New.ts";
import { MONUMENTS, MONUMENTS_MATERIALS, MONUMENTS_PALETTE, monumentStage } from "../kits/monuments.ts";
import { PALETTE } from "../kits/researchTools.ts";
import type { ColoredFace, Vec3 } from "../types.ts";
import { STAGED_MODELS as VIADUCTS } from "./isoViaduct.ts";

interface Works {
  w: number;
  d: number;
  count: number;
  /** Stage `n` (from 1) while it is built, the origin in the middle. */
  draw(n: number): Primitive[];
}
const of = (kind: string): Works => ({ w: MONUMENTS[kind].w, d: MONUMENTS[kind].d, count: MONUMENTS[kind].stages.length, draw: (n) => monumentStage(kind, n, true) });

/** The building of the rules that shows a monument of its quarter. */
const DRAWN: Readonly<Record<string, Works>> = {
  grande_halle: of("hall"),
  beffroi: of("belfry"),
  observatoire: { w: 5, d: 5, count: 3, draw: observatoryStage },
  phare: of("lighthouse"),
  antenne: of("antenna"),
};
const COLORS: Readonly<Record<string, string>> = { ...PALETTE, ...KITS4_PALETTE, ...MONUMENTS_PALETTE };
const materialOf = (role: string): ColoredFace["material"] => MONUMENTS_MATERIALS[role] ?? (/^(marble|pave)/.test(role) ? "rock" : undefined);

/** How many stages have their picture, by model. */
export const STAGED: Readonly<Record<string, number>> = {
  ...Object.fromEntries(VIADUCTS.map((id) => [id, 3])),
  ...Object.fromEntries(Object.entries(DRAWN).map(([id, works]) => [id, works.count])),
};

/** Stage `n` of the building `id`, being built, in the map's frame, its footprint starting on tile (0, 0); null: it has none here. */
export function isoMonument(id: string, n: number): { faces: ColoredFace[]; w: number; h: number } | null {
  const works = DRAWN[id];
  if (!works) return null;
  const { w, d } = works, dx = (w - 1) / 2, dy = (d - 1) / 2;
  const faces = modelFaces(works.draw(n)).map((f) => {
    const role = f.role.split("^")[0];
    return { pts: f.pts.map((p): Vec3 => [p[0] + dx, p[1] + dy, p[2]]), color: hexColor(COLORS[role]), solid: f.solid, material: materialOf(role) } as ColoredFace;
  });
  return { faces, w, h: d };
}
