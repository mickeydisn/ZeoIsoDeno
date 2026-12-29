/**
 * The stone of the age-4 dungeon (the drowned holy city): hollow shells of dark stone in great calm blocks,
 * torn at the head, breached to the ground, their vaults half fallen, roots and moss on them. A few strong things a
 * piece: one element a wall, never twice the same, a brazier by a door. The stone tools serve dungeonsRichThings.ts.
 * Pure.
 */
import { box, cyl, type Primitive, Q, type Rng, rock, rod, sheet, spun, turned, type Vec3 } from "./homesTools.ts";

/** The colours of the age-4 dungeon, merged into the palette of the dungeons. */
export const RICH_PALETTE: Record<string, string> = {
  dS: "#626c79", dSB: "#545d6a", dSC: "#6d7680", dSD: "#404653", dMortar: "#242832", dTrim: "#a3a999", dTrimB: "#858c80", dFloor: "#343a44", dFloorB: "#3d444e",
  dVoid: "#0b0c11", dIron: "#1e2027", dFire: "#ff6d18", dFireB: "#ffb62e", dFireC: "#ffe680", dGlow: "#5cf0d8", dGlowB: "#c6fff2", dMoss: "#56723a", dMossB: "#758f44", dRoot: "#47362a",
  dBanner: "#963440", dBone: "#d9d0b2", dVerd: "#4a9a86", dVerdB: "#33705f", dWater: "#1f4a55", dWaterB: "#3d7580",
};

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const face = (role: string, pts: Vec3[], thick = 0.04): Primitive[] => { const s = sheet(role, pts, thick); return s ? [s] : []; };
export const move = (prims: Primitive[], x: number, y: number, z = 0): Primitive[] =>
  prims.map((p) => { const [a, b, c] = p.pos ?? [0, 0, 0]; return { ...p, pos: [a + x, b + y, c + z] as Vec3 }; });
export const STONES = ["dS", "dS", "dS", "dSB", "dSC"] as const;

// ---------- stone ----------

/** The height of a course. */
export const COURSE = 0.3;
/** An opening from `x0` to `x1`, `z0` to `z1`, left out of the courses. */
export type Hole = [number, number, number, number];
/**
 * A thick wall along x about `y`, from x0 to x1: great blocks course on course up to `top(x)`, around its openings.
 * The dark core behind the blocks shows only at the joints.
 */
export function masonry(x0: number, x1: number, y: number, thick: number, top: (x: number) => number, rng: Rng, holes: Hole[] = [], roles: readonly string[] = STONES): Primitive[] {
  const out: Primitive[] = [];
  const cuts = (a: number, b: number, z: number): [number, number][] => {
    let parts: [number, number][] = [[a, b]];
    for (const [h0, h1, z0, z1] of holes) {
      if (z + COURSE <= z0 + 0.01 || z >= z1 - 0.01) continue;
      parts = parts.flatMap(([p, q]) => ([[p, Math.min(q, h0)], [Math.max(p, h1), q]] as [number, number][]).filter(([s, t]) => t - s > 0.05));
    }
    return parts;
  };
  for (let j = 0; j < 20; j++) {
    const z = j * COURSE;
    for (let a = x0; a < x1 - 0.02;) {
      let w = a === x0 && j % 2 ? 0.26 + rng() * 0.1 : 0.48 + rng() * 0.3;
      if (x1 - a - w < 0.22) w = x1 - a;
      for (const [p, q] of cuts(a, a + w, z)) {
        // what stands of this block: as high as the wall is at its middle
        if (z + COURSE * 0.5 > top((p + q) / 2)) continue;
        out.push(box(j === 0 && rng() < 0.3 ? "dSD" : pick(rng, roles), q - p - 0.018, thick + rng() * 0.012, COURSE - 0.018, (p + q) / 2, y, z));
        out.push(box("dMortar", q - p, thick - 0.05, COURSE - 0.004, (p + q) / 2, y, z));
      }
      a += w;
    }
  }
  return out;
}
/** A head torn in steps of courses: `h` where it holds, the chunks lost as `ruin` says. */
export function torn(x0: number, x1: number, h: number, ruin: number, rng: Rng): (x: number) => number {
  const n = Math.max(1, Math.round((x1 - x0) / 0.42)), steps = range(n).map(() => {
    const t = rng();
    return t > ruin ? h : h - COURSE * (t < ruin * 0.25 ? 3 : t < ruin * 0.6 ? 2 : 1);
  });
  return (x) => steps[Math.max(0, Math.min(n - 1, Math.floor(((x - x0) / (x1 - x0)) * n)))];
}
/** Fallen blocks and broken stone, piled about (x, y). */
export function heap(x: number, y: number, rx: number, ry: number, h: number, rng: Rng, n = 14, moss = true): Primitive[] {
  return range(n).flatMap((i) => {
    const a = rng() * 6.283, d = Math.sqrt(rng()), px = x + Math.cos(a) * d * rx, py = y + Math.sin(a) * d * ry, z = h * (1 - d) * rng();
    const s = 0.14 + rng() * 0.16;
    const out: Primitive[] = i % 2 ? [box(pick(rng, STONES), s * 1.5, s, s * 0.8, px, py, z, rng() * 3, (rng() - 0.5) * 0.6, (rng() - 0.5) * 0.6)] : [rock(pick(rng, ["dSB", "dS", "dSD"]), px, py, z + s * 0.4, s * 0.7, s * 0.65, s * 0.55, rng, 0.4, 0)];
    if (moss && rng() < 0.16) out.push(rock("dMoss", px, py, z + s * 0.75, s * 0.6, s * 0.5, s * 0.2, rng, 0.35, 0));
    return out;
  });
}
/** Stones along the two sides of a pointed arch on the face `y`, its springing at `spring`. */
export function arch(x: number, y: number, spring: number, w: number, rise: number, t: number, role = "dTrimB", gone = -1): Primitive[] {
  const at = (u: number): Vec3 => [x - (w / 2) * Math.cos(u * Math.PI), y, spring + rise * Math.sqrt(Math.max(0, 1 - Math.abs(1 - 2 * u) ** 1.7))];
  return range(8).filter((i) => i !== gone).map((i) => rod(at(i / 8), at((i + 1) / 8), t, t, i % 2 ? role : "dTrim", 4));
}
/** A pointed dark opening sunk in the face `y` (the face of the wall, out to -y), in its frame of stone. */
export function lancet(x: number, y: number, z: number, w: number, h: number, fill = "dVoid"): Primitive[] {
  const spring = z + h - w * 0.75;
  return [
    box(fill, w, 0.04, spring - z, x, y, z),
    ...face(fill, [[x - w / 2, y - 0.01, spring], [x + w / 2, y - 0.01, spring], [x + w * 0.3, y - 0.01, spring + w * 0.52], [x, y - 0.01, spring + w * 0.75], [x - w * 0.3, y - 0.01, spring + w * 0.52]]),
    ...arch(x, y - 0.03, spring, w + 0.09, w * 0.78, 0.055),
    ...[-1, 1].map((s) => box("dTrimB", 0.09, 0.1, spring - z, x + s * (w / 2 + 0.045), y - 0.02, z)),
    box("dTrim", w + 0.24, 0.14, 0.07, x, y - 0.04, z - 0.07),
  ];
}
/** Moss lying on a head of wall or a floor. */
export const mossAt = (x: number, y: number, z: number, w: number, d: number, rng: Rng): Primitive[] =>
  [box("dMoss", w, d, 0.035, x, y, z, (rng() - 0.5) * 0.2), box("dMossB", w * 0.45, d * 0.65, 0.022, x + (rng() - 0.5) * w * 0.3, y, z + 0.035)];
/** Roots come over a head of wall at (x, y, z) and crawl down the face toward -y. */
export function roots(x: number, y: number, z: number, rng: Rng, n = 3): Primitive[] {
  return range(n).flatMap((k) => {
    let p: Vec3 = [x + (k - 1) * 0.1, y + 0.1, z + 0.04];
    const out: Primitive[] = [], steps = Math.max(2, Math.round(z / 0.26) - k);
    for (const i of range(steps)) {
      const q: Vec3 = [p[0] + (rng() - 0.5) * 0.2 + (k - 1) * 0.04, y - 0.03 - rng() * 0.04, Math.max(0.03, z - ((i + 1) * z) / steps + k * 0.12)];
      const r = 0.05 - (i * 0.034) / steps - k * 0.006;
      out.push(rod(p, q, r, r * 0.85, "dRoot", 5));
      if (rng() < 0.3) out.push(rock(pick(rng, ["dMoss", "dMossB"]), q[0], q[1] - 0.02, q[2], 0.09, 0.045, 0.07, rng, 0.35, 0));
      p = q;
    }
    return out;
  });
}
export const flame = (x: number, y: number, z: number, k: number): Primitive[] => [
  ...spun([[0.09 * k, z], [0.06 * k, z + 0.1 * k], [0.008, z + 0.29 * k]], 6, (i) => i % 2 ? "dFire" : "dFireB", x, y),
  rock("dFireC", x, y - 0.045 * k, z + 0.055 * k, 0.04 * k, 0.04 * k, 0.07 * k, () => 0.5, 0.1, 0),
];
export const brazier = (x: number, y: number, z: number, k = 1): Primitive[] =>
  [cyl("dIron", 0.045 * k, 0.3 * k, x, y, z, 6), cyl("dIron", 0.06 * k, 0.1 * k, x, y, z + 0.28 * k, 8, 0.15 * k), cyl("dSD", 0.14 * k, 0.02 * k, x, y, z + 0.38 * k, 8), ...flame(x, y, z + 0.4 * k, k)];
export const skull = (x: number, y: number, z: number, k = 1): Primitive[] => [
  rock("dBone", x, y, z + 0.06 * k, 0.065 * k, 0.06 * k, 0.06 * k, () => 0.5, 0.08, 1),
  ...[-1, 1].map((s) => box("dVoid", 0.028 * k, 0.02, 0.028 * k, x + s * 0.026 * k, y - 0.06 * k, z + 0.04 * k)),
];
/** An octagon of wall, torn: a tower that has lost its head. */
export function stump(x: number, y: number, r: number, h: number, rng: Rng, ruin = 0.75, z0 = 0): Primitive[] {
  const side = 2 * r * Math.tan(Math.PI / 8), out: Primitive[] = [cyl("dVoid", r - 0.12, Math.max(0.1, z0 + 0.12), x, y, 0, 8)];
  // the torn side: the same face of the eight loses the most
  const low = Math.floor(rng() * 3) - 1;
  for (const i of range(8)) {
    const a = i * (Q / 2), away = Math.min((i - low + 8) % 8, (low - i + 8) % 8);
    const tall = away === 0 ? h * 0.45 : away === 1 ? h * 0.68 : h * (0.85 + rng() * 0.2);
    const t = torn(-side / 2, side / 2, tall, ruin, rng);
    out.push(...move(turned(masonry(-side / 2, side / 2, -r + 0.08, 0.16, t, rng), a), x, y, z0));
  }
  return out;
}

// ---------- the bays: one strong thing to a wall ----------

/** Half the width of a wing to the middle of its walls, the thickness of a wall, half the module. */
export const H = 1.13, THICK = 0.3, M = 1.5;
const Y = -H - THICK / 2;
/** A thing on a wall about `x`: its openings in the courses, and what stands on them. */
export type Bay = (x: number, h: number, rng: Rng) => { holes?: Hole[]; breach?: number; more: Primitive[] };

/** An iron grating over the dark, one bar gone. */
export const barred: Bay = (x, h) => {
  const tall = Math.min(1.15, h - 0.12);
  return { more: [...lancet(x, Y, 0.12, 0.62, tall), ...[-0.2, -0.07, 0.19].map((d) => rod([x + d, Y - 0.07, 0.12], [x + d, Y - 0.07, 0.12 + tall * 0.78], 0.022, 0.022, "dIron", 4)), ...[0.3, 0.6].map((t) => box("dIron", 0.62, 0.035, 0.045, x, Y - 0.085, 0.12 + tall * t))] };
};
/** Shelves of the dead behind the wall. */
export const ossuary: Bay = (x, h, rng) => {
  const zs = h > 1.3 ? [0.4, 0.72, 1.04] : [0.22, 0.54];
  return { more: [box("dTrimB", 0.86, 0.1, 0.1, x, Y - 0.02, zs[zs.length - 1] + 0.26), box("dVoid", 0.72, 0.04, zs.length * 0.32, x, Y, zs[0]), ...zs.flatMap((z) => [box("dTrimB", 0.78, 0.13, 0.05, x, Y - 0.05, z - 0.04), ...[-0.22, 0, 0.22].flatMap((d) => rng() < 0.75 ? skull(x + d, Y - 0.07, z + 0.01, 1.25) : [])])] };
};
/** Bare stone, a crack running down it and moss at its foot: the eye rests. */
export const bare: Bay = (x, h, rng) => {
  let p: Vec3 = [x + (rng() - 0.5) * 0.4, Y - 0.008, h - 0.3];
  const crack = range(5).map((i) => { const q: Vec3 = [p[0] + (rng() - 0.5) * 0.22, Y - 0.008, p[2] - (h - 0.5) / 5], r = rod(p, q, 0.022 - i * 0.003, 0.019 - i * 0.003, "dVoid", 4); p = q; return r; });
  return { more: [...crack, ...mossAt(x, -1.36, 0, 0.5 + rng() * 0.3, 0.18, rng)] };
};
