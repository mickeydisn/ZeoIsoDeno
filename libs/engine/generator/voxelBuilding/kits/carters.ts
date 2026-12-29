/**
 * The yards of the transporters of age 3 (grow/mine2Kinds.ts, grow/harvest1Kinds.ts, kind carter3): the loading quay of
 * the mines and the cart shed of the harvest camp. Each fills its 2 x 2 tiles, its front at -y, its tall things toward
 * the back (+x, +y), in the cut stone, oak and blue slate of the town. Pure.
 */
import { crate, flywheel } from "./crafts5Tools.ts";
import { barrel, beam, box, cyl, heap, moved, sack, turned, type Rng } from "./hameauOutils.ts";
import { colours } from "./placed.ts";
import { type Model, type Primitive, rock, rod, roofY } from "./researchTools.ts";

/** The ores, coloured as in the mine of age 2. */
const old = colours("mine_fer");

/** Paving all over the square, course by course, shifted. */
function paving(roles: readonly string[], rng: Rng): Primitive[] {
  const s = 1.96 / 8, out: Primitive[] = [box("limeD", 1.96, 1.96, 0.008, 0, 0, 0)];
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i <= 8; i++) {
      const x0 = Math.max(-0.98, -0.98 + (i - (j % 2) / 2) * s), x1 = Math.min(0.98, -0.98 + (i + 1 - (j % 2) / 2) * s);
      if (x1 - x0 > 0.05) out.push(box(roles[Math.floor(rng() * roles.length)], x1 - x0 - 0.018, s - 0.018, 0.012 + rng() * 0.006, (x0 + x1) / 2, -0.98 + (j + 0.5) * s, 0.008));
    }
  }
  return out;
}

/** A pitched roof of blue slate over x0..x1, its ridge along x at y, on four oak posts of height h. */
function shed(x0: number, x1: number, y: number, half: number, h: number, z = 0): Primitive[] {
  const mid = (x0 + x1) / 2, len = x1 - x0;
  const posts = [x0 + 0.06, x1 - 0.06].flatMap((x) => [-half + 0.07, half - 0.07].flatMap((d) => [box("limeC", 0.16, 0.16, 0.09, x, y + d, z), box("oak", 0.09, 0.09, h, x, y + d, z)]));
  const rails = [-half + 0.07, half - 0.07].map((d) => box("oakB", len, 0.08, 0.09, mid, y + d, z + h - 0.02));
  const roof = { half: half + 0.02, z: z + h + 0.06, rise: 0.4, eave: 0.09, tiles: ["zinc5D", "steel5B", "zinc5D", "steel5B"], line: "steel5", ridge: "steel5", board: "oakD", courses: 4, thick: 0.05 };
  // the gables: a king post and two braces under the slopes
  const gables = [x0 + 0.06, x1 - 0.06].flatMap((x) => [box("oakD", 0.06, 0.06, 0.4, x, y, z + h), beam("oakD", [x, y - half + 0.08, z + h + 0.07], [x, y, z + h + 0.42], 0.055), beam("oakD", [x, y + half - 0.08, z + h + 0.07], [x, y, z + h + 0.42], 0.055)]);
  return [...posts, ...rails, ...gables, ...moved(turned(roofY(roof, -len / 2 - 0.03, len / 2 + 0.03, true, true), Math.PI / 2), mid, y)];
}

/** A spoked wheel of oak bound with iron, standing along x. */
const wheel = (x: number, y: number, r: number): Primitive[] => [
  ...flywheel([x, y, r + 0.015], r, 0.075, "y", "oak", "cut", 8, 16),
  rod([x, y - 0.06, r + 0.015], [x, y + 0.06, r + 0.015], 0.045, 0.045, "iron", 8),
];

/**
 * A hand cart along x, its two shafts toward -x with the bar the man pulls, resting on its prop. `bed`: what rides in it,
 * from the floor of the bed up.
 */
function cart(x: number, y: number, len: number, bed: (z: number) => Primitive[]): Primitive[] {
  const z = 0.3, out: Primitive[] = [box("wood2", len, 0.42, 0.05, x, y, z - 0.05)];
  for (const s of [-1, 1]) {
    out.push(box("wood2B", len, 0.04, 0.14, x, y + s * 0.21, z), box("wood2C", len + 0.03, 0.05, 0.035, x, y + s * 0.21, z + 0.14), ...wheel(x + 0.08, y + s * 0.3, 0.27));
    for (const a of [-len / 2 + 0.03, 0, len / 2 - 0.03]) out.push(box("oakD", 0.04, 0.05, 0.19, x + a, y + s * 0.215, z - 0.02));
    out.push(beam("oakB", [x - len / 2, y + s * 0.15, z - 0.02], [x - len / 2 - 0.42, y + s * 0.15, z + 0.05], 0.04));
  }
  out.push(box("wood2B", 0.04, 0.42, 0.14, x + len / 2, y, z), box("wood2B", 0.04, 0.42, 0.09, x - len / 2, y, z));
  out.push(beam("oakD", [x - len / 2 - 0.42, y - 0.17, z + 0.05], [x - len / 2 - 0.42, y + 0.17, z + 0.05], 0.045));
  out.push(beam("oakD", [x - len / 2 - 0.04, y, z - 0.04], [x - len / 2 - 0.1, y, 0.02], 0.045));
  return [...out, ...bed(z)];
}

const lantern = (x: number, y: number, h: number): Primitive[] => [
  box("oakD", 0.065, 0.065, h, x, y, 0), box("oakD", 0.2, 0.045, 0.045, x - 0.08, y, h - 0.05), box("iron", 0.13, 0.13, 0.03, x - 0.16, y, h - 0.09),
  box("lit", 0.09, 0.09, 0.13, x - 0.16, y, h - 0.22), box("iron", 0.11, 0.11, 0.025, x - 0.16, y, h - 0.245),
];

/** A big arrow on a board: what leaves this place goes to the reserve. */
const sign = (x: number, y: number): Primitive[] => [
  box("oakD", 0.06, 0.06, 0.62, x, y, 0), box("plaster", 0.34, 0.045, 0.2, x, y - 0.035, 0.46), box("oakB", 0.38, 0.035, 0.03, x, y - 0.05, 0.66),
  box("ochre", 0.17, 0.02, 0.055, x - 0.04, y - 0.065, 0.53), beam("ochre", [x + 0.12, y - 0.065, 0.557], [x + 0.03, y - 0.065, 0.63], 0.045), beam("ochre", [x + 0.12, y - 0.065, 0.557], [x + 0.03, y - 0.065, 0.485], 0.045),
];

/** Pieces of ore heaped, their base lifted to z. */
const ore = (roles: string[], x: number, y: number, z: number, rx: number, ry: number, n: number, size: number, top: number, rng: Rng): Primitive[] =>
  moved(old(heap(roles, x, y, rx, ry, n, size, top, rng)), 0, 0, z);
const COPPER = ["oreCu", "oreCuHi", "oreCuDark"], IRON = ["oreIron", "oreIronHi", "oreIronDark"];

/**
 * The loading quay of the mines: a quay of cut stone at the height of a cart under its slate roof, the ore sorted on
 * it in bins, the jib that lifts a full basket over the hand cart waiting below, and the board that points the way.
 */
function orecart(rng: Rng): Primitive[] {
  const out: Primitive[] = [...paving(["lime", "limeB", "limeC", "flag2"], rng)];
  // the quay: courses of cut stone, its oak edge, the steps at its end
  const top = 0.34;
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 8; i++) {
      const x = -0.86 + i * 0.245 + (k % 2) * 0.03;
      out.push(box(["limeB", "limeC", "limeD"][(i + k) % 3], 0.232, 0.08, 0.095, x, 0.02, 0.012 + k * 0.103));
    }
  }
  out.push(box("flag2B", 1.92, 0.9, 0.3, 0, 0.51, 0.012), box("oakB", 1.94, 0.11, 0.055, 0, 0.04, top - 0.02));
  for (let i = 0; i < 12; i++) out.push(box(i % 3 ? "wood2" : "wood2B", 0.15, 0.82, 0.02, -0.88 + i * 0.16, 0.52, top - 0.012));
  out.push(...shed(-0.9, 0.52, 0.54, 0.4, 0.72, top));
  // the bins of ore under the roof
  for (const [x, roles] of [[-0.55, COPPER], [0.0, IRON]] as const) {
    out.push(box("oakD", 0.46, 0.045, 0.22, x, 0.4, top), box("oakD", 0.045, 0.4, 0.3, x - 0.23, 0.6, top), box("oakD", 0.045, 0.4, 0.3, x + 0.23, 0.6, top));
    out.push(...ore([...roles], x, 0.6, top, 0.18, 0.17, 24, 0.11, 0.3, rng));
  }
  // the jib at the open end, its basket over the cart
  out.push(cyl("oak", 0.07, 1.34, 0.74, 0.32, top - 0.05, 8), box("iron", 0.17, 0.17, 0.04, 0.74, 0.32, top + 0.72));
  out.push(beam("oakB", [0.74, 0.32, 1.56], [0.3, -0.42, 1.44], 0.085), beam("oakD", [0.74, 0.32, 1.08], [0.5, -0.08, 1.46], 0.06));
  out.push(cyl("iron", 0.07, 0.05, 0.3, -0.42, 1.36, 10), rod([0.3, -0.42, 1.37], [0.3, -0.42, 0.92], 0.014, 0.014, "rope", 4));
  for (const s of [-1, 1]) out.push(beam("rope", [0.3 + s * 0.13, -0.42, 0.8], [0.3, -0.42, 0.94], 0.016));
  out.push(cyl("wood2", 0.11, 0.17, 0.3, -0.42, 0.63, 10, 0.145), cyl("iron", 0.15, 0.028, 0.3, -0.42, 0.76, 10), ...ore(COPPER, 0.3, -0.42, 0.79, 0.09, 0.09, 8, 0.07, 0.08, rng));
  // the hand cart, loaded
  out.push(...cart(0.16, -0.46, 0.72, (z) => [...ore(COPPER, 0.04, -0.46, z, 0.2, 0.14, 16, 0.1, 0.17, rng), ...ore(IRON, 0.38, -0.46, z, 0.14, 0.13, 10, 0.09, 0.15, rng)]));
  // what waits at the foot of the quay
  out.push(...crate(0.76, -0.14, 0.02, 0.24), ...crate(0.78, -0.16, 0.22, 0.17, 0.14, 0.3), ...old(barrel(-0.82, -0.14, 0.3, 0.13)), sack("hideC", -0.6, -0.12, 0.02, 0.15, rng));
  out.push(...ore(COPPER, 0.74, -0.72, 0, 0.18, 0.17, 16, 0.1, 0.18, rng), ...sign(-0.72, -0.7), ...lantern(0.92, 0.04, 0.95));
  return out;
}

/** A sheaf lying along y. */
const sheaf = (x: number, y: number, z: number): Primitive[] => [
  rod([x, y - 0.17, z], [x, y, z], 0.085, 0.052, "straw", 7), rod([x, y, z], [x, y + 0.17, z], 0.052, 0.09, "straw", 7),
  rod([x, y - 0.02, z], [x, y + 0.02, z], 0.062, 0.062, "ochre", 7), rod([x, y + 0.16, z], [x, y + 0.23, z], 0.075, 0.035, "strawB", 7),
];
const apple = (x: number, y: number, z: number, rng: Rng, role: string): Primitive => rock(role, x, y, z, 0.052, 0.052, 0.05, rng, 0.12, 0);
/** A basket full of roots or fruit. */
const basket = (x: number, y: number, role: string, rng: Rng): Primitive[] => [
  cyl("strawB", 0.11, 0.17, x, y, 0.015, 10, 0.145), cyl("oakB", 0.15, 0.028, x, y, 0.16, 10),
  ...[0, 1, 2, 3, 4].map((i) => apple(x + Math.cos(i * 1.3) * 0.065, y + Math.sin(i * 1.3) * 0.065, i ? 0.19 : 0.23, rng, role)),
];

/**
 * The cart shed of the harvest camp: a shed of timber framing under its slate roof, sacks and sheaves stacked in it,
 * the great hand cart loaded high before it, the baskets to load and the board that points the way.
 */
function haycart(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("earth1", 1.96, 1.96, 0.012, 0, 0, 0)];
  for (let i = 0; i < 90; i++) out.push(box(i % 3 ? "straw" : "strawB", 0.07 + rng() * 0.07, 0.016, 0.008, -0.9 + rng() * 1.8, -0.9 + rng() * 1.8, 0.012 + rng() * 0.006, rng() * Math.PI));
  // the back wall of the shed: a stone foot, plaster between the timbers
  const wy = 0.9;
  out.push(box("limeC", 1.66, 0.12, 0.2, -0.08, wy, 0), box("plaster", 1.62, 0.09, 0.66, -0.08, wy, 0.2), box("oakD", 1.66, 0.11, 0.07, -0.08, wy, 0.54));
  for (const x of [-0.87, -0.34, 0.19, 0.71]) out.push(box("oakD", 0.07, 0.115, 0.68, x, wy, 0.2));
  for (const x of [-0.6, 0.45]) out.push(beam("oakD", [x - 0.2, wy - 0.015, 0.6], [x + 0.2, wy - 0.015, 0.84], 0.055));
  out.push(...shed(-0.94, 0.78, 0.58, 0.4, 0.84));
  // stacked under the roof: sacks, sheaves, a cask
  for (const [x, z] of [[-0.7, 0], [-0.48, 0], [-0.26, 0], [-0.59, 0.17], [-0.37, 0.17]]) out.push(sack(x < -0.4 ? "hideC" : "hide", x, 0.66, z, 0.2, rng));
  for (const [x, z] of [[0.05, 0.1], [0.23, 0.1], [0.41, 0.1], [0.14, 0.25], [0.32, 0.25]]) out.push(...sheaf(x, 0.6, z));
  out.push(...old(barrel(0.63, 0.66, 0.36, 0.15)));
  // the great cart, loaded high
  out.push(...cart(0.2, -0.38, 0.86, (z) => [
    ...[-0.17, 0.02].flatMap((a) => sheaf(0.2 + a, -0.38, z + 0.09)), ...sheaf(0.13, -0.38, z + 0.24),
    sack("hideC", 0.44, -0.47, z, 0.19, rng), sack("hide", 0.51, -0.31, z, 0.18, rng), sack("hideC", 0.46, -0.39, z + 0.15, 0.17, rng),
  ]));
  // what waits to be loaded
  out.push(...basket(-0.32, -0.8, "ochreB", rng), ...basket(0.02, -0.82, "rose", rng), ...basket(0.36, -0.82, "leafC", rng));
  out.push(...crate(0.76, -0.66, 0.012, 0.23), ...crate(0.78, -0.42, 0.012, 0.2, 0.16, 0.2), sack("hide", -0.78, -0.1, 0.012, 0.19, rng));
  out.push(...sign(-0.8, -0.74), ...lantern(0.92, 0.06, 0.95));
  return out;
}

const whole = (draw: (rng: Rng) => Primitive[]): Model => ({ w: 2, d: 2, parts: { a: draw } });
export const CARTER_MODELS: Record<string, Model> = { orecart: whole(orecart), haycart: whole(haycart) };
