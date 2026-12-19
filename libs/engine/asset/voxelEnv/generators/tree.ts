/**
 * Trees: a recursive parametric skeleton (a simplified Weber-Penn: a trunk
 * in bent segments, one level of branches) and a crown per archetype set on
 * it: blobs (broadleaf), stacked tiers (pine), fronds (palm), cubes
 * (blocks), segments and arms (cactus).
 *
 * Units: tiles (x, y) and levels (z); a tile's diagonal on screen is 128 px,
 * a level 78 px. Each part draws from its own seed (`subRng(seed, "trunk")`):
 * changing the crown does not move the trunk.
 */
import { alignZ } from "../primitives.ts";
import { pick, pickInt, sub, subRng } from "../params.ts";
import type { Archetype } from "../archetypes.ts";
import type { ParamTree, Primitive, Vec3 } from "../types.ts";

const DEG = Math.PI / 180;
const GOLDEN = 137.5 * DEG;
const str = (v: unknown, fallback: string): string => (typeof v === "string" ? v : fallback);

/** A point on the trunk: where it is, which way it goes, how thick it is. */
interface TrunkPoint {
  at: Vec3;
  dir: Vec3;
  r: number;
}

// ---------- trunk ----------

/**
 * The trunk: `segments` frustums along a curve that leans `bend` tiles
 * (at the top) towards a random side, from radius `radius` to
 * `radius * (1 - taper)`. Returns its primitives and a sampler along it (0..1).
 */
function trunk(p: ParamTree, height: number, seed: number, role: string) {
  const rng = subRng(seed, "trunk");
  const radius = pick(p.radius, rng, 0.06), taper = pick(p.taper, rng, 0.4), bend = pick(p.bend, rng, 0);
  const sides = pickInt(p.sides, rng, 6), n = Math.max(1, pickInt(p.segments, rng, 2));
  const az = rng() * 2 * Math.PI, phase = rng() * Math.PI;
  const curve = (t: number): Vec3 => [Math.cos(az) * bend * t * t, Math.sin(az) * bend * t * t, height * t];
  const rad = (t: number) => radius * (1 - taper * t);
  const prims: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const a = curve(i / n), b = curve((i + 1) / n);
    const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d);
    // A little longer than the segment, so the joints are closed.
    prims.push({ shape: "frustum", r0: rad(i / n), r1: rad((i + 1) / n), h: l + (i < n - 1 ? rad((i + 1) / n) * 0.6 : 0), sides, phase, role, pos: a, rot: alignZ(d) });
  }
  const at = (t: number): TrunkPoint => {
    const a = curve(t), b = curve(Math.min(1, t + 0.01)), c = curve(Math.max(0, t - 0.01));
    return { at: a, dir: [b[0] - c[0], b[1] - c[1], b[2] - c[2]], r: rad(t) };
  };
  return { prims, at, top: curve(1) };
}

/** Roots: short frustums from the foot, outwards and down to the ground. */
function roots(p: ParamTree, base: number, seed: number, role: string): Primitive[] {
  const rng = subRng(seed, "roots");
  const n = pickInt(p.count, rng, 0), out: Primitive[] = [];
  const az0 = rng() * 2 * Math.PI;
  for (let i = 0; i < n; i++) {
    const az = az0 + (i * 2 * Math.PI) / n + (rng() - 0.5) * 0.6, len = pick(p.length, rng, 0.15);
    const start: Vec3 = [0, 0, pick(p.rise, rng, 0.12)];
    const end: Vec3 = [Math.cos(az) * len, Math.sin(az) * len, 0];
    const d: Vec3 = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
    out.push({ shape: "frustum", r0: base * 0.7, r1: base * 0.15, h: Math.hypot(...d), sides: 4, role, pos: start, rot: alignZ(d) });
  }
  return out;
}

// ---------- crown pieces ----------

/**
 * An egg (lathe) of horizontal radius `r` and height `h` standing on its
 * bottom, its widest ring at `belly` of its height, flat caps of `top` and
 * `bottom` times r.
 */
function egg(r: number, h: number, q: { sides: number; top: number; bottom: number; belly: number; phase: number; twist: number }, role: string, pos: Vec3): Primitive {
  const { top, bottom, belly } = q;
  return {
    shape: "lathe",
    profile: [
      [r * bottom, 0],
      [r * (0.55 + 0.45 * bottom), h * belly * 0.4],
      [r, h * belly],
      [r * (0.6 + 0.4 * top), h * (belly + (1 - belly) * 0.55)],
      [r * top, h],
    ],
    sides: q.sides,
    phase: q.phase,
    twist: q.twist,
    role,
    pos,
  };
}

/** One crown piece of shape `shape` (egg, ball, box), centred on x, y at `c`, its centre at height c[2]. */
function piece(shape: string, r: number, h: number, c: Vec3, crown: ParamTree, rng: () => number, role: string, seed: number): Primitive {
  if (shape === "box") {
    return { shape: "box", size: [2 * r, 2 * r, h], pos: [c[0], c[1], c[2] - h / 2], rot: [0, 0, rng() * Math.PI / 2], role };
  }
  if (shape === "ball") {
    return { shape: "blob", detail: pickInt(crown.detail, rng, 0), jitter: pick(crown.jitter, rng, 0.08), seed, role, pos: c, scale: [r, r, h / 2] };
  }
  return egg(r, h, {
    sides: pickInt(crown.sides, rng, 7),
    top: pick(crown.top, rng, 0.45),
    bottom: pick(crown.bottom, rng, 0.35),
    belly: pick(crown.belly, rng, 0.4),
    phase: rng() * Math.PI,
    twist: pick(crown.twist, rng, 0) * DEG,
  }, role, [c[0], c[1], c[2] - h / 2]);
}

// ---------- archetypes ----------

const COMMON_SHADE = { faceJitter: 0.05, heightAO: 0.12 };

/** Broadleaf: trunk, optional branches with a piece at each tip, a crown of 1..n pieces on top. */
export const broadleaf: Archetype = {
  id: "broadleaf",
  label: "Broadleaf: trunk, branches, crown of eggs / balls / boxes",
  defaults: {
    height: [0.6, 0.75],
    trunk: { radius: 0.075, taper: 0.35, bend: 0, sides: 6, segments: 2 },
    roots: { count: 0, length: 0.18, rise: 0.12 },
    branches: { count: 0, start: 0.45, end: 0.75, angle: [45, 60], length: [0.18, 0.25], radius: 0.5, tip: 0.13, tipTall: 1 },
    crown: {
      shape: "egg",
      role: "leaf",
      count: 1,
      size: [0.34, 0.37],
      tall: [1.1, 1.25],
      lift: 0.35,
      spread: 0.55,
      drop: 0.3,
      shrink: 0.6,
      sides: 7,
      top: 0.6,
      bottom: 0.5,
      belly: 0.5,
      twist: 0,
      detail: 0,
      jitter: 0.08,
    },
    shade: COMMON_SHADE,
  },
  palette: { bark: "#f48f5d", leaf: "#2edfbd", leafDark: "#2eb3bd" },
  generate(params, seed) {
    const rng = subRng(seed, "height");
    const height = pick(params.height, rng, 0.7);
    const t = trunk(sub(params, "trunk"), height, seed, "bark");
    const prims: Primitive[] = [...t.prims, ...roots(sub(params, "roots"), t.at(0).r, seed, "bark")];
    const crown = sub(params, "crown"), shape = str(crown.shape, "egg"), role = str(crown.role, "leaf");

    // Branches, each with a piece at its tip.
    const b = sub(params, "branches"), brng = subRng(seed, "branches");
    const nb = pickInt(b.count, brng, 0), az0 = brng() * 2 * Math.PI;
    for (let i = 0; i < nb; i++) {
      const tt = nb > 1 ? pick(b.start, brng, 0.4) + (pick(b.end, brng, 0.8) - pick(b.start, brng, 0.4)) * (i / (nb - 1)) : pick(b.start, brng, 0.5);
      const tp = t.at(tt), az = az0 + i * GOLDEN + (brng() - 0.5) * 0.5, ang = pick(b.angle, brng, 50) * DEG;
      const len = pick(b.length, brng, 0.2);
      const d: Vec3 = [Math.sin(ang) * Math.cos(az), Math.sin(ang) * Math.sin(az), Math.cos(ang)];
      prims.push({ shape: "frustum", r0: tp.r * pick(b.radius, brng, 0.5), r1: tp.r * 0.25, h: len, sides: 5, role: "bark", pos: tp.at, rot: alignZ(d) });
      const tip = pick(b.tip, brng, 0);
      if (tip > 0) {
        const end: Vec3 = [tp.at[0] + d[0] * len, tp.at[1] + d[1] * len, tp.at[2] + d[2] * len];
        prims.push(piece(shape, tip, tip * 2 * pick(b.tipTall, brng, 1), end, crown, brng, role, seed + 101 + i));
      }
    }

    // The crown: a main piece on the trunk's top, the others around it, smaller and lower.
    const crng = subRng(seed, "crown");
    const n = Math.max(1, pickInt(crown.count, crng, 1));
    const r = pick(crown.size, crng, 0.35), h = 2 * r * pick(crown.tall, crng, 1.15);
    const lift = pick(crown.lift, crng, 0.35), spread = pick(crown.spread, crng, 0.55);
    const drop = pick(crown.drop, crng, 0.3), shrink = pick(crown.shrink, crng, 0.6);
    const top = t.top, az1 = crng() * 2 * Math.PI;
    prims.push(piece(shape, r, h, [top[0], top[1], top[2] + h * lift], crown, crng, role, seed + 1));
    for (let i = 1; i < n; i++) {
      const az = az1 + i * GOLDEN, k = shrink * (0.85 + 0.3 * crng());
      const c: Vec3 = [top[0] + Math.cos(az) * r * spread, top[1] + Math.sin(az) * r * spread, top[2] + h * lift - h * drop * crng()];
      prims.push(piece(shape, r * k, h * k, c, crown, crng, role, seed + 1 + i));
    }
    return prims;
  },
};

/** Pine: a short trunk, then `tiers` wide skirts getting smaller upwards, and a tip. */
export const pine: Archetype = {
  id: "pine",
  label: "Pine: stacked tiers on a trunk",
  defaults: {
    height: [1.35, 1.5],
    trunk: { radius: 0.06, taper: 0.3, bend: 0, sides: 6, segments: 1, length: 0.18 },
    tiers: { count: [4, 5], base: 0.36, top: 0.12, skirt: 0.22, overlap: 0.45, inner: 0.45, sides: 7, twist: 0, wobble: 0.04, tip: 0.14 },
    crown: { role: "leaf" },
    shade: COMMON_SHADE,
  },
  palette: { bark: "#f48f5d", leaf: "#2eb5b5", leafDark: "#2899a0" },
  generate(params, seed) {
    const rng = subRng(seed, "height");
    const height = pick(params.height, rng, 1.4);
    const tp = sub(params, "trunk");
    const trunkLen = pick(tp.length, subRng(seed, "trunk-len"), 0.2) * height;
    const t = trunk(tp, trunkLen + 0.1, seed, "bark");
    const prims: Primitive[] = [...t.prims];
    const role = str(sub(params, "crown").role, "leaf");
    const q = sub(params, "tiers"), trng = subRng(seed, "tiers");
    const n = Math.max(1, pickInt(q.count, trng, 4));
    const rBase = pick(q.base, trng, 0.33), rTop = pick(q.top, trng, 0.12), tipH = pick(q.tip, trng, 0.14) * height;
    const skirt = pick(q.skirt, trng, 0.22), overlap = pick(q.overlap, trng, 0.45), inner = pick(q.inner, trng, 0.45);
    const sides = pickInt(q.sides, trng, 7), twist = pick(q.twist, trng, 0) * DEG, wobble = pick(q.wobble, trng, 0.04);
    // Tier heights: n tiers from the trunk's top to the tip, each overlapping the next one.
    const span = height - trunkLen - tipH, step = span / (n - overlap * (n - 1));
    let topZ = trunkLen;
    for (let i = 0; i < n; i++) {
      const z = trunkLen + i * step * (1 - overlap), f = n > 1 ? i / (n - 1) : 0;
      const r = (rBase + (rTop - rBase) * f) * (1 + wobble * (trng() * 2 - 1));
      const th = step;
      prims.push({
        shape: "lathe",
        profile: [[r * inner, 0], [r, th * skirt], [r * 0.25, th]],
        sides,
        phase: trng() * Math.PI,
        twist,
        role,
        pos: [(trng() - 0.5) * wobble, (trng() - 0.5) * wobble, z],
      });
      topZ = z + th;
    }
    prims.push({ shape: "frustum", r0: rTop * 0.45, r1: 0, h: Math.max(tipH, height - topZ + tipH * 0.5), sides, phase: trng(), role, pos: [0, 0, topZ - tipH * 0.5] });
    return prims;
  },
};

/** Palm: a long bent trunk, fronds in arcs from its top (rising `rise` degrees, bending down `droop` degrees in all), optional nuts. */
export const palm: Archetype = {
  id: "palm",
  label: "Palm: bent trunk and fronds",
  defaults: {
    height: [1.2, 1.35],
    trunk: { radius: 0.07, taper: 0.4, bend: 0.25, sides: 6, segments: 4 },
    fronds: { count: 6, length: 0.46, width: 0.16, rise: 25, droop: 75, parts: 3, thick: 0.03 },
    nuts: { count: 0, size: 0.05 },
    crown: { role: "leaf" },
    shade: COMMON_SHADE,
  },
  palette: { bark: "#f48f5d", leaf: "#2edfbd", leafDark: "#2eb3bd", nut: "#b86a40" },
  generate(params, seed) {
    const height = pick(params.height, subRng(seed, "height"), 1.25);
    const t = trunk(sub(params, "trunk"), height, seed, "bark");
    const prims: Primitive[] = [...t.prims];
    const role = str(sub(params, "crown").role, "leaf");
    const f = sub(params, "fronds"), frng = subRng(seed, "fronds");
    const n = pickInt(f.count, frng, 6), parts = Math.max(1, pickInt(f.parts, frng, 3)), az0 = frng() * 2 * Math.PI;
    const top = t.top;
    for (let i = 0; i < n; i++) {
      const az = az0 + (i * 2 * Math.PI) / n + (frng() - 0.5) * 0.4;
      const len = pick(f.length, frng, 0.42) * (0.85 + 0.3 * frng()), w = pick(f.width, frng, 0.11);
      const rise = pick(f.rise, frng, 25) * DEG, droop = pick(f.droop, frng, 75) * DEG, thick = pick(f.thick, frng, 0.025);
      let p: Vec3 = [top[0], top[1], top[2]];
      for (let k = 0; k < parts; k++) {
        const el = rise - (droop * (k + 0.5)) / parts, seg = len / parts, wk = w * (1 - (0.55 * k) / parts);
        const d: Vec3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
        const mid: Vec3 = [p[0] + d[0] * seg / 2, p[1] + d[1] * seg / 2, p[2] + d[2] * seg / 2 - thick / 2];
        prims.push({ shape: "box", size: [seg * 1.08, wk, thick], role, pos: mid, rot: [0, -el, az] });
        p = [p[0] + d[0] * seg, p[1] + d[1] * seg, p[2] + d[2] * seg];
      }
    }
    const nuts = sub(params, "nuts"), nrng = subRng(seed, "nuts"), nn = pickInt(nuts.count, nrng, 0);
    for (let i = 0; i < nn; i++) {
      const az = (i * 2 * Math.PI) / nn + nrng(), s = pick(nuts.size, nrng, 0.05);
      prims.push({ shape: "blob", detail: 0, role: "nut", pos: [top[0] + Math.cos(az) * s * 1.2, top[1] + Math.sin(az) * s * 1.2, top[2] - s * 1.2], scale: [s, s, s] });
    }
    return prims;
  },
};

/** Cactus: a rounded column and arms (out, then up). */
export const cactus: Archetype = {
  id: "cactus",
  label: "Cactus: column and arms",
  defaults: {
    height: [0.8, 0.9],
    body: { radius: 0.085, sides: 8 },
    arms: { count: 2, low: 0.3, high: 0.55, out: 0.13, up: [0.15, 0.25], radius: 0.7 },
    crown: { role: "leaf" },
    shade: COMMON_SHADE,
  },
  palette: { leaf: "#2eceb5", leafDark: "#28a896" },
  generate(params, seed) {
    const height = pick(params.height, subRng(seed, "height"), 0.85);
    const role = str(sub(params, "crown").role, "leaf");
    const b = sub(params, "body"), brng = subRng(seed, "body");
    const r = pick(b.radius, brng, 0.075), sides = pickInt(b.sides, brng, 8), phase = brng() * Math.PI;
    const column = (rr: number, h: number, pos: Vec3): Primitive => ({
      shape: "lathe",
      profile: [[rr, 0], [rr, h - rr * 0.7], [rr * 0.6, h - rr * 0.15], [rr * 0.2, h]],
      sides,
      phase,
      role,
      pos,
    });
    const prims: Primitive[] = [column(r, height, [0, 0, 0])];
    const a = sub(params, "arms"), arng = subRng(seed, "arms");
    const n = pickInt(a.count, arng, 2), az0 = arng() * 2 * Math.PI;
    for (let i = 0; i < n; i++) {
      const az = az0 + i * Math.PI + (arng() - 0.5) * 0.8;
      const z = height * (pick(a.low, arng, 0.35) + (pick(a.high, arng, 0.6) - pick(a.low, arng, 0.35)) * arng());
      const ra = r * pick(a.radius, arng, 0.65), out = r + pick(a.out, arng, 0.1), up = pick(a.up, arng, 0.2);
      const d: Vec3 = [Math.cos(az), Math.sin(az), 0];
      prims.push({ shape: "frustum", r0: ra, r1: ra, h: out + ra, sides, phase, role, pos: [0, 0, z], rot: alignZ(d) });
      prims.push(column(ra, up + ra, [d[0] * out, d[1] * out, z - ra]));
    }
    return prims;
  },
};

/** Blocks: a trunk and a crown of cubes. */
export const blocks: Archetype = {
  id: "blocks",
  label: "Blocks: a crown of cubes",
  defaults: {
    height: [0.55, 0.65],
    trunk: { radius: 0.07, taper: 0.3, bend: 0, sides: 5, segments: 1 },
    cubes: { count: [10, 12], size: [0.24, 0.34], spread: 0.22, tall: 0.32, lift: 0.3, turn: 15 },
    crown: { role: "leaf" },
    shade: COMMON_SHADE,
  },
  palette: { bark: "#f48f5d", leaf: "#2edfbd", leafDark: "#2eb3bd" },
  generate(params, seed) {
    const height = pick(params.height, subRng(seed, "height"), 0.6);
    const t = trunk(sub(params, "trunk"), height, seed, "bark");
    const prims: Primitive[] = [...t.prims];
    const role = str(sub(params, "crown").role, "leaf");
    const c = sub(params, "cubes"), crng = subRng(seed, "cubes");
    const n = pickInt(c.count, crng, 7), spread = pick(c.spread, crng, 0.22), tall = pick(c.tall, crng, 0.32);
    const lift = pick(c.lift, crng, 0.3), turn = pick(c.turn, crng, 20) * DEG;
    const top = t.top;
    for (let i = 0; i < n; i++) {
      const s = i === 0 ? pick(c.size, crng, 0.25) * 1.3 : pick(c.size, crng, 0.25);
      const az = i * GOLDEN + crng(), rr = i === 0 ? 0 : spread * Math.sqrt(crng());
      const z = top[2] + lift * s + (i === 0 ? 0 : (crng() * 2 - 1) * tall);
      prims.push({ shape: "box", size: [s, s, s], role, pos: [top[0] + Math.cos(az) * rr, top[1] + Math.sin(az) * rr, Math.max(height * 0.6, z)], rot: [0, 0, (crng() - 0.5) * 2 * turn] });
    }
    return prims;
  },
};

export const TREE_ARCHETYPES: Archetype[] = [broadleaf, pine, palm, cactus, blocks];
