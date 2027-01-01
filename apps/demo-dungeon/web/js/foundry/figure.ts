/**
 * The figures of « La Fonderie » at their true size, apart from any track: the line of a loop, a twist, a hill, and the slope
 * of a fall: a tight crest, a straight, a wide foot, as on real coasters. Lengths in tiles. Pure.
 */
import type { P3 } from "./solid.ts";
import { type Make, SPAN } from "./types.ts";

/** Radius of a twist about what rides it; height of a hill. */
export const TWIST = 0.55, HUMP = 0.8;
/** Half the room between the way in and the way out of a loop, and the share of it where the line moves aside. */
const APART = 0.31, ASIDE = 0.16;
/** From 0 to 1, flat at both ends. */
export const soft = (u: number): number => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
/** The height of a hill at `f` (0 to 1) of its length. */
export const hump = (f: number): number => HUMP * Math.sin(Math.PI * f) ** 2;

/** A loop of these radii at its foot and its top: points evenly spread along it, from its way in: ahead, to the left, up. */
function ring(foot: number, head: number, span: number): readonly P3[] {
  const line: [number, number][] = [], steps = 720, turn = Math.PI * 2 / steps;
  let x = 0, z = 0;
  for (let i = 0; i <= steps; i++) {
    line.push([x, z]);
    const o = (i + 0.5) * turn, r = head + (foot - head) * (1 + Math.cos(o)) / 2;
    x += r * Math.cos(o) * turn, z += r * Math.sin(o) * turn;
  }
  const lead = (span - x) / 2, whole = lead * 2 + Math.PI * (foot + head), out: P3[] = [], n = 240;
  for (let i = 0, j = 0, gone = lead; i <= n; i++) {
    const f = i / n, s = f * whole, y = -APART * Math.sin(f * Math.PI * 2) * soft(f / ASIDE) * soft((1 - f) / ASIDE);
    if (s <= lead) { out.push([s, y, 0]); continue; }
    if (s >= whole - lead) { out.push([span - (whole - s), y, 0]); continue; }
    const long = () => Math.hypot(line[j + 1][0] - line[j][0], line[j + 1][1] - line[j][1]);
    while (j < steps - 1 && gone + long() < s) gone += long(), j++;
    const g = Math.min(1, (s - gone) / long());
    out.push([lead + line[j][0] + (line[j + 1][0] - line[j][0]) * g, y, line[j][1] + (line[j + 1][1] - line[j][1]) * g]);
  }
  return out;
}
/** The two loops: one for a fall of 8 levels, one for a fall of 12. */
export const RINGS: Partial<Record<Make, readonly P3[]>> = { loop: ring(1.7, 0.6, SPAN.loop!), bigloop: ring(2.4, 0.85, SPAN.bigloop!) };
/** How high the figures held by masts are. */
const top = (line: readonly P3[]) => Math.max(...line.map((q) => q[2]));
export const TALL: Partial<Record<Make, number>> = { loop: top(RINGS.loop!), bigloop: top(RINGS.bigloop!), twist: TWIST * 2 };

/** The share of a plain slope where it bends, at each of its ends. */
const BEND = 0.35;
/** The height at `f` of a plain slope that rises `d` in all: straight in its middle, as steep at its ends as `s0` and `s1` (for its whole length). */
export function eased(d: number, s0: number, s1: number, f: number): number {
  const w = BEND, m = (d - w * (s0 + s1) / 2) / (1 - w), g = 1 - f;
  return f < w ? s0 * f + (m - s0) * f * f / (2 * w) : g < w ? d - s1 * g - (m - s1) * g * g / (2 * w) : (s0 + m) * w / 2 + m * (f - w);
}

/** A slope of `rise` over `long`: seen from its top, a crest of radius r1, a straight at angle `o`, a foot of radius r2; it may come from and go to a gentler slope. */
export interface Steep { rise: number; long: number; o: number; r1: number; r2: number; top: number; foot: number }
/** The share of the crest in the two curves: one goes over it slowly, and through the foot fast. */
const CREST = 0.27;
/** `first`, `last`: how steep it is before and after, radians, the same way. */
export function steepOf(rise: number, long: number, first = 0, last = 0): Steep {
  const h = Math.abs(rise), [top, foot] = rise < 0 ? [first, last] : [last, first];
  for (let o = Math.min(1.25, 1.65 * Math.atan(h / long)); ; o *= 0.97) {
    const s = Math.sin(o), c = Math.cos(o), a = s - CREST * Math.sin(top) - (1 - CREST) * Math.sin(foot), b = CREST * Math.cos(top) + (1 - CREST) * Math.cos(foot) - c;
    const r = (long * s - h * c) / (a * s - b * c);
    if ((r > 0 && a > 0 && b > 0 && h >= r * b) || o < 0.1) return { rise, long, o, r1: r * CREST, r2: r * (1 - CREST), top, foot };
  }
}
/** Its height over its start, `x` along. */
export function profile({ rise, long, o, r1, r2, top, foot }: Steep, x: number): number {
  const h = Math.abs(rise), u = Math.max(0, Math.min(long, rise < 0 ? x : long - x)), end = r1 * (Math.sin(o) - Math.sin(top)), from = long - r2 * (Math.sin(o) - Math.sin(foot));
  const under = u <= end ? r1 * (Math.cos(top) - Math.sqrt(1 - (Math.sin(top) + u / r1) ** 2))
    : u >= from ? h - r2 * (Math.cos(foot) - Math.sqrt(1 - (Math.sin(foot) + (long - u) / r2) ** 2))
    : r1 * (Math.cos(top) - Math.cos(o)) + (u - end) * Math.tan(o);
  return rise < 0 ? -under : h - under;
}
