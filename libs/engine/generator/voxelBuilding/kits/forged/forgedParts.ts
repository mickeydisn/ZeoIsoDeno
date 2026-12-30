/**
 * The common parts of the worked buildings: thick things with a lighter worn edge,
 * rivets, rust running down, soot at the top. Big and few: they must read from far.
 * Frame: x east, y south (the front), z up. Colours: FORGED_PALETTE.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { box, cyl, smoke, type Rng } from "../drawing/hameauOutils.ts";
import { GLOW } from "./forgedMoving.ts";
import { SMOKE_PART } from "../industry/worksMoving.ts";

export const tagged = (part: number, prims: Primitive[]): Primitive[] => prims.map((p) => ({ ...p, part }));

/** A block with its top edges bevelled; `hi` lays a worn light line along its front and side edges. */
export function block(role: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, hi = "", c = 0.05): Primitive[] {
  const a = sx / 2, b = sy / 2, k = Math.SQRT1_2;
  const out: Primitive[] = [{
    shape: "hull", role, pos: [x, y, z],
    planes: [[1, 0, 0, a], [-1, 0, 0, a], [0, 1, 0, b], [0, -1, 0, b], [0, 0, 1, sz], [0, 0, -1, 0], [k, 0, k, (a + sz - c) * k], [-k, 0, k, (a + sz - c) * k], [0, k, k, (b + sz - c) * k], [0, -k, k, (b + sz - c) * k]],
  }];
  if (hi) {
    const t = Math.min(0.035, c);
    out.push(box(hi, sx - 2 * c, t, t, x, y + b - c, z + sz - t * 0.7));
    for (const s of [-1, 1]) out.push(box(hi, t, sy - 2 * c, t, x + s * (a - c), y, z + sz - t * 0.7));
  }
  return out;
}

/** A row of `n` big rivet heads from a to b. */
export function rivets(a: Vec3, b: Vec3, n: number, r = 0.035, role = "wIronHi"): Primitive[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0.5;
    return cyl(role, r, r, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - r / 2, 5, r * 0.5);
  });
}

/** Rust running down a south face at `y`: a few streaks of uneven length under the height `z`. */
export function streaks(x0: number, x1: number, y: number, z: number, n: number, len: number, seed: number, role = "wRust"): Primitive[] {
  const rnd = subRng(seed, "streaks");
  return Array.from({ length: n }, (_, i) => {
    const h = len * (0.45 + 0.55 * rnd()), x = x0 + ((x1 - x0) * (i + 0.2 + 0.6 * rnd())) / n, w = 0.025 + 0.035 * rnd();
    return box(i % 3 ? role : "wRustB", w, 0.012, h, x, y + 0.004, z - h);
  });
}

/** A flat stain or worn patch on a floor at height `z`. */
export function stain(role: string, r: number, x: number, y: number, z: number, seed: number): Primitive[] {
  const rnd = subRng(seed, "stain");
  return [0, 1, 2].map((i) => {
    const k = r * (1 - i * 0.22);
    return { shape: "frustum", r0: k, r1: k, h: 0.004 + i * 0.001, sides: 7, role, pos: [x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, z], scale: [1, 0.7, 1], rot: [0, 0, rnd() * 6] } as Primitive;
  });
}

/**
 * The foot of a building: trodden earth with a ragged rim, on it flagstones of uneven
 * size, some corners gone, rubble at the edge. `w` x `d` tiles centred, top at `h`.
 */
export function foot(w: number, d: number, seed: number, h = 0.1, role = "wSlab"): Primitive[] {
  const rnd = subRng(seed, "foot"), planes: [number, number, number, number][] = [[0, 0, 1, 0.045], [0, 0, -1, 0]];
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + rnd() * 0.2, c = Math.cos(a), s = Math.sin(a);
    planes.push([c, s, 0, (w / 2) * (Math.abs(c) ** 1.4 + Math.abs(s) ** 1.4) ** (1 / 1.4) * (0.9 + rnd() * 0.13)]);
  }
  planes.push([1, 0, 0, w / 2 - 0.02], [-1, 0, 0, w / 2 - 0.02], [0, 1, 0, d / 2 - 0.02], [0, -1, 0, d / 2 - 0.02]);
  const out: Primitive[] = [{ shape: "hull", role: "wDust", planes, pos: [0, 0, 0] }];
  const nx = Math.round(w / 0.62), ny = Math.round(d / 0.62), sx = (w - 0.36) / nx, sy = (d - 0.36) / ny;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const corner = (i === 0 || i === nx - 1) && (j === 0 || j === ny - 1), tone = rnd() < 0.3 ? "wSlabB" : role;
      if (corner && rnd() < 0.8) continue;
      const k = i === 0 || j === 0 || i === nx - 1 || j === ny - 1 ? 0.78 + rnd() * 0.2 : 0.97;
      out.push(...block(tone, sx * k - 0.025, sy * k - 0.025, h - rnd() * 0.02, -(w - 0.36) / 2 + sx * (i + 0.5), -(d - 0.36) / 2 + sy * (j + 0.5), 0, j === ny - 1 ? "wSlabHi" : "", 0.04));
    }
  }
  for (let i = 0; i < 16; i++) {
    const side = i % 4, t = rnd() - 0.5, x = side < 2 ? (side ? 1 : -1) * (w / 2 - 0.12) : t * (w - 0.3), y = side < 2 ? t * (d - 0.3) : (side === 2 ? 1 : -1) * (d / 2 - 0.12);
    const k = 0.05 + rnd() * 0.06;
    out.push({ shape: "blob", detail: 0, role: i % 3 ? "wStoneB" : "wDust", jitter: 0.25, seed: i + seed, pos: [x, y, 0.04], rot: [0, 0, rnd() * 6], scale: [k * 1.3, k, k * 0.7] });
  }
  return out;
}

/** A pipe through `pts`, with a collar at every end and elbow. */
export function pipe(pts: Vec3[], r: number, role = "wIron", collar = "wIronHi"): Primitive[] {
  const out: Primitive[] = [];
  pts.forEach((p, i) => {
    const q = pts[i + 1];
    if (q) out.push(rod(p, q, r, r, role, 9));
    const other = q ?? pts[i - 1], d: Vec3 = [other[0] - p[0], other[1] - p[1], other[2] - p[2]], L = Math.hypot(...d);
    const u = (k: number): Vec3 => [p[0] + (d[0] / L) * k, p[1] + (d[1] / L) * k, p[2] + (d[2] / L) * k];
    out.push(rod(u(-r * 0.6), u(r * 0.7), r * 1.45, r * 1.45, collar, 9));
  });
  return out;
}

/** A wheel facing south: thick rim of segments, spokes, hub; `teeth` make it a gear. */
export function wheel(x: number, y: number, z: number, r: number, rim: string, spoke: string, o: { thick?: number; spokes?: number; teeth?: number } = {}): Primitive[] {
  const out: Primitive[] = [], n = 14, t = o.thick ?? r * 0.14, at = (a: number, k: number): Vec3 => [x + Math.cos(a) * k, y, z + Math.sin(a) * k];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    out.push(rod(at(a - 0.04, r), at(b + 0.04, r), t, t, rim, 6));
  }
  for (let i = 0; i < (o.spokes ?? 6); i++) {
    const a = (i / (o.spokes ?? 6)) * Math.PI * 2;
    out.push(rod([x, y, z], at(a, r), t * 0.7, t * 0.55, spoke, 5));
  }
  for (let i = 0; i < (o.teeth ?? 0); i++) {
    const a = (i / o.teeth!) * Math.PI * 2;
    out.push(rod(at(a, r), at(a, r + t * 1.9), t * 0.75, t * 0.55, rim, 4));
  }
  out.push(rod([x, y - t * 1.3, z], [x, y + t * 1.6, z], r * 0.2, r * 0.17, "wIron", 8), rod([x, y + t * 1.6, z], [x, y + t * 2.2, z], r * 0.08, r * 0.06, "wBrassHi", 6));
  return out;
}

/** A riveted boiler lying along x, its axis at height z: jacket, three heavy bands, domed ends, stone cradles. */
export function boiler(x: number, y: number, z: number, len: number, r: number, jacket = "wPlate"): Primitive[] {
  const x0 = x - len / 2, x1 = x + len / 2, out: Primitive[] = [rod([x0, y, z], [x1, y, z], r, r, jacket, 14)];
  for (const [s, end] of [[-1, x0], [1, x1]]) out.push(rod([end, y, z], [end + s * r * 0.28, y, z], r * 0.93, r * 0.5, "wIron", 14), rod([end - s * 0.05, y, z], [end + s * 0.03, y, z], r * 1.1, r * 1.1, "wIronHi", 14));
  for (const t of [0.34, 0.66]) {
    const at = x0 + len * t;
    out.push(rod([at - 0.045, y, z], [at + 0.045, y, z], r * 1.07, r * 1.07, "wIron", 14));
    for (const a of [0.5, 0.95, 1.4]) out.push(cyl("wIronHi", 0.032, 0.035, at, y + Math.cos(a) * r * 1.06, z + Math.sin(a) * r * 1.06 - 0.01, 5, 0.015));
  }
  // rust under the bands, on the south flank
  for (const t of [0.34, 0.66, 0.9]) out.push(rod([x0 + len * t, y + r * 0.93, z + r * 0.42], [x0 + len * t + 0.02, y + r * 1.02, z - r * 0.1], 0.03, 0.012, "wRust", 5));
  for (const t of [0.2, 0.8]) out.push(...block("wStoneB", 0.26, r * 1.9, Math.max(0.08, z - r * 0.5), x0 + len * t, y, 0, "wStoneHi"));
  return out;
}

/** A heavy round stack with collars and a sooted mouth, its smoke in `tone` (the colour says the product). */
export function stack(x: number, y: number, z0: number, h: number, r: number, body: string, seed: number, tone = "smoke", puffs = 3): Primitive[] {
  const top = z0 + h, rr = r * 0.82, out: Primitive[] = [
    ...block("wStoneB", r * 2.7, r * 2.7, 0.16, x, y, z0, "wStoneHi"),
    cyl(body, r, h, x, y, z0, 10, rr),
    cyl("wIron", r * 1.04, 0.07, x, y, z0 + h * 0.42, 10, r * 1.02), cyl("wSoot", rr * 1.03, h * 0.2, x, y, z0 + h * 0.8, 10, rr * 1.01),
    cyl("wIron", rr * 1.28, 0.11, x, y, top - 0.05, 10), cyl("wIronHi", rr * 1.3, 0.025, x, y, top + 0.06, 10), cyl("wPit", rr * 0.85, 0.02, x, y, top + 0.075, 10),
  ];
  const rnd: Rng = subRng(seed, "stack");
  for (let i = 0; i < puffs; i++) {
    const k = rr * (0.8 + i * 0.3);
    out.push({ shape: "blob", detail: 0, role: tone, jitter: 0.2, seed: Math.floor(rnd() * 1e5), pos: [x + 0.07 * i, y, top + 0.2 + i * rr * 1.2], rot: [0, 0, rnd() * 6], scale: [k, k, k * 0.8], part: SMOKE_PART });
  }
  return out;
}

/** An opening with a heavy frame on a south face at `y`, dark inside, that glows while the building works; `bars` of a grille. */
export function glowWindow(x: number, y: number, z: number, w: number, h: number, bars = 2, frame = "wIron"): Primitive[] {
  const out: Primitive[] = [
    box("wPit", w, 0.03, h, x, y, z),
    box(frame, w + 0.14, 0.09, 0.07, x, y + 0.02, z + h), box(frame, w + 0.14, 0.11, 0.06, x, y + 0.03, z - 0.06),
    ...[-1, 1].map((s) => box(frame, 0.07, 0.08, h, x + s * (w / 2 + 0.035), y + 0.02, z)),
    ...tagged(GLOW, [box("wGlow", w * 0.94, 0.02, h * 0.9, x, y + 0.014, z + h * 0.04), box("wGlowHi", w * 0.6, 0.012, h * 0.45, x, y + 0.027, z + h * 0.08)]),
  ];
  for (let i = 1; i <= bars; i++) out.push(box(frame, 0.035, 0.03, h, x - w / 2 + (w * i) / (bars + 1), y + 0.045, z));
  return out;
}

/** A pressure gauge facing south. */
export function gauge(x: number, y: number, z: number, r = 0.09): Primitive[] {
  return [rod([x, y - 0.03, z], [x, y + 0.04, z], r, r, "wBrass", 10), rod([x, y + 0.04, z], [x, y + 0.052, z], r * 0.72, r * 0.72, "wEnd", 10), rod([x, y + 0.06, z], [x + r * 0.45, y + 0.06, z + r * 0.4], 0.012, 0.008, "wPit", 4)];
}

/**
 * A sloping roof in overlapping courses, from the back (yb, zb: high) to the front (yf, zf),
 * with a thick edge, barge boards and a ridge beam.
 */
export function courses(x: number, w: number, yb: number, zb: number, yf: number, zf: number, n: number, tones: [string, string, string], seed: number, cols = 6): Primitive[] {
  const rnd = subRng(seed, "courses"), dy = (yf - yb) / n, dz = (zf - zb) / n, L = Math.hypot(dy, dz), tilt = Math.atan2(dz, dy), out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const cy = yb + dy * (i + 0.55), cz = zb + dz * (i + 0.55);
    // shingles of uneven width, length and thickness: no two joints in line
    for (let left = 0, mean = w / cols; w - left > 0.01;) {
      let cw = mean * (0.6 + rnd() * 0.8);
      if (w - left - cw < mean * 0.5) cw = w - left;
      const long = L * (1.05 + rnd() * 0.45), pickTone = rnd();
      out.push(box(pickTone < 0.2 ? tones[1] : pickTone > 0.92 ? tones[2] : tones[0], cw - 0.028, long, 0.05 + rnd() * 0.035, x - w / 2 + left + cw / 2, cy + (long - L) * 0.3, cz - 0.045 + rnd() * 0.035, 0, tilt));
      left += cw;
    }
    out.push(box("wPit", w - 0.04, 0.035, 0.012, x, yb + dy * (i + 1.1), zb + dz * (i + 1.1) + 0.012, 0, tilt));
    if (tones[2].startsWith("wSlate")) out.push(box(tones[2], w, 0.028, 0.02, x, yb + dy * (i + 1.08), zb + dz * (i + 1.08) + 0.022, 0, tilt));
  }
  const mid: Vec3 = [x, (yb + yf) / 2, (zb + zf) / 2], full = Math.hypot(yf - yb, zf - zb);
  for (const s of [-1, 1]) out.push(box("wTar", 0.11, full + 0.08, 0.11, x + s * (w / 2 + 0.04), mid[1], mid[2] - 0.06, 0, tilt));
  out.push(rod([x - w / 2 - 0.12, yb, zb + 0.02], [x + w / 2 + 0.12, yb, zb + 0.02], 0.085, 0.085, "wTar", 6));
  return out;
}

/** A squared post or beam from a to b with iron straps near its ends. */
export function beam(a: Vec3, b: Vec3, r = 0.085, role = "wTar", strap = true): Primitive[] {
  const at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return [rod(a, b, r, r, role, 4), ...(strap ? [rod(at(0.08), at(0.14), r * 1.18, r * 1.18, "wIron", 4), rod(at(0.86), at(0.92), r * 1.18, r * 1.18, "wIron", 4)] : [])];
}

/** A lamp on a tarred post with an iron arm: it lights the yard while the building works. */
export function lampPost(x: number, y: number, h = 1.3): Primitive[] {
  return [
    ...block("wStoneB", 0.2, 0.2, 0.1, x, y, 0), rod([x, y, 0.08], [x, y, h], 0.05, 0.04, "wTar", 6),
    // a small lantern: iron cup, tapered glass, pointed cap and knob
    cyl("wIron", 0.035, 0.04, x, y, h - 0.02, 6, 0.065), cyl("wPit", 0.035, 0.13, x, y, h + 0.02, 6, 0.06),
    ...tagged(GLOW, [cyl("wLamp", 0.05, 0.13, x, y, h + 0.02, 6, 0.075)]),
    cyl("wIron", 0.12, 0.07, x, y, h + 0.15, 6, 0.02), cyl("wIronHi", 0.022, 0.04, x, y, h + 0.215, 5, 0.01),
  ];
}

/** A heap of `n` rough lumps around (x, y): coal, ore or stone. */
export function heap(roles: string[], n: number, x: number, y: number, spread: number, k: number, rng: Rng): Primitive[] {
  return Array.from({ length: n }, (_, i) => {
    const r = spread * Math.sqrt((i + 0.3) / n), a = i * 2.4;
    return rock(roles[i % roles.length], x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 0.14 + (1 - r / spread) * k * 1.5, k, k * 0.9, k * 0.8, rng, 0.3, 0);
  });
}

/** Living smoke of a chimney, its colour (`role`) telling the product. */
export const fumes = (x: number, y: number, z: number, n: number, r: number, role: string, rng: Rng): Primitive[] => smoke(x, y, z, n, rng, r).map((p) => ({ ...p, role, part: SMOKE_PART }));

/** A ladder from its foot a to its top b, at the true size of an inhabitant. */
export function ladder(a: Vec3, b: Vec3, role = "wTimberHi"): Primitive[] {
  const at = (t: number, dx: number): Vec3 => [a[0] + (b[0] - a[0]) * t + dx, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.14));
  return [...[-0.1, 0.1].map((d) => rod(at(0, d), at(1, d), 0.022, 0.022, role, 4)), ...Array.from({ length: n }, (_, i) => rod(at((i + 0.6) / n, -0.1), at((i + 0.6) / n, 0.1), 0.016, 0.016, role, 4))];
}

/** The bay where belts and arms bring or take the goods: a clear iron apron with pale edges, on the south side. */
export function bay(x: number, y: number, w: number, z = 0.09): Primitive[] {
  return [
    ...block("wIron", w, 0.3, 0.045, x, y, z, "", 0.015), ...[-1, 1].map((s) => box("wOchre", 0.06, 0.3, 0.012, x + s * (w / 2 - 0.05), y, z + 0.045)),
    ...rivets([x - w / 2 + 0.18, y + 0.09, z + 0.05], [x + w / 2 - 0.18, y + 0.09, z + 0.05], 4, 0.028),
  ];
}
