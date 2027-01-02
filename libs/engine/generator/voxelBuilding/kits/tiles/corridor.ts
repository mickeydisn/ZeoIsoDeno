/**
 * The corridor kit (the tunnels between the houses): low panelled walls on the
 * outside sides, a door on a door side, open on the inside sides, a flat slab
 * over the tile.
 */
import { pick, sub, subRng } from "../../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter } from "../../model/edges.ts";
import { box, turnPrim, WALL_DEFAULTS, wallAlongN, wallParams } from "../../model/parts.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { roofPrims } from "./house.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";

export const CORRIDOR_DEFAULTS: ParamTree = {
  storeys: 0.62,
  floor: 0.03,
  wall: { ...WALL_DEFAULTS, thick: 0.14, base: 0.08, bandAt: 0.1, band: 0.05, panels: 1, windows: 0.4, winW: 0.3, winH: 0.16, winAt: 0.36, doorW: 0.3, doorH: 0.46, details: 0.3 },
  roof: { kind: "flat", base: 0.12, band: 0.04, pitch: 0.9, cap: 0.45, eave: 0.03, rim: 0.025, radius: 0.5, segments: 4, panels: "plain", parapet: 0 },
  shade: { faceJitter: 0.03, heightAO: 0.15 },
};

export const corridor: BuildingArchetype = {
  id: "corridor",
  label: "Corridor: low walls on the outside sides, open inside, a flat slab on top",
  defaults: CORRIDOR_DEFAULTS,
  palette: {
    wall: "#cdd4de", base: "#555c68", band: "#e99a22", trim: "#a3acb9", post: "#bcc4cf", pipe: "#8f99a7",
    glass: "#2a3647", lit: "#ffc766", door: "#727d8c", roof: "#c2cad5", roofBase: "#b3bcc8", floor: "#7f8692", panel: "#2a3350",
  },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const out: Primitive[] = [];
    const height = Math.max(0.1, ctx.storeys ?? pick(params.storeys, subRng(ctx.seed, "storeys"), 0.6));
    const w = wallParams(sub(params, "wall"), subRng(ctx.seed, "wall"));
    const floor = pick(params.floor, subRng(ctx.seed, "floor"), 0.03);
    if (floor > 0) out.push(box("floor", 0, 0, 0, 1, 1, floor));
    for (let s = 0; s < 4; s++) {
      if (!isOuter(shape.sides[s])) continue;
      for (const p of wallAlongN(w, height, shape.sides[s] === "door", subRng(ctx.seed, `windows${s}`))) out.push(turnPrim(p, s));
    }
    out.push(...roofPrims(sub(params, "roof"), shape, height, ctx.seed, w.relief));
    return out;
  },
};
