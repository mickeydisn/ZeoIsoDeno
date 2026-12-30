/**
 * The stores of age 7, what comes with the three bodies of store7.ts: `robot7` the base of the robots, the end of a wing of the
 * hive (`robotbay7`, `robottank7`: of the two others), their stalls open on the ramp; `lounge7` the pilots' lounge, a ring of glass on
 * a stem at a bend, one drawing for each body: the hall of parts, the tanks, the hive;
 * apart, `airport7` with its plane that rises upright, `apron7` the tarmac, `air7` the small things. Drafts. Pure.
 */
import { ground7, orbit, pipe } from "./craft7Apart.ts";
import { deck } from "./craft7Heads.ts";
import { beam, box, cyl, disc, type Model, moved, one, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";
import { modelFaces } from "../../../../asset/voxelEnv/stylize.ts";
import { hallRows, head } from "../drawing/headTools.ts";
import { Z0 } from "./homes7.ts";
import { drone, guard, STORE7, stripes } from "./store7.ts";

/** A carrier on wheels, its face to N: its eyes of light, what it carries. */
export const carrier = (x: number, y: number, z: number, load: string, a = 0): Primitive[] => moved(turned([box("hull7D", 0.42, 0.56, 0.1, 0, 0, 0.07), ...[[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].map(([u, v]) => rod([u - 0.035, v, 0.09], [u + 0.035, v, 0.09], 0.09, 0.09, "hull7C", 10)), box("haz7", 0.44, 0.58, 0.06, 0, 0, 0.17), box("hull7", 0.36, 0.14, 0.42, 0, -0.18, 0.23), box("hull7D", 0.28, 0.03, 0.12, 0, -0.255, 0.47), box("glow7", 0.07, 0.035, 0.06, -0.07, -0.26, 0.5), box("glow7", 0.07, 0.035, 0.06, 0.07, -0.26, 0.5), box(load, 0.32, 0.3, 0.28, 0, 0.09, 0.23)], a), x, y, z);

const robots = (body: Model) => (rng: Rng): Primitive[] => {
  const at = -0.5, z = Z0 + 0.08, top = 3.1, out: Primitive[] = [...deck(at), ...hallRows(body, [0], 1, "Line", rng)];
  // the stalls: a shed of black steel, open to the north and the west, robots that sleep on their light
  out.push(box("hull7D", 2.36, 0.1, top - z, 0, 0.95, z), box("hull7C", 2.44, 2.05, 0.16, 0, 0.0, top), box("haz7", 2.5, 2.1, 0.05, 0, 0.0, top + 0.05), box("hull7C", 2.3, 1.75, 0.07, 0, 0.12, 2.12));
  for (const x of [-1.14, -0.38, 0.38, 1.14]) out.push(box("hull7", 0.1, 0.1, top - z, x, -0.92, z), ...(Math.abs(x) < 1 ? [box("hull7B", 0.06, 1.8, top - z, x, 0.05, z)] : []));
  for (const x of [-1.14, 1.14]) out.push(box("hull7", 0.1, 0.1, top - z, x, 0.0, z));
  ["circ7", "chip7", "plast7"].forEach((g, i) => { const x = (i - 1) * 0.76; out.push(...carrier(x, -0.5, z, g), box("glow7", 0.5, 0.03, 0.05, x, 0.88, 1.95), box("lit7", 0.5, 0.04, 0.04, x, -0.75, 2.07)); if (i !== 1) out.push(...carrier(x, -0.5, 2.19, ["rat7", "", "haz7"][i])); else out.push(box("glow7", 0.44, 0.5, 0.02, x, -0.5, 2.19)); });
  // the ramp where one goes out, and those that fly from the roof
  out.push(...stripes(-1.0, 1.0, -1.6, z, 0.03), ...carrier(-0.62, -1.28, z, "fuel7", -0.5));
  out.push(slab("hull7C", disc(0.62, -0.42, -0.2, 6), top + 0.16, top + 0.24), slab("glow7", disc(0.5, -0.42, -0.2, 6), top + 0.24, top + 0.25), slab("hull7C", disc(0.42, -0.42, -0.2, 6), top + 0.25, top + 0.26), ...drone(-0.42, -0.2, top + 0.3, "circ7"), ...drone(0.68, 0.3, top + 0.95, "chip7"));
  // the mast that calls them
  out.push(rod([0.95, -0.7, top + 0.16], [0.95, -0.7, top + 1.6], 0.05, 0.02, "hull7", 6), ...[0.7, 1.1].flatMap((h) => orbit("glow7", top + h, 0.2 - (h - 0.7) * 0.2, 0, 0, 0.03, 14).map((p) => moved([p], 0.95, -0.7)[0])), rock("glow7", 0.95, -0.7, top + 1.64, 0.06, 0.06, 0.06, rng, 0, 1));
  return out;
};

// ---------- the lounge ----------
/** A ring of glass that one goes up to, its stem, its roof garden: the planes are seen from there. */
function lounge(z: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("hull7C", 0.86, 0.14, 0, 0, z, 24), cyl("hull7", 0.5, 1.3, 0, 0, z + 0.1, 20, 0.36), cyl("glow7", 0.45, 0.05, 0, 0, z + 0.75, 20)], u = z + 1.3, r = 1.18, n = 28;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; out.push(beam("haz7", [Math.cos(a) * 0.4, Math.sin(a) * 0.4, z + 0.8], [Math.cos(a) * 0.98, Math.sin(a) * 0.98, u + 0.05], 0.07)); }
  out.push(...spun([[0.4, u - 0.1], [r - 0.16, u + 0.08], [r - 0.06, u + 0.24], [r + 0.1, u + 0.86], [r + 0.16, u + 0.94], [r + 0.02, u + 1.06]], n, (i, k) => k === 2 ? ((i * 3) % 7 < 2 ? "lit7" : i % 2 ? "glass7B" : "glass7") : k === 0 ? "hull7B" : k === 1 ? "chr7" : k === 3 ? "fuel7" : "hull7"));
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, p = (l: number, h: number): Vec3 => [Math.cos(a) * l, Math.sin(a) * l, h]; out.push(beam("chr7", p(r - 0.05, u + 0.24), p(r + 0.11, u + 0.86), 0.05)); }
  const t = u + 1.06;
  out.push(slab("hull7", disc(r + 0.02, 0, 0, 28), t - 0.05, t), slab("cop7", disc(r - 0.12, 0, 0, 28), t, t + 0.02));
  for (let i = 0; i < 8; i++) out.push(...moved(turned(guard(-0.45, 0.45, -r + 0.05, t), (i / 8) * TAU), 0, 0));
  for (const [x, y, k] of [[-0.45, -0.4, "fuel7"], [0.4, -0.5, "plast7"], [-0.5, 0.35, "haz7"]] as const) out.push(cyl("hull7", 0.12, 0.03, x, y, t + 0.22, 12), rod([x, y, t], [x, y, t + 0.72], 0.018, 0.018, "hull7C", 6), ...spun([[0.29, t + 0.62], [0.02, t + 0.78]], 12, (i) => i % 2 ? k : "chr7", x, y));
  return [...out, rock("leaf", 0.45, 0.4, t + 0.2, 0.24, 0.24, 0.22, rng, 0.2, 0), rock("leafC", 0.2, 0.55, t + 0.14, 0.18, 0.18, 0.14, rng, 0.2, 0), rod([0, 0, t], [0, 0, t + 1.3], 0.045, 0.015, "hull7", 6), rock("fuel7", 0, 0, t + 1.34, 0.07, 0.07, 0.07, rng, 0, 1)];
}
/** The bend of a body with the lounge on it, at `z`: what lies whole over it, the rocket and its gantry, the tower of the hive, makes room. */
const loungeOn = (body: Model, z: number) => (rng: Rng): Primitive[] => [...body.parts.Turn(rng).filter((p) => !modelFaces([p]).every((f) => f.pts.every((q) => q[2] >= z + 0.01))), slab("hull7", disc(1.02, 0, 0, 28), z, z + 0.06), ...lounge(z + 0.04, rng)];
/** One bend for each body, in the order of `LOUNGE7_ON`. */
export const LOUNGE7_ON = ["bay7", "tank7", "hive7"] as const;
const AT: Record<(typeof LOUNGE7_ON)[number], number> = { bay7: 3.94, tank7: 4.36, hive7: 4.62 };

// ---------- the airport ----------
/** A plane that rises upright: a leaf of steel, two rings that carry it, a cabin of dark glass, its nose to N. */
function plane(z: number): Primitive[] {
  const out: Primitive[] = [], L: [number, number, number][] = [[-1.75, 0.03, 0.0], [-1.45, 0.17, 0.0], [-1.0, 0.27, 0.02], [-0.3, 0.32, 0.04], [0.6, 0.29, 0.05], [1.3, 0.17, 0.09], [1.7, 0.05, 0.14]], n = 14;
  const p = (i: number, j: number): Vec3 => { const a = (j / n) * TAU, [y, r, u] = L[i]; return [Math.cos(a) * r, y, z + 0.62 + u + Math.sin(a) * r * 0.86]; };
  for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < n; j++) { const up = Math.sin(((j + 0.5) / n) * TAU), s = sheet(i === 1 && up > 0.2 ? "glass7" : i === 4 ? "fuel7" : up > 0.55 ? "chr7" : up < -0.3 ? "hull7B" : "hull7", [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)].reverse(), 0.02); if (s) out.push(s); }
  const flat = (role: string, q: [number, number][], h: number, t = 0.05): Primitive => slab(role, q, h, h + t);
  for (const s of [-1, 1]) {
    out.push(flat("hull7", [[s * 0.25, -0.45], [s * 1.7, 0.1], [s * 1.7, 0.5], [s * 0.25, 0.7]], z + 0.6), flat("fuel7", [[s * 1.52, 0.03], [s * 1.7, 0.1], [s * 1.7, 0.5], [s * 1.52, 0.54]], z + 0.61), flat("hull7B", [[s * 0.08, 1.15], [s * 0.6, 1.5], [s * 0.6, 1.68], [s * 0.08, 1.6]], z + 0.76));
    // the ring in the wing, its blades
    out.push(cyl("hull7C", 0.42, 0.17, s * 0.95, 0.2, z + 0.54, 20), cyl("hull7D", 0.36, 0.02, s * 0.95, 0.2, z + 0.71, 20), ...[0, 1, 2].map((i) => box("chr7", 0.66, 0.07, 0.02, s * 0.95, 0.2, z + 0.725, i * TAU / 6)), cyl("glow7", 0.07, 0.03, s * 0.95, 0.2, z + 0.73, 10));
    out.push(rod([s * 0.3, 0.5, z], [s * 0.25, 0.4, z + 0.55], 0.03, 0.03, "hull7C", 6), rod([s * 0.3 - 0.04, 0.5, z + 0.07], [s * 0.3 + 0.04, 0.5, z + 0.07], 0.075, 0.075, "hull7D", 10));
  }
  for (const q of [[[0, 1.0, z + 0.84], [0, 1.62, z + 0.84], [0, 1.74, z + 1.4], [0, 1.45, z + 1.4]] as Vec3[]]) for (const w of [q, [...q].reverse()]) { const s = sheet("fuel7", w, 0.05); if (s) out.push(s); }
  return [...out, rod([0, -1.1, z], [0, -1.0, z + 0.45], 0.03, 0.03, "hull7C", 6), rod([-0.04, -1.1, z + 0.07], [0.04, -1.1, z + 0.07], 0.07, 0.07, "hull7D", 10)];
}
function airport(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground7(6, 6, 0.8), slab("hull7C", round([-2.75, 2.75, -2.75, 2.75], 0.6), 0.1, 0.13)];
  // the landing: a ring of light, its letter
  out.push(...moved([slab("haz7", disc(2.05, 0, 0, 36), 0.13, 0.14), slab("hull7C", disc(1.96, 0, 0, 36), 0.13, 0.15), slab("chr7", disc(1.3, 0, 0, 32), 0.13, 0.155), slab("hull7C", disc(1.24, 0, 0, 32), 0.13, 0.16), ...Array.from({ length: 12 }, (_, i) => cyl("glow7", 0.07, 0.07, Math.cos((i / 12) * TAU) * 2.14, Math.sin((i / 12) * TAU) * 2.14, 0.13, 8)), ...turned(plane(0.16), -Q / 2)], -0.65, -0.65));
  // the tower: its stem, its eye of glass all round
  const [x, y] = [2.05, 2.05];
  out.push(...moved([cyl("hull7D", 0.6, 0.16, 0, 0, 0.13, 20), ...spun([[0.46, 0.25], [0.3, 1.6], [0.27, 3.6], [0.36, 4.3]], 20, (i) => i % 5 === 0 ? "chr7" : "hull7"), ...[1.2, 2.2, 3.2].map((z) => cyl("fuel7", 0.36 - z * 0.015, 0.12, 0, 0, z, 20)), ...spun([[0.36, 4.3], [0.66, 4.5], [0.86, 5.15], [0.92, 5.24], [0.8, 5.36]], 24, (i, k) => k === 1 ? (i % 6 === 5 ? "lit7" : i % 2 ? "glass7B" : "glass7") : k ? "fuel7" : "hull7B"), slab("hull7", disc(0.82, 0, 0, 24), 5.3, 5.37), ...orbit("chr7", 5.62, 0.3, 0.6, 0.7, 0.06, 18), rod([0, 0, 5.3], [0, 0, 6.3], 0.04, 0.015, "hull7", 6), rock("fuel7", 0, 0, 6.33, 0.07, 0.07, 0.07, rng, 0, 1)], x, y));
  // the hall where one waits, under a wing of steel; what goes in the hold
  out.push(...moved([box("hull7", 2.5, 1.0, 0.14, 0, 0, 0.13), box("glass7B", 2.4, 0.86, 0.8, 0, 0, 0.27), ...[-0.9, -0.3, 0.3, 0.9].map((u) => box(u < 0 ? "lit7" : "glass7C", 0.44, 0.04, 0.62, u, -0.43, 0.3)), ...[-1.2, -0.6, 0, 0.6, 1.2].map((u) => box("chr7", 0.07, 1.0, 0.86, u, 0, 0.25))], -0.2, 2.3));
  for (const [i, w] of [[0, "hull7"], [1, "chr7"], [2, "hull7"], [3, "hull7B"]] as const) out.push(box(w, 0.72, 1.35, 0.08, -1.28 + i * 0.72, 2.22, 1.16 + [0, 0.1, 0.1, 0][i], 0, 0));
  out.push(...carrier(2.2, -0.9, 0.13, "chip7", -Q), ...carrier(2.2, -0.15, 0.13, "plast7", -Q), box("fuel7", 0.5, 0.5, 0.42, 2.25, 0.65, 0.13), box("hull7", 0.4, 0.4, 0.34, 2.25, 0.65, 0.55));
  return out;
}
/** A slab where one lands and stacks: marks of paint, lamps at its corners, a sledge and its load. Low: one walks on it. */
function tarmac(): Primitive[] {
  const out: Primitive[] = [...ground7(4, 4, 0.45), slab("hull7C", round([-1.72, 1.72, -1.72, 1.72], 0.34), 0.1, 0.115), slab("haz7", disc(1.12, 0, 0, 32), 0.115, 0.125), slab("hull7C", disc(1.03, 0, 0, 32), 0.115, 0.13)];
  // the seven, for the age; arrows that lead in
  out.push(box("chr7", 0.86, 0.2, 0.02, 0, -0.44, 0.12), beam("chr7", [0.33, -0.4, 0.13], [-0.16, 0.6, 0.13], 0.2));
  for (let d = 0; d < 4; d++) out.push(...turned([...[-0.42, 0.42].map((x) => box("chr7", 0.36, 0.06, 0.016, x, -1.42, 0.115)), cyl("hull7D", 0.09, 0.12, 1.5, -1.5, 0.1, 10), cyl("glow7", 0.07, 0.07, 1.5, -1.5, 0.22, 10), ...stripes(-0.2, 0.2, -1.64, 0.11, 0.02)], d * Q));
  // containers at the back
  for (const [x, y, z, r] of [[1.25, 0.75, 0.115, "plast7"], [1.25, 1.28, 0.115, "chip7"], [0.72, 1.28, 0.115, "hull7"], [1.25, 1.05, 0.555, "fuel7"]] as const) out.push(box(r, 0.46, 0.46, 0.42, x, y, z), box("hull7D", 0.48, 0.48, 0.04, x, y, z), box("hull7D", 0.48, 0.48, 0.04, x, y, z + 0.4), box("hull7B", 0.05, 0.48, 0.42, x, y, z));
  return out;
}
const air7: Model = { w: 1, d: 1, parts: {
  // a sleeve in the wind, a light that turns, a rack of fuel, cones
  A: () => [cyl("hull7D", 0.13, 0.06, 0, 0, 0, 12), rod([0, 0, 0.05], [0, 0, 1.5], 0.03, 0.02, "hull7", 8), ...[0, 1, 2, 3].map((i) => rod([-0.03 - i * 0.12, 0, 1.44 - i * 0.03], [-0.15 - i * 0.12, 0, 1.41 - i * 0.03], 0.12 - i * 0.018, 0.105 - i * 0.018, i % 2 ? "chr7" : "fuel7", 12))],
  B: (rng) => [cyl("hull7D", 0.2, 0.08, 0, 0, 0, 14), cyl("haz7", 0.15, 0.5, 0, 0, 0.08, 14, 0.1), cyl("hull7D", 0.13, 0.05, 0, 0, 0.58, 14), rock("glow7", 0, 0, 0.72, 0.11, 0.11, 0.12, rng, 0, 1), beam("hull7", [-0.13, 0, 0.62], [0, 0, 0.9], 0.025), beam("hull7", [0.13, 0, 0.62], [0, 0, 0.9], 0.025)],
  C: () => [box("hull7D", 0.6, 0.4, 0.06, 0, 0, 0), ...[-0.17, 0.02, 0.2].map((x, i) => cyl(["fuel7", "frost7", "haz7"][i], 0.085, 0.5, x, 0, 0.06, 12)), ...[-0.17, 0.02, 0.2].map((x) => cyl("hull7", 0.05, 0.08, x, 0, 0.56, 10)), box("hull7", 0.62, 0.04, 0.04, 0, -0.1, 0.36), ...pipe("hull7D", 0.02, [-0.17, 0, 0.62], [0.2, 0, 0.62])],
  D: () => [[-0.24, 0.1], [0.05, -0.15], [0.26, 0.16]].flatMap(([x, y]) => [box("hull7D", 0.2, 0.2, 0.03, x, y, 0), cyl("fuel7", 0.08, 0.3, x, y, 0.03, 12, 0.02), cyl("chr7", 0.06, 0.06, x, y, 0.13, 12, 0.047)]),
} };
export const STORE7_ANNEXES: Record<string, Model> = {
  robot7: head(4, robots(STORE7.hive7)), robotbay7: head(4, robots(STORE7.bay7)), robottank7: head(4, robots(STORE7.tank7)),
  lounge7: { w: 3, d: 3, parts: Object.fromEntries(LOUNGE7_ON.map((body) => [body, loungeOn(STORE7[body], AT[body])])) },
  airport7: one(6, 6, airport), apron7: one(4, 4, tarmac), air7,
};
