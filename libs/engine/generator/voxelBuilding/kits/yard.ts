/**
 * The yard kit (the ground between the house and the fence, the paths): an
 * optional slab, then a few things set apart (Poisson-disk): simple props
 * (`barrel`, `crate`, `tank`, and the camp's `campfire`, `workbench`, `woodpile`,
 * `slab`, `rack`, `sticks`, `bones`) and any Voxel Environment model (`env:<model>`:
 * trees, crops, rocks), so the yards reuse the environment's assets.
 */
import { scatter } from "../../../asset/voxelEnv/generators/plant.ts";
import { modelPrims } from "../../../asset/voxelEnv/generate.ts";
import { pick, pickInt, subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { box } from "../parts.ts";
import { bentStick } from "./hut.ts";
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
    case "campfire": {
      const out: Primitive[] = [{ shape: "frustum", r0: 0.12, r1: 0.1, h: 0.015, sides: 8, role: "ash" }];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const k = 0.034 + 0.005 * (i % 3);
        out.push({ shape: "blob", detail: 1, role: "stone", jitter: 0.12, seed: i + 1, pos: [0.15 * Math.cos(a), 0.15 * Math.sin(a), k * 0.6], rot: [0, 0, a], scale: [k, k * 1.25, k * 0.85] });
      }
      // logs leaning on each other, the flames between them
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        out.push({ shape: "frustum", r0: 0.02, r1: 0.016, h: 0.17, sides: 5, role: "log", pos: [0.09 * Math.cos(a), 0.09 * Math.sin(a), 0.01], rot: [0, -0.6, a] });
      }
      out.push({ shape: "frustum", r0: 0.06, r1: 0.004, h: 0.2, sides: 5, role: "fire", pos: [0, 0, 0.03] });
      out.push({ shape: "frustum", r0: 0.035, r1: 0.003, h: 0.13, sides: 4, role: "flame", pos: [0.035, 0.02, 0.03], rot: [0.1, 0.15, 0.5] });
      return out;
    }
    case "workbench": {
      const out: Primitive[] = [box("log", 0, 0, 0.2, 0.44, 0.24, 0.035)];
      for (const [x, y] of [[-0.18, -0.08], [0.18, -0.08], [-0.18, 0.08], [0.18, 0.08]]) out.push(box("trim", x, y, 0, 0.04, 0.04, 0.2));
      // on the table: a block of wood, a stone tool with its handle, a bowl
      out.push(box("crate", -0.12, 0.03, 0.235, 0.09, 0.07, 0.05));
      out.push(box("trim", 0.05, -0.02, 0.235, 0.16, 0.018, 0.018), box("stone", 0.13, -0.02, 0.23, 0.035, 0.07, 0.035));
      out.push({ shape: "frustum", r0: 0.02, r1: 0.035, h: 0.03, sides: 7, role: "crate", pos: [0.0, 0.08, 0.235] });
      return out;
    }
    case "woodpile": {
      const out: Primitive[] = [];
      const r = 0.036, len = 0.34;
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 4 - row; i++) {
          const x = (i - (3 - row) / 2) * 2 * r, z = r + row * r * 1.75;
          out.push({ shape: "frustum", r0: r, r1: r, h: len, sides: 6, role: "log", pos: [x, len / 2, z], rot: [Math.PI / 2, 0, 0] });
          out.push({ shape: "frustum", r0: r * 0.72, r1: r * 0.72, h: len + 0.008, sides: 6, role: "crate", pos: [x, len / 2 + 0.004, z], rot: [Math.PI / 2, 0, 0] });
        }
      }
      return out;
    }
    // a flat stone to work on: flints, a hammer stone, a bone
    case "slab":
      return [
        { shape: "blob", detail: 1, role: "stone", jitter: 0.08, seed: 3, scale: [0.24, 0.17, 0.085], pos: [0, 0, 0.072] },
        { shape: "blob", detail: 0, role: "ash", jitter: 0.25, seed: 5, scale: [0.035, 0.022, 0.018], pos: [-0.08, 0.03, 0.145] },
        { shape: "blob", detail: 0, role: "ash", jitter: 0.25, seed: 7, scale: [0.028, 0.02, 0.016], pos: [-0.02, -0.06, 0.142] },
        { shape: "blob", detail: 0, role: "log", jitter: 0.12, seed: 9, scale: [0.035, 0.035, 0.03], pos: [0.08, 0.04, 0.145] },
        { shape: "frustum", r0: 0.012, r1: 0.009, h: 0.13, sides: 5, role: "bone", pos: [0.02, -0.02, 0.145], rot: [0, Math.PI / 2, 0.5] },
      ];
    // a hide stretched to dry between crossed poles
    case "rack": {
      const out: Primitive[] = [];
      for (const s of [-1, 1]) for (const t of [-1, 1]) out.push(...bentStick([s * 0.23, t * 0.09, 0.008], [s * 0.225, 0, 0.24], [s * 0.22, -t * 0.03, 0.46], 0.014, 0.01, "log", 2));
      out.push({ shape: "frustum", r0: 0.013, r1: 0.011, h: 0.56, sides: 5, role: "log", pos: [-0.28, 0, 0.42], rot: [0, Math.PI / 2, 0] });
      out.push({ shape: "hull", role: "hide", planes: [[0, 1, 0, 0.008], [0, -1, 0, 0.008], [0, 0, 1, 0.41], [0, 0, -1, -0.1], [1, 0, 0.25, 0.23], [-1, 0, 0.25, 0.23], [1, 0, -0.8, 0.07], [-1, 0, -0.8, 0.07]] });
      return out;
    }
    case "sticks":
      return [[-0.05, 0.02, 0.2], [0.03, 0.05, -0.15], [-0.02, -0.05, 0.05], [0.05, -0.02, 0.35], [0, 0.01, -0.3], [0.01, 0.03, 0.12]].map(([x, y, a], i) => (
        { shape: "frustum" as const, r0: 0.02, r1: 0.011, h: 0.36 + 0.03 * (i % 3), sides: 5, role: "log", pos: [x - 0.18 * Math.cos(a), y - 0.18 * Math.sin(a), 0.022 + 0.022 * i] as [number, number, number], rot: [0, Math.PI / 2, a] as [number, number, number] }
      ));
    // ribs standing in the ground and a skull
    case "bones": {
      const out: Primitive[] = [];
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) out.push(...bentStick([-0.15 + i * 0.1, s * 0.1, 0.006], [-0.15 + i * 0.1, s * 0.15, 0.16], [-0.14 + i * 0.1, s * 0.02, 0.24 - 0.025 * i], 0.013, 0.006, "bone", 4));
      out.push({ shape: "blob", detail: 0, role: "bone", jitter: 0.1, seed: 2, scale: [0.075, 0.055, 0.055], pos: [0.25, 0, 0.055] });
      return out;
    }
    default:
      return [];
  }
}

export const yard: BuildingArchetype = {
  id: "yard",
  label: "Yard: a slab and props or Voxel Environment models (env:<model>) set apart",
  defaults: YARD_DEFAULTS,
  palette: { plate: "#9aa1ab", metal: "#bfc7d1", band: "#f2a52c", crate: "#c9a46a", trim: "#8f7350", log: "#7a5636", stone: "#8a857a", ash: "#3a3430", fire: "#ff8a2a", flame: "#ffd76a", hide: "#a37a52", bone: "#e6dcc3" },
  materials: { log: "bark", stone: "rock", ash: "rock", fire: "fire", flame: "fire", hide: "hide", bone: "bone", crate: "wood", trim: "wood" },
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
