/**
 * Research, age 3: "Le scriptorium". Pale limestone under steep blue slates: a cloister about a garden with its well,
 * writing halls with tall windows, the library like a chapel with its bell, the round tower of the alchemist, the scroll
 * loft on its arches, copy desks under an awning, raised beds of herbs.
 */
import { archN, beam, box, bush, cyl, flat, gableWall, hallModel, type HallStyle, type Model, moved, type Primitive, rock, rod, type Rng, roofY, sheet, slabOf, spun, starN, turned, vial } from "./researchTools.ts";

const Q = Math.PI / 2;
const SLATES = { tiles: ["slate", "slateB", "slateC", "slateB"], line: "slateD", ridge: "slateD", board: "oakD" };
/** Dressed stones up a corner. */
const quoins = (x: number, y: number, z: number, h: number): Primitive[] => Array.from({ length: Math.floor(h / 0.17) }, (_, i) => box(i % 2 ? "limeB" : "lime", i % 2 ? 0.18 : 0.25, i % 2 ? 0.25 : 0.18, 0.15, x, y, z + i * 0.17));
/** A few darker and lighter stones on a wall along N. */
const stones = (x0: number, x1: number, y: number, z0: number, z1: number, n: number): Primitive[] => Array.from({ length: n }, (_, i) => box(["limeC", "lime", "limeC"][i % 3], 0.17, 0.02, 0.075, x0 + 0.12 + (((i * 0.618) % 1) * (x1 - x0 - 0.24)), y, z0 + ((i * 0.381) % 1) * (z1 - z0)));
/** A tall pointed window, lit, its tracery. */
const tall = (x: number, y: number, w: number, z: number, h: number, lit = "lit"): Primitive[] => [...archN(x, y, w, z, h, "lime", lit, true), box("glassN", 0.022, 0.03, h * 0.9, x, y - 0.035, z), ...[0.25, 0.5, 0.72].map((k) => box("glassN", w * 0.96, 0.03, 0.016, x, y - 0.035, z + h * k)), box("limeB", w + 0.14, 0.09, 0.045, x, y - 0.03, z - 0.045)];
const buttress = (x: number, y: number, h: number): Primitive[] => [box("limeB", 0.18, 0.24, h * 0.62, x, y - 0.1, 0), box("limeB", 0.16, 0.14, h * 0.86, x, y - 0.06, 0), box("lime", 0.2, 0.26, 0.045, x, y - 0.1, h * 0.62, 0, 0.35), box("lime", 0.18, 0.16, 0.045, x, y - 0.06, h * 0.86, 0, 0.35)];

const HALL: HallStyle = {
  roof: { half: 1.12, z: 1.62, rise: 1.3, eave: 0.14, ...SLATES, courses: 8, thick: 0.07 },
  body: (x0, x1, y0, y1) => [box("limeB", x1 - x0, y1 - y0, 1.5, (x0 + x1) / 2, (y0 + y1) / 2, 0)],
  wall: (x0, x1, door, gable) => {
    const y = -1.12, r = HALL.roof, out: Primitive[] = [box("limeD", x1 - x0, 0.09, 0.16, (x0 + x1) / 2, y, 0), box("lime", x1 - x0, 0.08, 0.05, (x0 + x1) / 2, y, 0.42), box("lime", x1 - x0, 0.1, 0.08, (x0 + x1) / 2, y, 1.42), ...stones(x0, x1, y - 0.005, 0.2, 1.3, 9)];
    if (x0 > -1.2) out.push(...quoins(-1.08, y + 0.05, 0.16, 1.3));
    for (const x of [-0.38, 0.38]) out.push(...buttress(x, y, 1.42));
    for (const x of door ? [-0.75, 0.75] : [-0.75, 0, 0.75]) out.push(...tall(x, y, 0.36, 0.5, 0.86));
    if (door) out.push(...archN(0, y - 0.02, 0.44, 0, 0.92, "lime", "oak", true, 0.05), box("indigo", 0.5, 0.06, 0.1, 0, y - 0.06, 1.05), ...[-0.14, 0, 0.14].map((x) => box("gold", 0.05, 0.065, 0.05, x, y - 0.062, 1.075, 0, 0, Q / 2)), ...[0.2, 0.5].map((z) => box("iron", 0.4, 0.03, 0.03, 0, y - 0.065, z)), box("limeC", 0.66, 0.24, 0.06, 0, y - 0.14, 0));
    if (gable) out.push(gableWall("limeB", 1.12, r.z, r.rise, y, 0.12), box("lime", 2.24, 0.07, 0.06, 0, y - 0.01, r.z), rod([0, y - 0.01, r.z + 0.5], [0, y - 0.05, r.z + 0.5], 0.33, 0.33, "lime", 18), rod([0, y - 0.03, r.z + 0.5], [0, y - 0.065, r.z + 0.5], 0.26, 0.26, "indigo", 18), ...starN(0, y - 0.075, r.z + 0.5, 0.24), rod([0, y - 0.06, r.z + 0.5], [0, y - 0.09, r.z + 0.5], 0.07, 0.07, "glow", 10), cyl("gold", 0.035, 0.24, 0, -1.22, r.z + r.rise, 6, 0.01), rock("gold", 0, -1.22, r.z + r.rise + 0.07, 0.06, 0.06, 0.06, () => 0.5, 0, 0));
    // a dormer in the long slopes
    else {
      const d: Primitive[] = [box("plaster", 0.42, 0.7, 0.42, 0, y + 0.5, r.z + 0.05), box("oak", 0.46, 0.04, 0.05, 0, y + 0.15, r.z + 0.44), ...[-0.2, 0.2].map((x) => box("oak", 0.05, 0.04, 0.42, x, y + 0.15, r.z + 0.05)), box("lit", 0.26, 0.04, 0.28, 0, y + 0.145, r.z + 0.12), box("oak", 0.025, 0.05, 0.28, 0, y + 0.143, r.z + 0.12), gableWall("plaster", 0.22, r.z + 0.47, 0.24, y + 0.15, 0.1)];
      d.push(...moved(roofY({ half: 0.22, z: r.z + 0.47, rise: 0.26, eave: 0.07, ...SLATES, courses: 3, thick: 0.045 }, y + 0.1, y + 0.98, true, false), 0, 0));
      out.push(...[-0.8, 0.8].flatMap((x) => moved(d, x, 0)));
    }
    return out;
  },
  crown: (part) => part === "Turn" || part === "Fork" ? [box("limeB", 0.4, 0.4, 0.3, 0, 0, 2.78), box("oak", 0.46, 0.46, 0.04, 0, 0, 3.06), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("oak", 0.05, 0.05, 0.28, a * 0.17, b * 0.17, 3.1))), ...spun([[0.34, 3.36], [0.02, 3.95]], 4, () => "slateC", 0, 0, Math.PI / 4), rock("gold", 0, 0, 3.98, 0.055, 0.055, 0.06, () => 0.5, 0, 0)]
    : part === "Line" ? [box("limeC", 0.3, 0.3, 0.55, 0, 0.8, 2.7), box("lime", 0.36, 0.36, 0.06, 0, 0.8, 3.25), ...[-0.07, 0.07].map((d) => cyl("copper", 0.045, 0.14, d, 0.8, 3.31, 7))] : [],
};

/** The garden of the cloister: four lawns in low hedges, gravel ways, a well under an iron arch. */
function garth(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("gravel", 5, 5, 0.012, 0, 0, 0), ...Array.from({ length: 40 }, () => flat("gravelB", 0.04 + rng() * 0.07, 0.012, 0.003, 6, rng() * 4.7 - 2.35, rng() * 4.7 - 2.35))];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cut = (g: number): [number, number][] => [[a * (0.42 - g), b * (0.95 - g * 0.6)], [a * (0.42 - g), b * (2.24 + g)], [a * (2.24 + g), b * (2.24 + g)], [a * (2.24 + g), b * (0.42 - g)], [a * (0.95 - g * 0.6), b * (0.42 - g)]];
    out.push(slabOf("limeC", cut(0.07), 0, 0.05), slabOf("hedge", cut(0), 0, 0.24), slabOf("hedgeB", cut(-0.03), 0.2, 0.27), slabOf("leafC", cut(-0.17), 0.05, 0.275));
    // flowers in rows, a clipped tree
    out.push(...bush(a * 1.72, b * 1.72, 0.2, 0.02, rng), cyl("oak", 0.05, 0.5, a * 1.45, b * 1.45, 0.2, 7), rock("leaf", a * 1.45, b * 1.45, 0.92, 0.36, 0.36, 0.34, rng, 0.1, 1), rock("leafC", a * 1.4 - 0.1, b * 1.4 - 0.1, 1.08, 0.2, 0.2, 0.18, rng, 0.1, 1));
    for (let i = 0; i < 6; i++) for (const t of [0, 1]) {
      const u = 0.85 + i * 0.22, w = 2.0, [x, y] = t ? [a * u, b * w] : [a * w, b * u];
      if (u > 0.9) out.push(rock(["lav", "rose", "lavB", "ivory"][(i + t) % 4], x, y, 0.33, 0.065, 0.065, 0.06, rng, 0.1, 0));
    }
  }
  // the well
  out.push(flat("limeC", 0.62, 0.012, 0.05, 8, 0, 0, Q / 4), ...spun([[0.42, 0.05], [0.42, 0.4]], 8, (i) => i % 2 ? "lime" : "limeB", 0, 0, Q / 4), cyl("lime", 0.47, 0.06, 0, 0, 0.4, 8), cyl("water", 0.34, 0.01, 0, 0, 0.458, 12), ...[-1, 1].map((s) => rod([s * 0.4, 0, 0.45], [s * 0.36, 0, 1.0], 0.026, 0.026, "iron", 5)), ...[-1, 1].map((s) => rod([s * 0.36, 0, 1.0], [0, 0, 1.24], 0.026, 0.026, "iron", 5)), rod([0, 0, 1.22], [0, 0, 0.72], 0.01, 0.01, "rope", 4), cyl("oak", 0.07, 0.13, 0, 0, 0.6, 8, 0.09), rock("gold", 0, 0, 1.3, 0.06, 0.06, 0.07, rng, 0, 0));
  return out;
}

/** One bay of the cloister: two pointed arches on small columns on each side, a slate roof of its own. */
function arcade(turn: boolean): Primitive[] {
  const roof = { half: 0.4, z: 1.0, rise: 0.36, eave: 0.07, ...SLATES, board: "limeC", courses: 3, thick: 0.04 }, floor = [box("limeC", 0.98, 1, 0.05, 0, 0, 0), ...[-0.25, 0.25].flatMap((x) => [-0.25, 0.25].map((y) => box(x * y > 0 ? "limeB" : "lime", 0.4, 0.42, 0.012, x, y, 0.05)))];
  /** A side along y at x = s * 0.38, from y0 to y1. */
  const side = (s: number): Primitive[] => {
    const own: Primitive[] = [box("limeC", 0.12, 1, 0.16, s * 0.38, 0, 0), box("limeB", 0.12, 1, 0.19, s * 0.38, 0, 0.82), box("lime", 0.17, 1, 0.045, s * 0.38, 0, 0.98)];
    for (const y of [-0.5, 0, 0.5]) {
      own.push(cyl("lime", 0.045, 0.5, s * 0.38, y, 0.16, 7), box("lime", 0.13, 0.13, 0.05, s * 0.38, y, 0.62));
      // the arch, stepped up to a point
      for (const [d, w] of [[0.66, 0.2], [0.72, 0.13], [0.77, 0.07]]) own.push(box("limeB", 0.11, w * 1.5, 0.06, s * 0.38, y, d));
    }
    return own;
  };
  if (!turn) return [...floor, ...roofY(roof, -0.5, 0.5, false, false), ...side(-1), ...side(1)];
  const corner = [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]].flatMap(([x, y]) => [box("limeB", 0.2, 0.2, 1.0, x, y, 0), box("lime", 0.24, 0.24, 0.05, x, y, 0.64)]);
  const wall = [box("limeB", 0.76, 0.1, 0.2, 0, -0.38, 0.81), box("limeC", 0.76, 0.1, 0.16, 0, -0.38, 0), cyl("lime", 0.045, 0.5, 0, -0.38, 0.16, 7), box("lime", 0.8, 0.14, 0.045, 0, -0.38, 0.98)];
  return [...floor, ...corner, ...wall, ...turned(wall, 3 * Q), ...roofY(roof, -0.46, 0.5, true, false), gableWall("limeB", 0.4, 1.0, 0.36, -0.42), box("indigo", 0.16, 0.03, 0.16, 0, -0.44, 1.05), ...turned([...roofY(roof, -0.5, 0.46, false, true), ...turned([gableWall("limeB", 0.4, 1.0, 0.36, -0.42), box("indigo", 0.16, 0.03, 0.16, 0, -0.44, 1.05)], 2 * Q)], Q)];
}

/** The library: a tall nave under an indigo roof, a round end at the back, a bell in its turret over the door. */
function library(rng: Rng): Primitive[] {
  const h = 2.05, half = 0.98, y0 = -1.55, y1 = 0.95, out: Primitive[] = [box("limeC", 2.5, 3.3, 0.07, 0, -0.18, 0), box("limeB", half * 2, y1 - y0, h, 0, (y0 + y1) / 2, 0), box("limeD", half * 2 + 0.1, y1 - y0 + 0.1, 0.18, 0, (y0 + y1) / 2, 0), box("lime", half * 2 + 0.1, y1 - y0 + 0.08, 0.1, 0, (y0 + y1) / 2, h - 0.1)];
  const roof = { half, z: h + 0.1, rise: 1.25, eave: 0.12, tiles: ["indigo", "indigoD", "indigo", "indigoB"], line: "indigoD", ridge: "gold", board: "limeC", courses: 9, thick: 0.08 };
  out.push(...roofY(roof, y0 - 0.1, y1 + 0.05, true, true), gableWall("limeB", half, h, 1.25, y0, 0.12), gableWall("limeB", half, h, 1.25, y1 - 0.1, 0.1));
  // the round end
  out.push(...spun([[0.86, 0], [0.86, 1.62]], 14, (i) => i % 2 ? "limeB" : "limeB^0.25", 0, y1, 0), ...spun([[0.9, 0], [0.9, 0.18]], 14, () => "limeD", 0, y1, 0), ...spun([[0.92, 1.5], [0.92, 1.62]], 14, () => "lime", 0, y1, 0), ...spun([[0.98, 1.6], [0.6, 2.05], [0.02, 2.5]], 14, (i, k) => (i + k) % 2 ? "indigo" : "indigoB", 0, y1, 0));
  for (const a of [0.35, 1.05, 1.57, 2.09, 2.79]) out.push(...moved(turned(tall(0, -0.86, 0.26, 0.55, 0.85), a + Q), 0, y1));
  for (const s of [-1, 1]) {
    const side: Primitive[] = [];
    for (const x of [-1.05, -0.3, 0.45]) side.push(...tall(x * s, -half, 0.32, 0.5, 1.2));
    for (const x of [-1.42, -0.68, 0.08, 0.82]) side.push(...buttress(x * s, -half, 1.9), cyl("lime", 0.07, 0.28, x * s, -half - 0.08, 1.62, 4, 0.01));
    side.push(...stones(-1.4, 0.8, -half - 0.004, 0.25, 1.8, 7));
    out.push(...turned(side, s * Q));
  }
  // the front: a deep door, a rose window
  for (const s of [-1, 1]) out.push(...quoins(s * (half - 0.03), y0 + 0.03, 0.18, h - 0.3));
  out.push(...archN(0, y0 - 0.05, 0.66, 0, 1.08, "lime", "limeC", true, 0.06), ...archN(0, y0 - 0.09, 0.5, 0, 0.94, "limeB", "oak", true, 0.06), box("iron", 0.02, 0.04, 0.8, 0, y0 - 0.15, 0), ...[-0.12, 0.12].map((x) => rock("gold", x, y0 - 0.16, 0.42, 0.03, 0.03, 0.03, rng, 0, 0)));
  out.push(rod([0, y0, 1.72], [0, y0 - 0.06, 1.72], 0.42, 0.42, "lime", 20), rod([0, y0, 1.72], [0, y0 - 0.075, 1.72], 0.34, 0.34, "lit", 20), ...[0, 1, 2, 3].map((i) => beam("indigoD", [Math.cos(i * Q / 2) * -0.33, y0 - 0.085, 1.72 - Math.sin(i * Q / 2) * 0.33], [Math.cos(i * Q / 2) * 0.33, y0 - 0.085, 1.72 + Math.sin(i * Q / 2) * 0.33], 0.026)), rod([0, y0 - 0.07, 1.72], [0, y0 - 0.1, 1.72], 0.11, 0.11, "indigo", 12), box("limeC", 1.0, 0.34, 0.07, 0, y0 - 0.2, 0.0));
  // the bell turret, astride the ridge
  const t = -1.12, z = h + 1.02;
  out.push(box("limeB", 0.56, 0.56, 0.5, 0, t, z), box("lime", 0.64, 0.64, 0.05, 0, t, z + 0.46), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box("limeB", 0.1, 0.1, 0.5, a * 0.22, t + b * 0.22, z + 0.5))), cyl("gold", 0.17, 0.22, 0, t, z + 0.62, 10, 0.08), rock("goldD", 0, t, z + 0.6, 0.04, 0.04, 0.04, rng, 0, 0), box("lime", 0.64, 0.64, 0.06, 0, t, z + 1.0), ...spun([[0.46, z + 1.05], [0.2, z + 1.4], [0.02, z + 1.95]], 4, (i, k) => (i + k) % 2 ? "indigo" : "indigoB", 0, t, Q / 2), rock("gold", 0, t, z + 1.98, 0.065, 0.065, 0.07, rng, 0, 1), cyl("gold", 0.018, 0.2, 0, t, z + 2.0, 5));
  return out;
}

/** The alchemist's round tower: lit windows the colour of metal, a stair that winds, copper pipes, a pointed roof. */
function alchemy(rng: Rng): Primitive[] {
  const n = 14, r = 0.94, out: Primitive[] = [flat("limeC", 1.38, 0, 0.05, 18), flat("limeB", 1.2, 0.05, 0.01, 18)];
  out.push(...spun([[r + 0.08, 0.05], [r + 0.02, 0.4], [r, 1.0], [r, 2.05]], n, (i, k) => (i * 5 + k * 3) % 4 === 0 ? "limeC" : (i + k) % 3 ? "limeB" : "lime"), ...spun([[r + 0.1, 1.98], [r + 0.13, 2.1]], n, () => "lime"), ...spun([[r + 0.05, 1.08], [r + 0.05, 1.16]], n, () => "lime"));
  out.push(...spun([[r + 0.24, 2.08], [0.72, 2.55], [0.34, 3.2], [0.02, 3.85]], n, (i, k) => (i + k) % 2 ? "slate" : "slateC"), ...spun([[r + 0.24, 2.05], [r + 0.245, 2.1]], n, () => "oakD"), rock("gold", 0, 0, 3.88, 0.07, 0.07, 0.07, rng, 0, 1), rod([0, 0, 3.9], [0, 0, 4.15], 0.016, 0.016, "gold", 5));
  // windows that glow
  for (const [a, z, c] of [[-0.5, 1.28, "metal"], [0.9, 1.3, "glow"], [2.2, 1.28, "metal"], [-1.9, 1.32, "glow"], [3.3, 1.3, "metal"], [-1.2, 0.42, "glow"], [2.9, 0.4, "metal"]] as [number, number, string][]) out.push(...turned(tall(0, -r + 0.01, 0.3, z, 0.56, c), a));
  // the door
  out.push(...archN(0, -r - 0.06, 0.44, 0.05, 0.84, "lime", "oakB", false, 0.06), box("indigo", 0.4, 0.05, 0.2, 0, -r - 0.05, 1.0), ...starN(0, -r - 0.085, 1.1, 0.075), box("limeC", 0.6, 0.3, 0.06, 0, -r - 0.24, 0.03));
  // the great alembic in copper, against the wall
  const x = -1.0, y = -0.62;
  out.push(...spun([[0.24, 0.05], [0.26, 0.24]], 10, (i) => i % 2 ? "limeD" : "limeC", x, y), cyl("ember", 0.2, 0.01, x, y, 0.24, 10), ...spun([[0.16, 0.26], [0.27, 0.42], [0.25, 0.6], [0.09, 0.78], [0.08, 0.96], [0.16, 1.06], [0.02, 1.18]], 12, (i, k) => (i + k) % 3 ? "copper" : "copperB", x, y), rod([x, y, 1.08], [x + 0.5, y - 0.36, 0.8], 0.04, 0.03, "copper", 7), rod([x + 0.5, y - 0.36, 0.8], [x + 0.52, y - 0.36, 0.34], 0.03, 0.03, "copper", 7), cyl("metal", 0.11, 0.2, x + 0.52, y - 0.36, 0.05, 9, 0.08), cyl("ivory", 0.05, 0.08, x + 0.52, y - 0.36, 0.25, 7));
  // the flue, up the side
  out.push(rod([0.92, 0.55, 0.05], [0.92, 0.55, 2.2], 0.13, 0.11, "limeC", 8), rod([0.92, 0.55, 2.2], [0.92, 0.55, 3.0], 0.11, 0.1, "copper", 8), cyl("copperB", 0.16, 0.06, 0.92, 0.55, 2.98, 9), ...[-0.02, 0.1].map((d, i) => rock("ivory", 0.92 + d, 0.55 + d, 3.2 + i * 0.2, 0.11 + i * 0.04, 0.11 + i * 0.04, 0.09, rng, 0.2, 0)));
  for (let i = 0; i < 3; i++) out.push(...vial("metal", 0.75 + i * 0.17, -0.86 + i * 0.14, 0.05, 1.6));
  return out;
}

/** The scroll loft: open arches below, a timbered room above that shows its scrolls in pigeonholes. */
function loft(): Primitive[] {
  const out: Primitive[] = [box("limeC", 1.8, 1.8, 0.05, 0, 0, 0), box("dark", 1.3, 1.3, 0.7, 0, 0, 0.05), box("oak", 1.74, 1.74, 0.1, 0, 0, 0.96), box("plaster", 1.6, 1.6, 0.92, 0, 0, 1.06), box("oakD", 1.7, 1.7, 0.08, 0, 0, 1.94)];
  for (let s = 0; s < 4; s++) {
    const y = -0.72, w = -0.8, one: Primitive[] = [box("limeB", 0.2, 0.2, 0.92, -0.68, y + 0.04, 0.05), box("lime", 0.24, 0.24, 0.05, -0.68, y + 0.04, 0.6), box("limeB", 1.4, 0.14, 0.2, 0, y + 0.02, 0.78), ...archN(0, y - 0.03, 0.96, 0.05, 0.84, "lime", "dark", false, 0.03)];
    // jars and rolls under the arch, the wall of pigeonholes above
    one.push(...[-0.28, 0, 0.28].map((x, i) => cyl(["ochre", "sap", "metal"][(i + s) % 3], 0.1, 0.22, x, y - 0.1, 0.05, 9, 0.07)));
    one.push(box("oakD", 1.12, 0.05, 0.66, 0, w, 1.18));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) one.push(rod([-0.44 + i * 0.22, w - 0.01, 1.3 + j * 0.21], [-0.44 + i * 0.22, w - 0.055, 1.3 + j * 0.21], 0.08, 0.08, (i * 2 + j + s) % 7 === 3 ? "oakB" : "ivory", 9), rod([-0.44 + i * 0.22, w - 0.04, 1.3 + j * 0.21], [-0.44 + i * 0.22, w - 0.065, 1.3 + j * 0.21], 0.03, 0.03, (i + j) % 4 ? "limeC" : "indigo", 7));
    for (const x of [-0.76, -0.6, 0.6, 0.76]) one.push(box("oak", 0.075, 0.06, 0.92, x, w, 1.04));
    out.push(...turned(one, s * Q));
  }
  out.push(...spun([[1.32, 2.0], [0.96, 2.3], [0.42, 2.95], [0.02, 3.5]], 4, (i, k) => (i + k) % 2 ? "slate" : "slateB", 0, 0, Q / 2), ...spun([[1.33, 1.97], [1.33, 2.02]], 4, () => "oakD", 0, 0, Q / 2), rock("gold", 0, 0, 3.52, 0.07, 0.07, 0.08, () => 0.5, 0, 1));
  return out;
}

/** The copy desks: two slanted desks with pages and inks, under a striped awning. */
function desks(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("limeC", 1.84, 1.84, 0.03, 0, 0, 0), ...Array.from({ length: 16 }, (_, i) => box(["limeB", "lime", "limeC"][(i * 2 + (i >> 2)) % 3], 0.42, 0.42, 0.012, -0.66 + (i % 4) * 0.44, -0.66 + (i >> 2) * 0.44, 0.03))];
  for (const [x, y] of [[-0.42, -0.3], [0.44, -0.3]]) {
    out.push(box("oak", 0.56, 0.4, 0.4, x, y, 0.04), box("oakB", 0.68, 0.48, 0.05, x, y, 0.5, 0, 0.32), box("ivory", 0.44, 0.3, 0.02, x - 0.03, y - 0.02, 0.555, 0, 0.32), box("indigo", 0.09, 0.09, 0.02, x - 0.16, y + 0.06, 0.585, 0, 0.32), ...[0, 1, 2].map((i) => box("soot", 0.2, 0.016, 0.012, x + 0.04, y + 0.06 - i * 0.07, 0.59 - i * 0.022, 0, 0.32)), box("oakD", 0.3, 0.26, 0.05, x, y + 0.46, 0.24), ...[-0.1, 0.1].map((d) => box("oakD", 0.05, 0.2, 0.22, x + d, y + 0.46, 0.04)));
    out.push(...vial(x < 0 ? "ochre" : "sap", x + 0.27, y + 0.12, 0.6, 0.9), rod([x + 0.2, y + 0.1, 0.6], [x + 0.3, y + 0.0, 0.84], 0.008, 0.024, "bone", 4));
  }
  // a chest of books behind
  out.push(box("oak", 1.2, 0.26, 0.3, 0, 0.72, 0.04), ...["bookR", "indigo", "bookB", "ivory", "bookR", "gold", "indigoB"].map((c, i) => box(c, 0.1, 0.2, 0.2 + (i % 3) * 0.03, -0.45 + i * 0.15, 0.72, 0.34)));
  for (const s of [-1, 1]) out.push(box("oakD", 0.07, 0.07, 1.16, s * 0.84, -0.6, 0), box("oakD", 0.07, 0.07, 1.42, s * 0.84, 0.62, 0));
  for (let i = 0; i < 8; i++) {
    const a = -0.92 + i * 0.23, s = sheet(i % 2 ? "ivory" : "indigo", [[a, -0.84, 1.1], [a + 0.23, -0.84, 1.1], [a + 0.23, 0.72, 1.46], [a, 0.72, 1.46]], 0.03), f = sheet(i % 2 ? "ivory" : "indigo", [[a, -0.845, 0.98], [a + 0.23, -0.845, 0.98], [a + 0.23, -0.84, 1.12], [a, -0.84, 1.12]], 0.02);
    if (s) out.push(s);
    if (f) out.push(f);
  }
  void rng;
  return out;
}

/** Herbs in raised beds, a rose on an arch. */
function herbs(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("gravel", 1.86, 1.86, 0.02, 0, 0, 0)];
  const one = (x: number, y: number, w: number, d: number, g: string, f?: string) => {
    out.push(box("limeC", w + 0.1, d + 0.1, 0.2, x, y, 0), box("lime", w + 0.13, d + 0.13, 0.03, x, y, 0.2), box("soil", w, d, 0.02, x, y, 0.22));
    for (let i = 0; i < Math.round(w / 0.19); i++) for (let j = 0; j < Math.round(d / 0.19); j++) {
      const px = x - w / 2 + 0.1 + i * 0.19, py = y - d / 2 + 0.1 + j * 0.19;
      out.push(rock(g, px, py, 0.29, 0.09, 0.09, 0.1, rng, 0.2, 0));
      if (f && (i + j) % 2) out.push(rock(f, px, py, 0.41, 0.045, 0.045, 0.06, rng, 0.1, 0));
    }
  };
  one(-0.52, 0.48, 0.66, 0.68, "leafB", "lav"), one(0.52, 0.48, 0.66, 0.68, "leafC", "yellow"), one(-0.52, -0.52, 0.66, 0.6, "leaf"), one(0.52, -0.52, 0.66, 0.6, "leafB", "rose");
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI, x = Math.cos(a) * 0.4, z = 0.72 + Math.sin(a) * 0.42;
    out.push(rock(i % 2 ? "leaf" : "leafB", x, 0, z, 0.1, 0.13, 0.1, rng, 0.25, 0));
    if (i % 2) out.push(rock("rose", x * 1.05, -0.12, z + 0.03, 0.05, 0.05, 0.05, rng, 0.1, 0));
  }
  return [...out, ...[-1, 1].flatMap((s) => [-0.1, 0.1].map((y) => box("oak", 0.045, 0.045, 0.74, s * 0.4, y, 0)))];
}

/** A stone scholar monk on his plinth, all one stone: straight folded robe, pointed cowl, an open indigo book on his chest. */
const robe = (z0: number, z1: number): Primitive[] => {
  const at = (i: number, r: number, z: number): [number, number, number] => [Math.cos(i * Math.PI / 6 - Math.PI / 2) * r * (i % 2 ? 0.8 : 1), Math.sin(i * Math.PI / 6 - Math.PI / 2) * r * (i % 2 ? 0.8 : 1), z];
  return Array.from({ length: 12 }, (_, i) => sheet("lime", [at(i, 0.205, z0), at(i + 1, 0.205, z0), at(i + 1, 0.16, z1), at(i, 0.16, z1)], 0.02)).filter((p): p is Primitive => !!p);
};
const saint = (): Primitive[] => [box("limeC", 0.5, 0.5, 0.12, 0, 0, 0), box("limeB", 0.36, 0.36, 0.34, 0, 0, 0.12), box("lime", 0.44, 0.44, 0.05, 0, 0, 0.46),
  box("gold", 0.24, 0.02, 0.1, 0, -0.19, 0.25), ...robe(0.51, 0.82),
  // broad sloping shoulders running into the pointed cowl, open in front on its shadow
  ...spun([[0.162, 0.81], [0.19, 0.86], [0.125, 0.98]], 12, () => "lime"), ...spun([[0.125, 0.98], [0.128, 1.09], [0.092, 1.19]], 12, () => "lime", 0, 0, -Math.PI / 6, 0, 8),
  ...spun([[0.092, 1.19], [0.0, 1.31]], 12, () => "lime", 0, 0, -Math.PI / 6), cyl("limeD", 0.078, 0.2, 0, -0.012, 0.98, 12, 0.07),
  // wide sleeves meeting under the open book
  ...[-1, 1].flatMap((s) => [rod([s * 0.15, 0, 0.9], [s * 0.17, -0.09, 0.71], 0.05, 0.062, "lime", 8), rod([s * 0.17, -0.09, 0.71], [s * 0.03, -0.2, 0.71], 0.062, 0.05, "lime", 8),
    box("indigo", 0.16, 0.03, 0.2, s * 0.078, -0.265, 0.75, s * 0.15, -0.55), box("ivory", 0.12, 0.025, 0.155, s * 0.072, -0.284, 0.775, s * 0.15, -0.55)])];
const lamp = (): Primitive[] => [cyl("limeC", 0.13, 0.1, 0, 0, 0, 8), rod([0, 0, 0], [0, 0, 1.2], 0.03, 0.026, "iron", 6), rod([0, 0, 1.14], [0, -0.22, 1.2], 0.02, 0.02, "iron", 5), box("iron", 0.15, 0.15, 0.025, 0, -0.22, 1.16), box("glow", 0.12, 0.12, 0.16, 0, -0.22, 0.99), box("iron", 0.15, 0.15, 0.025, 0, -0.22, 0.97), cyl("gold", 0.04, 0.06, 0, -0.22, 1.185, 6, 0), box("indigo", 0.02, 0.2, 0.34, 0, 0.12, 0.76), box("gold", 0.025, 0.2, 0.03, 0, 0.12, 0.74)];
const seat = (rng: Rng): Primitive[] => [box("lime", 0.8, 0.24, 0.06, 0, 0.12, 0.2), ...[-0.3, 0.3].map((x) => box("limeC", 0.12, 0.2, 0.2, x, 0.12, 0)), box("bookR", 0.14, 0.18, 0.045, 0.1, 0.12, 0.26, 0.3), box("indigo", 0.13, 0.17, 0.04, 0.12, 0.12, 0.305, -0.2), ...bush(-0.32, 0.38, 0, 0.13, rng, ["hedge", "hedgeB"])];

/** The lectern that says what the next age asks for: a great open book on a stone foot. */
const sign = (): Primitive[] => [box("limeC", 0.6, 0.5, 0.1, 0, 0, 0), box("limeB", 0.3, 0.26, 0.5, 0, 0.02, 0.1), box("lime", 0.4, 0.34, 0.05, 0, 0.02, 0.58), ...[-1, 1].map((s) => box("indigo", 0.31, 0.42, 0.03, s * 0.155, -0.02, 0.7, 0, 0.45, s * 0.1)), ...[-1, 1].map((s) => box("ivory", 0.28, 0.38, 0.045, s * 0.145, -0.03, 0.72, 0, 0.45, s * 0.1)), ...[0, 1, 2].flatMap((i) => [-0.14, 0.14].map((x) => box(i ? "soot" : "ochre", 0.18, 0.02, 0.012, x, 0.07 - i * 0.09, 0.82 - i * 0.043, 0, 0.45))), box("gold", 0.18, 0.02, 0.18, 0, -0.115, 0.26)];
const mound = (rng: Rng): Primitive[] => [box("hedge", 0.52, 0.52, 0.2, 0, 0, 0), box("hedgeB", 0.48, 0.48, 0.03, 0, 0, 0.19), cyl("oak", 0.03, 0.4, 0, 0, 0.2, 6), rock("leaf", 0, 0, 0.72, 0.2, 0.2, 0.2, rng, 0.08, 1)];
const lavender = (rng: Rng): Primitive[] => Array.from({ length: 10 }, (_, i) => [rock("leafB", -0.32 + (i % 5) * 0.16, i > 4 ? 0.16 : -0.1, 0.07, 0.085, 0.085, 0.09, rng, 0.2, 0), rock(i % 3 ? "lav" : "lavB", -0.32 + (i % 5) * 0.16, i > 4 ? 0.16 : -0.1, 0.19, 0.045, 0.045, 0.08, rng, 0.1, 0)]).flat();
const jars = (rng: Rng): Primitive[] => [cyl("copper", 0.12, 0.24, -0.14, 0.1, 0, 9, 0.16), rock("leafC", -0.14, 0.1, 0.36, 0.17, 0.17, 0.16, rng, 0.2, 1), cyl("limeB", 0.11, 0.18, 0.18, -0.06, 0, 9, 0.14), rock("rose", 0.18, -0.06, 0.27, 0.13, 0.13, 0.11, rng, 0.2, 0)];

export const RESEARCH3: Record<string, Model> = {
  garth: { w: 5, d: 5, parts: { Lone: garth } }, gallery3: { w: 1, d: 1, parts: { Line: () => arcade(false), Turn: () => arcade(true) } }, script: hallModel(HALL), library: { w: 3, d: 4, parts: { Lone: library } },
  alchemy: { w: 3, d: 3, parts: { Lone: alchemy } }, loft: { w: 2, d: 2, parts: { Lone: loft } }, desks: { w: 2, d: 2, parts: { Lone: desks } }, herbs: { w: 2, d: 2, parts: { Lone: herbs } }, sign3: { w: 1, d: 1, parts: { Lone: sign } }, plants3: { w: 1, d: 1, parts: { A: mound, B: lavender, C: jars } }, thing3: { w: 1, d: 1, parts: { A: saint, B: lamp, C: seat } },
};
