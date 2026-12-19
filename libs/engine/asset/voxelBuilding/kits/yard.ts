/**
 * The yard kit (the ground between the house and the fence, the paths): an
 * optional slab, then a few things set apart (Poisson-disk): simple props
 * (`barrel`, `crate`, `tank`) and any Voxel Environment model (`env:<model>`:
 * trees, crops, rocks), so the yards reuse the environment's assets.
 */
import { scatter } from "../../voxelEnv/generators/plant.ts";
import { modelPrims } from "../../voxelEnv/generate.ts";
import { pick, pickInt, subRng } from "../../voxelEnv/params.ts";
import type { Primitive } from "../../voxelEnv/types.ts";
import { box } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";

export const YARD_DEFAULTS: ParamTree = {
  plate: 0,
  items: "barrel,crate",
  count: [0, 2],
  empty: 0.3,
  scale: [0.8, 1.1],
  spread: 0.28,
  gap: 0.26,
  shade: { faceJitter: 0.04, heightAO: 0.2 },
};

/** The item names of a kit's `items` ("barrel, crate, env:pine_round"). */
export const yardItems = (params: ParamTree): string[] =>
  String(params.items ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** The Voxel Environment models a yard kit cites. */
export const yardEnvModels = (params: ParamTree): string[] =>
  yardItems(params).filter((s) => s.startsWith("env:")).map((s) => s.slice(4));

/** `prims` scaled by `k`, turned `a` radians about z, moved to (x, y). */
function moved(prims: Primitive[], k: number, a: number, x: number, y: number): Primitive[] {
  const c = Math.cos(a), s = Math.sin(a);
  return prims.map((p) => {
    const [px, py, pz] = p.pos ?? [0, 0, 0];
    const sc = p.scale ?? [1, 1, 1], rot = p.rot ?? [0, 0, 0];
    return {
      ...p,
      pos: [x + k * (px * c - py * s), y + k * (px * s + py * c), k * pz],
      scale: [sc[0] * k, sc[1] * k, sc[2] * k],
      rot: [rot[0], rot[1], rot[2] + a],
    };
  });
}

/** A simple prop at the origin. */
function prop(name: string): Primitive[] {
  switch (name) {
    case "barrel":
      return [
        { shape: "frustum", r0: 0.09, r1: 0.09, h: 0.26, sides: 8, role: "metal" },
        { shape: "frustum", r0: 0.095, r1: 0.095, h: 0.03, sides: 8, role: "band", pos: [0, 0, 0.07] },
        { shape: "frustum", r0: 0.095, r1: 0.095, h: 0.03, sides: 8, role: "band", pos: [0, 0, 0.18] },
      ];
    case "crate":
      return [
        { shape: "box", size: [0.26, 0.26, 0.24], role: "crate" },
        { shape: "box", size: [0.27, 0.27, 0.04], role: "trim", pos: [0, 0, 0.2] },
        { shape: "box", size: [0.27, 0.27, 0.04], role: "trim" },
      ];
    case "tank":
      return [
        { shape: "frustum", r0: 0.16, r1: 0.16, h: 0.38, sides: 10, role: "metal" },
        { shape: "frustum", r0: 0.16, r1: 0.05, h: 0.08, sides: 10, role: "trim", pos: [0, 0, 0.38] },
        { shape: "frustum", r0: 0.165, r1: 0.165, h: 0.04, sides: 10, role: "band", pos: [0, 0, 0.12] },
      ];
    default:
      return [];
  }
}

export const yard: BuildingArchetype = {
  id: "yard",
  label: "Yard: a slab and props or Voxel Environment models (env:<model>) set apart",
  defaults: YARD_DEFAULTS,
  palette: { plate: "#9aa1ab", metal: "#bfc7d1", band: "#f2a52c", crate: "#c9a46a", trim: "#8f7350" },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const out: Primitive[] = [];
    const rng = subRng(ctx.seed, "yard");
    const plate = pick(params.plate, rng, 0);
    if (plate > 0) out.push(box("plate", 0, 0, 0, 0.98, 0.98, plate));
    const items = yardItems(params);
    if (!items.length || rng() < pick(params.empty, rng, 0.3)) return out;
    const n = pickInt(params.count, rng, 1);
    const spots = scatter(n, pick(params.spread, rng, 0.28), pick(params.gap, rng, 0.26), rng);
    spots.forEach(([x, y], i) => {
      const name = items[Math.floor(rng() * items.length)];
      const k = pick(params.scale, rng, 1), a = rng() * Math.PI * 2;
      if (name.startsWith("env:")) {
        const model = name.slice(4), conf = ctx.envModels[model];
        if (!conf) return;
        const prims = modelPrims(conf, ctx.seed * 31 + i).map((p) => ({ ...p, role: `env.${model}.${p.role}` }));
        out.push(...moved(prims, k, a, x, y));
      } else out.push(...moved(prop(name), k, a, x, y + 0));
    });
    return out;
  },
};
