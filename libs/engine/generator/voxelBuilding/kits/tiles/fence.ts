/**
 * The fence kit: a fence on each outside side (a gap on a door side): a low
 * plinth with its band, posts at the ends and every `every` tiles, and the
 * filling: `rails`, `panel` (solid, with a band), `mesh` (a grid) or `bars`. With `ground`, the tile is laid under it
 * (the role `ground`): a fence round a yard of laid earth leaves no gap.
 */
import { pick, pickInt, sub, subRng } from "../../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter } from "../../model/edges.ts";
import { box, turnPrim } from "../../model/parts.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";

export const FENCE_DEFAULTS: ParamTree = {
  kind: "rails",
  height: 0.42,
  inset: 0.06,
  thick: 0.05,
  post: { w: 0.07, every: 0.5, over: 0.03 },
  base: { h: 0.08, band: 0.035 },
  fill: { count: 3, h: 0.025, gap: 0.11 },
  gate: 0.4,
  ground: false,
  shade: { faceJitter: 0.03, heightAO: 0.15 },
};

/** The fence along the N side (x from -0.5 to 0.5), with a gap of `gate` tiles in the middle when `door`. */
export function fenceAlongN(p: ParamTree, door: boolean, rng: () => number): Primitive[] {
  const out: Primitive[] = [];
  const kind = typeof p.kind === "string" ? p.kind : "rails";
  const H = Math.max(0.05, pick(p.height, rng, 0.42)), t = pick(p.thick, rng, 0.05);
  const y = -0.5 + Math.max(0, pick(p.inset, rng, 0.06)) + t / 2;
  const post = sub(p, "post"), base = sub(p, "base"), fill = sub(p, "fill");
  const pw = pick(post.w, rng, 0.07), every = Math.max(0.1, pick(post.every, rng, 0.5)), over = pick(post.over, rng, 0.03);
  const bh = pick(base.h, rng, 0.08), band = pick(base.band, rng, 0.035);
  const n = Math.max(1, pickInt(fill.count, rng, 3)), fh = pick(fill.h, rng, 0.025), fgap = pick(fill.gap, rng, 0.11);
  const gate = door ? Math.min(0.8, pick(p.gate, rng, 0.4)) : 0;
  // The runs of fence: the whole side, or the two sides of the gate.
  const runs: [number, number][] = gate > 0 ? [[-0.5, -gate / 2], [gate / 2, 0.5]] : [[-0.5, 0.5]];
  for (const [a, b] of runs) {
    const len = b - a, mid = (a + b) / 2;
    if (len <= 0.02) continue;
    if (bh > 0) out.push(box("base", mid, y, 0, len, t + 0.02, bh));
    if (band > 0 && bh > 0) out.push(box("band", mid, y, bh * 0.35, len, t + 0.03, Math.min(band, bh * 0.6)));
    // Posts: both ends, then every `every` tiles.
    const count = Math.max(1, Math.round(len / every));
    for (let i = 0; i <= count; i++) {
      const x = a + (len * i) / count;
      const cx = Math.max(a + pw / 2, Math.min(b - pw / 2, x));
      out.push(box("post", cx, y, 0, pw, t + 0.03, H + over));
    }
    const z0 = bh, z1 = H;
    if (kind === "panel") {
      out.push(box("panel", mid, y, z0, len, t * 0.8, z1 - z0));
      out.push(box("band", mid, y, z0 + (z1 - z0) * 0.45, len, t * 0.8 + 0.01, Math.min(0.06, (z1 - z0) * 0.25)));
    } else if (kind === "mesh") {
      out.push(box("frame", mid, y, z1 - 0.025, len, t, 0.025));
      const cols = Math.max(2, Math.round(len / fgap));
      for (let i = 1; i < cols; i++) out.push(box("rail", a + (len * i) / cols, y, z0, 0.012, t * 0.5, z1 - z0));
      const rows = Math.max(2, Math.round((z1 - z0) / fgap));
      for (let j = 1; j < rows; j++) out.push(box("rail", mid, y, z0 + ((z1 - z0) * j) / rows, len, t * 0.5, 0.012));
    } else if (kind === "bars") {
      out.push(box("frame", mid, y, z1 - 0.03, len, t, 0.03));
      const cols = Math.max(2, Math.round(len / fgap));
      for (let i = 1; i < cols; i++) out.push(box("rail", a + (len * i) / cols, y, z0, 0.025, t * 0.6, z1 - z0));
    } else {
      // rails: n bars, the top one at the top.
      for (let i = 0; i < n; i++) {
        const z = z0 + ((z1 - z0 - fh) * (i + 1)) / n;
        out.push(box("rail", mid, y, z, len, t * 0.6, fh));
      }
    }
  }
  return out;
}

export const fence: BuildingArchetype = {
  id: "fence",
  label: "Fence: posts, a plinth and rails, a panel, a mesh or bars on the outside sides",
  defaults: FENCE_DEFAULTS,
  palette: { base: "#555c68", band: "#e99a22", post: "#c6ced8", rail: "#a9b2be", panel: "#c3cbd5", frame: "#b5bec9" },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const out: Primitive[] = [];
    if (params.ground === true) out.push(box("ground", 0, 0, 0, 1, 1, 0.016));
    for (let s = 0; s < 4; s++) {
      if (!isOuter(shape.sides[s])) continue;
      // Every side draws the same numbers: a fence looks the same all around.
      for (const p of fenceAlongN(params, shape.sides[s] === "door", subRng(ctx.seed, "fence"))) out.push(turnPrim(p, s));
    }
    return out;
  },
};
