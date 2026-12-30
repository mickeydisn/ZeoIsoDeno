/**
 * The shell shared by the cut buildings of the two peoples of age 4 (outpostsCutCoast.ts, outpostsCutDune.ts). Every body
 * is one footprint (the middle square and an arm to each open side), its walls at x or y = ±H; one roof function for all
 * of them (pitched, vaulted or sagging by its profile): hipped where no way goes on, valleys where two meet, gables at the
 * ends. Every tile is closed up to its roof on its cut sides too, by walls hidden once the tiles stand together. Sides are
 * quarter turns from the front, -y. Pure.
 */
import { box, cyl, type Primitive, Q, rock, rod, turned, type Vec3, flat, type Rng } from "../../homes/homesTools.ts";
import { clip } from "../../research/researchTools.ts";
import type { CutParts } from "../../drawing/cutKit.ts";
import { face035 as face, range } from "../../drawing/shapes.ts";
export { range, face };

export type P = Primitive[];
export const dot = (role: string, x: number, y: number, z: number, r: number, h = r): Primitive => rock(role, x, y, z, r, r, h, () => 0.5, 0, 1);
/** An irregular patch of ground, round at its corners: no square slab. */
export const patch = (role: string, w: number, h: number, rng: Rng): P => range(w * 2).flatMap((i) => range(h * 2).map((j) => flat(role, 0.25 + rng() * 0.09, 0.001 + (i * 7 + j) * 0.00009, 0.004, 9, (-w / 2 + 0.25 + i * 0.5) * (0.9 + rng() * 0.08), (-h / 2 + 0.25 + j * 0.5) * (0.9 + rng() * 0.08), rng() * 3)));
/** A flat round band. */
export const ring = (role: string, r: number, x: number, y: number, z: number, h = 0.05, sides = 16): Primitive => cyl(role, r, h, x, y, z, sides);
export const N = 0, E = 1, S = 2, W = 3;
export const H = 1.13, T = 0.16, F = -H - T / 2;

export type Look = "win" | "door" | "tech" | "plain" | "stub";
export type Profile = "pitch" | "vault" | "sag";

export interface Style {
  /** Top of the walls. */
  h: number;
  wall: string;
  seam: string;
  base: string;
  post: string;
  /** The roles of the roof: by course (shingles, strakes) or by stripe (cloth). */
  roof: readonly string[];
  stripes?: boolean;
  /** One role to a course: the strakes of a hull. */
  strakes?: boolean;
  ridge: string;
  rise: number;
  profile: Profile;
  /** What stands on a length of wall: `mid` and `len` along x, the face at y = F. */
  dress: (look: Exclude<Look, "stub">, mid: number, len: number, h: number) => P;
  /** The marks of the wall itself (boards, courses), along a length of it. */
  skin: (mid: number, len: number, h: number) => P;
  corner: (x: number, y: number, h: number) => P;
  /** What adorns a gable, at y = -H, its top at `top`. */
  eye: (h: number, top: number) => P;
}

export function shellOf(st: Style) {
  const R = st.profile === "vault" ? 1.25 : 1.32;
  const f = (t: number) => st.profile === "pitch" ? 1 - t : st.profile === "sag" ? Math.max(0, 1 - t) ** 1.4 : (Math.sqrt(1 - 0.94 * t * t) - Math.sqrt(0.06)) / (1 - Math.sqrt(0.06));
  const e = st.h - st.rise * f(H / R);
  /** The height of the roof at `d` from its ridge. */
  const zr = (d: number) => e + st.rise * f(Math.min(Math.abs(d), R) / R);
  const top = e + st.rise;
  const steps = st.profile === "pitch" ? 6 : 8;

  function wall(s: number, u0: number, u1: number, look: Look): P {
    const [a, b] = s === S || s === W ? [-u1, -u0] : [u0, u1], mid = (a + b) / 2, len = b - a, h = st.h;
    const out: P = [box(st.wall, len, T, h, mid, -H, 0), box(st.post, len, T + 0.07, 0.07, mid, -H, h - 0.05), ...st.skin(mid, len, h)];
    if (look !== "door") out.push(box(st.base, len, T + 0.08, 0.16, mid, -H, 0));
    if (look !== "stub") out.push(...st.dress(look, mid, len, h));
    return turned(out, s * Q);
  }

  /** Which sides bear a ridge: the open ones, and the gables of a house alone or of an end. */
  const arms = (open: readonly number[]) => {
    const ends = open.length === 0 ? [N, S] : open.length === 1 ? [(open[0] + 2) % 4] : [];
    return { ends, all: [...open, ...ends] };
  };

  /** The roof at (x, y) inside the footprint. */
  function height(open: readonly number[]): (x: number, y: number) => number {
    const { all } = arms(open);
    return (x, y) => {
      const toward = [-y, x, y, -x], s = toward.indexOf(Math.max(...toward));
      return zr(all.includes(s) ? (s % 2 ? y : x) : toward[s]);
    };
  }

  function roof(open: readonly number[]): P {
    const { ends, all } = arms(open), out: P = [];
    for (const s of [N, E, S, W]) {
      const part: P = [], at = (u: number, v: number, z: number): Vec3 => [u, -v, z];
      const len = open.includes(s) ? 1.5 : R + 0.03;
      for (let i = 0; i < steps; i++) {
        const d0 = i * R / steps, d1 = (i + 1) * R / steps, z0 = zr(d0), z1 = zr(d1) + (st.stripes ? 0.006 : 0.035);
        if (all.includes(s)) {
          // the two slopes of an arm, cut on the diagonals at the middle
          for (const k of [-1, 1]) {
            const band = [at(k * d0, 0, z0), at(k * d1, 0, z1), at(k * d1, len, z1), at(k * d0, len, z0)];
            const cut = clip(band, (p) => -p[1] - k * p[0]);
            for (let c = 0; c * 0.25 < len; c++) {
              const piece = clip(clip(cut, (p) => -p[1] - c * 0.25), (p) => (c + 1) * 0.25 + p[1]);
              const role = st.stripes ? st.roof[c % st.roof.length] : st.roof[(st.strakes ? i : i * 3 + c + (i % 2)) % st.roof.length];
              if (piece.length > 2) part.push(...face(role, piece, 0.04));
            }
          }
        } else {
          // a hip: one slope facing its side
          const band = [at(-d0, d0, z0), at(d0, d0, z0), at(d1, d1, z1), at(-d1, d1, z1)];
          for (let c = -6; c < 6; c++) {
            const piece = clip(clip(band, (p) => p[0] - c * 0.25), (p) => (c + 1) * 0.25 - p[0]);
            const role = st.stripes ? st.roof[(c + 12) % st.roof.length] : st.roof[(st.strakes ? i : i * 3 + c + 12) % st.roof.length];
            if (piece.length > 2) part.push(...face(role, piece, 0.04));
          }
        }
      }
      if (all.includes(s)) {
        part.push(rod(at(0, 0, top + 0.035), at(0, len, top + 0.035), 0.055, 0.055, st.ridge, 6));
        for (const k of [-1, 1]) part.push(rod(at(k * R, R * 0.999, zr(R) + 0.02), at(k * R, len, zr(R) + 0.02), 0.03, 0.03, st.ridge, 4));
      } else part.push(rod(at(-R, R, zr(R) + 0.02), at(R, R, zr(R) + 0.02), 0.03, 0.03, st.ridge, 4));
      out.push(...turned(part, s * Q));
    }
    // the hips and the valleys, on the diagonals
    for (const [x, y, a, b] of [[-1, -1, N, W], [1, -1, N, E], [1, 1, S, E], [-1, 1, S, W]]) {
      if (all.includes(a) !== all.includes(b)) continue;
      for (let i = 0; i < steps; i++) {
        const d0 = i * R / steps, d1 = (i + 1) * R / steps;
        out.push(rod([x * d0, y * d0, zr(d0) + 0.035], [x * d1, y * d1, zr(d1) + 0.05], 0.035, 0.035, st.ridge, 4));
      }
    }
    for (const s of ends) {
      const us = range(13).map((i) => -H + i * H / 6), part: P = [];
      part.push(...face(st.wall, [[-H, -H, st.h - 0.05], [H, -H, st.h - 0.05], ...[...us].reverse().map((u): Vec3 => [u, -H, zr(u) - 0.01])], 0.09));
      for (let i = 0; i < steps; i++) {
        for (const k of [-1, 1]) part.push(rod([k * i * R / steps, -R - 0.03, zr(i * R / steps) + 0.02], [k * (i + 1) * R / steps, -R - 0.03, zr((i + 1) * R / steps) + 0.03], 0.04, 0.04, st.ridge, 4));
      }
      part.push(box(st.seam, H * 1.9, 0.03, 0.05, 0, -H - 0.07, st.h - 0.02), dot(st.ridge, 0, -R, top + 0.09, 0.07), ...st.eye(st.h, top));
      out.push(...turned(part, s * Q));
    }
    return out;
  }

  /** A wall on a cut side, at x or y = c, from a to b, its face turned to `dir`. */
  function inner(z: (x: number, y: number) => number, axis: "x" | "y", c: number, a: number, b: number, dir: number): P {
    const at = (u: number, h: number, d = 0): Vec3 => axis === "x" ? [c + d * dir, u, h] : [u, c + d * dir, h];
    const high = (u: number) => (axis === "x" ? z(c, u) : z(u, c)) - 0.04;
    const marks = [a, -0.55, -0.45, 0, 0.45, 0.55, b].filter((u) => u >= a && u <= b).sort((p, q) => p - q);
    const us = marks.slice(1).flatMap((q, i) => {
      const p = marks[i], n = Math.ceil((q - p) / 0.25 - 1e-6);
      return range(n).map((j) => p + (q - p) * j / n);
    }).concat(b);
    const out: P = [], bar = (u: number, v: number, z0: number, z1: number, d: number, role: string) => out.push(...face(role, [at(u, z0, d), at(v, z0, d), at(v, z1, d), at(u, z1, d)], 0.012));
    for (let i = 0; i + 1 < us.length; i++) {
      const u = us[i], v = us[i + 1];
      out.push(...face(st.wall, [at(u, 0), at(v, 0), at(v, high(v)), at(u, high(u))], 0.035));
      bar(u, v, 0, 0.16, 0.03, st.base);
      bar(u, v, st.h - 0.07, st.h, 0.028, st.post);
      out.push(rod(at(u, high(u)), at(v, high(v)), 0.02, 0.02, st.seam, 4));
    }
    for (let u = a + 0.12; u < b - 0.05; u += 0.25) bar(u - 0.012, u + 0.012, 0.16, st.h - 0.07, 0.022, st.seam);
    // a lit window in the middle of each tile it spans
    for (const u of [-0.8, 0, 0.8].filter((u) => u - 0.2 > a && u + 0.2 < b)) {
      bar(u - 0.19, u + 0.19, 0.36, 0.76, 0.03, st.post);
      bar(u - 0.14, u + 0.14, 0.41, 0.71, 0.038, "flameB");
      bar(u - 0.012, u + 0.012, 0.41, 0.71, 0.046, st.post);
    }
    for (const u of [a, -0.55, -0.45, 0.45, 0.55, b].filter((u) => u >= a && u <= b)) {
      const p = at(u, 0);
      out.push(box(st.post, 0.09, 0.09, Math.max(0.1, high(u) - 0.02), p[0], p[1], 0));
    }
    return out;
  }

  function cuts(open: readonly number[]): P {
    const has = (s: number) => open.includes(s), I = H - T / 2 - 0.02, z = height(open);
    return (["x", "y"] as const).flatMap((axis) => {
      const [lo, hi] = axis === "x" ? [N, S] : [W, E], [near, far] = axis === "x" ? [W, E] : [N, S];
      const a = has(lo) ? -1.49 : -I, b = has(hi) ? 1.49 : I;
      return [[-0.55, 1], [-0.45, -1], [0.45, 1], [0.55, -1], ...has(near) ? [[-1.45, -1]] : [], ...has(far) ? [[1.45, 1]] : []].flatMap(([c, dir]) => inner(z, axis, c, a, b, dir));
    });
  }

  /** The body on the sides `open`: its walls with the look `looks` gives each tile of each, posts, cut walls and roof. */
  function body(open: readonly number[], looks: (side: number, tile: -1 | 0 | 1) => Look): P {
    const has = (s: number) => open.includes(s), out: P = [];
    const slab = (x0: number, x1: number, y0: number, y1: number) => box("dark", x1 - x0, y1 - y0, 0.012, (x0 + x1) / 2, (y0 + y1) / 2, 0);
    out.push(slab(-H, H, -H, H));
    if (has(N)) out.push(slab(-H, H, -1.5, -H));
    if (has(S)) out.push(slab(-H, H, H, 1.5));
    if (has(W)) out.push(slab(-1.5, -H, -H, H));
    if (has(E)) out.push(slab(H, 1.5, -H, H));
    for (const s of [N, E, S, W]) {
      const [lo, hi] = s === N || s === S ? [W, E] : [N, S];
      if (!has(s)) {
        const from = has(lo) ? -1.5 : -H, to = has(hi) ? 1.5 : H;
        out.push(...wall(s, from, -0.5, has(lo) ? looks(s, -1) : "stub"), ...wall(s, -0.5, 0.5, looks(s, 0)), ...wall(s, 0.5, to, has(hi) ? looks(s, 1) : "stub"));
      } else {
        if (has(lo)) out.push(...wall(s, -1.5, -H, "stub"));
        if (has(hi)) out.push(...wall(s, H, 1.5, "stub"));
      }
    }
    for (const [x, y, a, b] of [[-H, -H, N, W], [H, -H, N, E], [H, H, S, E], [-H, H, S, W]]) if (has(a) === has(b)) out.push(...st.corner(x, y, st.h));
    return [...out, ...cuts(open), ...roof(open)];
  }

  /**
   * The parts of a body: alone, its end, its rows (looks west then east, and what each roof bears), bend and T (what
   * stands on the meeting of the ridges).
   */
  function parts(o: { rows: readonly (readonly [Look, Look])[]; row: (at: number) => P; lone: () => P; end: () => P; knot: () => P }): CutParts {
    return {
      Lone: () => [...body([], (s) => s === N ? "door" : s === W ? "win" : s === E ? "tech" : "plain"), ...o.lone()],
      End: () => [...body([S], (s) => s === N ? "door" : "win"), ...o.end()],
      Line: (_, at) => [...body([N, S], (s) => o.rows[at][s === W ? 0 : 1]), ...o.row(at)],
      Turn: () => [...body([E, S], (s, t) => t === 0 ? (s === N ? "door" : "win") : "tech"), ...o.knot()],
      Fork: () => [...body([N, E, S], (_, t) => t === 0 ? "door" : "win"), ...o.knot()],
    };
  }

  /** The back and the sides of the end of a wing, under what stands on each. */
  const wing = (front: Look = "door"): P => body([S], (s, t) => s === N ? (t ? "tech" : front) : t === 0 ? "win" : "plain");
  const bend = (): P => body([E, S], (s, t) => t === 0 ? (s === N ? "door" : "win") : "tech");
  const fork = (): P => body([N, E, S], (_, t) => t === 0 ? "door" : "win");

  return { body, parts, wing, bend, fork, zr, top };
}

// ---------- the pieces of roofs and turrets both peoples use ----------

/** A round or many-sided dome: springing at z, radius r, rising h. */
export const dome = (role: string, x: number, y: number, z: number, r: number, h: number, sides = 16): Primitive => ({
  shape: "lathe", sides, role, pos: [x, y, z], profile: [...range(8).map((i): [number, number] => [r * Math.cos(i / 8 * Q), h * Math.sin(i / 8 * Q)]), [0, h]],
});
/** The ribs of a dome, down its meridians. */
export const ribs = (role: string, x: number, y: number, z: number, r: number, h: number, n: number, k = 0.022): P =>
  range(n).flatMap((i) => {
    const a = i / n * Q * 4, at = (j: number): Vec3 => [x + Math.cos(a) * r * Math.cos(j / 8 * Q) * 1.02, y + Math.sin(a) * r * Math.cos(j / 8 * Q) * 1.02, z + h * Math.sin(j / 8 * Q) * 1.01];
    return range(8).map((j) => rod(at(j), at(j + 1), k, k, role, 4));
  });
/** A cone of boards, tiles or cloth, in alternating gores. */
export function cone(roles: readonly string[], x: number, y: number, z: number, r: number, h: number, n: number, ridge: string): P {
  const out: P = [], at = (i: number, k: number, v: number): Vec3 => [x + Math.cos(i / n * Q * 4) * r * k, y + Math.sin(i / n * Q * 4) * r * k, z + h * v];
  for (let i = 0; i < n; i++) {
    out.push(...face(roles[i % roles.length], [at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, 0.45, 0.45), at(i, 0.45, 0.45)]), ...face(roles[i % roles.length], [at(i, 0.45, 0.45), at(i + 1, 0.45, 0.45), at(i + 1, 0.03, 1), at(i, 0.03, 1)]));
    out.push(rod(at(i, 1.01, 0), at(i + 1, 1.01, 0), 0.028, 0.028, ridge, 4), rod(at(i, 1, 0.01), at(i, 0.45, 0.46), 0.016, 0.016, ridge, 4));
  }
  out.push(cyl(ridge, 0.07, 0.1, x, y, z + h - 0.03, 8, 0.03));
  return out;
}
/** A square pyramid of courses, half side w. */
export function pyramid(roles: readonly string[], x: number, y: number, z: number, w: number, h: number, ridge: string): P {
  const out: P = [], n = 4;
  for (let s = 0; s < 4; s++) {
    const part: P = [];
    for (let i = 0; i < n; i++) {
      const a = w * (1 - i / n), b = w * (1 - (i + 1) / n), z0 = z + h * i / n, z1 = z + h * (i + 1) / n;
      part.push(...face(roles[i % roles.length], [[-a, -a, z0 + 0.03], [a, -a, z0 + 0.03], [b, -b, z1], [-b, -b, z1]], 0.035));
    }
    part.push(rod([-w, -w, z], [w, -w, z], 0.03, 0.03, ridge, 4), rod([-w, -w, z + 0.03], [0, 0, z + h + 0.01], 0.032, 0.032, ridge, 4));
    out.push(...turned(part, s * Q).map((p) => shift(p, x, y)));
  }
  out.push(cyl(ridge, 0.06, 0.09, x, y, z + h - 0.03, 8, 0.03));
  return out;
}
const shift = (p: Primitive, x: number, y: number): Primitive => ({ ...p, pos: [(p.pos?.[0] ?? 0) + x, (p.pos?.[1] ?? 0) + y, p.pos?.[2] ?? 0] }) as Primitive;
/** A pole and its pennant. */
export const pennant = (x: number, y: number, z: number, h: number, pole: string, cloth: string): P => [
  rod([x, y, z], [x, y, z + h], 0.022, 0.015, pole, 5), ...face(cloth, [[x + 0.02, y, z + h], [x + 0.4, y, z + h - 0.09], [x + 0.02, y, z + h - 0.18]]), dot("flameB", x, y, z + h + 0.03, 0.035),
];
