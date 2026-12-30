/**
 * The stores of age 2. The reserve: a low shed of silvered boards held down by stones, its slatted bays full of planks,
 * bricks, barrels and pots, a giant open crate at the point. The granary: two floors of boards on staddle stones, hatches
 * and a hoist in its gable, a giant ear of wheat.
 */
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, ladder, moved, turned } from "../../drawing/hameauOutils.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { surfaceZ } from "../../houses/slimRoofs.ts";
import { bays, boards, cask, crate, type Primitive, type Rng, roll, sackOf, sized, type StoreTrade, tiles } from "./goods.ts";

const POT: [number, number][] = [[0.09, 0], [0.16, 0.12], [0.15, 0.24], [0.08, 0.31], [0.1, 0.36], [0, 0.36]];
const jar = (x: number, y: number, z: number, k: number, role = "clayA"): Primitive[] => [{ shape: "lathe", sides: 10, role, pos: [x, y, z], profile: POT.map(([r, h]) => [r * k, h * k]) }, cyl("clayBand", 0.166 * k, 0.04 * k, x, y, z + 0.13 * k, 10)];
const bricks = (x: number, y: number, z: number, cols: number, rows: number): Primitive[] => Array.from({ length: rows }, (_, j) => Array.from({ length: cols - (j % 2) }, (_, i) => box(["brickRed", "brickPink", "brickDeep"][(i + j * 2) % 3], 0.14, 0.24, 0.075, x + (i - (cols - 1 - (j % 2)) / 2) * 0.15, y, z + j * 0.085))).flat();
const PLANKS = ["plankA", "plankB", "plankC"];

/** The lower tier and the shelf of a bay of the shed. */
function shedBay(i: number, rng: Rng): Primitive[] {
  const low = [
    () => boards(0, -0.45, 0.04, 4, 4, 0.17, 0.075, 0.3, PLANKS, "plankEnd"),
    () => [-0.24, 0.02, 0.28].flatMap((x) => cask(x, -0.5, 0, 0.13, 0.38)),
    () => bricks(0, -0.48, 0.02, 5, 4),
    () => [...sackOf(-0.24, -0.52, 0, 1.0, "jute", "coalA"), ...sackOf(0.04, -0.5, 0, 0.95), ...sackOf(0.3, -0.53, 0, 0.95, "jute", "coalA")],
  ][i % 4]();
  const high = [
    () => [-0.27, 0, 0.27].flatMap((x) => jar(x, -0.44, 0.52, 0.8, x ? "clayA" : "clayB")),
    () => [-0.26, 0, 0.26].flatMap((x, k) => roll(x, -0.44, 0.52, 0.11, 0.26, ["clothRed", "clothBlue", "clothCream"][k], "clothCream")),
    () => [...crate(-0.18, -0.44, 0.52, 0.32, 0.24, 0.22), ...crate(0.2, -0.44, 0.52, 0.28, 0.24, 0.18)],
    () => [...boards(-0.18, -0.44, 0.52, 2, 3, 0.15, 0.06, 0.24, PLANKS, "plankEnd"), ...jar(0.24, -0.44, 0.52, 0.8)],
  ][(i + (rng() < 0.5 ? 1 : 0)) % 4]();
  return [...low, ...high];
}

export const RESERVE2: StoreTrade = {
  kind: "reserve",
  roof: "shed2",
  palette: {
    silverA: "#b9b3a4", silverB: "#a39d8f", silverC: "#cbc5b4", silverDark: "#6d675c", shedPost: "#8a5a34", shedPostD: "#5e3b22", shedWall: "#c08a52", gateY: "#e0a83a", gateYB: "#b67f22",
    plankA: "#d9a865", plankB: "#c6924f", plankC: "#e6bc7e", plankEnd: "#f2d6a6", caskA: "#a06a3a", brickRed: "#b8573a", brickPink: "#cf7a55", brickDeep: "#98432c", clayA: "#c0683c", clayB: "#dc9a62", clayBand: "#f0dcb4",
    clothRed: "#b8402f", clothBlue: "#4a7196", clothCream: "#eadfc2", jute: "#d9c193", juteB: "#a98a58", coalA: "#2f2c2c", crateA: "#cf9a58", crateB: "#8f5f30", fieldStone: "#8f8c84", fieldStoneB: "#aaa69c",
  },
  end: "gable",
  look: {
    base: "silverDark",
    // long boards down the slope, two poles across and the stones that hold them
    cover: (t) => [
      ...tiles(t, 6, 1, (u, _k, s) => ["silverA", "silverB", "silverC"][(u * 2 + s) % 3], 0.02, 0.035), ...tiles(t, 1, 12, (_u, k) => k === 2 || k === 8 ? "shedPostD" : "", 0, 0.075),
      ...(t.shape.notches.length ? [[-0.25, 0.1], [0.12, -0.28]] : [[-0.3, -0.38], [0.2, -0.38], [-0.05, 0.05], [0.36, 0.05]]).map(([x, y], i) => { const [a, b] = t.slopes.length === 1 && t.slopes[0] % 2 ? [y * (t.slopes[0] === 1 ? -1 : 1), x] : [x, y]; return rock(i % 2 ? "fieldStone" : "fieldStoneB", a, b, surfaceZ(t, a, b) + 0.1, 0.1, 0.085, 0.065, () => (i * 0.37 + 0.2) % 1, 0.14, 0); }),
    ],
    trim: { band: "shedPostD", gutter: "shedPost", ridge: "silverDark", thick: 0.06 },
    gable: { role: "shedWall", y: -0.42 },
  },
  wall: (how) => how === "door" ? [
    // the great double gate in its yellow paint
    box("shedWall", 1, 0.09, 1, 0, -0.43, 0), ...[-0.46, 0.46].map((x) => box("shedPost", 0.1, 0.12, 1, x, -0.48, 0)), box("shedPost", 1, 0.12, 0.09, 0, -0.48, 0.91),
    ...[-1, 1].flatMap((s) => [box("gateY", 0.37, 0.05, 0.86, s * 0.195, -0.5, 0.03), bar("gateYB", 0.03, [s * 0.195 - 0.17, 0.08], [s * 0.195 + 0.17, 0.84], 0.06, -0.54), ...[0.04, 0.8].map((z) => box("gateYB", 0.37, 0.03, 0.08, s * 0.195, -0.535, z)), ...[-0.165, 0.165].map((d) => box("gateYB", 0.045, 0.03, 0.86, s * 0.195 + d, -0.535, 0.03))]), box("wIron", 0.16, 0.03, 0.05, 0, -0.57, 0.44),
    { shape: "hull", role: "silverB", planes: [[1, 0, 0, 0.42], [-1, 0, 0, 0.42], [0, 1, 0, -0.46], [0, -0.3, 1, 0.225], [0, 0, -1, 0]] } as Primitive,
  ] : [
    // the open bay: posts, a shelf, slats under the eave
    box("wPit", 1, 0.03, 1, 0, -0.28, 0), ...[-0.46, 0.46].map((x) => box("shedPost", 0.1, 0.14, 1, x, -0.46, 0)), box("plankB", 0.86, 0.26, 0.045, 0, -0.44, 0.47), box("shedPost", 0.9, 0.04, 0.05, 0, -0.575, 0.465), box("shedPost", 1, 0.12, 0.08, 0, -0.47, 0.92), box("shedWall", 0.9, 0.05, 0.05, 0, -0.5, 0.85),
  ],
  corner: () => [box("shedPostD", 0.15, 0.15, 1.02, -0.47, -0.47, 0), box("fieldStone", 0.24, 0.24, 0.1, -0.47, -0.47, 0)],
  top: (cell, t, rng) => bays(cell, t, rng, (i) => shedBay(i, rng)),
  // the open loft of the gable: boards stored under the roof, the load on its rope
  front: (tail) => [
    box("shedPost", 2.1, 0.14, 0.1, 0, -0.5, 1.06), box("wPit", 0.84, 0.04, 0.32, 0, -0.45, 1.16), ...[-0.44, 0.44].map((x) => box("shedPost", 0.08, 0.09, 0.32, x, -0.47, 1.16)), ...[-0.3, -0.15, 0, 0.15, 0.3].flatMap((x, i) => [0, 1].map((j) => box(PLANKS[(i + j) % 3], 0.135, 0.1, 0.08, x, -0.46, 1.17 + j * 0.09))),
    ...(tail ? [] : [box("shedPostD", 0.09, 0.44, 0.09, 0, -0.68, 1.5), box("wRope", 0.022, 0.022, 0.26, 0, -0.84, 1.26), box("crateA", 0.24, 0.2, 0.2, 0, -0.84, 1.06), box("crateB", 0.05, 0.21, 0.21, 0, -0.84, 1.06), box("crateB", 0.25, 0.21, 0.04, 0, -0.84, 1.14)]),
  ],
  // things waiting against the corner
  feature: (rng) => [...cask(-0.68, 0.1, 0, 0.13, 0.36), rock("fieldStone", -0.68, 0.38, 0.05, 0.08, 0.08, 0.06, rng, 0.2, 0)],
  tipAt: [0.5, 0.12],
  // the giant crate, open: planks, a roll of cloth, a jar and bricks
  tip: () => {
    const z = -0.22, w = 0.84, d = 0.66, h = 0.72, out: Primitive[] = [box("shedPostD", 1.0, 0.8, 0.1, 0, 0, z)];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "crateA" : "plankC", w, 0.05, h / 4 - 0.018, 0, s * d / 2, z + 0.1 + (i * h) / 4), box(i % 2 ? "plankC" : "crateA", 0.05, d, h / 4 - 0.018, s * w / 2, 0, z + 0.1 + (i * h) / 4));
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(box("crateB", 0.13, 0.13, h + 0.06, a * w / 2, b * d / 2, z + 0.08));
    for (const s of [-1, 1]) out.push(bar("crateB", 0.05, [-0.36, z + 0.16], [0.36, z + h + 0.02], 0.09, s * (d / 2 + 0.035)), turned([bar("crateB", 0.05, [-0.27, z + 0.16], [0.27, z + h + 0.02], 0.09, s * (w / 2 + 0.035))], Math.PI / 2)[0]);
    const top = z + h;
    out.push(box("wPit", w - 0.06, d - 0.06, 0.02, 0, 0, top - 0.04), ...[[-0.3, 0.16, 0.62, "plankA"], [-0.17, 0.19, 0.78, "plankC"], [-0.04, 0.17, 0.66, "plankB"]].map(([x, y, l, r]) => ({ ...box(r as string, 0.11, 0.06, l as number, x as number, y as number, top - 0.1), rot: [0.1, -0.12, 0] }) as Primitive));
    out.push(...jar(0.2, 0.1, top - 0.12, 1.5), rod([-0.26, -0.14, top - 0.1], [-0.34, -0.2, top + 0.42], 0.1, 0.1, "clothRed", 10), rod([-0.34, -0.2, top + 0.415], [-0.342, -0.201, top + 0.43], 0.07, 0.07, "clothCream", 10), ...bricks(0.1, -0.16, top - 0.03, 3, 3));
    return sized(out, 0.95);
  },
};

// ---------- the granary ----------
const UP = 0.4, MID = 1.02, TOP = 1.62;
const BOARD = ["oakA", "oakB", "oakC", "oakA", "oakC", "oakB"];
const staddle = (x: number, y: number): Primitive[] => [cyl("graniteA", 0.115, UP - 0.12, x, y, 0, 8, 0.07), cyl("graniteB", 0.17, 0.09, x, y, UP - 0.13, 10, 0.12)];
const upright = (z0: number, z1: number, y: number): Primitive[] => Array.from({ length: 7 }, (_, i) => box(BOARD[i % 6], 0.137, 0.07, z1 - z0, -0.43 + i * 0.1433, y, z0));
/** A shuttered hatch; open, its grain or its sacks show. */
const hatch = (x: number, y: number, z: number, w: number, h: number, open: boolean): Primitive[] => [
  box("goldD", w + 0.1, 0.05, h + 0.1, x, y, z - 0.05), box(open ? "wPit" : "gold", w, 0.05, h, x, y - 0.012, z), ...(open ? [box("grainA", w, 0.06, h * 0.45, x, y - 0.014, z), ...[-1, 1].map((s) => box("gold", w * 0.42, 0.035, h, x + s * (w * 0.76), y - 0.015, z))] : [bar("goldD", 0.03, [x - w / 2, z], [x + w / 2, z + h], 0.045, y - 0.045)]),
];
const cheese = (x: number, y: number, z: number): Primitive[] => [cyl("cheese", 0.1, 0.07, x, y, z, 11), cyl("grainB", 0.1, 0.07, x, y, z + 0.075, 11)];

function underFloor(i: number): Primitive[] {
  if (i % 3 === 0) return [...sackOf(-0.24, -0.5, 0, 0.92, "jute", "grainA"), ...sackOf(0.24, -0.52, 0, 0.9)];
  if (i % 3 === 1) return [...jar(-0.26, -0.5, 0, 0.92), ...jar(0.24, -0.5, 0, 0.85, "clayB")];
  return [...cheese(-0.26, -0.5, 0), ...cheese(-0.24, -0.5, 0.15), ...sackOf(0.24, -0.5, 0, 0.9, "jute", "grainA")];
}

export const GRANARY: StoreTrade = {
  kind: "granary",
  roof: "grain2",
  palette: {
    oakA: "#b07a46", oakB: "#9c6838", oakC: "#c28c55", oakD: "#5f3d22", graniteA: "#a9a59b", graniteB: "#c6c2b6", gold: "#e6b23e", goldD: "#8a5a1e", grainA: "#f2c640", grainB: "#d9a32a", cheese: "#f0d488", jute: "#d9c193", juteB: "#a98a58",
    clayA: "#c0683c", clayB: "#dc9a62", clayBand: "#f0dcb4", slateA: "#6f7f86", slateB: "#5f6e76", slateC: "#83939a", slateD: "#3f4b52", stemA: "#c8a03a", earA: "#f4c93f", earB: "#e0a92c", awn: "#f8df86",
  },
  end: "gable",
  look: {
    base: "slateD",
    cover: (t) => tiles(t, 6, 9, (u, k) => k === 0 || k === 8 ? "slateD" : ["slateA", "slateB", "slateC", "slateA"][(u * 3 + k * 5 + ((u * k) % 3)) % 4]),
    trim: { band: "oakD", gutter: "gold", ridge: "goldD", thick: 0.05 },
    gable: { role: "oakB", y: -0.5 },
  },
  wall: (how) => [
    // the feet and the dark under the floor, the lower boards, the upper ones a little further out
    box("wPit", 1, 0.03, UP, 0, -0.16, 0), ...staddle(0.5, -0.4), box("oakD", 1.0, 0.2, 0.1, 0, -0.44, UP - 0.04), box("oakD", 1, 0.1, TOP - UP, 0, -0.4, UP), ...upright(UP + 0.06, MID, -0.47), box("oakD", 1, 0.18, 0.09, 0, -0.5, MID - 0.02), ...upright(MID + 0.07, TOP, -0.53), box("oakD", 1, 0.06, 0.07, 0, -0.55, TOP - 0.06),
    ...[-0.36, 0, 0.36].map((x) => box("gold", 0.07, 0.1, 0.09, x, -0.57, MID - 0.02)),
    ...(how === "door" ? [box("oakD", 0.42, 0.06, 0.56, 0, -0.5, UP + 0.05), box("gold", 0.32, 0.06, 0.48, 0, -0.52, UP + 0.07), bar("goldD", 0.03, [-0.15, UP + 0.1], [0.15, UP + 0.52], 0.05, -0.555), ...[0, 1, 2].map((i) => box("graniteB", 0.46, 0.13, 0.12 * (3 - i), 0, -0.57 - i * 0.1, 0))] : hatch(0, -0.5, UP + 0.18, 0.28, 0.3, how !== "blank")),
    ...hatch(0, -0.565, MID + 0.2, 0.24, 0.26, false), ...[-0.32, 0.32].flatMap((x) => [0, 1, 2].map((j) => box("wPit", 0.13, 0.03, 0.035, x, -0.56, MID + 0.22 + j * 0.08))),
  ],
  corner: () => [...staddle(-0.42, -0.42), box("oakD", 0.15, 0.15, MID - UP, -0.45, -0.45, UP), box("oakD", 0.17, 0.17, TOP - MID, -0.51, -0.51, MID), rod([-0.44, -0.44, UP + 0.3], [-0.58, -0.58, MID + 0.02], 0.045, 0.045, "gold", 4)],
  top: (cell, t, rng) => bays(cell, t, rng, underFloor),
  front: (tail) => {
    const y = -0.56, out: Primitive[] = [box("oakD", 2.14, 0.14, 0.12, 0, y, 1.72)];
    for (const x of [-0.72, -0.48, -0.24, 0.24, 0.48, 0.72]) out.push(box("oakD", 0.025, 0.05, 1.05 - Math.abs(x) * 1.1, x, y + 0.035, 1.82));
    // the hoist hatch, a sack on its way up
    out.push(box("goldD", 0.54, 0.07, 0.62, 0, y, 1.86), box("wPit", 0.42, 0.075, 0.52, 0, y - 0.005, 1.9), box("grainA", 0.42, 0.08, 0.2, 0, y - 0.006, 1.9), ...[-1, 1].map((s) => box("gold", 0.2, 0.05, 0.54, s * 0.37, y - 0.02, 1.89)));
    if (!tail) out.push(box("oakD", 0.1, 0.52, 0.1, 0, y - 0.15, 2.52), box("wRope", 0.024, 0.024, 0.74, 0, y - 0.33, 1.8), box("jute", 0.24, 0.2, 0.26, 0, y - 0.33, 1.54), box("juteB", 0.11, 0.1, 0.08, 0, y - 0.33, 1.79));
    return out;
  },
  feature: () => [...moved(turned(ladder([0, -0.3, 0], [0, 0, 1.2], 0.26, 6), -Math.PI / 2), -0.6, 0.06)].map((p) => (p.role === "polePale" ? { ...p, role: "oakC" } : p)),
  tipAt: [0.5, 0.1],
  // the giant ear of wheat: its grains in rows, its beards
  tip: () => {
    const out: Primitive[] = [box("oakD", 0.34, 0.34, 0.2, 0, 0, -0.16), rod([0, 0, 0], [0, 0, 1.3], 0.055, 0.03, "stemA", 7)];
    for (const s of [-1, 1]) out.push(plate("stemA", 0.05, s < 0 ? [[-0.42, 0.52], [-0.05, 0.3], [0, 0.12], [-0.2, 0.26]] : [[0, 0.12], [0.05, 0.3], [0.42, 0.52], [0.2, 0.26]]));
    for (let j = 0; j < 5; j++) {
      const z = 0.5 + j * 0.165, k = 1 - j * 0.09;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + (j % 2) * 0.78, c = Math.cos(a), s = Math.sin(a);
        out.push(rod([c * 0.05, s * 0.05, z - 0.03], [c * 0.17 * k, s * 0.17 * k, z + 0.13], 0.06 * k, 0.088 * k, (i + j) % 2 ? "earA" : "earB", 6), rod([c * 0.17 * k, s * 0.17 * k, z + 0.13], [c * 0.15 * k, s * 0.15 * k, z + 0.24], 0.088 * k, 0.012, (i + j) % 2 ? "earA" : "earB", 6), rod([c * 0.15 * k, s * 0.15 * k, z + 0.22], [c * 0.27 * k, s * 0.27 * k, z + 0.44], 0.014, 0.008, "awn", 4));
      }
    }
    out.push(rod([0, 0, 1.28], [0, 0, 1.52], 0.085, 0.015, "earA", 6));
    return out;
  },
};
