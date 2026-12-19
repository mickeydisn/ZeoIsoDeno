/**
 * Plants: small primitives put together.
 * - tuft: blades or leaves (a flat 4-sided lathe: a diamond leaf) set in a
 *   golden-angle spiral, their feet spread by Poisson-disk: grass, leaves,
 *   the bushes of the old assets (big pointed leaves).
 * - flower: a stem, leaves at its foot, a head (cup, bud or petals in
 *   phyllotaxis) and an optional heart.
 * - mushroom: stalk and cap, alone or in a Poisson-disk group.
 * - crop: stalks scattered on the tile, grown by `growth` 0 -> 1 (bamboo
 *   with nodes, wheat with a head).
 *
 * Units: tiles (x, y), levels (z). Each part draws from its own seed.
 */
import { alignZ } from "../primitives.ts";
import { pick, pickInt, sub, subRng } from "../params.ts";
import type { Archetype } from "../archetypes.ts";
import type { Primitive, Vec3 } from "../types.ts";

const DEG = Math.PI / 180;
const GOLDEN = 137.5 * DEG;
const str = (v: unknown, fallback: string): string => (typeof v === "string" ? v : fallback);
const SHADE = { faceJitter: 0.05, heightAO: 0.15 };

/**
 * Up to `n` points in a disc of radius `radius`, at least `gap` apart
 * (Poisson-disk by dart throwing; fewer points when they don't fit). The
 * first one is the centre.
 */
export function scatter(n: number, radius: number, gap: number, rng: () => number): [number, number][] {
  const pts: [number, number][] = [];
  for (let tries = 0; pts.length < n && tries < n * 40; tries++) {
    let x = 0, y = 0;
    if (pts.length) {
      const a = rng() * 2 * Math.PI, r = radius * Math.sqrt(rng());
      x = Math.cos(a) * r, y = Math.sin(a) * r;
    }
    if (pts.every(([px, py]) => Math.hypot(px - x, py - y) >= gap)) pts.push([x, y]);
  }
  return pts;
}

/** A leaf: a flat diamond of length `len` and width `w`, from `at` towards `dir`, its flat side facing up. */
function leaf(at: Vec3, dir: Vec3, len: number, w: number, thin: number, role: string): Primitive {
  return {
    shape: "lathe",
    profile: [[w * 0.25, 0], [w, len * 0.4], [0, len]],
    sides: 4,
    role,
    pos: at,
    rot: alignZ(dir),
    scale: [thin, 1, 1],
  };
}

/** A direction `angle` from the vertical, towards azimuth `az`. */
const tilt = (angle: number, az: number): Vec3 => [Math.sin(angle) * Math.cos(az), Math.sin(angle) * Math.sin(az), Math.cos(angle)];

// ---------- tuft ----------

export const tuft: Archetype = {
  id: "tuft",
  label: "Tuft: blades or leaves (grass, leaves, bushes)",
  defaults: {
    leaves: { count: 6, length: [0.25, 0.3], width: 0.08, angle: [30, 55], thin: 0.25, scatter: 0.04, gap: 0.03 },
    crown: { role: "leaf" },
    shade: SHADE,
  },
  palette: { leaf: "#2edfbd", leafDark: "#2eb3bd" },
  generate(params, seed) {
    const role = str(sub(params, "crown").role, "leaf");
    const p = sub(params, "leaves"), rng = subRng(seed, "leaves");
    const n = Math.max(1, pickInt(p.count, rng, 6));
    const feet = scatter(n, pick(p.scatter, rng, 0.04), pick(p.gap, rng, 0.03), subRng(seed, "feet"));
    const thin = pick(p.thin, rng, 0.25), az0 = rng() * 2 * Math.PI;
    const prims: Primitive[] = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = feet[i % feet.length];
      const az = az0 + i * GOLDEN + (rng() - 0.5) * 0.4;
      prims.push(leaf([x, y, 0], tilt(pick(p.angle, rng, 40) * DEG, az), pick(p.length, rng, 0.27), pick(p.width, rng, 0.08), thin, role));
    }
    return prims;
  },
};

// ---------- flower ----------

export const flower: Archetype = {
  id: "flower",
  label: "Flower: stem, leaves, head (cup, bud, petals), heart",
  defaults: {
    stem: { height: [0.13, 0.16], radius: 0.014, lean: 6 },
    leaves: { count: 3, length: 0.12, width: 0.045, angle: 60, thin: 0.3 },
    head: { kind: "cup", size: 0.065, petals: 5, open: 55, tall: 1 },
    heart: { size: 0 },
    crown: { role: "petal" },
    shade: SHADE,
  },
  palette: { stem: "#2edfbd", petal: "#a88fff", red: "#ec4c54", yellow: "#ffb943", heart: "#ffffff" },
  generate(params, seed) {
    const role = str(sub(params, "crown").role, "petal");
    const s = sub(params, "stem"), srng = subRng(seed, "stem");
    const h = pick(s.height, srng, 0.18), lean = pick(s.lean, srng, 6) * DEG, laz = srng() * 2 * Math.PI;
    const dir = tilt(lean, laz), top: Vec3 = [dir[0] * h, dir[1] * h, dir[2] * h];
    const prims: Primitive[] = [{ shape: "frustum", r0: pick(s.radius, srng, 0.012), r1: pick(s.radius, srng, 0.012) * 0.8, h, sides: 4, role: "stem", rot: alignZ(dir) }];

    const l = sub(params, "leaves"), lrng = subRng(seed, "leaves");
    const nl = pickInt(l.count, lrng, 2), az0 = lrng() * 2 * Math.PI;
    for (let i = 0; i < nl; i++) {
      prims.push(leaf([0, 0, 0], tilt(pick(l.angle, lrng, 60) * DEG, az0 + i * GOLDEN), pick(l.length, lrng, 0.11), pick(l.width, lrng, 0.035), pick(l.thin, lrng, 0.3), "stem"));
    }

    const hd = sub(params, "head"), hrng = subRng(seed, "head");
    const size = pick(hd.size, hrng, 0.045), tall = pick(hd.tall, hrng, 1), kind = str(hd.kind, "cup");
    if (kind === "petals") {
      const n = Math.max(3, pickInt(hd.petals, hrng, 5)), open = pick(hd.open, hrng, 55) * DEG, a0 = hrng() * 2 * Math.PI;
      for (let i = 0; i < n; i++) prims.push(leaf(top, tilt(open, a0 + (i * 2 * Math.PI) / n), size * 1.6 * tall, size * 0.7, 0.3, role));
    } else {
      const profile: [number, number][] = kind === "bud"
        ? [[size * 0.35, 0], [size, size * 0.8 * tall], [size * 0.7, size * 1.6 * tall], [0, size * 2 * tall]]
        : [[size * 0.3, 0], [size * 0.8, size * 0.6 * tall], [size, size * 1.1 * tall]];
      prims.push({ shape: "lathe", profile, sides: pickInt(hd.petals, hrng, 5), phase: hrng() * Math.PI, role, pos: top, rot: alignZ(dir) });
    }
    const heart = pick(sub(params, "heart").size, hrng, 0);
    if (heart > 0) {
      const z = kind === "cup" ? size * 1.1 * tall : size * 0.2;
      prims.push({ shape: "blob", detail: 0, role: "heart", pos: [top[0], top[1], top[2] + z], scale: [heart, heart, heart * 0.5] });
    }
    return prims;
  },
};

// ---------- mushroom ----------

export const mushroom: Archetype = {
  id: "mushroom",
  label: "Mushroom: stalk and cap, alone or in a group",
  defaults: {
    group: { count: 1, spread: 0.1, gap: 0.07, shrink: 0.75 },
    stalk: { height: [0.1, 0.12], radius: 0.4, sides: 5 },
    cap: { size: [0.095, 0.105], tall: 0.75, sides: 6 },
    crown: { role: "cap" },
    shade: SHADE,
  },
  palette: { stalk: "#ffffff", cap: "#fc5454" },
  generate(params, seed) {
    const role = str(sub(params, "crown").role, "cap");
    const g = sub(params, "group"), grng = subRng(seed, "group");
    const n = Math.max(1, pickInt(g.count, grng, 1)), shrink = pick(g.shrink, grng, 0.75);
    const feet = scatter(n, pick(g.spread, grng, 0.1), pick(g.gap, grng, 0.07), subRng(seed, "feet"));
    const st = sub(params, "stalk"), cp = sub(params, "cap"), rng = subRng(seed, "shape");
    const prims: Primitive[] = [];
    feet.forEach(([x, y], i) => {
      const k = i === 0 ? 1 : shrink * (0.8 + 0.4 * rng());
      const r = pick(cp.size, rng, 0.075) * k, h = pick(st.height, rng, 0.11) * k, sr = r * pick(st.radius, rng, 0.4);
      const sides = pickInt(cp.sides, rng, 6), t = pick(cp.tall, rng, 0.75), lean = tilt(rng() * 8 * DEG, rng() * 2 * Math.PI);
      prims.push({ shape: "lathe", profile: [[sr, 0], [sr * 0.85, h]], sides: pickInt(st.sides, rng, 5), role: "stalk", pos: [x, y, 0], rot: alignZ(lean) });
      prims.push({
        shape: "lathe",
        profile: [[sr, -r * 0.1], [r, r * 0.05], [r * 0.8, r * 0.45 * t], [r * 0.35, r * 0.85 * t], [0, r * 0.95 * t]],
        sides,
        phase: rng() * Math.PI,
        role,
        pos: [x + lean[0] * h, y + lean[1] * h, lean[2] * h],
      });
    });
    return prims;
  },
};

// ---------- crop ----------

export const crop: Archetype = {
  id: "crop",
  label: "Crop: stalks scattered on the tile, grown by growth 0 -> 1 (bamboo, wheat)",
  defaults: {
    kind: "bamboo",
    growth: 1,
    stalks: { count: 3, height: [0.9, 1.05], radius: 0.035, scatter: 0.12, gap: 0.06, vary: 0.3, sides: 6 },
    nodes: { count: 4, bulge: 1.25 },
    head: { length: 0.1, radius: 1.8 },
    crown: { role: "leaf" },
    shade: SHADE,
  },
  palette: { leaf: "#2edfbd", ripe: "#ecd2b1" },
  generate(params, seed) {
    const role = str(sub(params, "crown").role, "leaf"), kind = str(params.kind, "bamboo");
    const growth = Math.max(0.05, Math.min(1, pick(params.growth, subRng(seed, "growth"), 1)));
    const s = sub(params, "stalks"), rng = subRng(seed, "stalks");
    const n = Math.max(1, pickInt(s.count, rng, 3)), sides = pickInt(s.sides, rng, 6), vary = pick(s.vary, rng, 0.3);
    const feet = scatter(n, pick(s.scatter, rng, 0.12), pick(s.gap, rng, 0.06), subRng(seed, "feet"));
    const nd = sub(params, "nodes"), hd = sub(params, "head");
    const prims: Primitive[] = [];
    feet.forEach(([x, y]) => {
      const h = pick(s.height, rng, 1) * growth * (1 - vary * rng()), r = pick(s.radius, rng, 0.035) * (0.6 + 0.4 * growth);
      const dir = tilt(rng() * 5 * DEG, rng() * 2 * Math.PI), phase = rng() * Math.PI;
      if (kind === "wheat") {
        const hl = pick(hd.length, rng, 0.1) * growth, hr = r * pick(hd.radius, rng, 1.8);
        prims.push({ shape: "frustum", r0: r, r1: r * 0.8, h: Math.max(0.01, h - hl), sides: 4, phase, role, pos: [x, y, 0], rot: alignZ(dir) });
        const top = Math.max(0.01, h - hl);
        prims.push({ shape: "lathe", profile: [[r * 0.8, 0], [hr, hl * 0.35], [hr * 0.8, hl * 0.8], [0, hl]], sides: 5, phase, role, pos: [x + dir[0] * top, y + dir[1] * top, dir[2] * top], rot: alignZ(dir) });
        return;
      }
      // Bamboo: a column with a ring at each node.
      const k = Math.max(1, Math.round(pickInt(nd.count, rng, 4) * growth)), b = pick(nd.bulge, rng, 1.25);
      const profile: [number, number][] = [[r, 0]];
      for (let i = 1; i <= k; i++) {
        const z = (h * i) / k;
        if (i < k) profile.push([r, z - r * 0.6], [r * b, z - r * 0.2], [r, z + r * 0.2]);
        else profile.push([r, z - r * 0.4], [r * 0.7, z]);
      }
      prims.push({ shape: "lathe", profile, sides, phase, role, pos: [x, y, 0], rot: alignZ(dir) });
    });
    return prims;
  },
};

export const PLANT_ARCHETYPES: Archetype[] = [tuft, flower, mushroom, crop];
