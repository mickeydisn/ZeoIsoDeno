/**
 * The works of age 7 that end a wing of the atrium (`hall7`), three tiles wide, the front to N, the last rows those of the hall
 * itself (headTools.ts): `thrust7` the engines, a test stand whose bell fires out of the wing; `skin7` the hulls, the nose of a
 * rocket under its rings of yellow, for the side of a house (a T); `mold7` the plastic, a balloon of film in its frame; `meal7`
 * the rations, fruit under glass over the packs. Drafts. Pure.
 */
import { arm, EV, floor7, CRAFT7, hallBase } from "./craft7.ts";
import { beam, box, cyl, drawn, H, type Model, moved, type Primitive, rock, rod, type Rng, sheet, spun, TAU, type Vec3 } from "../quarters/electricTools.ts";
import { hallRows, head } from "../drawing/headTools.ts";
import { loft, Z0 } from "./homes7.ts";
import { circle, lattice, mast, stripes } from "./store7.ts";

/** A body turned about an axis along y at height `zc`; its outline goes from the back to the front (y falls). */
export function barrel(line: [number, number][], zc: number, role: (side: number, ring: number) => string, n = 24, x0 = 0): Primitive[] {
  const p = (i: number, j: number): Vec3 => { const a = (j / n) * TAU; return [x0 + Math.cos(a) * line[i][1], line[i][0], zc + Math.sin(a) * line[i][1]]; };
  return line.slice(1).flatMap((q, i) => Array.from({ length: n }, (_, j) => sheet(role(j, i), q[1] < 1e-6 ? [p(i, j), p(i, j + 1), p(i + 1, j)] : [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)], 0.02)).filter((s): s is Primitive => !!s));
}
/** The tones of a polished drum, by the side of it: dark below, a light along its shoulder. */
export const shine = (j: number, n = 24): string => { const s = Math.sin(((j + 0.5) / n) * TAU); return s < -0.45 ? "hull7C" : s < -0.05 ? "hull7B" : s > 0.35 && s < 0.8 ? "chr7" : "hull7"; };
/** A hoop about the axis of a barrel. */
export const hoop = (role: string, y: number, zc: number, r: number, w = 0.09, n = 24): Primitive[] => Array.from({ length: n }, (_, i) => { const p = (k: number): Vec3 => [Math.cos((k / n) * TAU) * r, y, zc + Math.sin((k / n) * TAU) * r]; return beam(role, p(i), p(i + 1), w); });
/** The hall behind a trade: its rows, and the wall that closes them where the trade begins, at `y0`. */
const behind = (rows: number, y0: number, rng: Rng): Primitive[] => hallRows(CRAFT7.hall7, [0, 1, 2].slice(0, rows), y0, "Line", rng);
const face = (y: number): Primitive[] => [box("hull7", 2 * H, 0.06, EV - Z0, 0, y + 0.02, Z0), box("hull7C", 2 * H + 0.1, 0.1, 0.14, 0, y, EV - 0.14), ...[-0.98, 0.98].map((x) => box("lit7", 0.22, 0.04, 0.9, x, y - 0.02, 1.7))];
/** The open floor before it: the foot of an end alone, a deck of steel on it. */
export const deck = (at: number): Primitive[] => moved([...floor7("End", "haz7"), ...loft("End", "hull7B", Z0, Z0 + 0.08, 0.02, 0.02)], 0, at);

function thrust(rng: Rng): Primitive[] {
  const zc = Z0 + 1.28, out: Primitive[] = [...deck(-1), ...behind(3, -0.5, rng), ...face(-0.5)];
  // the engine: its pumps against the wall, its throat, its bell of copper cooled by pipes, the fire in it
  out.push(...barrel([[-0.5, 0.62], [-0.75, 0.62], [-0.9, 0.34], [-1.0, 0.3], [-1.2, 0.5], [-1.5, 0.74], [-1.85, 0.93], [-2.2, 1.02]], zc, (j, k) => k < 2 ? shine(j) : k === 2 ? "hull7D" : k === 5 ? (j % 2 ? "hot7" : "cop7") : j % 2 ? "cop7" : "hot7"));
  out.push(drawn("hot7", circle(0, zc, 0.96, 24), "y", -2.14, -2.06), drawn("fuel7", circle(0, zc, 0.84, 24), "y", -2.17, -2.06), drawn("haz7", circle(0, zc, 0.6, 20), "y", -2.19, -2.06), drawn("lit7", circle(0, zc, 0.38, 16), "y", -2.21, -2.06));
  for (const [y, r] of [[-1.35, 0.68], [-1.7, 0.9], [-2.2, 1.05]] as const) out.push(...hoop(y < -2 ? "hull7C" : "hull7", y, zc, r, 0.07));
  for (const s of [-1, 1]) {
    out.push(cyl("hull7", 0.17, 0.8, s * 0.86, -0.78, zc - 0.5, 12), cyl("chr7", 0.2, 0.08, s * 0.86, -0.78, zc + 0.3, 12), rod([s * 0.86, -0.78, zc + 0.34], [s * 0.3, -0.8, zc + 0.66], 0.07, 0.07, "frost7", 8), rod([s * 0.86, -0.78, zc - 0.3], [s * 0.6, -1.4, zc - 0.5], 0.05, 0.05, "fuel7", 8));
    // the stand that holds it
    out.push(beam("haz7", [s * 1.12, -1.95, Z0], [s * 0.78, -1.75, zc - 0.5], 0.12), beam("haz7", [s * 1.12, -1.2, Z0], [s * 0.6, -1.4, zc - 0.4], 0.12), ...mast(s * 1.08, -0.98, Z0 + 0.08, 2.6, 0.12, "hull7", 0.05));
  }
  out.push(...lattice([-1.2, Z0 + 2.66], [1.2, Z0 + 2.66], -0.98, 0.26, "haz7", 0.055), box("fuel7", 0.36, 0.36, 0.2, 0.3, -0.98, Z0 + 2.62), ...stripes(-0.9, 0.9, -2.29, Z0 - 0.02, 0.12));
  return [...out, rock("glow7", -1.08, -0.98, Z0 + 2.86, 0.07, 0.07, 0.07, rng, 0, 1), rock("fuel7", 1.08, -0.98, Z0 + 2.86, 0.07, 0.07, 0.07, rng, 0, 1)];
}
function skin(rng: Rng): Primitive[] {
  const zc = Z0 + 1.22, r = 1.02, out: Primitive[] = [...deck(-1), ...behind(2, 0.5, rng), ...face(0.5)];
  // the nose, then plates, a gap where one sees the ribs, plates again up to the hall
  out.push(...barrel([[-1.15, r], [-1.5, r * 0.94], [-1.85, r * 0.76], [-2.1, r * 0.5], [-2.26, r * 0.2], [-2.3, 0]], zc, (j, k) => k > 2 ? "fuel7" : k === 1 && j > 4 && j < 8 ? "glass7" : shine(j)), ...barrel([[-0.62, r], [-1.15, r]], zc, (j) => shine(j)), ...barrel([[0.5, r], [-0.02, r]], zc, (j) => shine(j)));
  out.push(...barrel([[-0.02, r - 0.12], [-0.62, r - 0.12]], zc, (j) => j % 4 === 1 ? "lit7" : "hull7D"));
  for (const y of [-0.17, -0.32, -0.47]) out.push(...hoop("cop7", y, zc, r - 0.05, 0.06));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; out.push(beam("cop7", [Math.cos(a) * (r - 0.05), -0.02, zc + Math.sin(a) * (r - 0.05)], [Math.cos(a) * (r - 0.05), -0.62, zc + Math.sin(a) * (r - 0.05)], 0.045)); }
  // seams, a line of the colour of the mission
  for (const y of [0.24, -0.02, -0.62, -0.88, -1.15]) out.push(...hoop("hull7C", y, zc, r + 0.005, 0.03));
  for (const s of [-1, 1]) out.push(box("chip7", 0.03, 0.46, 0.2, s * (r + 0.0), -0.88, zc - 0.02));
  // the rings of yellow that weld it, their arms
  for (const y of [-1.02, 0.12]) { out.push(...hoop("haz7", y, zc, r + 0.2, 0.11), ...[-1, 1].map((s) => box("hull7C", 0.24, 0.26, 0.5, s * 1.12, y, Z0 + 0.05))); }
  for (const s of [-1, 1]) out.push(beam("haz7", [s * (r + 0.2), -1.02, zc + 0.1], [s * (r + 0.2), 0.12, zc + 0.1], 0.07));
  out.push(beam("haz7", [0, -1.02, zc + r + 0.2], [0, 0.12, zc + r + 0.2], 0.09), box("fuel7", 0.26, 0.26, 0.22, 0, -0.34, zc + r + 0.14), rod([0, -0.34, zc + r + 0.16], [0, -0.34, zc + r - 0.02], 0.04, 0.02, "hull7D", 6), rock("lit7", 0, -0.34, zc + r, 0.1, 0.1, 0.1, rng, 0.3, 0));
  for (const y of [-1.45, -0.6]) out.push(box("hull7D", 1.1, 0.2, 0.24, 0, y, Z0 + 0.06));
  return [...out, ...arm(-0.95, -1.9, Z0 + 0.06, 0.72, 0.6, "lit7"), ...arm(0.95, -1.9, Z0 + 0.06, 0.72, Math.PI - 0.6, "lit7")];
}
function mold(rng: Rng): Primitive[] {
  const at = -0.5, out: Primitive[] = [...moved(hallBase("End").concat(loft("End", "hull7B", EV, EV + 0.14, 0.04, 0.04), loft("End", "plast7", EV + 0.14, EV + 0.18, 0, 0)), 0, at), ...behind(1, 1, rng)], z = EV + 0.18, y = -0.72;
  // the balloon of film: blown up out of its ring, drawn flat between two rollers at the top
  out.push(cyl("hull7D", 0.5, 0.2, 0, y, z, 20), cyl("haz7", 0.52, 0.05, 0, y, z + 0.12, 20), cyl("fuel7", 0.36, 0.05, 0, y, z + 0.2, 16));
  out.push(...spun([[0.3, z + 0.24], [0.62, z + 0.55], [0.78, z + 0.95], [0.78, z + 1.55], [0.6, z + 1.95], [0.3, z + 2.25], [0.08, z + 2.4]], 20, (i) => (i + 2) % 10 < 2 ? "chr7" : i % 10 === 7 ? "frost7" : "plast7", 0, y));
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([a * 0.94, y + b * 0.62, z], [a * 0.8, y + b * 0.5, z + 2.6], 0.05, 0.05, "hull7", 6));
  for (const u of [0.95, 1.8, 2.6]) { const k = 0.94 - 0.054 * u, l = 0.62 - 0.046 * u; for (let d = 0; d < 4; d++) { const c: [number, number][] = [[-k, y - l], [k, y - l], [k, y + l], [-k, y + l]], p = c[d], q = c[(d + 1) % 4]; out.push(beam(u > 2 ? "haz7" : "hull7C", [p[0], p[1], z + u], [q[0], q[1], z + u], 0.06)); } }
  for (const s of [-1, 1]) out.push(rod([-0.7, y + s * 0.1, z + 2.5], [0.7, y + s * 0.1, z + 2.5], 0.1, 0.1, "hull7D", 10));
  // two hoppers of beads behind it, a roll of film
  for (const s of [-1, 1]) out.push(cyl("glass7C", 0.4, 0.8, s * 0.62, 0.42, z + 0.3, 16), cyl("plast7", 0.41, 0.42, s * 0.62, 0.42, z + 0.34, 16), cyl("hull7", 0.44, 0.08, s * 0.62, 0.42, z + 1.1, 16, 0.3), cyl("hull7C", 0.2, 0.32, s * 0.62, 0.42, z, 12, 0.4), cyl("hull7C", 0.42, 0.05, s * 0.62, 0.42, z + 0.74, 16));
  return out;
}
function meal(rng: Rng): Primitive[] {
  const at = -0.5, out: Primitive[] = [...moved(hallBase("End").concat(loft("End", "rat7", EV, EV + 0.18, 0.05, 0.05), loft("End", "leafB", EV + 0.18, EV + 0.21, -0.04, -0.04)), 0, at), ...behind(1, 1, rng)], z = EV + 0.2, half = 0.98, n = 12;
  // the orchard under glass: rows of plants with their fruit, a vault over them, its panes set apart so that one sees in
  for (const y of [-1.35, -0.9, -0.45, 0.0, 0.45]) for (const x of [-0.66, -0.22, 0.22, 0.66]) { const k = Math.round((x + 2) * 3 + y * 5); out.push(rock(k % 2 ? "leaf" : "leafC", x, y, z + 0.28, 0.21, 0.2, 0.26, rng, 0.2, 0), rock(["meal7", "haz7", "fuel7"][(k + 9) % 3], x - 0.08, y - 0.1, z + 0.5, 0.08, 0.08, 0.08, rng, 0, 0)); }
  const p = (i: number): [number, number] => { const a = (i / n) * Math.PI; return [-Math.cos(a) * half, z + Math.sin(a) * 1.15]; }, y0 = -1.62, y1 = 0.92;
  for (let j = 0; j <= 4; j++) { const y = y0 + ((y1 - y0) * j) / 4; for (let i = 0; i < n; i++) out.push(beam("hull7", [p(i)[0], y, p(i)[1]], [p(i + 1)[0], y, p(i + 1)[1]], 0.06)); }
  for (const i of [0, 2, 4, 6, 8, 10, 12]) out.push(beam(i === 6 ? "chr7" : "hull7", [p(i)[0], y0, p(i)[1]], [p(i)[0], y1, p(i)[1]], i === 6 ? 0.1 : 0.05));
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i += 2) if ((i / 2 + j * 2) % 5 < 2) { const a = y0 + ((y1 - y0) * (j + 0.06)) / 4, b = y0 + ((y1 - y0) * (j + 0.94)) / 4, q = p(i), r = p(i + 2), s = sheet("glass7C", [[q[0], a, q[1]], [r[0], a, r[1]], [r[0], b, r[1]], [q[0], b, q[1]]], 0.02); if (s) out.push(s); }
  // the lamps that ripen, the mast of mist
  out.push(box("glow7", 0.08, 2.3, 0.05, 0, -0.35, z + 1.0));
  // the sign of the house: a giant pack of ration over the front, its band, its fruit
  out.push(box("rat7", 1.0, 0.26, 0.8, 0, at - H - 0.16, 1.86), box("hull7", 1.02, 0.28, 0.12, 0, at - H - 0.16, 2.54), box("hull7D", 1.02, 0.28, 0.05, 0, at - H - 0.16, 1.98), rock("meal7", 0, at - H - 0.27, 2.28, 0.18, 0.05, 0.18, rng, 0, 1), box("leafC", 0.06, 0.06, 0.12, 0.03, at - H - 0.28, 2.4));
  return out;
}
export const CRAFT7_HEADS: Record<string, Model> = { thrust7: head(5, thrust), skin7: head(5, skin), mold7: head(4, mold), meal7: head(4, meal) };
