/**
 * The homes of age 7, what comes with the three residences of homes7.ts: `court7` the hanging garden, a wing of the canopy that
 * bridges a way; `greens7` the upright garden, shelves of green that turn at a bend of the canopy; `shuttle7` the station of the
 * shuttle, the end of a wing of the nacelle; `pool7` the baths, the end of a wing of the sail; apart, `lawn7` the great garden,
 * `bench7` the small things. Drafts. Pure.
 */
import { orbit } from "./craft7Apart.ts";
import { deck, hoop } from "./craft7Heads.ts";
import { beam, box, cyl, disc, H, type Model, moved, one, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";
import { hallRows, head } from "../drawing/headTools.ts";
import { DOOR, foot, green, HOMES7, loft, ringGarden, tree7, Z0 } from "./homes7.ts";
import { paving7 } from "./ways7.ts";
import { modelFaces } from "../../../../asset/voxelEnv/stylize.ts";

/** A bend of a residence without the tower it has: what lies whole over z is left out. */
const bare = (home: string, z: number, rng: Rng): Primitive[] => HOMES7[home].parts.Turn(rng).filter((p) => !modelFaces([p]).every((f) => f.pts.every((q) => q[2] >= z)));

// ---------- the hanging garden ----------
function hanging(rng: Rng): Primitive[] {
  const z = 1.5, out: Primitive[] = [box("pad7", 2.84, 1.6, 0.012, 0, 0, 0), box("glow7", 2.84, 1.46, 0.018, 0, 0, 0), box("pad7B", 2.84, 1.38, 0.024, 0, 0, 0)];
  // two piers, a bridge that bows, its terraces that hang
  for (const s of [-1, 1]) out.push(box("hull7B", 2.3, 0.56, z, 0, s * 1.22, 0), box("glass7", 2.34, 0.4, 0.7, 0, s * 1.22, 0.16), ...[-1, 1].map((e) => box("lit7", 0.03, 0.3, 0.55, e * 1.17, s * 1.22, 0.22)), box("glow7", 2.42, 0.56, 0.05, 0, s * 1.22, Z0 - 0.05));
  out.push(box("chr7", 2.5, 3, 0.16, 0, 0, z), box("hull7", 2.62, 3, 0.1, 0, 0, z + 0.16), box("leafB", 2.44, 2.9, 0.03, 0, 0, z + 0.26));
  for (const [k, w, h] of [[0, 1.7, 0.62], [1, 0.96, 0.6]] as const) { const u = z + 0.28 + k * 0.66; out.push(box("glass7B", w, 3, h, 0, 0, u), ...[-1, 1].flatMap((s) => [-1, 0, 1].map((y) => box((y + k + s + 3) % 3 ? "glass7C" : "lit7", 0.03, 0.66, h - 0.14, s * w / 2, y, u + 0.06))), box("chr7", w + 0.5, 3, 0.07, 0, 0, u + h), box("leafB", w + 0.36, 2.94, 0.02, 0, 0, u + h + 0.07)); }
  for (const s of [-1, 1]) for (const [i, y] of [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].entries()) {
    out.push(rock(green(i), s * 1.12, y, z + 0.4, 0.18, 0.2, 0.16, rng, 0.2, 0), rock(green(i + 1), s * 0.68, y, z + 1.08, 0.15, 0.18, 0.13, rng, 0.2, 0));
    // what falls over the edge
    out.push(rock(green(i + 2), s * 1.29, y + 0.1, z + 0.12, 0.09, 0.15, 0.2 + (i % 3) * 0.06, rng, 0.2, 0));
  }
  for (const [x, y, h] of [[-0.3, -0.95, 0.9], [0.32, -0.3, 0.75], [-0.28, 0.42, 0.95], [0.3, 1.0, 0.8]]) out.push(...tree7(x, y, z + 1.62, h, rng));
  for (const s of [-1, 1]) out.push(box("glass7C", 0.02, 2.9, 0.2, s * 1.28, 0, z + 0.27), box("chr7", 0.04, 3, 0.03, s * 1.28, 0, z + 0.47));
  return out;
}

// ---------- the upright garden ----------
function greens(z: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [...ringGarden(z, 1.0, rng, 14), cyl("hull7", 0.3, 3.5, 0, 0, z, 16), cyl("glow7", 0.31, 0.06, 0, 0, z + 3.2, 16)];
  // five shelves, each turned on the one below: lettuces, tomatoes, a line of light that feeds them
  for (let k = 0; k < 5; k++) {
    const u = z + 0.42 + k * 0.62, r = 0.98 - k * 0.07;
    out.push(slab("hull7", disc(r, 0, 0, 24), u, u + 0.06), slab("chr7", disc(r + 0.03, 0, 0, 24), u + 0.02, u + 0.12), slab("soil7", disc(r - 0.05, 0, 0, 24), u + 0.12, u + 0.13), slab("glow7", disc(r - 0.12, 0, 0, 24), u - 0.025, u));
    const n = 12 - k;
    for (let i = 0; i < n; i++) { const a = ((i + k * 0.37) / n) * TAU, x = Math.cos(a) * (r - 0.17), y = Math.sin(a) * (r - 0.17), big = (i + k) % 3 === 0; out.push(rock(["leafC", "leaf", "leafB"][(i + k) % 3], x, y, u + (big ? 0.25 : 0.19), 0.15, 0.15, big ? 0.17 : 0.1, rng, 0.2, 0)); if (big) out.push(rock(k % 2 ? "haz7" : "meal7", x * 1.13, y * 1.13, u + 0.27, 0.06, 0.06, 0.06, rng, 0, 0)); }
  }
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Q; out.push(rod([Math.cos(a) * 1.02, Math.sin(a) * 1.02, z + 0.05], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, z + 3.45], 0.04, 0.03, "hull7", 6)); }
  // rain is caught at the top
  const t = z + 3.4;
  return [...out, ...spun([[0.24, t], [0.7, t + 0.22], [0.76, t + 0.3], [0.68, t + 0.3]], 24, (i, k) => k ? "chr7" : i % 6 ? "hull7" : "hull7B"), slab("sky7D", disc(0.68, 0, 0, 24), t + 0.24, t + 0.26), rod([0, 0, t + 0.2], [0, 0, t + 1.0], 0.035, 0.012, "hull7", 6), rock("glow7", 0, 0, t + 1.03, 0.06, 0.06, 0.06, rng, 0, 1)];
}

// ---------- the shuttle ----------
/** A cabin that glides on a beam, along N: dark glass all along, a line of light. */
function shuttle(x: number, y: number, z: number, l = 1.7): Primitive[] {
  const n = 16, r = 0.44, k: [number, number][] = [[l / 2, 0.24], [l / 2 - 0.16, 0.4], [l / 2 - 0.34, r], [-l / 2 + 0.44, r], [-l / 2 + 0.18, 0.36], [-l / 2, 0.14]], out: Primitive[] = [], p = (i: number, j: number): Vec3 => { const a = (j / n) * TAU; return [x + Math.cos(a) * k[i][1], y + k[i][0], z + r + Math.sin(a) * k[i][1] * 0.94]; };
  for (let i = 0; i + 1 < k.length; i++) for (let j = 0; j < n; j++) { const u = Math.sin(((j + 0.5) / n) * TAU), s = sheet(u > 0.05 && u < 0.72 && i > 0 && i < 4 ? "glass7" : i === 3 && u > 0.6 ? "glass7" : u > 0.6 ? "chr7" : u < -0.35 ? "hull7B" : "hull7", [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)], 0.02); if (s) out.push(s); }
  for (const s of [-1, 1]) out.push(box("hot7", 0.03, l - 0.66, 0.07, x + s * (r + 0.0), y, z + r - 0.07), ...[-0.32, 0.05, 0.4].map((v) => box("lit7", 0.03, 0.2, 0.2, x + s * (r - 0.03), y + v, z + r + 0.09)));
  return [...out, rock("lit7", x, y - l / 2 + 0.02, z + r - 0.05, 0.1, 0.05, 0.05, () => 0.5, 0, 1)];
}
function station(rng: Rng): Primitive[] {
  const z = Z0 + 0.08, out: Primitive[] = [...deck(-1), ...hallRows(HOMES7.pod7, [0, 1], 0.5, "Line", rng), box("hull7", 2.36, 0.06, 2.2, 0, 0.5, z), box("glass7", 0.98, 0.08, 1.2, -0.2, 0.48, z), box("lit7", 0.4, 0.05, DOOR, 0.86, 0.45, z), ...[-0.8, 0, 0.8].map((x) => box("lit7", 0.44, 0.05, 0.34, x, 0.45, z + 1.6))];
  // the beam it glides on, out of the house, a pier at its end
  out.push(box("hull7C", 0.3, 2.9, 0.26, -0.2, -0.98, z), box("glow7", 0.12, 2.92, 0.03, -0.2, -0.98, z + 0.26), ...shuttle(-0.2, -1.2, z + 0.31));
  // the quay, its rail, one bench
  out.push(box("pad7B", 0.72, 2.3, 0.3, 0.78, -0.8, z), box("haz7", 0.06, 2.3, 0.02, 0.45, -0.8, z + 0.3), box("cop7", 0.2, 0.62, 0.05, 0.96, -0.35, z + 0.5), box("hull7C", 0.12, 0.5, 0.2, 0.96, -0.35, z + 0.3));
  // the shell over it: hoops of steel, panes of glass between them
  const c = z + 0.5, r = 1.16, n = 14, p = (i: number): [number, number] => { const a = (i / n) * Math.PI; return [-Math.cos(a) * r, c + Math.sin(a) * r * 1.05]; };
  for (let j = 0; j < 5; j++) { const y = -2.0 + j * 0.6; for (let i = 0; i < n; i++) out.push(beam(j % 4 ? "hull7" : "hot7", [p(i)[0], y, p(i)[1]], [p(i + 1)[0], y, p(i + 1)[1]], j % 4 ? 0.06 : 0.12)); for (const s of [-1, 1]) out.push(box("hull7", 0.08, 0.08, 0.5, s * r, y, z)); }
  for (const i of [3, 7, 11]) out.push(beam("chr7", [p(i)[0], -2.0, p(i)[1]], [p(i)[0], 0.45, p(i)[1]], 0.06));
  for (let j = 0; j < 4; j++) for (const [i0, i1] of [[4, 7], [7, 10]]) { const a = -2.0 + j * 0.6 + 0.04, b = a + 0.52, q = p(i0), m = p(i1), role = (j + i0) % 3 === 0 ? "sun7" : "glass7C", s = sheet(role, [[q[0], a, q[1]], [m[0], a, m[1]], [m[0], b, m[1]], [q[0], b, q[1]]], 0.02); if (s) out.push(s); }
  // the sign over the mouth
  return [...out, cyl("hull7", 0.05, 0.4, 0, -2.0, c + r * 1.05, 8), ...hoop("hot7", -2.0, c + r * 1.05 + 0.62, 0.26, 0.07, 18), box("glow7", 0.34, 0.05, 0.08, 0, -2.0, c + r * 1.05 + 0.58), rock("glow7", 0, -2.0, c + r * 1.05 + 0.95, 0.05, 0.05, 0.05, rng, 0, 1)];
}

// ---------- the baths ----------
function baths(rng: Rng): Primitive[] {
  const F1 = 2.72, F: [number, number][] = [[Z0, 0.02], [F1, 0.14]], at = -0.5, S: Primitive[] = [...foot("End", "glow7"), ...loft("End", "sky7B", F[0][0], F[1][0], F[0][1], F[1][1]), ...loft("End", "hull7", 1.86, 1.98, 0.1, 0.11), ...loft("End", "chr7", F1, F1 + 0.14, 0.2, 0.24), ...loft("End", "cop7", F1 + 0.14, F1 + 0.16, 0.16, 0.16)], z = F1 + 0.16;
  for (const d of [0, 1, 3]) { const s: Primitive[] = []; for (let x = -1.0, i = 0; x < 1.4; x += 0.5, i++) if (d === 0 ? Math.abs(x) < 0.6 : d === 1 ? x > -0.6 : x < 0.6) s.push(...[1.22, 2.06].flatMap((u, f) => (i + f + d) % 3 ? [box((i + f) % 2 ? "lit7" : "glass7C", 0.34, 0.04, 0.54, x, -H - 0.07 - f * 0.065, u)] : [box("hull7", 0.42, 0.24, 0.05, x, -H - 0.12, u), rock(green(i), x, -H - 0.16, u + 0.13, 0.17, 0.1, 0.12, rng, 0.2, 0)])); S.push(...turned(s, d * Q)); }
  const out = [...moved(S, 0, at), ...hallRows(HOMES7.sail7, [2], 1, "Line", rng)];
  // the pool that goes to the edge, its islands, its slide of glass
  const pool = round([-1.12, 0.42, -1.72, 0.3], 0.42);
  out.push(slab("hull7", round([-1.2, 0.5, -1.8, 0.38], 0.46), z, z + 0.14), slab("glow7", pool, z + 0.14, z + 0.15), slab("sky7D", round([-1.07, 0.37, -1.67, 0.25], 0.38), z + 0.14, z + 0.16), slab("sky7E", disc(0.26, -0.7, -1.2, 16), z + 0.15, z + 0.165), slab("sky7E", disc(0.2, -0.1, -0.3, 16), z + 0.15, z + 0.165), rock("haz7", -0.25, -1.15, z + 0.2, 0.13, 0.13, 0.05, rng, 0, 1), rock("plast7", -0.8, -0.35, z + 0.2, 0.12, 0.12, 0.05, rng, 0, 1));
  for (const [i, y] of [-1.4, -0.9, -0.4].entries()) { out.push(box("hull7", 0.5, 0.2, 0.08, 0.86, y, z + 0.06), box(["plast7", "haz7", "bio7C"][i], 0.34, 0.18, 0.03, 0.8, y, z + 0.14)); const s = sheet(["plast7", "haz7", "bio7C"][i], [[1.0, y - 0.09, z + 0.14], [1.2, y - 0.09, z + 0.32], [1.2, y + 0.09, z + 0.32], [1.0, y + 0.09, z + 0.14]], 0.04), b = sheet("hull7", [[1.0, y + 0.09, z + 0.14], [1.2, y + 0.09, z + 0.32], [1.2, y - 0.09, z + 0.32], [1.0, y - 0.09, z + 0.14]], 0.02); if (s) out.push(s); if (b) out.push(b); }
  // the arch that rains; palms; the way out of the house
  const a = (i: number): Vec3 => { const t = (i / 12) * Math.PI; return [-0.35 - Math.cos(t) * 0.92, 0.32, z + 0.1 + Math.sin(t) * 1.15]; };
  for (let i = 0; i < 12; i++) out.push(beam("chr7", a(i), a(i + 1), 0.09)); for (const i of [3, 4, 5, 6, 7, 8, 9]) out.push(rod(a(i), [a(i)[0], 0.12, z + 0.16], 0.014, 0.014, "ice6", 4));
  for (const [x, y] of [[0.75, 0.2], [-1.0, 0.7], [0.95, 0.75]]) { out.push(rod([x, y, z], [x + 0.06, y, z + 0.85], 0.045, 0.03, "wood6", 6)); for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU; out.push(beam(green(i), [x + 0.06, y, z + 0.85], [x + 0.06 + Math.cos(t) * 0.34, y + Math.sin(t) * 0.34, z + 0.72], 0.09)); } }
  out.push(box("hull7", 2.3, 0.06, 2.5, 0, 0.98, z), ...[-0.72, 0, 0.72].flatMap((x) => [0, 1].map((f) => box((x > 0) === (f > 0) ? "lit7" : "sky7C", 0.56, 0.04, 0.84, x, 0.945, z + 0.12 + f * 1.1))));
  return out;
}

// ---------- the court ----------
/** The great garden: a basin that shines, a tree of steel whose leaves gather the sun, hills of grass, benches. */
function lawn(rng: Rng): Primitive[] {
  const out: Primitive[] = [...paving7("leafB"), slab("pad7", disc(1.46, 0, 0, 32), 0, 0.04), slab("glow7", disc(1.41, 0, 0, 32), 0, 0.055), slab("leafC", disc(1.37, 0, 0, 32), 0, 0.12), slab("hull7", disc(0.86, 0, 0, 28), 0.1, 0.24), slab("sky7D", disc(0.77, 0, 0, 28), 0.2, 0.25), slab("sky7E", disc(0.5, 0, 0, 24), 0.24, 0.257)];
  for (let i = 0; i < 4; i++) out.push(...turned([box("pad7B", 0.4, 0.56, 0.03, 0, -1.12, 0.1)], i * Q));
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Q, x = Math.cos(a) * 1.12, y = Math.sin(a) * 1.12; out.push(rock(green(i), x, y, 0.2, 0.26, 0.26, 0.16, rng, 0.2, 0), ...tree7(x, y, 0.16, 0.72 + (i % 2) * 0.16, rng), rock(["meal7", "plast7", "haz7", "rose"][i], x * 0.86, y * 0.86, 0.32, 0.05, 0.05, 0.05, rng, 0, 0)); }
  // the tree of steel
  const top = (i: number): Vec3 => { const a = (i / 7) * TAU; return [Math.cos(a) * 0.86, Math.sin(a) * 0.86, 2.4 + (i % 2) * 0.34]; };
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, m: Vec3 = [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 1.35], t = top(i); out.push(rod([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.22], m, 0.055, 0.045, "chr7", 6), rod(m, t, 0.045, 0.03, "chr7", 6)); out.push(slab("hull7", disc(0.36, t[0], t[1], 14), t[2], t[2] + 0.05), slab(i % 2 ? "sun7" : "leafC", disc(0.31, t[0], t[1], 14), t[2] + 0.05, t[2] + 0.065)); }
  out.push(slab("hull7", disc(0.42, 0, 0, 16), 2.98, 3.04), slab("sun7", disc(0.36, 0, 0, 16), 3.04, 3.055), rod([0, 0, 1.2], [0, 0, 3.0], 0.05, 0.04, "chr7", 6), rock("glow7", 0, 0, 1.36, 0.16, 0.16, 0.16, rng, 0, 1));
  return [...out, ...orbit("glow7", 0.62, 0.5, 0, 0, 0.03)];
}
const bench7: Model = { w: 1, d: 1, parts: {
  // a bench that curls, a lamp like a flower, a tub, a fountain
  A: () => [box("hull7", 0.78, 0.28, 0.06, 0, 0, 0.24), box("cop7", 0.74, 0.24, 0.03, 0, 0, 0.3), ...[-0.3, 0.3].map((x) => box("hull7C", 0.08, 0.22, 0.24, x, 0, 0)), box("hull7", 0.78, 0.05, 0.3, 0, 0.13, 0.28), box("glow7", 0.7, 0.03, 0.03, 0, -0.13, 0.21)],
  B: (rng) => [cyl("hull7C", 0.13, 0.05, 0, 0, 0, 12), rod([0, 0, 0.04], [0, 0, 1.25], 0.035, 0.025, "chr7", 8), ...[0, 1, 2, 3, 4].map((i) => beam("hull7", [0, 0, 1.22], [Math.cos(i * TAU / 5) * 0.25, Math.sin(i * TAU / 5) * 0.25, 1.42], 0.07)), rock("lit7", 0, 0, 1.4, 0.13, 0.13, 0.13, rng, 0, 1)],
  C: (rng) => [cyl("chr7", 0.26, 0.3, 0, 0, 0, 16, 0.36), cyl("soil7", 0.32, 0.02, 0, 0, 0.29, 16), rock("leaf", 0, 0.05, 0.5, 0.26, 0.26, 0.24, rng, 0.2, 0), rock("rose", -0.12, -0.14, 0.5, 0.08, 0.08, 0.08, rng, 0, 0), rock("haz7", 0.12, -0.12, 0.46, 0.07, 0.07, 0.07, rng, 0, 0), rock("plast7", 0.0, -0.18, 0.56, 0.07, 0.07, 0.07, rng, 0, 0)],
  D: (rng) => [cyl("hull7", 0.36, 0.14, 0, 0, 0, 18), cyl("sky7D", 0.31, 0.02, 0, 0, 0.13, 18), cyl("chr7", 0.06, 0.4, 0, 0, 0.12, 10), cyl("hull7", 0.1, 0.05, 0, 0, 0.5, 14, 0.2), cyl("sky7E", 0.17, 0.02, 0, 0, 0.55, 14), rock("glow7", 0, 0, 0.64, 0.06, 0.06, 0.06, rng, 0, 1)],
} };
export const HOMES7_ANNEXES: Record<string, Model> = {
  court7: { ...HOMES7.leaf7, parts: { ...HOMES7.leaf7.parts, Line: hanging } }, greens7: { ...HOMES7.leaf7, parts: { ...HOMES7.leaf7.parts, Turn: (rng) => [...bare("leaf7", 4.2, rng), ...greens(4.5, rng)] } },
  shuttle7: head(5, station), pool7: head(4, baths), lawn7: one(5, 5, lawn), bench7,
};
