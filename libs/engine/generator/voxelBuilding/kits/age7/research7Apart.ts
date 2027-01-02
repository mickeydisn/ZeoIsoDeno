/**
 * The place of knowledge of age 7, what stands apart: `launch7` the pad in its five stages, `rocket7` the rocket, four pieces
 * that are set on it one by one; `count7` the court with its clock that counts down, `stars7` the garden of the stars, and the
 * small things `thing7`. The pad and the rocket share their ground: draw them at the same place. Drafts. Pure.
 */
import { arm } from "./craft7.ts";
import { orbit } from "./craft7Apart.ts";
import { beam, box, cyl, disc, type Model, moved, one, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";
import { cellPrims, polysOf } from "../research/researchTools.ts";
import { guard, mast, stripes } from "./store7.ts";
import { paving7 } from "./ways7.ts";

/** Where the rocket stands on the pad, the top of its table, its radius. */
const X = -0.35, Y = -0.35, TABLE = 1.3, RAD = 0.72;
const at = (p: Primitive[]): Primitive[] => moved(p, X, Y);
/** The tower beside the rocket, and how high it goes. */
const TX = 1.35, TY = 1.35, TH = 8.3;

const STAGES: ((rng: Rng) => Primitive[])[] = [
  // the base: a slab, the pit of fire, the table on its legs
  () => {
    const out: Primitive[] = [slab("pad7", round([-2.9, 2.9, -2.9, 2.9], 0.7), 0, 0.08), slab("glow7", round([-2.8, 2.8, -2.8, 2.8], 0.64), 0, 0.11), slab("pad7B", round([-2.72, 2.72, -2.72, 2.72], 0.6), 0, 0.14), slab("hull7B", round([-2.3, 2.3, -2.3, 2.3], 0.5), 0.14, 0.34)];
    for (let d = 0; d < 4; d++) out.push(...turned([...stripes(-1.7, 1.7, -2.31, 0.18, 0.13), box("hull7C", 0.9, 0.3, 0.1, 0, -2.44, 0.14), box("hull7C", 0.9, 0.15, 0.2, 0, -2.37, 0.14)], d * Q));
    out.push(...at([slab("hull7D", disc(1.0, 0, 0, 28), 0.34, 0.36), slab("hot7", disc(0.8, 0, 0, 24), 0.36, 0.37), ...[0, 1, 2, 3].flatMap((d) => turned([box("hull7C", 0.32, 0.5, TABLE - 0.5, 0.86, 0, 0.34), beam("haz7", [0.86, -0.25, 0.4], [0.86, 0.25, 1.05], 0.06)], (d + 0.5) * Q)), slab("hull7", round([-1.15, 1.15, -1.15, 1.15], 0.4), TABLE - 0.18, TABLE), slab("glow7", round([-1.17, 1.17, -1.17, 1.17], 0.41), TABLE - 0.14, TABLE - 0.09), slab("hull7D", disc(0.86, 0, 0, 28), TABLE, TABLE + 0.012)]));
    return out;
  },
  // the tower
  () => [...mast(TX, TY, 0.34, TH, 0.42, "haz7", 0.09), ...Array.from({ length: 5 }, (_, i) => 1.9 + i * 1.5).map((z) => [box("hull7C", 1.1, 1.1, 0.07, TX, TY, z), ...moved(guard(-0.5, 0.5, -0.53, z + 0.07), TX, TY), ...moved(turned(guard(-0.5, 0.5, -0.53, z + 0.07), -Q), TX, TY)]).flat(), box("hull7", 0.5, 0.5, 0.9, TX, TY, 0.34 + TH), box("glass7B", 0.52, 0.52, 0.4, TX, TY, 0.62 + TH), box("hull7C", 0.6, 0.6, 0.08, TX, TY, 1.24 + TH)],
  // the cables: ducts up the tower, the lightning masts, none before the rocket
  (rng) => [rod([TX + 0.5, TY - 0.2, 0.34], [TX + 0.5, TY - 0.2, TH], 0.06, 0.06, "chip7", 8), rod([TX - 0.2, TY + 0.5, 0.34], [TX - 0.2, TY + 0.5, TH], 0.06, 0.06, "fuel7", 8), rod([TX - 0.52, TY - 0.36, 0.34], [TX - 0.52, TY - 0.36, TH - 0.6], 0.05, 0.05, "glow7", 8),
    ...[[2.35, -2.35, 3.4], [-2.35, 2.35, 5.0]].flatMap(([x, y, h]) => [cyl("hull7D", 0.2, 0.2, x, y, 0.14, 12), rod([x, y, 0.3], [x, y, h], 0.07, 0.03, "hull7", 8), rock("glow7", x, y, h + 0.06, 0.08, 0.08, 0.08, rng, 0, 1), beam("hull7C", [x, y, h * 0.7], [x * 0.94, y * 0.94, h * 0.7], 0.2)]), box("hull7", 0.7, 0.5, 0.6, 2.0, -0.6, 0.34), box("glow7", 0.72, 0.36, 0.06, 2.0, -0.6, 0.7)],
  // the arms that hold and feed
  () => [3.6, 7.0].flatMap((z) => { const a: Vec3 = [TX - 0.42, TY - 0.42, z], b: Vec3 = [X + 0.56, Y + 0.56, z]; return [beam("fuel7", a, b, 0.22), beam("haz7", [a[0], a[1], z + 0.3], [b[0], b[1], z + 0.06], 0.07), ...(z > 4 ? [box("hull7", 0.5, 0.4, 0.5, X + 0.62, Y + 0.62, z - 0.2, Q / 2)] : []), ...at(hoop7(z, RAD + 0.07))]; }),
  // the control: the block house, its eye on the pad, its dish
  (rng) => { const p: Primitive[] = [slab("hull7", round([-0.8, 0.8, -0.42, 0.42], 0.3), 0.14, 0.95), slab("glass7", round([-0.82, 0.82, -0.44, 0.44], 0.31), 0.5, 0.78), slab("ind7", round([-0.88, 0.88, -0.5, 0.5], 0.36), 0.95, 1.06), slab("glow7", round([-0.9, 0.9, -0.52, 0.52], 0.37), 0.98, 1.01), box("lit7", 0.4, 0.05, 0.6, 0.3, -0.43, 0.14), ...spun([[0.06, 1.3], [0.24, 1.36], [0.36, 1.52]], 16, (i) => i % 4 ? "chr7" : "gold7", -0.35, 0), rod([-0.35, 0, 1.06], [-0.35, 0, 1.32], 0.05, 0.05, "hull7C", 8), rock("glow7", -0.35, 0, 1.52, 0.06, 0.06, 0.06, rng, 0, 1)]; return [...moved(p, 1.55, -1.95), ...arm(-2.0, 0.9, 0.34, 1.0, -0.6)]; },
];
/** A ring that opens, about the rocket at z. */
const hoop7 = (z: number, r: number): Primitive[] => Array.from({ length: 24 }, (_, i) => beam(i % 6 < 3 ? "haz7" : "hull7D", [Math.cos((i / 24) * TAU) * r, Math.sin((i / 24) * TAU) * r, z], [Math.cos(((i + 1) / 24) * TAU) * r, Math.sin(((i + 1) / 24) * TAU) * r, z], 0.09));
const launch7: Model = { w: 6, d: 6, parts: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`Stage${n}`, (rng: Rng) => STAGES.slice(0, n).flatMap((s) => s(rng))])) };

// ---------- the rocket ----------
/** Its white body in the tones of a drum lit from the north west; every sixth plate has the colour told. */
const skin = (line = "hull7") => (i: number): string => i % 6 === 0 ? line : i > 12 && i < 20 ? "chr7" : "hull7";
const B = TABLE + 0.05, E1 = B + 0.95, E2 = E1 + 3.9, E3 = E2 + 1.9;
const ROCKET: Record<string, (rng: Rng) => Primitive[]> = {
  // five bells under a skirt, four fins
  Engines: () => {
    const bell = (x: number, y: number) => spun([[0.23, B], [0.19, B + 0.2], [0.1, B + 0.42]], 14, (i, k) => k ? "cop7" : i % 2 ? "hot7" : "cop7", x, y), out: Primitive[] = [...bell(0, 0), ...[0, 1, 2, 3].flatMap((i) => bell(Math.cos((i + 0.5) * Q) * 0.42, Math.sin((i + 0.5) * Q) * 0.42)), ...spun([[RAD + 0.06, B + 0.36], [RAD, E1]], 24, (i) => i % 6 === 0 ? "hull7C" : "ind7"), slab("hull7D", disc(RAD, 0, 0, 24), B + 0.36, B + 0.4), slab("hull7C", disc(RAD - 0.02, 0, 0, 24), E1 - 0.05, E1), ...hoop7(E1 - 0.03, RAD).map((p) => ({ ...p, role: "gold7" }))];
    for (let d = 0; d < 4; d++) { const f = ([[RAD, B + 0.4], [RAD + 0.46, B + 0.02], [RAD + 0.46, B + 0.4], [RAD, E1 + 0.5]] as [number, number][]).map(([r, z]): Vec3 => [r, 0, z]); for (const q of [f, [...f].reverse()]) { const s = sheet("fuel7", q, 0.05); if (s) out.push(...turned([s], d * Q)); } }
    return at(out);
  },
  // the great white body, the colours of the town
  Hull: () => {
    const n = 5, h = (E2 - E1) / n, out: Primitive[] = [];
    for (let k = 0; k < n; k++) out.push(...spun([[RAD, E1 + k * h], [RAD, E1 + (k + 1) * h]], 24, skin(k === 1 ? "chip7" : "hull7B")), cyl("hull7B", RAD + 0.012, 0.045, 0, 0, E1 + (k + 1) * h - 0.045, 24));
    out.push(cyl("ind7", RAD + 0.016, 0.34, 0, 0, E1 + 0.3, 24), cyl("gold7", RAD + 0.022, 0.07, 0, 0, E1 + 0.68, 24), cyl("ind7", RAD + 0.016, 0.24, 0, 0, E2 - 0.5, 24));
    // a star on the side one sees
    for (const a of [-Q / 2 * 3, -Q / 2 * 3 + Q, -Q / 2 * 3 - Q]) for (let i = 0; i < 5; i++) { const t = i * TAU / 5 + Q, z = E1 + 2.3, u = Math.cos(t) * 0.3, p = a + u / RAD; out.push(beam("gold7", [Math.cos(a) * (RAD + 0.02), Math.sin(a) * (RAD + 0.02), z], [Math.cos(p) * (RAD + 0.02), Math.sin(p) * (RAD + 0.02), z + Math.sin(t) * 0.3], 0.09)); }
    return at([...out, slab("hull7C", disc(RAD - 0.03, 0, 0, 24), E2 - 0.02, E2 + 0.01)]);
  },
  // the cabin: its round windows lit, its nose, its needle
  Cabin: (rng) => {
    const out: Primitive[] = [...spun([[RAD, E2], [RAD, E2 + 0.85], [RAD * 0.9, E2 + 1.2], [RAD * 0.66, E2 + 1.6], [RAD * 0.36, E3], [RAD * 0.14, E3 + 0.24]], 24, (i, k) => k === 4 ? "gold7" : k > 1 ? "ind7" : skin("hull7B")(i)), cyl("gold7", RAD + 0.02, 0.06, 0, 0, E2 + 0.02, 24), cyl("gold7", RAD + 0.02, 0.06, 0, 0, E2 + 0.82, 24)];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Q / 4, p = (r: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, E2 + 0.45]; out.push(rod(p(RAD - 0.05), p(RAD + 0.03), 0.17, 0.17, "gold7", 14), rod(p(RAD), p(RAD + 0.045), 0.12, 0.12, i % 3 ? "lit7" : "glass7C", 14)); }
    return at([...out, rod([0, 0, E3 + 0.2], [0, 0, E3 + 1.1], 0.05, 0.015, "hull7", 6), rock("glow7", 0, 0, E3 + 1.14, 0.08, 0.08, 0.08, rng, 0, 1)]);
  },
  // the tanks: two long bottles strapped to its sides, frost on them
  Tanks: (rng) => at([0, 1].flatMap((k) => {
    const r = 0.36, l = (RAD + r + 0.02) * Math.SQRT1_2 * (k ? 1 : -1), out: Primitive[] = [...spun([[0.22, B], [0.15, B + 0.3]], 14, () => "hot7"), ...spun([[r, B + 0.3], [r, B + 3.6], [r * 0.8, B + 4.0], [r * 0.4, B + 4.3], [0.04, B + 4.42]], 18, (i, j) => j ? "fuel7" : i > 10 && i < 14 ? "chr7" : "frost7"), slab("hull7D", disc(r, 0, 0, 18), B + 0.28, B + 0.32), ...[0.9, 2.2, 3.4].map((z) => cyl("hull7B", r + 0.02, 0.08, 0, 0, B + z, 18)), cyl("fuel7", r + 0.012, 0.3, 0, 0, B + 1.3, 18), rock("frost7", -0.1, -0.2, B + 0.1, 0.2, 0.18, 0.12, rng, 0.2, 1)];
    return moved(out, l, -l);
  })),
};
const rocket7: Model = { w: 6, d: 6, parts: ROCKET };
/** The nine tiles of the finished pad where the rocket stands, with its first `n` pieces: each piece laid over the one before. */
export const PAD_AT = 1;
const risen = (n: number): Model => one(3, 3, (rng) => {
  const all = polysOf([...launch7.parts.Stage5(rng), ...Object.values(ROCKET).slice(0, n).flatMap((s) => s(rng))]);
  return Array.from({ length: 9 }, (_, i) => [i % 3, Math.floor(i / 3)]).flatMap(([x, y]) => moved(cellPrims(all, 6, 6, x + PAD_AT, y + PAD_AT), x - 1, y - 1));
});
/** The pieces of the rocket, in the order they are set. */
export const ROCKET7: Record<string, Model> = { engines7: risen(1), body7: risen(2), cabin7: risen(3), tanks7: risen(4) };

// ---------- the court ----------
/** The seven bars of a figure, drawn along N at y; `on` tells the figure. */
const FIG = ["1110111", "0010010", "1011101", "1011011", "0111010", "1101011", "1101111", "1010010", "1111111", "1111011"];
const figure = (n: number, x: number, y: number, z: number, k: number): Primitive[] => [...FIG[n]].flatMap((b, i) => b === "1" ? [[0, 2, 1], [-1, 1.5, 0], [1, 1.5, 0], [0, 1, 1], [-1, 0.5, 0], [1, 0.5, 0], [0, 0, 1]].slice(i, i + 1).map(([u, v, flat]) => flat ? box("fuel7", k * 0.8, 0.05, k * 0.2, x + u * k * 0.45, y, z + v * k * 0.86) : box("fuel7", k * 0.2, 0.05, k * 0.72, x + u * k * 0.45, y, z + (v - 0.5) * k * 0.86 + k * 0.17)) : []);
/** The place of the count: a clock on four faces over a ring of seats, the hours of the flight set in the ground. */
function count(rng: Rng): Primitive[] {
  const out: Primitive[] = [...paving7("ind7"), slab("pad7", disc(1.46, 0, 0, 32), 0, 0.04), slab("glow7", disc(1.41, 0, 0, 32), 0, 0.055), slab("ind7", disc(1.37, 0, 0, 32), 0, 0.07), slab("pad7B", disc(1.12, 0, 0, 32), 0, 0.08)];
  for (let i = 0; i < 12; i++) out.push(...turned([box(i % 3 ? "chr7" : "gold7", i % 3 ? 0.05 : 0.09, 0.18, 0.01, 0, -1.24, 0.07)], (i / 12) * TAU));
  for (let i = 0; i < 4; i++) out.push(...turned([box("hull7C", 0.6, 0.12, 0.16, 0, -0.92, 0.08), box("cop7", 0.7, 0.2, 0.05, 0, -0.92, 0.24)], (i + 0.5) * Q));
  out.push(cyl("hull7D", 0.44, 0.14, 0, 0, 0.08, 20), ...mast(0, 0, 0.2, 1.5, 0.16, "hull7", 0.06), box("hull7", 1.02, 1.02, 0.1, 0, 0, 1.68), box("hull7D", 0.96, 0.96, 0.86, 0, 0, 1.78), box("hull7", 1.02, 1.02, 0.1, 0, 0, 2.64), box("gold7", 1.06, 1.06, 0.04, 0, 0, 2.74));
  for (let d = 0; d < 4; d++) out.push(...turned([...figure(1, -0.26, -0.5, 1.9, 0.32), ...figure(0, 0.2, -0.5, 1.9, 0.32)], d * Q));
  return [...out, ...orbit("gold7", 3.35, 0.46, 0.4, 0.5, 0.05), rock("ind7B", 0, 0, 3.35, 0.3, 0.3, 0.3, rng, 0, 2), rod([0, 0, 2.76], [0, 0, 3.1], 0.05, 0.05, "hull7C", 8), rock("glow7", 0.42, 0.15, 3.46, 0.07, 0.07, 0.07, rng, 0, 1)];
}
/** The garden of the stars: grass under a net of glass, a pool where the night is drawn. */
function stars(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("pad7", disc(1.44, 0, 0, 32), 0, 0.05), slab("glow7", disc(1.39, 0, 0, 32), 0, 0.075), slab("hull7", disc(1.35, 0, 0, 32), 0, 0.16), slab("leafC", disc(1.22, 0, 0, 28), 0.16, 0.19), slab("ind7", disc(0.6, -0.1, -0.15, 24), 0.19, 0.21), slab("hull7", disc(0.68, -0.1, -0.15, 24), 0.19, 0.2)];
  const S: [number, number][] = [[-0.5, -0.4], [-0.25, -0.18], [0.0, -0.28], [0.16, 0.0], [-0.12, 0.14]];
  S.forEach(([x, y], i) => { out.push(cyl(i % 2 ? "chr7" : "lit7", 0.05, 0.02, x, y, 0.21, 8)); if (i) out.push(beam("sky7D", [S[i - 1][0], S[i - 1][1], 0.215], [x, y, 0.215], 0.02)); });
  for (const [x, y, k] of [[0.7, 0.55, 0.8], [-0.55, 0.8, 0.62], [0.85, -0.3, 0.5], [0.15, 0.85, 0.5]]) out.push(rod([x, y, 0.18], [x, y, 0.18 + k * 0.7], 0.04, 0.03, "wood6B", 6), rock("leaf", x, y, 0.2 + k * 0.85, k * 0.34, k * 0.34, k * 0.3, rng, 0.2, 0), rock("leafC", x - 0.08, y - 0.08, 0.2 + k * 1.08, k * 0.2, k * 0.2, k * 0.18, rng, 0.2, 0));
  out.push(box("cop7", 0.6, 0.18, 0.05, 0.3, -0.92, 0.34, 0.35), box("hull7C", 0.5, 0.1, 0.16, 0.3, -0.92, 0.18, 0.35));
  // the net: triangles of steel, a star at each knot, a few panes
  const n = 12, k = [0, 0.3, 0.58, 0.84].map((t): [number, number] => [1.28 * Math.cos(t * Q), 0.18 + 1.75 * Math.sin(t * Q)]), v = (i: number, j: number): Vec3 => { const a = ((i + j / 2) / n) * TAU; return [Math.cos(a) * k[j][0], Math.sin(a) * k[j][0], k[j][1]]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    out.push(beam("hull7", v(i, j), v(i + 1, j), 0.045));
    if (j < 3) out.push(beam("hull7", v(i, j), v(i, j + 1), 0.045), beam("hull7", v(i + 1, j), v(i, j + 1), 0.045));
    if (j && (i + j) % 2) out.push(rock("glow7", ...v(i, j), 0.05, 0.05, 0.05, rng, 0, 1));
    if (j < 3 && (i * 5 + j * 3) % 7 === 0) { const s = sheet("glass7C", [v(i, j), v(i + 1, j), v(i, j + 1)], 0.02); if (s) out.push(s); }
  }
  return out;
}
const thing7: Model = { w: 1, d: 1, parts: {
  // the model of the rocket, the flag of the mission, a glass to look at the sky, a globe of the night
  A: () => [cyl("hull7D", 0.26, 0.16, 0, 0, 0, 14), cyl("gold7", 0.27, 0.03, 0, 0, 0.12, 14), ...spun([[0.12, 0.26], [0.13, 0.7], [0.1, 0.9], [0.0, 1.1]], 14, (_, k) => k > 1 ? "fuel7" : "chr7"), cyl("ind7", 0.135, 0.08, 0, 0, 0.5, 14), cyl("hot7", 0.09, 0.1, 0, 0, 0.16, 10), ...[0, 1, 2].map((i) => turned([box("fuel7", 0.12, 0.03, 0.26, 0.17, 0, 0.18)], i * TAU / 3)[0])],
  B: () => [cyl("hull7C", 0.12, 0.06, 0, 0, 0, 12), rod([0, 0, 0.05], [0, 0, 1.6], 0.03, 0.02, "hull7", 8), ...["ind7", "gold7", "ind7"].map((r, i) => box(r, 0.44, 0.03, 0.12, -0.23, 0, 1.18 + i * 0.12)), cyl("gold7", 0.05, 0.06, 0, 0, 1.6, 8)],
  C: () => [cyl("hull7D", 0.2, 0.04, 0, 0, 0, 14), ...[0, 1, 2].map((i) => rod([Math.cos(i * 2.1) * 0.2, Math.sin(i * 2.1) * 0.2, 0.03], [0, 0, 0.55], 0.025, 0.025, "hull7", 6)), rod([0.14, -0.12, 0.46], [-0.22, 0.12, 0.86], 0.07, 0.1, "chr7", 12), rod([-0.2, 0.107, 0.84], [-0.24, 0.134, 0.88], 0.12, 0.12, "gold7", 12)],
  D: (rng) => [cyl("hull7C", 0.18, 0.08, 0, 0, 0, 14), rod([0, 0, 0.05], [0, 0, 0.4], 0.04, 0.04, "gold7", 8), rock("ind7", 0, 0, 0.62, 0.24, 0.24, 0.24, rng, 0, 2), ...orbit("gold7", 0.62, 0.3, 0.6, 0.5, 0.035, 18), ...[[-0.16, -0.14, 0.72], [-0.02, -0.22, 0.56], [-0.22, 0.02, 0.6]].map(([x, y, z]) => rock("lit7", x, y, z, 0.035, 0.035, 0.035, rng, 0, 0))],
} };
export const LORE7_APART: Record<string, Model> = { launch7, rocket7, count7: one(5, 5, count), stars7: one(3, 3, stars), thing7 };
