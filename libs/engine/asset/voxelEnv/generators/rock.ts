/**
 * Rocks: cut convex polyhedra. A block is a prism of `sides` faces (radius
 * jittered per side, narrower at the top by `taper`), then K bevel cuts
 * across its top edges (and its foot edges with `under`): few cuts give the
 * sharp columns of the old assets, many give round pebbles. A rock is a
 * cluster of such blocks around a main one, plus an optional block on top.
 *
 * Units: tiles (x, y), levels (z). Each part draws from its own seed.
 */
import { pick, pickInt, sub, subRng } from "../params.ts";
import type { Archetype } from "../archetypes.ts";
import type { HullPrim, ParamTree, Primitive, Vec3 } from "../types.ts";

const DEG = Math.PI / 180;
const GOLDEN = 137.5 * DEG;
const str = (v: unknown, fallback: string): string => (typeof v === "string" ? v : fallback);

/** The shape options of a block, drawn once per rock (all its blocks look alike). */
interface BlockShape {
  sides: number;
  taper: number;
  jitter: number;
  stretch: number;
  cuts: number;
  bevel: number;
  tilt: number;
  under: number;
}

function blockShape(p: ParamTree, rng: () => number): BlockShape {
  return {
    sides: Math.max(3, pickInt(p.sides, rng, 6)),
    taper: pick(p.taper, rng, 0.25),
    jitter: pick(p.jitter, rng, 0.15),
    stretch: pick(p.stretch, rng, 1),
    cuts: pickInt(p.cuts, rng, 2),
    bevel: pick(p.bevel, rng, 0.25),
    tilt: pick(p.tilt, rng, 50) * DEG,
    under: pick(p.under, rng, 0),
  };
}

/**
 * The planes of one block of radius r and height h, standing on z = 0,
 * centred on 0 (placed later): sides, top, bottom, bevel cuts.
 */
export function blockPlanes(r: number, h: number, s: BlockShape, rng: () => number): HullPrim["planes"] {
  const planes: HullPrim["planes"] = [[0, 0, -1, 0], [0, 0, 1, h]];
  const slope = (r * s.taper) / Math.max(h, 1e-6), phase = rng() * 2 * Math.PI;
  for (let i = 0; i < s.sides; i++) {
    const a = phase + ((i + (rng() - 0.5) * 0.5) * 2 * Math.PI) / s.sides;
    // Through (d cos a, d sin a, 0), leaning in by `slope` per level.
    const d = r * (1 + s.jitter * (rng() * 2 - 1));
    planes.push([Math.cos(a), Math.sin(a), slope, d]);
  }
  const rTop = r * (1 - s.taper), size = Math.min(r, h);
  const cut = (up: boolean, amount: number) => {
    const b = rng() * 2 * Math.PI, t = s.tilt * (0.8 + 0.4 * rng());
    const n: Vec3 = [Math.cos(b) * Math.sin(t), Math.sin(b) * Math.sin(t), (up ? 1 : -1) * Math.cos(t)];
    // The plane touching the block's top (or foot) rim in that direction, moved in by `amount`.
    const support = up ? rTop * Math.sin(t) + h * Math.cos(t) : r * Math.sin(t);
    planes.push([n[0], n[1], n[2], support - amount * size * (0.7 + 0.6 * rng())]);
  };
  for (let k = 0; k < s.cuts; k++) cut(true, s.bevel);
  if (s.under > 0) for (let k = 0; k < Math.max(2, Math.round(s.cuts / 2)); k++) cut(false, s.under);
  return planes;
}

/** One placed block: centre (x, y), sunk `sink` levels, turned and stretched. */
function block(r: number, h: number, at: Vec3, s: BlockShape, rng: () => number, role: string, sink: number): Primitive {
  return {
    shape: "hull",
    planes: blockPlanes(r, h, s, rng),
    role,
    pos: [at[0], at[1], at[2] - sink * h],
    rot: [0, 0, rng() * Math.PI],
    scale: [1, s.stretch, 1],
  };
}

export const rock: Archetype = {
  id: "rock",
  label: "Rock: cut prisms, alone or in a cluster",
  defaults: {
    height: [0.5, 0.6],
    radius: [0.25, 0.3],
    block: { sides: 6, taper: 0.25, jitter: 0.15, stretch: 1, cuts: 2, bevel: 0.25, tilt: 50, under: 0, sink: 0.05 },
    cluster: { count: 0, spread: 0.8, shrink: 0.6, lower: 0.55, vary: 0.25 },
    top: { count: 0, size: 0.45, height: 0.5 },
    ore: { count: 0, size: 0.4 },
    crown: { role: "rock" },
    shade: { faceJitter: 0.05, heightAO: 0.15 },
  },
  palette: { rock: "#cafdff", rockDark: "#9cc8d0", ore: "#c8733a" },
  generate(params, seed) {
    const role = str(sub(params, "crown").role, "rock");
    const rng = subRng(seed, "size");
    const H = pick(params.height, rng, 0.55), R = pick(params.radius, rng, 0.28);
    const bp = sub(params, "block");
    const shape = blockShape(bp, subRng(seed, "block-shape"));
    const sink = pick(bp.sink, rng, 0.05);
    const brng = subRng(seed, "blocks");
    const prims: Primitive[] = [block(R, H, [0, 0, 0], shape, brng, role, sink)];

    // The cluster: smaller, lower blocks around the main one.
    const c = sub(params, "cluster"), crng = subRng(seed, "cluster");
    const n = pickInt(c.count, crng, 0), az0 = crng() * 2 * Math.PI;
    const spread = pick(c.spread, crng, 0.8), shrink = pick(c.shrink, crng, 0.6), lower = pick(c.lower, crng, 0.55), vary = pick(c.vary, crng, 0.25);
    for (let i = 0; i < n; i++) {
      const k = 1 + vary * (crng() * 2 - 1);
      const r = R * shrink * k, h = H * lower * (1 + vary * (crng() * 2 - 1)) * (1 - (0.4 * i) / Math.max(1, n));
      const az = az0 + i * GOLDEN, d = (R + r) * spread;
      prims.push(block(r, Math.max(0.04, h), [Math.cos(az) * d, Math.sin(az) * d, 0], shape, brng, role, sink));
    }

    // A smaller block standing on the main one.
    const t = sub(params, "top"), trng = subRng(seed, "top");
    const nt = pickInt(t.count, trng, 0);
    for (let i = 0; i < nt; i++) {
      const r = R * pick(t.size, trng, 0.45), h = H * pick(t.height, trng, 0.5), off = (R - r) * 0.5 * trng(), az = trng() * 2 * Math.PI;
      prims.push(block(r, h, [Math.cos(az) * off, Math.sin(az) * off, H * (1 - sink) - h * 0.15], { ...shape, under: 0 }, trng, role, 0));
    }

    // Lumps of ore stuck in the rock, on its sides and its top.
    const o = sub(params, "ore"), org = subRng(seed, "ore"), no = pickInt(o.count, org, 0), oz = org() * 2 * Math.PI;
    for (let i = 0; i < no; i++) {
      const r = R * pick(o.size, org, 0.4) * (0.8 + 0.4 * org()), az = oz + i * GOLDEN, up = (i + 0.5) / no;
      const d = R * (1.15 - 0.75 * up);
      prims.push(block(r, r * 1.5, [Math.cos(az) * d, Math.sin(az) * d, H * up * 0.92], { ...shape, sides: 5, under: 0 }, org, "ore", 0.1));
    }
    return prims;
  },
};

export const ROCK_ARCHETYPES: Archetype[] = [rock];
