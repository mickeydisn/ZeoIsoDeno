/**
 * What the small houses of the harvest trades share: the log walls, the roof's shape and ways to cover it, the lean-to
 * of the open corner and the mast over the block. One age, one look: a trade only changes its covering and its things.
 */
import type { HullPrim, Primitive } from "../../../../asset/voxelEnv/types.ts";
import { isOuter } from "../../edges.ts";
import type { ParamTree, TileShape, Vec3 } from "../../types.ts";
import { rod } from "../camp.ts";
import { roofHulls } from "../house.ts";
import { box, cyl, type Rng } from "../hameauOutils.ts";

/** What differs from one harvest trade to the next. */
export interface HarvestTrade {
  kind: string;
  /** The trade's colours: `roof_<kind>` and the roles of its things. */
  palette: Record<string, string>;
  /** A closed wall along N (in front of y = -0.46), with a door or a window: `logWall`. */
  wall(how: "door" | "window" | "blank", rng: Rng): Primitive[];
  /** What fills a wide opening, and what lies in front of it (x -0.42..0.42, y -0.62..-0.36, z 0..0.7). */
  goods(rng: Rng): Primitive[];
  /** The open corner's work (x and y -0.55..0.45, the back wall towards +y). */
  works(rng: Rng): Primitive[];
  /** What stands over the roof, at (0, 0). */
  emblem(): Primitive[];
  /** What the roof gets on top of its slopes. */
  roofTop(params: ParamTree, shape: TileShape): Primitive[];
}

/** The craft houses' roof: walls 1 high, a base of 0.16, slope 1, top 0.5 above, eave 0.06. */
export const Z1 = 1.16, CAP = 0.5, EAVE = 0.06;

/** The colours every trade shares. */
export const COMMON_PALETTE: Record<string, string> = {
  logA: "#8a5f3c", logB: "#75502f", bark: "#5e432c", cut: "#dcb478", ring: "#b68a52", polePale: "#b79468",
  iron: "#5d646d", ironHi: "#c3ccd3",
};

const NORMAL = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The height of the roof at (x, y) of a cell, crown included: to lay things on it. */
export function surfaceZ(shape: TileShape, x: number, y: number): number {
  const d = NORMAL.map(([nx, ny]) => nx * x + ny * y);
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  let h = CAP, crown = 0.24;
  if (outer.length || !shape.notches.length) {
    for (const s of outer) h = Math.min(h, 0.5 + EAVE - d[s]), crown = Math.min(crown, 0.55 * (0.1 - d[s]));
  } else {
    for (const c of shape.notches) {
      const in_ = Math.max(0.5 - d[c], 0.5 - d[(c + 1) % 4]);
      h = Math.min(h, in_ + EAVE), crown = Math.min(crown, 0.55 * (in_ - 0.4));
    }
  }
  return Z1 + Math.max(h, crown > 0 ? CAP + crown : 0);
}

/** A repeatable number in 0..1 from two whole ones: joined cells get the same raggedness. */
export const hash = (i: number, j: number): number => ((Math.imul(i * 374761393 + j * 668265263 + 1013, 1274126177) >>> 8) & 1023) / 1023;

/**
 * A piece of covering: the part of the slopes inside x0..x1, y0..y1 and between the heights `a` and `b` above the eave,
 * `lift` proud of the roof. Courses, patches, hides.
 */
export function roofPatch(shape: TileShape, role: string, [x0, x1, y0, y1]: number[], a: number, b: number, lift: number): Primitive[] {
  const notch = shape.notches.length > 0 && !shape.sides.some(isOuter);
  const zs = [surfaceZ(shape, x0, y0), surfaceZ(shape, x1, y0), surfaceZ(shape, x0, y1), surfaceZ(shape, x1, y1)];
  // out of reach: nothing of the slope is in this window at this height
  if (!notch && (Math.min(...zs) > Z1 + b + 0.001 || Math.max(...zs, surfaceZ(shape, (x0 + x1) / 2, (y0 + y1) / 2)) < Z1 + a - 0.001)) return [];
  return roofHulls(shape, [[1, 0]], Z1 + lift, CAP, EAVE, role).map((h) => {
    const planes = h.planes.map(([x, y, z, d]) => [x, y, z, z === 1 && (x || y) && notch ? d + EAVE : d] as [number, number, number, number]);
    planes.push([0, 0, -1, -(Z1 + lift + a)], [0, 0, 1, Z1 + lift + b], [-1, 0, 0, -x0], [1, 0, 0, x1], [0, -1, 0, -y0], [0, 1, 0, y1]);
    return { ...h, planes } as HullPrim;
  });
}

/** A course parallel to the eaves cut in tufts of unequal length and thickness. */
export function raggedCourse(shape: TileShape, roles: string[], a: number, b: number, lift: number, ragged = 0.05, step = 0.14): Primitive[] {
  const out: Primitive[] = [], n = Math.round(1.12 / step), w = 1.12 / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const h = hash(i, j), x = -0.56 + i * w, y = -0.56 + j * w;
      out.push(...roofPatch(shape, roles[(i + j) % roles.length], [x, x + w, y, y + w], a + h * ragged, b, lift + hash(j + 7, i) * 0.02));
    }
  }
  return out;
}

/** Loose ends hanging under the eaves of the outer sides. */
export function fringe(shape: TileShape, roles: string[], n = 11, len = 0.09): Primitive[] {
  const out: Primitive[] = [];
  for (let s = 0; s < 4; s++) {
    if (!isOuter(shape.sides[s])) continue;
    const [nx, ny] = NORMAL[s];
    for (let i = 0; i < n; i++) {
      const u = -0.5 + (i + 0.5) / n, l = len * (0.4 + hash(i, s));
      const x = nx * 0.565 - ny * u, y = ny * 0.565 + nx * u;
      out.push(box(roles[i % roles.length], nx ? 0.03 : 0.8 / n, nx ? 0.8 / n : 0.03, l, x, y, Z1 + 0.04 - l));
    }
  }
  return out;
}

/** The covering carried on over the flat top of the roof, in a low crown: the same over one house or several joined. */
export function roofCrown(shape: TileShape, role: string): Primitive[] {
  if (shape.notches.length && !shape.sides.some(isOuter)) return roofHulls(shape, [[0.55, -0.4 * 0.55]], Z1 + CAP, 0.24, 0, role);
  return roofHulls(shape, [[0.55, 0]], Z1 + CAP, 0.24, -0.4, role);
}

/** Points scattered over the roof of a cell, with the roof's height there: stones, tufts, flowers. */
export const onRoof = (shape: TileShape, n: number, seed: number): [number, number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const x = -0.45 + hash(i, seed) * 0.9, y = -0.45 + hash(seed + 3, i * 5 + 1) * 0.9;
    return [x, y, surfaceZ(shape, x, y)];
  });

/** A thatch of three ragged courses, its crown, its loose ends and straws standing out. */
export function thatch(shape: TileShape, dark: string, light: string, crown: string): Primitive[] {
  return [
    ...raggedCourse(shape, [dark], -0.02, 0.11, 0.05),
    ...raggedCourse(shape, [light, crown], 0.16, 0.28, 0.035),
    ...raggedCourse(shape, [light, dark], 0.33, 0.45, 0.035),
    ...roofCrown(shape, crown), ...fringe(shape, [dark, light]),
    ...onRoof(shape, 16, 11).map(([x, y, z], i) => box(i % 2 ? dark : light, 0.022, 0.09, 0.03, x, y, z - 0.005, hash(i, 4) * 3)),
  ];
}

/** The open corner's floor. */
export const floor = (role: string): Primitive => box(role, 1.06, 1.06, 0.024, -0.06, -0.06, 0);

/** The lean-to against the back wall of the open corner: two posts, a pent of boards of the trade's covering. */
export function pent(roleA: string, roleB: string, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (const x of [-0.45, 0.4]) out.push(box("post", 0.08, 0.08, 0.76, x, -0.02, 0));
  out.push(rod([-0.5, -0.02, 0.76], [0.45, -0.02, 0.76], 0.035, 0.035, "post", 6));
  const tilt = Math.atan2(0.26, 0.5);
  for (let i = 0; i < 6; i++) out.push(box(i % 2 ? roleA : roleB, 0.165, 0.6, 0.06, -0.44 + i * 0.162, 0.19, 0.86 + rng() * 0.015, 0, tilt));
  return out;
}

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

