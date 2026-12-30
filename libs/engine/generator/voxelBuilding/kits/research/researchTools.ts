/**
 * Tools of the research buildings (kits/research/research.ts): one palette for the four ages, big models drawn whole and cut
 * into tiles, roofs and halls that join.
 *
 * A model stands on `w` by `d` tiles, its middle at (0, 0), its front along N (-y). `cellPrims` gives what one of its
 * tiles shows: every face cut at the edges it shares with the other tiles, so any shape (a dome, a spire) can cross
 * tiles without a seam. Pure.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { modelFaces } from "../../../../asset/voxelEnv/stylize.ts";
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { polyNormal } from "../../../../asset/voxelEnv/primitives.ts";
import { rock, rod } from "../camp/camp.ts";
import { beam, box, cyl, moved, type Rng, turned } from "../drawing/hameauOutils.ts";

export { beam, box, cyl, moved, rock, rod, turned };
export type { Primitive, Rng, Vec3 };

export interface Model {
  w: number;
  d: number;
  /** Its drawings: one ("Lone"), one for each way a hall goes on, or the looks of a small thing. */
  parts: Record<string, (rng: Rng) => Primitive[]>;
  /** The lowest level a sheet draws of the tile `i` of a part: under it the pictures of another model serve. */
  low?: (part: string, i: number) => number;
  /** The same tiles whole, for 3D. */
  whole?: Model;
}

/** The mark of the family in every age: deep indigo, the colour of the night sky they study, with gold. */
export const PALETTE: Record<string, string> = {
  indigo: "#4a3fa3", indigoB: "#5d52bd", indigoD: "#352c78", gold: "#e8b740", goldD: "#b98a26", ivory: "#efe6cf",
  ochre: "#c4572e", ochreB: "#dd7a43", sap: "#5bae5b", soot: "#3a3a40", metal: "#e0a15f", glow: "#ffd98a", dark: "#221c1a",
  earth1: "#8a6a4a", earth1B: "#9c7a55", earth1C: "#775a3e", stone1: "#a7a59c", stone1B: "#8f8d86", stone1C: "#bdbab0", hide: "#d8b78c", hideB: "#c49b6c", hideC: "#e6cda6", hideD: "#a9794c",
  polePale: "#cfa876", bark: "#6a4d35", barkB: "#7d5c40", cut: "#e0b87a", bone: "#f1ead8", rope: "#c4a872", flame: "#f59a2f", flameB: "#ffd45e", ember: "#c8431f",
  wood2: "#8a5a34", wood2B: "#9e6a3f", wood2C: "#744a2a", wood2D: "#4f331f", plank2: "#b98550", shake: "#a9adab", shakeB: "#969b9a", shakeC: "#bcc0bc", shakeD: "#6f7577", clay: "#c58359", clayB: "#b06f48", clayL: "#dba77d", straw: "#d9b65c", strawB: "#c09a42",
  flag2: "#a89a7e", flag2B: "#b8ab90", flag2C: "#978a70", soil: "#5a4230", leaf: "#5f9c46", leafB: "#4b8038", leafC: "#7fb858", lav: "#9a86dc", lavB: "#7f6bc7", yellow: "#f0cf4d", rose: "#dd6f7e",
  lime: "#e4d9bd", limeB: "#d3c6a6", limeC: "#bfb08e", limeD: "#93866b", slate: "#57587f", slateB: "#4c4c72", slateC: "#65668f", slateD: "#3b3f5e", oak: "#6d4a2f", oakB: "#835b3a", oakD: "#46301f", plaster: "#f0e6cc", glassN: "#39456b", lit: "#f6cd73", copper: "#c97f4e", copperB: "#a9643a", gravel: "#cdbf9f", gravelB: "#bfb08f", hedge: "#4d7f3c", hedgeB: "#5b9146", water: "#5aa3c7", waterB: "#86c4dd", iron: "#33363d",
  marble: "#f3eee2", marbleB: "#e2dbca", marbleC: "#cbc2ae", marbleD: "#a79d88", lead: "#c3c9d6", leadB: "#aeb5c4", leadD: "#8790a3", pave4: "#d8cdb6", pave4B: "#c9bda4", pave4C: "#e4dac6", glassG: "#bfe3d6", glassH: "#a3d3c3", frame: "#f7f7f1", bronze: "#7d9b88", bookR: "#9c3f35", bookB: "#3f5f86",
};

// ---------- cutting a model into tiles ----------

type Poly = { pts: Vec3[]; role: string };

export function clip(pts: Vec3[], dist: (p: Vec3) => number): Vec3[] {
  const out: Vec3[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], da = dist(a), db = dist(b);
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  });
  return out;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A flat convex face as a very thin body. */
export function sheet(role: string, pts: Vec3[], thick = 0.006): Primitive | null {
  const n = polyNormal(pts), planes: [number, number, number, number][] = [[...n, dot(n, pts[0])], [-n[0], -n[1], -n[2], thick - dot(n, pts[0])]];
  let area = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], e: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...e);
    if (l < 1e-5) return;
    const m: Vec3 = [(e[1] * n[2] - e[2] * n[1]) / l, (e[2] * n[0] - e[0] * n[2]) / l, (e[0] * n[1] - e[1] * n[0]) / l];
    planes.push([...m, dot(m, a)]);
    if (i > 1) area += Math.hypot((pts[i - 1][0] - pts[0][0]) * (a[1] - pts[0][1]) - (pts[i - 1][1] - pts[0][1]) * (a[0] - pts[0][0]), (pts[i - 1][1] - pts[0][1]) * (a[2] - pts[0][2]) - (pts[i - 1][2] - pts[0][2]) * (a[1] - pts[0][1]), (pts[i - 1][2] - pts[0][2]) * (a[0] - pts[0][0]) - (pts[i - 1][0] - pts[0][0]) * (a[2] - pts[0][2]));
  });
  return area < 1e-6 || planes.length < 5 ? null : { shape: "hull", planes, role };
}

/** The faces somebody can see, of a whole model. */
export const polysOf = (prims: Primitive[]): Poly[] => modelFaces(prims).filter((f) => polyNormal(f.pts)[2] > -0.98).map((f) => ({ pts: f.pts, role: f.role }));

/** Two tiles share this much of their edge, so that no line shows between them. */
const LAP = 0.006;

/** The faces of a model `w` by `d` tiles that fall on its tile (i, j), about the middle of that tile. */
export function cutPolys(polys: readonly Poly[], w: number, d: number, i: number, j: number, low = 0): Poly[] {
  const cx = i - (w - 1) / 2, cy = j - (d - 1) / 2, h = 0.5 + LAP, out: Poly[] = [];
  for (const { pts, role } of polys) {
    let p = pts.map(([x, y, z]): Vec3 => [x - cx, y - cy, z]);
    if (i > 0) p = clip(p, (q) => q[0] + h);
    if (i < w - 1) p = clip(p, (q) => h - q[0]);
    if (j > 0) p = clip(p, (q) => q[1] + h);
    if (j < d - 1) p = clip(p, (q) => h - q[1]);
    // (a hair over the level: a sheet is thick, and nothing of it may show in the one below)
    if (low) p = clip(p, (q) => q[2] - low - 0.01);
    if (p.length > 2) out.push({ pts: p, role });
  }
  return out;
}
/** What the tile (i, j) of a model `w` by `d` tiles shows, about its own middle. */
export function cellPrims(polys: readonly Poly[], w: number, d: number, i: number, j: number, low = 0): Primitive[] {
  return cutPolys(polys, w, d, i, j, low).flatMap(({ pts, role }) => sheet(role, pts) ?? []);
}
/** Draws the tiles of these models, each part once: tile `i` of the kind, `whole` as 3D shows it. */
export function tilesFrom(models: Readonly<Record<string, Model>>) {
  const drawn = new Map<string, Poly[]>();
  return (kind: string, i: number, whole = false): Primitive[] => {
    const own = models[kind], m = whole ? own?.whole ?? own : own, size = m ? m.w * m.d : 1, part = m && Object.keys(m.parts)[Math.floor(i / size)], at = i % size;
    if (!part) return [];
    const id = `${kind} ${part}`, key = m === own ? id : `${id} whole`, low = m.low?.(part, at) ?? 0;
    if (!drawn.has(key)) drawn.set(key, polysOf(m.parts[part](subRng(7, id))));
    return low === Infinity ? [] : cellPrims(drawn.get(key)!, m.w, m.d, at % m.w, Math.floor(at / m.w), low);
  };
}

// ---------- drawing ----------

/** A body turned about +z out of a profile, each face its own colour: `role(side, ring)`. */
export function spun(profile: [number, number][], sides: number, role: (side: number, ring: number) => string, x = 0, y = 0, phase = 0, from = 0, to = sides): Primitive[] {
  const at = (r: number, z: number, i: number): Vec3 => [x + r * Math.cos(phase + (i * 2 * Math.PI) / sides), y + r * Math.sin(phase + (i * 2 * Math.PI) / sides), z], out: Primitive[] = [];
  for (let k = 0; k + 1 < profile.length; k++) for (let i = from; i < to; i++) {
    const [r0, z0] = profile[k], [r1, z1] = profile[k + 1];
    const pts = r1 < 1e-6 ? [at(r0, z0, i), at(r0, z0, i + 1), at(0, z1, i)] : r0 < 1e-6 ? [at(0, z0, i), at(r1, z1, i + 1), at(r1, z1, i)] : [at(r0, z0, i), at(r0, z0, i + 1), at(r1, z1, i + 1), at(r1, z1, i)];
    const s = sheet(role(i, k), pts, 0.02);
    if (s) out.push(s);
  }
  return out;
}

/** A convex body over the polygon `pts` (seen from above, any way round), from z0 to z1. */
export function slabOf(role: string, pts: [number, number][], z0: number, z1: number): Primitive {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return { shape: "hull", role, planes: [[0, 0, -1, -z0], [0, 0, 1, z1], ...pts.map((a, i): [number, number, number, number] => {
    const b = pts[(i + 1) % pts.length], n: [number, number] = [b[1] - a[1], a[0] - b[0]], s = n[0] * (cx - a[0]) + n[1] * (cy - a[1]) > 0 ? -1 : 1;
    return [n[0] * s, n[1] * s, 0, (n[0] * a[0] + n[1] * a[1]) * s];
  })] };
}

/** A gable end: the triangle of a wall under a roof, across x at y = `y` (looking out to -y). */
export const gableWall = (role: string, half: number, z: number, rise: number, y: number, thick = 0.06): Primitive =>
  ({ shape: "hull", role, planes: [[0, -1, 0, -y], [0, 1, 0, y + thick], [0, 0, -1, -z], [rise / half, 0, 1, z + rise], [-rise / half, 0, 1, z + rise]] });

export interface Roof {
  /** Half the width between the walls, the top of the walls, how high the ridge is above it, the eaves. */
  half: number;
  z: number;
  rise: number;
  eave: number;
  /** Colours in turn of the courses, the line under each, the ridge, the boards of the gables. */
  tiles: string[];
  line: string;
  ridge: string;
  board: string;
  courses?: number;
  thick?: number;
  /** A ruin: the courses that have fallen, their battens left. */
  skip?: (side: number, course: number) => boolean;
}

/** A roof of two slopes along y from y0 to y1; `n`, `s`: a gable board at that end. Laid in courses. */
export function roofY(r: Roof, y0: number, y1: number, n: boolean, s: boolean): Primitive[] {
  const k = r.rise / r.half, rows = r.courses ?? 5, reach = r.half + r.eave, out: Primitive[] = [], t = r.thick ?? 0.07;
  for (const side of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      const a = reach * (1 - i / rows), b = reach * (1 - (i + 1) / rows), za = r.z + r.rise - k * a, zb = r.z + r.rise - k * b, lift = 0.022;
      if (r.skip?.(side, i)) {
        for (const y of [y0 + 0.12, (y0 + y1) / 2, y1 - 0.12]) out.push(beam(r.board, [side * a, y, za], [side * b, y, zb], t));
        continue;
      }
      // each course laps over the one below
      const pts: Vec3[] = side > 0 ? [[a, y0, za + lift], [a, y1, za + lift], [b, y1, zb], [b, y0, zb]] : [[-a, y1, za + lift], [-a, y0, za + lift], [-b, y0, zb], [-b, y1, zb]];
      const c = sheet(r.tiles[i % r.tiles.length], pts, 0.03);
      if (c) out.push(c);
      if (i) out.push(box(r.line, 0.018, y1 - y0, 0.02, side * (a + 0.004), (y0 + y1) / 2, za - 0.004));
    }
    // the underside and the board along the eave
    out.push(box(r.board, 0.05, y1 - y0, 0.075, side * (reach - 0.01), (y0 + y1) / 2, r.z - k * r.eave - 0.05));
    for (const [on, y, d] of [[n, y0, -1], [s, y1, 1]] as [boolean, number, number][]) {
      if (on) out.push(beam(r.board, [side * (reach + 0.02), y + d * 0.005, r.z - k * r.eave - 0.01], [0, y + d * 0.005, r.z + r.rise + 0.01], t));
    }
  }
  out.push(box(r.ridge, 0.11, y1 - y0, 0.06, 0, (y0 + y1) / 2, r.z + r.rise - 0.02));
  return out;
}

/** The half of a hall's module, in tiles. */
const M = 1.5;
/** The ways a hall goes on from a module: N, E, S, W. */
export const JOINS: Record<string, boolean[]> = { Lone: [false, false, false, false], End: [false, false, true, false], Line: [true, false, true, false], Turn: [false, true, true, false], Fork: [true, true, true, false] };

export interface HallStyle {
  roof: Roof;
  /** The bare wall and what it stands on. */
  body: (x0: number, x1: number, y0: number, y1: number) => Primitive[];
  /** A wall seen along N, its face at y = -half: from x0 to x1; the door in its middle; a gable over it. */
  wall: (x0: number, x1: number, door: boolean, gable: boolean) => Primitive[];
  /** On top of the ridges: at the end of a gable (along N, at y), and in the middle of the module. */
  crown?: (part: string) => Primitive[];
}

/** One module of a hall, three by three tiles: it goes on to its open sides and has a gable at each end of a ridge. */
export function hallPart(style: HallStyle, part: string, open: readonly boolean[] = JOINS[part]): Primitive[] {
  const { roof } = style, h = roof.half, over = h + roof.eave * 0.85, out: Primitive[] = [], lone = part === "Lone";
  const gables = [0, 1, 2, 3].map((s) => !open[s] && (open[(s + 2) % 4] || (lone && s % 2 === 0)));
  const quarter = Math.PI / 2;
  // north to south
  if (open[0] || open[2] || lone) {
    out.push(...style.body(-h, h, open[0] ? -M : -h, open[2] ? M : h), ...roofY(roof, open[0] ? -M : -over, open[2] ? M : over, !open[0], !open[2]));
  }
  // east and west: the same, turned; a wing that ends in the middle of another needs no end of its own there
  if (open[1] || open[3]) {
    const y0 = open[1] ? -M : gables[1] ? -over : 0, y1 = open[3] ? M : gables[3] ? over : 0;
    out.push(...turned([...style.body(-h, h, open[1] ? -M : -h, open[3] ? M : h), ...roofY(roof, y0, y1, gables[1], gables[3])], quarter));
  }
  for (let s = 0; s < 4; s++) {
    if (open[s]) continue;
    // along the wall seen from outside, +x is the next side clockwise
    out.push(...turned(style.wall(open[(s + 3) % 4] ? -M : -h, open[(s + 1) % 4] ? M : h, part === "Line" ? s === 3 : part === "Turn" ? s === 0 : part === "Fork" ? s === 3 : s === 0, gables[s]), s * quarter));
  }
  return [...out, ...style.crown?.(part) ?? []];
}
/** The five drawings of a hall that joins. */
export const hallModel = (style: HallStyle): Model => ({ w: 3, d: 3, parts: Object.fromEntries(Object.keys(JOINS).map((p) => [p, () => hallPart(style, p)])) });

/** An arch in a wall along N at y: a ring of dressed stones about a hollow of `fill`; `pointed`: two arcs. */
export function archN(x: number, y: number, w: number, z: number, h: number, ring: string, fill: string, pointed = false, thick = 0.035): Primitive[] {
  const r = w / 2, spring = z + h - r * (pointed ? 1.5 : 1), pts: [number, number][] = [[-r, 0], [r, 0]], top: [number, number][] = [], n = 7;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    top.push(pointed ? [r * (1 - (2 * i) / n), 1.5 * r * Math.sqrt(Math.max(0, 1 - Math.abs(1 - (2 * i) / n) ** 1.6))] : [Math.cos(a) * r, Math.sin(a) * r]);
  }
  const face = (role: string, grow: number, out: number) => {
    const g = (r + grow) / r, low = [[-r - grow, z], [r + grow, z]], arc = top.map(([a, b]) => [a * g, spring + b * g]);
    return sheet(role, [...low, ...arc].map(([a, b]): Vec3 => [x + a, y - out, b]), 0.02);
  };
  void pts;
  return [face(ring, 0.045, thick * 0.6), face(fill, 0, thick)].filter((p): p is Primitive => !!p);
}

/** Leaves in a low mound. */
export const bush = (x: number, y: number, z: number, s: number, rng: Rng, roles = ["leaf", "leafB"]): Primitive[] => [rock(roles[0], x, y, z + s * 0.5, s, s, s * 0.75, rng, 0.18, 1), rock(roles[1], x + s * 0.5, y + s * 0.35, z + s * 0.35, s * 0.6, s * 0.6, s * 0.5, rng, 0.2, 1)];
/** A small vial: its glass in the colour of what it holds, a cork. */
export const vial = (role: string, x: number, y: number, z: number, k = 1): Primitive[] => [cyl(role, 0.05 * k, 0.085 * k, x, y, z, 7, 0.042 * k), cyl("ivory", 0.02 * k, 0.05 * k, x, y, z + 0.085 * k, 6), cyl("bark", 0.026 * k, 0.025 * k, x, y, z + 0.13 * k, 6)];
/** A star of thin gold bars on a wall along N. */
export const starN = (x: number, y: number, z: number, r: number, role = "gold"): Primitive[] => [0, 1, 2, 3].map((i) => box(role, r * (i % 2 ? 1.4 : 2), 0.02, r * 0.24, x, y, z - r * 0.12, 0, 0, 0)).map((b, i) => {
  const a = (i * Math.PI) / 4, l = r * (i % 2 ? 0.7 : 1);
  void b;
  return beam(role, [x - Math.cos(a) * l, y, z - Math.sin(a) * l], [x + Math.cos(a) * l, y, z + Math.sin(a) * l], r * 0.2);
});
/** Flags of stone in a round, or the round ground of a camp: `rings` of them. */
export const flat = (role: string, r: number, z: number, h = 0.012, sides = 26, x = 0, y = 0, phase = 0): Primitive => ({ shape: "frustum", r0: r, r1: r, h, sides, role, pos: [x, y, z], phase });
