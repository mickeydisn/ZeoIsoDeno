/**
 * The store of age 1 (kind reserve): a floor of poles on stilts, open on every side. Under it the bays are full of logs,
 * stones, hides, stems and roots; on it the piles go on, lashed or under a hide; a giant back basket holds a bit of all.
 */
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, ladder, moved } from "../../drawing/hameauOutils.ts";
import { greatSheaf, log, woodpile } from "../../harvest/trades/logWalls.ts";
import { around, at, bays, type Primitive, type Rng, roll, sized, type StoreTrade } from "./goods.ts";

const STEM = ["reedA", "reedB", "reedHead", "tieRed"] as const;
const lash = (x: number, y: number, z: number, r = 0.1): Primitive => cyl("cord", r, 0.07, x, y, z, 8);
const stones = (x: number, y: number, z: number, k: number, rng: Rng): Primitive[] => ([[-0.24, 0, 0, 0.15], [0.03, -0.05, 0, 0.17], [0.28, 0.02, 0, 0.13], [-0.1, 0.03, 0.2, 0.14], [0.17, 0.02, 0.2, 0.13], [0.03, 0.03, 0.37, 0.11]] as const).map(([a, b, c, r], i) => rock(["flintA", "flintB", "flintC"][i % 3], x + a * k, y + b * k, z + (c + r * 0.8) * k, r * 1.1 * k, r * k, r * 0.9 * k, rng, 0.16, 0));
/** Hides rolled and stacked, tied with a cord. */
const hides = (x: number, y: number, z: number, l = 0.34): Primitive[] => ([[-0.23, 0, 0], [0, 0, 1], [0.23, 0, 2], [-0.115, 0.2, 1], [0.115, 0.2, 0], [0, 0.4, 2]] as const).flatMap(([a, h, c]) => [...roll(x + a, y, z + h, 0.115, l, ["pelt", "peltB", "peltC"][c], "peltIn"), rod([x + a, y - l * 0.22, z + h + 0.115], [x + a, y - l * 0.12, z + h + 0.115], 0.122, 0.122, "cord", 9)]);
const wicker = (x: number, y: number, z: number, r: number, h: number): Primitive[] => [cyl("osier", r * 0.75, h, x, y, z, 11, r), cyl("osierDark", r * 0.86, h * 0.14, x, y, z + h * 0.36, 11), cyl("osierDark", r * 1.06, h * 0.16, x, y, z + h * 0.86, 11), cyl("peltDark", r * 0.9, 0.012, x, y, z + h * 1.02, 11)];
/** A carrot-like root, its leaves up. */
const root = (x: number, y: number, z: number, k: number): Primitive[] => [cyl("rootA", 0.015 * k, 0.2 * k, x, y, z, 7, 0.075 * k), cyl("rootB", 0.075 * k, 0.03 * k, x, y, z + 0.2 * k, 7, 0.05 * k), ...[-0.5, 0, 0.5].map((a) => rod([x, y, z + 0.2 * k], [x + a * 0.16 * k, y - 0.03 * k, z + 0.4 * k], 0.02 * k, 0.035 * k, a ? "greenA" : "greenB", 4))];
const basketOf = (x: number, y: number, z: number, k: number): Primitive[] => [...wicker(x, y, z, 0.17 * k, 0.24 * k), ...[[-0.08, 0], [0.07, 0.03], [0, -0.07]].flatMap(([a, b]) => root(x + a * k, y + b * k, z + 0.12 * k, 0.9 * k))];
const sheaves = (x: number, y: number, z: number, h: number, n = 3): Primitive[] => Array.from({ length: n }, (_, i) => greatSheaf(x + (i - (n - 1) / 2) * 0.25, y + (i % 2) * 0.04, z, h, 0.15, STEM, 7)).flat();

/** What a bay holds, in turn. */
function bayOf(i: number, rng: Rng): Primitive[] {
  if (i % 5 === 0) return woodpile(0, -0.46, 6, 5, 0.34);
  if (i % 5 === 1) return [...stones(0, -0.48, 0, 1.18, rng)];
  if (i % 5 === 2) return hides(0, -0.46, 0.02, 0.36);
  if (i % 5 === 3) return sheaves(0, -0.46, 0, 0.8);
  return [...basketOf(-0.23, -0.5, 0, 1.15), ...basketOf(0.2, -0.52, 0, 1.15), ...basketOf(0, -0.36, 0.3, 1.1)];
}
/** A pile under its hide, held down by cords and pegs. */
const covered = (x: number, y: number, z: number, w: number, d: number, h: number, role: string): Primitive[] => [
  { shape: "hull", role, pos: [x, y, z], planes: [[1, 0, 0.45, w], [-1, 0, 0.45, w], [0, 1, 0.45, d], [0, -1, 0.45, d], [1, 0, 1.6, w + h * 1.1], [-1, 0, 1.6, w + h * 1.1], [0, 0, 1, h], [0, 0, -1, 0]] },
  ...[-0.5, 0.35].map((k): Primitive => ({ shape: "hull", role: "cord", pos: [x + k * w * 1.2, y, z], planes: [[1, 0, 0, 0.022], [-1, 0, 0, 0.022], [0, 1, 0.45, d + 0.02], [0, -1, 0.45, d + 0.02], [0, 0, 1, h + 0.015], [0, 0, -1, 0]] })),
];
/** What lies on the floor of a tile, away from the middle of the house (+, +). */
function pile(cell: number, z: number, rng: Rng): Primitive[] {
  const logs = (y: number): Primitive[] => [0, 1, 2, 3, 4, 5].flatMap((i) => { const row = i < 3 ? 0 : i < 5 ? 1 : 2, c = i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0; return log([-0.36, y + c * 0.17, z + 0.085 + row * 0.145], [0.36, y + c * 0.17, z + 0.085 + row * 0.145], 0.085); }).concat([-0.2, 0.2].map((x) => box("cord", 0.05, 0.4, 0.05, x, y, z + 0.39)));
  if (cell === 0) return [...sheaves(-0.12, -0.24, z, 0.56, 2)];
  if (cell === 1 || cell === 5) return covered(0.02, -0.08, z, 0.34, 0.3, 0.42, "pelt");
  if (cell === 2 || cell === 6) return hides(-0.05, -0.12, z, 0.5);
  if (cell === 3) return logs(-0.1);
  if (cell === 7) return stones(0.1, 0.1, z, 1.1, rng);
  return [...logs(-0.12), ...basketOf(0, 0.3, z, 1)];
}

const H = 1.16;
export const RESERVE1: StoreTrade = {
  kind: "reserve",
  roof: "cache1",
  palette: {
    bark: "#6b4a30", cut: "#dcb27c", ring: "#a97a4a", poleA: "#8a6440", poleB: "#a27a50", poleC: "#75532f", cord: "#dcc48c", tieRed: "#b8472f",
    flintA: "#a7a59c", flintB: "#8a8880", flintC: "#bfbcb0", pelt: "#a4552f", peltB: "#c98a55", peltC: "#e0c49a", peltIn: "#efdcb8", peltDark: "#3a2618",
    osier: "#b98a4e", osierDark: "#8a5f30", rootA: "#e07a2c", rootB: "#c4611f", greenA: "#5f9c46", greenB: "#7fb858", reedA: "#a9a658", reedB: "#8b8a42", reedHead: "#d8cf86", floorDark: "#2a1c12",
  },
  look: {
    base: "poleC",
    // the poles of the floor
    cover: (t) => Array.from({ length: 6 }, (_, i) => rod([-0.5, -0.42 + i * 0.167, t.z1 + 0.035], [0.5, -0.42 + i * 0.167, t.z1 + 0.035], 0.078, 0.078, ["poleA", "poleB", "poleC"][(i * 2) % 3], 6)),
  },
  // the dark under the floor; stilts and their braces
  wall: (how) => [
    box("floorDark", 1, 0.03, H - 0.06, 0, -0.26, 0), rod([-0.36, -0.48, H - 0.06], [-0.47, -0.48, 0.72], 0.03, 0.03, "poleB", 5), rod([0.36, -0.48, H - 0.06], [0.47, -0.48, 0.72], 0.03, 0.03, "poleB", 5),
    rod([0.5, -0.46, 0], [0.5, -0.46, H], 0.06, 0.05, "poleA", 7),
    ...(how === "door" ? [
      // the way up: a ladder, a hide drawn aside
      ...moved(ladder([0, -0.78, 0], [0, -0.5, 1.42], 0.34, 7), 0, 0), box("peltC", 0.3, 0.03, 0.82, -0.28, -0.42, 0.2), box("pelt", 0.3, 0.035, 0.1, -0.28, -0.425, 0.3),
    ] : []),
  ],
  corner: () => [rod([-0.46, -0.46, 0], [-0.46, -0.46, H + 0.42], 0.085, 0.07, "poleA", 8), lash(-0.46, -0.46, H - 0.1, 0.105), lash(-0.46, -0.46, H + 0.24, 0.095)],
  top: (cell, t, rng) => [
    ...bays(cell, t, rng, (i) => bayOf(i, rng)),
    // the beams under the floor, crossed at the corners, and the rail
    ...around(t, (l, r, s) => [
      ...log([l ? -0.68 : -0.5, -0.5, H - (s % 2 ? 0.04 : 0.1)], [r ? 0.68 : 0.5, -0.5, H - (s % 2 ? 0.04 : 0.1)], 0.075), rod([l ? -0.58 : -0.5, -0.48, H + (s % 2 ? 0.3 : 0.25)], [r ? 0.58 : 0.5, -0.48, H + (s % 2 ? 0.3 : 0.25)], 0.038, 0.038, "poleB", 6),
      rod([0, -0.48, H], [0, -0.48, H + 0.36], 0.036, 0.03, "poleA", 6),
    ]),
    ...pile(cell, t.z1 + 0.11, rng),
  ],
  // the great back basket: logs, a sheaf, a rolled hide and roots stand out of it
  tipAt: [0.5, 0.26],
  tip: () => sized(at([
    { shape: "lathe", sides: 14, role: "osier", profile: [[0.27, 0], [0.33, 0.2], [0.4, 0.5], [0.45, 0.74], [0.45, 0.8]] } as Primitive,
    ...[0.12, 0.34, 0.56].map((z) => cyl("osierDark", 0.315 + z * 0.17, 0.05, 0, 0, z, 14)), cyl("osierDark", 0.485, 0.09, 0, 0, 0.74, 14), cyl("peltDark", 0.41, 0.012, 0, 0, 0.83, 14),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * Math.PI * 2; return rod([Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.04], [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.78], 0.02, 0.02, "osierDark", 4); }),
    ...log([-0.2, 0.1, 0.5], [-0.34, 0.16, 1.34], 0.095), ...log([-0.05, 0.2, 0.5], [-0.08, 0.32, 1.22], 0.09), ...greatSheaf(0.17, 0.12, 0.5, 1.0, 0.24, STEM, 13),
    rod([0.14, -0.2, 0.6], [0.24, -0.26, 1.16], 0.11, 0.11, "pelt", 10), rod([0.24, -0.26, 1.155], [0.242, -0.261, 1.168], 0.085, 0.085, "peltIn", 10), rod([0.19, -0.23, 0.96], [0.2, -0.236, 1.02], 0.118, 0.118, "cord", 10),
    ...root(-0.17, -0.2, 0.72, 1.7), ...root(-0.32, -0.08, 0.68, 1.45), ...root(-0.02, -0.3, 0.7, 1.35),
  ], 0, 0, 0.05), 0.97),
};
