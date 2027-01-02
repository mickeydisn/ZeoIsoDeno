/** The work, courts and yards of the valley orchards, about the middle of their tiles, fronts to -y. Pure. */
import { box, cyl, flat, moved, type Primitive, rod, type Rng, turned, type Vec3 } from "../../homes/homesTools.ts";
import { dot, type P, patch, pyramid, range } from "../cut/outpostsCutShell.ts";
import { awning, barrel, cask, crate, heap, spokes } from "../cut/outpostsCutOrchard.ts";
import type { Decor } from "../outpostsDecor.ts";

const soil = (w: number, h: number, rng: Rng): P => [...patch("orSoil", w, h, rng), ...range(w * h * 8).map((i) => flat(i % 3 ? "orSoilB" : "orSoilC", 0.06 + rng() * 0.11, 0.014 + i * 0.00008, 0.003, 8, (rng() - 0.5) * (w - 0.4), (rng() - 0.5) * (h - 0.4)))];
/** A fruit tree in its great crate, `k` its size. */
const tree = (x: number, y: number, fruit: string, k = 1): P => {
  const z = 0.62 * k, r = 0.3 * k;
  return [box("orWood", 0.36 * k, 0.36 * k, 0.22 * k, x, y, 0), box("orWoodB", 0.39 * k, 0.39 * k, 0.035, x, y, 0.16 * k), rod([x, y, 0.2 * k], [x, y, z], 0.04 * k, 0.03 * k, "orWoodB", 6),
    dot("orLeaf", x, y, z, r, r * 0.85), dot("orLeafB", x - 0.14 * k, y + 0.06, z + 0.12 * k, r * 0.65), dot("orLeafC", x + 0.12 * k, y - 0.03, z + 0.17 * k, r * 0.65),
    ...range(9).map((i) => { const a = i * 2.4, u = 0.25 + (i % 3) * 0.3; return dot(fruit, x + Math.cos(a) * r * Math.cos(u) * 1.04, y + Math.sin(a) * r * Math.cos(u) * 1.04, z + Math.sin(u) * r * 0.9, 0.048 * k); })];
};
const hive = (x: number, y: number): P => [box("orWood", 0.34, 0.34, 0.05, x, y, 0.16), ...[-1, 1].map((i) => box("orWoodB", 0.05, 0.3, 0.16, x + i * 0.12, y, 0)), ...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "orStraw" : "orStrawB", 0.17 - i * i * 0.012, 0.08, x, y, 0.21 + i * 0.075, 10)), dot("orStraw", x, y, 0.53, 0.06), box("dark", 0.07, 0.03, 0.05, x, y - 0.165, 0.23)];
const cart = (x: number, y: number, load = 0): P => [box("orWood", 0.46, 0.66, 0.06, x, y, 0.22), ...[-1, 1].map((i) => box("orWoodB", 0.05, 0.66, 0.16, x + i * 0.22, y, 0.27)), box("orWoodB", 0.46, 0.05, 0.16, x, y + 0.31, 0.27),
  ...[-1, 1].flatMap((i) => [...moved(turned(spokes(0, 0, 0.19, 0.19, "iron", 0.025, 8), Math.PI / 2), x + i * 0.28, y + 0.05)]), ...[-0.13, 0.13].map((d) => rod([x + d, y - 0.3, 0.26], [x + d, y - 0.72, 0.08], 0.022, 0.022, "orWoodB", 5)),
  ...load === 0 ? [-0.18, 0.02, 0.2].flatMap((v, i) => heap(x, y + v, 0.3, ["orRed", "orGold", "orPear"][i], 10, 1.2)) : load === 1 ? [...cask(x - 0.02, y, 0.28, 0.17)] : [...crate(x, y - 0.14, 0.28, 0), ...crate(x, y + 0.16, 0.28, 1)]];
const trellis = (x0: number, x1: number, y: number, h = 0.55): P => [...range(Math.round((x1 - x0) / 0.3) + 1).map((i, _, all) => box("orWhite", 0.05, 0.05, h, x0 + i * (x1 - x0) / (all.length - 1), y, 0)), ...[0.22, h - 0.06].map((z) => box("orWhite", x1 - x0, 0.03, 0.035, (x0 + x1) / 2, y, z)),
  ...range(Math.round((x1 - x0) * 8)).map((i) => dot(i % 3 ? "orLeaf" : "orLeafB", x0 + 0.06 + i * 0.125, y, 0.2 + ((i * 0.618) % 1) * (h - 0.2), 0.08, 0.07))];

/** The great cider press: the water wheel in its race turning the screw of the press under a slate roof. */
const cider = (rng: Rng): P => {
  const out: P = [...soil(3, 3, rng), box("water", 2.8, 0.56, 0.02, 0, -0.62, 0.015), box("orStone", 2.86, 0.13, 0.16, 0, -0.96, 0), box("orStone", 2.86, 0.13, 0.16, 0, -0.28, 0), ...range(7).map((i) => box("waterB", 0.22, 0.03, 0.006, -1.2 + i * 0.4, -0.72 + (i % 3) * 0.14, 0.035))];
  const x = -0.55, z = 1.1, r = 1.05;
  out.push(...spokes(x, -0.8, z, r, "orWood", 0.055, 16), ...spokes(x, -0.44, z, r, "orWood", 0.055, 16), ...range(16).map((i) => { const a = i / 16 * Math.PI * 2; return box(i % 2 ? "orWood" : "orWoodB", 0.1, 0.4, 0.1, x + Math.cos(a) * r, -0.62, z + Math.sin(a) * r - 0.05); }),
    rod([x, -1.04, z], [x, 0.2, z], 0.085, 0.085, "orWoodB", 8), ...[-1.02, -0.1].map((y) => box("orStone", 0.34, 0.16, z, x, y, 0)),
    box("orWood", 1.0, 0.3, 0.08, -1.0, -0.62, 2.14), ...[-1, 1].map((k) => box("orWoodB", 1.0, 0.04, 0.16, -1.0, -0.62 + k * 0.16, 2.14)), box("waterB", 0.96, 0.24, 0.02, -1.0, -0.62, 2.22), box("waterB", 0.05, 0.22, 0.5, -0.52, -0.62, 1.72), ...[-1.4, -0.95].map((u) => box("orBrick", 0.18, 0.2, 2.16, u, -0.3, 0)));
  // the press: stone bed, the cage of staves, the screw and its gear
  const u = 0.5, v = 0.5;
  out.push(cyl("orStone", 0.64, 0.16, u, v, 0, 14), cyl("orWoodB", 0.52, 0.12, u, v, 0.16, 12), cyl("orWood", 0.44, 0.5, u, v, 0.28, 12), ...[0.34, 0.52, 0.7].map((h) => cyl("iron", 0.455, 0.035, u, v, h, 12)), cyl("orPomace", 0.4, 0.09, u, v, 0.78, 12),
    ...[-0.72, 0.72].flatMap((d) => [box("orWoodB", 0.16, 0.16, 1.72, u + d, v, 0)]), box("orWoodB", 1.66, 0.2, 0.18, u, v, 1.68), rod([u, v, 0.84], [u, v, 2.05], 0.065, 0.065, "iron", 8), ...range(7).map((i) => cyl("orStone", 0.09, 0.025, u, v, 0.98 + i * 0.1, 8)), cyl("orWood", 0.36, 0.12, u, v, 0.86, 12),
    cyl("orGold", 0.3, 0.08, u, v, 2.02, 12), ...range(10).map((i) => box("orGold", 0.08, 0.08, 0.07, u + Math.cos(i * 0.628) * 0.32, v + Math.sin(i * 0.628) * 0.32, 2.025, i * 0.628)), rod([x, 0.2, z], [u - 0.72, v, z], 0.05, 0.05, "orWoodB", 6),
    box("orWood", 0.34, 0.1, 0.06, u, v - 0.62, 0.2), box("orCider", 0.1, 0.05, 0.14, u, v - 0.66, 0.06));
  for (const d of [-0.82, 0.82]) out.push(...[-0.55, 0.55].map((e) => box("orWoodB", 0.09, 0.09, 2.3, u + d, v + e, 0)));
  out.push(...pyramid(["orSlate", "orSlateB"], u, v, 2.3, 0.96, 0.75, "orBrickB"), ...barrel(u - 0.02, -1.22, 0, 1.1), ...barrel(u + 0.36, -1.2, 0, 1.1), ...crate(1.25, -1.2, 0, 0, 1.1), ...crate(1.25, -1.2, 0.17, 2), ...cask(1.28, -0.02, 0, 0.19), ...cask(1.28, 0.42, 0, 0.19), ...barrel(-1.2, 0.5), ...barrel(-1.2, 0.85), ...crate(-0.95, 1.15, 0, 1));
  return out;
};

/** Nine fruit trees in their crates, a ladder and baskets. */
const rows = (rng: Rng): P => [...soil(3, 3, rng), ...[-0.95, 0, 0.95].flatMap((y, j) => [-0.95, 0, 0.95].flatMap((x, i) => tree(x, y, ["orRed", "orGold", "orPear"][(i + 2 * j) % 3], 0.95 + rng() * 0.15))),
  ...[-0.1, 0.1].map((d) => rod([0.48 + d, -0.75, 0], [0.48 + d * 0.5, -0.1, 0.95], 0.022, 0.022, "orWood", 5)), ...range(5).map((i) => box("orWoodB", 0.18, 0.03, 0.02, 0.48, -0.66 + i * 0.12, 0.13 + i * 0.175)), ...crate(-0.48, -0.5, 0, 0), ...crate(-0.48, 0.45, 0, 1), ...trellis(-1.35, 1.35, 1.4, 0.45)];

const trees = (rng: Rng): P => [...soil(2, 2, rng), ...tree(-0.45, 0.42, "orRed", 1.3), ...tree(0.5, 0.35, "orGold", 1.1), ...tree(-0.3, -0.5, "orPear"), ...crate(0.4, -0.5, 0, 0), ...crate(0.72, -0.45, 0, 1), ...crate(0.55, -0.5, 0.16, 2), ...heap(0.05, -0.78, 0, "orRed", 6)];

/** Casks on their racks, three high. */
const barrels = (rng: Rng): P => [...soil(2, 2, rng), ...[0.55, 0.05].flatMap((y) => [...[-0.06, 0.06].map((d) => box("orWoodB", 1.6, 0.06, 0.06, 0, y + d * 2, 0)),
  ...[-0.56, -0.19, 0.18, 0.55].flatMap((x) => cask(x, y, 0.06, 0.18)), ...[-0.37, 0, 0.36].flatMap((x) => cask(x, y, 0.36, 0.18)), ...y > 0.5 ? [-0.19, 0.18].flatMap((x) => cask(x, y, 0.66, 0.18)) : []]),
  ...barrel(-0.6, -0.6, 0, 1.25), ...barrel(-0.25, -0.7), cyl("orCider", 0.09, 0.02, -0.6, -0.6, 0.39, 10), ...cask(0.55, -0.6, 0, 0.22), box("orStone", 0.16, 0.12, 0.06, 0.55, -0.88, 0)];

/** The carts of the harvest, one loose with fruit, one with a tun, one with crates. */
const carts = (rng: Rng): P => [...soil(3, 2, rng), ...cart(-0.95, 0.05, 0), ...cart(0, 0.2, 1), ...cart(0.95, 0.0, 2), ...trellis(-1.35, 1.35, 0.85, 0.5), ...crate(-0.45, -0.66, 0, 3), ...barrel(0.5, -0.7), ...heap(1.25, -0.65, 0, "orGold", 8), ...spokes(-1.3, 0.72, 0.24, 0.24, "iron", 0.022, 8)];

const hives = (rng: Rng): P => [...soil(2, 2, rng), ...[-0.62, -0.1, 0.42].flatMap((x) => hive(x, 0.42)), ...[-0.4, 0.14, 0.68].flatMap((x) => hive(x, -0.1)), ...trellis(-0.9, 0.9, 0.82, 0.6), ...tree(0.66, -0.62, "orPear", 0.85),
  ...range(18).map((i) => { const x = -0.85 + ((i * 0.618) % 1) * 1.3, y = -0.88 + ((i * 0.381) % 1) * 0.5; return dot(["orGold", "orWhite", "orRed", "orLeaf"][i % 4], x, y, 0.05 + (i % 3) * 0.02, 0.045); })];

/** The sorting tables under their striped awning. */
const sorting = (rng: Rng): P => {
  const out: P = [...soil(3, 2, rng), ...[-1.2, 0, 1.2].flatMap((x) => [box("orWoodB", 0.08, 0.08, 1.05, x, 0.72, 0), box("orWoodB", 0.08, 0.08, 0.82, x, -0.1, 0)]), ...awning(-1.32, 1.32, 0.82, 0.86, 1.05)];
  for (const x of [-0.65, 0.65]) out.push(box("orWood", 1.0, 0.46, 0.06, x, -0.38, 0.28), ...[-0.42, 0.42].map((d) => box("orWoodB", 0.07, 0.4, 0.28, x + d, -0.38, 0)), ...[-0.3, 0, 0.3].flatMap((d, i) => heap(x + d, -0.38, 0.34, ["orRed", "orGold", "orPear"][(i + (x > 0 ? 1 : 0)) % 3], 10)));
  return [...out, ...range(6).flatMap((i) => crate(-1.2 + i * 0.34, -0.82, 0, i)), ...range(3).flatMap((i) => crate(-0.85 + i * 0.34, 0.6, 0, i + 2)), ...barrel(1.15, 0.45)];
};

/** The washing basin: a stone trough of floating apples, the pump. */
const basin = (rng: Rng): P => [...soil(2, 2, rng), cyl("orStone", 0.66, 0.26, 0, 0.05, 0, 12), cyl("water", 0.56, 0.02, 0, 0.05, 0.26, 12), ...range(13).map((i) => dot(i % 3 ? "orRed" : "orGold", Math.cos(i * 2.4) * 0.036 * i, 0.05 + Math.sin(i * 2.4) * 0.036 * i, 0.3, 0.062, 0.04)),
  box("orStone", 0.18, 0.18, 0.9, 0, 0.78, 0), rod([0, 0.74, 0.76], [0, 0.36, 0.72], 0.035, 0.03, "iron", 6), box("waterB", 0.04, 0.03, 0.44, 0, 0.36, 0.28), rod([0, 0.8, 0.9], [0.34, 0.8, 1.08], 0.022, 0.022, "iron", 5), dot("orGold", 0, 0.78, 0.98, 0.08),
  ...crate(-0.7, -0.62, 0, 0), ...crate(-0.34, -0.74, 0, 2), ...barrel(0.72, -0.62), ...barrel(0.44, -0.76, 0, 0.85), ...heap(0.05, -0.75, 0, "orPear", 7)];

/** The mulling fire: the copper kettle and the benches. */
const fire = (rng: Rng): P => [...soil(2, 2, rng), cyl("orStone", 0.34, 0.1, 0, 0, 0, 10), cyl("flame", 0.14, 0.2, 0, 0, 0.1, 6, 0.04), cyl("flameB", 0.08, 0.14, 0.14, -0.14, 0.1, 5, 0.004),
  cyl("orCopper", 0.2, 0.26, 0, 0, 0.3, 12, 0.3), cyl("orGold", 0.31, 0.03, 0, 0, 0.55, 12), cyl("orCider", 0.27, 0.02, 0, 0, 0.57, 12), ...[-0.34, 0.34].map((x) => box("iron", 0.04, 0.04, 0.5, x, 0, 0.1)),
  ...[[-0.68, 0, 1], [0.68, 0, 1], [0, 0.68, 0]].flatMap(([x, y, a]) => [box("orWood", a ? 0.2 : 0.72, a ? 0.72 : 0.2, 0.05, x, y, 0.16), ...[-0.26, 0.26].map((d) => box("orWoodB", 0.13, 0.13, 0.16, x + (a ? 0 : d), y + (a ? d : 0), 0))]),
  ...barrel(-0.7, 0.72), ...crate(0.7, 0.68, 0, 0), ...barrel(0.66, -0.68, 0, 0.8), ...heap(-0.66, -0.68, 0, "orRed", 8)];

/** The trellis walk: white arches under the vine. */
const arbor = (rng: Rng): P => {
  const out: P = [...soil(3, 1, rng)], at = (x: number, a: number): Vec3 => [x, -Math.cos(a) * 0.36, 0.42 + Math.sin(a) * 0.38];
  for (const x of [-1.25, -0.63, 0, 0.63, 1.25]) out.push(...[-0.36, 0.36].map((y) => box("orWhite", 0.055, 0.055, 0.44, x, y, 0)), ...range(6).map((i) => rod(at(x, i * Math.PI / 6), at(x, (i + 1) * Math.PI / 6), 0.028, 0.028, "orWhite", 5)));
  for (const a of [0.55, 1.57, 2.6]) out.push(rod(at(-1.3, a), at(1.3, a), 0.018, 0.018, "orWhite", 4), ...range(17).map((i) => { const p = at(-1.25 + i * 0.156, a + Math.sin(i * 2.2) * 0.3); return dot(i % 3 ? "orLeaf" : "orLeafB", p[0], p[1], p[2] + 0.03, 0.1, 0.07); }),
    ...range(6).map((i) => { const p = at(-1.1 + i * 0.44, a); return dot("orPlum", p[0], p[1], p[2] - 0.09, 0.055, 0.075); }));
  return out;
};

export const ORCHARD_DECOR: readonly Decor[] = [
  { id: "orCider", name: "Le grand pressoir à eau", w: 3, h: 3, draw: cider },
  { id: "orRows", name: "Le verger en caisses", w: 3, h: 3, draw: rows },
  { id: "orSort", name: "Les tables de tri", w: 3, h: 2, draw: sorting },
  { id: "orCarts", name: "La cour des charrettes", w: 3, h: 2, draw: carts },
  { id: "orTrees", name: "Les arbres en caisses", w: 2, h: 2, draw: trees },
  { id: "orBarrels", name: "Les tonneaux", w: 2, h: 2, draw: barrels },
  { id: "orHives", name: "Le rucher", w: 2, h: 2, draw: hives },
  { id: "orBasin", name: "Le lavoir aux pommes", w: 2, h: 2, draw: basin },
  { id: "orFire", name: "Le chaudron de cidre", w: 2, h: 2, draw: fire },
  { id: "orArbor", name: "La treille", w: 3, h: 1, draw: arbor },
];
