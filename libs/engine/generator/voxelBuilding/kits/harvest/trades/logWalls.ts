/**
 * What the houses of the harvest trades share: the log walls, the ground of the stall
 * and the mast over the roof. The roof and the stall's awning are in slimHouse.ts.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import type { Vec3 } from "../../../types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";
import type { RoofGroup, SlimTrade } from "../../houses/slimHouse.ts";
import { bar } from "../../houses/slimParts.ts";
import { EAVE, PROFILE } from "../../houses/slimRoofs.ts";

/** What differs from one harvest trade to the next. The roof is the one of its group (slimHouse.ts). */
export interface HarvestTrade {
  kind: string;
  /** The trade's colours: `roof_<kind>` (its awning) and the roles of its things. */
  palette: Record<string, string>;
  /** The second stripe of the awning, a role of its own. */
  stripe: string;
  /** A closed wall along N (in front of y = -0.46), with a door or a window: `logWall`. */
  wall(how: "door" | "window" | "blank", rng: Rng): Primitive[];
  /** What fills a wide opening, and what lies in front of it (x -0.42..0.42, y -0.62..-0.36, z 0..0.7). */
  goods(rng: Rng): Primitive[];
  /** The trade's mark on its closed walls (along N, y about -0.55, under z = 1). */
  mark?(): Primitive[];
  /** The work things of the stall, in and in front of its bay (x -0.42..0.42, y -0.68..-0.34, z under 0.7). */
  works(rng: Rng): Primitive[];
  /** What stands over the roof, at (0, 0), flat things in the plane x = -y. */
  emblem(): Primitive[];
  /** What is the trade's own in place of the common house: walls, covering, end, tip... (slimHouse.ts). */
  own?: Partial<SlimTrade>;
}

/** The eave: walls 1 high and a base of 0.16; where the mast starts, above it. */
export const Z1 = 1.16, CAP = 0.5;

/** The colours every trade shares. */
export const COMMON_PALETTE: Record<string, string> = {
  logA: "#8a5f3c", logB: "#75502f", bark: "#5e432c", cut: "#dcb478", ring: "#b68a52", polePale: "#b79468",
  iron: "#5d646d", ironHi: "#c3ccd3",
};

/** A repeatable number in 0..1 from two whole ones: joined cells get the same raggedness. */
export const hash = (i: number, j: number): number => ((Math.imul(i * 374761393 + j * 668265263 + 1013, 1274126177) >>> 8) & 1023) / 1023;

/** The ground worked in front of the stall. */
export const floor = (role: string): Primitive => box(role, 0.94, 0.26, 0.024, 0, -0.56, 0);

/** The mast over the block; the trade's sign hangs from it, around z = 2.15. */
export const mast = (): Primitive[] => [box("post", 0.09, 0.09, 0.62, 0, 0, Z1 + CAP - 0.02), cyl("cut", 0.05, 0.05, 0, 0, 2.28, 8)];

// ---------- the walls ----------

export const log = (a: Vec3, b: Vec3, r: number): Primitive[] => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d];
  const end = (p: Vec3, s: number): Primitive => rod(p, [p[0] + u[0] * s, p[1] + u[1] * s, p[2] + u[2] * s], r * 0.8, r * 0.8, "cut", 8);
  return [rod(a, b, r, r, "bark", 8), end(a, -0.008), end(b, 0.008)];
};

/** A stack of split logs lying along y, their pale ends to the front. */
export const woodpile = (x: number, y: number, n: number, rows: number, len = 0.3): Primitive[] => {
  const out: Primitive[] = [], r = 0.062;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < n - row; i++) {
      const px = x + (i - (n - row - 1) / 2) * 2 * r;
      out.push(...log([px, y - len / 2, r + row * r * 1.72], [px, y + len / 2, r + row * r * 1.72], r));
    }
  }
  return out;
};

/** A wall of round logs laid flat along N. Their ends cross at the corners of the house (the caller adds them). */
export function logWall(how: "door" | "window" | "blank", rng: Rng): Primitive[] {
  const y = -0.45, out: Primitive[] = [box("wall_lumber", 1, 0.07, 1, 0, -0.43, 0)];
  for (let i = 0; i < 7; i++) {
    const z = 0.072 + i * 0.142;
    out.push(rod([-0.5, y, z], [0.5, y, z], 0.072, 0.072, i % 2 ? "logB" : "logA", 8));
  }
  if (how === "door") {
    out.push(box("post", 0.46, 0.09, 0.82, 0, -0.5, 0), box("door", 0.34, 0.06, 0.75, 0, -0.54, 0));
    for (const x of [-0.085, 0, 0.085]) out.push(box("post", 0.014, 0.012, 0.72, x, -0.574, 0.01));
    out.push(box("iron", 0.04, 0.03, 0.04, 0.11, -0.58, 0.38), box("cut", 0.5, 0.16, 0.05, 0, -0.62, 0));
  } else if (how === "window") {
    const x = rng() < 0.5 ? -0.14 : 0.14;
    out.push(box("cut", 0.34, 0.09, 0.34, x, -0.5, 0.36), box("glass", 0.25, 0.04, 0.25, x, -0.545, 0.405));
    out.push(box("post", 0.025, 0.02, 0.26, x, -0.57, 0.4), box("post", 0.26, 0.02, 0.025, x, -0.57, 0.52), box("post", 0.4, 0.13, 0.04, x, -0.52, 0.32));
  }
  return out;
}

/** The crossed log ends of an outer corner (drawn at the -x, -y one). */
export const cornerEnds = (): Primitive[] =>
  Array.from({ length: 7 }, (_, i) => {
    const z = 0.072 + i * 0.142;
    return i % 2 ? log([-0.45, -0.57, z], [-0.45, -0.3, z], 0.068) : log([-0.57, -0.45, z], [-0.3, -0.45, z], 0.068);
  }).flat();

/** A flat piece facing the camera: a convex outline given clockwise, u to the right and z up, `t` to each side. */
export function blade(role: string, t: number, pts: [number, number][]): Primitive {
  const k = Math.SQRT1_2;
  const planes: [number, number, number, number][] = pts.map(([u, z], i) => {
    const [u1, z1] = pts[(i + 1) % pts.length], l = Math.hypot(u1 - u, z1 - z), nu = (z - z1) / l, nz = (u1 - u) / l;
    return [nu * k, -nu * k, nz, nu * u + nz * z];
  });
  planes.push([k, k, 0, t], [-k, -k, 0, t]);
  return { shape: "hull", role, planes };
}


// ---------- what the ends and the tips of several trades are made of ----------

/** The frame of a wide opening along N in the trade's own materials, dark inside. */
export const bay = (wall: string, post: string): Primitive[] => [
  box(wall, 1, 0.1, 0.24, 0, -0.44, 0.76), box(post, 1, 0.14, 0.08, 0, -0.47, 0.69), box("wPit", 0.82, 0.03, 0.7, 0, -0.3, 0),
  ...[-0.45, 0.45].map((x) => box(post, 0.1, 0.14, 0.7, x, -0.46, 0)), ...[-0.41, 0.41].map((x) => box("wPit", 0.02, 0.16, 0.69, x, -0.36, 0)),
];

/** The underside of the roof over a gable, `x` away from its middle. */
export const gableZ = (group: RoofGroup, x: number): number => Z1 + Math.min(...PROFILE[group].lines.map(([a, b]) => a * (1 + EAVE - Math.abs(x)) + b));

/** A point (u, v) of a flat thing turned by `a` and set at (x, z): the outline stays clockwise. */
export const tilted = (a: number, x: number, z: number, k = 1) => (u: number, v: number): [number, number] => [x + k * (u * Math.cos(a) - v * Math.sin(a)), z + k * (u * Math.sin(a) + v * Math.cos(a))];

/** A curved blade in the plane (x, z), from angle `a0` to `a1`, its width going from `w0` to `w1`. */
export function arc(role: string, t: number, [cx, cz]: readonly [number, number], r: number, a0: number, a1: number, w0: number, w1: number, y = 0, n = 9): Primitive[] {
  const at = (i: number): [number, number] => [cx + Math.cos(a0 + ((a1 - a0) * i) / n) * r, cz + Math.sin(a0 + ((a1 - a0) * i) / n) * r];
  return Array.from({ length: n }, (_, i) => bar(role, t, at(i), at(i + 1.12), w0 + ((w1 - w0) * i) / (n - 1), y));
}

/** A great bound sheaf standing at (x, y, z), `h` high: the foot, the tie, and the stems that flare over it. */
export function greatSheaf(x: number, y: number, z: number, h: number, r: number, [stem, stemB, head, tie]: readonly string[], n = 13): Primitive[] {
  const out: Primitive[] = [
    { shape: "lathe", sides: 9, role: stem, pos: [x, y, z], profile: [[r * 0.85, 0], [r * 0.42, h * 0.42], [r * 0.4, h * 0.5], [r * 0.72, h * 0.78], [0, h * 0.8]] },
    cyl(tie, r * 0.52, h * 0.1, x, y, z + h * 0.41, 9),
  ];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, k = Math.sqrt((i + 0.6) / n), top = h * (1.04 - 0.16 * k + 0.05 * hash(i, 3)), c = Math.cos(a), s = Math.sin(a);
    const mid: Vec3 = [x + c * r * 0.62 * k, y + s * r * 0.62 * k, z + h * 0.74];
    out.push(rod([x + c * r * 0.3 * k, y + s * r * 0.3 * k, z + h * 0.5], mid, r * 0.1, r * 0.12, i % 2 ? stem : stemB, 5), rod(mid, [x + c * r * k, y + s * r * k, z + top], r * 0.17, r * 0.05, head, 5));
    if (k > 0.6) out.push(rod([x + c * r * 0.42, y + s * r * 0.42, z + h * 0.42], [x + c * r * 0.95, y + s * r * 0.95, z], r * 0.09, r * 0.12, i % 2 ? stemB : stem, 5));
  }
  return out;
}

/** Stones laid dry in courses along N, on a wall that leans in by `lean`: the same for every tile, so that courses go on. */
export function dryStone(roles: readonly string[], back: string, lean = 0, from = 0, gap?: readonly [number, number, number]): Primitive[] {
  const out: Primitive[] = [{ shape: "hull", role: back, planes: [[1, 0, 0, 0.5], [-1, 0, 0, 0.5], [0, 1, 0, -0.38], [0, 0, -1, -from], [0, 0, 1, 1], [0, -1, lean, 0.46 + lean]] }];
  const rows = 6, h = (1 - from) / rows;
  for (let j = 0; j < rows; j++) {
    const n = 3 + (j % 2), cuts = Array.from({ length: n + 1 }, (_, i) => i === 0 ? -0.5 : i === n ? 0.5 : -0.5 + i / n + (hash(i, j + 20) - 0.5) * 0.12);
    const z = from + j * h, y = -0.46 - lean * (1 - z - h / 2);
    for (let i = 0; i < n; i++) {
      const a = cuts[i] + 0.008, b = cuts[i + 1] - 0.008;
      if (gap && z < gap[2] && b > gap[0] && a < gap[1]) {
        for (const [p, q] of [[a, Math.min(b, gap[0])], [Math.max(a, gap[1]), b]]) if (q - p > 0.03) out.push(box(roles[(i + j * 2) % roles.length], q - p, 0.07, h - 0.016, (p + q) / 2, y, z));
        continue;
      }
      out.push(box(roles[Math.floor(hash(i + 5, j) * roles.length) % roles.length], b - a, 0.06 + hash(j, i) * 0.05, h - 0.016, (a + b) / 2, y, z));
    }
  }
  return out;
}
