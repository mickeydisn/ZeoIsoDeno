/**
 * Research, age 2: "La maison du savoir". Raised halls of dark planks under steep silver shakes with carved gables, a
 * covered gallery about a garden of simples, the star tower, the shed of clay tablets, the hives, the ink maker.
 */
import { asPrims, bendWings, crossingWings, round } from "../houses/houseTower.ts";
import { beam, box, bush, cyl, flat, gableWall, hallModel, hallPart, type HallStyle, type Model, moved, type Primitive, rock, rod, type Rng, roofY, slabOf, spun, starN, turned, vial } from "./researchTools.ts";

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

/** The great golden glass on its stand, looking up toward -x -y, its pivot at z. */
const glass = (z: number, k = 1): Primitive[] => {
  const g = Math.SQRT1_2, at = (l: number): [number, number, number] => [-l * k * 0.8 * g, -l * k * 0.8 * g, z + l * k * 0.6];
  return [rod(at(-0.66), at(-0.42), 0.08 * k, 0.08 * k, "goldD", 10), rod(at(-0.44), at(0.3), 0.14 * k, 0.14 * k, "gold", 12), rod(at(0.24), at(1.0), 0.18 * k, 0.21 * k, "gold", 12), ...[-0.42, 0.26, 0.62].map((l) => rod(at(l), at(l + 0.08), 0.23 * k, 0.23 * k, "indigo", 12)), rod(at(0.97), at(1.06), 0.25 * k, 0.25 * k, "goldD", 12), rod(at(1.05), at(1.08), 0.19 * k, 0.19 * k, "lit", 12)];
};
/** The planks of a round wall, upright, and a post on each edge; from r0 at z0 to r1 at z1. */
function staves(n: number, r0: number, z0: number, r1: number, z1: number): Primitive[] {
  const { apothem, side, ring, each } = round(n);
  return [...ring([[r0, z0], [r1, z1]], (i) => ["wood2", "wood2B", "wood2C"][(i * 2) % 3]), ...each(() => [beam(DARK, [-side(r0) / 2, -apothem(r0), z0], [-side(r1) / 2, -apothem(r1), z1], 0.07), beam("wood2D", [0, -apothem(r0) - 0.003, z0], [0, -apothem(r1) - 0.003, z1], 0.018)])];
}
/** An indigo belt with its gold studs. */
const belt = (n: number, r: number, z: number): Primitive[] => { const { apothem, ring, each } = round(n); return [...ring([[r + 0.04, z], [r + 0.04, z + 0.13], [r, z + 0.14]], () => "indigo"), ...each(() => [box("gold", 0.06, 0.05, 0.06, 0, -apothem(r + 0.04) - 0.01, z + 0.035, 0, 0, Q / 2)])]; };
const litPane = (y: number, z: number, h = 0.34): Primitive[] => [box("plank2", 0.3, 0.06, h + 0.08, 0, y - 0.01, z), box("lit", 0.21, 0.07, h, 0, y - 0.015, z + 0.04), box(DARK, 0.03, 0.08, h, 0, y - 0.017, z + 0.04)];
/** A deck that stands out on brackets, with its rail. */
function deck(n: number, r: number, out: number, z: number): Primitive[] {
  const { apothem, side, ring, each } = round(n), a = apothem(out), w = side(out);
  return [...each(() => [beam(DARK, [0, -apothem(r), z - 0.34], [0, -a + 0.05, z], 0.08)]), ...ring([[r, z - 0.05], [out, z - 0.03], [out, z + 0.06], [0.02, z + 0.07]], (_, k) => k === 1 ? DARK : "plank2"), ...each(() => [box("wood2C", w, 0.05, 0.055, 0, -a + 0.04, z + 0.36), ...[-0.25, 0, 0.25].map((k) => box("indigoB", 0.045, 0.035, 0.3, k * w, -a + 0.04, z + 0.07)), box("indigo", 0.075, 0.075, 0.42, -w / 2, -a + 0.04, z + 0.06), cyl("gold", 0.05, 0.07, -w / 2, -a + 0.04, z + 0.48, 7, 0.02)])];
}

/** The star tower in a bend of the hall: a round of staves that draws in from the ground, its deck, and a dome of indigo the glass looks out of. */
function domeTower(): Primitive[] {
  const r = HALL.roof, n = 12, ridge = r.z + r.rise, R = 1.16, T = 0.88, z = ridge + 0.5, at = (h: number) => R + ((T - R) * h) / z, { apothem, ring, face } = round(n), d = z + 0.07;
  const out: Primitive[] = [...asPrims(bendWings(hallPart({ ...HALL, crown: undefined }, "Line"))), ...ring([[R + 0.12, 0], [R + 0.08, 0.2], [R, 0.24]], (i) => i % 2 ? "stone1B" : "stone1"), ...staves(n, R, 0.2, T, z), ...belt(n, at(1.2), 1.2), ...belt(n, at(z - 0.62), z - 0.62)];
  for (const [i, h] of [[-1, 1.5], [-2, 0.62], [-3, 1.75], [2, 0.62], [3, 1.6], [1, 2.35], [-4, 0.62], [-1.0, 2.35], [4, 2.35], [-4, 2.35]]) out.push(...face(i, litPane(-apothem(at(h)), h)));
  out.push(...deck(n, T, 1.34, z));
  // the drum and the dome, eight ribs of gold, open where the glass looks out
  const D = 0.86, dome: [number, number][] = [[D + 0.05, d + 0.3], [D, d + 0.42], [D * 0.9, d + 0.72], [D * 0.68, d + 0.98], [D * 0.36, d + 1.15], [0.02, d + 1.2]];
  out.push(...ring([[D, d], [D, d + 0.3]], (i) => i % 2 ? "plank2" : "wood2B"), ...ring(dome, (i, k) => i === 10 || i === 11 ? (k > 3 ? "indigo" : "dark") : (i + k) % 2 ? "indigo" : "indigoB"), ...ring([[D + 0.06, d + 0.27], [D + 0.06, d + 0.33]], () => "gold"));
  for (let i = 0; i < n; i++) dome.slice(1).forEach(([r1, z1], k) => { const [r0, z0] = dome[k], a = Q + Math.PI / n + (i * 2 * Math.PI) / n; if (i % 2 === 0) out.push(rod([Math.cos(a) * r0, Math.sin(a) * r0, z0], [Math.cos(a) * r1, Math.sin(a) * r1, z1], 0.028, 0.028, "gold", 5)); });
  out.push(...glass(d + 0.66), cyl("gold", 0.07, 0.3, 0, 0, d + 1.18, 7, 0.015), ...starN(0, 0, d + 1.62, 0.17));
  // the door, in a frame of its own
  const y = -apothem(R) - 0.02;
  return [...out, box("plank2", 0.6, 0.12, 0.94, 0, y, 0.18), box("indigoD", 0.44, 0.14, 0.8, 0, y - 0.004, 0.2), ...[0.4, 0.8].map((h) => box("gold", 0.44, 0.15, 0.03, 0, y - 0.005, h)), box("gold", 0.05, 0.17, 0.05, 0.13, y - 0.006, 0.58), box("plank2", 0.66, 0.2, 0.18, 0, y - 0.12, 0), box("plank2", 0.66, 0.16, 0.09, 0, y - 0.27, 0)];
}
/** Over a crossing: storeys of eight sides that draw in one over the other, each under its skirt of shakes, and the glass on the open deck. */
function stepTower(): Primitive[] {
  const r = HALL.roof, n = 8, ridge = r.z + r.rise, { ring, each, apothem } = round(n), out: Primitive[] = [...crossingWings(HALL)];
  const skirt = (r0: number, r1: number, z: number) => [...ring([[r0, z], [(r0 + r1) / 2, z + 0.13], [r1, z + 0.36]], (i, k) => ["shake", "shakeB", "shakeC"][(i + k) % 3]), ...ring([[r0 - 0.02, z - 0.05], [r0 + 0.01, z + 0.01]], () => "indigo")];
  out.push(...staves(n, 0.98, ridge - 0.8, 0.98, ridge + 0.36), ...each(() => litPane(-apothem(0.98), ridge - 0.02, 0.26)), ...skirt(1.26, 0.72, ridge + 0.36));
  out.push(...staves(n, 0.74, ridge + 0.6, 0.7, ridge + 1.36), ...belt(n, 0.73, ridge + 0.76), ...each(() => litPane(-apothem(0.72), ridge + 0.94, 0.24)), ...deck(n, 0.7, 1.08, ridge + 1.4));
  const z = ridge + 1.46;
  return [...out, cyl(DARK, 0.24, 0.1, 0, 0, z, 10), cyl("indigo", 0.12, 0.5, 0, 0, z + 0.06, 8), ...glass(z + 0.74, 1.1)];
}

/** A clay tablet on its edge, its lines of writing looking to -y. */
const tablet = (x: number, y: number, z: number, i: number, h = 0.23): Primitive[] => [box(["clayL", "ivory", "clay"][i % 3], 0.15, 0.06, h, x, y, z), ...[0.28, 0.5, 0.72].map((k, j) => box("wood2D", 0.1 - ((i + j) % 3) * 0.02, 0.012, 0.018, x - ((i + j) % 3) * 0.01, y - 0.034, z + h * k))];

/** The shed of tablets: a timber and clay house of the hall's family on stone feet, its front open on shelves full of tablets. */
function tablets(): Primitive[] {
  const X = 0.68, F = -0.46, B = 0.72, Z = 1.08, RISE = 0.64, mid = (F + B) / 2;
  const roof = { half: X, z: Z, rise: RISE, eave: 0.16, tiles: HALL.roof.tiles, line: "shakeD", ridge: "indigoD", board: "indigo", courses: 5 };
  const out: Primitive[] = [box("flag2C", 1.86, 1.8, 0.03, 0, 0.02, 0), box("plank2", 1.52, 1.34, 0.07, 0, mid - 0.04, 0.12)];
  for (const x of [-X, 0, X]) for (const y of [F, mid, B]) out.push(rock("stone1B", x, y, 0.08, 0.13, 0.12, 0.1, () => 0.4, 0.15, 0));
  out.push(box("dark", 2 * X - 0.1, B - F - 0.1, 0.12, 0, mid, 0.03));
  // walls of clay: the back, the two sides, the dark of the shed behind the shelves
  out.push(box("clay", 2 * X - 0.06, 0.1, Z - 0.21, 0, B - 0.05, 0.19), ...[-1, 1].map((s) => box("clayB", 0.1, B - F - 0.08, Z - 0.21, s * (X - 0.05), mid, 0.19)), box("dark", 2 * X - 0.18, 0.06, Z - 0.17, 0, -0.14, 0.19));
  // the frame of dark timber
  for (const x of [-X, X]) for (const y of [F, B]) out.push(box(DARK, 0.13, 0.13, Z - 0.23, x, y, 0.14));
  for (const y of [F, B]) out.push(box(DARK, 1.22, 0.1, 0.11, 0, y, Z - 0.08), ...(y > 0 ? [box(DARK, 2 * X + 0.12, 0.12, 0.11, 0, y, Z - 0.21)] : []));
  for (const s of [-1, 1]) {
    const x = s * (X + 0.005);
    out.push(box(DARK, 0.1, B - F, 0.11, x - s * 0.004, mid, Z - 0.21), box(DARK, 0.05, B - F, 0.07, x, mid, 0.19), ...[F + 0.36, B - 0.36].map((y) => box(DARK, 0.05, 0.08, Z - 0.23, x, y, 0.2)));
    out.push(beam(DARK, [x, F, 0.24], [x, F + 0.36, 0.9], 0.055), beam(DARK, [x, B, 0.24], [x, B - 0.36, 0.9], 0.055));
    // a side window on a shelf of tablets
    out.push(box("plank2", 0.05, 0.44, 0.46, s * (X + 0.006), mid, 0.45), box("dark", 0.05, 0.36, 0.38, s * (X + 0.014), mid, 0.49), box("plank2", 0.14, 0.5, 0.05, s * (X + 0.04), mid, 0.44));
    out.push(...moved(turned([-0.11, 0, 0.11].flatMap((u, i) => tablet(u * 0.95, 0, 0, i + (s > 0 ? 1 : 0), 0.24).slice(0, 1)), s * Q), s * (X + 0.05), mid, 0.49));
  }
  // the back: a shuttered window, a shelf of tablets under it
  out.push(box(DARK, 0.09, 0.06, Z - 0.2, 0, B + 0.005, 0.2), ...[-1, 1].flatMap((s) => [box("plank2", 0.4, 0.05, 0.36, s * 0.36, B + 0.004, 0.58), box("lit", 0.28, 0.05, 0.25, s * 0.36, B + 0.014, 0.635), box(DARK, 0.03, 0.05, 0.25, s * 0.36, B + 0.022, 0.635)]));
  out.push(box("plank2", 1.2, 0.16, 0.045, 0, B + 0.07, 0.25), ...[-0.46, -0.28, -0.1, 0.1, 0.28, 0.46].flatMap((x, i) => turned(tablet(-x, -(B + 0.08), 0.295, i + 1, 0.19), Math.PI)));
  // the shelves of the open front, tablets and vials of sap
  for (const [z, k] of [[0.21, 0], [0.56, 1]]) {
    out.push(box("plank2", 2 * X - 0.1, 0.28, 0.045, 0, -0.3, z));
    for (let i = 0; i < 5; i++) {
      const x = -0.46 + i * 0.23;
      if (i === (k ? 1 : 3)) out.push(...vial(k ? "soot" : "sap", x, -0.36, z + 0.045, 1.8));
      else out.push(...tablet(x, -0.35, z + 0.045, i + k, 0.25 + ((i + k) % 2) * 0.035));
    }
  }
  // the gables, timbered, the board of the sky, the roof of grey planks and the crossed boards
  for (const [y, d] of [[F - 0.03, -1], [B - 0.03, 1]]) {
    const face = y + (d < 0 ? -0.012 : 0.072);
    out.push(gableWall("wood2B", X, Z, RISE, y, 0.06), box(DARK, 0.09, 0.04, RISE - 0.06, 0, face, Z), ...[-1, 1].map((s) => beam(DARK, [s * 0.46, face, Z + 0.02], [s * 0.1, face, Z + 0.45], 0.06)));
    out.push(rod([0, face, Z + 0.27], [0, face + d * 0.06, Z + 0.27], 0.19, 0.19, "indigo", 14), ...turned(starN(0, -(d * face + 0.07), Z + 0.27, 0.14), d < 0 ? 0 : Math.PI));
  }
  out.push(...roofY(roof, F - 0.13, B + 0.14, true, true), ...horns(Z + RISE + 0.02, F - 0.15, 0.85), ...horns(Z + RISE + 0.02, B + 0.17, 0.85));
  // tablets that dry on a rack before the shelves
  out.push(...[-0.58, 0.58].map((x) => box("wood2C", 0.07, 0.2, 0.14, x, -0.76, 0.02)), box("plank2", 1.3, 0.24, 0.04, 0, -0.76, 0.14));
  return [...out, ...[0, 1, 2, 3, 4].flatMap((i) => [box(i % 2 ? "clayL" : "clay", 0.2, 0.18, 0.045, -0.48 + i * 0.24, -0.76, 0.18, 0.06 * (i - 2)), box("wood2D", 0.13, 0.016, 0.008, -0.48 + i * 0.24, -0.78, 0.222, 0.06 * (i - 2)), box("wood2D", 0.1, 0.016, 0.008, -0.49 + i * 0.24, -0.73, 0.222, 0.06 * (i - 2))])];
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

/** The ink maker: the great copper still piped into a plank roof on posts, the vials behind the table of colours, the cauldron, dyed cloths on a line. */
function inks(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("flag2", 1.84, 1.84, 0.025, 0, 0, 0), ...Array.from({ length: 9 }, (_, i) => box(["flag2B", "flag2C"][i % 2], 0.5, 0.5, 0.01, -0.6 + (i % 3) * 0.6, -0.6 + Math.floor(i / 3) * 0.6, 0.025, (rng() - 0.5) * 0.15))];
  const sx = -0.48, sy = 0.42;
  // the still on its stones, its fire door, its bands, the pipe to the workshop
  out.push(cyl("stone1B", 0.45, 0.14, sx, sy, 0.02, 12, 0.44), ...spun([[0.42, 0.16], [0.45, 0.45], [0.37, 0.82], [0.17, 1.12], [0.14, 1.86], [0.2, 1.93]], 12, (i, k) => k > 3 ? "soot" : ["metal", "copper", "copperB"][(i + k) % 3], sx, sy));
  out.push(cyl("copperB", 0.462, 0.06, sx, sy, 0.43, 12, 0.45), cyl("indigo", 0.165, 0.09, sx, sy, 1.36, 12, 0.162), cyl("gold", 0.16, 0.035, sx, sy, 1.75, 12), cyl("soot", 0.14, 0.02, sx, sy, 1.93, 10));
  out.push(box("soot", 0.3, 0.06, 0.28, sx, sy - 0.43, 0.14), box("ember", 0.2, 0.03, 0.13, sx, sy - 0.46, 0.18), box("flame", 0.09, 0.03, 0.08, sx, sy - 0.468, 0.18));
  out.push(rod([sx + 0.1, sy - 0.04, 1.45], [-0.14, 0.32, 1.16], 0.045, 0.045, "copper", 8), rod([-0.14, 0.32, 1.17], [0.1, 0.32, 0.5], 0.035, 0.03, "copper", 8));
  // the roof of the hall on four posts
  const cx = 0.35, X = 0.38, F = -0.08, B = 0.72, Z = 1.02, RISE = 0.46, roof = { half: X, z: Z, rise: RISE, eave: 0.13, tiles: HALL.roof.tiles, line: "shakeD", ridge: "indigoD", board: "indigo", courses: 4, thick: 0.065 };
  for (const x of [-X, X]) for (const y of [F, B]) out.push(rock("stone1B", cx + x, y, 0.07, 0.09, 0.09, 0.08, rng, 0.15, 0), box(DARK, 0.09, 0.09, Z - 0.1, cx + x, y, 0.03));
  for (const x of [-X, X]) out.push(box(DARK, 0.08, B - F, 0.08, cx + x, (F + B) / 2, Z - 0.17));
  for (const [y, d] of [[F - 0.02, -1], [B - 0.03, 1]]) {
    const face = y + (d < 0 ? -0.012 : 0.062);
    out.push(box(DARK, 2 * X, 0.08, 0.08, cx, y + 0.025, Z - 0.08));
    out.push(...moved([gableWall("wood2B", X, Z, RISE, y, 0.05), rod([0, face, Z + 0.19], [0, face + d * 0.05, Z + 0.19], 0.13, 0.13, "indigo", 14), ...turned(starN(0, -(d * face + 0.06), Z + 0.19, 0.095), d < 0 ? 0 : Math.PI)], cx, 0));
  }
  out.push(...moved([...roofY(roof, F - 0.1, B + 0.12, true, true), ...horns(Z + RISE + 0.02, F - 0.12, 0.7), ...horns(Z + RISE + 0.02, B + 0.15, 0.7)], cx, 0));
  // the back wall: shelves of vials within, jars of colour without
  out.push(box("wood2", 2 * X - 0.06, 0.06, 0.92, cx, B - 0.02, 0.03));
  for (const [z, k] of [[0.34, 0], [0.64, 1]]) {
    out.push(box("plank2", 2 * X - 0.08, 0.16, 0.04, cx, B - 0.11, z), box("plank2", 2 * X - 0.08, 0.14, 0.04, cx, B + 0.07, z - 0.08));
    for (let i = 0; i < 5; i++) out.push(...vial(["indigoB", "sap", "soot", "indigo"][(i + k) % 4], cx - 0.26 + i * 0.13, B - 0.12, z + 0.04, 1.6));
    for (let i = 0; i < 4; i++) out.push(cyl("clayL", 0.06, 0.13, cx - 0.23 + i * 0.155, B + 0.08, z - 0.04, 9, 0.05), cyl(["indigo", "sap", "soot"][(i + k) % 3], 0.056, 0.035, cx - 0.23 + i * 0.155, B + 0.08, z + 0.09, 9));
  }
  // the right side: a low wall of planks, great pots against it
  out.push(box("wood2B", 0.05, B - F - 0.08, 0.42, cx + X, (F + B) / 2, 0.03), box("indigo", 0.08, B - F - 0.08, 0.06, cx + X, (F + B) / 2, 0.45));
  // the table of colours
  const ty = -0.26;
  out.push(box("plank2", 0.76, 0.4, 0.06, cx + 0.03, ty, 0.36), ...[-0.3, 0.36].flatMap((x) => [ty - 0.15, ty + 0.15].map((y) => box("wood2C", 0.07, 0.07, 0.34, cx + x, y, 0.02))));
  for (const [x, c] of [[-0.22, "indigoB"], [0.03, "sap"], [0.28, "soot"]] as [number, string][]) out.push(cyl("clayL", 0.08, 0.1, cx + x, ty - 0.04, 0.42, 10, 0.125), cyl(c, 0.108, 0.014, cx + x, ty - 0.04, 0.518, 10));
  out.push(...[0, 1, 2].flatMap((i) => vial(i % 2 ? "indigo" : "sap", cx - 0.18 + i * 0.22, ty + 0.12, 0.42, 1.3)), ...vial("soot", 0.1, 0.3, 0.3, 1.8), cyl("wood2C", 0.11, 0.3, 0.1, 0.32, 0.02, 9));
  // the cauldron on its fire
  const px = -0.26, py = -0.58;
  for (let i = 0; i < 3; i++) out.push(rod([px + Math.cos(i * 2.1) * 0.25, py + Math.sin(i * 2.1) * 0.25, 0], [px, py, 0.82], 0.03, 0.022, "wood2C", 5));
  out.push(cyl("soot", 0.15, 0.2, px, py, 0.24, 10, 0.21), cyl("sap", 0.185, 0.018, px, py, 0.44, 10), cyl("ember", 0.14, 0.07, px, py, 0.02, 7, 0.05), cyl("flame", 0.09, 0.22, px, py, 0.03, 6, 0));
  // the cloths that dry
  const lx = -0.8;
  out.push(...[-0.84, -0.06].map((y) => box(DARK, 0.07, 0.07, 0.68, lx, y, 0.02)), rod([lx, -0.86, 0.66], [lx, -0.04, 0.66], 0.018, 0.018, "rope", 5));
  return [...out, ...["indigo", "sap", "indigoB"].flatMap((c, i) => [box(c, 0.035, 0.2, 0.34 - (i % 2) * 0.07, lx, -0.68 + i * 0.23, 0.32 + (i % 2) * 0.07), box(c, 0.075, 0.2, 0.035, lx, -0.68 + i * 0.23, 0.65)])];
}

const lantern = (): Primitive[] => [cyl("stone1", 0.16, 0.08, 0, 0, 0, 8), box("wood2C", 0.09, 0.09, 1.2, 0, 0, 0), beam("wood2C", [0, 0, 1.14], [0, -0.3, 1.14], 0.06), box("indigo", 0.12, 0.12, 0.1, 0, 0, 0.7), box("gold", 0.13, 0.13, 0.03, 0, 0, 0.67), box("dark", 0.15, 0.15, 0.03, 0, -0.27, 1.02), box("glow", 0.12, 0.12, 0.15, 0, -0.27, 0.87), box("dark", 0.15, 0.15, 0.03, 0, -0.27, 0.84), box("shake", 0.24, 0.24, 0.04, 0, 0, 1.2)];
const bench = (rng: Rng): Primitive[] => [box("plank2", 0.76, 0.22, 0.05, 0, 0.08, 0.2), ...[-0.28, 0.28].map((x) => box("wood2C", 0.07, 0.18, 0.2, x, 0.08, 0)), box("indigo", 0.24, 0.23, 0.03, -0.2, 0.08, 0.25), box("clayL", 0.12, 0.16, 0.05, 0.16, 0.08, 0.25), ...bush(0.3, 0.32, 0, 0.13, rng)];
const planter = (rng: Rng): Primitive[] => [cyl("clay", 0.2, 0.3, 0, 0, 0, 10, 0.27), cyl("indigo", 0.25, 0.05, 0, 0, 0.16, 10, 0.26), cyl("soil", 0.24, 0.02, 0, 0, 0.29, 10), rock("leaf", 0, 0, 0.42, 0.22, 0.22, 0.2, rng, 0.2, 1), ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "lav" : "yellow", Math.cos(i * 1.26) * 0.15, Math.sin(i * 1.26) * 0.15, 0.56, 0.06, 0.06, 0.06, rng, 0.1, 0))];

/** The board that says what the next age asks for. */
const sign = (): Primitive[] => [...[-0.32, 0.32].map((x) => box("wood2C", 0.08, 0.08, 1.0, x, 0, 0)), box("wood2", 0.7, 0.05, 0.56, 0, 0, 0.34), box("indigo", 0.6, 0.06, 0.12, 0, -0.005, 0.74), ...starN(0, -0.05, 0.8, 0.05), box("ivory", 0.2, 0.02, 0.28, -0.17, -0.035, 0.41, 0, 0, 0.05), box("clayL", 0.17, 0.03, 0.22, 0.13, -0.035, 0.44, 0, 0, -0.06), ...[0.5, 0.56, 0.62].map((z) => box("soot", 0.13, 0.02, 0.014, -0.17, -0.046, z)), ...[-1, 1].map((s) => box(s > 0 ? "shake" : "shakeB", 0.92, 0.26, 0.04, 0, s * 0.1, 1.0, 0, -s * 0.5)), box("indigoD", 0.94, 0.06, 0.05, 0, 0, 1.08)];
const flowers = (roles: string[]) => (rng: Rng): Primitive[] => [flat("leafC", 0.34, 0, 0.01, 12), ...Array.from({ length: 8 }, (_, i) => { const x = Math.cos(i * 2.4) * (0.08 + i * 0.03), y = Math.sin(i * 2.4) * (0.08 + i * 0.03); return [rock("leafB", x, y, 0.06, 0.08, 0.08, 0.08, rng, 0.2, 0), rock(roles[i % roles.length], x, y, 0.17, 0.05, 0.05, 0.05, rng, 0.1, 0)]; }).flat()];

export const RESEARCH2: Record<string, Model> = {
  garden: { w: 5, d: 5, parts: { Lone: garden } }, gallery2: { w: 1, d: 1, parts: { Line: () => gallery(false), Turn: () => gallery(true) } }, long: hallModel(HALL),
  tower: { w: 3, d: 3, parts: { Turn: domeTower, Fork: stepTower } }, tablets: { w: 2, d: 2, parts: { Lone: tablets } }, hives: { w: 2, d: 2, parts: { Lone: hives } }, inks: { w: 2, d: 2, parts: { Lone: inks } }, sign2: { w: 1, d: 1, parts: { Lone: sign } }, plants2: { w: 1, d: 1, parts: { A: flowers(["lav", "lavB"]), B: flowers(["yellow", "ivory"]), C: planter } }, thing2: { w: 1, d: 1, parts: { A: lantern, B: bench, C: planter } },
};
