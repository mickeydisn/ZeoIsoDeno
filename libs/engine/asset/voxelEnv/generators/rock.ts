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
    crown: { role: "rock" },
    shade: { faceJitter: 0.05, heightAO: 0.15 },
  },
  palette: { rock: "#cafdff", rockDark: "#9cc8d0" },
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
    return prims;
  },
};

/**
 * A tile of ore on the ground: lumps lying side by side, half in the earth, in three tones. They stand on a
 * loose grid, pushed about and a little over the tile's edges, so a field of these tiles has no visible squares.
 */
export const ore: Archetype = {
  id: "ore",
  label: "Ore (lumps lying on the ground, one tile)",
  defaults: { count: 9, size: [0.09, 0.165], flat: 0.7, spread: 0.45, sink: 0.3, shade: { faceJitter: 0.06, heightAO: 0.1 } },
  palette: { ore: "#56687c", oreLight: "#8296aa", oreDark: "#39434f" },
  generate(params, seed) {
    const rng = subRng(seed, "ore"), sink = pick(params.sink, rng, 0.3), n = Math.max(1, pickInt(params.count, rng, 20)), spread = pick(params.spread, rng, 1.12);
    const side = Math.ceil(Math.sqrt(n)), step = spread / side, prims: Primitive[] = [];
    // the empty places of the grid are drawn too, so they fall anywhere
    const places = Array.from({ length: side * side }, (_, i) => ({ i, k: rng() })).sort((a, b) => a.k - b.k).slice(0, n);
    const shape: BlockShape = { sides: 5, taper: 0.45, jitter: 0.22, stretch: 1, cuts: 0, bevel: 0.2, tilt: 50, under: 0 };
    for (const { i } of places) {
      const r = pick(params.size, rng, 0.1), x = ((i % side) + 0.5 + (rng() - 0.5) * 0.8) * step - spread / 2;
      const y = (Math.floor(i / side) + 0.5 + (rng() - 0.5) * 0.8) * step - spread / 2, tone = rng();
      prims.push(block(r, r * 2 * pick(params.flat, rng, 0.75), [x, y, 0], { ...shape, stretch: 0.75 + 0.5 * rng() }, rng, tone < 0.18 ? "oreLight" : tone < 0.5 ? "oreDark" : "ore", Math.min(0.9, sink * (0.85 + 0.3 * rng()))));
    }
    return prims;
  },
};

export const ROCK_ARCHETYPES: Archetype[] = [rock, ore];
