/**
 * Research, age 4: "L'académie". Pale marble and lead: a paved court with its armillary sphere, colonnades, lecture wings
 * under pediments, the domed library, a slender tower for the telescope, the amphitheatre, the botanic glasshouse.
 */
import { archN, beam, box, bush, cyl, flat, gableWall, hallModel, type HallStyle, type Model, moved, type Primitive, rock, rod, type Rng, roofY, sheet, slabOf, spun, starN, turned } from "./researchTools.ts";

const Q = Math.PI / 2, TAU = Math.PI * 2;
const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

/** A column with its base and capital. */
const column = (x: number, y: number, z: number, h: number, r = 0.075): Primitive[] => [box("marbleB", r * 2.9, r * 2.9, 0.05, x, y, z), cyl("marble", r, h - 0.12, x, y, z + 0.05, 9, r * 0.86), box("marbleB", r * 2.7, r * 2.7, 0.035, x, y, z + h - 0.07), box("gold", r * 2.4, r * 2.4, 0.018, x, y, z + h - 0.088), box("marble", r * 3.1, r * 3.1, 0.035, x, y, z + h - 0.035)];
/** Steps before a door along N, the lowest one out at y. */
const steps = (x: number, y: number, w: number, n: number, rise = 0.07, run = 0.13): Primitive[] => Array.from({ length: n }, (_, i) => box(i % 2 ? "marbleB" : "marbleC", w - i * 0.08, run * (n - i) + 0.02, rise, x, y + run * i + (run * (n - i)) / 2, rise * i));
/** A row of balusters along N on y. */
const balusters = (x0: number, x1: number, y: number, z: number): Primitive[] => [box("marbleB", x1 - x0, 0.09, 0.04, (x0 + x1) / 2, y, z), box("marble", x1 - x0, 0.11, 0.04, (x0 + x1) / 2, y, z + 0.2), ...Array.from({ length: Math.round((x1 - x0) / 0.14) }, (_, i, ) => cyl("marbleB", 0.03, 0.16, x0 + 0.07 + i * 0.14, y, z + 0.04, 6, 0.022))];

const HALL: HallStyle = {
  roof: { half: 1.14, z: 1.72, rise: 0.62, eave: 0.12, tiles: ["lead", "leadB"], line: "leadD", ridge: "gold", board: "marble", courses: 5, thick: 0.085 },
  body: (x0, x1, y0, y1) => [box("marbleB", x1 - x0, y1 - y0, 1.66, (x0 + x1) / 2, (y0 + y1) / 2, 0)],
  wall: (x0, x1, door, gable) => {
    const y = -1.14, r = HALL.roof, mid = (x0 + x1) / 2, len = x1 - x0;
    const out: Primitive[] = [box("marbleC", len, 0.12, 0.2, mid, y, 0), box("marble", len, 0.13, 0.045, mid, y, 0.2), box("marble", len, 0.12, 0.17, mid, y, 1.48), box("indigo", len, 0.1, 0.06, mid, y - 0.018, 1.53), box("marble", len, 0.2, 0.06, mid, y, 1.63)];
    // pilasters, tall round windows between them, small square ones above
    for (const x of [-1.06, -0.38, 0.38, 1.06]) out.push(box("marble", 0.15, 0.08, 1.3, x, y - 0.03, 0.2), box("marbleB", 0.19, 0.11, 0.05, x, y - 0.03, 0.24), box("gold", 0.18, 0.1, 0.03, x, y - 0.03, 1.4), box("marble", 0.2, 0.12, 0.05, x, y - 0.03, 1.43));
    for (const x of door ? [-0.72, 0.72] : [-0.72, 0, 0.72]) out.push(...archN(x, y, 0.36, 0.42, 0.88, "marble", "glassN"), ...archN(x, y - 0.015, 0.3, 0.42, 0.82, "marbleC", "glassG"), box("frame", 0.022, 0.05, 0.8, x, y - 0.03, 0.43), ...[0.62, 0.86, 1.06].map((z) => box("frame", 0.3, 0.05, 0.018, x, y - 0.03, z)), box("marble", 0.48, 0.12, 0.045, x, y - 0.02, 0.38));
    if (door) out.push(...archN(0, y - 0.03, 0.46, 0.1, 1.06, "marble", "indigoD", false, 0.06), box("gold", 0.018, 0.03, 0.86, 0, y - 0.095, 0.12), ...[-0.1, 0.1].map((x) => rock("gold", x, y - 0.1, 0.55, 0.028, 0.028, 0.028, () => 0.5, 0, 0)), ...steps(0, -1.5, 0.84, 2, 0.05, 0.13));
    if (gable) out.push(gableWall("marble", 1.14, r.z - 0.02, r.rise, y - 0.02, 0.14), gableWall("marbleC", 0.86, r.z + 0.05, r.rise * 0.72, y - 0.03, 0.1), rod([0, y - 0.03, r.z + 0.24], [0, y - 0.06, r.z + 0.24], 0.17, 0.17, "indigo", 14), ...starN(0, y - 0.07, r.z + 0.24, 0.13), ...[-1.12, 1.12].map((x) => rock("gold", x, y - 0.06, r.z + 0.09, 0.055, 0.055, 0.09, () => 0.5, 0, 0)), cyl("marble", 0.07, 0.1, 0, y - 0.05, r.z + r.rise + 0.02, 7), ...spun([[0.02, 0], [0.1, 0.1], [0.02, 0.24]], 7, () => "gold", 0, y - 0.05).map((p) => ({ ...p, pos: [0, 0, r.z + r.rise + 0.1] as [number, number, number] })));
    return out;
  },
  crown: (part) => part === "Turn" || part === "Fork" ? [...spun([[0.42, 2.1], [0.42, 2.56]], 8, (i) => i % 2 ? "marbleB" : "glassG", 0, 0, Q / 4), ...spun([[0.48, 2.54], [0.48, 2.62]], 8, () => "marble", 0, 0, Q / 4), flat("marble", 0.48, 2.61, 0.01, 8, 0, 0, Q / 4), ...spun([[0.42, 2.62], [0.36, 2.8], [0.2, 2.94], [0.02, 3.0]], 12, (i) => i % 3 ? "indigo" : "gold"), cyl("gold", 0.03, 0.2, 0, 0, 2.98, 6, 0.005)]
    : part === "Line" ? [-1, 0, 1].flatMap((y) => [box("marbleB", 0.62, 0.74, 0.24, 0, y, 2.18), box("glassG", 0.64, 0.62, 0.14, 0, y, 2.23), ...[-0.15, 0.15].map((d) => box("frame", 0.66, 0.03, 0.2, 0, y + d, 2.2)), ...roofY({ half: 0.34, z: 2.42, rise: 0.2, eave: 0.05, tiles: ["glassH", "glassG"], line: "frame", ridge: "frame", board: "frame", courses: 2, thick: 0.04 }, y - 0.4, y + 0.4, true, true), ...[-0.37, 0.37].map((d) => gableWall("marbleB", 0.34, 2.42, 0.2, y + d, 0.04))]) : [],
};

/** The court: a star of pale and dark flags, the armillary sphere on its steps in a round basin. */
function court(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("marbleD", 5, 5, 0.012, 0, 0, 0)];
  for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) out.push(box(["pave4", "pave4C", "pave4B", "pave4C"][(i * 3 + j * 5 + ((i * j) % 3)) % 4], 0.485, 0.485, 0.012, -2.25 + i * 0.5, -2.25 + j * 0.5, 0.01));
  out.push(flat("marbleC", 2.3, 0.022, 0.006, 36), flat("pave4C", 2.18, 0.028, 0.004, 36));
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16, l = i % 2 ? 1.55 : 2.1, w = i % 2 ? 0.16 : 0.25, [x, y] = polar(l, a), [p, q] = polar(1.05, a - w), [s, t] = polar(1.05, a + w);
    const f = sheet(i % 2 ? "gold" : i % 4 ? "indigoB" : "indigo", [[x, y, 0.036 + (i % 2 ? 0 : 0.002)], [s, t, 0.036 + (i % 2 ? 0 : 0.002)], [p, q, 0.036 + (i % 2 ? 0 : 0.002)]], 0.004);
    if (f) out.push(f);
  }
  // the basin
  out.push(...spun([[1.16, 0.03], [1.16, 0.24]], 24, (i) => i % 2 ? "marbleB" : "marble"), ...spun([[1.2, 0.24], [1.2, 0.29], [1.02, 0.29], [1.02, 0.2]], 24, () => "marble"), flat("water", 1.03, 0.19, 0.012, 24), flat("waterB", 0.72, 0.202, 0.003, 20), cyl("marbleB", 0.56, 0.3, 0, 0, 0, 12), cyl("marble", 0.42, 0.14, 0, 0, 0.3, 12), cyl("marbleB", 0.2, 0.34, 0, 0, 0.44, 10, 0.14), cyl("marble", 0.26, 0.06, 0, 0, 0.78, 12));
  for (let i = 0; i < 6; i++) { const [x, y] = polar(0.8, i * 1.05 + 0.3); out.push(flat("leafC", 0.09, 0.206, 0.006, 7, x, y)); if (i % 2) out.push(rock("rose", x, y, 0.23, 0.04, 0.04, 0.03, rng, 0, 0)); }
  // the sphere: three rings, an axis, the earth in the middle
  const ring = (r: number, tilt: number, spin: number, role: string): Primitive[] => Array.from({ length: 20 }, (_, i) => {
    const p = (k: number): [number, number, number] => { const a = (k * TAU) / 20, x = Math.cos(a) * r, y = Math.sin(a) * r * Math.cos(tilt), z = Math.sin(a) * r * Math.sin(tilt); return [x * Math.cos(spin) - y * Math.sin(spin), x * Math.sin(spin) + y * Math.cos(spin), 1.42 + z]; };
    return beam(role, p(i), p(i + 1.1), 0.045);
  });
  out.push(...ring(0.58, 0.35, 0.4, "gold"), ...ring(0.56, Q, 0.2, "goldD"), ...ring(0.54, Q, 1.75, "gold"), ...ring(0.5, 0.9, 2.3, "gold"), rod([-0.22, -0.1, 0.82], [0.22, 0.1, 2.05], 0.02, 0.02, "goldD", 6), rock("indigo", 0, 0, 1.42, 0.19, 0.19, 0.19, rng, 0, 1));
  // benches and clipped trees in the corners
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("marbleB", 0.52, 0.52, 0.26, a * 2.12, b * 2.12, 0.02), box("marble", 0.58, 0.58, 0.05, a * 2.12, b * 2.12, 0.26), cyl("oak", 0.04, 0.24, a * 2.12, b * 2.12, 0.3, 6), rock("leaf", a * 2.12, b * 2.12, 0.74, 0.27, 0.27, 0.27, rng, 0.06, 1));
  return out;
}

/** One bay of the colonnade: columns on both sides, a flat roof with balusters. */
function colonnade(turn: boolean): Primitive[] {
  const floor = [box("marbleC", 1, 1, 0.06, 0, 0, 0), box("pave4C", 0.96, 0.96, 0.012, 0, 0, 0.06), box("indigo", 0.3, 0.3, 0.004, 0, 0, 0.072, Q / 2), box("pave4B", 0.2, 0.2, 0.004, 0, 0, 0.076, Q / 2)];
  const top = [box("marble", 1, 1, 0.12, 0, 0, 1.06), box("leadB", 0.8, 0.8, 0.02, 0, 0, 1.17), box("lead", 0.62, 0.62, 0.02, 0, 0, 1.18)];
  const side = (q: number) => turned([box("indigo", 1, 0.02, 0.05, 0, -0.505, 1.09), box("marble", 1.0, 0.1, 0.03, 0, -0.47, 1.17), ...balusters(-0.5, 0.5, -0.45, 1.18)], q);
  if (!turn) return [...floor, box("leadB", 0.8, 1, 0.02, 0, 0, 1.172), ...top, ...side(Q), ...side(-Q), ...[-0.4, 0.4].flatMap((x) => [-0.25, 0.25].flatMap((y) => column(x, y, 0.06, 1.0, 0.06)))];
  return [...floor, ...top, ...side(0), ...side(3 * Q), ...[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4], [0, -0.4], [-0.4, 0]].flatMap(([x, y]) => column(x, y, 0.06, 1.0, 0.065)), box("marble", 0.14, 0.14, 0.28, -0.43, -0.43, 1.18), rock("gold", -0.43, -0.43, 1.53, 0.08, 0.08, 0.09, () => 0.5, 0, 1)];
}

/** The great library: a square house on steps, a portico on each side, a drum of windows, the dome of the night sky. */
function dome(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "marbleB" : "marbleC", 4.9 - i * 0.24, 4.9 - i * 0.24, 0.1, 0, 0, i * 0.1));
  const h = 1.5, z = 0.3;
  out.push(box("marbleB", 3.3, 3.3, h, 0, 0, z), box("marble", 3.5, 3.5, 0.1, 0, 0, z + h), box("indigo", 3.36, 3.36, 0.08, 0, 0, z + h - 0.12), box("leadB", 3.2, 3.2, 0.03, 0, 0, z + h + 0.1));
  for (let s = 0; s < 4; s++) {
    const y = -1.65, one: Primitive[] = [box("marbleC", 3.36, 0.1, 0.22, 0, y, z), ...balusters(-1.7, -0.95, y - 0.05, z + h + 0.1), ...balusters(0.95, 1.7, y - 0.05, z + h + 0.1)];
    for (const x of [-1.3, 1.3]) one.push(...archN(x, y, 0.42, z + 0.4, 0.86, "marble", "glassG"), box("frame", 0.025, 0.05, 0.8, x, y - 0.02, z + 0.4), ...[0.62, 0.86, 1.06].map((k) => box("frame", 0.4, 0.05, 0.02, x, y - 0.02, z + k)));
    // the portico: six columns, a pediment with the star
    one.push(box("marbleB", 1.86, 0.66, h - 0.1, 0, y + 0.1, z), box("marble", 2.0, 0.62, 0.02, 0, y - 0.3, z), ...[-0.84, -0.5, -0.2, 0.2, 0.5, 0.84].flatMap((x) => column(x, y - 0.42, z, h - 0.14, 0.075)), box("marble", 2.0, 0.72, 0.16, 0, y - 0.18, z + h - 0.14), box("gold", 1.7, 0.02, 0.05, 0, y - 0.55, z + h - 0.09), ...archN(0, y - 0.24, 0.5, z, 1.12, "marble", "indigoD", false, 0.05), box("gold", 0.02, 0.03, 0.9, 0, y - 0.3, z));
    one.push(gableWall("marble", 1.02, z + h, 0.46, y - 0.52, 0.2), gableWall("marbleC", 0.8, z + h + 0.045, 0.34, y - 0.535, 0.1), rod([0, y - 0.53, z + h + 0.17], [0, y - 0.56, z + h + 0.17], 0.12, 0.12, "indigo", 12), ...starN(0, y - 0.57, z + h + 0.17, 0.095), ...roofY({ half: 1.0, z: z + h + 0.02, rise: 0.46, eave: 0.08, tiles: ["lead", "leadB"], line: "leadD", ridge: "leadD", board: "marble", courses: 3, thick: 0.07 }, y - 0.58, y + 0.5, true, false));
    // steps up to it
    one.push(...steps(0, -2.46, 1.7, 3, 0.1, 0.12));
    out.push(...turned(one, s * Q));
    // a statue on each corner
    out.push(...turned([box("marble", 0.24, 0.24, 0.16, -1.62, -1.62, z + h + 0.1), cyl("gold", 0.07, 0.22, -1.62, -1.62, z + h + 0.26, 7, 0.045), rock("gold", -1.62, -1.62, z + h + 0.53, 0.05, 0.05, 0.06, rng, 0, 0)], s * Q));
  }
  // the drum and its windows
  const d = z + h + 0.1, n = 16;
  out.push(...spun([[1.42, d], [1.42, d + 0.14]], 24, () => "marbleB"), flat("marble", 1.42, d + 0.13, 0.02, 24), ...spun([[1.22, d], [1.22, d + 0.86]], n * 2, () => "marble"));
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * TAU) / n;
    if (i % 2) out.push(...turned(archN(0, -1.215, 0.26, d + 0.22, 0.5, "marbleB", i % 4 === 1 ? "lit" : "glassG"), a));
    else out.push(...turned(column(0, -1.32, d + 0.14, 0.66, 0.055), a));
  }
  out.push(...spun([[1.46, d + 0.8], [1.46, d + 0.9], [1.3, d + 0.9], [1.3, d + 0.98]], 32, (_, k) => k ? "marbleB" : "marble"));
  // the dome: ribs of gold, small stars
  const R = 1.3, H = 1.3, zd = d + 0.98, prof = Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8.6) * Q; return [R * Math.cos(a), zd + H * Math.sin(a)]; });
  out.push(...spun(prof, 32, (i, k) => (Math.floor(i / 2) + k) % 2 ? "indigo" : "indigoB^-0.15"));
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    for (let k = 0; k < 8; k++) out.push(beam("gold", [Math.cos(a) * (prof[k][0] + 0.01), Math.sin(a) * (prof[k][0] + 0.01), prof[k][1]], [Math.cos(a) * (prof[k + 1][0] + 0.01), Math.sin(a) * (prof[k + 1][0] + 0.01), prof[k + 1][1] + 0.01], 0.045));
    for (const [e, k] of [[0.4, 1.5], [0.62, 3.2], [0.22, 4.6]]) {
      const b = a + (e * TAU) / 8, t = (k / 8.6) * Q;
      out.push(rock("glow", Math.cos(b) * R * Math.cos(t) * 1.005, Math.sin(b) * R * Math.cos(t) * 1.005, zd + H * Math.sin(t), 0.042, 0.042, 0.042, rng, 0, 0));
    }
  }
  // the lantern
  const zl = zd + H * 0.985;
  out.push(cyl("marble", 0.28, 0.07, 0, 0, zl, 12), cyl("glow", 0.13, 0.3, 0, 0, zl + 0.07, 8), ...Array.from({ length: 6 }, (_, i) => { const [x, y] = polar(0.21, i * TAU / 6); return cyl("marble", 0.03, 0.3, x, y, zl + 0.07, 6); }), cyl("marble", 0.27, 0.05, 0, 0, zl + 0.37, 12), ...spun([[0.24, zl + 0.42], [0.16, zl + 0.56], [0.02, zl + 0.66]], 10, () => "gold"), cyl("gold", 0.02, 0.24, 0, 0, zl + 0.64, 5), rock("gold", 0, 0, zl + 0.86, 0.05, 0.05, 0.05, rng, 0, 0));
  return out;
}

/** The star tower: slender, eight sides, a balcony, a small brass cap open on a long telescope. */
function scope(rng: Rng): Primitive[] {
  const n = 8, p = Q / 4, out: Primitive[] = [flat("marbleC", 1.4, 0, 0.06, 8, 0, 0, p), flat("marbleB", 1.22, 0.06, 0.06, 8, 0, 0, p)];
  out.push(...spun([[0.92, 0.12], [0.86, 0.36], [0.76, 0.42], [0.68, 3.0]], n, (i, k) => k < 2 ? "marbleC" : i % 2 ? "marbleB" : "marble", 0, 0, p));
  for (const z of [1.1, 1.8, 2.4]) out.push(...spun([[0.79 - z * 0.02, z], [0.79 - z * 0.02, z + 0.07]], n, () => z < 1.5 ? "indigo" : "marble", 0, 0, p));
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n;
    if (i % 2 === 0) out.push(...turned([...archN(0, -0.665, 0.22, 1.28, 0.4, "marble", "lit"), ...archN(0, -0.655, 0.22, 1.95, 0.36, "marble", "glassG")], a));
    out.push(...turned([beam("marbleB", [0, -0.62, 2.7], [0, -0.98, 2.98], 0.09)], a));
  }
  out.push(...archN(0, -0.74, 0.42, 0.12, 0.8, "marble", "indigoD", false, 0.06), box("marble", 0.62, 0.24, 0.05, 0, -0.84, 1.0), ...steps(0, -1.3, 0.6, 2, 0.06, 0.14), ...starN(0, -0.86, 1.19, 0.12));
  // the balcony
  const top: Primitive[] = [];
  top.push(flat("marble", 1.12, 2.48, 0.09, 8, 0, 0, p), ...spun([[1.13, 2.5], [1.13, 2.54]], n, () => "gold", 0, 0, p));
  for (let i = 0; i < n; i++) top.push(...turned([...balusters(-0.4, 0.4, -0.98, 2.57), box("marble", 0.1, 0.1, 0.28, 0.405, -0.98, 2.57)], i * TAU / n));
  // the cap: a drum, half a ball of brass with a slit toward the front
  top.push(...spun([[0.62, 2.57], [0.62, 2.98]], 16, (i) => i % 4 === 1 ? "glassN" : "marbleB"), ...spun([[0.68, 2.96], [0.68, 3.04]], 16, () => "gold"), ...spun(Array.from({ length: 6 }, (_, i): [number, number] => [0.64 * Math.cos((i / 5.2) * Q), 3.04 + 0.66 * Math.sin((i / 5.2) * Q)]), 16, (i, k) => (i + k) % 2 ? "bronze" : "bronze^0.4"));
  for (let k = 0; k < 7; k++) { const a = 0.12 + k * 0.2; top.push(box("dark", 0.24, 0.12, 0.13, 0, -Math.cos(a) * 0.61, 3.04 + Math.sin(a) * 0.63 - 0.03, 0, -a)); }
  return [...out, ...moved([...top, rod([0, -0.1, 3.18], [0, -0.98, 3.76], 0.085, 0.1, "gold", 10), rod([0, -0.96, 3.747], [0, -1.04, 3.8], 0.13, 0.13, "goldD", 10), rod([0, -1.02, 3.787], [0, -1.05, 3.807], 0.1, 0.1, "waterB", 10), box("gold", 0.03, 0.03, 0.5, 0, 0.1, 3.66), rock("gold", 0, 0.1, 4.18, 0.05, 0.05, 0.05, rng, 0, 0)], 0, 0, 0.5)];
}

/** The amphitheatre: half rings of seats down to a round stage with its lectern; a row of columns behind them. */
function theatre(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("pave4", 1.88, 0, 0.02, 30), slabOf("pave4", [[-1.88, -1.7], [1.88, -1.7], [1.88, 0], [-1.88, 0]], 0, 0.02), flat("pave4C", 0.98, 0.02, 0.012, 24), flat("indigo", 0.6, 0.032, 0.004, 20), flat("pave4C", 0.52, 0.036, 0.003, 20)];
  const n = 18;
  for (let k = 0; k < 4; k++) {
    const r0 = 1.02 + k * 0.21, r1 = r0 + 0.23, h = 0.16 + k * 0.17;
    for (let i = 0; i < n; i++) {
      const a = -0.08 + (i / n) * (Math.PI + 0.16), b = -0.08 + ((i + 1) / n) * (Math.PI + 0.16);
      if (i === 5 || i === 12) { out.push(slabOf("marbleC", [polar(r0, a), polar(r1, a), polar(r1, b), polar(r0, b)], 0, h - 0.09)); continue; }
      out.push(slabOf((i + k) % 2 ? "marble" : "marbleB", [polar(r0, a), polar(r1, a), polar(r1, b), polar(r0, b)], 0, h));
      if ((i * 7 + k * 3) % 11 === 0) { const [x, y] = polar(r0 + 0.1, (a + b) / 2); out.push(box("indigo", 0.17, 0.17, 0.04, x, y, h, (a + b) / 2)); }
    }
  }
  // the wall behind and its columns
  for (let i = 0; i <= 8; i++) { const [x, y] = polar(1.8, 0.1 + (i / 8) * (Math.PI - 0.2)); out.push(...column(x, y * 0.98, 0, 1.5, 0.07)); }
  for (let i = 0; i < 8; i++) { const [a, b] = [polar(1.8, 0.1 + (i / 8) * (Math.PI - 0.2)), polar(1.8, 0.1 + ((i + 1) / 8) * (Math.PI - 0.2))]; out.push(beam("marble", [a[0], a[1] * 0.98, 1.56], [b[0], b[1] * 0.98, 1.56], 0.14)); }
  // lectern, board, a globe
  out.push(box("oak", 0.3, 0.22, 0.38, 0, -0.55, 0.03), box("oakB", 0.4, 0.3, 0.04, 0, -0.55, 0.42, 0, -0.3), box("ivory", 0.28, 0.2, 0.02, 0, -0.55, 0.455, 0, -0.3), cyl("goldD", 0.1, 0.05, 0.5, -0.4, 0.03, 8), rod([0.5, -0.4, 0.05], [0.5, -0.4, 0.34], 0.02, 0.02, "goldD", 5), rock("bookB", 0.5, -0.4, 0.46, 0.14, 0.14, 0.14, rng, 0, 1), rock("leafC", 0.45, -0.49, 0.5, 0.06, 0.06, 0.07, rng, 0.2, 0));
  for (const s of [-1, 1]) out.push(box("marbleB", 0.34, 0.34, 0.5, s * 1.62, -1.35, 0.02), box("marble", 0.4, 0.4, 0.05, s * 1.62, -1.35, 0.5), rock("leaf", s * 1.62, -1.35, 0.72, 0.23, 0.23, 0.22, rng, 0.08, 1));
  return out;
}

/** The botanic glasshouse: a round vault of glass on a low wall, a taller crossing, palms and flowers behind the panes. */
function glass(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("marbleC", 2.7, 3.7, 0.06, 0, 0, 0), box("marbleB", 2.2, 3.3, 0.36, 0, 0, 0.05), box("marble", 2.3, 3.4, 0.05, 0, 0, 0.41)];
  /** What one sees through a pane: green low down, sky higher. */
  const pane = (i: number, k: number) => k === 0 ? ["leafB", "leaf", "glassH", "leafC"][(i * 3) % 4] : k === 1 ? ["glassH", "leafC", "glassG", "glassH"][(i * 5) % 4] : (i + k) % 3 ? "glassG" : "glassH";
  /** A vault along y. */
  const vault = (half: number, y0: number, y1: number, z: number, wall: number, rise: number, bays: number): Primitive[] => {
    const v: Primitive[] = [], m = 5, pts: [number, number][] = [[half, z], [half, z + wall], ...Array.from({ length: m }, (_, i): [number, number] => { const a = ((i + 1) / m) * Q; return [half * Math.cos(a), z + wall + rise * Math.sin(a)]; })];
    for (let b = 0; b < bays; b++) for (let k = 0; k + 1 < pts.length; k++) for (const s of [-1, 1]) {
      const a0 = y0 + ((y1 - y0) * b) / bays, a1 = y0 + ((y1 - y0) * (b + 1)) / bays, [r0, h0] = pts[k], [r1, h1] = pts[k + 1];
      const q: [number, number, number][] = s > 0 ? [[r0, a0, h0], [r0, a1, h0], [r1, a1, h1], [r1, a0, h1]] : [[-r0, a1, h0], [-r0, a0, h0], [-r1, a0, h1], [-r1, a1, h1]], f = sheet(pane(b + (s > 0 ? 2 : 0), k), q, 0.03);
      if (f) v.push(f);
      v.push(beam("frame", [s * r0, a0, h0], [s * r1, a0, h1], 0.035), box("frame", 0.03, a1 - a0, 0.03, s * r0, (a0 + a1) / 2, h0 - 0.015));
      if (b === bays - 1) v.push(beam("frame", [s * r0, a1, h0], [s * r1, a1, h1], 0.035));
    }
    // both ends
    for (const [y, d] of [[y0, 1], [y1, -1]]) {
      const arc = [...pts, ...pts.slice(0, -1).reverse().map(([a, b]): [number, number] => [-a, b])], face = sheet("glassG", (d > 0 ? [...arc].reverse().map(([a, b]) => [a, y, b]) : arc.map(([a, b]) => [a, y, b])) as [number, number, number][], 0.03), g = sheet("glassH", (d > 0 ? [[half, y - 0.004, z], [half, y - 0.004, z + wall], [-half, y - 0.004, z + wall], [-half, y - 0.004, z]].reverse() : [[half, y + 0.004, z], [half, y + 0.004, z + wall], [-half, y + 0.004, z + wall], [-half, y + 0.004, z]]) as [number, number, number][], 0.02);
      if (face) v.push(face);
      if (g) v.push(g);
      for (const k of [-0.66, -0.33, 0, 0.33, 0.66]) v.push(box("frame", 0.03, 0.03, wall + rise * Math.sqrt(1 - k * k), k * half, y - d * 0.02, z));
      v.push(...[-0.83, -0.5, -0.17, 0.17, 0.5, 0.83].map((k, i) => box(["leafB", "leaf", "leafC", "leafB", "leaf"][i % 5], half * 0.27, 0.02, wall * [0.8, 0.55, 0.9, 0.7, 0.95, 0.6][i], k * half, y - d * 0.008, z)));
      v.push(...[wall, wall + rise * 0.5].map((h, i) => box("frame", half * (i ? 1.72 : 2), 0.03, 0.03, 0, y - d * 0.02, z + h)));
    }
    return [...v, box("frame", 0.07, y1 - y0 + 0.1, 0.05, 0, (y0 + y1) / 2, z + wall + rise)];
  };
  out.push(...vault(1.02, -1.55, 1.55, 0.46, 0.5, 0.78, 6), ...turned(vault(0.72, -1.16, 1.16, 0.46, 0.92, 0.72, 4), Q));
  // the porch
  out.push(box("marble", 0.86, 0.3, 0.96, 0, -1.68, 0.05), ...archN(0, -1.83, 0.46, 0.06, 0.8, "marbleB", "glassN", false, 0.04), box("indigo", 0.6, 0.03, 0.08, 0, -1.84, 0.9), gableWall("marble", 0.48, 1.0, 0.22, -1.84, 0.3), rock("gold", 0, -1.74, 1.26, 0.06, 0.06, 0.07, rng, 0, 0), rock("gold", 0, 0, 2.27, 0.08, 0.08, 0.1, rng, 0, 1), cyl("frame", 0.12, 0.1, 0, 0, 2.1, 8));
  for (const [x, y] of [[-1.24, -1.5], [1.24, -1.5], [-1.24, 1.4], [-1.26, -1.05]]) out.push(cyl("clay", 0.1, 0.17, x, y, 0.06, 8, 0.13), rock("leaf", x, y, 0.34, 0.16, 0.16, 0.16, rng, 0.2, 1), rock(y < -1.2 ? "rose" : "yellow", x, y - 0.04, 0.48, 0.05, 0.05, 0.05, rng, 0, 0));
  return out;
}

const hedgeBox = (rng: Rng): Primitive[] => [box("hedge", 0.6, 0.6, 0.24, 0, 0, 0), box("hedgeB", 0.56, 0.56, 0.04, 0, 0, 0.22), rock("leafC", 0, 0, 0.46, 0.22, 0.22, 0.22, rng, 0.06, 1)];
const roses = (rng: Rng): Primitive[] => [flat("pave4B", 0.4, 0, 0.03, 14), ...bush(0, 0, 0.02, 0.24, rng), ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "rose" : "ivory", Math.cos(i * 1.3) * 0.2, Math.sin(i * 1.3) * 0.2, 0.27 + (i % 2) * 0.05, 0.05, 0.05, 0.05, rng, 0, 0))];
const hedgeRow = (rng: Rng): Primitive[] => [box("hedge", 0.94, 0.26, 0.28, 0, 0.1, 0), box("hedgeB", 0.9, 0.22, 0.03, 0, 0.1, 0.27), ...[-0.3, 0, 0.3].map((x, i) => rock(["lav", "yellow", "lav"][i], x, -0.16, 0.08, 0.09, 0.08, 0.08, rng, 0.1, 0))];
const scholar = (rng: Rng): Primitive[] => [box("marbleC", 0.5, 0.5, 0.1, 0, 0, 0), box("marbleB", 0.36, 0.36, 0.46, 0, 0, 0.1), box("marble", 0.44, 0.44, 0.05, 0, 0, 0.56), box("gold", 0.24, 0.02, 0.1, 0, -0.185, 0.3), cyl("bronze", 0.15, 0.36, 0, 0, 0.61, 9, 0.1), cyl("bronze^0.4", 0.12, 0.2, 0, 0, 0.92, 9, 0.09), rock("bronze^0.4", 0, 0, 1.2, 0.08, 0.08, 0.1, rng, 0.03, 1), rod([0.1, -0.02, 1.08], [0.26, -0.14, 1.3], 0.035, 0.03, "bronze", 6), rock("gold", 0.28, -0.16, 1.38, 0.075, 0.075, 0.075, rng, 0, 1), box("ivory", 0.16, 0.04, 0.13, -0.1, -0.13, 0.86, 0, 0.3)];
const orb = (): Primitive[] => [box("marbleC", 0.36, 0.36, 0.08, 0, 0, 0), ...column(0, 0, 0.08, 0.86, 0.085), rock("glow", 0, 0, 1.08, 0.12, 0.12, 0.12, () => 0.5, 0, 1), ...[0, Q].map((a) => box("gold", 0.3, 0.02, 0.02, 0, 0, 1.07, a)), cyl("gold", 0.03, 0.1, 0, 0, 1.19, 6, 0)];
/** A fluted stone urn with an indigo band and gold beads, a clipped bush and flowers spilling over. */
const planter = (rng: Rng): Primitive[] => [box("marbleC", 0.46, 0.46, 0.07, 0, 0, 0), box("marbleB", 0.36, 0.36, 0.05, 0, 0, 0.07),
  ...spun([[0.14, 0.12], [0.08, 0.17], [0.08, 0.21]], 12, () => "marble"), flat("gold", 0.105, 0.2, 0.03, 12),
  ...spun([[0.11, 0.23], [0.24, 0.29], [0.28, 0.4]], 16, (i) => i % 2 ? "marble" : "marbleC"), ...spun([[0.29, 0.4], [0.3, 0.46]], 16, () => "indigo"),
  ...spun([[0.3, 0.46], [0.33, 0.48], [0.32, 0.51], [0.25, 0.51]], 16, () => "marble"), flat("hedge", 0.27, 0.48, 0.02, 16),
  ...Array.from({ length: 8 }, (_, i) => rock("gold", ...polar(0.3, i * TAU / 8 + 0.2), 0.43, 0.028, 0.028, 0.028, () => 0.5, 0, 0)),
  rock("leaf", 0, 0, 0.66, 0.2, 0.2, 0.17, rng, 0.07, 1), ...Array.from({ length: 7 }, (_, i) => rock(i % 2 ? "leafC" : "hedgeB", ...polar(0.23, i * TAU / 7), 0.55, 0.11, 0.11, 0.08, rng, 0.15, 1)),
  ...Array.from({ length: 12 }, (_, i) => { const a = i * TAU / 12 + 0.1, [x, y] = polar(i % 2 ? 0.34 : 0.27, a); return rock(i % 3 ? "rose" : "ivory", x, y, i % 2 ? 0.5 - (i % 4 === 1 ? 0.07 : 0) : 0.6, 0.05, 0.05, 0.048, rng, 0.05, 0); }),
  ...[0, 1, 2, 3].map((i) => rock(i % 2 ? "rose" : "ivory", ...polar(0.14, i * 1.6 + 0.5), 0.78, 0.045, 0.045, 0.045, rng, 0, 0))];

/** The stele that says what the next age asks for. */
const sign = (): Primitive[] => [box("marbleC", 0.62, 0.5, 0.1, 0, 0, 0), box("marbleB", 0.5, 0.3, 0.12, 0, 0, 0.1), box("marble", 0.42, 0.18, 0.86, 0, 0, 0.22), box("indigo", 0.32, 0.02, 0.5, 0, -0.095, 0.42), ...[0.5, 0.58, 0.66].map((z) => box("gold", 0.22, 0.02, 0.018, 0, -0.103, z)), ...starN(0, -0.11, 0.8, 0.075), gableWall("marble", 0.27, 1.08, 0.14, -0.12, 0.24), rock("gold", 0, 0, 1.25, 0.05, 0.05, 0.06, () => 0.5, 0, 0)];

export const RESEARCH4: Record<string, Model> = {
  court: { w: 5, d: 5, parts: { Lone: court } }, gallery4: { w: 1, d: 1, parts: { Line: () => colonnade(false), Turn: () => colonnade(true) } }, wing: hallModel(HALL), dome: { w: 5, d: 5, parts: { Lone: dome } },
  scope: { w: 3, d: 3, parts: { Lone: scope } }, theatre: { w: 4, d: 4, parts: { Lone: theatre } }, glass: { w: 3, d: 4, parts: { Lone: glass } }, sign4: { w: 1, d: 1, parts: { Lone: sign } }, plants4: { w: 1, d: 1, parts: { A: hedgeBox, B: roses, C: hedgeRow } }, thing4: { w: 1, d: 1, parts: { A: scholar, B: orb, C: planter } },
};
