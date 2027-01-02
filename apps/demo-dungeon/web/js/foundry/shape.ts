/**
 * The shape of the tracks of « La Fonderie »: the middle line of each piece (straight, round, steep, and the figures of
 * figure.ts), samples of it for what rides, and what is built along it: slats, brass rails, legs, masts. No drawing, no page.
 */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { eased, hump, profile, RINGS, soft, type Steep, steepOf, TALL, TWIST } from "./figure.ts";
import { type Look, postOf } from "./looks.ts";
import type { P3, Solid } from "./solid.ts";
import { back, clash, spread } from "./ground.ts";
import { dirAt, dirOf, groundOf, heading, passes, stepOf } from "./track.ts";
import { CLEAR, FALL, fallFor, type Plant, STEP, spanOf, type Track, turnsOver } from "./types.ts";

export type { P3 };
/** The top of the slats over the ground it follows; half their width; how high a jump flies. */
export const UP = 0.2, HALF = 0.24, FLY = 1;
/** Part of a jump piece spent on the trampoline before it flies. */
export const TAKEOFF = 0.2;
const RAIL = 0.07, DEEP = 0.11, SLEEPER = 0x8a6a4a;
/** How much a wide curve leans, and a short one. */
const LEAN = 0.5, TIP = 0.24;
/** Numbers of one sample: x, y, z, the side of the track (sx, sy), and how far it is rolled over (its left side up). */
export const STRIDE = 6;

export function centre(p: Plant, cell: number, h: number): P3 {
  const { x, y, w } = p.grid;
  return [x + cell % w + 0.5, y + Math.floor(cell / w) + 0.5, h * LEVEL_Z + UP];
}
const flat = (a: P3, b: P3): [number, number] => {
  const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
const lerp = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Between piece k and k + 1. */
function joint(p: Plant, t: Track, k: number): P3 {
  const q = t.path[k], n = t.path[k + 1], a = centre(p, q.cell, q.h), b = centre(p, n.cell, n.h);
  if (spanOf(q.make) > 1) { const [dx, dy] = flat(a, b); return [b[0] - dx * 0.5, b[1] - dy * 0.5, passes(p, q, n) * LEVEL_Z + UP]; }
  const m = lerp(a, b, 0.5);
  m[2] = passes(p, q, n) * LEVEL_Z + UP;
  return m;
}
/** The tile beside an end of the track that it comes from or goes to; undefined: none. */
function neighbour(p: Plant, t: Track, k: number, end: 0 | 1): number {
  const q = t.path[k], to = end ? t.to : t.from;
  if (!end && t.first !== undefined) return stepOf(p.grid, q.cell, back(t.first));
  if (!to) return stepOf(p.grid, q.cell, heading(p, t));
  if ("port" in to) return stepOf(p.grid, q.cell, p.ports[to.port].toward);
  const other = p.tracks.find((o) => o.id === to.track)?.path[to.piece];
  return other ? stepOf(p.grid, q.cell, dirOf(p.grid, q.cell, other.cell)) : -1;
}
/** Where piece k is come into, its middle, and where it is left. */
export function ends(p: Plant, t: Track, k: number): [P3, P3, P3] {
  const q = t.path[k], c = centre(p, q.cell, q.h);
  const edge = (end: 0 | 1): P3 => {
    const n = neighbour(p, t, k, end);
    if (n < 0) {
      // (the edge of the map: on to the side of its tile)
      if (!end || t.to) return c;
      const d = heading(p, t);
      return [c[0] + [0.5, 0, -0.5, 0][d], c[1] + [0, 0.5, 0, -0.5][d], c[2]];
    }
    const m = lerp(c, centre(p, n, q.h), 0.5);
    m[2] = c[2];
    return m;
  };
  const a = k > 0 ? joint(p, t, k - 1) : edge(0);
  let b: P3;
  if (k < t.path.length - 1) b = joint(p, t, k);
  else {
    b = edge(1);
    b[2] -= fallFor(q) * LEVEL_Z;
    const long = spanOf(q.make) - 0.5;
    if (long > 1) { const [dx, dy] = flat(a, c); b = [c[0] + dx * long, c[1] + dy * long, b[2]]; }
  }
  return [a, c, b];
}
/** The wide curve piece `k` is part of: its first piece, its middle, where it is come into and left; undefined: none, or one cut short. */
function wide(p: Plant, t: Track, k: number): { k0: number; c: P3; a: P3; b: P3 } | undefined {
  const { arc } = t.path[k];
  if (!arc) return undefined;
  const k0 = k - arc + 1, three = [0, 1, 2].map((i) => t.path[k0 + i]);
  if (k0 < 0 || three.some((q, i) => q?.arc !== i + 1 || q.make !== "belt")) return undefined;
  const a = ends(p, t, k0)[0], b = ends(p, t, k0 + 2)[2], first = three[0].cell, mid = three[1].cell, last = three[2].cell;
  const d = dirOf(p.grid, first, mid), e = dirOf(p.grid, mid, last);
  if (d === e || dirAt(p, t, k0) !== d || (k0 + 2 === t.path.length - 1 ? exitOf(p, t) : dirAt(p, t, k0 + 3)) !== e) return undefined;
  // (level, or two levels up or down in one slope: else the ground bent it)
  const hs = three.map((q, i) => q.h + (bridges(p, t, k0 + i) ? 1 : 0)), rise = Math.round((b[2] - a[2]) / LEVEL_Z);
  if (hs[0] !== hs[1] || (rise ? Math.abs(rise) !== 2 || hs[2] - hs[0] !== rise / 2 : hs[2] !== hs[0])) return undefined;
  const [ex, ey] = flat(centre(p, mid, 0), centre(p, last, 0));
  return { k0, a, b, c: [a[0] + ex * 1.5, a[1] + ey * 1.5, a[2]] };
}
/** The way a finished or unfinished track leaves its last piece. */
function exitOf(p: Plant, t: Track): number {
  const cell = t.path[t.path.length - 1].cell, n = neighbour(p, t, t.path.length - 1, 1);
  return n < 0 ? heading(p, t) : dirOf(p.grid, cell, n);
}
/** How a track runs between two pieces: how steep each is on that side (for a length of one; no end: a steep piece), and how it bends. */
interface Side { slope: number; bend: number }
const SLANT = 1.5 * Math.PI / 2, CORNER = Math.PI / 4;
const turnAt = (a: P3, c: P3, b: P3): number => { const n = (c[0] - a[0]) * (b[1] - c[1]) - (c[1] - a[1]) * (b[0] - c[0]); return Math.abs(n) < 0.01 ? 0 : Math.sign(n); };
function sideOf(p: Plant, t: Track, k: number, end: 0 | 1): Side {
  const q = t.path[k];
  if (!q) return { slope: 0, bend: 0 };
  // (come into and left on the level)
  if (q.make === "elevator") return { slope: 0, bend: 0 };
  if (q.make in FALL) return { slope: -Math.sign(fallFor(q)) * Infinity, bend: 0 };
  if (q.make !== "belt") return { slope: 0, bend: 0 };
  const arc = wide(p, t, k);
  if (arc) return { slope: (arc.b[2] - arc.a[2]) / SLANT, bend: turnAt(arc.a, [arc.a[0] + arc.b[0] - arc.c[0], arc.a[1] + arc.b[1] - arc.c[1], 0], arc.b) * LEAN };
  const [a, c, b] = ends(p, t, k), turn = turnAt(a, c, b);
  const slope = sinks(p, t, k, a, c, b) ? (end ? b[2] - c[2] : c[2] - a[2]) * 2 : b[2] - a[2];
  return { slope: turn ? slope / CORNER : slope, bend: turn * TIP };
}
/** Both ends are over the middle. */
const dips = (a: P3, c: P3, b: P3) => a[2] > c[2] + 0.01 && b[2] > c[2] + 0.01;
/** Another track is so low over piece `k` that it cannot be a level higher. */
const pressed = (p: Plant, t: Track, k: number) => clash(p, t.path[k].cell, t.path[k].h + CLEAR, t.path[k].h + CLEAR - 1);
/** A hollow of one tile in the ground: the track goes straight over it, on a longer leg, unless another one is too low over it. */
const bridges = (p: Plant, t: Track, k: number): boolean => dips(...ends(p, t, k)) && !pressed(p, t, k);
/** It goes down into the hollow all the same. */
const sinks = (p: Plant, t: Track, k: number, a: P3, c: P3, b: P3): boolean => dips(a, c, b) && pressed(p, t, k);
const least = (a: number, b: number) => a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a), Math.abs(b));
/** How steep, and how far over, the track is where piece `k - 1` gives way to `k`: the same for both, so that they meet without a break. */
function between(p: Plant, t: Track, k: number): Side {
  if (k <= 0) return { slope: 0, bend: 0 };
  const a = sideOf(p, t, k - 1, 1);
  if (k >= t.path.length) return { slope: t.to || !Number.isFinite(a.slope) ? 0 : a.slope, bend: 0 };
  const b = sideOf(p, t, k, 0);
  return { slope: least(a.slope, b.slope), bend: least(a.bend, b.bend) };
}
/** How far over a bend leans at `f`, from what it has at its start to what it has at its end. */
function leaning(most: number, from: number, to: number, f: number): number {
  return f < 0.5 ? from + (most - from) * soft(f / 0.45) : to + (most - to) * soft((1 - f) / 0.45);
}
/** How far a twist has turned at `f`: it begins and ends gently. */
const turnOf = (f: number) => soft(f) * Math.PI * 2;
/** The steep pieces one after the other that piece `k` is part of, all going the same way, as one slope. */
function slopeOf(p: Plant, t: Track, k: number): { z: number; before: number; slope: Steep } {
  const way = Math.sign(fallFor(t.path[k])), same = (i: number) => !!t.path[i] && t.path[i].make !== "elevator" && Math.sign(fallFor(t.path[i])) === way;
  let i = k, j = k, before = 0, long = 0;
  while (same(i - 1)) i--;
  while (same(j + 1)) j++;
  for (let n = i; n <= j; n++) long += spanOf(t.path[n].make), before += n < k ? spanOf(t.path[n].make) : 0;
  const z = ends(p, t, i)[0][2], tilt = (n: number) => Math.atan(Math.abs(between(p, t, n).slope));
  return { z, before, slope: steepOf(ends(p, t, j)[2][2] - z, long, tilt(i), tilt(j + 1)) };
}
/** One point of the middle line: where it is, the side of the track there (flat), how far over it is. */
type Spot = [x: number, y: number, z: number, sx: number, sy: number, roll: number];
/** Piece `k` as a line: its point at `f` (0 to 1), and how many steps show it round. */
function curveOf(p: Plant, t: Track, k: number): { n: number; at(f: number): Spot } {
  const q = t.path[k], [a, c, b] = ends(p, t, k), arc = wide(p, t, k), [dx, dy] = flat(a, b), line = RINGS[q.make], sunk = sinks(p, t, k, a, c, b);
  /** A quarter of a circle about m, from u to v, and its slope and lean between the pieces beside it. */
  const round = (m: P3, u: P3, v: P3, first: number, after: number, long: number, lean: number) => {
    const turn = Math.sign((u[0] - m[0]) * (v[1] - m[1]) - (u[1] - m[1]) * (v[0] - m[0])), from = between(p, t, first), to = between(p, t, after);
    return (f: number): Spot => {
      const o = Math.cos(f * Math.PI / 2), i = Math.sin(f * Math.PI / 2), x = (u[0] - m[0]) * o + (v[0] - m[0]) * i, y = (u[1] - m[1]) * o + (v[1] - m[1]) * i, r = Math.hypot(x, y);
      return [m[0] + x, m[1] + y, u[2] + eased(v[2] - u[2], from.slope * long, to.slope * long, f), -turn * x / r, -turn * y / r, -leaning(turn * lean, from.bend, to.bend, f)];
    };
  };
  if (q.make === "elevator") {
    // (in to the middle, straight up, out at the top: the corners a little round)
    const part = (f: number, from: number, to: number) => Math.max(0, Math.min(1, (f - from) / (to - from)));
    return { n: 30, at: (f) => {
      const inn = part(f, 0, 0.3), out = part(f, 0.7, 1), rise = soft(part(f, 0.24, 0.76));
      return [a[0] + (c[0] - a[0]) * inn + (b[0] - c[0]) * out, a[1] + (c[1] - a[1]) * inn + (b[1] - c[1]) * out, a[2] + (b[2] - a[2]) * rise, -dy, dx, 0];
    } };
  }
  if (arc) {
    const at = round(arc.c, arc.a, arc.b, arc.k0, arc.k0 + 3, SLANT, LEAN);
    return { n: 8, at: (f) => at((k - arc.k0 + f) / 3) };
  }
  if (line) {
    return { n: q.make === "loop" ? 96 : 128, at: (f) => {
      const i = Math.min(line.length - 2, Math.floor(f * (line.length - 1))), [x, y, z] = lerp(line[i], line[i + 1], f * (line.length - 1) - i);
      return [a[0] + dx * x - dy * y, a[1] + dy * x + dx * y, a[2] + z, -dy, dx, 0];
    } };
  }
  const on = (f: number, z: number): Spot => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, z, -dy, dx, 0];
  if (q.make in FALL) {
    const { z, before, slope } = slopeOf(p, t, k), span = spanOf(q.make);
    return { n: Math.max(28, 12 * span), at: (f) => on(f, z + profile(slope, before + f * span)) };
  }
  if (q.make === "jump") {
    return { n: 20, at: (f) => {
      const u = Math.max(0, (f - TAKEOFF) / (1 - TAKEOFF)), at = f <= TAKEOFF ? lerp(a, c, f / TAKEOFF) : lerp(c, b, u);
      return [at[0], at[1], at[2] + 4 * FLY * u * (1 - u), -dy, dx, 0];
    } };
  }
  if (q.make === "twist") {
    return { n: 64, at: (f) => {
      const o = turnOf(f), s = TWIST * Math.sin(o), at = on(f, a[2] + TWIST * (1 - Math.cos(o)));
      return [at[0] - dy * s, at[1] + dx * s, at[2], -dy, dx, o];
    } };
  }
  if (q.make === "hill") return { n: 36, at: (f) => on(f, a[2] + hump(f)) };
  if (turnAt(a, c, b) && !sunk) return { n: 10, at: round([a[0] + b[0] - c[0], a[1] + b[1] - c[1], 0], a, b, k, k + 1, CORNER, TIP) };
  const from = between(p, t, k).slope, to = between(p, t, k + 1).slope;
  const height = sunk ? (f: number) => f < 0.5 ? a[2] + eased(c[2] - a[2], from / 2, 0, f * 2) : c[2] + eased(b[2] - c[2], 0, to / 2, f * 2 - 1) : (f: number) => a[2] + eased(b[2] - a[2], from, to, f);
  if (turnAt(a, c, b)) {
    const bend = round([a[0] + b[0] - c[0], a[1] + b[1] - c[1], 0], a, b, k, k + 1, CORNER, TIP);
    return { n: 12, at: (f) => { const at = bend(f); at[2] = height(f); return at; } };
  }
  return { n: Math.abs(a[2] - b[2]) < 0.01 && !sunk ? 2 : 12, at: (f) => on(f, height(f)) };
}
/** The point at `f` (0 to 1) of piece `k`, on its middle line. */
export function along(p: Plant, t: Track, k: number, f: number): P3 {
  const [x, y, z] = curveOf(p, t, Math.max(0, Math.min(k, t.path.length - 1))).at(f);
  return [x, y, z];
}
/** Piece k as points evenly spread in `f`, each with the side of the track: what rides reads them without making anything. */
export function sample(p: Plant, t: Track, k: number): Float32Array {
  const { n, at } = curveOf(p, t, k), out = new Float32Array((n + 1) * STRIDE);
  for (let i = 0; i <= n; i++) out.set(at(i / n), i * STRIDE);
  return out;
}
export interface Built {
  /** The slats: uv.x runs along the track. */
  deck: Solid;
  /** Rails, sides, legs. */
  frame: Solid;
}
export interface Colors { rail: number; side: number; deck: number; /** The pieces where a ride is too strong: red. */ hot?: Set<number>; /** The rails of a section of the ground, by its id: they keep their colour. */ fixed?: ReadonlyMap<number, number> }

const cross = (a: P3, b: P3): P3 => {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
/** Points across the track at each sample: `o` to its left, `u` over it, square to the way it goes there. */
export function across(s: Float32Array): ((o: number, u: number) => P3)[] {
  const n = s.length / STRIDE - 1, at = (i: number, d: number) => s[i * STRIDE + d];
  return Array.from({ length: n + 1 }, (_, i) => {
    const j = i * STRIDE, c = Math.cos(s[j + 5]), e = Math.sin(s[j + 5]), side: P3 = [s[j + 3] * c, s[j + 4] * c, e];
    // (at an end, as the curve goes there, not as its first step does: the next piece begins just so)
    const way = (d: number) => i > 0 && i < n ? at(i + 1, d) - at(i - 1, d) : i ? 3 * at(n, d) - 4 * at(n - 1, d) + at(n - 2, d) : 4 * at(1, d) - 3 * at(0, d) - at(2, d);
    const up = cross([way(0), way(1), way(2)], side);
    return (o: number, u: number): P3 => [s[j] + side[0] * o + up[0] * u, s[j + 1] + side[1] * o + up[1] * u, s[j + 2] + side[2] * o + up[2] * u];
  });
}
/** A darker shade of a colour. */
const dim = (hex: number, k: number): number => (((hex >> 16) * k) << 16) | ((((hex >> 8) & 255) * k) << 8) | ((hex & 255) * k);
/** What a track stands on, on one tile: by its style two posts with braces, a wooden trestle, or one column. */
function leg(p: Plant, out: Solid, cell: number, at: P3, sx: number, sy: number, look: Look = {}): void {
  const { style, post } = look, mono = style === "mono", main = postOf(look);
  const floor = groundOf(p, cell) * LEVEL_Z, top = at[2] - (mono ? BEAM : DEEP), x = at[0], y = at[1], low = top - floor < 0.25;
  if (mono) {
    // (one column, its head under the beam, its foot on the ground)
    out.round(dim(main, 0.7), x, y, floor, floor + (low ? 0.03 : 0.1), 0.2, 0.17, 10);
    out.round(main, x, y, floor, top, low ? 0.1 : 0.1, low ? 0.1 : 0.075, 10, false);
    if (!low) out.round(main, x, y, top - 0.16, top, 0.075, 0.16, 10);
    return;
  }
  if (style === "wood") return trestle(out, x, y, sx, sy, floor, top, main);
  const foot = post === undefined ? 0x4a3f66 : dim(main, 0.6), brace = post === undefined ? 0xc8743a : dim(main, 0.8);
  if (low) return out.turned(post === undefined ? 0x5b5270 : foot, x, y, sx, sy, -0.24, 0.24, -0.08, 0.08, floor, top);
  for (const v of [-0.22, 0.22]) {
    out.turned(main, x + sx * v, y + sy * v, sx, sy, -0.045, 0.045, -0.045, 0.045, floor, top);
    out.turned(foot, x + sx * v, y + sy * v, sx, sy, -0.09, 0.09, -0.09, 0.09, floor, floor + 0.07);
  }
  for (let z = top - 0.04; z > floor + 0.2; z -= 0.64) out.turned(brace, x, y, sx, sy, -0.22, 0.22, -0.03, 0.03, z - 0.05, z);
}
/** A trestle of an old wooden coaster: two leaning timbers, a cap under the rails, and a cross between each two ties. */
function trestle(out: Solid, x: number, y: number, sx: number, sy: number, floor: number, top: number, main: number): void {
  const tall = top - floor, dark = dim(main, 0.66), pale = dim(main, 0.84), spread = Math.min(0.2, tall * 0.07);
  out.turned(dark, x, y, sx, sy, -0.36, 0.36, -0.055, 0.055, Math.max(floor, top - 0.1), top);
  if (tall < 0.25) return;
  const at = (v: number, z: number): P3 => { const w = (0.2 + spread * (top - z) / tall) * v; return [x + sx * w, y + sy * w, z]; };
  for (const v of [-1, 1]) {
    const [fx, fy] = at(v, floor);
    out.turned(0x8f887c, fx, fy, sx, sy, -0.09, 0.09, -0.09, 0.09, floor, floor + 0.07), out.beam(main, at(v, floor), at(v, top - 0.1), 0.05);
  }
  const bays = Math.max(1, Math.round(tall / 0.7)), step = (tall - 0.14) / bays;
  for (let i = 0; i < bays; i++) {
    const lo = floor + 0.07 + i * step, hi = lo + step;
    out.beam(pale, at(-1, lo), at(1, hi), 0.026), out.beam(dark, at(1, lo), at(-1, hi), 0.026);
    if (i) out.beam(main, at(-1.2, lo), at(1.2, lo), 0.034);
  }
}
/** The beam of a monorail: half its width, and how deep it goes. */
const WIDE = 0.12, BEAM = 0.2;
/** One track added to what is built, from piece `from` on. */
export function build(p: Plant, t: Track, out: Built, colors: Colors, from = 0): void {
  const mono = t.look?.style === "mono", wood = t.look?.style === "wood", timber = dim(postOf(t.look), 0.8);
  for (let k = from; k < t.path.length; k++) {
    const q = t.path[k], s = sample(p, t, k), edge = across(s), n = edge.length - 1;
    const rail = colors.hot?.has(k) ? 0xff3b30 : q.make === "slide" ? 0x55b8e8 : colors.fixed?.get(q.fixed ?? -1) ?? colors.rail;
    // (the sides of a slide grow out of the rails)
    const wall = (i: number) => 0.075 + (q.make === "slide" ? 0.1 * soft(Math.min(i, n - i) / n * 4) : 0);
    for (let i = 0; i < n; i++) {
      const a = edge[i], b = edge[i + 1], u = (k + i / n) * 3, v = (k + (i + 1) / n) * 3, ta = wall(i), tb = wall(i + 1);
      if (q.make === "jump" && i / n >= TAKEOFF) {
        // the flight: a dot of light now and then
        if (i % 2 === 0) { const [x, y, z] = a(0, 0); out.frame.box(0xfff1a8, x - 0.04, y - 0.04, z - 0.04, x + 0.04, y + 0.04, z + 0.04); }
        continue;
      }
      // (the chain that pulls up a slope, and the launcher, run; the rest is rails on sleepers, and one rolls)
      if (q.make === "launch" || q.make === "elevator" || s[(i + 1) * STRIDE + 2] > s[i * STRIDE + 2] + 0.02 && chained(t, k)) {
        const w = q.make === "launch" ? 0.15 : q.make === "elevator" ? 0.11 : 0.07;
        out.deck.quad(colors.deck, a(w, 0.02), a(-w, 0.02), b(-w, 0.02), b(w, 0.02));
        out.deck.uv.push(u, 1, u, 0, v, 0, u, 1, v, 0, v, 1);
      }
      if (mono) {
        // (one beam, and nothing else: a dark line on it where the wagon holds)
        out.frame.quad(rail, a(WIDE, 0), b(WIDE, 0), b(-WIDE, 0), a(-WIDE, 0)), out.frame.quad(rail, a(0.03, 0.012), b(0.03, 0.012), b(-0.03, 0.012), a(-0.03, 0.012), 0.45);
        out.frame.quad(rail, a(WIDE, 0), b(WIDE, 0), b(WIDE * 0.7, -BEAM), a(WIDE * 0.7, -BEAM), 0.78), out.frame.quad(rail, a(-WIDE, 0), b(-WIDE, 0), b(-WIDE * 0.7, -BEAM), a(-WIDE * 0.7, -BEAM), 0.6);
        out.frame.quad(rail, a(WIDE * 0.7, -BEAM), b(WIDE * 0.7, -BEAM), b(-WIDE * 0.7, -BEAM), a(-WIDE * 0.7, -BEAM), 0.45);
        continue;
      }
      // (wood: a timber under each rail; else one spine in the middle)
      if (wood) {
        for (const d of [1, -1]) {
          const o = d * (HALF - 0.03), w = d * (HALF + RAIL + 0.01);
          out.frame.quad(timber, a(w, -0.02), b(w, -0.02), b(w, -DEEP - 0.05), a(w, -DEEP - 0.05), d > 0 ? 0.9 : 0.7), out.frame.quad(timber, a(o, -0.02), b(o, -0.02), b(o, -DEEP - 0.05), a(o, -DEEP - 0.05), 0.6);
        }
      } else out.frame.quad(colors.side, a(0.06, -DEEP), a(-0.06, -DEEP), b(-0.06, -DEEP), b(0.06, -DEEP));
      for (const d of [1, -1]) {
        const o = d * HALF, w = d * (HALF + RAIL), shade = d > 0 ? 1 : 0.82;
        out.frame.quad(rail, a(o, ta), b(o, tb), b(w, tb), a(w, ta), shade);
        // (a strip of steel on the wood)
        if (wood) out.frame.quad(0xd4d8de, a(o + d * 0.012, ta + 0.006), b(o + d * 0.012, tb + 0.006), b(o + d * 0.042, tb + 0.006), a(o + d * 0.042, ta + 0.006), shade);
        out.frame.quad(rail, a(w, 0), b(w, 0), b(w, tb), a(w, ta), 0.62);
        out.frame.quad(rail, a(o, 0), b(o, 0), b(o, tb), a(o, ta), 0.5);
      }
    }
    if (!mono) sleepers(s, edge, q.make === "jump" ? TAKEOFF : 1, out.frame, wood ? postOf(t.look) : undefined);
    props(p, t, k, s, out.frame);
  }
}
/** Sleepers the same way apart all along a piece, whatever its shape. */
function sleepers(s: Float32Array, edge: ReturnType<typeof across>, part: number, out: Solid, wood?: number): void {
  const n = edge.length - 1, gone = [0];
  for (let i = 1, j = STRIDE; i <= n; i++, j += STRIDE) gone.push(gone[i - 1] + Math.hypot(s[j] - s[j - STRIDE], s[j + 1] - s[j + 1 - STRIDE], s[j + 2] - s[j + 2 - STRIDE]));
  const long = gone[Math.floor(n * part)], many = Math.max(1, Math.round(long * (wood ? 6 : 4)));
  let i = 0;
  const put = (at: number, o: number): P3 => {
    while (i < n - 1 && gone[i + 1] < at) i++;
    return lerp(edge[i](o, -0.01), edge[i + 1](o, -0.01), (at - gone[i]) / (gone[i + 1] - gone[i] || 1));
  };
  for (let w = 0; w < many; w++) {
    // (planks of wood stand out past the rails, no two of the same brown)
    const o = wood ? HALF + 0.14 : HALF, from = (w + 0.28) / many * long, to = (w + 0.72) / many * long, a = put(from, o), b = put(from, -o), c = put(to, -o), d = put(to, o);
    out.quad(wood ? dim(wood, [1, 0.8, 0.92, 0.72][w % 4]) : SLEEPER, a, b, c, d);
  }
}
/** Whether a leg may stand on this tile under a track at level `low`: not where it would go through a track that passes below. */
export const mayStand = (p: Plant, cell: number, low: number): boolean => low < groundOf(p, cell) + CLEAR || !clash(p, cell, groundOf(p, cell), low - 2 * CLEAR + 1);
/** What a piece stands on: a leg on each of its tiles, under the track as it is there; masts at a figure that turns over. */
function props(p: Plant, t: Track, k: number, s: Float32Array, out: Solid): void {
  const q = t.path[k], n = s.length / STRIDE - 1, [a, , b] = ends(p, t, k), span = q.make === "jump" ? 1 : spanOf(q.make), over = turnsOver(q.make), [dx, dy] = flat(a, b), cells: number[] = [];
  for (let i = 0, cell = q.cell; i < span && cell >= 0; i++, cell = stepOf(p.grid, cell, dirAt(p, t, k))) cells.push(cell);
  if (q.make === "elevator") return shaft(out, centre(p, q.cell, q.h), groundOf(p, q.cell) * LEVEL_Z, fallFor(q), dx, dy, t.look);
  // (a track not laid yet passes over itself too)
  const all = p.tracks.includes(t) ? p : { ...p, tracks: [...p.tracks, t] }, lows = spread(p.grid, q, dirAt(p, t, k));
  cells.forEach((cell, i) => {
    if (!mayStand(all, cell, lows[i][1])) return;
    let j = Math.round((i + 0.5) / span * n);
    if (over) {
      // (under its way in and its way out; nothing where it turns)
      if (Math.abs(i + 0.5 - span / 2) < 0.9) return;
      const early = i + 0.5 < span / 2, far = (m: number) => Math.abs((s[m * STRIDE] - a[0]) * dx + (s[m * STRIDE + 1] - a[1]) * dy - i - 0.5);
      j = early ? 0 : n;
      for (let m = 0; m <= n >> 2; m++) { const at = early ? m : n - m; if (far(at) < far(j)) j = at; }
    }
    if (q.make === "jump") j = Math.round(TAKEOFF * n);
    const o = j * STRIDE;
    leg(p, out, cell, [s[o], s[o + 1], s[o + 2]], s[o + 3], s[o + 4], t.look);
  });
  if (over && cells.length) gate(out, lerp(a, b, 0.5), Math.min(...cells.map((c) => groundOf(p, c))) * LEVEL_Z, -dy, dx, TALL[q.make]!, t.look);
}
/** The tower of an elevator: four posts, a ring at each storey, its roof. Open, so that one sees what rides up. */
function shaft(out: Solid, [x, y, z]: P3, floor: number, fall: number, dx: number, dy: number, look?: Look): void {
  const styled = !!(look?.post ?? look?.style), main = styled ? postOf(look) : 0x3f9fb0, ring = styled ? dim(main, 0.66) : 0x2c6f7c;
  const up = -fall, top = z + up * LEVEL_Z + 0.55;
  for (const u of [-0.4, 0.4]) {
    for (const v of [-0.4, 0.4]) out.turned(main, x + dx * u - dy * v, y + dy * u + dx * v, dx, dy, -0.045, 0.045, -0.045, 0.045, floor, top);
  }
  for (let level = 0; level <= up; level += STEP) {
    const h = z + level * LEVEL_Z - DEEP;
    for (const v of [-0.4, 0.4]) out.turned(ring, x - dy * v, y + dx * v, dx, dy, -0.4, 0.4, -0.035, 0.035, h - 0.07, h);
  }
  out.turned(0xffc94a, x, y, dx, dy, -0.46, 0.46, -0.46, 0.46, top, top + 0.08);
}
/** Whether the chain pulls on piece `k`, where it climbs. What the ground alone lifts is the affair of the piece after it. */
export function chained(t: Track, k: number): boolean {
  const q = t.path[k], next = t.path[k + 1], was = t.path[k - 1];
  if (q.make !== "belt" && q.make !== "lift") return false;
  return !(q.free || (next?.free && next.make === "belt" && !(was && q.h > was.h - fallFor(was))));
}
/** Two masts and a beam over a figure: they hold its top. */
function gate(out: Solid, [x, y, z]: P3, floor: number, sx: number, sy: number, tall: number, look?: Look): void {
  const main = postOf(look), foot = look?.post ?? look?.style ? dim(main, 0.6) : 0x4a3f66;
  const top = z + tall + 0.1;
  for (const v of [-0.72, 0.72]) {
    out.turned(main, x + sx * v, y + sy * v, sx, sy, -0.045, 0.045, -0.045, 0.045, floor, top);
    out.turned(foot, x + sx * v, y + sy * v, sx, sy, -0.1, 0.1, -0.1, 0.1, floor, floor + 0.08);
  }
  out.turned(main, x, y, sx, sy, -0.765, 0.765, -0.045, 0.045, top - 0.02, top + 0.07);
}
