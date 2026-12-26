/**
 * Research, age 2: "La maison du savoir". Raised halls of dark planks under steep silver shakes with carved gables, a
 * covered gallery about a garden of simples, the star tower, the shed of clay tablets, the hives, the ink maker.
 */
import { ladder } from "./hameauOutils.ts";
import { beam, box, bush, cyl, flat, gableWall, hallModel, type HallStyle, type Model, moved, type Primitive, rock, rod, type Rng, roofY, sheet, slabOf, spun, starN, turned, vial } from "./researchTools.ts";

const Q = Math.PI / 2;
const POST = "wood2C", DARK = "wood2D";

/** Carved horns that cross over a gable, gold at the tips. `y`: the front of the roof. */
const horns = (z: number, y: number, k = 1): Primitive[] => [-1, 1].flatMap((s) => [beam("indigo", [s * 0.02, y, z - 0.08], [s * 0.26 * k, y - 0.02, z + 0.3 * k], 0.065), cyl("gold", 0.05, 0.07, s * 0.27 * k, y - 0.02, z + 0.29 * k, 7, 0.02)]);

const HALL: HallStyle = {
  roof: { half: 1.12, z: 1.27, rise: 1.4, eave: 0.17, tiles: ["shake", "shakeB", "shakeC", "shakeB"], line: "shakeD", ridge: "indigoD", board: "indigo", courses: 7 },
  body: (x0, x1, y0, y1) => {
    const out: Primitive[] = [box("dark", x1 - x0 - 0.2, y1 - y0 - 0.2, 0.2, (x0 + x1) / 2, (y0 + y1) / 2, 0), box("wood2", x1 - x0, y1 - y0, 0.92, (x0 + x1) / 2, (y0 + y1) / 2, 0.2), box("plank2", x1 - x0 + 0.24, y1 - y0 + (y0 > -1.4 && y1 < 1.4 ? 0.24 : y0 < -1.4 && y1 > 1.4 ? 0 : 0.12), 0.07, (x0 + x1) / 2, (y0 + y1) / 2 + (y0 < -1.4 && y1 < 1.4 ? 0.06 : y1 > 1.4 && y0 > -1.4 ? -0.06 : 0), 0.17)];
    return out;
  },
  wall: (x0, x1, door, gable) => {
    const y = -1.12, out: Primitive[] = [], n = Math.round((x1 - x0) / 0.14);
    // the stones it stands on, planks upright, posts, a belt of carved signs
    for (let x = x0 + 0.1; x <= x1; x += 0.52) out.push(rock("stone1B", x, y + 0.06, 0.07, 0.12, 0.11, 0.11, () => 0.4, 0.15, 0));
    for (let i = 0; i < n; i++) out.push(box(["wood2", "wood2B", "wood2C"][(i * 2) % 3], (x1 - x0) / n - 0.012, 0.03, 0.88, x0 + ((i + 0.5) * (x1 - x0)) / n, y - 0.005, 0.24));
    for (const x of [-1.08, -0.38, 0.38, 1.08]) out.push(box(DARK, 0.11, 0.1, 0.95, x, y - 0.03, 0.2));
    out.push(box(DARK, x1 - x0, 0.09, 0.09, (x0 + x1) / 2, y - 0.03, 1.05));
    for (const x of [-0.73, 0.73]) out.push(box("indigo", 0.56, 0.04, 0.12, x, y - 0.03, 0.3), ...[-0.17, 0, 0.17].map((d) => box("gold", 0.055, 0.05, 0.055, x + d, y - 0.032, 0.335, 0, 0, Q / 2)));
    // windows with carved frames, lit
    for (const x of door ? [-0.73, 0.73] : [-0.73, 0, 0.73]) out.push(box("plank2", 0.36, 0.07, 0.42, x, y - 0.02, 0.5), box("lit", 0.26, 0.08, 0.32, x, y - 0.024, 0.55), box(DARK, 0.03, 0.09, 0.32, x, y - 0.026, 0.55), box(DARK, 0.26, 0.09, 0.03, x, y - 0.026, 0.7));
    if (door) out.push(box("plank2", 0.56, 0.1, 0.84, 0, y - 0.03, 0.22), box("indigoD", 0.42, 0.12, 0.72, 0, y - 0.034, 0.24), box("gold", 0.05, 0.14, 0.05, 0.12, y - 0.036, 0.55), ...[0.4, 0.78].map((z) => box("gold", 0.42, 0.13, 0.025, 0, y - 0.035, z)), box("plank2", 0.6, 0.2, 0.12, 0, y - 0.3, 0), box("plank2", 0.6, 0.18, 0.2, 0, y - 0.14, 0));
    if (gable) {
      const r = HALL.roof;
      out.push(gableWall("wood2B", 1.12, r.z, r.rise, y, 0.1), box(DARK, 2.2, 0.08, 0.09, 0, y - 0.02, r.z + 0.02), box(DARK, 0.1, 0.08, r.rise - 0.1, 0, y - 0.02, r.z), ...[-1, 1].map((s) => beam(DARK, [s * 0.95, y - 0.02, r.z + 0.08], [s * 0.1, y - 0.02, r.z + 0.72], 0.07)));
      // the round board of the sky
      out.push(rod([0, y - 0.02, r.z + 0.62], [0, y - 0.09, r.z + 0.62], 0.27, 0.27, "indigo", 16), ...starN(0, y - 0.1, r.z + 0.62, 0.2), ...horns(r.z + r.rise + 0.02, -1.36));
    }
    return out;
  },
  crown: (part) => part === "Line" ? [box("dark", 0.3, 0.46, 0.3, 0, 0, 2.55), box("shakeB", 0.54, 0.62, 0.05, 0, 0, 2.83), box("indigoD", 0.1, 0.66, 0.05, 0, 0, 2.88)] : part === "Turn" || part === "Fork" ? [cyl("wood2C", 0.17, 0.3, 0, 0, 2.55, 6), ...spun([[0.32, 2.85], [0.02, 3.35]], 6, (i) => i % 2 ? "indigo" : "indigoB"), rock("gold", 0, 0, 3.37, 0.06, 0.06, 0.07, () => 0.5, 0, 1)] : [],
};

/** Beds of simples in a square of planks. `x`, `y`: its middle. */
function bed(x: number, y: number, w: number, d: number, plants: string[][], rng: Rng, edge = "wood2B", high = 0.12): Primitive[] {
  const out: Primitive[] = [box("soil", w, d, high, x, y, 0), ...[-1, 1].flatMap((s) => [box(edge, w + 0.06, 0.05, high + 0.04, x, y + s * d / 2, 0), box(edge, 0.05, d + 0.06, high + 0.04, x + s * w / 2, y, 0)])];
  const nx = Math.round(w / 0.2), ny = plants.length;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px = x - w / 2 + ((i + 0.5) * w) / nx, py = y - d / 2 + ((j + 0.5) * d) / ny, [green, flower] = plants[j];
    out.push(rock(green, px, py, high + 0.05, 0.085, 0.085, 0.09, rng, 0.2, 0));
    if (flower) out.push(rock(flower, px + 0.02, py - 0.02, high + 0.14 + rng() * 0.04, 0.045, 0.045, 0.05, rng, 0.1, 0));
  }
  return out;
}

/** The garden of simples: four beds in quarters, a sundial in the middle. */
function garden(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("earth1B", 4.96, 4.96, 0.012, 0, 0, 0)];
  // flat stones on the two ways that cross
  for (let i = 0; i < 15; i++) for (const t of [0, 1]) for (const s of [-0.17, 0.17]) {
    const u = -2.33 + i * 0.333, p: [number, number] = t ? [u, s] : [s, u];
    out.push(box(["flag2", "flag2B", "flag2C"][(i + t + (s > 0 ? 1 : 0)) % 3], 0.29, 0.29, 0.014, p[0], p[1], 0.012, (rng() - 0.5) * 0.12));
  }
  const kinds = [[["leaf", "lav"], ["leafB", "lavB"], ["leaf", "lav"]], [["leafC", "yellow"], ["leaf"], ["leafC", "yellow"]], [["leafB"], ["leafC", "rose"], ["leafB"]], [["leafC"], ["leafB", "ivory"], ["leaf", "lav"]]];
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], q) => {
    out.push(...bed(a * 1.42, b * 0.98, 1.5, 0.62, kinds[q], rng), ...bed(a * 1.42, b * 1.86, 1.5, 0.62, kinds[(q + 1) % 4], rng));
    // a pole with a climbing bean
    out.push(...[0, 1, 2].map((i) => rod([a * 0.5 + Math.cos(i * 2.1) * 0.1, b * 1.42 + Math.sin(i * 2.1) * 0.1, 0], [a * 0.5, b * 1.42, 0.8], 0.018, 0.014, "plank2", 5)), rock("leaf", a * 0.5, b * 1.42, 0.3, 0.13, 0.13, 0.2, rng, 0.25, 0), rock("leafC", a * 0.5, b * 1.42, 0.58, 0.09, 0.09, 0.14, rng, 0.25, 0));
  });
  // the sundial
  out.push(flat("flag2B", 0.66, 0.012, 0.03, 14), cyl("stone1", 0.34, 0.14, 0, 0, 0.04, 10, 0.3), cyl("stone1C", 0.2, 0.34, 0, 0, 0.18, 8), cyl("stone1C", 0.38, 0.07, 0, 0, 0.52, 14), cyl("indigo", 0.33, 0.015, 0, 0, 0.59, 14), ...Array.from({ length: 12 }, (_, i) => box("gold", 0.05, 0.02, 0.012, Math.cos((i * Math.PI) / 6) * 0.27, Math.sin((i * Math.PI) / 6) * 0.27, 0.605, (i * Math.PI) / 6)), slabOf("gold", [[-0.02, -0.2], [0.02, -0.2], [0.02, 0.05], [-0.02, 0.05]], 0.6, 0.66), beam("gold", [0, -0.2, 0.6], [0, 0.12, 0.92], 0.035));
  return out;
}

/** One tile of the covered gallery: posts, a rail, a low silver roof. */
function gallery(turn: boolean): Primitive[] {
  const roof = { half: 0.36, z: 0.97, rise: 0.3, eave: 0.12, tiles: ["shakeC", "shake"], line: "shakeD", ridge: "indigoD", board: "wood2C", courses: 3, thick: 0.05 };
  const floor: Primitive[] = [box("wood2D", 0.94, 0.94, 0.03, 0, 0, 0)];
  if (!turn) {
    return [box("plank2", 0.82, 1, 0.05, 0, 0, 0.02), ...[-0.36, -0.12, 0.12, 0.36].map((y) => box("wood2B", 0.82, 0.012, 0.052, 0, y, 0.02)), ...roofY(roof, -0.5, 0.5, false, false),
      ...[-1, 1].flatMap((s) => [box(POST, 0.08, 0.08, 0.84, s * 0.36, 0, 0), box(POST, 0.08, 1, 0.07, s * 0.36, 0, 0.8), beam(POST, [s * 0.36, 0, 0.58], [s * 0.36, 0.22, 0.82], 0.05), beam(POST, [s * 0.36, 0, 0.58], [s * 0.36, -0.22, 0.82], 0.05), box("indigo", 0.09, 0.09, 0.07, s * 0.36, 0, 0.52)])];
  }
  // it comes from S and goes on to E
  const arm = [box("plank2", 0.82, 0.92, 0.05, 0, 0.04, 0.02), ...roofY(roof, -0.4, 0.5, true, false), gableWall("wood2", 0.36, 0.96, 0.3, -0.34)];
  return [...floor.slice(1), ...arm, ...turned([box("plank2", 0.82, 0.92, 0.05, 0, -0.04, 0.02), ...roofY(roof, -0.5, 0.4, false, true), ...turned([gableWall("wood2", 0.36, 0.96, 0.3, -0.34)], 2 * Q)], Q), ...[[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]].map(([x, y]) => box(POST, 0.09, 0.09, 0.86, x, y, 0))];
}

/** The star tower: four leaning legs, a room half way, a railed deck with a forked sight under a pointed cap. */
function tower(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("flag2C", 1.7, 1.7, 0.03, 0, 0, 0)], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [a, b] of c) out.push(rock("stone1B", a * 0.7, b * 0.7, 0.07, 0.17, 0.16, 0.13, rng, 0.15, 0), beam("wood2C", [a * 0.7, b * 0.7, 0.05], [a * 0.46, b * 0.46, 2.32], 0.12));
  const at = (z: number) => 0.7 - (0.24 * z) / 2.32;
  for (let s = 0; s < 4; s++) {
    const one: Primitive[] = [];
    for (const z of [0.7, 1.85]) one.push(beam("wood2D", [-at(z), -at(z), z], [at(z), -at(z), z], 0.08));
    one.push(beam("wood2B", [-at(0.1), -at(0.1), 0.1], [at(0.7), -at(0.7), 0.7], 0.055), beam("wood2B", [at(0.1), -at(0.1), 0.1], [-at(0.7), -at(0.7), 0.7], 0.055));
    out.push(...turned(one, s * Q));
  }
  // the room
  out.push(box("wood2", 1.14, 1.14, 0.78, 0, 0, 0.9), box("plank2", 1.36, 1.36, 0.07, 0, 0, 0.84));
  for (let s = 0; s < 4; s++) out.push(...turned([...[-0.42, -0.14, 0.14, 0.42].map((x) => box(["wood2B", "wood2C"][Math.round(x * 10) & 1], 0.26, 0.03, 0.76, x, -0.575, 0.91)), box("indigo", 1.18, 0.05, 0.1, 0, -0.59, 1.58), box("plank2", 0.34, 0.06, 0.38, 0, -0.59, 1.1), box("lit", 0.25, 0.07, 0.29, 0, -0.594, 1.15), box("wood2D", 0.03, 0.08, 0.29, 0, -0.596, 1.15)], s * Q));
  out.push(...moved(ladder([0, -1.02, 0], [0, -0.72, 0.92], 0.28, 5), 0.36, 0));
  // the deck
  out.push(box("plank2", 1.5, 1.5, 0.08, 0, 0, 2.3));
  for (let s = 0; s < 4; s++) out.push(...turned([box("wood2C", 1.46, 0.05, 0.06, 0, -0.7, 2.74), ...[-0.48, -0.24, 0, 0.24, 0.48].map((x) => beam("indigoB", [x - 0.1, -0.7, 2.4], [x + 0.1, -0.7, 2.74], 0.035)), box("wood2C", 0.08, 0.08, 1.06, -0.66, -0.66, 2.36)], s * Q));
  out.push(...spun([[0.98, 3.32], [0.62, 3.6], [0.22, 4.05], [0.03, 4.5]], 8, (i, k) => (i + k) % 2 ? "indigo" : "indigoB", 0, 0, Math.PI / 8), box("wood2D", 1.34, 1.34, 0.05, 0, 0, 3.33), rock("gold", 0, 0, 4.54, 0.09, 0.09, 0.1, rng, 0, 1));
  // the sight, on its stand, toward the front
  out.push(rod([0, -0.15, 2.38], [0, -0.2, 2.9], 0.045, 0.035, "wood2D", 6), rod([0, 0.1, 2.74], [0, -0.92, 3.12], 0.05, 0.065, "gold", 9), rod([0, -0.9, 3.112], [0, -0.96, 3.135], 0.085, 0.085, "goldD", 9));
  return out;
}

/** The shed of tablets: walls of clay, shelves full of tablets and vials of sap, open to the front. */
function tablets(): Primitive[] {
  const out: Primitive[] = [box("flag2C", 1.86, 1.8, 0.05, 0, 0.02, 0), box("clayB", 1.6, 0.14, 0.98, 0, 0.72, 0.05), ...[-1, 1].map((s) => box("clay", 0.14, 1.2, 1.0, s * 0.76, 0.18, 0.05)), box("dark", 1.42, 1.0, 0.04, 0, 0.2, 0.05)];
  for (const s of [-1, 1]) out.push(...[0.2, 0.62].map((z) => box("clayL", 0.16, 0.9, 0.05, s * 0.76, 0.2, z)), box("wood2C", 0.11, 0.11, 1.26, s * 0.78, -0.52, 0), rod([s * 0.845, 0.2, 0.42], [s * 0.85, 0.2, 0.42], 0.13, 0.13, "indigo", 12));
  // two shelves, one before the other lower
  for (const [y, z, n] of [[0.5, 0.22, 7], [0.5, 0.56, 7], [-0.02, 0.1, 6]] as [number, number, number][]) {
    out.push(box("plank2", 1.36, 0.3, 0.045, 0, y, z));
    for (let i = 0; i < n; i++) {
      const x = -0.58 + (i * 1.16) / (n - 1);
      if ((i + Math.round(z * 10)) % 3 === 2) out.push(...vial(i % 2 ? "sap" : "soot", x, y - 0.05, z + 0.045, 1.35));
      else out.push(box(["clayL", "clay", "ivory"][i % 3], 0.05, 0.2, 0.2 + (i % 2) * 0.03, x - 0.03, y, z + 0.045, 0, 0, 0.08), box(["clay", "clayL", "clayB"][i % 3], 0.05, 0.2, 0.19, x + 0.05, y, z + 0.045, 0, 0, 0.08));
    }
  }
  // the roof: one slope of shakes, low at the back
  const y0 = -0.86, y1 = 0.92, z0 = 1.42, z1 = 1.12, n = 5;
  for (let i = 0; i < n; i++) {
    const a = y0 + ((y1 - y0) * i) / n, b = y0 + ((y1 - y0) * (i + 1)) / n, za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n;
    const s = sheet(["shake", "shakeC", "shakeB"][i % 3], [[-0.98, a, za], [0.98, a, za], [0.98, b, zb + 0.02], [-0.98, b, zb + 0.02]], 0.06);
    if (s) out.push(s);
  }
  out.push(box("indigo", 2.0, 0.06, 0.13, 0, y0, z0 - 0.08), ...[-0.6, -0.2, 0.2, 0.6].map((x) => box("gold", 0.07, 0.07, 0.07, x, y0 - 0.005, z0 - 0.05, 0, 0, Q / 2)), beam("wood2C", [-0.98, y0, z0 - 0.05], [-0.98, y1, z1 - 0.05], 0.07), beam("wood2C", [0.98, y0, z0 - 0.05], [0.98, y1, z1 - 0.05], 0.07));
  // tablets that dry before the door
  return [...out, ...[0, 1, 2, 3].map((i) => box(i % 2 ? "clayL" : "clay", 0.24, 0.18, 0.045, -0.42 + i * 0.3, -0.72, 0.03, 0.1 * (i - 1)))];
}

/** Hives of straw on a bench, among flowers. */
function hives(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("leafC", 0.96, 0, 0.012, 18), flat("leaf", 0.6, 0.012, 0.004, 14, 0.2, -0.3)];
  for (const [y, xs] of [[0.42, [-0.52, 0, 0.52]], [-0.12, [-0.24, 0.28]]] as [number, number[]][]) {
    out.push(box("wood2B", xs.length * 0.52, 0.4, 0.05, (xs[0] + xs[xs.length - 1]) / 2, y, 0.2), ...xs.map((x) => box("wood2C", 0.06, 0.3, 0.2, x, y, 0)));
    xs.forEach((x, i) => {
      out.push(...spun([[0.2, 0.25], [0.215, 0.36], [0.19, 0.48], [0.13, 0.58], [0.04, 0.64]], 12, (_, k) => k % 2 ? "strawB" : "straw", x, y), box("dark", 0.08, 0.03, 0.05, x, y - 0.205, 0.27), cyl(i % 2 ? "indigo" : "indigoB", 0.206, 0.035, x, y, 0.4, 12, 0.2));
    });
  }
  for (let i = 0; i < 17; i++) {
    const a = rng() * 6.28, r = 0.55 + rng() * 0.32, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.9;
    if (y > 0.1 && Math.abs(x) < 0.75) continue;
    out.push(rock("leafB", x, y, 0.05, 0.08, 0.08, 0.08, rng, 0.2, 0), rock(["lav", "yellow", "rose", "lavB"][i % 4], x, y, 0.15, 0.055, 0.055, 0.055, rng, 0.1, 0));
  }
  return out;
}

/** The ink maker: a small kiln for soot, a tripod with a pot of sap, a table of bowls under a canopy. */
function inks(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("flag2", 1.8, 1.8, 0.025, 0, 0, 0), ...Array.from({ length: 9 }, (_, i) => box(["flag2B", "flag2C"][i % 2], 0.5, 0.5, 0.01, -0.6 + (i % 3) * 0.6, -0.6 + Math.floor(i / 3) * 0.6, 0.025, (rng() - 0.5) * 0.15))];
  out.push(...spun([[0.44, 0.03], [0.46, 0.3], [0.36, 0.62], [0.17, 0.84], [0.15, 1.3], [0.19, 1.36]], 12, (i, k) => k > 3 ? "soot" : ["clay", "clayB", "clayL"][(i + k) % 3], -0.42, 0.42), slabOf("dark", [[-0.56, -0.05], [-0.28, -0.05], [-0.28, 0.2], [-0.56, 0.2]], 0.05, 0.32), box("ember", 0.2, 0.03, 0.1, -0.42, -0.055, 0.06), cyl("soot", 0.13, 0.02, -0.42, 0.42, 1.36, 10));
  for (let i = 0; i < 3; i++) out.push(rod([0.52 + Math.cos(i * 2.1) * 0.28, 0.5 + Math.sin(i * 2.1) * 0.28, 0], [0.52, 0.5, 0.92], 0.026, 0.02, "wood2C", 5));
  out.push(cyl("soot", 0.14, 0.18, 0.52, 0.5, 0.3, 10, 0.19), cyl("sap", 0.17, 0.015, 0.52, 0.5, 0.47, 10), cyl("ember", 0.14, 0.08, 0.52, 0.5, 0.03, 7, 0.04), cyl("flame", 0.08, 0.22, 0.52, 0.5, 0.06, 6, 0));
  // the table
  out.push(box("plank2", 1.4, 0.46, 0.06, 0, -0.42, 0.36), ...[-0.6, 0.6].flatMap((x) => [-0.58, -0.26].map((y) => box("wood2C", 0.07, 0.07, 0.36, x, y, 0))));
  for (const [x, y, c] of [[-0.52, -0.48, "sap"], [-0.3, -0.34, "soot"], [0.44, -0.46, "indigoB"]] as [number, number, string][]) out.push(cyl("clayL", 0.07, 0.08, x, y, 0.42, 9, 0.11), cyl(c, 0.092, 0.012, x, y, 0.495, 9));
  out.push(box("ivory", 0.3, 0.22, 0.014, 0.05, -0.42, 0.42, 0.15), box("soot", 0.2, 0.02, 0.004, 0.05, -0.4, 0.434, 0.15), box("soot", 0.16, 0.02, 0.004, 0.05, -0.46, 0.434, 0.15));
  for (let i = 0; i < 4; i++) out.push(...vial(i % 2 ? "sap" : "soot", -0.1 + i * 0.2, -0.27, 0.42, 1.2));
  return out;
}

const lantern = (): Primitive[] => [cyl("stone1", 0.16, 0.08, 0, 0, 0, 8), box("wood2C", 0.09, 0.09, 1.2, 0, 0, 0), beam("wood2C", [0, 0, 1.14], [0, -0.3, 1.14], 0.06), box("indigo", 0.12, 0.12, 0.1, 0, 0, 0.7), box("gold", 0.13, 0.13, 0.03, 0, 0, 0.67), box("dark", 0.15, 0.15, 0.03, 0, -0.27, 1.02), box("glow", 0.12, 0.12, 0.15, 0, -0.27, 0.87), box("dark", 0.15, 0.15, 0.03, 0, -0.27, 0.84), box("shake", 0.24, 0.24, 0.04, 0, 0, 1.2)];
const bench = (rng: Rng): Primitive[] => [box("plank2", 0.76, 0.22, 0.05, 0, 0.08, 0.2), ...[-0.28, 0.28].map((x) => box("wood2C", 0.07, 0.18, 0.2, x, 0.08, 0)), box("indigo", 0.24, 0.23, 0.03, -0.2, 0.08, 0.25), box("clayL", 0.12, 0.16, 0.05, 0.16, 0.08, 0.25), ...bush(0.3, 0.32, 0, 0.13, rng)];
const planter = (rng: Rng): Primitive[] => [cyl("clay", 0.2, 0.3, 0, 0, 0, 10, 0.27), cyl("indigo", 0.25, 0.05, 0, 0, 0.16, 10, 0.26), cyl("soil", 0.24, 0.02, 0, 0, 0.29, 10), rock("leaf", 0, 0, 0.42, 0.22, 0.22, 0.2, rng, 0.2, 1), ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "lav" : "yellow", Math.cos(i * 1.26) * 0.15, Math.sin(i * 1.26) * 0.15, 0.56, 0.06, 0.06, 0.06, rng, 0.1, 0))];

/** The board that says what the next age asks for. */
const sign = (): Primitive[] => [...[-0.32, 0.32].map((x) => box("wood2C", 0.08, 0.08, 1.0, x, 0, 0)), box("wood2", 0.7, 0.05, 0.56, 0, 0, 0.34), box("indigo", 0.6, 0.06, 0.12, 0, -0.005, 0.74), ...starN(0, -0.05, 0.8, 0.05), box("ivory", 0.2, 0.02, 0.28, -0.17, -0.035, 0.41, 0, 0, 0.05), box("clayL", 0.17, 0.03, 0.22, 0.13, -0.035, 0.44, 0, 0, -0.06), ...[0.5, 0.56, 0.62].map((z) => box("soot", 0.13, 0.02, 0.014, -0.17, -0.046, z)), ...[-1, 1].map((s) => box(s > 0 ? "shake" : "shakeB", 0.92, 0.26, 0.04, 0, s * 0.1, 1.0, 0, -s * 0.5)), box("indigoD", 0.94, 0.06, 0.05, 0, 0, 1.08)];
const flowers = (roles: string[]) => (rng: Rng): Primitive[] => [flat("leafC", 0.34, 0, 0.01, 12), ...Array.from({ length: 8 }, (_, i) => { const x = Math.cos(i * 2.4) * (0.08 + i * 0.03), y = Math.sin(i * 2.4) * (0.08 + i * 0.03); return [rock("leafB", x, y, 0.06, 0.08, 0.08, 0.08, rng, 0.2, 0), rock(roles[i % roles.length], x, y, 0.17, 0.05, 0.05, 0.05, rng, 0.1, 0)]; }).flat()];

export const RESEARCH2: Record<string, Model> = {
  garden: { w: 5, d: 5, parts: { Lone: garden } }, gallery2: { w: 1, d: 1, parts: { Line: () => gallery(false), Turn: () => gallery(true) } }, long: hallModel(HALL),
  tower: { w: 2, d: 2, parts: { Lone: tower } }, tablets: { w: 2, d: 2, parts: { Lone: tablets } }, hives: { w: 2, d: 2, parts: { Lone: hives } }, inks: { w: 2, d: 2, parts: { Lone: inks } }, sign2: { w: 1, d: 1, parts: { Lone: sign } }, plants2: { w: 1, d: 1, parts: { A: flowers(["lav", "lavB"]), B: flowers(["yellow", "ivory"]), C: planter } }, thing2: { w: 1, d: 1, parts: { A: lantern, B: bench, C: planter } },
};
