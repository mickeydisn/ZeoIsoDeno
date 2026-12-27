/**
 * Research, age 3: the library as the end of a wing of the writing halls (`Body.head`, `library`): a chapel end, a nave
 * higher than the hall under a steep indigo roof with a gold ridge, the rose window, the open bell turret. Pure.
 */
import { archN, beam, box, cyl, gableWall, type Model, type Primitive, rock, rod, type Rng, roofY, spun, starN, turned } from "./researchTools.ts";
import { head, hallRows } from "./headTools.ts";
import { RESEARCH3 } from "./research3.ts";

const Q = Math.PI / 2;
/** The nave: half its width, its front, its back gable, the top of its walls, the height of its roof. */
const H = 1.12, Y0 = -1.6, Y1 = 1.0, E = 2.25, RISE = 1.37;

/** Dressed stones up a corner. */
const quoins = (x: number, y: number, z: number, h: number): Primitive[] => Array.from({ length: Math.floor(h / 0.17) }, (_, i) => box(i % 2 ? "limeB" : "lime", i % 2 ? 0.18 : 0.25, i % 2 ? 0.25 : 0.18, 0.15, x, y, z + i * 0.17));
/** A few darker and lighter stones on a wall along N. */
const stones = (x0: number, x1: number, y: number, z0: number, z1: number, n: number): Primitive[] => Array.from({ length: n }, (_, i) => box(["limeC", "lime", "limeC"][i % 3], 0.17, 0.02, 0.075, x0 + 0.12 + (((i * 0.618) % 1) * (x1 - x0 - 0.24)), y, z0 + ((i * 0.381) % 1) * (z1 - z0)));
/** A tall pointed window, lit, its tracery. */
const tall = (x: number, y: number, w: number, z: number, h: number): Primitive[] => [...archN(x, y, w, z, h, "lime", "lit", true), box("glassN", 0.022, 0.03, h * 0.9, x, y - 0.035, z), ...[0.22, 0.44, 0.66].map((k) => box("glassN", w * 0.96, 0.03, 0.016, x, y - 0.035, z + h * k)), box("limeB", w + 0.14, 0.09, 0.045, x, y - 0.03, z - 0.045)];
/** A buttress against a wall along N at y, its caps sloping, a pinnacle on it. */
const buttress = (x: number, y: number, h: number): Primitive[] => [box("limeD", 0.22, 0.27, 0.16, x, y - 0.1, 0), box("limeB", 0.18, 0.23, h * 0.6, x, y - 0.095, 0), box("limeB", 0.16, 0.14, h * 0.86, x, y - 0.055, 0), box("lime", 0.21, 0.26, 0.045, x, y - 0.1, h * 0.6, 0, 0.45), box("lime", 0.19, 0.17, 0.045, x, y - 0.055, h * 0.86, 0, 0.45), cyl("lime", 0.065, 0.3, x, y - 0.05, h * 0.88, 4, 0.008), rock("gold", x, y - 0.05, h * 0.88 + 0.32, 0.03, 0.03, 0.035, () => 0.5, 0, 0)];

/** A long side (seen along N, then turned): three bays of tall windows between buttresses; `x` of each bay along it. */
function flank(bays: number[], piers: number[]): Primitive[] {
  const y = -H, mid = (bays[0] + bays[2]) / 2, len = Y1 - Y0, out: Primitive[] = [box("limeD", len, 0.09, 0.16, mid, y, 0), box("lime", len, 0.08, 0.05, mid, y - 0.004, 0.42), box("lime", len, 0.1, 0.07, mid, y - 0.006, 2.16), box("limeC", len, 0.14, 0.06, mid, y - 0.008, 2.23)];
  for (const x of bays) out.push(...tall(x, y - 0.01, 0.42, 0.55, 1.45), ...[-1, 1].map((s) => beam("limeC", [x + s * 0.27, y - 0.04, 1.8], [x, y - 0.04, 2.11], 0.045)), ...stones(x - 0.38, x + 0.38, y - 0.004, 0.18, 0.38, 3), ...[-1, 1].flatMap((s) => [0.62, 0.96, 1.3].map((z) => box("limeC", 0.08, 0.025, 0.09, x + s * 0.27, y - 0.008, z))));
  // corbels under the eave
  for (let i = 0; i < 13; i++) out.push(box("limeD", 0.07, 0.11, 0.07, mid - len / 2 + 0.1 + i * 0.2, y - 0.03, 2.08));
  for (const x of piers) out.push(...buttress(x, y, 1.95));
  return out;
}

/** The front: the pointed portal and its steps, the niches of gold books, the rose window, the gable. */
function front(rng: Rng): Primitive[] {
  const y = Y0, z = 2.3, out: Primitive[] = [box("limeD", 2 * H, 0.09, 0.16, 0, y, 0), box("lime", 2 * H, 0.08, 0.05, 0, y - 0.004, 0.42), box("lime", 2 * H, 0.1, 0.06, 0, y - 0.006, 1.66), ...quoins(-H + 0.05, y + 0.06, 0.16, E - 0.2), ...quoins(H - 0.05, y + 0.06, 0.16, E - 0.2), ...stones(-1.0, -0.5, y - 0.004, 1.2, 1.6, 6), ...stones(0.5, 1.0, y - 0.004, 1.2, 1.6, 6)];
  // the portal: two orders of stone, the oak door, its irons, its hood
  out.push(...archN(0, y - 0.05, 0.72, 0, 1.3, "lime", "limeC", true, 0.05), ...archN(0, y - 0.09, 0.52, 0, 1.12, "limeB", "oak", true, 0.05), box("oakD", 0.022, 0.03, 0.95, 0, y - 0.15, 0.12), ...[0.3, 0.58].map((h) => box("iron", 0.44, 0.022, 0.028, 0, y - 0.152, h)), ...[-0.07, 0.07].map((x) => rock("gold", x, y - 0.17, 0.46, 0.028, 0.028, 0.028, rng, 0, 0)));
  for (const s of [-1, 1]) out.push(cyl("lime", 0.04, 0.72, s * 0.42, y - 0.08, 0.16, 8), box("limeD", 0.11, 0.11, 0.05, s * 0.42, y - 0.08, 0.86), beam("lime", [s * 0.48, y - 0.09, 1.0], [0, y - 0.09, 1.64], 0.055));
  out.push(rock("gold", 0, y - 0.1, 1.69, 0.045, 0.045, 0.055, rng, 0, 0), box("limeC", 1.02, 0.36, 0.06, 0, y - 0.17, 0), box("limeB", 0.82, 0.21, 0.06, 0, y - 0.11, 0.06));
  // the niches: gold books on their shelves
  for (const s of [-1, 1]) {
    const x = s * 0.74;
    out.push(...archN(x, y - 0.02, 0.32, 0.55, 0.9, "lime", "indigoD", true, 0.03), box("lime", 0.42, 0.11, 0.05, x, y - 0.07, 0.5));
    for (const [j, h] of [0.56, 0.86].entries()) {
      out.push(box("lime", 0.32, 0.08, 0.028, x, y - 0.07, h - 0.02));
      for (let i = 0; i < 4; i++) out.push(box(["gold", "goldD", "gold", "bookR"][(i + j) % 4], 0.055, 0.05, 0.17 + ((i + j) % 3) * 0.025, x - 0.097 + i * 0.065, y - 0.075, h + 0.008));
    }
    out.push(box("gold", 0.08, 0.04, 0.05, x, y - 0.06, 1.3));
  }
  // the gable and its copings, the gold finial
  out.push(gableWall("limeB", H, E, RISE + 0.1, y, 0.12), box("lime", 2 * H, 0.08, 0.07, 0, y - 0.015, E - 0.04));
  const apex = E + RISE + 0.1;
  for (const s of [-1, 1]) out.push(beam("lime", [s * 1.27, y + 0.04, E - 0.17], [0, y + 0.04, apex + 0.03], 0.12), box("limeB", 0.2, 0.22, 0.16, s * 1.2, y + 0.04, E - 0.24), ...[0.3, 0.55, 0.8].map((k) => rock("limeC", s * 1.27 * (1 - k), y + 0.04, E - 0.17 + (apex + 0.2 - E) * k + 0.08, 0.055, 0.055, 0.07, rng, 0.1, 0)));
  out.push(cyl("gold", 0.05, 0.2, 0, y + 0.02, apex + 0.04, 8, 0.02), rock("gold", 0, y + 0.02, apex + 0.3, 0.08, 0.08, 0.09, rng, 0, 1));
  // the great rose of indigo and gold
  const ring = (role: string, r: number, d0: number, d1: number) => rod([0, y - d0, z], [0, y - d1, z], r, r, role, 24);
  out.push(ring("lime", 0.52, 0, 0.05), ring("indigo", 0.43, 0.03, 0.065), ring("gold", 0.17, 0.05, 0.085), ring("glow", 0.11, 0.07, 0.1), ...starN(0, y - 0.115, z, 0.085));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), b = a + Math.PI / 12;
    out.push(beam("gold", [c * 0.14, y - 0.085, z + s * 0.14], [c * 0.43, y - 0.085, z + s * 0.43], 0.025));
    out.push(rod([Math.cos(b) * 0.3, y - 0.05, z + Math.sin(b) * 0.3], [Math.cos(b) * 0.3, y - 0.08, z + Math.sin(b) * 0.3], 0.062, 0.062, i % 2 ? "lit" : "indigoB", 10));
    out.push(beam("limeC", [c * 0.47, y - 0.075, z + s * 0.47], [Math.cos(a + Math.PI / 6) * 0.47, y - 0.075, z + Math.sin(a + Math.PI / 6) * 0.47], 0.05));
  }
  return [...out, ...buttress(-0.99, y, 1.95), ...buttress(0.99, y, 1.95)];
}

/** The open bell turret astride the front of the ridge, its tall indigo spire. */
function turret(rng: Rng): Primitive[] {
  const t = -1.12, z = 3.1;
  return [box("limeB", 0.56, 0.56, 0.5, 0, t, z), box("lime", 0.64, 0.64, 0.05, 0, t, z + 0.46), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [box("limeB", 0.1, 0.1, 0.5, a * 0.22, t + b * 0.22, z + 0.5), box("lime", 0.14, 0.14, 0.045, a * 0.22, t + b * 0.22, z + 0.82), cyl("lime", 0.055, 0.26, a * 0.28, t + b * 0.28, z + 1.04, 4, 0.006)])),
    box("oakD", 0.36, 0.06, 0.05, 0, t, z + 0.9), cyl("gold", 0.17, 0.22, 0, t, z + 0.64, 10, 0.08), cyl("goldD", 0.19, 0.035, 0, t, z + 0.62, 10), rod([0, t, z + 0.85], [0, t, z + 0.92], 0.03, 0.03, "goldD", 6), rock("goldD", 0, t, z + 0.58, 0.045, 0.045, 0.045, rng, 0, 0),
    box("lime", 0.64, 0.64, 0.06, 0, t, z + 1.0), ...spun([[0.46, z + 1.05], [0.2, z + 1.42], [0.02, z + 1.97]], 4, (i, k) => (i + k) % 2 ? "indigo" : "indigoB", 0, t, Q / 2), ...spun([[0.47, z + 1.03], [0.47, z + 1.085]], 4, () => "gold", 0, t, Q / 2), rock("gold", 0, t, z + 2.0, 0.065, 0.065, 0.07, rng, 0, 1), cyl("gold", 0.018, 0.2, 0, t, z + 2.03, 5), box("gold", 0.11, 0.025, 0.025, 0, t, z + 2.15)];
}

function library(rng: Rng): Primitive[] {
  const out: Primitive[] = [...hallRows(RESEARCH3.script, [2], Y1)];
  out.push(box("limeB", 2 * H, Y1 - Y0, E, 0, (Y0 + Y1) / 2, 0));
  const roof = { half: H, z: E, rise: RISE, eave: 0.14, tiles: ["indigoB", "indigo", "indigoB", "indigo"], line: "indigoD", ridge: "gold", board: "limeC", courses: 10, thick: 0.08 };
  out.push(...roofY(roof, Y0 + 0.1, Y1 - 0.1, false, false), ...Array.from({ length: 9 }, (_, i) => rock("gold", 0, -0.55 + i * 0.17, E + RISE + 0.085, 0.032, 0.032, 0.05, rng, 0, 0)));
  // west and east: on W a place x along the wall lies at y = -x, on E at y = x
  const bays = [-1.04, -0.22, 0.6], piers = [-1.45, -0.63, 0.19, 0.9];
  out.push(...turned(flank(bays.map((y) => -y).reverse(), piers.map((y) => -y)), -Q), ...turned(flank(bays, piers), Q));
  out.push(...front(rng), ...turret(rng));
  // the back gable, over the roof of the hall: its copings, a small round window
  const apex = E + RISE + 0.1;
  out.push(gableWall("limeB", H, E, RISE + 0.1, Y1 - 0.12, 0.12));
  for (const s of [-1, 1]) out.push(beam("lime", [s * 1.27, Y1 - 0.06, E - 0.17], [0, Y1 - 0.06, apex + 0.03], 0.1), box("limeB", 0.2, 0.18, 0.16, s * 1.2, Y1 - 0.08, E - 0.24));
  out.push(rod([0, Y1, 3.24], [0, Y1 + 0.035, 3.24], 0.16, 0.16, "lime", 16), rod([0, Y1 + 0.02, 3.24], [0, Y1 + 0.05, 3.24], 0.11, 0.11, "lit", 16), box("indigo", 0.22, 0.02, 0.022, 0, Y1 + 0.055, 3.229), box("indigo", 0.022, 0.02, 0.22, 0, Y1 + 0.056, 3.13), cyl("gold", 0.04, 0.16, 0, Y1 - 0.06, apex + 0.04, 6, 0.006));
  return out;
}

export const RESEARCH3_HEADS: Record<string, Model> = { library: head(4, library) };
