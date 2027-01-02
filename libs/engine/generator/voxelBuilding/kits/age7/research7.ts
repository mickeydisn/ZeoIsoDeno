/**
 * The place of knowledge of age 7 (« Le quartier de la fusée »): three bodies that join one another as the homes do, on the
 * same foot. `study7` the engineers, plans in white on blue under a vault of indigo and gold; `calc7` the computer, racks of
 * lights behind black glass, cooled by baths; `memory7` the memory, a library of crystals. On them: `radar7` the great dish at
 * a bend of the engineers. Wing ends are in research7Heads.ts, the pad, the rocket and the court in research7Apart.ts. The
 * indigo and the gold are those of this family in every age. Drafts: no quarter holds them yet. Pure.
 */
import { beam, box, cyl, disc, drawn, H, joined, M, type Model, type Primitive, Q, rock, rod, type Rng, round, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";
import { orbit } from "./craft7Apart.ts";
import { WORKS7_PALETTE } from "./craft7.ts";
import { blade, corners, foot, type Front, loft, R, roundFoot, shell, Z0 } from "./homes7.ts";
import { circle } from "./store7.ts";

export const LORE7_PALETTE: Record<string, string> = { ...WORKS7_PALETTE, ind7: "#5a3fb4", ind7B: "#7d62d6", plan7: "#2c62c4" };

// ---------- the engineers ----------
const EAVE = 2.95;
const WALL: Front = [[Z0, 0.02], [EAVE, 0.2]];
const VAULT: Front = [[EAVE, 0.24], [EAVE + 0.36, 0.14], [EAVE + 0.76, -0.14], [EAVE + 1.06, -0.54], [EAVE + 1.18, -0.95]];
/** A plan pinned on a wall that leans: what the engineers draw, in white on blue; five drawings. */
function plan(x: number, w: number, k: number): Primitive[] {
  const at = (u: number, v: number, o = 0.05): Vec3 => { const z = Z0 + 0.22 + v * 1.42; return [x + u * w, -(H + 0.02 + 0.18 * (z - Z0) / (EAVE - Z0) + o), z]; }, out: Primitive[] = [];
  const line = (...p: [number, number][]) => p.slice(1).forEach((q, i) => out.push(beam("chr7", at(...p[i]), at(...q), 0.03)));
  const ring = (u: number, v: number, r: number, n = 12) => line(...Array.from({ length: n + 1 }, (_, i): [number, number] => [u + Math.cos((i / n) * TAU) * r / w, v + Math.sin((i / n) * TAU) * r / 1.42]));
  // the sheet: a frame of steel, the blue
  for (const [r, a, o] of [["hull7D", 0.5, 0.0], ["plan7", 0.455, 0.018]] as const) out.push(beam(r, at(0, 0.02, o), at(0, 0.98, o), 0.02), { shape: "hull", role: r, planes: [[-1, 0, 0, -(x - a * w)], [1, 0, 0, x + a * w], [0, 0, -1, -(Z0 + (r === "plan7" ? 0.23 : 0.17))], [0, 0, 1, Z0 + (r === "plan7" ? 1.63 : 1.69)], [0, -1, -0.18 / (EAVE - Z0), H + 0.02 + o + 0.02 - 0.18 * Z0 / (EAVE - Z0)], [0, 1, 0, -(H - 0.1)]] });
  if (k === 0) { line([0, 0.95], [-0.13, 0.76], [-0.13, 0.26], [-0.3, 0.08], [0.3, 0.08], [0.13, 0.26], [0.13, 0.76], [0, 0.95]); line([-0.13, 0.62], [0.13, 0.62]); line([-0.13, 0.36], [0.13, 0.36]); }
  if (k === 1) { ring(0, 0.52, 0.34); ring(0, 0.52, 0.14); line([-0.42, 0.24], [0.42, 0.8]); }
  if (k === 2) { line([-0.1, 0.9], [0.1, 0.9], [0.1, 0.62], [0.34, 0.14], [-0.34, 0.14], [-0.1, 0.62], [-0.1, 0.9]); line([-0.22, 0.38], [0.22, 0.38]); }
  if (k === 3) { line([-0.38, 0.14], [-0.38, 0.86]); line([-0.38, 0.14], [0.4, 0.14]); line([-0.36, 0.2], [-0.1, 0.34], [0.12, 0.58], [0.32, 0.92]); }
  if (k === 4) { ring(-0.05, 0.62, 0.24); line([-0.05, 0.42], [-0.05, 0.1]); line([-0.3, 0.1], [0.24, 0.1]); line([0.14, 0.78], [0.36, 0.94]); }
  return out;
}
export function studyWing(part: string): Primitive[] {
  const out = [...foot(part, "gold7"), ...shell(part, WALL, () => "glass7"), ...loft(part, "gold7", EAVE, EAVE + 0.07, 0.27, 0.27), ...shell(part, VAULT.map(([z, g]) => [z + 0.07, g]), (k) => ["hull7", "ind7", "ind7B", "glass7C"][k]), ...loft(part, "hull7", Z0, Z0 + 0.1, 0.06, 0.06)];
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? -M : -0.6, b = x1 === M ? M : 0.6;
    for (const x of [-1, 0, 1]) if (x > a && x < b) {
      s.push(...plan(x, 0.8, (x + d * 2 + 6) % 5), ...blade("gold7", x, VAULT.map(([z, g]) => [z + 0.07, g]), 0.04, 0.07));
      for (const e of [-0.44, 0.44]) s.push(...blade("lit7", x + e, [[Z0 + 0.2, 0.03], [EAVE - 0.1, 0.18]], 0.02, 0.05));
    }
    for (const x of [-0.5, 0.5]) s.push(...blade("chr7", x, WALL, 0.1, 0.06));
    out.push(...turned(s, d * Q));
  }
  out.push(...corners(part, [0.16, 0.5, 0.84], (i) => [...blade(i === 1 ? "chr7" : "lit7", 0, WALL, i === 1 ? 0.1 : 0.02, i === 1 ? 0.06 : 0.2, R), ...(i === 1 ? blade("gold7", 0, VAULT.slice(0, 4).map(([z, g]): [number, number] => [z + 0.07, g]), 0.04, 0.07, R) : [])]));
  return out;
}
/** The deck of steel over a bend of the engineers, its top. */
const LID = EAVE + 1.34;
const lid = (): Primitive[] => [slab("hull7C", disc(1.12, 0, 0, 28), LID - 0.62, LID - 0.06), slab("gold7", disc(1.15, 0, 0, 28), LID - 0.1, LID - 0.04), slab("hull7", disc(1.1, 0, 0, 28), LID - 0.06, LID)];
/** A dome that looks at the stars: indigo in ribs of gold, open on its eye. */
function observatory(z: number, r: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("hull7", r, 0.5, 0, 0, z, 28), cyl("lit7", r + 0.01, 0.2, 0, 0, z + 0.16, 28), cyl("gold7", r + 0.05, 0.08, 0, 0, z + 0.48, 28)], t = z + 0.55, n = 28, k = [0, 0.18, 0.36, 0.54, 0.72, 0.88].map((u): [number, number] => [r * Math.cos(u * Q), t + r * Math.sin(u * Q)]);
  for (let i = 0; i < 14; i++) out.push(...turned([box("hull7C", 0.05, 0.05, 0.26, 0, -r, z + 0.13)], (i / 14) * TAU));
  // the slit looks north west, toward the camera
  const slit = (i: number) => i === 17 || i === 18;
  out.push(...spun([...k, [0, t + r]], n, (i, j) => slit(i) && j > 0 ? "glass7" : i % 7 === 0 ? "gold7" : j % 2 ? "ind7B" : "ind7"));
  const a = 18 / n * TAU, p = (l: number, h: number): Vec3 => [Math.cos(a) * l, Math.sin(a) * l, t + h];
  return [...out, rod(p(r * 0.3, r * 0.42), p(r * 1.18, r * 1.0), 0.19, 0.24, "chr7", 14), rod(p(r * 1.18, r * 1.0), p(r * 1.24, r * 1.04), 0.27, 0.27, "gold7", 14), rod(p(r * 1.24, r * 1.04), p(r * 1.25, r * 1.047), 0.21, 0.21, "glass7C", 14), rod([0, 0, t + r - 0.02], [0, 0, t + r + 0.55], 0.035, 0.012, "hull7", 6), rock("glow7", 0, 0, t + r + 0.57, 0.07, 0.07, 0.07, rng, 0, 1)];
}
/** The sky as a machine: worlds on their rings about a sun. */
function orrery(z: number, rng: Rng): Primitive[] {
  const c = z + 1.1, out: Primitive[] = [cyl("ind7", 0.4, 0.2, 0, 0, z, 20), cyl("gold7", 0.3, 0.12, 0, 0, z + 0.2, 20), rod([0, 0, z + 0.3], [0, 0, c], 0.07, 0.05, "gold7", 10), rock("trace7", 0, 0, c, 0.26, 0.26, 0.26, rng, 0, 2)];
  for (const [r, a, t, s, role] of [[0.52, 3.9, 0.18, 0.1, "fuel7"], [0.8, 5.0, 0.12, 0.14, "chip7"], [1.1, 3.4, 0.2, 0.19, "plast7"]] as const) {
    out.push(...orbit("gold7", c, r, 0.4, t, 0.045));
    const u = Math.cos(a) * r, v = Math.sin(a) * r * Math.cos(t), h = Math.sin(a) * r * Math.sin(t);
    out.push(rock(role, u * Math.cos(0.4) - v * Math.sin(0.4), u * Math.sin(0.4) + v * Math.cos(0.4), c + h, s, s, s, rng, 0, 2));
  }
  return out;
}
const study7: Model = joined((part, rng) => {
  if (part === "Lone") return [...roundFoot(1.2), cyl("hull7", 1.24, 0.1, 0, 0, Z0, 28), cyl("glass7", 1.1, 1.2, 0, 0, Z0 + 0.1, 28), ...Array.from({ length: 14 }, (_, i) => turned([box(i % 2 ? "gold7" : "lit7", i % 2 ? 0.07 : 0.24, 0.06, 1.2, 0, -1.1, Z0 + 0.1)], (i / 14) * TAU)).flat(), cyl("hull7", 1.24, 0.1, 0, 0, Z0 + 1.3, 28), ...observatory(Z0 + 1.4, 1.08, rng)];
  const out = studyWing(part);
  if (part === "End" || part === "Line") return out;
  return [...out, ...lid(), ...(part === "Turn" ? observatory(LID, 0.98, rng) : orrery(LID, rng))];
});
/** The great dish that follows the rocket: on its yoke at a bend, its bowl to the sky, its eye on three legs. */
function dish(z: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("hull7C", 0.62, 0.22, 0, 0, z, 24), cyl("gold7", 0.64, 0.05, 0, 0, z + 0.14, 24), cyl("hull7", 0.44, 0.5, 0, 0, z + 0.22, 20, 0.34)], c = z + 1.5, t = 0.62, az = Math.PI * 1.25;
  // drawn on an axis: `l` along it, `r` from it, then leaned to the north west
  const ax: Vec3 = [Math.cos(az) * Math.sin(t), Math.sin(az) * Math.sin(t), Math.cos(t)], e1: Vec3 = [-Math.sin(az), Math.cos(az), 0], e2: Vec3 = [-Math.cos(az) * Math.cos(t), -Math.sin(az) * Math.cos(t), Math.sin(t)];
  const p = (r: number, a: number, l: number): Vec3 => [0, 1, 2].map((i) => (i === 2 ? c : 0) + ax[i] * l + (e1[i] * Math.cos(a) + e2[i] * Math.sin(a)) * r) as unknown as Vec3;
  const n = 24, k: [number, number][] = [[0.16, 0], [0.5, 0.07], [0.85, 0.22], [1.15, 0.42]];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, q = [p(k[j][0], a, k[j][1]), p(k[j][0], b, k[j][1]), p(k[j + 1][0], b, k[j + 1][1]), p(k[j + 1][0], a, k[j + 1][1])];
    out.push(...face2(i % 6 === 0 ? "gold7" : j === 1 ? "hull7" : "chr7", "ind7", q));
  }
  for (let i = 0; i < n; i++) out.push(beam("gold7", p(1.15, (i / n) * TAU, 0.42), p(1.15, ((i + 1) / n) * TAU, 0.42), 0.07));
  for (let i = 0; i < 3; i++) out.push(beam("hull7C", p(0.8, (i / 3) * TAU + 0.5, 0.2), p(0.05, 0, 1.05), 0.045));
  out.push(beam("fuel7", p(0, 0, 0.95), p(0, 0, 1.2), 0.2), rock("glow7", ...p(0, 0, 1.24), 0.08, 0.08, 0.08, rng, 0, 1), beam("ind7", p(0, 0, -0.4), p(0, 0, 0.05), 0.46));
  for (const s of [-1, 1]) out.push(beam("hull7", [e1[0] * s * 0.4, e1[1] * s * 0.4, z + 0.55], [e1[0] * s * 0.4, e1[1] * s * 0.4, c - 0.05], 0.16), rod([e1[0] * s * 0.32, e1[1] * s * 0.32, c - 0.1], [e1[0] * s * 0.5, e1[1] * s * 0.5, c - 0.1], 0.16, 0.16, "gold7", 14));
  return out;
}
/** A flat piece with a colour for each of its two sides. */
const face2 = (role: string, back: string, q: Vec3[]): Primitive[] => [sheet(role, q, 0.02), sheet(back, [...q].reverse(), 0.02)].filter((s): s is Primitive => !!s);
const radar7: Model = { ...study7, parts: { ...study7.parts, Turn: (rng) => [...studyWing("Turn"), ...lid(), ...dish(LID, rng)] } };

/** The arch of the stars: the engineers' hall goes over a way on ribs of gold, a planisphere of light in its front. */
function archway7(): Primitive[] {
  const z = 1.5, wall: Front = [[z + 0.16, 0.08], [EAVE, 0.2]], roof: Front = VAULT.map(([h, g]) => [h + 0.07, g]), out: Primitive[] = [box("pad7", 2.84, 1.6, 0.012, 0, 0, 0), box("glow7", 2.84, 1.46, 0.018, 0, 0, 0), box("pad7B", 2.84, 1.38, 0.024, 0, 0, 0)];
  for (const s of [-1, 1]) out.push(box("hull7", 2.24, 0.56, z, 0, s * 1.22, 0), box("glass7", 2.28, 0.4, 0.7, 0, s * 1.22, 0.16), ...[-1, 1].map((e) => box("lit7", 0.03, 0.3, 0.55, e * 1.14, s * 1.22, 0.22)), box("glow7", 2.42, 0.56, 0.05, 0, s * 1.22, Z0 - 0.05), ...[-1, 1].map((e) => beam("gold7", [e * 1.2, s * 0.96, 0], [e * 1.26, s * 0.66, z], 0.1)));
  out.push(box("hull7", 2.56, 3, 0.16, 0, 0, z), box("gold7", 2.62, 3, 0.05, 0, 0, z + 0.05), ...shell("Line", wall, () => "glass7"), ...loft("Line", "gold7", EAVE, EAVE + 0.07, 0.27, 0.27), ...shell("Line", roof, (k) => ["hull7", "ind7", "ind7B", "glass7C"][k]));
  for (const { d } of sides("Line")) {
    const s: Primitive[] = [], c = 2.42, y = -H - 0.3;
    for (const x of [-1, 0, 1]) s.push(...blade("gold7", x, roof, 0.04, 0.07));
    for (const x of [-1.25, -0.95]) for (const e of [-1, 1]) s.push(...blade((x === -0.95) === (e > 0) ? "lit7" : "glass7C", x * e, [[z + 0.26, 0.09], [EAVE - 0.1, 0.19]], 0.02, 0.2));
    // the disc of the sky: its rim of gold, a night of indigo, stars on a line
    s.push(drawn("gold7", circle(0, c, 0.74, 28), "y", y + 0.02, y + 0.3), drawn("ind7", circle(0, c, 0.64, 28), "y", y - 0.01, y + 0.1));
    const st: [number, number][] = [[-0.42, 0.2], [-0.16, 0.36], [0.06, 0.1], [0.34, 0.26], [0.4, -0.12], [0.02, -0.36], [-0.3, -0.2]];
    st.forEach(([u, v], i) => { const q = st[(i + 1) % st.length]; if (i < st.length - 1) s.push(beam("glow7", [u, y - 0.02, c + v], [q[0], y - 0.02, c + q[1]], 0.025)); s.push(box(i % 3 ? "chr7" : "lit7", 0.1, 0.05, 0.1, u, y - 0.03, c + v - 0.05)); });
    out.push(...turned(s, d * Q));
  }
  return out;
}
const arch7: Model = { ...study7, parts: { ...study7.parts, Line: archway7 } };

// ---------- the computer ----------
const CT = 3.7;
/** A rack behind the glass: rows of lights, a drawer that shines; `k` tells which. */
function rack(x: number, k: number, y = -H, w = 0.4): Primitive[] {
  const out: Primitive[] = [box("hull7D", w, 0.05, 2.3, x, y - 0.015, Z0 + 0.14)];
  for (let r = 0; r < 9; r++) {
    const z = Z0 + 0.22 + r * 0.245, c = (k * 5 + r * 3) % 11;
    out.push(box("hull7C", w - 0.07, 0.06, 0.17, x, y - 0.02, z));
    if (c < 2) out.push(box("glow7", w - 0.13, 0.07, 0.07, x, y - 0.022, z + 0.05));
    else for (let i = 0; i < 3; i++) out.push(box(["glow7", "circ7", "hull7", "chip7", "hull7", "fuel7", "circ7"][(c + i * 2 + k) % 7], 0.055, 0.07, 0.055, x - 0.11 + i * 0.09, y - 0.022, z + 0.055));
  }
  return out;
}
function calcWing(part: string): Primitive[] {
  const out = [...foot(part, "glow7"), ...loft(part, "hull7D", Z0, CT - 0.1, -0.02, -0.02), ...loft(part, "chr7", Z0, Z0 + 0.1, 0.05, 0.05), ...loft(part, "hull7", CT - 0.16, CT, 0.1, 0.16), ...loft(part, "ind7B", CT, CT + 0.08, 0.13, 0.13), ...loft(part, "hull7B", CT + 0.08, CT + 0.12, 0.02, 0.02)];
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? -M : -0.6, b = x1 === M ? M : 0.6;
    for (let i = 0; i < 6; i++) { const x = -1.25 + i * 0.5; if (x > a && x < b) s.push(...rack(x, i + d * 3)); }
    // what cools it runs up between the racks
    for (const x of [-1, 0, 1]) if (x > a && x < b) s.push(rod([x, -H - 0.09, Z0 + 0.1], [x, -H - 0.09, CT - 0.14], 0.045, 0.045, "chip7", 8), ...[0.5, 1.4].map((z) => box("chr7", 0.13, 0.12, 0.07, x, -H - 0.07, Z0 + z)));
    for (const x of [-0.5, 0.5]) s.push(box("hull7", 0.09, 0.16, CT - Z0 - 0.2, x, -H - 0.05, Z0 + 0.08));
    out.push(...turned(s, d * Q));
  }
  return [...out, ...corners(part, [0.18, 0.5, 0.82], (i, d) => i === 1 ? [box("hull7", 0.09, 0.14, CT - Z0 - 0.2, 0, -R - 0.04, Z0 + 0.08)] : rack(0, i + d * 5, -R, 0.26).slice(0, 1).concat(Array.from({ length: 9 }, (_, r) => box((r + i + d) % 3 ? "glow7" : "ind7B", 0.14, 0.06, 0.06, 0, -R - 0.03, Z0 + 0.27 + r * 0.245))))];
}
/** What cools the racks, one a row: a bath where boards sleep in blue, or a row of fins. */
const baths = (rows: number[], z: number): Primitive[] => rows.flatMap((y) => y % 2
  ? [slab("hull7", round([-0.86, 0.86, y - 0.4, y + 0.4], 0.14), z, z + 0.34), slab("glow7", round([-0.77, 0.77, y - 0.31, y + 0.31], 0.1), z + 0.34, z + 0.355), ...[-0.54, -0.27, 0, 0.27, 0.54].map((x) => box("pcb7", 0.06, 0.46, 0.2, x, y, z + 0.3)), ...[-0.54, 0, 0.54].map((x) => box("gold7", 0.07, 0.2, 0.05, x, y, z + 0.5))]
  : [box("hull7C", 1.6, 0.6, 0.1, 0, y, z), ...[-0.5, 0, 0.5].flatMap((x) => [cyl("hull7", 0.235, 0.34, x, y, z + 0.1, 18), cyl("hull7D", 0.19, 0.02, x, y, z + 0.44, 18), box("chr7", 0.34, 0.06, 0.02, x, y, z + 0.455, 0.6), box("chr7", 0.34, 0.06, 0.02, x, y, z + 0.455, 0.6 + Q)])]);
/** The heart of the computer: a chandelier of gold that hangs in the cold, under glass. */
function quantum(z: number, h: number, rng: Rng): Primitive[] {
  const r = 0.94, out: Primitive[] = [cyl("hull7C", r + 0.12, 0.16, 0, 0, z, 28), cyl("glow7", r + 0.14, 0.05, 0, 0, z + 0.07, 28), cyl("hull7D", r - 0.06, 0.03, 0, 0, z + 0.16, 28)], t = z + h;
  // discs that shrink as they go down, the tubes between them
  const n = Math.round(h / 0.5) - 1;
  for (let i = 0; i <= n; i++) {
    const u = t - 0.22 - i * 0.46, k = 0.74 - (i / n) * 0.42;
    out.push(cyl("gold7", k, 0.08, 0, 0, u, 24), cyl("cop7", k * 0.96, 0.03, 0, 0, u - 0.03, 24));
    if (i < n) for (let j = 0; j < 8; j++) { const a = ((j + i / 2) / 8) * TAU, l = k * 0.74; out.push(rod([Math.cos(a) * l, Math.sin(a) * l, u - 0.4], [Math.cos(a) * l, Math.sin(a) * l, u], 0.03, 0.03, j % 2 ? "gold7" : "chr7", 6)); }
  }
  out.push(box("ind7", 0.26, 0.26, 0.26, 0, 0, t - 0.22 - n * 0.46 - 0.3), box("glow7", 0.28, 0.28, 0.07, 0, 0, t - 0.22 - n * 0.46 - 0.2));
  // the glass: only its edges are drawn, so that one sees in
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; out.push(rod([Math.cos(a) * r, Math.sin(a) * r, z + 0.14], [Math.cos(a) * r, Math.sin(a) * r, t], 0.035, 0.035, i % 2 ? "chr7" : "hull7", 6)); }
  for (const u of [z + h * 0.5]) for (let i = 0; i < 24; i++) out.push(beam("glass7C", [Math.cos((i / 24) * TAU) * r, Math.sin((i / 24) * TAU) * r, u], [Math.cos(((i + 1) / 24) * TAU) * r, Math.sin(((i + 1) / 24) * TAU) * r, u], 0.035));
  out.push(cyl("hull7", r + 0.08, 0.16, 0, 0, t, 28), cyl("ind7B", r + 0.1, 0.06, 0, 0, t + 0.06, 28), ...spun([[r * 0.92, t + 0.16], [r * 0.7, t + 0.4], [r * 0.3, t + 0.52], [0.06, t + 0.55]], 28, (i) => i % 7 === 0 ? "gold7" : "ind7"));
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Q; out.push(rod([Math.cos(a) * 0.5, Math.sin(a) * 0.5, t + 0.4], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, t + 0.75], 0.05, 0.05, "cop7", 8)); }
  return [...out, cyl("gold7", 0.24, 0.14, 0, 0, t + 0.7, 14), rock("glow7", 0, 0, t + 0.94, 0.12, 0.12, 0.12, rng, 0, 1)];
}
const calc7: Model = joined((part, rng) => {
  const z = CT + 0.12;
  if (part === "Lone") return [...roundFoot(1.2), cyl("hull7D", 1.12, 0.9, 0, 0, Z0, 28), ...Array.from({ length: 14 }, (_, i) => turned([0, 1, 2].map((r) => box((i * 3 + r) % 4 ? "glow7" : "circ7", 0.24, 0.05, 0.08, 0, -1.12, Z0 + 0.18 + r * 0.24)), (i / 14) * TAU)).flat(), ...quantum(Z0 + 0.9, 2.3, rng)];
  const out = calcWing(part);
  if (part === "End" || part === "Line") return [...out, ...baths(part === "End" ? [0, 1] : [-1, 0, 1], z)];
  return [...out, ...quantum(z, part === "Turn" ? 2.5 : 1.55, rng)];
});

// ---------- the memory ----------
const MT = 3.5;
const HUE = ["sky7D", "plast7", "chip7", "sky7E", "ind7B", "sky7C"];
/** A crystal: a prism of six sides from z to z + h, its point cut aslant; it leans by (lx, ly) at its top. */
function crystal(x: number, y: number, z: number, r: number, h: number, role: string, lx = 0, ly = 0, a = 0): Primitive[] {
  const p = (i: number, t: number, k = 1): Vec3 => { const q = a + (i / 6) * TAU; return [x + lx * t + Math.cos(q) * r * k, y + ly * t + Math.sin(q) * r * k, z + h * t]; }, tip: Vec3 = [x + lx * 1.0 + r * 0.12, y + ly * 1.0, z + h], out: (Primitive | null)[] = [];
  for (let i = 0; i < 6; i++) { const t = 1 - r * 1.15 / h; out.push(sheet(i === 3 ? "glass7C" : i === 4 ? "chr7" : role, [p(i, 0), p(i + 1, 0), p(i + 1, t), p(i, t)], 0.02), sheet(i % 2 ? "glass7C" : role, [p(i, t), p(i + 1, t), tip], 0.02)); }
  return out.filter((s): s is Primitive => !!s);
}
function memoryWing(part: string): Primitive[] {
  const out = [...foot(part, "ind7B"), ...loft(part, "ind7", Z0, MT, -0.1, -0.1), ...loft(part, "hull7", Z0, Z0 + 0.12, 0.1, 0.1), ...loft(part, "hull7", MT, MT + 0.12, -0.02, 0.0), ...loft(part, "glow7", MT + 0.12, MT + 0.15, -0.1, -0.1), ...loft(part, "hull7B", MT + 0.15, MT + 0.18, -0.16, -0.16)];
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? -M : -0.6, b = x1 === M ? M : 0.6;
    // books of crystal, side by side, no two of one height: some go through the roof
    for (let i = 0; i < 12; i++) {
      const x = -1.375 + i * 0.25, k = (i * 5 + d * 3) % 12;
      if (x < a || x > b) continue;
      const h = 1.7 + ((k * 7) % 5) * 0.3, o = k % 3 * 0.05;
      s.push(box(HUE[k % 6], 0.21, 0.16, h, x, -H - 0.02 - o, Z0 + 0.12), box("chr7", 0.05, 0.03, h - 0.1, x - 0.06, -H - 0.105 - o, Z0 + 0.16), box("chr7", 0.21, 0.17, 0.03, x, -H - 0.02 - o, Z0 + 0.12 + h));
      if (k % 4 === 1) s.push(box("glow7", 0.12, 0.03, 0.05, x + 0.02, -H - 0.11 - o, Z0 + 0.5 + (k % 3) * 0.4));
    }
    // the two shelves that hold them
    for (const z of [1.86, 2.62]) s.push(box("hull7", b - a, 0.2, 0.06, (a + b) / 2, -H - 0.08, z), box("hull7C", b - a, 0.16, 0.05, (a + b) / 2, -H - 0.08, z - 0.05));
    out.push(...turned(s, d * Q));
  }
  return [...out, ...corners(part, [0.12, 0.38, 0.62, 0.88], (i, d) => { const h = 1.8 + ((i * 3 + d) % 4) * 0.28; return [box(HUE[(i + d * 2) % 6], 0.22, 0.14, h, 0, -R - 0.02, Z0 + 0.12), box("chr7", 0.05, 0.03, h - 0.1, -0.05, -R - 0.1, Z0 + 0.16)]; })];
}
/** On the roof of a wing, one a row: a bed of young crystals, or an eye of light. */
const beds7 = (rows: number[], z: number): Primitive[] => rows.flatMap((y) => y % 2
  ? [slab("hull7", round([-0.62, 0.62, y - 0.36, y + 0.36], 0.18), z, z + 0.16), ...crystal(-0.3, y, z + 0.1, 0.16, 0.8, "plast7", -0.1, 0.04), ...crystal(0.06, y + 0.1, z + 0.1, 0.18, 1.05, "chip7", 0.02, 0.06, 0.4), ...crystal(0.34, y - 0.08, z + 0.1, 0.13, 0.6, "sky7D", 0.12, -0.06, 0.2), ...crystal(-0.02, y - 0.2, z + 0.1, 0.11, 0.42, "ind7B", -0.02, -0.08)]
  : [slab("hull7", round([-0.7, 0.7, y - 0.3, y + 0.3], 0.28), z, z + 0.14), slab("glow7", round([-0.6, 0.6, y - 0.2, y + 0.2], 0.19), z + 0.14, z + 0.155), box("hull7", 0.05, 0.42, 0.17, -0.2, y, z), box("hull7", 0.05, 0.42, 0.17, 0.2, y, z)]);
/** Great crystals held in a claw of steel. */
function cluster(z: number, k: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("hull7C", 1.02, 0.2, 0, 0, z, 28), cyl("glow7", 1.04, 0.05, 0, 0, z + 0.12, 28), cyl("hull7", 0.96, 0.1, 0, 0, z + 0.2, 28)], b = z + 0.24;
  out.push(...crystal(0.05, 0.05, b, 0.42, 3.9 * k, "chip7", 0, 0, 0.3), ...crystal(-0.44, -0.12, b, 0.3, 2.7 * k, "plast7", -0.2, -0.04), ...crystal(0.1, -0.5, b, 0.28, 2.2 * k, "sky7D", 0.04, -0.2, 0.5), ...crystal(0.52, 0.0, b, 0.27, 2.9 * k, "ind7B", 0.2, 0.0, 0.2), ...crystal(-0.1, 0.5, b, 0.28, 3.1 * k, "sky7E", -0.06, 0.18, 0.1), ...crystal(-0.55, -0.55, b, 0.17, 1.2 * k, "sky7E", -0.14, -0.14, 0.2), ...crystal(0.58, -0.5, b, 0.16, 1.1 * k, "plast7", 0.14, -0.14));
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, p = (r: number, h: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, b + h]; out.push(beam("hull7", p(0.94, 0), p(1.02, 0.45), 0.1), beam("hull7", p(1.02, 0.45), p(0.84, 0.85), 0.08), rock("glow7", ...p(0.84, 0.88), 0.05, 0.05, 0.05, rng, 0, 1)); }
  return out;
}
const memory7: Model = joined((part, rng) => {
  if (part === "Lone") return [...roundFoot(1.2), ...cluster(Z0, 1, rng)];
  const out = memoryWing(part), z = MT + 0.18;
  if (part === "End" || part === "Line") return [...out, ...beds7(part === "End" ? [0, 1] : [-1, 0, 1], z)];
  return [...out, ...cluster(z, part === "Turn" ? 1 : 0.62, rng)];
});

export const LORE7: Record<string, Model> = { study7, arch7, radar7, calc7, memory7 };
