/**
 * Age 5, the caravans: the workshops that fill them (pulleys, compasses, crates, charts, cheese, fruit,
 * preserves). Kit "ages"; wood, sailcloth and stoneware. The output pile grows with `fill`. All 3 x 3.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { tileRoof, timberHouse } from "./bourg.ts";
import { rock, rod, rope } from "./camp.ts";
import { barrel, box, cyl, ground, post, sack, smoke } from "./hameau_outils.ts";
import { type AgePiece, awning, crate, jar, stock, stoneBlock, wheel } from "./age_tools.ts";

/** Pulley maker: a tall gantry with two big pulley wheels lifting a crate; small pulleys in rows. */
const poulieur: AgePiece = (_rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 601)];
  const y = -0.45;
  for (const x of [-1.15, 0.55]) out.push(rod([x, y - 0.45, 0], [x, y, 1.7], 0.07, 0.06, "pole", 7), rod([x, y + 0.45, 0], [x, y, 1.7], 0.07, 0.06, "pole", 7));
  out.push(rod([-1.3, y, 1.7], [0.7, y, 1.7], 0.085, 0.085, "woodB", 8));
  out.push(...wheel(-0.65, y + 0.14, 1.42, 0.36, "y"), ...wheel(0.05, y + 0.14, 1.4, 0.26, "y", "polePale"));
  out.push(...rope([-1.0, y + 0.14, 1.42], [-1.1, y + 0.6, 0.05], 0.02, 0.025, "rope", 4), ...rope([-0.3, y + 0.14, 1.42], [-0.21, y + 0.14, 1.42], 0.0, 0.025, "rope", 1));
  out.push(rod([0.3, y + 0.14, 1.4], [0.3, y + 0.14, 0.75], 0.022, 0.022, "rope", 4), ...crate(0.3, y + 0.14, 0.38, 0.45));
  // the lathe bench and the blank discs
  out.push(box("wood", 0.9, 0.34, 0.08, -0.8, 0.75, 0.34), post(-1.18, 0.75, 0.34), post(-0.42, 0.75, 0.34));
  for (let i = 0; i < 3; i++) out.push(cyl("logCut", 0.13, 0.05, -1.08 + i * 0.3, 0.75, 0.42, 10), cyl("woodDark", 0.035, 0.02, -1.08 + i * 0.3, 0.75, 0.47, 6));
  // finished pulleys: the output
  out.push(...stock(fill, 0.0, 0.55, 4, 3, 0.34, 0.32, 2, 0.09, (x, y, z) => [
    cyl("wheel", 0.14, 0.07, x, y, z, 10), cyl("iron", 0.05, 0.09, x, y, z, 6), box("rope", 0.04, 0.2, 0.03, x + 0.09, y, z + 0.06),
  ]));
  out.push({ shape: "lathe", sides: 12, role: "rope", pos: [1.05, -0.9, 0], profile: [[0.3, 0], [0.34, 0.08], [0.28, 0.2], [0.1, 0.16], [0.1, 0]] });
  return out;
};

/** Compass maker: a giant compass laid on a round table (red and white needle), small brass boxes. */
const boussolier: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 602)];
  const cx = -0.35, cy = 0.15;
  out.push(cyl("woodDark", 0.28, 0.35, cx, cy, 0, 8), cyl("wood", 0.92, 0.1, cx, cy, 0.35, 18));
  out.push(cyl("brass", 0.8, 0.12, cx, cy, 0.45, 18), cyl("paper", 0.66, 0.02, cx, cy, 0.57, 18));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    out.push(box("ink", i % 2 ? 0.07 : 0.14, 0.035, 0.008, cx + Math.cos(a) * 0.56, cy + Math.sin(a) * 0.56, 0.59, a));
  }
  // the needle: a long diamond, red to the north, white to the south
  const tip = (s: number, role: string): Primitive => ({ shape: "hull", role, pos: [cx, cy, 0.6], rot: [0, 0, s], planes: [[0, -1, 0, 0], [5, 1, 0, 0.55], [-5, 1, 0, 0.55], [0, 0, 1, 0.05], [0, 0, -1, 0]] });
  out.push(tip(Math.PI - 0.6, "needleRed"), tip(-0.6, "needleWhite"), cyl("brass", 0.08, 0.1, cx, cy, 0.6, 8));
  out.push(...timberHouse(0.45, 1.35, -1.35, -0.45, 0, 0.65), ...tileRoof(0.9, -0.9, 0.65, 1.05, 1.0, 0.5, 4, 21));
  out.push(...awning(-1.35, 0.3, -1.35, -0.95, 0.6, 0.8, "sail", "sailStripe", 5));
  // small compasses in their boxes: the output
  out.push(...stock(fill, 0.72, 0.0, 2, 4, 0.38, 0.33, 2, 0.11, (x, y, z) => [box("woodDark", 0.27, 0.27, 0.1, x, y, z), cyl("brass", 0.1, 0.03, x, y, z + 0.1, 10), box("needleRed", 0.03, 0.14, 0.01, x, y, z + 0.13, 0.5 + rng() * 0.2)]));
  return out;
};

/** Crate maker: a tower of big crates, an open one with straw, planks and a saw. */
const caisserie: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 603)];
  out.push(...crate(-0.9, -0.85, 0, 0.7, 0.05), ...crate(-0.12, -0.9, 0, 0.65, -0.08), ...crate(-0.55, -0.85, 0.57, 0.62, 0.35));
  // the open crate and its lid
  out.push(box("plankPale", 0.7, 0.7, 0.3, 0.85, -0.75, 0), box("fibre", 0.56, 0.56, 0.05, 0.85, -0.75, 0.3));
  for (let i = 0; i < 7; i++) out.push(rock("fibreB", 0.85 + (rng() - 0.5) * 0.4, -0.75 + (rng() - 0.5) * 0.4, 0.36, 0.14, 0.04, 0.03, rng, 0.3, 0));
  out.push(box("plankB", 0.68, 0.68, 0.05, 1.0, -0.05, 0.02, 0.4));
  // the bench with a plank and a saw
  out.push(box("wood", 1.2, 0.45, 0.09, -0.75, 0.2, 0.4));
  for (const x of [-1.25, -0.25]) out.push(box("woodDark", 0.1, 0.4, 0.4, x, 0.2, 0));
  out.push(box("plankPale", 1.35, 0.16, 0.05, -0.7, 0.13, 0.49, 0.06), box("steel", 0.5, 0.14, 0.015, -0.55, 0.36, 0.5, -0.3), box("woodDark", 0.14, 0.18, 0.04, -0.85, 0.45, 0.49, -0.3));
  for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "plank" : "plankPale", 1.1, 0.14, 0.04, -0.75, 1.05 + (i % 3) * 0.14, i * 0.035, rng() * 0.05));
  // finished crates: the output
  out.push(...stock(fill, 0.25, 0.55, 3, 2, 0.42, 0.45, 3, 0.29, (x, y, z) => crate(x, y, z, 0.36, (rng() - 0.5) * 0.15)));
  return out;
};

/** Cartographer: a huge sea chart on a sloping table (blue sea, brown lands, red route), a globe. */
const cartographe: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 604)];
  out.push(...awning(-1.4, 1.4, -1.4, -0.8, 0.75, 1.0, "sail", "sailBlue", 7));
  const a = 0.2, cx = -0.3, cy = 0.1, at = (u: number, v: number, d: number): [number, number, number] => [cx + u, cy + v * Math.cos(a) - d * Math.sin(a), 0.55 + v * Math.sin(a) + d * Math.cos(a)];
  for (const x of [-1.2, 0.6]) out.push(post(x, -0.4, 0.42, 0.06), post(x, 0.6, 0.62, 0.06));
  const flat = (role: string, w: number, d: number, u: number, v: number, up: number, rz = 0): Primitive => { const p = at(u, v, up); return box(role, w, d, 0.015, p[0], p[1], p[2], rz, a); };
  out.push(flat("wood", 1.95, 1.3, 0, 0, 0), flat("paper", 1.82, 1.16, 0, 0, 0.02), flat("sea", 1.62, 0.98, 0, 0, 0.035));
  for (const [u, v, w, d, rz] of [[-0.55, 0.2, 0.34, 0.4, 0.4], [-0.45, -0.08, 0.2, 0.3, -0.3], [0.45, -0.2, 0.46, 0.3, 0.2], [0.55, 0.05, 0.2, 0.26, 0.8], [0.08, 0.32, 0.18, 0.13, 0]]) out.push(flat("land", w, d, u, v, 0.05, rz));
  for (let i = 0; i < 7; i++) out.push(flat("needleRed", 0.09, 0.035, -0.35 + i * 0.12, -0.1 + Math.sin(i) * 0.12, 0.07, 0.4 * Math.cos(i)));
  out.push(flat("ink", 0.3, 0.05, 0.6, 0.36, 0.055), flat("ink", 0.05, 0.3, 0.6, 0.36, 0.055));
  // the globe on its foot
  out.push(cyl("brass", 0.14, 0.3, 1.05, -0.3, 0, 8, 0.05), { shape: "blob", role: "sea", pos: [1.05, -0.3, 0.6], scale: [0.3, 0.3, 0.3], detail: 1, jitter: 0.01, seed: 2 });
  out.push(rock("land", 0.98, -0.14, 0.75, 0.15, 0.1, 0.11, rng, 0.2, 0), rock("land", 1.2, -0.2, 0.55, 0.1, 0.12, 0.13, rng, 0.2, 0), ...wheel(1.05, -0.3, 0.6, 0.36, "x", "brass"));
  // rolled charts: the output
  out.push(...stock(fill, 0.0, 1.05, 4, 1, 0.3, 0, 3, 0.11, (x, y, z) => [rod([x, y - 0.22, z + 0.06], [x, y + 0.22, z + 0.06], 0.06, 0.06, "paper", 7), rod([x, y - 0.035, z + 0.06], [x, y + 0.035, z + 0.06], 0.068, 0.068, "needleRed", 7)]));
  out.push(...barrel(-1.15, 1.05, 0.34, 0.16));
  for (let i = 0; i < 3; i++) out.push(rod([-1.2 + i * 0.07, 1.05, 0.3], [-1.3 + i * 0.13, 0.95, 0.7], 0.04, 0.04, "paper", 6));
  return out;
};

/** Dairy: a stone cheese house, shelves of big yellow cheese wheels, milk churns. */
const fromagerie: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 605)];
  out.push(...stoneBlock(-1.35, 0.25, -1.35, -0.45, 0.62), ...tileRoof(-0.55, -0.9, 0.62, 1.75, 1.05, 0.55, 5, 23), box("dark", 0.34, 0.04, 0.42, -0.55, -0.43, 0));
  // milk churns
  for (const [x, y] of [[0.6, -1.05], [0.98, -0.95], [0.75, -0.65]]) out.push({ shape: "lathe", sides: 9, role: "tin", pos: [x, y, 0], profile: [[0.16, 0], [0.17, 0.3], [0.08, 0.4], [0.08, 0.48], [0.11, 0.5], [0, 0.5]] });
  // the giant cut wheel on the table: the sign of the trade
  out.push(box("wood", 0.9, 0.8, 0.08, -0.75, 0.45, 0.3));
  for (const x of [-1.1, -0.4]) for (const y of [0.15, 0.75]) out.push(post(x, y, 0.3, 0.045));
  out.push(cyl("cheeseRind", 0.37, 0.22, -0.75, 0.45, 0.38, 14), cyl("cheese", 0.35, 0.02, -0.75, 0.45, 0.6, 14));
  out.push({ shape: "hull", role: "dark", pos: [-0.75, 0.45, 0.621], planes: [[-1, 0.3, 0, 0], [0.3, -1, 0, 0], [1, 1, 0, 0.3], [0, 0, 1, 0.006], [0, 0, -1, 0]] });
  for (let i = 0; i < 4; i++) out.push(cyl("cheeseDark", 0.035, 0.008, -0.95 + rng() * 0.25, 0.3 + rng() * 0.3, 0.62, 6));
  // the cheese wheels: the output
  out.push(...stock(fill, 0.1, 0.0, 3, 3, 0.46, 0.44, 3, 0.14, (x, y, z) => [cyl("cheeseRind", 0.2, 0.11, x, y, z, 10), cyl("cheese", 0.18, 0.015, x, y, z + 0.11, 10)]));
  out.push(sack("linen", -1.15, 1.15, 0.12, 0.18, rng), box("salt", 0.18, 0.18, 0.04, -0.8, 1.15, 0));
  return out;
};

/** Orchard: four round fruit trees in two rows, a low fence, baskets and a ladder; fruit grows with fill. */
const verger: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.42, 1, 1, 606)];
  [[-0.75, -0.75], [0.6, -0.75], [-0.75, 0.5], [0.6, 0.5]].forEach(([x, y], i) => {
    out.push(cyl("grass", 0.55, 0.02, x, y, 0.01, 12), rod([x, y, 0], [x, y, 0.55], 0.09, 0.06, "log", 6));
    out.push({ shape: "blob", role: "foliage", pos: [x, y, 0.85], scale: [0.52, 0.52, 0.42], detail: 1, jitter: 0.12, seed: 30 + i });
    const n = 3 + Math.round(fill * 9);
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + i, d = 0.12 + (k % 3) * 0.14;
      out.push(rock(i % 2 ? "fruitRed" : "fruitOrange", x + Math.cos(a) * d, y + Math.sin(a) * d, 1.27 - d * 0.55, 0.075, 0.075, 0.075, rng, 0.02, 0));
    }
  });
  for (let i = 0; i < 9; i++) out.push(post(-1.36 + i * 0.34, 1.38, 0.28, 0.03, "polePale", 5));
  out.push(rod([-1.38, 1.38, 0.2], [1.38, 1.38, 0.2], 0.022, 0.022, "polePale", 5));
  out.push(...stock(fill, -0.7, 1.08, 3, 1, 0.42, 0, 1, 0, (x, y) => [cyl("wicker", 0.14, 0.18, x, y, 0, 10, 0.18), ...[0, 1, 2, 3, 4].map((k) => rock(k % 2 ? "fruitRed" : "fruitOrange", x + Math.cos(k * 1.3) * 0.09, y + Math.sin(k * 1.3) * 0.09, 0.21, 0.065, 0.065, 0.065, rng, 0.02, 0))]));
  return out;
};

/** Preserve works: huge glazed stoneware jars with cork lids, a steaming cauldron, a basket of fruit. */
const conserverie: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 607)];
  out.push(...jar(-0.85, -0.75, 0, 0.45), ...jar(0.05, -0.95, 0, 0.34, "glazeBlue"), ...jar(0.75, -0.85, 0, 0.38));
  // the cauldron on its hearth
  out.push(...[0, 1, 2, 3, 4, 5, 6].map((i) => rock("stone", -0.75 + Math.cos(i * 0.9) * 0.42, 0.35 + Math.sin(i * 0.9) * 0.42, 0.07, 0.14, 0.13, 0.1, rng, 0.2, 0)));
  out.push(box("ember", 0.34, 0.34, 0.05, -0.75, 0.35, 0.03), { shape: "lathe", sides: 12, role: "copper", pos: [-0.75, 0.35, 0.14], profile: [[0.24, 0], [0.4, 0.16], [0.4, 0.38], [0.44, 0.42], [0, 0.42]] });
  out.push(cyl("jam", 0.35, 0.02, -0.75, 0.35, 0.56, 12), rod([-0.7, 0.3, 0.55], [-0.35, -0.05, 1.0], 0.03, 0.03, "polePale", 5), ...smoke(-0.85, 0.3, 0.8, 3, rng, 0.11));
  out.push(cyl("wicker", 0.26, 0.2, -0.8, 1.1, 0, 10, 0.32), ...Array.from({ length: 9 }, (_, i) => rock(i % 2 ? "fruitRed" : "fruitOrange", -0.8 + Math.cos(i * 2.4) * 0.17 * (i % 3) / 1.5, 1.1 + Math.sin(i * 2.4) * 0.14, 0.25, 0.08, 0.08, 0.08, rng, 0.03, 0)));
  // sealed pots: the output
  out.push(...stock(fill, 0.1, 0.0, 4, 4, 0.34, 0.34, 1, 0, (x, y, z, i) => jar(x, y, z, 0.14, i % 4 === 3 ? "glazeBlue" : "glaze")));
  return out;
};

export const CARAVANS: Record<string, AgePiece> = { poulieur, boussolier, caisserie, cartographe, fromagerie, verger, conserverie_gres: conserverie };
