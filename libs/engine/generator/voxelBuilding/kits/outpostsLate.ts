/**
 * The outposts of the later ages (5 to 7): foundry folk of the hills, the hidden station of the woods, the hidden lab of
 * the desert. Same mould as kits/outposts.ts, but their houses are not pitched-roof cabins: `hall` draws tall works from
 * the cells (storeys, parapets, one tower cell), and the house standing alone is each people's great machine (blast
 * furnace, lattice mast, dome). Fronts to -y, blocks from -1 to 1, a block joined to a house has it on +x. Pure.
 */
import { box, cyl, flat, moved, type Primitive, rock, rod, type Rng, sheet, type Vec3 } from "./homesTools.ts";
import type { CellHouse } from "./forestHouses.ts";
import type { OutpostStyle } from "./outposts.ts";

export const LATE_PALETTE: Record<string, string> = {
  // foundry
  fbrick: "#8e4535", fbrickB: "#773729", fbrickC: "#a55742", fsoot: "#35302e", firon: "#55565c", fironB: "#6f7279", frust: "#a8602f", froof: "#474b55", froofB: "#5a5f6b",
  cinder: "#5c5550", cinderB: "#4a4441", steam: "#eceae6", steamB: "#d4d2cf", molten: "#ff8a1e", moltenB: "#ffd04a", coal: "#26242a", brass: "#c79a45",
  // relay station
  rpanel: "#4f6259", rpanelB: "#43544c", rpanelC: "#5d7268", rbase: "#85877c", rsteel: "#aeb6b8", rsteelB: "#7f888c", rdish: "#dfe4e2", rglow: "#7ff0e0",
  rmoss: "#587038", rmossB: "#47602f", rfir: "#24492f", rfirB: "#2f5a39", rsoil: "#5d6a3c", rred: "#d8432f", rwhite: "#eeeae0",
  // hidden lab
  lwall: "#e4e2dc", lwallB: "#cfcdc6", lwallC: "#f3f1ec", lmetal: "#9aa3ab", lmetalB: "#6d7781", lglass: "#4fd6e8", lglassB: "#2c8fb0", lorange: "#f08a2c",
  lsolar: "#22365f", lsolarB: "#35508a", lslab: "#c9c3b3", lslabB: "#b7b09f", lsand: "#dcb978", ldark: "#2c323a", lgreen: "#7fe07a",
};

type Draw = (rng: Rng) => Primitive[];
const face = (role: string, pts: Vec3[], thick = 0.04): Primitive[] => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const ring = (role: string, r: number, x: number, y: number, z: number, h = 0.05, sides = 12): Primitive => cyl(role, r, h, x, y, z, sides);
const lampAt = (x: number, y: number, h: number, post: string, glow: string): Primitive[] => [rod([x, y, 0], [x, y, h], 0.035, 0.028, post, 6), box(glow, 0.1, 0.1, 0.09, x, y, h), box(post, 0.14, 0.14, 0.04, x, y, h + 0.09)];
const pipe = (pts: Vec3[], r: number, role: string): Primitive[] => pts.slice(1).flatMap((b, i) => [rod(pts[i], b, r, r, role, 8), rock(role, b[0], b[1], b[2], r * 1.25, r * 1.25, r * 1.25, () => 0.5, 0, 1)]);
/** Puffs rising and growing from a mouth. */
const smoke = (x: number, y: number, z: number, rng: Rng, n = 4, k = 1): Primitive[] => Array.from({ length: n }, (_, i) => {
  const s = (0.1 + i * 0.045) * k;
  return rock(i % 2 ? "steam" : "steamB", x + i * 0.11 * k + (rng() - 0.5) * 0.05, y + i * 0.04 * k, z + 0.1 + i * 0.2 * k, s, s, s * 0.8, rng, 0.18, 1);
});
/** A tall round chimney with its bands and smoke. */
function stack(x: number, y: number, z: number, h: number, r: number, rng: Rng, role = "fbrick", puffs = 4): Primitive[] {
  return [box("fsoot", r * 2.5, r * 2.5, 0.2, x, y, z), cyl(role, r, h, x, y, z, 12, r * 0.66), ring("firon", r * 0.93, x, y, z + h * 0.34), ring("firon", r * 0.82, x, y, z + h * 0.66), ring("fsoot", r * 0.84, x, y, z + h - 0.06, 0.13), cyl("coal", r * 0.55, 0.02, x, y, z + h + 0.07, 10), ...smoke(x, y, z + h, rng, puffs, r / 0.17)];
}
/** A square lattice tower from half width w0 at z0 to w1 at z1. */
function lattice(x: number, y: number, z0: number, z1: number, w0: number, w1: number, role: string, bays: number, r = 0.028): Primitive[] {
  const out: Primitive[] = [], at = (i: number, j: number, k: number): Vec3 => { const t = k / bays, w = w0 + (w1 - w0) * t; return [x + i * w, y + j * w, z0 + (z1 - z0) * t]; };
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let c = 0; c < 4; c++) {
    const [i, j] = corners[c], [m, n] = corners[(c + 1) % 4];
    out.push(rod(at(i, j, 0), at(i, j, bays), r * 1.4, r, role, 5));
    for (let k = 0; k < bays; k++) out.push(rod(at(i, j, k + 1), at(m, n, k + 1), r * 0.7, r * 0.7, role, 4), rod(at(i, j, k), at(m, n, k + 1), r * 0.6, r * 0.6, role, 4));
  }
  return out;
}
/** A dish of radius r about c, facing along (dx, dy) and up. */
function dish(c: Vec3, r: number, dx: number, dy: number, role = "rdish", back = "rsteelB"): Primitive[] {
  const l = Math.hypot(dx, dy, 0.7), n: Vec3 = [dx / l, dy / l, 0.7 / l], ul = Math.hypot(n[0], n[1]), u: Vec3 = [-n[1] / ul, n[0] / ul, 0];
  const v: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const p = (i: number, k: number, d: number): Vec3 => { const a = (i / 12) * Math.PI * 2; return c.map((q, j) => q + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * r * k + n[j] * d) as Vec3; };
  const out: Primitive[] = [];
  for (let i = 0; i < 12; i++) out.push(...face(role, [p(i, 0.2, 0), p(i + 1, 0.2, 0), p(i + 1, 1, r * 0.3), p(i, 1, r * 0.3)], 0.025), ...face(back, [p(i, 0, -0.03), p(i + 1, 0.3, -0.01), p(i, 0.3, -0.01)], 0.02), rod(p(i, 1, r * 0.3), p(i + 1, 1, r * 0.3), 0.016, 0.016, back, 4));
  const tip = c.map((q, j) => q + n[j] * r * 0.85) as Vec3;
  out.push(rod(c, tip, 0.014, 0.014, "fsoot", 4), rock("rred", tip[0], tip[1], tip[2], 0.04, 0.04, 0.04, () => 0.5, 0, 1));
  return out;
}

// ---------- the halls: walls, windows, flat roofs from the cells ----------

interface HallLook {
  wall: string;
  base: string;
  band: string;
  roof: string;
  parapet: string;
  glow: string;
  frame: string;
  door: string;
  /** Height of the main house, of the lower ones, of the tower cell. */
  heights: [number, number, number];
  /** Windows as long ribbons (else tall arched-like slots). */
  ribbon: boolean;
  /** Posts or buttresses at the outer corners. */
  corner: string;
}
const SIDE: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const IN = 0.08;

/** A point of the cell seen from its side d: s along it, t inward. */
const sideAt = (x: number, y: number, d: number, s: number, t: number, z: number): Vec3 => {
  const [u, v] = [[s, t], [1 - t, s], [1 - s, 1 - t], [t, 1 - s]][d];
  return [x + u, y + v, z];
};
/** The cell at an end of the house, the farthest back: where the tower stands. */
function towerCell(cells: [number, number][]): [number, number] {
  const has = new Set(cells.map((c) => c.join(","))), n = ([x, y]: [number, number]) => SIDE.filter(([a, b]) => has.has(`${x + a},${y + b}`)).length;
  return [...cells].sort((a, b) => n(a) - n(b) || b[1] + b[0] - a[1] - a[0])[0];
}
/** One cell of a hall up to height h: walls where no neighbour is as high, its roof and parapet. */
function hallCell(house: CellHouse, x: number, y: number, h: number, high: (x: number, y: number) => number, look: HallLook): Primitive[] {
  const out: Primitive[] = [];
  const slab = (role: string, d: number, s: number, t: number, w: number, deep: number, tall: number, z: number): Primitive => {
    const [px, py] = sideAt(x, y, d, s, t, 0);
    return box(role, d % 2 ? deep : w, d % 2 ? w : deep, tall, px, py, z);
  };
  const open = [0, 1, 2, 3].filter((d) => high(x + SIDE[d][0], y + SIDE[d][1]) < h);
  const x0 = x + (open.includes(3) && high(x - 1, y) === 0 ? IN : 0), x1 = x + 1 - (open.includes(1) && high(x + 1, y) === 0 ? IN : 0);
  const y0 = y + (open.includes(0) && high(x, y - 1) === 0 ? IN : 0), y1 = y + 1 - (open.includes(2) && high(x, y + 1) === 0 ? IN : 0);
  out.push(box(look.wall, x1 - x0, y1 - y0, h, (x0 + x1) / 2, (y0 + y1) / 2, 0), box(look.roof, x1 - x0 - 0.06, y1 - y0 - 0.06, 0.03, (x0 + x1) / 2, (y0 + y1) / 2, h));
  for (const d of open) {
    const below = high(x + SIDE[d][0], y + SIDE[d][1]), t = below ? 0 : IN;
    out.push(slab(look.parapet, d, 0.5, t + 0.015, 1 - t * 2 + 0.06, 0.09, 0.11, h - 0.02));
    if (!below) out.push(slab(look.base, d, 0.5, t, 1 - t * 2, 0.05, 0.16, 0), slab(look.band, d, 0.5, t, 1 - t * 2, 0.04, 0.05, 0.62));
    const door = !below && house.door.x === x && house.door.y === y && house.door.side === d;
    for (let z = 0.24; z + 0.28 < h; z += 0.5) {
      if (z < below || (door && z < 0.5)) continue;
      if (look.ribbon) out.push(slab(look.frame, d, 0.5, t - 0.005, 0.72, 0.035, 0.2, z), slab(look.glow, d, 0.5, t - 0.02, 0.66, 0.03, 0.13, z + 0.035), slab(look.frame, d, 0.5, t - 0.03, 0.035, 0.03, 0.16, z + 0.02));
      else for (const s of [0.3, 0.7]) out.push(slab(look.frame, d, s, t - 0.005, 0.2, 0.04, 0.29, z), slab(look.glow, d, s, t - 0.02, 0.12, 0.03, 0.22, z + 0.035), slab(look.frame, d, s, t - 0.03, 0.025, 0.03, 0.22, z + 0.035));
    }
    if (door) out.push(slab(look.frame, d, 0.5, t - 0.02, 0.46, 0.06, 0.55, 0), slab(look.door, d, 0.5, t - 0.04, 0.34, 0.05, 0.48, 0), slab(look.glow, d, 0.5, t - 0.07, 0.3, 0.03, 0.05, 0.57));
    // a buttress or a post where the wall turns
    if (open.includes((d + 1) % 4) && !below) { const [px, py] = sideAt(x, y, d, 1 - IN, IN, 0); out.push(box(look.corner, 0.11, 0.11, h + 0.1, px, py, 0)); }
  }
  return out;
}
/** The height of every cell of a house and its hall walls. */
function works(house: CellHouse, main: boolean, look: HallLook): { out: Primitive[]; tower: [number, number]; h: number; top: number } {
  const has = new Set(house.cells.map((c) => c.join(","))), tower = towerCell(house.cells), h = look.heights[main ? 0 : 1], top = main ? look.heights[2] : h;
  const high = (x: number, y: number) => !has.has(`${x},${y}`) ? 0 : x === tower[0] && y === tower[1] ? top : h;
  return { out: house.cells.flatMap(([x, y]) => hallCell(house, x, y, high(x, y), high, look)), tower, h, top };
}
const middle = (cells: [number, number][]): { x: number; y: number; w: number; d: number } => {
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0 };
};
/** The other cells of a house, for the things on its roofs. */
const roofs = (cells: [number, number][], tower: [number, number]) => cells.filter(([x, y]) => x !== tower[0] || y !== tower[1]);

/** The ground of a block, mottled. */
function ground(rng: Rng, base: string, spots: string[], n = 20): Primitive[] {
  const out: Primitive[] = [box(base, 2, 2, 0.02, 0, 0, -0.012)];
  for (let i = 0; i < n; i++) out.push(flat(spots[Math.floor(rng() * spots.length)], 0.07 + rng() * 0.14, 0.009 + i * 0.0001, 0.004, 8, (rng() - 0.5) * 1.7, (rng() - 0.5) * 1.7));
  return out;
}
/** A lean roof on steel posts, falling from the joint side (+x, past the edge) to x0. */
function canopy(x0: number, x1: number, y0: number, y1: number, z: number, roles: [string, string], post: string): Primitive[] {
  const out: Primitive[] = [], n = Math.round((y1 - y0) / 0.16), w = (y1 - y0) / n;
  for (let i = 0; i < n; i++) { const a = y0 + i * w; out.push(...face(roles[i % 2], [[x0, a, z], [x1, a, z + 0.24], [x1, a + w, z + 0.24], [x0, a + w, z]], 0.045)); }
  for (const x of [x0 + 0.08, 0.6]) for (const y of [y0 + 0.08, y1 - 0.08]) out.push(rod([x, y, 0], [x, y, z + 0.24 * ((x - x0) / (x1 - x0))], 0.04, 0.035, post, 6));
  return out;
}
const crates = (x: number, y: number, role: string, band: string, rng: Rng, n = 3): Primitive[] => Array.from({ length: n }, (_, i) => {
  const px = x + (i % 2) * 0.24, pz = Math.floor(i / 2) * 0.2;
  return [box(role, 0.21, 0.21, 0.19, px, y, pz, (rng() - 0.5) * 0.2), box(band, 0.225, 0.05, 0.2, px, y, pz)];
}).flat();

// ---------- the foundry folk of the hills (age 5) ----------

const FOUNDRY_LOOK: HallLook = { wall: "fbrick", base: "fsoot", band: "fbrickC", roof: "froof", parapet: "fsoot", glow: "moltenB", frame: "firon", door: "frust", heights: [0.95, 0.8, 1.5], ribbon: false, corner: "fbrickB" };
/** A sawtooth roof over one cell, its glazing towards -x. */
const saw = (x: number, y: number, z: number): Primitive[] => [
  ...face("froofB", [[x + 0.1, y + 0.08, z + 0.34], [x + 0.92, y + 0.08, z + 0.03], [x + 0.92, y + 0.92, z + 0.03], [x + 0.1, y + 0.92, z + 0.34]], 0.04),
  box("moltenB", 0.03, 0.76, 0.22, x + 0.11, y + 0.5, z + 0.07), ...[0.1, 0.5, 0.9].map((s) => box("firon", 0.06, 0.04, 0.34, x + 0.11, y + s, z)),
  ...[0.09, 0.91].flatMap((s) => face("fbrickB", [[x + 0.1, y + s, z], [x + 0.92, y + s, z], [x + 0.1, y + s, z + 0.34]], 0.04)),
];
/** The blast furnace: brick hearth, iron shaft ringed, a catwalk, the gas pipes over the top. */
function furnace(x: number, y: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("fbrickB", 1.5, 1.5, 0.45, x, y, 0), box("fsoot", 1.58, 1.58, 0.1, x, y, 0.45)];
  out.push(box("fsoot", 0.42, 0.12, 0.34, x, y - 0.76, 0), box("molten", 0.3, 0.06, 0.24, x, y - 0.8, 0), box("moltenB", 0.14, 0.04, 0.1, x, y - 0.83, 0), box("molten", 0.14, 0.5, 0.02, x, y - 1.0, 0.012));
  out.push(cyl("frust", 0.56, 0.95, x, y, 0.55, 14, 0.66), cyl("firon", 0.66, 1.0, x, y, 1.5, 14, 0.34), ...[0.75, 1.15, 1.5, 1.95].map((z, i) => ring("fsoot", [0.62, 0.66, 0.7, 0.55][i], x, y, z, 0.07, 14)));
  // the catwalk and its rail
  out.push(ring("fironB", 0.76, x, y, 2.3, 0.05, 14));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, b = a + Math.PI / 5, p = (q: number, z: number): Vec3 => [x + Math.cos(q) * 0.72, y + Math.sin(q) * 0.72, z]; out.push(rod(p(a, 2.33), p(a, 2.55), 0.016, 0.016, "firon", 4), rod(p(a, 2.53), p(b, 2.53), 0.018, 0.018, "brass", 4)); }
  out.push(cyl("firon", 0.34, 0.45, x, y, 2.5, 12, 0.24), cyl("fsoot", 0.3, 0.1, x, y, 2.95, 12), box("molten", 0.2, 0.2, 0.03, x, y, 3.05));
  out.push(...pipe([[x + 0.1, y, 3.0], [x + 0.1, y, 3.45], [x + 0.72, y + 0.34, 3.25], [x + 0.78, y + 0.4, 0.5]], 0.085, "fironB"), ...pipe([[x - 0.6, y + 0.55, 0.4], [x - 0.6, y + 0.55, 2.0], [x - 0.3, y + 0.25, 2.2]], 0.06, "frust"));
  return [...out, ...smoke(x - 0.1, y, 3.05, rng, 5, 1.25)];
}
function foundryHall(house: CellHouse, rng: Rng, i: number): Primitive[] {
  if (i === 1) {
    const m = middle(house.cells);
    // the furnace alone on its lot, raised on a high hearth, hot bands round its shaft
    return [
      box("cinderB", m.w - 0.1, m.d - 0.1, 0.08, m.x, m.y, 0), box("fbrickC", 1.7, 1.7, 0.75, m.x, m.y, 0), box("fsoot", 0.5, 0.1, 0.5, m.x, m.y - 0.86, 0), box("molten", 0.38, 0.05, 0.4, m.x, m.y - 0.9, 0), box("moltenB", 0.2, 0.03, 0.18, m.x, m.y - 0.93, 0),
      ...moved(furnace(m.x, m.y, rng), 0, 0, 0.7), ...[1.75, 2.7].map((z) => ring("molten", 0.72 - (z - 1.75) * 0.14, m.x, m.y, z, 0.14, 14)),
    ];
  }
  const w = works(house, i === 0, FOUNDRY_LOOK), [tx, ty] = w.tower, out = w.out;
  roofs(house.cells, w.tower).forEach(([x, y], k) => { if (k % 2 === 0) out.push(...saw(x, y, w.h)); });
  if (i === 0) out.push(...stack(tx + 0.5, ty + 0.5, w.top, 0.7, 0.17, rng, "fbrickC", 2));
  else out.push(...saw(tx, ty, w.top));
  return out;
}
const cinder = (rng: Rng): Primitive[] => ground(rng, "cinder", ["cinderB", "cinderB", "cinder", "frust"]);
/** Ore and coal in their bins, a belt climbing into the works. */
const fdyOre: Draw = (rng) => {
  const out = cinder(rng);
  for (const [y, role] of [[0.4, "coal"], [-0.4, "frust"]] as const) {
    out.push(box("firon", 0.8, 0.06, 0.34, -0.45, y - 0.34, 0), box("firon", 0.8, 0.06, 0.34, -0.45, y + 0.34, 0), box("firon", 0.06, 0.68, 0.34, -0.86, y, 0), cyl(role, 0.34, 0.36, -0.45, y, 0, 9, 0.03));
  }
  const a: Vec3 = [-0.15, 0, 0.14], b: Vec3 = [1.3, 0, 1.35];
  out.push(...face("fsoot", [[a[0], -0.15, a[2]], [b[0], -0.15, b[2]], [b[0], 0.15, b[2]], [a[0], 0.15, a[2]]], 0.05), rod([a[0], -0.18, a[2]], [b[0], -0.18, b[2]], 0.035, 0.035, "brass", 5), rod([a[0], 0.18, a[2]], [b[0], 0.18, b[2]], 0.035, 0.035, "brass", 5));
  for (const t of [0.35, 0.7]) for (const y of [-0.17, 0.17]) out.push(rod([a[0] + (b[0] - a[0]) * t, y, 0], [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t], 0.03, 0.03, "firon", 5));
  for (let i = 0; i < 6; i++) out.push(rock("coal", a[0] + 0.2 + i * 0.2, 0, a[2] + 0.2 + i * 0.166, 0.09, 0.08, 0.07, rng, 0.3, 0));
  return out;
};
/** The casting shed: moulds glowing, ingots, the crucible on its beam. */
const fdyCast: Draw = (rng) => {
  const out = [...cinder(rng), ...canopy(-0.82, 1.25, -0.55, 0.7, 0.9, ["froof", "froofB"], "firon")];
  for (let i = 0; i < 3; i++) out.push(box("fsoot", 0.3, 0.2, 0.08, -0.55 + i * 0.4, -0.66, 0), box(i < 2 ? "molten" : "fironB", 0.2, 0.11, 0.03, -0.55 + i * 0.4, -0.66, 0.08));
  out.push(cyl("fsoot", 0.2, 0.36, -0.2, 0.05, 0.3, 10, 0.27), cyl("molten", 0.24, 0.03, -0.2, 0.05, 0.64, 10), cyl("firon", 0.05, 0.3, -0.2, 0.05, 0, 8));
  for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "fironB" : "firon", 0.26, 0.09, 0.07, 0.4, 0.2 + (i % 3) * 0.12, Math.floor(i / 3) * 0.075));
  return out;
};
/** A boiler lying on its cradles, its stack and its steam, piped into the works. */
const fdyBoiler: Draw = (rng) => {
  const out = [...cinder(rng), box("fbrickB", 1.1, 0.7, 0.2, -0.2, 0.05, 0), rod([-0.72, 0.05, 0.52], [0.4, 0.05, 0.52], 0.34, 0.34, "frust", 14)];
  for (const x of [-0.66, -0.3, 0.06, 0.36]) out.push(rod([x, 0.05, 0.52], [x + 0.05, 0.05, 0.52], 0.36, 0.36, "fsoot", 14));
  out.push(rod([-0.78, 0.05, 0.52], [-0.72, 0.05, 0.52], 0.2, 0.2, "brass", 12), cyl("firon", 0.09, 0.35, -0.52, 0.05, 0.8, 8), ...pipe([[0.1, 0.05, 0.82], [0.1, 0.05, 1.1], [1.3, 0.05, 1.1]], 0.07, "fironB"), ...pipe([[0.3, -0.2, 0.3], [0.3, -0.55, 0.3], [0.3, -0.55, 0.02]], 0.045, "brass"));
  out.push(cyl("coal", 0.24, 0.18, -0.45, -0.62, 0, 9, 0.02), ...crates(0.45, 0.6, "fbrickC", "firon", rng));
  return out;
};
/** The headframe over the shaft, its two wheels, the winding shed. */
const fdyHead: Draw = (rng) => {
  const out = [...cinder(rng), box("fsoot", 0.8, 0.8, 0.14, -0.25, -0.05, 0), box("coal", 0.5, 0.5, 0.02, -0.25, -0.05, 0.14), ...lattice(-0.25, -0.05, 0.1, 1.7, 0.44, 0.22, "frust", 4, 0.035), box("firon", 0.56, 0.56, 0.07, -0.25, -0.05, 1.7)];
  for (const y of [-0.2, 0.12]) {
    const at = (i: number): Vec3 => [-0.25 + Math.cos((i / 12) * Math.PI * 2) * 0.3, y, 2.08 + Math.sin((i / 12) * Math.PI * 2) * 0.3];
    for (let i = 0; i < 12; i++) out.push(rod(at(i), at(i + 1), 0.033, 0.033, "fsoot", 5));
    for (let i = 0; i < 4; i++) out.push(rod(at(i), at(i + 6), 0.015, 0.015, "firon", 4));
    out.push(rod([-0.25, y, 1.74], [-0.25, y, 2.08], 0.035, 0.035, "firon", 5), rod([0.05, y, 2.08], [0.62, 0.5, 0.55], 0.008, 0.008, "fsoot", 4));
  }
  out.push(box("fbrick", 0.56, 0.5, 0.55, 0.65, 0.55, 0), box("froof", 0.62, 0.56, 0.08, 0.65, 0.55, 0.55), box("moltenB", 0.16, 0.03, 0.18, 0.65, 0.29, 0.22), ...crates(0.45, -0.68, "firon", "coal", rng));
  return out;
};
/** The quench tank and the slag. */
const fdyCool: Draw = (rng) => [
  ...cinder(rng), box("firon", 1.1, 0.8, 0.3, -0.3, 0.3, 0), box("lglassB", 0.98, 0.68, 0.02, -0.3, 0.3, 0.3),
  ...[[0.55, -0.5, 0.32], [0.15, -0.68, 0.2], [0.72, -0.05, 0.16]].map(([x, y, r]) => rock("cinderB", x, y, 0.06, r, r, r * 0.7, rng, 0.35, 0)), rock("molten", 0.5, -0.58, 0.18, 0.09, 0.08, 0.05, rng, 0.3, 0),
];
/** Rails and tipping wagons from the gate. */
const fdyRails: Draw = (rng) => {
  const out = [...cinder(rng), ...Array.from({ length: 11 }, (_, i) => box("fsoot", 0.44, 0.08, 0.025, 0, -0.9 + i * 0.18, 0.005)), ...[-0.13, 0.13].map((x) => box("fironB", 0.035, 1.94, 0.035, x, 0, 0.03))];
  for (const y of [-0.3, 0.42]) out.push(box("frust", 0.34, 0.44, 0.22, 0, y, 0.15), box("fsoot", 0.38, 0.48, 0.035, 0, y, 0.36), ...Array.from({ length: 5 }, (_, i) => rock("coal", (rng() - 0.5) * 0.18, y + (i - 2) * 0.08, 0.42, 0.07, 0.07, 0.06, rng, 0.3, 0)));
  out.push(...lampAt(-0.65, 0.35, 1.0, "firon", "moltenB"), ...crates(0.55, -0.6, "fbrickC", "firon", rng, 4), ...pipe([[0.75, -0.2, 0.02], [0.75, -0.2, 0.3], [0.75, 0.9, 0.3]], 0.06, "frust"));
  return out;
};
const fdyFire: Draw = (rng) => [
  ...cinder(rng), cyl("fsoot", 0.78, 0.035, 0, 0, 0, 12), cyl("firon", 0.2, 0.3, 0, 0, 0.04, 10, 0.34), cyl("molten", 0.3, 0.03, 0, 0, 0.34, 10), cyl("moltenB", 0.1, 0.2, 0, 0, 0.36, 6, 0.01), ...smoke(0, 0, 0.55, rng, 3),
  ...[[-0.55, 0, 0.16, 0.56], [0.55, 0, 0.16, 0.56], [0, 0.56, 0.56, 0.16]].map(([x, y, w, d]) => box("fironB", w, d, 0.16, x, y, 0.03)),
];
const FOUNDRY_STYLE: OutpostStyle = {
  hall: foundryHall,
  floor: 0,
  // a lesser chimney
  turret: (rng) => [box("fbrickB", 0.7, 0.7, 0.3, 0, 0, 0), ...stack(0, 0, 0.3, 1.9, 0.2, rng, "fbrick", 2)],
  under: "path",
  soil: "cinder",
  spots: ["cinderB", "cinderB", "cinder", "frust"],
  open(rng, roll, spot) {
    if (roll < 0.05) return [cyl("coal", 0.24, 0.17, spot() * 0.5, spot() * 0.5, 0, 9, 0.02)];
    if (roll < 0.08) return crates(spot() * 0.5, spot() * 0.5, "fbrickC", "firon", rng);
    return roll < 0.1 ? pipe([[-0.35, spot() * 0.5, 0.09], [0.35, spot() * 0.5, 0.09]], 0.08, "frust") : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("cinderB", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "firon" : "fsoot", 0.46, 0.46, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012));
    else for (let i = 0; i < 6; i++) out.push(flat(rng() < 0.5 ? "cinder" : "fsoot", 0.08 + rng() * 0.07, 0.016 + i * 0.0002, 0.003, 8, spot(), spot()));
    return out;
  },
  // a high wall of brick with iron spikes
  fence(_rng, x0, x1) {
    const len = x1 - x0, mid = (x0 + x1) / 2, n = Math.max(1, Math.round(len / 0.12));
    return [box("fsoot", len, 0.15, 0.1, mid, 0, 0), box("fbrick", len, 0.12, 0.55, mid, 0, 0.1), box("fbrickC", len, 0.16, 0.06, mid, 0, 0.65), rod([x0, 0, 0.82], [x1, 0, 0.82], 0.014, 0.014, "firon", 4), ...Array.from({ length: n }, (_, i) => cyl("firon", 0.018, 0.22, x0 + ((i + 0.5) * len) / n, 0, 0.71, 4, 0.002))];
  },
  post: () => [box("fbrickB", 0.26, 0.26, 0.82, 0, 0, 0), box("fsoot", 0.31, 0.31, 0.08, 0, 0, 0.82), box("moltenB", 0.11, 0.11, 0.11, 0, 0, 0.9), box("fsoot", 0.17, 0.17, 0.04, 0, 0, 1.01)],
  gate(rng) {
    const out = [...FOUNDRY_STYLE.fence(rng, -1, -0.82), ...FOUNDRY_STYLE.fence(rng, 0.82, 1)];
    for (const x of [-0.68, 0.68]) out.push(box("fbrick", 0.36, 0.36, 1.5, x, 0, 0), box("fsoot", 0.42, 0.42, 0.1, x, 0, 1.5), box("fsoot", 0.42, 0.42, 0.14, x, 0, 0), box("moltenB", 0.1, 0.03, 0.2, x, -0.2, 0.95), cyl("froof", 0.3, 0.28, x, 0, 1.6, 4, 0.01));
    out.push(box("firon", 1.1, 0.14, 0.12, 0, 0, 1.3), box("frust", 0.5, 0.06, 0.24, 0, -0.05, 1.02), box("brass", 0.14, 0.05, 0.12, 0, -0.09, 1.08));
    return out;
  },
};

// ---------- the hidden station of the woods (age 6) ----------

const RELAY_LOOK: HallLook = { wall: "rpanel", base: "rbase", band: "rpanelC", roof: "rmossB", parapet: "rpanelB", glow: "rglow", frame: "rpanelB", door: "rsteelB", heights: [1.0, 0.8, 1.9], ribbon: true, corner: "rsteelB" };
/** A tall dark fir. */
const fir = (x: number, y: number, s: number): Primitive[] => [cyl("fsoot", 0.07 * s, 0.4 * s, x, y, 0, 7), ...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "rfirB" : "rfir", (0.4 - i * 0.07) * s, 0.6 * s, x, y, (0.28 + i * 0.32) * s, 8, 0.01))];
const moss = (x: number, y: number, z: number, rng: Rng): Primitive[] => Array.from({ length: 3 }, () => rock(rng() < 0.5 ? "rmoss" : "rmossB", x + 0.2 + rng() * 0.6, y + 0.2 + rng() * 0.6, z + 0.04, 0.16, 0.14, 0.07, rng, 0.3, 1));
function mast(x: number, y: number, z: number, h: number): Primitive[] {
  const out: Primitive[] = [box("rbase", 0.8, 0.8, 0.14, x, y, z), ...lattice(x, y, z + 0.1, z + h, 0.34, 0.08, "rsteel", 8, 0.026)];
  for (const k of [0.62, 0.84]) out.push(ring("rsteelB", 0.34 - k * 0.2, x, y, z + h * k, 0.035, 8));
  out.push(rod([x, y, z + h], [x, y, z + h + 0.7], 0.028, 0.012, "rsteel", 6), rock("rred", x, y, z + h + 0.73, 0.06, 0.06, 0.06, () => 0.5, 0, 1));
  for (const dz of [0.15, 0.4]) out.push(rod([x - 0.28, y, z + h + dz], [x + 0.28, y, z + h + dz], 0.012, 0.012, "rsteelB", 4), ...[-0.28, 0.28].map((dx) => box("rwhite", 0.05, 0.05, 0.2, x + dx, y, z + h + dz - 0.1)));
  out.push(...dish([x - 0.22, y - 0.2, z + h * 0.66], 0.3, -0.6, -1), ...dish([x + 0.24, y - 0.1, z + h * 0.48], 0.24, 1, -0.3));
  return out;
}
function relayHall(house: CellHouse, rng: Rng, i: number): Primitive[] {
  if (i === 1) {
    const m = middle(house.cells), out: Primitive[] = [];
    const alongY = m.d >= m.w, len = Math.max(m.w, m.d) - 0.2;
    out.push(box("rbase", m.w - 0.14, m.d - 0.14, 0.55, m.x, m.y, 0));
    // the vault of the dynamo hall
    for (let k = 0; k < 8; k++) {
      const p = (j: number, s: number): Vec3 => { const a = (j / 8) * Math.PI, u = -Math.cos(a) * 0.93, z = 0.55 + Math.sin(a) * 0.62; return alongY ? [m.x + u, m.y + s, z] : [m.x + s, m.y + u, z]; };
      out.push(...face(k % 2 ? "rpanel" : "rpanelC", [p(k, -len / 2), p(k + 1, -len / 2), p(k + 1, len / 2), p(k, len / 2)], 0.05));
      for (const s of [-len / 2, 0, len / 2]) out.push(rod(p(k, s), p(k + 1, s), 0.035, 0.035, "rsteelB", 5));
      for (const s of [-len / 2 + 0.02, len / 2 - 0.02]) out.push(...face("rpanelB", [p(k, s), p(k + 1, s), alongY ? [m.x, m.y + s, 0.55] : [m.x + s, m.y, 0.55]], 0.04));
    }
    // its round window and door on the end the camera sees
    const end: Vec3 = alongY ? [m.x, m.y - len / 2 - 0.04, 0.8] : [m.x - len / 2 - 0.04, m.y, 0.8], [nx, ny] = alongY ? [0, 1] : [1, 0];
    out.push(rod([end[0] + nx * 0.02, end[1] + ny * 0.02, end[2]], [end[0] - nx * 0.04, end[1] - ny * 0.04, end[2]], 0.3, 0.3, "rsteel", 14), rod([end[0] - nx * 0.04, end[1] - ny * 0.04, end[2]], [end[0] - nx * 0.06, end[1] - ny * 0.06, end[2]], 0.23, 0.23, "rglow", 14));
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4, c = Math.cos(a) * 0.24, s = Math.sin(a) * 0.24, q = (f: number): Vec3 => [end[0] - nx * 0.07 + (alongY ? c * f : 0), end[1] - ny * 0.07 + (alongY ? 0 : c * f), end[2] + s * f]; out.push(rod(q(-1), q(1), 0.015, 0.015, "rsteelB", 4)); }
    out.push(...mast(m.x, m.y + (alongY ? 0.35 : 0), 1.0, 2.9), ...pipe([[m.x + 0.8, m.y - 0.6, 0.55], [m.x + 0.95, m.y - 0.6, 0.55], [m.x + 0.95, m.y + 0.6, 0.1]], 0.06, "rsteelB"));
    return out;
  }
  const w = works(house, i === 0, RELAY_LOOK), [tx, ty] = w.tower, out = w.out;
  roofs(house.cells, w.tower).forEach(([x, y], k) => {
    if (k % 4 === 1) out.push(rod([x + 0.5, y + 0.5, w.h], [x + 0.5, y + 0.5, w.h + 0.22], 0.05, 0.05, "rsteelB", 6), ...dish([x + 0.5, y + 0.5, w.h + 0.3], 0.34, -1, -0.5 + rng() * 0.4));
    else if (k % 4 === 3) out.push(box("rsteelB", 0.5, 0.4, 0.2, x + 0.5, y + 0.5, w.h), cyl("fsoot", 0.14, 0.03, x + 0.5, y + 0.5, w.h + 0.2, 10));
    else out.push(...moss(x, y, w.h, rng));
  });
  if (i === 0) {
    // the watch room on the tower, glazed all round, its aerials
    out.push(box("rpanelB", 0.98, 0.98, 0.07, tx + 0.5, ty + 0.5, w.top + 0.06), box("rglow", 0.78, 0.78, 0.3, tx + 0.5, ty + 0.5, w.top + 0.13), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("rsteelB", 0.06, 0.06, 0.32, tx + 0.5 + a * 0.39, ty + 0.5 + b * 0.39, w.top + 0.13))), box("rmossB", 1.02, 1.02, 0.1, tx + 0.5, ty + 0.5, w.top + 0.44));
    for (const [dx, h] of [[-0.25, 0.9], [0.05, 1.3], [0.28, 0.6]]) out.push(rod([tx + 0.5 + dx, ty + 0.6, w.top + 0.5], [tx + 0.5 + dx, ty + 0.6, w.top + 0.5 + h], 0.016, 0.008, "rsteel", 5), rock("rred", tx + 0.5 + dx, ty + 0.6, w.top + 0.52 + h, 0.03, 0.03, 0.03, () => 0.5, 0, 1));
  } else out.push(...dish([tx + 0.5, ty + 0.5, w.top + 0.34], 0.36, -0.5, -1), rod([tx + 0.5, ty + 0.5, w.top], [tx + 0.5, ty + 0.5, w.top + 0.34], 0.05, 0.05, "rsteelB", 6));
  return out;
}
const forest = (rng: Rng): Primitive[] => ground(rng, "rsoil", ["rmoss", "rmossB", "rsoil", "rmoss"]);
/** Accumulators in racks under a mossy roof, their cables. */
const rlyBattery: Draw = (rng) => {
  const out = [...forest(rng), box("rbase", 1.5, 1.2, 0.05, -0.05, 0.05, 0), ...canopy(-0.82, 1.25, -0.55, 0.7, 0.85, ["rmoss", "rmossB"], "rsteelB")];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = -0.6 + i * 0.3, y = -0.2 + j * 0.45; out.push(box("fsoot", 0.2, 0.3, 0.42, x, y, 0.05), box(i % 2 ? "rglow" : "rsteel", 0.14, 0.02, 0.07, x, y - 0.16, 0.3), ...[-0.05, 0.05].map((dx) => cyl("brass", 0.025, 0.07, x + dx, y, 0.47, 6))); }
  out.push(...pipe([[-0.6, -0.42, 0.5], [0.5, -0.42, 0.5], [1.3, -0.42, 0.7]], 0.028, "rred"), ...fir(-0.75, 0.82, 0.8));
  return out;
};
/** Drums of wire and the bench where they wind it. */
const rlyWorkshop: Draw = (rng) => {
  const out = [...forest(rng), ...canopy(-0.7, 1.25, -0.4, 0.75, 0.9, ["rpanel", "rpanelC"], "rsteelB")];
  for (const [x, y, r] of [[-0.4, -0.65, 0.22], [0.2, -0.7, 0.17], [-0.25, 0.3, 0.26]]) out.push(rod([x - 0.14, y, r], [x - 0.1, y, r], r, r, "cut", 12), rod([x + 0.1, y, r], [x + 0.14, y, r], r, r, "cut", 12), rod([x - 0.1, y, r], [x + 0.1, y, r], r * 0.66, r * 0.66, "frust", 12));
  out.push(box("rsteelB", 0.6, 0.3, 0.34, 0.45, 0.35, 0), box("rglow", 0.16, 0.03, 0.12, 0.35, 0.19, 0.16), ...crates(0.55, -0.6, "rpanelC", "rsteel", rng), ...fir(-0.82, 0.8, 0.75));
  return out;
};
/** The turbine on its stream, piped in. */
const rlyPump: Draw = (rng) => {
  const out = [...forest(rng), box("rbase", 0.5, 2, 0.04, -0.6, 0, 0), box("lglassB", 0.34, 2, 0.02, -0.6, 0, 0.04)];
  const c: Vec3 = [-0.6, -0.1, 0.42], at = (i: number): Vec3 => [c[0], c[1] + Math.cos((i / 10) * Math.PI * 2) * 0.4, c[2] + Math.sin((i / 10) * Math.PI * 2) * 0.4];
  for (let i = 0; i < 10; i++) out.push(rod(at(i), at(i + 1), 0.04, 0.04, "rsteel", 5), rod(c, at(i), 0.022, 0.022, "rsteelB", 4));
  out.push(rod([-0.66, -0.1, 0.42], [0.15, -0.1, 0.42], 0.05, 0.05, "fsoot", 8), box("rbase", 0.7, 0.66, 0.18, 0.3, -0.05, 0), rod([0.05, -0.1, 0.46], [0.6, -0.1, 0.46], 0.27, 0.27, "rpanelC", 14), ...[0.12, 0.3, 0.48].map((x) => rod([x, -0.1, 0.46], [x + 0.05, -0.1, 0.46], 0.29, 0.29, "brass", 14)), ...pipe([[0.45, -0.1, 0.72], [0.45, -0.1, 0.95], [1.3, -0.1, 0.95]], 0.055, "rsteelB"), ...fir(0.35, 0.72, 0.85));
  return out;
};
/** Two great dishes among the trees. */
const rlyDishes: Draw = (rng) => {
  const out = forest(rng);
  for (const [x, y, h, r] of [[-0.35, -0.15, 0.9, 0.58], [0.5, 0.45, 1.5, 0.42]]) out.push(box("rbase", 0.4, 0.4, 0.12, x, y, 0), rod([x, y, 0], [x, y, h - 0.05], 0.09, 0.06, "rsteelB", 8), ...[0, 2.1, 4.2].map((a) => rod([x + Math.cos(a) * 0.32, y + Math.sin(a) * 0.32, 0], [x, y, h * 0.6], 0.025, 0.025, "rsteel", 5)), ...dish([x, y, h], r, -0.7, -1));
  out.push(...fir(-0.75, 0.72, 0.9), ...fir(0.78, -0.62, 0.55), ...crates(0.2, -0.75, "rpanelC", "rsteel", rng));
  return out;
};
/** A thicket that hides a slim aerial. */
const rlyPines: Draw = (rng) => [...forest(rng), ...fir(-0.55, 0.45, 1.3), ...fir(0.5, 0.55, 1.05), ...fir(-0.5, -0.5, 0.75), ...lattice(0.3, -0.25, 0, 2.0, 0.16, 0.05, "rsteel", 6, 0.018), rod([0.3, -0.25, 2], [0.3, -0.25, 2.4], 0.016, 0.008, "rsteel", 5), rock("rred", 0.3, -0.25, 2.42, 0.045, 0.045, 0.045, () => 0.5, 0, 1), rock("rbase", 0.65, -0.65, 0.07, 0.18, 0.14, 0.11, rng, 0.3, 0)];
/** The way in: cable posts, low lamps. */
const rlyPath: Draw = (rng) => {
  const out = [...forest(rng), ...Array.from({ length: 11 }, (_, i) => box("rbase", 0.46, 0.14, 0.03, (rng() - 0.5) * 0.03, -0.9 + i * 0.18, 0.01))];
  for (const y of [-0.75, 0.05, 0.8]) out.push(rod([0.55, y, 0], [0.55, y, 1.15], 0.035, 0.028, "cut", 6), box("rsteelB", 0.24, 0.05, 0.05, 0.55, y, 1.08));
  for (const dx of [-0.09, 0.09]) out.push(rod([0.55 + dx, -0.75, 1.13], [0.55 + dx, 0.8, 1.13], 0.007, 0.007, "fsoot", 4));
  out.push(...lampAt(-0.42, -0.4, 0.42, "rsteelB", "rglow"), ...lampAt(-0.42, 0.45, 0.42, "rsteelB", "rglow"), ...fir(-0.75, 0.05, 0.85), rock("rmossB", 0.7, -0.4, 0.08, 0.18, 0.16, 0.12, rng, 0.3, 1));
  return out;
};
const rlyFire: Draw = (rng) => {
  const out = [...forest(rng), cyl("rbase", 0.76, 0.035, 0, 0, 0, 12), cyl("fsoot", 0.2, 0.18, 0, 0, 0.035, 10), cyl("molten", 0.14, 0.02, 0, 0, 0.215, 10), cyl("moltenB", 0.07, 0.2, 0, 0, 0.22, 6, 0.01)];
  for (const [x, y, w, d] of [[-0.55, 0, 0.18, 0.56], [0.55, 0, 0.18, 0.56], [0, 0.56, 0.56, 0.18]]) out.push(box("rsteelB", w, d, 0.12, x, y, 0.035), box("cut", w, d, 0.04, x, y, 0.155));
  return [...out, ...fir(-0.75, 0.75, 0.7)];
};
const RELAY_STYLE: OutpostStyle = {
  hall: relayHall,
  floor: 0,
  // a great dish on its pylon
  turret: () => [box("rbase", 0.8, 0.8, 0.2, 0, 0, 0), ...lattice(0, 0, 0.15, 1.6, 0.32, 0.18, "rsteel", 4, 0.035), box("rpanelB", 0.46, 0.46, 0.14, 0, 0, 1.6), rod([0, 0, 1.7], [0, 0, 2.05], 0.08, 0.06, "rsteelB", 8), ...dish([0, -0.05, 2.1], 0.68, -0.7, -1)],
  under: "path",
  soil: "rsoil",
  spots: ["rmoss", "rmossB", "rsoil", "rmoss"],
  // the woods grow on in the free ground: the station is hidden
  open(rng, roll, spot) {
    if (roll < 0.3) return fir(spot() * 0.5, spot() * 0.5, 0.65 + rng() * 0.55);
    return roll < 0.38 ? [rock("rmoss", spot(), spot(), 0.06, 0.18, 0.15, 0.11, rng, 0.3, 1)] : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("cinder", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) for (let i = 0; i < 4; i++) out.push(box(rng() < 0.5 ? "rbase" : "rsteelB", 0.46, 0.46, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012));
    else for (let i = 0; i < 5; i++) out.push(flat(rng() < 0.6 ? "rbase" : "rmossB", 0.07 + rng() * 0.08, 0.016 + i * 0.0002, 0.003, 8, spot(), spot()));
    return out;
  },
  // thin wires on slim posts over a stone footing, one barbed strand leaning out
  fence(_rng, x0, x1) {
    const len = x1 - x0, n = Math.max(1, Math.round(len / 0.5)), w = len / n, out: Primitive[] = [box("rbase", len, 0.1, 0.16, (x0 + x1) / 2, 0, 0)];
    for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; out.push(rod([x, 0, 0], [x, 0, 0.72], 0.022, 0.02, "rsteelB", 5), rod([x, 0, 0.7], [x, -0.07, 0.82], 0.012, 0.012, "rsteelB", 4)); }
    for (const [y, z] of [[0, 0.3], [0, 0.46], [0, 0.62], [-0.07, 0.82]]) out.push(rod([x0, y, z], [x1, y, z], 0.007, 0.007, "rsteelB", 4));
    return out;
  },
  post: () => [rod([0, 0, 0], [0, 0, 0.88], 0.05, 0.04, "rsteelB", 7), box("rglow", 0.08, 0.08, 0.08, 0, 0, 0.88), box("rpanelB", 0.12, 0.12, 0.04, 0, 0, 0.96)],
  gate(rng) {
    const out = [...RELAY_STYLE.fence(rng, -1, -0.76), ...RELAY_STYLE.fence(rng, 0.76, 1)];
    for (const x of [-0.66, 0.66]) out.push(box("rpanel", 0.28, 0.28, 1.0, x, 0, 0), box("rglow", 0.2, 0.3, 0.14, x, 0, 0.66), box("rmossB", 0.36, 0.36, 0.1, x, 0, 1.0), rod([x, 0, 1.1], [x, 0, 1.5], 0.012, 0.008, "rsteel", 4));
    for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "rred" : "rwhite", 0.18, 0.06, 0.07, -0.46 + i * 0.18, -0.08, 0.5));
    return out;
  },
};

// ---------- the hidden lab of the desert (age 7) ----------

const LAB_LOOK: HallLook = { wall: "lwall", base: "lmetalB", band: "lorange", roof: "lwallB", parapet: "lwallC", glow: "lglass", frame: "ldark", door: "lmetal", heights: [1.05, 0.85, 2.4], ribbon: true, corner: "lwallC" };
/** A silo tank with its cap, hoops and ladder. */
function silo(x: number, y: number, z: number, h: number, r: number, role = "lmetal"): Primitive[] {
  const out: Primitive[] = [cyl("lmetalB", r * 1.1, 0.12, x, y, z, 14), cyl(role, r, h, x, y, z + 0.1, 14), ring("lmetalB", r * 1.05, x, y, z + h * 0.35, 0.05, 14), ring("lorange", r * 1.04, x, y, z + h * 0.8, 0.09, 14), cyl("lwallC", r, r * 0.6, x, y, z + h + 0.1, 14, r * 0.25)];
  for (const s of [-0.07, 0.07]) out.push(rod([x + s, y - r - 0.03, z], [x + s, y - r - 0.03, z + h + 0.15], 0.012, 0.012, "ldark", 4));
  for (let k = 0.18; k < h; k += 0.16) out.push(rod([x - 0.07, y - r - 0.03, z + k], [x + 0.07, y - r - 0.03, z + k], 0.01, 0.01, "ldark", 4));
  return out;
}
const vent = (x: number, y: number, z: number): Primitive[] => [box("lmetal", 0.46, 0.46, 0.16, x, y, z), cyl("ldark", 0.17, 0.03, x, y, z + 0.16, 12), box("lmetalB", 0.34, 0.04, 0.02, x, y, z + 0.19), box("lmetalB", 0.04, 0.34, 0.02, x, y, z + 0.19)];
function domeOf(x: number, y: number, z: number, r: number): Primitive[] {
  const profile: [number, number][] = Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * Math.PI / 2) * r, Math.sin((i / 6) * Math.PI / 2) * r]);
  const out: Primitive[] = [{ shape: "lathe", sides: 20, role: "lwallC", pos: [x, y, z], profile }];
  // glazed slot up its front
  for (let i = 0; i < 5; i++) { const a = (i / 6) * Math.PI / 2, b = ((i + 1) / 6) * Math.PI / 2, p = (t: number, dx: number): Vec3 => [x + dx, y - Math.cos(t) * (r + 0.02), z + Math.sin(t) * (r + 0.02)]; out.push(...face("lglass", [p(a, -0.13), p(a, 0.13), p(b, 0.13), p(b, -0.13)], 0.03)); }
  return out;
}
function labHall(house: CellHouse, rng: Rng, i: number): Primitive[] {
  if (i === 1) {
    const m = middle(house.cells), out: Primitive[] = [box("lslab", m.w - 0.06, m.d - 0.06, 0.1, m.x, m.y, 0)];
    out.push(cyl("lwall", 0.95, 0.85, m.x, m.y, 0.05, 20), ring("lmetalB", 0.98, m.x, m.y, 0.05, 0.16, 20), ring("lglass", 0.965, m.x, m.y, 0.46, 0.18, 20), ring("lorange", 0.97, m.x, m.y, 0.74, 0.05, 20), ring("lwallC", 1.0, m.x, m.y, 0.88, 0.08, 20), ...domeOf(m.x, m.y, 0.95, 0.9));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; out.push(box("lwallB", 0.08, 0.08, 0.85, m.x + Math.cos(a) * 0.96, m.y + Math.sin(a) * 0.96, 0.05, a)); }
    out.push(box("lwallB", 0.5, 0.4, 0.62, m.x, m.y - 0.92, 0), box("lmetal", 0.3, 0.05, 0.46, m.x, m.y - 1.13, 0), box("lgreen", 0.3, 0.04, 0.05, m.x, m.y - 1.14, 0.5));
    out.push(rod([m.x, m.y, 1.8], [m.x, m.y, 2.6], 0.03, 0.015, "lmetalB", 6), rock("lorange", m.x, m.y, 2.62, 0.06, 0.06, 0.06, () => 0.5, 0, 1));
    return out;
  }
  const w = works(house, i === 0, LAB_LOOK), [tx, ty] = w.tower, out = w.out;
  roofs(house.cells, w.tower).forEach(([x, y], k) => {
    if (k % 4 === 1) out.push(...silo(x + 0.5, y + 0.5, w.h, 0.7, 0.26));
    else if (k % 4 === 3) out.push(...face("lsolar", [[x + 0.12, y + 0.15, w.h + 0.1], [x + 0.88, y + 0.15, w.h + 0.1], [x + 0.88, y + 0.85, w.h + 0.42], [x + 0.12, y + 0.85, w.h + 0.42]], 0.035), rod([x + 0.5, y + 0.7, w.h], [x + 0.5, y + 0.7, w.h + 0.34], 0.03, 0.03, "lmetalB", 5));
    else if (rng() < 0.6) out.push(...vent(x + 0.5, y + 0.5, w.h));
  });
  if (i === 0) {
    // the control tower: an overhanging glazed head
    out.push(cyl("lmetalB", 0.34, 0.2, tx + 0.5, ty + 0.5, w.top, 10), cyl("lwallC", 0.4, 0.1, tx + 0.5, ty + 0.5, w.top + 0.2, 10, 0.54), cyl("lglass", 0.54, 0.3, tx + 0.5, ty + 0.5, w.top + 0.3, 10, 0.6), cyl("lwallC", 0.66, 0.1, tx + 0.5, ty + 0.5, w.top + 0.6, 10), cyl("lwallB", 0.4, 0.12, tx + 0.5, ty + 0.5, w.top + 0.7, 10, 0.2));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; out.push(rod([tx + 0.5 + Math.cos(a) * 0.55, ty + 0.5 + Math.sin(a) * 0.55, w.top + 0.3], [tx + 0.5 + Math.cos(a) * 0.61, ty + 0.5 + Math.sin(a) * 0.61, w.top + 0.6], 0.018, 0.018, "ldark", 4)); }
    out.push(rod([tx + 0.5, ty + 0.5, w.top + 0.8], [tx + 0.5, ty + 0.5, w.top + 1.7], 0.025, 0.01, "lmetalB", 5), rock("lorange", tx + 0.5, ty + 0.5, w.top + 1.72, 0.05, 0.05, 0.05, () => 0.5, 0, 1));
  } else out.push(...silo(tx + 0.5, ty + 0.5, w.top, 1.0, 0.3));
  return out;
}
const sand = (rng: Rng): Primitive[] => [...ground(rng, "lsand", ["lsand", "sandC", "sandB"], 12), box("lslab", 1.7, 1.7, 0.02, 0, 0, 0.012)];
/** Tanks lying on their saddles, piped to the works. */
const labTanks: Draw = (rng) => {
  const out = sand(rng);
  for (const [y, z] of [[-0.42, 0.34], [0.34, 0.34]]) {
    out.push(rod([-0.72, y, z], [0.5, y, z], 0.28, 0.28, "lwallC", 16), ...[-0.72, 0.5].map((x) => rod([x - 0.06, y, z], [x + 0.06, y, z], 0.22, 0.22, "lmetal", 16)), rod([-0.2, y, z], [-0.08, y, z], 0.29, 0.29, "lorange", 16));
    for (const x of [-0.5, 0.3]) out.push(box("lmetalB", 0.12, 0.44, 0.2, x, y, 0));
    out.push(...pipe([[0.15, y, z + 0.26], [0.15, y, 0.86], [1.3, y, 0.86]], 0.055, "lmetal"));
  }
  return [...out, ...crates(-0.7, 0.8, "lmetal", "lorange", rng)];
};
/** A glazed pod where things grow under violet lamps. */
const labPod: Draw = (rng) => {
  const out = [...sand(rng), box("lmetalB", 1.5, 1.0, 0.18, -0.1, 0.05, 0)];
  for (let i = 0; i < 4; i++) out.push(rock("lgreen", -0.6 + i * 0.33, 0.05, 0.28, 0.14, 0.3, 0.12, rng, 0.3, 1));
  const p = (k: number, x: number): Vec3 => { const a = (k / 8) * Math.PI; return [x, 0.05 - Math.cos(a) * 0.5, 0.18 + Math.sin(a) * 0.55]; };
  for (const x of [-0.84, -0.47, -0.1, 0.27, 0.64]) for (let k = 0; k < 8; k++) out.push(rod(p(k, x), p(k + 1, x), 0.03, 0.03, "lwallC", 6));
  for (const k of [0, 2, 4, 6, 8]) out.push(rod(p(k, -0.84), p(k, 0.64), 0.018, 0.018, "lwallB", 4));
  for (let k = 4; k < 8; k++) out.push(...face("lglass", [p(k, -0.84), p(k + 1, -0.84), p(k + 1, 0.64), p(k, 0.64)], 0.012));
  out.push(box("lwall", 0.66, 1.05, 0.7, 0.98, 0.05, 0), box("lorange", 0.68, 1.07, 0.06, 0.98, 0.05, 0.5));
  return out;
};
/** Cooled cabinets and their fans. */
const labServers: Draw = (rng) => {
  const out = sand(rng);
  for (let i = 0; i < 3; i++) { const x = -0.6 + i * 0.5; out.push(box("lmetal", 0.4, 0.8, 0.72, x, 0.1, 0.02), box("ldark", 0.3, 0.02, 0.56, x, -0.31, 0.1), ...[0.18, 0.32, 0.46].map((z, j) => box((i + j) % 2 ? "lgreen" : "lglass", 0.2, 0.02, 0.035, x, -0.325, z)), ...vent(x, 0.1, 0.74).slice(1)); }
  out.push(...pipe([[-0.6, 0.55, 0.5], [0.4, 0.55, 0.5], [1.3, 0.55, 0.5]], 0.075, "lwallB"), ...crates(0.35, -0.7, "lwallB", "lmetalB", rng));
  return out;
};
const labSolar: Draw = (rng) => {
  const out = sand(rng);
  for (const y of [-0.55, 0.25]) for (const x of [-0.45, 0.45]) {
    const p = (u: number, v: number): Vec3 => [x + u * 0.4, y + v * 0.5, 0.18 + v * 0.34];
    out.push(...face("lsolar", [p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)], 0.035), ...[-0.33, 0.33].map((u) => rod(p(u, -0), p(u, 1), 0.01, 0.01, "lsolarB", 4)), rod(p(-1, 0.5), p(1, 0.5), 0.01, 0.01, "lsolarB", 4), rod([x, y + 0.35, 0], [x, y + 0.35, 0.4], 0.03, 0.03, "lmetalB", 5));
  }
  return [...out, ...lampAt(0, -0.78, 0.4, "lmetalB", "lglass"), rock("sandC", -0.8, 0.82, 0, 0.24, 0.16, 0.08, rng, 0.1, 1)];
};
/** Two silos, the pipes between them and a mast. */
const labDish: Draw = (rng) => [
  ...sand(rng), ...silo(-0.45, 0.3, 0, 1.9, 0.34), ...silo(0.35, 0.45, 0, 1.3, 0.3, "lwall"), ...pipe([[-0.45, 0.3, 1.4], [-0.45, -0.35, 1.4], [0.35, -0.35, 1.0], [0.35, 0.45, 1.0]], 0.055, "lmetalB"),
  ...lattice(0.55, -0.5, 0, 2.3, 0.16, 0.05, "lmetal", 6, 0.018), ...dish([0.55, -0.55, 1.8], 0.24, -0.4, -1, "lwallC", "lmetalB"), rock("lorange", 0.55, -0.5, 2.34, 0.05, 0.05, 0.05, rng, 0, 1), ...crates(-0.6, -0.6, "lmetal", "lorange", rng),
];
/** The walk from the gate, lit on both sides. */
const labWalk: Draw = (rng) => {
  const out = [...sand(rng), box("lslabB", 0.6, 2, 0.02, 0, 0, 0.022), box("lorange", 0.05, 1.9, 0.005, -0.34, 0, 0.042), box("lorange", 0.05, 1.9, 0.005, 0.34, 0, 0.042)];
  for (const y of [-0.7, 0, 0.7]) for (const x of [-0.5, 0.5]) out.push(cyl("lmetalB", 0.055, 0.26, x, y, 0.02, 8), cyl("lglass", 0.06, 0.07, x, y, 0.28, 8), cyl("lwallC", 0.07, 0.03, x, y, 0.35, 8));
  return [...out, ...crates(-0.78, 0.35, "lwallB", "lorange", rng)];
};
/** The core in the middle of the court: a glowing column in its rings. */
const labCore: Draw = (rng) => [
  ...sand(rng), cyl("lslabB", 0.8, 0.04, 0, 0, 0.02, 16), ring("lorange", 0.62, 0, 0, 0.045, 0.02, 16), ring("lslabB", 0.55, 0, 0, 0.05, 0.02, 16), cyl("lmetalB", 0.32, 0.18, 0, 0, 0.05, 14), cyl("lglass", 0.16, 0.7, 0, 0, 0.23, 12), ...[0.34, 0.54, 0.74].map((z) => ring("lmetal", 0.22, 0, 0, z, 0.04, 12)), cyl("lwallC", 0.24, 0.1, 0, 0, 0.93, 12, 0.12),
  ...[0.8, 2.9, 4.95].map((a) => box("lwallB", 0.22, 0.22, 0.16, Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0.06, a)),
];
const LAB_STYLE: OutpostStyle = {
  hall: labHall,
  floor: 0,
  // the great silo
  turret: () => silo(0, 0, 0, 2.5, 0.42),
  under: "path",
  soil: "lsand",
  spots: ["lsand", "sandC", "sandB", "lsand"],
  open(rng, roll, spot) {
    if (roll < 0.1) return [box("lslabB", 0.56, 0.56, 0.02, spot() * 0.3, spot() * 0.3, 0.01), ...vent(spot() * 0.3, spot() * 0.3, 0.02)];
    if (roll < 0.16) return crates(spot() * 0.5, spot() * 0.5, "lmetal", "lorange", rng);
    return roll < 0.21 ? pipe([[-0.4, spot() * 0.5, 0.09], [0.4, spot() * 0.5, 0.09]], 0.07, "lmetal") : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("lslabB", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) for (let i = 0; i < 4; i++) out.push(box("lslab", 0.47, 0.47, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012));
    else out.push(box("lslab", 0.8, 0.8, 0.012, spot() * 0.03, spot() * 0.03, 0.012), ...(rng() < 0.3 ? [flat("lsand", 0.14, 0.027, 0.003, 8, spot(), spot())] : []));
    return out;
  },
  // a high concrete wall, a light strip under its coping
  fence(_rng, x0, x1) {
    const len = x1 - x0, mid = (x0 + x1) / 2, n = Math.max(1, Math.round(len / 0.5));
    return [box("lmetalB", len, 0.17, 0.1, mid, 0, 0), box("lwall", len, 0.12, 0.6, mid, 0, 0.1), box("lglass", len, 0.135, 0.05, mid, 0, 0.56), box("lwallC", len, 0.19, 0.07, mid, 0, 0.7), ...Array.from({ length: n }, (_, i) => box("lwallB", 0.07, 0.165, 0.6, x0 + ((i + 0.5) * len) / n, 0, 0.1))];
  },
  post: () => [box("lwallB", 0.26, 0.26, 0.84, 0, 0, 0), box("lmetalB", 0.3, 0.3, 0.06, 0, 0, 0.84), rod([0, 0, 0.9], [0, 0, 1.15], 0.025, 0.025, "lmetalB", 5), box("lorange", 0.14, 0.14, 0.1, 0, 0, 1.15), box("lwallC", 0.2, 0.2, 0.04, 0, 0, 1.25)],
  gate(rng) {
    const out = [...LAB_STYLE.fence(rng, -1, -0.8), ...LAB_STYLE.fence(rng, 0.8, 1)];
    for (const x of [-0.66, 0.66]) out.push(box("lwall", 0.34, 0.4, 1.35, x, 0, 0), box("lglass", 0.06, 0.42, 0.9, x, 0, 0.25), box("lwallC", 0.42, 0.48, 0.09, x, 0, 1.35));
    out.push(box("lmetalB", 1.0, 0.24, 0.16, 0, 0, 1.16), box("lgreen", 0.5, 0.26, 0.05, 0, 0, 1.21), box("lmetal", 0.34, 0.07, 0.62, -0.4, 0, 0), box("lmetal", 0.34, 0.07, 0.62, 0.4, 0, 0), box("lorange", 0.34, 0.085, 0.06, -0.4, 0, 0.42), box("lorange", 0.34, 0.085, 0.06, 0.4, 0, 0.42));
    return out;
  },
};

export const LATE_BLOCKS: Readonly<Record<string, Draw>> = {
  fdyOre, fdyCast, fdyBoiler, fdyHead, fdyCool, fdyRails, fdyFire,
  rlyBattery, rlyWorkshop, rlyPump, rlyDishes, rlyPines, rlyPath, rlyFire,
  labTanks, labPod, labServers, labSolar, labDish, labWalk, labCore,
};
export const LATE_STYLES = { foundry_hills: FOUNDRY_STYLE, relay_station: RELAY_STYLE, hidden_lab: LAB_STYLE };
